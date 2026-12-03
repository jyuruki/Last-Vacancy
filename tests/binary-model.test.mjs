import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Texture } from 'three';
import { loadBinaryModel, validateBinaryModel } from '../src/binary-model.js';

const file = fs.readFileSync(new URL('../public/assets/models/Pistol.glb', import.meta.url));
const pistol = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
const url = './assets/models/Pistol.glb';

test('every shipped binary model has a complete valid container', () => {
  const directory = new URL('../public/assets/models/', import.meta.url);
  const models = fs.readdirSync(directory).filter(name => name.endsWith('.glb'));
  assert.equal(models.length, 25);
  for (const name of models) {
    const file = fs.readFileSync(new URL(name, directory));
    const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
    assert.equal(validateBinaryModel(bytes), bytes, name);
  }
});

function realLoader() {
  const loader = new GLTFLoader();
  // Node has no image decoder. Keep the real GLB/container/accessor/mesh parser;
  // only substitute texture decoding, which is unrelated to buffer boundaries.
  loader.register(() => ({name: 'test-image-decoder', loadTexture: async () => new Texture()}));
  return loader;
}

function geometry(scene) {
  const result = [];
  scene.traverse(node => {
    if (!node.isMesh) return;
    result.push({
      attributes: Object.fromEntries(Object.entries(node.geometry.attributes).map(([name, attribute]) => [name, Array.from(attribute.array)])),
      indices: Array.from(node.geometry.index.array),
    });
  });
  return result;
}

test('a complete original model keeps normal cache behavior and passes unchanged into the real parser', async t => {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (...args) => { requests.push(args); return new Response(pistol); });
  assert.equal(validateBinaryModel(pistol), pistol);
  const parsed = await loadBinaryModel(realLoader(), url);
  assert.equal(requests.length, 1);
  assert.equal(requests[0][1], undefined, 'the ordinary successful request does not bypass the browser cache');
  assert.equal(parsed.scene.children[0].geometry.attributes.position.count, 2462);
});

test('short and malformed GLB downloads recover once before parsing, retaining all original geometry', async t => {
  const reference = geometry((await realLoader().parseAsync(pistol, './assets/models/')).scene);
  const brokenChunk = pistol.slice(0);
  new DataView(brokenChunk).setUint32(12, 0xfffffffc, true);
  for (const [name, broken] of [
    ['truncated JSON chunk', pistol.slice(0, 40)],
    ['truncated binary tail', pistol.slice(0, pistol.byteLength - 16)],
    ['chunk length beyond available bytes', brokenChunk],
  ]) await t.test(name, async t => {
    const requests = [], loader = realLoader();
    const parse = loader.parseAsync.bind(loader);
    let parses = 0;
    t.mock.method(loader, 'parseAsync', async (...args) => { parses++; return parse(...args); });
    t.mock.method(globalThis, 'fetch', async (path, options) => {
      requests.push({path, options});
      return new Response(requests.length === 1 ? broken : pistol);
    });
    const parsed = await loadBinaryModel(loader, url);
    assert.equal(requests.length, 2);
    assert.equal(requests[0].options, undefined);
    assert.equal(requests[1].options.cache, 'reload');
    assert.equal(parses, 1, 'invalid bytes must be rejected before Three creates typed views');
    assert.deepEqual(geometry(parsed.scene), reference);
  });
});

test('transient network, response-body and server failures receive one fresh download', async t => {
  for (const failure of ['network', 'body', 'server']) await t.test(failure, async t => {
    const requests = [];
    t.mock.method(globalThis, 'fetch', async (path, options) => {
      requests.push({path, options});
      if (requests.length === 1) {
        if (failure === 'network') throw new TypeError('Connection was interrupted.');
        if (failure === 'body') return {ok: true, arrayBuffer: async () => { throw new TypeError('Response body was interrupted.'); }};
        return new Response('', {status: 503});
      }
      return new Response(pistol);
    });
    const parsed = await loadBinaryModel(realLoader(), url);
    assert.ok(parsed.scene.children[0].isMesh);
    assert.equal(requests.length, 2);
    assert.equal(requests[1].options.cache, 'reload');
  });
});

test('permanent HTTP failures and cancellation do not retry', async t => {
  for (const status of [401, 403, 404]) await t.test(`HTTP ${status}`, async t => {
    let calls = 0;
    t.mock.method(globalThis, 'fetch', async () => { calls++; return new Response('', {status}); });
    await assert.rejects(loadBinaryModel(realLoader(), url), error => {
      assert.match(error.message, /Pistol\.glb/);
      assert.match(error.message, new RegExp(`HTTP ${status}`));
      assert.ok(error.cause instanceof Error);
      return true;
    });
    assert.equal(calls, 1);
  });
  await t.test('cancelled request', async t => {
    const aborted = new DOMException('Cancelled.', 'AbortError');
    let calls = 0;
    t.mock.method(globalThis, 'fetch', async () => { calls++; throw aborted; });
    await assert.rejects(loadBinaryModel(realLoader(), url), error => error === aborted);
    assert.equal(calls, 1);
  });
});

test('repeated invalid data stops after two downloads with an asset-specific cause', async t => {
  let requests = 0, parses = 0;
  t.mock.method(globalThis, 'fetch', async () => { requests++; return new Response(pistol.slice(0, 40)); });
  const loader = {parseAsync: async () => { parses++; throw new Error('Must not parse a short download.'); }};
  await assert.rejects(loadBinaryModel(loader, url), error => {
    assert.match(error.message, /Could not load Pistol\.glb/);
    assert.match(error.message, /40 bytes/);
    assert.ok(error.cause instanceof Error);
    assert.match(error.cause.message, /header requires/);
    return true;
  });
  assert.equal(requests, 2);
  assert.equal(parses, 0);
});

test('parser failures have the same retry cap and preserve the original cause', async t => {
  let requests = 0, parses = 0;
  const cause = new RangeError('Length out of range of buffer');
  t.mock.method(globalThis, 'fetch', async () => { requests++; return new Response(pistol); });
  const loader = {parseAsync: async () => { parses++; throw cause; }};
  await assert.rejects(loadBinaryModel(loader, url), error => {
    assert.match(error.message, /Pistol\.glb.*Length out of range of buffer/);
    assert.equal(error.cause, cause);
    return true;
  });
  assert.equal(requests, 2);
  assert.equal(parses, 2);
});
