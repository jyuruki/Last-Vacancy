import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { buildNativeStationArt } from '../src/native-station-art.js';
import { nativePosition } from '../src/native-collision.js';
import { NativeWorld } from '../src/native-world.js';
import { loadNativeRuntime, generateNativeWorld } from '../src/native-runtime.js';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const shape = (position, size, { solid = false, visible = true, group = '', type = 0 } = {}) => [type, 0, ...position, ...size, 0, 0, 0, solid, 0, visible, group];
function make(kind, itemName, shapes = [], extra = {}) {
  const scene = new THREE.Scene(), room = { id: 0, center: v(10, 3, 20), group: new THREE.Group() }; room.group.position.copy(room.center); scene.add(room.group);
  const world = { rooms: [room], group: scene, _time: 0, _geometries: new Set(), colliders: [], _sourceLights: [], nativePalette: [new THREE.MeshBasicMaterial()], _nativeText: () => null, _nativeMesh: () => null };
  const raw = { id: 'fixture', kind, item: itemName, price: 750, room: 0, position: [1000, 2000, 300], yaw: 0, apertureHalfWidth: 0, art: { shapes, moving: { position: [0, 0, 0], rotation: [0, 0, 0] }, texts: [], meshes: [], lights: [], weaponMount: [0, 0, 0] }, ...extra };
  const item = { roomId: 0, colliders: [], active: false, started: -100, door: { opened: false, openedAt: null, collider: { enabled: true } } };
  const art = buildNativeStationArt(world, raw, item);
  return { world, raw, item, art, room };
}

test('source solid primitives retain exact dimensions and full station rotation', () => {
  const { world, art } = make(2, 'Power', [shape([0, 0, 98], [53, 91, 191], { solid: true })], { yaw: 90 });
  const collider = world.colliders[0]; assert.ok(collider.position.distanceTo(v(10, 3.98, 20)) < 1e-12);
  assert.deepEqual(collider.half.toArray(), [.265, .955, .455]);
  assert.ok(Math.abs(collider.min.x - 9.545) < 1e-12); assert.ok(Math.abs(collider.max.z - 20.265) < 1e-12);
  art.dispose(); assert.equal(collider.enabled, false);
});

test('opening shutter moves its source gate before releasing collision and leaves its frame fixed', () => {
  const { item, art, world } = make(1, 'Shutter', [shape([0, 0, 113], [17, 204, 226], { solid: true, group: 'moving' }), shape([0, 0, 240], [47, 222, 28])]);
  assert.equal(world.colliders.length, 0); assert.equal(item.door.collider.position.y, 4.13);
  item.door.opened = true; item.door.openedAt = 10; art.update(.45, 10.45);
  assert.ok(Math.abs(art.moving.position.y - 1.23) < 1e-10); assert.ok(Math.abs(item.door.collider.position.y - 5.36) < 1e-10); assert.equal(item.door.collider.enabled, true);
  art.update(.3, 10.75); assert.equal(item.door.collider.enabled, false); art.update(.15, 10.9);
  assert.equal(art.moving.visible, false); assert.equal(art.root.visible, true); assert.ok(art.root.children.some(child => child.isInstancedMesh && child.visible));
});

test('swing door preserves its hinge position and captured gate size throughout rotation', () => {
  const { item, art } = make(1, 'Swing', [shape([0, 0, 113], [17, 204, 226], { solid: true, group: 'moving' })]);
  item.door.opened = true; item.door.openedAt = 1; art.update(1, 2); art.moving.updateMatrix();
  const hinge = v(0, 0, 1.01).applyMatrix4(art.moving.matrix); assert.ok(hinge.distanceTo(v(0, 0, 1.01)) < 1e-12);
  assert.ok(item.door.collider.half.distanceTo(v(.085, 1.13, 1.02)) < 1e-12); assert.equal(item.door.collider.enabled, false); assert.equal(art.moving.visible, true);
});

test('concourse closure spools each belt before lowering posts; its invisible slab stays pawn-only', () => {
  const { item, art } = make(1, 'CourtService', [shape([0, 0, 185], [12, 400, 370], { solid: true, visible: false, type: 3 }), shape([0, -95, 85], [1.5, 190, 5.7], { group: 'moving' }), shape([0, 95, 85], [1.5, 190, 5.7], { group: 'moving' })], { apertureHalfWidth: 200 });
  assert.equal(art.belts.length, 2); assert.equal(item.door.collider.nativeShape, 3);
  item.door.opened = true; item.door.openedAt = 10; art.update(.45, 10.45);
  assert.ok(art.belts[0].scale.z < .07); assert.ok(Math.abs(art.moving.position.y) < 1e-12); assert.equal(item.door.collider.enabled, true);
  art.update(.3, 10.75); assert.ok(art.moving.position.y < -1.2); assert.equal(item.door.collider.enabled, false);
});

test('mechanism geometry is relative to the captured hinge rather than shifted twice', () => {
  const rawArt = { shapes: [shape([0, 0, 82], [93, 178, 9], { group: 'moving' })], moving: { position: [-45, 0, 82], rotation: [0, 0, 0] }, texts: [], meshes: [], lights: [] };
  const { art, item } = make(4, 'Box', [], { art: rawArt });
  const matrix = new THREE.Matrix4(); art.moving.children[0].getMatrixAt(0, matrix);
  assert.ok(new THREE.Vector3().setFromMatrixPosition(matrix).distanceTo(v(.45, 0, 0)) < 1e-6);
  item.active = true; item.machineState = { started: 5, reward: 'Carbine' }; art.update(.1, 5.3);
  assert.equal(art.prize.visible, true); assert.notEqual(art.prize.userData.weaponId, ''); assert.ok(art.prize.position.y > 1);
  art.update(.1, 7); assert.equal(art.prize.userData.weaponId, 'Carbine');
});

test('Pack hatch and prize follow source insertion, concealed work, and ready timings', () => {
  const { item, art } = make(6, 'Pack'); item.active = true; item.machineState = { started: 5, reward: 'Carbine' };
  art.update(.1, 5.3); assert.ok(Math.abs(art.moving.position.y - 1.588) < 1e-12); assert.equal(art.prize.visible, true); assert.equal(art.prize.userData.tuned, false);
  art.update(.1, 6); assert.equal(art.prize.visible, false); art.update(.1, 7.2); assert.equal(art.prize.visible, true); assert.equal(art.prize.userData.tuned, false);
  art.update(.1, 7.5); assert.equal(art.prize.userData.tuned, true); assert.equal(art.prize.position.x, .91);
  item.active = false; art.update(.1, 8); assert.equal(art.prize.visible, false);
});

test('perk and wall use events animate source positions without changing collision', () => {
  const perk = make(5, 'Revive'); perk.item.started = 1; perk.art.update(.1, 1.625); assert.ok(perk.art.moving.position.distanceTo(nativePosition([64, -13, 64])) < 1e-12);
  const wall = make(3, 'Carbine'); wall.item.started = 1; wall.art.update(.1, 1.225); assert.ok(wall.art.prize.position.distanceTo(nativePosition([25, 0, 108])) < 1e-12);
});

test('real Inbetween Pack stays authored and can be used from a clear source-focus position', async () => {
  await loadNativeRuntime(fs.readFileSync(new URL('../public/assets/native/motel-world.wasm', import.meta.url)));
  const nativeData = generateNativeWorld({ venue: 'Inbetween', size: 1, seed: '692060237', facilitySeed: 16417 });
  const world = new NativeWorld(new THREE.Scene(), { venue: 'Inbetween', size: 1, seed: '692060237', nativeData });
  for (const room of world.rooms) room.opened = true; for (const door of world.doors) { door.opened = true; door.openedAt = -Infinity; } world.update(1, 2, world.spawn);
  const pack = world.interactables.find(item => item.type === 'pack'), source = nativeData.stations.find(station => station.id === pack.id);
  assert.ok(pack.stationPosition.distanceTo(nativePosition(source.position)) < 1e-12);
  const feet = pack.stationPosition.clone().addScaledVector(pack.forward, 1.2); feet.y = world.groundY(feet.x, feet.z, feet.y);
  assert.equal(world.canMove(feet.x, feet.z, feet.y, .32), true);
  const eye = feet.clone().add(v(0, 1.54)), direction = pack.usePosition.clone().sub(eye), distance = direction.length(); assert.ok(distance < 2.45);
  assert.ok(world.raycastDistance(eye, direction.normalize(), distance, new Set(pack.colliders)) >= distance - .06); world.dispose();
});
