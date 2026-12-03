import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const {prepareWeaponArt, loadAssets, createGun, createKnife, getOriginalTexture} = await import('../src/models.js');

function modelBytes(name) {
  const json = JSON.stringify({ asset: { version: '2.0' }, extras: { name } });
  const content = new TextEncoder().encode(json.padEnd(Math.ceil(json.length / 4) * 4));
  const data = new ArrayBuffer(20 + content.length), view = new DataView(data);
  view.setUint32(0, 0x46546c67, true); view.setUint32(4, 2, true); view.setUint32(8, data.byteLength, true);
  view.setUint32(12, content.length, true); view.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(data, 20).set(content);
  return data;
}

function modelScene() {
  const scene = new THREE.Group(), material = new THREE.MeshStandardMaterial({map: new THREE.Texture()});
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(.04,.12,.4), material));
  return {scene, material};
}

test('individual inspections, retry, and full check-in share the original model and texture requests', async t => {
  // Exercise the full check-in path with the API missing on older headsets.
  const hasOwn = Object.hasOwn;
  t.after(() => { Object.hasOwn = hasOwn; });
  Object.hasOwn = undefined;
  const calls = new Map(), meshes = new Map();
  const count = key => calls.get(key) || 0;
  const register = key => calls.set(key, count(key) + 1);
  t.mock.method(globalThis, 'fetch', async url => {
    const name = url.split('/').pop();
    register(name);
    // Node 22's Response implementation itself uses Object.hasOwn. Keep that
    // host-only dependency out of this older-browser compatibility check.
    return {ok: true, arrayBuffer: async () => modelBytes(name)};
  });
  t.mock.method(GLTFLoader.prototype, 'parseAsync', async data => {
    const {name} = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20))).extras;
    const {scene, material} = modelScene();
    meshes.set(name, material);
    return {scene};
  });
  t.mock.method(THREE.TextureLoader.prototype, 'loadAsync', async url => {
    const name = url.split('/').pop();
    register(name);
    if (name === 'Outbreak.png' && count(name) === 1) throw new Error('temporary texture error');
    if (name === 'ResidentLeather.png' && count(name) === 1) throw new Error('temporary full-pack error');
    return new THREE.Texture();
  });

  await prepareWeaponArt('Knife');
  assert.equal(calls.size, 0, 'the original knife geometry needs no downloads');
  await assert.rejects(prepareWeaponArt('SMG', 'Outbreak'), /temporary texture error/);
  await Promise.all([prepareWeaponArt('SMG','Outbreak'), prepareWeaponArt('Knife','Outbreak')]);
  assert.deepEqual([...calls.keys()].sort(), ['ArsenalFinish.png', 'Outbreak.png', 'SMG.glb']);
  assert.equal(count('SMG.glb'), 1);
  assert.equal(count('Outbreak.png'), 2);
  const stock = meshes.get('SMG.glb'), mask = stock.roughnessMap;
  assert.ok(mask);
  assert.notEqual(mask, stock.map);
  assert.equal(stock.map, getOriginalTexture('ArsenalFinish'));
  const inspected = createGun('SMG','Outbreak');
  assert.ok(inspected.userData.muzzle);
  inspected.userData.dispose();
  createKnife('Outbreak').userData.dispose();

  const full = loadAssets(), otherFull = loadAssets();
  assert.equal(full, otherFull);
  await assert.rejects(full, /temporary full-pack error/);
  await Promise.all([loadAssets(), prepareWeaponArt('SMG', 'Outbreak', {packed:true})]);
  assert.equal(count('ResidentLeather.png'), 2);
  assert.equal(count('ArsenalFinish.png'), 1);
  assert.equal(count('SMG.glb'), 1);
  assert.equal(count('ArsenalTuned.png'), 1);
  assert.equal(stock.roughnessMap, mask, 'preparing the same stock paint twice does not replace its surface mask');
  assert.equal([...calls.keys()].filter(name=>name.endsWith('.glb')).length, 24);
});

test('failed binary weapon requests are shared, capped and cleared so a later start can recover', async t => {
  const art = await import('../src/models.js?failed-binary-requests');
  const requests = [], bytes = modelBytes('Pistol.glb');
  let available = false, parses = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({url, options});
    return new Response(available ? bytes : bytes.slice(0, 24));
  });
  t.mock.method(GLTFLoader.prototype, 'parseAsync', async () => { parses++; return modelScene(); });
  const results = await Promise.allSettled([art.prepareWeaponArt('Pistol'), art.prepareWeaponArt('Pistol')]);
  assert.ok(results.every(result => result.status === 'rejected' && /Pistol\.glb/.test(result.reason.message)));
  assert.equal(requests.length, 2, 'concurrent users share one initial request and one recovery request');
  assert.equal(requests[0].options, undefined);
  assert.equal(requests[1].options.cache, 'reload');
  assert.equal(parses, 0, 'short bytes never enter the geometry parser');
  available = true;
  await art.prepareWeaponArt('Pistol');
  await art.prepareWeaponArt('Pistol');
  assert.equal(requests.length, 3, 'the failed promise is cleared and successful art remains cached');
  assert.equal(parses, 1);
  art.createGun('Pistol').userData.dispose();
});

test('the native sedan shares the binary retry cap and clears a failed request for the next start', async t => {
  const assets = await import('../src/native-assets.js?failed-binary-requests');
  const path = '/Game/Motel/Service/ServiceSedan.ServiceSedan';
  const captured = {externalMeshes: [{path}]}, bytes = modelBytes('ServiceSedan.glb');
  let requests = 0, available = false, parses = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    requests++;
    return new Response(available ? bytes : bytes.slice(0, 24));
  });
  t.mock.method(GLTFLoader.prototype, 'parseAsync', async () => { parses++; return modelScene(); });
  const results = await Promise.allSettled([
    assets.loadNativeAssetsForVenue('Inbetween', captured), assets.loadNativeAssetsForVenue('Inbetween', captured),
  ]);
  assert.ok(results.every(result => result.status === 'rejected' && /ServiceSedan\.glb/.test(result.reason.message)));
  assert.equal(requests, 2, 'the native art wrapper must not nest another pair of binary retries');
  available = true;
  await assets.loadNativeAssetsForVenue('Inbetween', captured);
  await assets.loadNativeAssetsForVenue('Inbetween', captured);
  assert.equal(requests, 3);
  assert.equal(parses, 1);
  const model = assets.buildNativeExternal({path});
  assert.ok(model.children[0].children[0].isMesh);
  model.userData.dispose();
});
