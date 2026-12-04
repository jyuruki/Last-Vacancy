import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NativeExpeditions, pactForStock } from '../src/expeditions.js';
import { makeWeapon } from '../src/rules.js';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function fixture(panelKind, stock = 0, extra = {}) {
  return { id: `panel-${panelKind}-${stock}`, nativeKind: 7, panelKind, stock, label: 'Fixture', roomId: 0, stationPosition: v(), forward: v(1), usePosition: v(0, 1.12), pos: v(1.66), ...extra };
}
function setup(items, hooks = {}) {
  const hits = [], stuns = [], launches = [], events = [], notices = [];
  const world = { interactables: items, rooms: [{ id: 0, center: v(), w: 20, d: 10, opened: true, districtSeed: 1 }, { id: 1, center: v(20), w: 20, d: 10, opened: true }], colliders: [],
    roomAt: p => world.rooms[p.x >= 10 ? 1 : 0], raycastDistance: (_o, _d, length) => length,
    groundY: () => 0, canMove: () => true };
  const director = { time: 0, enemies: [], fields: [],
    damage: (enemy, amount, context) => { hits.push({ enemy, amount, context }); enemy.health -= amount; },
    stun: (enemy, duration) => { stuns.push({ enemy, duration }); enemy.stunUntil = director.time + duration; },
    launch: (enemy, velocity) => launches.push({ enemy, velocity }),
    clearFieldsWhere: predicate => { const n = director.fields.length; director.fields = director.fields.filter(f => !predicate(f)); return n - director.fields.length; } };
  const game = { time: 0, health: 100, points: 10000, power: true, position: v(3), velocity: v(), perks: new Set(), curse: '', weapons: [makeWeapon('Pistol')], director };
  const module = new NativeExpeditions(world, { notice: message => notices.push(message), onEvent: (...args) => events.push(args), ...hooks });
  const update = time => { const dt = time - game.time; game.time = director.time = time; module.update(dt, time, game); };
  const enemy = (position = v(1.85), extra = {}) => ({ position, health: 1000, type: 'normal', alive: true, wakeUntil: 0, stunUntil: 0, radius: .28, ...extra });
  return { world, director, game, module, update, enemy, hits, stuns, launches, events, notices };
}

test('pact is fixed by source stock, costs 900 only on the second use, and cannot be replaced', () => {
  assert.deepEqual([0, 1, 2, 3].map(pactForStock), ['Glass Heart', 'Heavy Hand', 'Second Life', 'Glass Heart']);
  const item = fixture(9), { module, game, events } = setup([item]);
  assert.equal(module.interact(item, game).review, true); assert.equal(game.points, 10000); assert.equal(game.curse, '');
  assert.match(module.prompt(item, game, 11.99), /Accept Glass Heart/);
  assert.equal(module.interact(item, game, 11.99).changed, true); assert.equal(game.points, 9100); assert.equal(game.health, 65); assert.equal(game.curse, 'Glass Heart');
  assert.equal(module.interact(item, game, 12).changed, false); assert.equal(game.points, 9100);
  game.curse = 'Spent Pact'; assert.equal(module.prompt(item, game, 13), 'One pact per run');
  assert.deepEqual(events, [['Curse', 'Glass Heart']]);
});

test('pact review expires at 12 seconds and is specific to the player', () => {
  const item = fixture(9, 1), { module, game } = setup([item]);
  module.interact(item, game, 0); assert.equal(module.interact(item, game, 12).review, true); assert.equal(game.points, 10000);
  const other = { ...game }; assert.equal(module.interact(item, other, 13).review, true); assert.equal(other.curse, '');
  module.interact(item, other, 14); assert.equal(other.curse, 'Heavy Hand'); assert.equal(other.health, 100);
});

test('rare-room weapon claims obey power and custody, and charge once only after delivery', () => {
  const lab = fixture(8), market = fixture(10, 1); let available = false; const rewards = [];
  const { module, game } = setup([lab, market], { claimWeapon: id => { if (!available) return false; rewards.push(id); return true; } });
  assert.equal(module.interact(market, game).changed, false); assert.equal(game.points, 10000);
  available = true; game.power = false; assert.equal(module.interact(lab, game).changed, false);
  game.power = true; assert.equal(module.interact(lab, game).changed, true); assert.equal(game.points, 10000);
  assert.equal(module.interact(market, game).changed, true); assert.equal(game.points, 8350);
  assert.equal(module.interact(market, game).changed, false); assert.deepEqual(rewards, ['PatientZero', 'Hijacker']);
});

test('vault stock determines exact net points; ammo cache refills both guns without reducing larger reserves', () => {
  for (const [roll, expected] of [[0, 10650], [1, 9300], [2, 9700]]) {
    const item = fixture(7, roll), { module, game } = setup([item]);
    game.weapons = [makeWeapon('Pistol'), makeWeapon('Pistol')]; game.weapons[0].mag = 0; game.weapons[1].tier = 1; game.weapons[1].reserve = 900; game.reloadUntil = 100;
    module.interact(item, game); assert.equal(game.points, expected); assert.equal(module.interact(item, game).changed, false);
    if (roll) { assert.equal(game.weapons[0].mag, 12); assert.equal(game.weapons[1].mag, 24); assert.equal(game.weapons[1].reserve, 900); assert.equal(game.reloadUntil, 0); }
  }
});

test('vault ammunition includes Reserves stacks for both equipped weapons', () => {
  const item = fixture(7, 1), { module, game } = setup([item]);
  game.buffs = { Reserves: 3 };
  game.weapons = [makeWeapon('Pistol'), makeWeapon('Pistol')];
  game.weapons[0].reserve = game.weapons[1].reserve = 0;game.weapons[1].tier = 1;
  module.interact(item, game);
  assert.equal(game.weapons[0].reserve, 126);assert.equal(game.weapons[1].reserve, 222);
});

test('phase aperture needs activation and the native 1.75–3.00 second LOCK interval', () => {
  const item = fixture(11), claims = [], { module, game, events } = setup([item], { claimWeapon: id => { claims.push(id); return true; } });
  module.interact(item, game, 10); assert.equal(module.interact(item, game, 11.749).changed, false); assert.deepEqual(claims, []);
  assert.match(module.prompt(item, game, 11.75), /^LOCK/); assert.match(module.prompt(item, game, 13), /^SCAN/);
  assert.equal(module.interact(item, game, 14.75).changed, true); assert.deepEqual(claims, ['Fracture']); assert.deepEqual(events, [['QuestComplete', 'Phase Aperture']]);
});

test('anchor pays 375 once, needs no power, and can recharge after the world consumes it', () => {
  const item = fixture(13), { module, game, world } = setup([item]); game.power = false;
  assert.equal(module.interact(item, game).changed, true); assert.equal(game.points, 9625); assert.equal(world.anchored, true);
  assert.equal(module.interact(item, game).changed, false); world.anchored = false;
  assert.equal(module.interact(item, game).changed, true); assert.equal(game.points, 9250);
});

test('coil uses original price, power gate, pulse limit, health fraction and full on-plus-rest cooldown', () => {
  const item = fixture(4), { module, game, director, enemy, update, hits } = setup([item]);
  game.power = false; assert.equal(module.interact(item, game).changed, false); game.power = true;
  director.enemies = [enemy(v(1.8)), enemy(v(2.2)), enemy(v(2.5)), enemy(v(2.6))];
  module.interact(item, game); assert.equal(game.points, 9400); update(.01);
  assert.equal(hits.length, 3); assert.equal(hits[0].amount, 340); assert.equal(hits[0].context.credited, false); assert.equal(hits[0].context.weaponId, 'Trap');
  update(.79); assert.equal(hits.length, 3); update(.82); assert.equal(hits.length, 6);
  update(6); assert.equal(module.state(item).active, false); assert.equal(module.interact(item, game, 45.99).changed, false); assert.equal(module.interact(item, game, 46).changed, true);
});

test('coil and press respect source region, line of sight, entering state, and press lane', () => {
  const item = fixture(5), { module, game, director, world, enemy, update, hits } = setup([item]);
  const valid = enemy(v(1)), outsideLane = enemy(v(2.2)), entering = enemy(v(1), { wakeUntil: 9 }), tooWide = enemy(v(1, 0, .76));
  director.enemies = [valid, outsideLane, entering, tooWide]; module.interact(item, game); update(.01); assert.equal(hits.length, 1); assert.equal(hits[0].enemy, valid);
  world.raycastDistance = () => 0; update(1.52); assert.equal(hits.length, 1);
});

test('press uses 68% health, or 84% on staggered enemies, with a 38 minimum and 110 boss ceiling', () => {
  const item = fixture(5), { module, game, director, enemy, update, hits } = setup([item]);
  director.enemies = [enemy(v(1), { health: 100 }), enemy(v(1.2), { health: 100, stunUntil: 10 }), enemy(v(1.4), { health: 2000, type: 'boss' }), enemy(v(1.6), { health: 20 })];
  module.interact(item, game); update(.01);
  assert.deepEqual(hits.map(h => h.amount).sort((a, b) => a - b), [38, 68, 84, 110]);
});

test('vent removes only infection in its region; frost staggers without damage', () => {
  const vent = fixture(3), frost = fixture(6), { module, game, director, enemy, update, hits, stuns } = setup([vent, frost]);
  director.fields = [{ kind: 'infection', position: v(1) }, { kind: 'infection', position: v(20) }, { kind: 'frost', position: v(1) }];
  director.enemies = [enemy(), enemy(v(2), { type: 'boss' })];
  module.interact(vent, game); module.interact(frost, game); update(.01);
  assert.equal(director.fields.length, 2); assert.equal(hits.length, 0); assert.deepEqual(stuns.map(s => s.duration), [.65, .16]);
});

test('express warns for 1.55s then hits only the moving rail car volume, without hurting the player', () => {
  const item = fixture(12, 0, { stationPosition: v(0, 0, -4) }), { module, game, director, enemy, update, hits, launches } = setup([item]);
  director.enemies = [enemy(v(0, 0, -4.15)), enemy(v(0, 0, -2))]; game.position.set(0, 0, -4.15);
  module.interact(item, game); update(1.54); assert.equal(hits.length, 0); update(3.425);
  assert.equal(hits.length, 1); assert.equal(hits[0].amount, 460); assert.equal(game.health, 100); assert.deepEqual(launches[0].velocity.toArray(), [4.8, 1.75, 0]);
  update(5.3); assert.equal(module.state(item).active, false); assert.equal(module.interact(item, game, 43.29).changed, false); assert.equal(module.interact(item, game, 43.3).changed, true);
});

test('service phone rings the farthest connected extension and resets the whole switchboard', () => {
  const phone = (id, x, roomId) => fixture(undefined, 0, { id, nativeKind: 8, nativeItem: 'ServicePhone', label: id, stationPosition: v(x), roomId });
  const a = phone('201', 0, 0), b = phone('202', 8, 0), c = phone('203', 20, 1), d = phone('204', 100, 2);
  const { module, game, world, update } = setup([a, b, c, d]); world.rooms.push({ id: 2, opened: false });
  assert.match(module.prompt(a, game), /203/); assert.equal(module.interact(a, game).changed, true);
  assert.equal(module.state(c).active, true); assert.equal(module.state(b).active, false); assert.equal(world.phoneLure.until, 9); assert.equal(world.phoneLure.position.x, 20.82);
  assert.equal(module.interact(b, game, 10).changed, false); update(9); assert.equal(world.phoneLure, null); assert.equal(module.state(c).active, false);
  assert.equal(module.interact(b, game, 25).changed, true);
});

test('washdown pushes clear nonboss targets 4.7m/s without damage, with a 2.6s flush and 17s recharge', () => {
  const valve = fixture(undefined, 0, { nativeKind: 8, nativeItem: 'Washdown' }), { module, game, director, enemy, update, hits } = setup([valve]);
  const target = enemy(v(2)), boss = enemy(v(2), { type: 'boss' }), flank = enemy(v(2, 0, 1.3)); director.enemies = [target, boss, flank];
  module.interact(valve, game); update(.1); assert.equal(target.position.x, 2.47); assert.equal(boss.position.x, 2); assert.equal(flank.position.x, 2); assert.equal(hits.length, 0);
  update(2.6); assert.equal(module.state(valve).active, false); assert.equal(module.interact(valve, game, 16.99).changed, false); assert.equal(module.interact(valve, game, 17).changed, true);
});

test('shutter refuses an occupied threshold, reverses during travel, and preserves the source moving bottom', () => {
  const shutter = fixture(undefined, 0, { nativeKind: 8, nativeItem: 'ShopShutter' }), { module, game, update, world } = setup([shutter]);
  game.position.set(0, 0, 0); assert.equal(module.interact(shutter, game).changed, false);
  game.position.set(3, 0, 0); module.interact(shutter, game); update(.56);
  const state = module.state(shutter); assert.ok(Math.abs(state.gate.bottom - 1.095) < 1e-10); assert.equal(state.gate.collider.enabled, true);
  game.position.set(0, 0, 0); update(.57); assert.equal(state.active, false);
  update(1.69); assert.equal(state.gate.bottom, 2.16); assert.equal(state.gate.collider.enabled, false); assert.equal(world.expeditionGates.length, 1);
  module.dispose(); assert.equal(world.expeditionGates.length, 0);
});

test('source fixture replacement hides generic art, removes generic blocking, and disposes cleanly', () => {
  const original = new THREE.Group(), collider = { enabled: true }, item = fixture(5, 0, { model: original, colliders: [collider] }), scene = new THREE.Scene();
  const { module, game } = setup([item], { scene });
  assert.equal(original.visible, false); assert.equal(collider.enabled, false); assert.equal(scene.children.length, 1);
  module.interact(item, game); module.update(.2, .2, game); assert.ok(module.state(item).art.prize.position.y < 1.94);
  module.dispose(); assert.equal(original.visible, true); assert.equal(collider.enabled, true); assert.equal(scene.children.length, 0);
});
