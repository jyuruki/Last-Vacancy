import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NativeCollision, nativePosition, nativeQuaternion } from '../src/native-collision.js';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const native = p => [p.x * 100, p.z * 100, p.y * 100];
const shape = (position, size, type = 0, yaw = 0) => [type, 0, ...native(position), ...native(size), 0, yaw, 0, true, 0];
const floor = shape(v(0, -.1, 0), v(30, .2, 30));
function fixture(shapes = [], extra = {}) {
  const data = { rooms: [{ id: 0, center: [0, 0, 0], half: [1500, 1500], height: 500 }], shapes: [floor, ...shapes], passages: [], interiors: [], meshes: [], ...extra };
  const world = { rooms: data.rooms.map(room => ({ ...room, opened: true, center: nativePosition(room.center) })), doors: [], colliders: [] };
  return { data, world, collision: new NativeCollision(data, world) };
}

test('native coordinates and rotated axes use the same reflected basis as rendering', () => {
  assert.deepEqual(nativePosition([120, -230, 340]).toArray(), [1.2, 3.4, -2.3]);
  assert.ok(v(1, 0, 0).applyQuaternion(nativeQuaternion(0, 90, 0)).distanceTo(v(0, 0, 1)) < 1e-12);
  assert.ok(v(1, 0, 0).applyQuaternion(nativeQuaternion(90, 0, 0)).distanceTo(v(0, 1, 0)) < 1e-12);
  assert.ok(v(0, 1, 0).applyQuaternion(nativeQuaternion(0, 0, 90)).distanceTo(v(0, 0, 1)) < 1e-12);
});

test('a diagonal native wall blocks its surface without filling its enclosing rectangle', () => {
  const { collision: c } = fixture([shape(v(0, 1.5, 0), v(6, 3, .12), 0, 45)]);
  assert.equal(c.canMove(1, 1, 0), false);
  assert.equal(c.canMove(-1, 1, 0), true);
  assert.ok(c.raycastDistance(v(-1, 1, 1), v(1, 0, -1), 5) < 1.5);
  assert.ok(Math.abs(c.groundY(-1, 1, 0)) < 1e-9);
});

test('standing and crouched capsules keep overhead clearance and rounded cylinder corners', () => {
  const { collision: beam } = fixture([shape(v(0, 1.3, 0), v(4, .3, 4))]);
  assert.equal(beam.canMove(0, 0, 0, .32, 1.76), false);
  assert.equal(beam.canMove(0, 0, 0, .32, 1.04), true);
  const { collision: cylinder } = fixture([shape(v(0, 1, 0), v(2, 2, 2), 1)]);
  assert.equal(cylinder.canMove(.8, .8, 0, .05), true);
  assert.equal(cylinder.canMove(.72, .72, 0, .05), false);
});

test('pawn-only glass guards block movement while leaving weapon and focus rays clear', () => {
  const { collision: c } = fixture([shape(v(0, 1.1, 0), v(.1, 2.2, 3), 3)]);
  assert.equal(c.canMove(0, 0, 0), false);
  assert.equal(c.raycastDistance(v(-1, 1, 0), v(1, 0, 0), 3), 3);
  assert.equal(c.groundY(0, 0, 2), 0);
});

test('closed native passage gates block movement, sight and navigation until purchased', () => {
  const rooms = [{ id: 0, center: [-500, 0, 0], half: [300, 300], height: 400 }, { id: 1, center: [500, 0, 0], half: [300, 300], height: 400 }];
  const passages = [{ a: 0, b: 1, side: 1, width: 150, widths: [150, 150], gateDepth: 200, path: [[-200, 0, 0], [200, 0, 0]] }];
  const { world, collision: c } = fixture([], { rooms, passages });
  world.rooms[1].opened = false;
  const door = { id: 0, a: 0, b: 1, pos: v(), width: 3, height: 2.8, quaternion: new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), Math.PI / 2), opened: false, collider: { enabled: true } };
  world.doors.push(door);
  assert.equal(c.canMove(-.2, 0, 0), false);
  assert.ok(Math.abs(c.raycastDistance(v(-1, 1, 0), v(1, 0, 0), 4) - .91) < 1e-9);
  assert.deepEqual(c.path(v(-5, 0, 0), v(5, 0, 0)), []);
  door.opened = true; world.rooms[1].opened = true;
  assert.equal(c.canMove(-.2, 0, 0), false, 'the opening animation retains collision until its slab clears');
  door.collider.enabled = false;
  assert.equal(c.canMove(0, 0, 0), true);
  const route = c.path(v(-.5, 0, 0), v(5, 0, 0));
  assert.ok(route.length > 0);
  assert.ok(route.every(point => point.x >= -.5), 'a resident already in a passage continues forward');
  assert.ok(route.at(-1).distanceTo(v(5, 0, 0)) < 1e-9);
});

test('authored moving gate poses and source trail closure flags update collision live', () => {
  const { collision: c, world } = fixture();
  const collider = { position: v(0, 1.4, 0), half: v(1.5, 1.4, .09), quaternion: new THREE.Quaternion(), enabled: true, nativeShape: 0 };
  world.doors.push({ pos: v(), opened: true, collider });
  assert.equal(c.canMove(0, 0, 0), false);
  collider.position = v(0, 4, 0);
  assert.equal(c.canMove(0, 0, 0), true, 'the cached OBB follows its source moving group');
  const curtain = { solid: true, visible: false, room: 0, vertices: [[0, -200, 0], [0, 200, 0], [0, 200, 300], [0, -200, 300]], indices: [0, 1, 2, 0, 2, 3] };
  const next = fixture([], { meshes: [curtain], trailClosures: [{ a: 0, b: 1, meshes: [0] }] });
  next.world.rooms.push({ id: 1, opened: false });
  assert.equal(next.collision.canMove(0, 0, 0), false);
  assert.equal(next.collision.raycastDistance(v(-1, 1, 0), v(1, 0, 0), 2), 2);
  next.world.rooms[1].opened = true;
  assert.equal(next.collision.canMove(0, 0, 0), true);
});

test('native triangle ramps and individual treads remain walkable without removing walls', () => {
  const mesh = { solid: true, room: 0, vertices: [[0, -200, 0], [400, -200, 200], [400, 200, 200], [0, 200, 0]], indices: [0, 1, 2, 0, 2, 3] };
  const { collision: ramp } = fixture([], { meshes: [mesh] });
  for (let x = .2; x < 4; x += .2) {
    const y = ramp.groundY(x, 0, x / 2);
    assert.ok(Math.abs(y - x / 2) < 1e-9);
    assert.equal(ramp.canMove(x, 0, y, .28), true, `resident can climb slope at ${x}`);
    assert.equal(ramp.canMove(x, 0, y, .32), true, `player can climb slope at ${x}`);
  }
  const { collision: stairs } = fixture(Array.from({ length: 12 }, (_, n) => shape(v(n * .25 + .125, (n + 1) * .07, 0), v(.25, (n + 1) * .14, 1.8))));
  for (let n = 0; n < 12; n++) {
    const y = stairs.groundY(n * .25 + .08, 0, n * .14);
    assert.ok(Math.abs(y - (n + 1) * .14) < 1e-8);
    assert.equal(stairs.canMove(n * .25 + .08, 0, y, .28), true);
  }
});

test('focus rays can ignore the target station, finite rays retain it and unlimited rays terminate', () => {
  const { collision: c, world } = fixture();
  const collider = { min: v(.8, 0, -.5), max: v(1, 2, .5), enabled: true };
  world.colliders.push(collider);
  assert.equal(c.raycastDistance(v(0, 1, 0), v(1, 0, 0), 5), .8);
  assert.equal(c.raycastDistance(v(0, 1, 0), v(1, 0, 0), 5, new Set([collider])), 5);
  assert.equal(c.raycastDistance(v(0, 1, 0), v(1, 0, 0), Infinity), .8);
  collider.enabled = false;
  assert.equal(c.raycastDistance(v(0, 1, 0), v(1, 0, 0), 5), 5);
});

test('short hand traces and long diagonal rays cross cell boundaries in either direction', () => {
  const edge = 5.12;
  const {collision:c} = fixture([
    shape(v(edge + .08, 1, 0), v(.02, 2, 1)),
    shape(v(-edge - .2, 1, -edge - .2), v(.1, 2, .1))
  ]);
  assert.ok(Math.abs(c.raycastDistance(v(edge-.1,1,0),v(1,0,0),.4)-.17)<1e-6);
  assert.equal(c.raycastDistance(v(edge-.1,1,0),v(1,0,0),.15),.15);
  const distance = (edge + .15) * Math.SQRT2;
  assert.ok(Math.abs(c.raycastDistance(v(0,1,0),v(-1,0,-1),Infinity)-distance)<1e-6);
  assert.ok(Math.abs(c.raycastDistance(v(-7,1,-7),v(1,0,1),10)-(7-edge-.25)*Math.SQRT2)<1e-6);
  assert.ok(Math.abs(c.raycastDistance(v(0,1,0),v(0,-1,0),2)-1)<1e-6);
});
