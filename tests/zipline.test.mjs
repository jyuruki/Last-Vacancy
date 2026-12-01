import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NativeZiplineRide, canBoardZipline, ziplineConnected, ziplinePrompt } from '../src/zipline.js';

function fixture() {
  const line = { feet: [[0, 0, 0], [4700, 0, 0]], cable: [[0, 0, 206], [2350, 0, 206], [4700, 0, 206]], areas: [0, 1], names: ['Trailhead', 'Lookout'], length: 4700 };
  const world = { rooms: [{ opened: true }, { opened: true }], nativeData: { ziplines: [line] } };
  const actor = { position: new THREE.Vector3(), velocity: new THREE.Vector3(9, 1, 2), health: 100, yaw: 2.1, pitch: -.2, invulnUntil: 0 };
  return { world, actor, item: { socket: 0 }, line };
}

test('source zipline requires both trails open and enforces native boarding distance and height', () => {
  const { world, actor, item } = fixture();
  assert.equal(ziplineConnected(world, item), true); assert.equal(canBoardZipline(world, item, actor), true); assert.match(ziplinePrompt(world, item), /Ride zipline to Lookout/);
  world.rooms[1].opened = false; assert.equal(canBoardZipline(world, item, actor), false); assert.match(ziplinePrompt(world, item), /Open the trail/);
  world.rooms[1].opened = true; actor.position.x = 2.46; assert.equal(canBoardZipline(world, item, actor), true); actor.position.x = 2.461; assert.equal(canBoardZipline(world, item, actor), false);
  actor.position.set(0, 1.18, 0); assert.equal(canBoardZipline(world, item, actor), false);
});

test('ride uses original 23.5m/s duration, 10% ramp, exact destination feet and free look', () => {
  const { world, actor, item } = fixture(), ride = new NativeZiplineRide(null, world, item, actor, 10);
  assert.ok(Math.abs(ride.duration - 47.03 / 23.5) < 1e-9); assert.equal(ride.locksMovement, true); assert.deepEqual(actor.velocity.toArray(), [0, 0, 0]);
  ride.update(.01, 10 + ride.duration * .1, actor); assert.ok(Math.abs(actor.position.x - ride.length / 18) < 1e-9);
  ride.update(.01, 10 + ride.duration * .5, actor); assert.ok(Math.abs(actor.position.x - ride.length * .5) < 1e-9);
  assert.equal(actor.yaw, 2.1); assert.equal(actor.pitch, -.2); assert.equal(actor.invulnUntil, 0);
  assert.equal(ride.update(.01, 10 + ride.duration, actor), true); assert.ok(actor.position.distanceTo(new THREE.Vector3(47, .03, 0)) < 1e-9); assert.equal(actor.grounded, false); assert.equal(ride.fadeOpacity, 0);
});

test('reverse socket reverses cable; incapacitated riders still finish without immunity', () => {
  const { world, actor } = fixture(); actor.position.set(47, 0, 0);
  const ride = new NativeZiplineRide(null, world, { socket: 1 }, actor, 0); actor.health = 0;
  assert.equal(ride.route[1].x, 47); assert.equal(ride.update(1, ride.duration, actor), true);
  assert.ok(actor.position.distanceTo(new THREE.Vector3(0, .03, 0)) < 1e-9); assert.equal(actor.health, 0); assert.equal(actor.invulnUntil, 0);
});

test('short cables still take one second and the trolley is released on disposal', () => {
  const { world, actor, item, line } = fixture(); line.feet[1] = [100, 0, 0]; line.cable = [[0, 0, 206], [100, 0, 206]];
  const scene = new THREE.Scene(), ride = new NativeZiplineRide(scene, world, item, actor, 0);
  assert.equal(ride.duration, 1); assert.equal(scene.children.length, 1); assert.equal(ride.update(.999, .999, actor), false); assert.equal(ride.update(.001, 1, actor), true);
  ride.dispose(); ride.dispose(); assert.equal(scene.children.length, 0);
});
