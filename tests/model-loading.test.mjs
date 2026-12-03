import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const {prepareWeaponArt, loadAssets, createGun, createKnife, getOriginalTexture} = await import('../src/models.js');

test('individual inspections, retry, and full check-in share the original model and texture requests', async t => {
  // Exercise the full check-in path with the API missing on older headsets.
  const hasOwn = Object.hasOwn;
  t.after(() => { Object.hasOwn = hasOwn; });
  Object.hasOwn = undefined;
  const calls = new Map(), meshes = new Map();
  const count = key => calls.get(key) || 0;
  const register = key => calls.set(key, count(key) + 1);
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async url => {
    const name = url.split('/').pop();
    register(name);
    const material = new THREE.MeshStandardMaterial({map: new THREE.Texture()});
    const scene = new THREE.Group();
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(.04,.12,.4), material));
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
