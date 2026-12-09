import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NativeCityArt } from '../src/native-city-art.js';
import { NativeLibraryArt } from '../src/native-library-art.js';
import { NativeWorld } from '../src/native-world.js';

const settle = () => new Promise(resolve => setImmediate(resolve));

function prop(name, room = 0) {
  return { path: `/Game/Library/Seating/SM_${name}.SM_${name}`, position: [0, 0, 0],
    rotation: [0, 0, 0], scale: [1, 1, 1], nativeBounds: [[-50, -50, 0], [50, 50, 100]], room };
}

function libraryFixture(options = {}) {
  const disposed = [];
  const world = { nativeData: { externalMeshes: [] }, group: new THREE.Group(), rooms: [{ group: { visible: true } }] };
  const art = new NativeLibraryArt(world, {
    keep: 0,
    catalogLoader: async () => ({ Seating: [{ name: 'Chair' }, { name: 'Table' }] }),
    loadModel: async row => {
      const model = new THREE.Group(); model.name = row.name;
      const geometry = new THREE.BoxGeometry(), material = new THREE.MeshBasicMaterial();
      model.add(new THREE.Mesh(geometry, material));
      model.userData.dispose = () => { disposed.push(row.name); geometry.dispose(); material.dispose(); };
      return model;
    },
    ...options,
  });
  return { art, world, disposed };
}

test('leaving a pending city block cancels obsolete work and frees the queue for the nearest block', async () => {
  const calls = [];
  const world = {
    nativeData: { nativeSeed: 989863237, facilitySeed: 54, size: 0, city: { exits: [], blocks: [
      { id: 0, bounds: [[0, 0], [1000, 1000]] },
      { id: 1, bounds: [[100000, 0], [101000, 1000]] },
    ] } },
    _nativeMeshes: [], libraryArt: { removeChunk() {} }, rooms: [],
  };
  const art = new NativeCityArt(world, { generate: (options, id, { signal, tier }) => {
    calls.push({ id, signal, tier });
    return new Promise((resolve, reject) => signal.addEventListener('abort',
      () => reject(new DOMException('Cancelled', 'AbortError')), { once: true }));
  } });
  try {
    art.update(new THREE.Vector3(1, 15, 1), 0);
    art.update(new THREE.Vector3(1001, 15, 1), 1);
    assert.equal(calls[0].signal.aborted, true, 'obsolete source capture must release its worker');
    await settle();
    art.update(new THREE.Vector3(1001, 15, 1), 2);
    assert.equal(calls.at(-1).id, 1, 'the newly reached block can begin without waiting for an obsolete capture');
  } finally { art.dispose(); await settle(); }
});

test('models prepared for a cancelled city chunk are eventually released', async () => {
  const { art, disposed } = libraryFixture();
  try {
    await art.prepareChunk([prop('Chair')], new THREE.Vector3());
    // The player leaves before this prepared chunk is installed.
    art.update(new THREE.Vector3(1000, 0, 1000), 0);
    art.update(new THREE.Vector3(1000, 0, 1000), 60);
    assert.deepEqual(disposed, ['Chair'], 'unused prepared models participate in bounded cache retirement');
  } finally { art.dispose(); }
  assert.deepEqual(disposed, ['Chair'], 'retired assets are disposed exactly once');
});

test('retiring cancelled preloads preserves active instances and releases a removed chunk later', async () => {
  const { art, world, disposed } = libraryFixture();
  try {
    const active = await art.prepareChunk([prop('Chair')], new THREE.Vector3());
    art.addChunk(0, active);
    art.update(new THREE.Vector3(), 0);
    await art.prepareChunk([prop('Table')], new THREE.Vector3());
    art.update(new THREE.Vector3(), 1);
    art.update(new THREE.Vector3(), 60);
    assert.deepEqual(disposed, ['Table'], 'only the uninstalled preparation is retired');
    assert.equal(art.stats.visible, 1);
    assert.equal(world.group.children.filter(object => object.isInstancedMesh && object.visible).length, 1);
    art.removeChunk(0);
    art.update(new THREE.Vector3(), 120);
    assert.deepEqual(disposed, ['Table', 'Chair']);
    assert.equal(world.group.children.length, 0);
  } finally { art.dispose(); }
});

function triangle(tag = 'Test source mesh') {
  return { tag, room: 0, vertices: [[10000, 0, 0], [10100, 0, 0], [10000, 0, 100]], indices: [0, 1, 2] };
}

function meshFixture(meshes = []) {
  const world = Object.create(NativeWorld.prototype);
  const room = { id: 0, center: new THREE.Vector3(100, 0, 0), group: new THREE.Group() };
  room.group.position.copy(room.center);
  Object.assign(world, {
    venue: 'TerminalZero', nativeData: { worldVersion: 5, city: { streamed: true }, shapes: [], meshes, texts: [] },
    group: new THREE.Group(), rooms: [room], _geometries: new Set(), materials: new Map(), textures: new Set(), _occluders: [],
  });
  world.group.add(room.group);
  return world;
}

function disposeMeshFixture(world) {
  for (const geometry of world._geometries) geometry.dispose();
  for (const material of world.materials.values()) material.dispose();
}

test('streamed mesh retirement cannot overwrite material ownership for another live block', () => {
  const world = meshFixture();
  const streamer = Object.create(NativeCityArt.prototype); streamer.world = world;
  try {
    const retired = world._nativeMesh(triangle()), firstLive = world._nativeMesh(triangle()), secondLive = world._nativeMesh(triangle());
    streamer.disposeMeshes([retired]);
    const newLive = world._nativeMesh(triangle());
    const owned = new Set(world.materials.values());
    for (const mesh of [firstLive, secondLive, newLive]) assert.ok(owned.has(mesh.material), 'each live surface retains material ownership until disposal');
  } finally { disposeMeshFixture(world); }
});

test('source city skyline stays visible when its navigation room is culled and retains world coordinates', () => {
  const world = meshFixture([triangle('PC39/City/0/Distant'), triangle('Source platform')]);
  try {
    world._nativeGeometry();
    world.rooms[0].group.visible = false;
    const visible = object => { for (let node = object; node; node = node.parent) if (!node.visible) return false; return true; };
    assert.equal(visible(world._nativeMeshes[0]), true, 'permanent skyline does not inherit underground room distance limits');
    assert.equal(visible(world._nativeMeshes[1]), false, 'ordinary room surfaces retain room culling');
    world.group.updateMatrixWorld(true);
    const actual = new THREE.Vector3(10000, 0, 0).applyMatrix4(world._nativeMeshes[0].matrixWorld);
    assert.ok(actual.distanceTo(new THREE.Vector3(100, 0, 0)) < 1e-8, 'moving skyline ownership does not add or subtract the room origin twice');
  } finally { disposeMeshFixture(world); }
});
