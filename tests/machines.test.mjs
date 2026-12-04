import test from 'node:test';
import assert from 'node:assert/strict';
import { NativeMachines, mysteryBoxDraw, MACHINE_TIMING } from '../src/machines.js';
import { makeWeapon } from '../src/rules.js';
import { WEAPONS } from '../src/data.js';

const box = { id: 'box', type: 'box', cost: 950 };
const pack = { id: 'pack', type: 'pack', cost: 2500 };
const game = () => ({ time: 10, health: 100, points: 20000, power: true, slot: 0, weapons: [makeWeapon('Pistol'), null], machineSlot: -1, reloadUntil: 0 });

test('a Mystery Box draw spends once, reveals after 1.85 seconds, and must be collected in the world', () => {
  const player = game(), events = [], machines = new NativeMachines({ random: () => .5, onEvent: event => events.push(event.type) });
  player.power = false; // The source Mystery Box does not require power.
  assert.equal(machines.interact(box, player).kind, 'box-started');
  assert.equal(player.points, 19050);
  assert.equal(player.weapons[1], null);
  assert.equal(machines.interact(box, player).changed, false);
  assert.equal(player.points, 19050);
  player.time = 11.849; machines.update(player);
  assert.equal(machines.interact(box, player).changed, false);
  player.time = 11.85; machines.update(player);
  assert.match(machines.prompt(box, player), /^Take /);
  assert.equal(machines.interact(box, player).kind, 'box-collected');
  assert.ok(player.weapons[1]);
  assert.equal(player.weapons[1].sight, 'Holographic');
  assert.equal(machines.state(box), null);
  assert.deepEqual(events, ['box-started', 'box-ready', 'box-collected']);
});

test('an unclaimed Box prize expires twelve seconds after purchase without refund or forced replacement', () => {
  const player = game(), machines = new NativeMachines({ random: () => .5 });
  machines.interact(box, player);
  player.time += MACHINE_TIMING.boxLifetime; machines.update(player);
  assert.ok(machines.state(box));
  player.time += .001; machines.update(player);
  assert.equal(machines.state(box), null);
  assert.equal(player.weapons[1], null);
  assert.equal(player.points, 19050);
});

test('native Box pools use a separate 7.5 percent prototype roll, exclude owned and reward-only weapons, and respect venue', () => {
  const collect = (venue, rare) => Array.from({ length: 100 }, (_, index) => {
    let calls = 0; return mysteryBoxDraw({ venue, weapons: [makeWeapon('Pistol')], random: () => calls++ ? index / 100 : rare ? .0749 : .075 });
  });
  for (const venue of ['Motel', 'Inbetween', 'Vertigo', 'TerminalZero']) {
    const normal = collect(venue, false), rare = collect(venue, true);
    assert.ok(normal.every(id => WEAPONS.find(gun => gun.id === id).kind !== 'prototype'));
    assert.ok(rare.every(id => WEAPONS.find(gun => gun.id === id).kind === 'prototype'));
    assert.ok(!normal.includes('Pistol'));
    assert.ok(!rare.some(id => ['Fracture', 'Hijacker', 'Harvester', 'PatientZero'].includes(id)));
    for (const [map, id] of Object.entries({ Inbetween: 'RealityFracture', Vertigo: 'GravityBreaker', TerminalZero: 'Railstorm' })) assert.equal(rare.includes(id), venue === map);
  }
  assert.equal(mysteryBoxDraw({ weapons: WEAPONS, random: () => .5 }), 'Carbine');
});

test('Pack reserves the submitted slot for 2.5 seconds while allowing a spare weapon', () => {
  const player = game(), machines = new NativeMachines(), events = [];
  machines.onEvent = event => events.push(event.type);
  player.weapons[1] = makeWeapon('Carbine'); player.weapons[0].mag = 3; player.weapons[0].reserve = 5; player.reloadUntil = 30;
  const request = machines.interact(pack, player);
  assert.equal(request.choose, true);
  assert.equal(request.choices.length, 5);
  assert.equal(player.points, 20000);
  assert.equal(machines.interact(pack, player, { evolution: 'Electrical' }).kind, 'pack-started');
  assert.equal(player.points, 17500);
  assert.equal(player.machineSlot, 0);
  assert.equal(player.weaponInMachine, true);
  assert.equal(player.reloadUntil, 0);
  assert.equal(machines.interact(box, player).changed, false);
  player.slot = 1; machines.update(player);
  assert.equal(player.weaponInMachine, false);
  assert.equal(machines.blocksSlot(player, 0), true);
  assert.equal(machines.interact(pack, player).changed, false);
  player.time = 12.5; machines.update(player);
  assert.equal(machines.interact(pack, player).kind, 'pack-returned');
  assert.equal(player.slot, 1, 'collecting a submitted spare does not select it');
  assert.equal(player.machineSlot, -1);
  assert.equal(player.weapons[0].tier, 1);
  assert.equal(player.weapons[0].evolution, 'Electrical');
  assert.equal(player.weapons[0].mag, 24);
  assert.equal(player.weapons[0].reserve, 77);
  assert.deepEqual(events, ['pack-started', 'pack-ready', 'pack-returned']);
});

test('Pack auto-returns after sixteen seconds, preserves its first branch, and uses native tier prices', () => {
  const player = game(), machines = new NativeMachines();
  machines.interact(pack, player, { evolution: 'Cryogenic' });
  player.time = 26; machines.update(player); assert.equal(player.weapons[0].tier, 0);
  player.time = 26.001; machines.update(player);
  assert.equal(player.weapons[0].tier, 1);
  const request = machines.interact(pack, player);
  assert.deepEqual(request.choices, ['Cryogenic']); assert.equal(request.cost, 4000);
  assert.equal(machines.interact(pack, player, { evolution: 'Explosive' }).changed, false);
  assert.equal(machines.interact(pack, player, { evolution: 'Cryogenic' }).cost, 4000);
  player.time += 2.5; machines.update(player); machines.interact(pack, player);
  assert.equal(player.weapons[0].tier, 2);
  assert.equal(player.weapons[0].evolution, 'Cryogenic');
  assert.equal(machines.interact(pack, player).cost, 5500);
});

test('power and failed acquisition keep machine payment and custody consistent', () => {
  const player = game(), machines = new NativeMachines({ random: () => .5, giveWeapon: () => false });
  player.power = false;
  assert.equal(machines.interact(pack, player, { evolution: 'Electrical' }).changed, false);
  assert.equal(player.points, 20000);
  machines.interact(box, player); player.time += 2;
  assert.equal(machines.interact(box, player).changed, false);
  assert.ok(machines.state(box));
  player.power = true;
  machines.interact(pack, player, { evolution: 'Electrical' });
  machines.dispose(player);
  assert.equal(player.weapons[0].tier, 0);
  assert.equal(player.machineSlot, -1);
  assert.equal(player.weaponInMachine, false);
});

test('Reserves grants extra rounds on acquisition, duplicate refills and both Pack return paths', () => {
  const player = game(), machines = new NativeMachines();
  player.buffs = { Reserves: 2 };
  const magazine = WEAPONS.find(gun => gun.id === 'Carbine').magazine;
  machines.giveWeapon('Carbine', player);
  assert.equal(player.weapons[1].reserve, magazine * 5 + 20);
  machines.giveWeapon('Carbine', player);
  assert.equal(player.weapons[1].reserve, magazine * 8 + 26);
  player.slot = 0;
  machines.giveWeapon('Carbine', player);
  assert.equal(player.weapons[1].reserve, magazine * 10 + 32);
  player.weapons[1].reserve = 9998;
  machines.giveWeapon('Carbine', player);assert.equal(player.weapons[1].reserve, 9999);
  for (const automatic of [false, true]) {
    const owner = game(), station = new NativeMachines();
    owner.buffs = { Reserves: 2 };owner.weapons[0].reserve = 5;
    owner.weapons[1] = makeWeapon('Carbine');
    station.interact(pack, owner, { evolution: 'Electrical' });
    if (automatic) owner.slot = 1;
    owner.time = automatic ? 26.001 : 12.5;station.update(owner);
    if (!automatic) station.interact(pack, owner);
    assert.equal(owner.weapons[0].reserve, 83, automatic ? 'automatic spare return' : 'manual active return');
    assert.equal(owner.weapons[0].mag, 24);
  }
});
