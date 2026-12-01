import test from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../src/input.js';
import { createAppShell } from '../src/app-shell.js';

class Surface extends EventTarget {
  constructor(control) {
    super();
    this.dataset = { control };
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
  getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100 }; }
}

function pointer(surface, name, pointerId, x = 50, y = 50) {
  const event = new Event(name, { cancelable: true });
  Object.assign(event, { pointerId, pointerType: 'touch', clientX: x, clientY: y });
  surface.dispatchEvent(event);
  return event;
}

function environment(t) {
  const document = new EventTarget();
  const window = new EventTarget();
  const canvas = new Surface(), zone = new Surface(), stick = new Surface(), knob = new Surface();
  const fire = new Surface('fire'), aim = new Surface('aim'), sprint = new Surface('sprint');
  const controls = [fire, aim, sprint];
  const targets = { '#look-zone': zone, '#stick': stick, '#stick-knob': knob };
  document.querySelector = selector => targets[selector];
  document.querySelectorAll = selector => selector === '[data-control]' ? controls : controls.filter(b => b.classes.has('engaged'));
  document.hidden = false;
  window.matchMedia = () => ({ matches: false });
  window.navigator = {};
  const globals = { document, window, matchMedia: () => ({ matches: true }), addEventListener: window.addEventListener.bind(window) };
  for (const [key, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key]);
  }
  let shots = 0, pauses = 0;
  const input = new Input(canvas, { trigger: () => shots++, pause: () => pauses++ });
  input.attachTouch();
  return { input, document, window, canvas, zone, stick, knob, fire, aim, sprint, shots: () => shots, pauses: () => pauses };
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
