import test from 'node:test';
import assert from 'node:assert/strict';
import { NativeQuest } from '../src/quests.js';
import { makeWeapon, upgradeWeapon } from '../src/rules.js';

test('Dead Circuit requires both circuits, power, and a return to dispatch', () => {
  const q = new NativeQuest(4);
  assert.equal(q.family, 0);
  assert.equal(q.interact(1).changed, false);
  q.interact(0); q.interact(2); q.interact(1);
  assert.equal(q.completed, false);
  assert.equal(q.interact(0).complete, false);
  let claims = 0;
  const won = q.interact(0, { power: true, claimReward: id => { assert.equal(id, 'Fracture'); claims++; return true; } });
  assert.equal(won.complete, true);
  q.interact(0, { power: true, claimReward: () => { claims++; return true; } });
  assert.equal(claims, 1);
});

test('Living Battery charges only after installation from four nearby deaths in its room', () => {
  const q = new NativeQuest(2, 'Vertigo');
  assert.equal(q.family, 1);
  q.interact(0);
  assert.equal(q.interact(2).changed, false);
  q.interact(1);
  assert.equal(q.recordKill({ distance: 0, sameRoom: true }), false);
  q.interact(2);
  assert.equal(q.recordKill({ distance: 8.51, sameRoom: true }), false);
  assert.equal(q.recordKill({ distance: 2, sameRoom: false }), false);
  assert.equal(q.recordKill({ distance: NaN, sameRoom: true }), false);
  for (let i = 0; i < 3; i++) assert.equal(q.recordKill({ distance: 8.5, sameRoom: true }), true);
  assert.equal(q.interact(2).complete, false);
  q.recordKill({ distance: 8.5, sameRoom: true });
  assert.equal(q.recordKill({ distance: 1, sameRoom: true }), false);
  assert.equal(q.interact(2, { claimReward: () => false }).complete, false);
  const won = q.interact(2);
  assert.equal(won.reward, 'GravityBreaker');
  assert.equal(won.queueBoss, true);
  assert.equal(q.recordKill({ distance: 1, sameRoom: true }), false);
});

test('Lost Frequency cycles three dial settings and claims at dispatch only after matching the plate', () => {
  const q = new NativeQuest(0, 'TerminalZero');
  assert.equal(q.family, 2);
  assert.equal(q.tune, 1);
  q.interact(0);
  assert.equal(q.interact(2).changed, false);
  q.interact(1); q.interact(2); q.interact(2);
  assert.equal(q.setting, 2);
  assert.equal(q.interact(0).complete, false);
  q.interact(2); q.interact(2);
  assert.equal(q.setting, 1);
  assert.equal(q.completed, false);
  assert.equal(q.interact(0).reward, 'Railstorm');
});

test('numeric source seeds retain uint32 family and channel semantics', () => {
  assert.deepEqual([0, 2, 4].map(seed => new NativeQuest(seed).family), [2, 1, 0]);
  assert.deepEqual([0, 32, 64].map(seed => new NativeQuest(seed).tune), [1, 2, 3]);
  assert.equal(new NativeQuest('759189401').family, new NativeQuest(759189401).family);
  assert.equal(new NativeQuest(-1).family, new NativeQuest(4294967295).family);
});

test('Pack-a-Punch adds three upgraded magazines without replacing the existing reserve', () => {
  const weapon = makeWeapon();
  const before = weapon.reserve;
  upgradeWeapon(weapon, 'Electrical');
  assert.equal(weapon.mag, 24);
  assert.equal(weapon.reserve, before + 72);
  weapon.reserve = 9980;
  upgradeWeapon(weapon, 'Incendiary');
  assert.equal(weapon.reserve, 9999);
  assert.equal(weapon.evolution, 'Electrical');
});
