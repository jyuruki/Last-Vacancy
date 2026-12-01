import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TransitRide, findTransitLanding, transitStationTransform } from '../src/transit.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} should equal ${b}`);
const vectorNear = (a, b) => { near(a.x, b.x); near(a.y, b.y); near(a.z, b.z); };

function setup(venue = 'TerminalZero') {
  const scene = new THREE.Scene();
  const upper = venue === 'Vertigo' ? 5.4 : 0;
  const rooms = [
    { id: 0, center: new THREE.Vector3(0, 0, 0), opened: true, address: 'Origin' },
    { id: 1, center: new THREE.Vector3(20, upper, 20), opened: true, address: 'Destination' },
  ];
  const world = {
    venue, rooms, spawn: new THREE.Vector3(0, 0, 2), obstructDestination: false,
    roomAt(p) { return rooms.find(r => Math.abs(p.x - r.center.x) < 5 && Math.abs(p.z - r.center.z) < 5 && Math.abs(p.y - r.center.y) < .5); },
    canMove(x, z, y, radius) {
      const room = this.roomAt({ x, y, z });
      return !!room && room.opened && !(this.obstructDestination && room.id === 1) && Math.abs(x - room.center.x) < 5 - radius && Math.abs(z - room.center.z) < 5 - radius;
    },
  };
  const destination = { roomId: 1, label: 'Destination', stationPosition: new THREE.Vector3(16, upper, 20), forward: new THREE.Vector3(1, 0, 0), pos: new THREE.Vector3(17.66, upper, 20), readyAt: 0 };
  const item = { roomId: 0, destination, destinationLabel: 'Destination', stationPosition: new THREE.Vector3(-4, 0, 0), forward: new THREE.Vector3(1, 0, 0), pos: new THREE.Vector3(-2.34, 0, 0) };
  const player = { position: item.pos.clone(), velocity: new THREE.Vector3(), yaw: 0, pitch: .3, health: 100, invulnUntil: 17, director: { enemies: [] } };
  const ride = new TransitRide(scene, world, item, player, 0);
  return { scene, world, rooms, item, destination, player, ride };
}

test('mirror transfer uses .66 seconds, preserves health/invulnerability and registers followers', () => {
  const h = setup('Inbetween'), before = h.player.position.clone();
  assert.equal(h.ride.update(.65, .65, h.player), false);
  vectorNear(h.player.position, before);
  assert.equal(h.ride.cabin, null);
  assert.equal(h.ride.update(.01, .66, h.player), true);
  assert.equal(h.ride.delivered, true);
  vectorNear(h.player.position, new THREE.Vector3(17.55, .06, 20));
  near(h.player.yaw, -Math.PI / 2);
  assert.equal(h.player.pitch, 0);
  assert.equal(h.player.health, 100);
  assert.equal(h.player.invulnUntil, 17);
  assert.equal(h.world.mirrorTransit.source, h.item);
  assert.equal(h.world.mirrorTransit.destination, h.destination);
  near(h.world.mirrorTransit.nextFollowerAt, 2.11);
  assert.equal(h.item.readyAt, 8);
  assert.equal(h.destination.readyAt, 0);
  h.ride.dispose();
});

for (const [venue, duration] of [['Vertigo', 2.75], ['TerminalZero', 3.85]]) {
  test(`${venue} boards at .40s, moves a visible cabin and arrives at ${duration}s`, () => {
    const h = setup(venue);
    h.ride.update(.39, .39, h.player);
    assert.equal(h.ride.riding, false);
    assert.equal(h.ride.cabin, null);
    h.ride.update(.01, .40, h.player);
    assert.equal(h.ride.riding, true);
    assert.equal(h.ride.cabin.parent, h.scene);
    near(h.player.position.y, h.ride.start.y + .06);
    near(h.ride.fadeOpacity, .88);
    const middle = .42 + (duration - .80) / 2;
    h.ride.update(middle - .40, middle, h.player);
    vectorNear(h.ride.position, h.ride.start.clone().lerp(h.ride.end, .5));
    near(h.ride.fadeOpacity, 0);
    if (venue === 'Vertigo') {
      near(h.ride.position.x, 109);
      near(h.player.yaw, -3 * Math.PI / 2);
    } else {
      near(h.ride.position.y, -6.7);
      near(h.player.yaw, -3 * Math.PI / 4);
      assert.equal(h.ride.tunnelBars.count, 10);
    }
    assert.equal(h.ride.update(duration - middle - .001, duration - .001, h.player), false);
    assert.equal(h.ride.update(.001, duration, h.player), true);
    assert.equal(h.ride.delivered, true);
    assert.equal(h.ride.riding, false);
    assert.equal(h.ride.cabin.visible, false);
    assert.equal(h.item.active, false);
    near(h.player.position.y, h.rooms[1].center.y + .06);
    assert.equal(h.player.invulnUntil, 17);
    h.ride.dispose();
  });
}

test('walking stays bounded inside a moving carriage without resetting look direction', () => {
  const h = setup();
  h.ride.update(.4, .4, h.player);
  const local = new THREE.Vector3(10, 2, -5).applyQuaternion(h.ride.cabinRotation);
  h.player.position.copy(h.ride.position).add(local);
  h.player.yaw = .123;
  h.player.pitch = .456;
  h.ride.update(.5, .9, h.player);
  const clamped = h.player.position.clone().sub(h.ride.position).applyQuaternion(h.ride.inverseRotation);
  vectorNear(clamped, new THREE.Vector3(1.7, .35, -.48));
  near(h.player.yaw, .123);
  near(h.player.pitch, .456);
  h.ride.dispose();
});

test('occupied arrival positions are skipped and a fully blocked stop returns the rider', () => {
  const h = setup();
  const first = findTransitLanding(h.world, h.destination, h.player);
  h.player.director.enemies.push({ alive: true, position: first.clone() });
  const next = findTransitLanding(h.world, h.destination, h.player);
  assert.ok(next && next.distanceTo(first) >= 3.15);
  h.ride.update(.4, .4, h.player);
  h.world.obstructDestination = true;
  h.ride.update(3.45, 3.85, h.player);
  assert.equal(h.ride.delivered, false);
  assert.equal(h.ride.failed, true);
  vectorNear(h.player.position, new THREE.Vector3(-2.34, .12, 0));
  assert.equal(h.player.invulnUntil, 17);
  h.ride.dispose();
});

test('walking away before boarding cancels delivery without pulling the player back', () => {
  const h = setup();
  h.player.position.set(3, 0, 0);
  h.ride.update(.4, .4, h.player);
  assert.equal(h.ride.riding, false);
  h.ride.update(3.45, 3.85, h.player);
  assert.equal(h.ride.failed, true);
  vectorNear(h.player.position, new THREE.Vector3(3, 0, 0));
  h.ride.dispose();
});

test('station transforms support parented browser fixtures and explicit native coordinates', () => {
  const parent = new THREE.Group(), model = new THREE.Group();
  parent.position.set(10, 2, 20); parent.rotation.y = Math.PI / 2;
  model.position.set(0, 0, -5); parent.add(model);
  const result = transitStationTransform({ model });
  vectorNear(result.position, new THREE.Vector3(5, 2, 20));
  vectorNear(result.forward, new THREE.Vector3(1, 0, 0));
  near(result.yaw, -Math.PI / 2);
  const native = transitStationTransform({ model, stationPosition: { x: 4, y: 5, z: 6 }, forward: { x: -1, y: 0, z: 0 } });
  vectorNear(native.position, new THREE.Vector3(4, 5, 6));
  near(native.yaw, Math.PI / 2);
});

test('ride cleanup frees its geometry/materials once and removes the cabin', () => {
  const h = setup();
  h.ride.update(.4, .4, h.player);
  let geometryDisposed = 0, materialsDisposed = 0;
  h.ride.boxGeometry.addEventListener('dispose', () => geometryDisposed++);
  for (const material of h.ride.materials.values()) material.addEventListener('dispose', () => materialsDisposed++);
  const count = h.ride.materials.size;
  h.ride.dispose();
  h.ride.dispose();
  assert.equal(geometryDisposed, 1);
  assert.equal(materialsDisposed, count);
  assert.equal(h.scene.children.length, 0);
  assert.equal(h.item.active, false);
});
