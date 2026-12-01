import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as THREE from 'three';
import { autoFireIntent, autoFireTarget } from '../src/auto-fire.js';
import { EnemyDirector } from '../src/enemies.js';
import { makeWeapon, weaponStats } from '../src/rules.js';
import { advanceReload, SURVIVOR } from '../src/player-native.js';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function fixture(t, weapon = 'Pistol') {
  const room = { id: 0, name: 'Test room', center: v(), w: 300, d: 300, level: 0, opened: true };
  const world = { seed: 1327, venue: 'TerminalZero', rooms: [room], doors: [],
    roomAt: () => room, canMove: () => true, groundY: () => 0,
    path: (a, b) => [b.clone()], raycastDistance: (o, d, max) => max };
  const director = new EnemyDirector(new THREE.Scene(), world, {});
  t.after(() => director.dispose());
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1.2, 0); camera.updateMatrixWorld(true);
  const direction = v(0, 0, -1);
  const game = { state: 'playing', health: 100, time: 1, slot: 0, weapons: [makeWeapon(weapon)],
    nextShot: 0, knifeUntil: 0, reloadUntil: 0, burstLeft: 0, infiniteUntil: 0,
    director, perks: new Set(), curse: '', shotId: 0, recoil: 0, pitch: 0, yaw: 0,
    position: v(), velocity: v(), grounded: true, bob: 0, aimBlend: 0, slowUntil: 0,
    instaUntil: 0, doubleUntil: 0, points: 0, rng: () => .5 };
  const options = { inputActive: true };
  const target = () => autoFireTarget(game, camera.position, direction, options);
  const spawn = (position = v(0, 0, -5)) => director.spawn('normal', position, { wave: 100, mutations: [], stationary: true, practice: true });
  return { world, director, camera, direction, game, options, target, spawn };
}

// Exercise the actual browser combat path without constructing the DOM or a
// WebGL renderer. Only sound and visual effects are substituted; ammo, damage,
// reload and burst scheduling are the functions used by the live game.
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const combat = main.slice(main.indexOf('function current()'), main.indexOf('function weaponColor('));
const reload = main.slice(main.indexOf('function reload()'), main.indexOf('function switchWeapon('));
const burst = main.split('\n').find(line => line.startsWith(' if(game.burstLeft&&game.time>=game.nextBurst)'));
function shooting(f) {
  const context = vm.createContext({ ...f, THREE, weaponStats, SURVIVOR,
    active: () => f.game.state === 'playing', clamp: THREE.MathUtils.clamp,
    visualRandom: () => .5, sound: { play() {} }, beam() {}, applyWonder() {}, hitUntil: 0 });
  vm.runInContext(`${combat}\n${reload}\nfunction advanceBurst(){${burst}}`, context);
  return {
    step() { context.advanceBurst(); if (f.target()) context.trigger(); },
    trigger: () => context.trigger(),
  };
}

const cameraUpdate = main.slice(main.indexOf('function updatePlayerCamera('), main.indexOf('function tick('));
const movementSelection = main.slice(main.indexOf(' const lookScale=state.aim'), main.indexOf(' const vx='));
function movement(f) {
  const profile = { data: { settings: { autoFire: true } } };
  const context = vm.createContext({ ...f, THREE, SURVIVOR, autoFireIntent, profile,
    input: { active: true }, document: { hidden: false }, clamp: THREE.MathUtils.clamp });
  vm.runInContext(`${cameraUpdate}\nfunction selectMovement(state){const sensitivity=1,dt=.016;${movementSelection}\nreturn {sprint,speed,autoIntent:!!autoIntent};}`, context);
  return { profile, select: (state = {}) => context.selectMovement({ fire: false, sprint: true,
    x: 0, y: 1, dx: 0, dy: 0, crouch: false, aim: false, ...state }) };
}

test('the exact crosshair ray acquires torso/head hits and stops when aim leaves a zombie', t => {
  const f = fixture(t), zombie = f.spawn();
  assert.equal(f.target()?.enemy, zombie);
  assert.equal(f.target()?.region, 'torso');
  f.camera.position.y = 1.61;
  assert.equal(f.target()?.region, 'head');
  f.direction.set(.4, 0, -1).normalize();
  assert.equal(f.target(), null);
  f.direction.set(0, 0, 1);
  assert.equal(f.target(), null);
});

test('walls and closed doors block acquisition, while opening a line of sight permits it', t => {
  const f = fixture(t), zombie = f.spawn();
  f.world.raycastDistance = () => 2;
  assert.equal(f.target(), null);
  f.world.raycastDistance = (o, d, max) => max;
  assert.equal(f.target()?.enemy, zombie);
});

test('corpses do not trigger, converted allies block shots, and conversion expiry restores targeting', t => {
  const f = fixture(t), near = f.spawn(v(0, 0, -3)), far = f.spawn(v(0, 0, -7));
  near.convertedUntil = 5;
  assert.equal(f.target(), null);
  f.game.time = 5;
  assert.equal(f.target()?.enemy, near);
  near.alive = false;
  assert.equal(f.target()?.enemy, far);
  far.alive = false;
  assert.equal(f.target(), null);
});

test('auto-fire respects the same 120-metre shot range and ignores zombies outside it', t => {
  const f = fixture(t);
  f.spawn(v(0, 0, -121));
  assert.equal(f.target(), null);
  const near = f.spawn(v(0, 0, -119));
  assert.equal(f.target()?.enemy, near);
});

test('menus, death, inactive input, hidden pages and disabling the setting prevent firing', t => {
  const f = fixture(t); f.spawn();
  for (const state of ['paused', 'ended', 'loading', 'menu']) {
    f.game.state = state;
    assert.equal(f.target(), null, state);
  }
  f.game.state = 'playing'; f.game.health = 0;
  assert.equal(f.target(), null);
  f.game.health = 100;
  for (const [key, value] of [['inputActive', false], ['hidden', true], ['enabled', false]]) {
    f.options[key] = value;
    assert.equal(f.target(), null, key);
    delete f.options[key]; f.options.inputActive = true;
  }
  assert.ok(f.target());
});

test('weapon custody, melee, reload and a pending burst suppress additional automatic triggers', t => {
  const f = fixture(t); f.spawn();
  for (const [key, value] of [['weaponInMachine', true], ['knifeUntil', 2], ['reloadUntil', 2], ['burstLeft', 2], ['nextShot', 2]]) {
    f.game[key] = value;
    assert.equal(f.target(), null, key);
    f.game[key] = 0;
  }
  assert.ok(f.target());
});

test('semi-automatic and automatic weapons use the ordinary shot cadence, ammunition and damage', t => {
  for (const id of ['Pistol', 'Carbine']) {
    const f = fixture(t, id), zombie = f.spawn(), gun = f.game.weapons[0], spec = weaponStats(gun), fire = shooting(f);
    const ammo = gun.mag, health = zombie.health;
    fire.step();
    assert.equal(gun.mag, ammo - 1);
    assert.equal(gun.shots, 1);
    assert.equal(zombie.health, health - spec.damage);
    f.game.time += spec.interval / 2; fire.step();
    assert.equal(gun.shots, 1, 'holding the crosshair cannot bypass cooldown');
    f.game.time = f.game.nextShot; fire.step();
    assert.equal(gun.shots, 2, `${id} retriggers without a fire-button press`);
    assert.equal(gun.mag, ammo - 2);
    f.direction.set(0, 0, 1); f.game.time = f.game.nextShot; fire.step();
    assert.equal(gun.shots, 2, 'aiming away stops subsequent shots');
    fire.trigger();
    assert.equal(gun.shots, 3, 'manual firing still works without an acquired target');
  }
});

test('automatic burst triggering completes the normal burst once and does not duplicate rounds', t => {
  const f = fixture(t, 'Burst'); f.spawn();
  const gun = f.game.weapons[0], ammo = gun.mag, fire = shooting(f);
  fire.step();
  assert.equal(gun.shots, 1); assert.equal(f.game.burstLeft, 2);
  f.game.time = f.game.nextBurst; fire.step();
  assert.equal(gun.shots, 2); assert.equal(f.game.burstLeft, 1);
  f.game.time = f.game.nextBurst; fire.step();
  assert.equal(gun.shots, 3); assert.equal(f.game.burstLeft, 0);
  assert.equal(gun.mag, ammo - 3);
  f.game.time = f.game.nextShot; fire.step();
  assert.equal(gun.shots, 4); assert.equal(f.game.burstLeft, 2);
});

test('auto-fire preserves empty-magazine delay, reload seating and exhaustion of ammunition', t => {
  const f = fixture(t); f.spawn();
  const gun = f.game.weapons[0], fire = shooting(f); gun.mag = 1; gun.reserve = 3;
  fire.step();
  assert.equal(gun.mag, 0);
  const autoReloadAt = f.game.autoReloadAt;
  assert.equal(autoReloadAt, 1 + SURVIVOR.autoReloadDelay);
  f.game.time = autoReloadAt - .001; fire.step();
  assert.equal(f.game.reloadUntil, 0, 'auto-fire must not force an early reload');
  f.game.time = Math.max(autoReloadAt, f.game.nextShot); fire.step();
  assert.ok(f.game.reloadUntil > f.game.time);
  f.game.time = f.game.reloadUntil - .01;
  advanceReload(f.game, f.game.time, gun, weaponStats(gun).magazine); fire.step();
  assert.equal(gun.mag, 3); assert.equal(gun.reserve, 0); assert.equal(gun.shots, 1);
  f.game.time = f.game.reloadUntil;
  advanceReload(f.game, f.game.time, gun, weaponStats(gun).magazine); fire.step();
  assert.equal(gun.mag, 2); assert.equal(gun.shots, 2);
  gun.mag = 0; f.game.time = f.game.nextShot;
  assert.equal(f.target(), null, 'an exhausted weapon does not repeatedly click');
  f.game.infiniteUntil = f.game.time + 1; fire.step();
  assert.equal(gun.mag, 0); assert.equal(gun.shots, 3, 'the ordinary infinite-ammo effect still works');
});

test('a burst interrupted by an empty magazine cannot leave a negative pending-burst counter', t => {
  const f = fixture(t, 'Burst'); f.spawn();
  const gun = f.game.weapons[0], fire = shooting(f); gun.mag = 1;
  fire.step();
  f.game.time = f.game.nextBurst; fire.step();
  assert.equal(f.game.burstLeft, 0);
  assert.ok(f.game.reloadUntil > f.game.time);
});

test('crosshair firing suppresses sprint like manual fire, including cooldowns and pending burst rounds', t => {
  for (const id of ['Pistol', 'Burst']) {
    const f = fixture(t, id); f.spawn();
    const controls = movement(f);
    const acquired = controls.select();
    assert.equal(acquired.autoIntent, true);
    assert.equal(acquired.sprint, false);
    assert.equal(acquired.speed, SURVIVOR.walk);
    f.game.nextShot = 5;
    assert.equal(controls.select().sprint, false, 'cooldown does not flicker sprint');
    f.game.burstLeft = 2;
    assert.equal(controls.select().sprint, false, 'the trigger stays held during a burst');
    controls.profile.data.settings.autoFire = false;
    assert.equal(controls.select({ fire: true }).speed, acquired.speed, 'same movement as manual fire');
    assert.equal(controls.select({ fire: false }).speed, SURVIVOR.sprint, 'disabled auto-fire permits sprint');
  }
});

test('current-frame look and eye changes drive intent, and losing a target restores sprint immediately', t => {
  const f = fixture(t); f.spawn();
  const controls = movement(f);
  assert.equal(controls.select().sprint, false);
  assert.equal(f.camera.position.y, SURVIVOR.eye);
  assert.equal(controls.select({ dx: Math.PI / .0023 }).sprint, true, 'new look direction is used this frame');
  f.game.yaw = 0;
  assert.equal(controls.select({ crouch: true }).autoIntent, true);
  assert.equal(f.camera.position.y, SURVIVOR.crouchEye, 'crouch uses the current eye height');
  f.world.raycastDistance = () => 2;
  assert.equal(controls.select().sprint, true, 'an intervening wall releases target intent');
});

test('target acquisition never scans the world for empty aim and bounds occlusion to the nearest hit', t => {
  const f = fixture(t), ranges = [];
  f.world.raycastDistance = (o, d, max) => { ranges.push(max); return max; };
  const intent = () => autoFireIntent(f.game, f.camera.position, f.direction, f.options);
  assert.equal(intent(), null); assert.equal(f.target(), null);
  assert.equal(ranges.length, 0, 'no enemy means no world trace');
  f.spawn(v(2, 0, -5));
  assert.equal(intent(), null); assert.equal(ranges.length, 0, 'off-axis enemies need no world trace');
  const near = f.spawn(v(0, 0, -5)); f.spawn(v(0, 0, -20));
  const hit = intent();
  assert.equal(hit.enemy, near); assert.equal(ranges.length, 1);
  assert.equal(ranges[0], hit.distance); assert.ok(ranges[0] < 5);
  near.convertedUntil = 10;
  assert.equal(intent(), null); assert.equal(ranges.length, 1, 'an ally first cannot acquire the hostile behind');
  near.convertedUntil = 0; f.game.nextShot = 2;
  assert.ok(intent()); const count = ranges.length;
  assert.equal(f.target(), null); assert.equal(ranges.length, count, 'no second occlusion query during cooldown');
  const controls = movement(f);
  controls.select({ sprint: false }); controls.select({ fire: true });
  assert.equal(ranges.length, count, 'movement needs no acquisition when sprint is not requested or manual fire already blocks it');
  controls.select();
  assert.equal(ranges.length, count + 1, 'sprint intent needs only one bounded occlusion query');
});

test('post-movement acquisition rechecks visibility instead of firing from stale movement intent', t => {
  const f = fixture(t); f.spawn();
  const intent = () => autoFireIntent(f.game, f.camera.position, f.direction, f.options);
  assert.ok(intent());
  f.camera.position.x = 2;
  assert.equal(f.target(), null, 'movement that leaves the ray cannot fire at the previous target');
  f.camera.position.x = 0;
  assert.ok(intent());
  f.world.raycastDistance = () => 1;
  assert.equal(f.target(), null, 'changed occlusion must be checked again before a trigger');
});
