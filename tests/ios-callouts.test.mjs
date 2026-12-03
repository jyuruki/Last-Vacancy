import assert from 'node:assert/strict';
import test from 'node:test';
import { createAppShell } from '../src/app-shell.js';

function shell(t) {
  const listeners = new Map();
  const page = {addEventListener(type, fn, capture) {
    assert.equal(listeners.has(type),false,`duplicate ${type} listener`);
    listeners.set(type, { fn, capture });
  }};
  const prior = globalThis.window;
  globalThis.window = new EventTarget();
  t.after(() => prior ? globalThis.window = prior : delete globalThis.window);
  createAppShell({ownerDocument: page});
  createAppShell({ownerDocument: page});
  return {page,listeners};
}

test('a long press on an overlay or nested SVG link is suppressed in capture while native controls are exempt', t => {
  const {page, listeners} = shell(t);
  const svg = {closest: () => null}, link = {closest: () => null}, field = {closest: () => ({})};
  for (const type of ['contextmenu','selectstart','dragstart']) {
    const {fn,capture} = listeners.get(type);
    assert.equal(capture, true);
    for (const [path,suppressed] of [[[svg,link,page],true], [[{nodeType:3,parentElement:field},page],false], [[svg,field,page],false]]) {
      const event = {composedPath: () => path, preventDefault() { this.prevented = true; }};
      fn(event);
      assert.equal(!!event.prevented,suppressed);
    }
  }
  for (const type of ['touchstart','touchmove','pointerdown','pointermove','click','scroll']) assert.equal(listeners.has(type), false);
});

test('WebKit selection fallback clears a game-text range and keeps native editing and collapsed selections', t => {
  const {page,listeners} = shell(t);
  const gameText = {nodeType:3, parentElement:{closest:()=>null}};
  const editable = {isContentEditable:true}, content = {nodeType:3,parentElement:editable};
  const selection = {rangeCount:1,isCollapsed:false,anchorNode:gameText,focusNode:gameText,removeAllRanges(){this.cleared++;},cleared:0};
  page.getSelection = () => selection;
  const changed = listeners.get('selectionchange').fn;
  changed();assert.equal(selection.cleared,1);
  selection.focusNode=content;changed();assert.equal(selection.cleared,1);
  selection.focusNode=gameText;page.activeElement=editable;changed();assert.equal(selection.cleared,1);
  page.activeElement=null;selection.isCollapsed=true;changed();assert.equal(selection.cleared,1);
});
