import test from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../src/input.js';
import { createAppShell } from '../src/app-shell.js';

class Surface extends EventTarget {
  constructor(control) {
    super();
    this.dataset = { control };
    this.isConnected = true;
    this.rendered = true;
    this.style = {};
    this.captured = new Set();
    this.classes = new Set();
    this.classList = {
      toggle: (name, value) => value ? this.classes.add(name) : this.classes.delete(name),
      remove: name => this.classes.delete(name),
    };
  }
  setPointerCapture(id) { this.captured.add(id); }
  hasPointerCapture(id) { return this.captured.has(id); }
  releasePointerCapture(id) { this.captured.delete(id); }
  contains(node) { return node?.parentElement === this; }
  getClientRects() { return this.rendered ? [this.getBoundingClientRect()] : []; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100 }; }
}

function pointer(surface, name, pointerId, x = 50, y = 50, options = {}) {
  const event = new Event(name, { cancelable: true });
  Object.assign(event, { pointerId, pointerType: 'touch', clientX: x, clientY: y, ...options });
  Object.defineProperty(event, 'target', {value: surface});
  if (name === 'lostpointercapture') surface.captured?.delete(pointerId);
  window.dispatchEvent(event);
  if (surface !== window) surface.dispatchEvent(event);
  return event;
}

function environment(t, {touchEvents=false, observe=false} = {}) {
  const document = new EventTarget();
  const window = new EventTarget();
  const canvas = new Surface(), zone = new Surface(), stick = new Surface(), knob = new Surface();
  const fire = new Surface('fire'), aim = new Surface('aim'), sprint = new Surface('sprint');
  if (touchEvents) window.ontouchstart = null;
  knob.parentElement = stick;
  const controls = [fire, aim, sprint];
  const targets = { '#look-zone': zone, '#stick': stick, '#stick-knob': knob };
  document.querySelector = selector => targets[selector];
  document.querySelectorAll = selector => selector === '[data-control]' ? controls : controls.filter(b => b.classes.has('engaged'));
  document.hidden = false;
  window.matchMedia = () => ({ matches: false });
  window.navigator = {};
  const globals = { document, window, matchMedia: () => ({ matches: true }), addEventListener: window.addEventListener.bind(window) };
  let onMutation;
  if (observe) {
    globals.MutationObserver = class { constructor(callback){onMutation=callback;} observe(){} };
    globals.getComputedStyle = node => ({visibility:node.visibility || 'visible'});
  }
  for (const [key, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key]);
  }
  let shots = 0, pauses = 0;
  const input = new Input(canvas, { tapFire: () => shots++, trigger: () => shots++, pause: () => pauses++ });
  input.attachTouch();
  return { input, document, window, canvas, zone, stick, knob, fire, aim, sprint, shots: () => shots, pauses: () => pauses, mutation: () => onMutation?.() };
}

test('inactive game controls do not capture fingers or fire', t => {
  const h = environment(t);
  pointer(h.fire, 'pointerdown', 1);
  pointer(h.stick, 'pointerdown', 2, 70, 20);
  pointer(h.zone, 'pointerdown', 3);
  assert.equal(h.shots(), 0);
  assert.equal(h.fire.captured.size + h.stick.captured.size + h.zone.captured.size, 0);
  assert.deepEqual(h.input.move, { x: 0, y: 0 });
});

test('a second finger cannot replace or release the finger holding FIRE', t => {
  const h = environment(t);
  h.input.setActive(true);
  pointer(h.fire, 'pointerdown', 1, 10, 10);
  pointer(h.fire, 'pointerdown', 2, 80, 80);
  pointer(h.fire, 'pointerup', 2);
  assert.equal(h.shots(), 1);
  assert.equal(h.input.fire, true);
  pointer(h.fire, 'pointermove', 1, 20, 15);
  assert.deepEqual(h.input.look, { x: 13.5, y: 6.75 });
  pointer(h.fire, 'pointercancel', 1);
  assert.equal(h.input.fire, false);
  assert.equal(h.fire.captured.size, 0);
});

test('pausing a multitouch gesture releases every pointer and permits a fresh gesture', t => {
  const h = environment(t);
  h.input.setActive(true);
  pointer(h.stick, 'pointerdown', 1, 80, 10);
  pointer(h.zone, 'pointerdown', 2, 100, 100);
  pointer(h.fire, 'pointerdown', 3);
  pointer(h.aim, 'pointerdown', 4);
  pointer(h.sprint, 'pointerdown', 5);
  h.input.setActive(false);
  assert.deepEqual(h.input.move, { x: 0, y: 0 });
  assert.deepEqual(h.input.look, { x: 0, y: 0 });
  assert.equal(h.input.fire || h.input.aim || h.input.sprint, false);
  assert.equal(h.knob.style.transform, '');
  for (const surface of [h.stick, h.zone, h.fire, h.aim, h.sprint]) assert.equal(surface.captured.size, 0);
  h.input.setActive(true);
  pointer(h.zone, 'pointerdown', 6, 20, 20);
  pointer(h.zone, 'pointermove', 6, 30, 20);
  pointer(h.stick, 'pointerdown', 7, 50, 8);
  pointer(h.fire, 'pointerdown', 8);
  assert.deepEqual(h.input.look, { x: 13.5, y: 0 });
  assert.equal(h.input.move.y, 1);
  assert.equal(h.input.fire, true);
  assert.equal(h.shots(), 2);
});

test('backgrounding the browser clears a held gesture before requesting pause', t => {
  const h = environment(t);
  h.input.setActive(true);
  pointer(h.fire, 'pointerdown', 1);
  pointer(h.stick, 'pointerdown', 2, 50, 8);
  h.document.hidden = true;
  h.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(h.input.fire, false);
  assert.deepEqual(h.input.move, { x: 0, y: 0 });
  assert.equal(h.fire.captured.size + h.stick.captured.size, 0);
  assert.equal(h.pauses(), 1);
});

test('ending a look gesture does not interrupt simultaneous movement or firing', t => {
  const h = environment(t);
  h.input.setActive(true);
  pointer(h.stick, 'pointerdown', 1, 50, 8);
  pointer(h.zone, 'pointerdown', 2);
  pointer(h.fire, 'pointerdown', 3);
  pointer(h.zone, 'lostpointercapture', 2);
  assert.equal(h.input.fire, true);
  assert.equal(h.input.move.y, 1);
  pointer(h.fire, 'pointerup', 3);
  assert.equal(h.input.move.y, 1);
  pointer(h.stick, 'pointercancel', 1);
  assert.deepEqual(h.input.move, { x: 0, y: 0 });
});

test('app chrome suppresses hold-selection while editable fields retain native actions', t => {
  environment(t);
  const listeners = new Map();
  createAppShell({ addEventListener: (name, fn) => listeners.set(name, fn) });
  for (const name of ['selectstart', 'contextmenu', 'dragstart']) {
    for (const editable of [false, true]) {
      const event = { target: { closest: () => editable ? {} : null }, prevented: false, preventDefault() { this.prevented = true; } };
      listeners.get(name)(event);
      assert.equal(event.prevented, !editable);
    }
  }
});

test('native installation requires a browser-supplied prompt and uses it only once', async t => {
  const h = environment(t), root = new EventTarget(), shell = createAppShell(root);
  assert.equal(shell.canPrompt(), false);
  assert.equal(await shell.prompt(), 'unavailable');
  let prompts = 0;
  const event = new Event('beforeinstallprompt', { cancelable: true });
  event.prompt = async () => prompts++;
  event.userChoice = Promise.resolve({ outcome: 'accepted' });
  h.window.dispatchEvent(event);
  assert.equal(event.defaultPrevented, true);
  assert.equal(shell.canPrompt(), true);
  assert.equal(await shell.prompt(), 'accepted');
  assert.equal(await shell.prompt(), 'unavailable');
  assert.equal(prompts, 1);
  h.window.navigator.standalone = true;
  assert.equal(shell.standalone(), true);
});

function finger(identifier, target, clientX = 50, clientY = 50) {
  return {identifier, target, clientX, clientY};
}

function touches(h, type, live, changed) {
  const event = new Event(type, {cancelable:true});
  Object.assign(event, {touches:live, changedTouches:changed});
  h.window.dispatchEvent(event);
}

test('touch roster recovers missed releases without stealing a stick from a stationary thumb', t => {
  const h = environment(t,{touchEvents:true}); h.input.setActive(true);
  const thumb = finger(11,h.knob,50,8), second = finger(12,h.stick,92,50), gun = finger(13,h.fire);
  // Safari sends both compatibility pointer events and touch events for one finger.
  pointer(h.fire,'pointerdown',201);
  touches(h,'touchstart',[thumb,gun],[thumb,gun]);
  touches(h,'touchstart',[thumb,second,gun],[second]);
  assert.deepEqual(h.input.move,{x:0,y:1});
  assert.equal(h.shots(),1);

  // The thumb's end was swallowed. The still-down fire finger reports the
  // remaining contacts; the second thumb never inherited the first thumb's drag.
  const look = finger(13,h.fire,60,52);
  touches(h,'touchmove',[second,look],[look]);
  assert.deepEqual(h.input.move,{x:0,y:0});
  assert.equal(h.knob.style.transform,'');
  assert.equal(h.input.fire,true);
  assert.ok(h.input.look.x>0);
  const fresh = finger(14,h.stick,8,50);
  touches(h,'touchstart',[second,look,fresh],[fresh]);
  assert.equal(h.input.move.x,-1);
  touches(h,'touchcancel',[second,fresh],[look]);
  assert.equal(h.input.fire,false);
  assert.equal(h.input.move.x,-1);
});

test('fresh contact on stick immediately recovers a swallowed end, even with a recycled native identifier', t => {
  const h = environment(t,{touchEvents:true}); h.input.setActive(true);
  const old = finger(1,h.stick,50,8);
  touches(h,'touchstart',[old],[old]);
  for (const id of [2,2]) {
    const replacement = finger(id,h.knob,92,50);
    touches(h,'touchstart',[replacement],[replacement]);
    assert.deepEqual(h.input.move,{x:1,y:-0});
  }
  touches(h,'touchend',[],[finger(2,h.knob)]);
  assert.deepEqual(h.input.move,{x:0,y:0});
  assert.equal(h.knob.style.transform,'');
});

test('global pointer fallback releases off-target pen and mouse gestures even if capture fails', t => {
  const h = environment(t); h.input.setActive(true);
  h.stick.setPointerCapture = () => { throw new DOMException('pointer vanished','NotFoundError'); };
  pointer(h.stick,'pointerdown',3,50,8,{pointerType:'pen'});
  pointer(h.window,'pointermove',3,92,50,{pointerType:'pen',buttons:1});
  assert.equal(h.input.move.x,1);
  pointer(h.window,'pointerup',3,92,50,{pointerType:'pen',buttons:0});
  assert.deepEqual(h.input.move,{x:0,y:0});
  pointer(h.stick,'pointerdown',1,50,8,{pointerType:'mouse'});
  pointer(h.window,'pointermove',1,50,8,{pointerType:'mouse',buttons:0});
  assert.equal(h.knob.style.transform,'');
  assert.deepEqual(h.input.move,{x:0,y:0});
});

test('capture transfer from stick knob does not cancel its parent, and hide/disconnect clears only affected controls', t => {
  const h = environment(t,{observe:true}); h.input.setActive(true);
  pointer(h.stick,'pointerdown',19,50,8);
  pointer(h.knob,'lostpointercapture',19);
  assert.equal(h.input.move.y,1);
  pointer(h.fire,'pointerdown',20);
  h.stick.rendered=false; h.mutation();
  assert.deepEqual(h.input.move,{x:0,y:0});
  assert.equal(h.knob.style.transform,'');
  assert.equal(h.input.fire,true);
  h.fire.isConnected=false; h.mutation();
  assert.equal(h.input.fire,false);
});

test('page-hide and orientation changes release contacts without an eventual pointerup', t => {
  const h = environment(t,{touchEvents:true}); h.input.setActive(true);
  for (const type of ['orientationchange','pagehide']) {
    const thumb=finger(4,h.stick,50,8), fire=finger(9,h.fire);
    touches(h,'touchstart',[thumb,fire],[thumb,fire]);
    assert.equal(h.input.move.y,1);
    h.window.dispatchEvent(new Event(type));
    assert.deepEqual(h.input.move,{x:0,y:0});
    assert.equal(h.knob.style.transform,'');
    assert.equal(h.input.fire,false);
  }
});

test('a short native look tap fires once, while a drag, cancel or missing release never fires', t => {
  const h = environment(t, {touchEvents:true});
  h.input.setActive(true);
  const thumb = finger(1,h.stick,50,8), look = finger(2,h.zone), moved = finger(2,h.zone,100,50);
  touches(h,'touchstart',[thumb,look],[thumb,look]);
  touches(h,'touchend',[thumb],[look]);
  assert.equal(h.shots(),1);
  assert.equal(h.input.move.y,1);
  touches(h,'touchstart',[thumb,look],[look]);
  touches(h,'touchmove',[thumb,moved],[moved]);
  touches(h,'touchend',[thumb],[look]);
  touches(h,'touchstart',[thumb,look],[look]);
  touches(h,'touchcancel',[thumb],[look]);
  touches(h,'touchstart',[thumb,look],[look]);
  touches(h,'touchmove',[thumb],[thumb]);
  assert.equal(h.shots(),1);
});

test('pointer look taps require an uninterrupted short press', t => {
  const h = environment(t);
  h.input.setActive(true);
  let time = 100;
  t.mock.method(performance,'now',()=>time);
  pointer(h.zone,'pointerdown',1);
  time+=500;
  pointer(h.zone,'pointerup',1);
  assert.equal(h.shots(),0);
  pointer(h.zone,'pointerdown',2);
  pointer(h.zone,'pointerup',2);
  assert.equal(h.shots(),1);
  pointer(h.zone,'pointerdown',3);
  h.input.setActive(false);
  pointer(h.zone,'pointerup',3);
  assert.equal(h.shots(),1);
});
