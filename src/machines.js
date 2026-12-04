import { WEAPONS, WEAPON_BY_ID, EVOLUTIONS } from './data.js';
import { makeWeapon, upgradeWeapon } from './rules.js';

// MotelStation.cpp and MotelPrototype.cpp, native release 0.24.0. These clocks
// advance with the match: the horde keeps moving while a machine holds its prize.
export const MACHINE_TIMING = Object.freeze({ boxReveal: 1.85, boxLifetime: 12, packReady: 2.5, packReturn: 16 });
const ATLAS_WEAPON = { Inbetween: 'RealityFracture', Vertigo: 'GravityBreaker', TerminalZero: 'Railstorm' };
const EXCLUDED = new Set(['PatientZero', 'Fracture', 'Hijacker', 'Harvester']);
const ALL_ATLAS = new Set(Object.values(ATLAS_WEAPON));

export function mysteryBoxDraw({ venue = 'Motel', weapons = [], random = Math.random } = {}) {
  const rare = random() < .075;
  const choices = WEAPONS.filter(gun => !weapons.some(owned => (owned?.id ?? owned) === gun.id)
    && (gun.kind === 'prototype') === rare && !EXCLUDED.has(gun.id)
    && (!ALL_ATLAS.has(gun.id) || ATLAS_WEAPON[venue] === gun.id));
  if (!choices.length) return 'Carbine';
  return choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))].id;
}

function giveDefault(game, id, random) {
  if (game.weaponInMachine || game.health <= 0) return false;
  const reserveStacks = game.buffs?.Reserves || 0;
  const existing = game.weapons.findIndex(gun => gun?.id === id);
  if (existing >= 0) {
    const gun = game.weapons[existing], magazine = WEAPON_BY_ID[id].magazine * (gun.tier ? 2 : 1);
    gun.reserve = Math.min(9999, gun.reserve + magazine * (existing === game.slot ? 3 : 2) + 3 * reserveStacks);
  } else {
    const empty = game.weapons.findIndex(gun => !gun), slot = empty < 0 ? game.slot : empty;
    game.weapons[slot] = makeWeapon(id, random); game.slot = slot;
    game.weapons[slot].reserve += 10 * reserveStacks;
  }
  return true;
}

export class NativeMachines {
  constructor({ venue = 'Motel', random = Math.random, spend, giveWeapon, onEvent = () => {} } = {}) {
    this.venue = venue; this.random = random; this.machines = new Map();
    this.spend = spend || ((amount, game) => { if (game.practice) return true; if (game.points < amount) return false; game.points -= amount; return true; });
    this.giveWeapon = giveWeapon || ((id, game) => giveDefault(game, id, this.random));
    this.onEvent = onEvent;
  }
  state(item) { return this.machines.get(item.id ?? item) || null; }
  blocksSlot(game, slot) { return game.machineSlot >= 0 && game.machineSlot === slot; }
  _syncCustody(game) { game.weaponInMachine = game.machineSlot >= 0 && game.slot === game.machineSlot; }
  _event(type, state, extra = {}) { this.onEvent({ type, item: state.item, weaponId: state.reward, slot: state.slot, state, ...extra }); }
  _rejected(message) { return { handled: true, changed: false, message }; }

  prompt(item, game) {
    if (item.type !== 'box' && item.type !== 'pack') return null;
    this._syncCustody(game);
    if (item.type === 'pack' && !game.power) return 'Pack-a-Punch / Restore power';
    const state = this.state(item), gun = game.weapons[game.slot];
    if (state) {
      if (game.time < state.readyAt) return item.type === 'box' ? 'Mystery Box / Rolling...' : 'Pack-a-Punch / Upgrading...';
      if (item.type === 'pack') return 'Take upgraded weapon';
      return `Take ${WEAPON_BY_ID[state.reward].name} / Slot ${game.weapons[1 - game.slot] ? game.slot + 1 : 2}`;
    }
    if (item.type === 'pack' && (game.machineSlot >= 0 || !gun || gun.tier >= 3)) return 'Pack-a-Punch / Maximum evolution reached';
    if (item.type === 'box' && game.weaponInMachine) return 'Collect your weapon from Pack-a-Punch';
    const cost = (item.cost ?? (item.type === 'box' ? 950 : 2500)) + (item.type === 'pack' ? gun.tier * 1500 : 0);
    return `${item.type === 'box' ? 'Mystery Box' : 'Pack-a-Punch'} / ${cost.toLocaleString()} points`;
  }

  interact(item, game, { evolution } = {}) {
    if (item.type !== 'box' && item.type !== 'pack') return { handled: false, changed: false };
    this._syncCustody(game);
    if (game.health <= 0 || game.revivingUntil > game.time) return this._rejected('Recover before using a machine');
    if (item.type === 'pack' && !game.power) return this._rejected('Restore power first');
    const prior = this.state(item);
    if (prior) {
      if (game.time < prior.readyAt) return this._rejected(this.prompt(item, game));
      if (item.type === 'pack') return this._finishPack(prior, game, false);
      if (game.weaponInMachine) return this._rejected('Collect your weapon from Pack-a-Punch');
      if (this.giveWeapon(prior.reward, game) === false) return this._rejected('This weapon could not be collected');
      this.machines.delete(item.id ?? item); this._event('box-collected', prior);
      return { handled: true, changed: true, kind: 'box-collected', weaponId: prior.reward };
    }
    const gun = game.weapons[game.slot];
    if (item.type === 'box' && game.weaponInMachine) return this._rejected('Collect your weapon from Pack-a-Punch');
    if (item.type === 'pack' && (game.machineSlot >= 0 || game.knifeHeld || !gun || gun.tier >= 3)) return this._rejected('This weapon cannot be upgraded');
    const cost = (item.cost ?? (item.type === 'box' ? 950 : 2500)) + (item.type === 'pack' ? gun.tier * 1500 : 0);
    if (!game.practice && game.points < cost) return this._rejected(`Need ${Math.ceil(cost - game.points).toLocaleString()} more points`);
    if (item.type === 'pack') {
      const choices = gun.evolution === 'Stock' ? EVOLUTIONS.map(branch => branch.id) : [gun.evolution];
      if (evolution === undefined) return { handled: true, changed: false, choose: true, choices, cost, weapon: gun };
      if (!choices.includes(evolution)) return this._rejected('This weapon keeps its first evolution branch');
    }
    if (!this.spend(cost, game)) return this._rejected('Not enough points');
    const state = { item, kind: item.type, started: game.time, readyAt: game.time + (item.type === 'box' ? MACHINE_TIMING.boxReveal : MACHINE_TIMING.packReady),
      expiresAt: game.time + (item.type === 'box' ? MACHINE_TIMING.boxLifetime : MACHINE_TIMING.packReturn), ready: false, slot: item.type === 'pack' ? game.slot : -1,
      reward: item.type === 'box' ? mysteryBoxDraw({ venue: this.venue, weapons: game.weapons, random: this.random }) : gun.id, weapon: item.type === 'pack' ? gun : null, evolution };
    this.machines.set(item.id ?? item, state);
    if (item.type === 'pack') {
      game.machineSlot = game.slot; game.pendingEvolution = evolution; game.reloadUntil = 0; game.burstLeft = 0; game.inspectUntil = 0;
      this._syncCustody(game);
    }
    this._event(`${item.type}-started`, state, { cost });
    return { handled: true, changed: true, kind: `${item.type}-started`, state, cost };
  }

  _finishPack(state, game, automatic) {
    // The physical slot remains reserved even while its owner uses the other gun.
    // Upgrading the stored object preserves its ammunition/build identity.
    if (upgradeWeapon(state.weapon, state.evolution))
      state.weapon.reserve = Math.min(9999, state.weapon.reserve + 3 * (game.buffs?.Reserves || 0));
    game.weapons[state.slot] = state.weapon;
    game.machineSlot = -1; game.weaponInMachine = false; game.pendingEvolution = 'Stock';
    this.machines.delete(state.item.id ?? state.item);
    this._event('pack-returned', state, { automatic, weapon: state.weapon });
    return { handled: true, changed: true, kind: 'pack-returned', automatic, slot: state.slot, weapon: state.weapon };
  }

  update(game) {
    this._syncCustody(game);
    for (const state of this.machines.values()) {
      if (!state.ready && game.time >= state.readyAt) { state.ready = true; this._event(`${state.kind}-ready`, state); }
      if (game.time <= state.expiresAt) continue;
      if (state.kind === 'pack') this._finishPack(state, game, true);
      else { this.machines.delete(state.item.id ?? state.item); this._event('box-expired', state); }
    }
  }
  dispose(game) {
    this.machines.clear();
    if (game) { game.machineSlot = -1; game.weaponInMachine = false; game.pendingEvolution = 'Stock'; }
  }
}
