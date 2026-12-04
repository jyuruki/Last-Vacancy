import * as THREE from 'three';
import { maxHealth, weaponStats } from './rules.js';
import { refillNativeAmmo } from './player-native.js';
import { transitStationTransform } from './transit.js';
import { NativeExpeditionArt } from './native-expedition-art.js';

// Source: MotelExpedition.h / MotelExpeditionStation.cpp and
// MotelVenueDevices.cpp / MotelShopShutter.cpp. All state belongs to this match.
export const PANELS = Object.freeze([
  { name: 'Dispatch receiver', price: 0 },
  { name: 'Auxiliary circuit', price: 0 },
  { name: 'Service relay', price: 0 },
  { name: 'Emergency purge', price: 250, on: 7, rest: 30, range: 11 },
  { name: 'Arc contactor', price: 600, on: 6, rest: 40, range: 4.55 },
  { name: 'Stamping clutch', price: 450, on: 7, rest: 32, range: 3.25 },
  { name: 'Brine release', price: 350, on: 8, rest: 35, range: 4.7 },
  { name: 'Payroll strongbox', price: 1150 },
  { name: 'Prototype cradle', price: 0 },
  { name: 'Pact seal', price: 900 },
  { name: 'Bonded exchange', price: 1650 },
  { name: 'Phase aperture', price: 0 },
  { name: 'Express signal', price: 650, on: 5.3, rest: 38, range: 0 },
  { name: 'Reality anchor', price: 375 },
]);
export const PACTS = ['Glass Heart', 'Heavy Hand', 'Second Life'];
export const PACT_TERMS = [
  '+60% gun damage; -35% maximum health',
  '+40% gun damage; reloads take 65% longer',
  'Survive one fatal hit with half health; lose all points',
];
export const pactForStock = stock => PACTS[(Number(stock) >>> 0) % 3];
const trap = k => k >= 3 && k <= 6 || k === 12;
const planar = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const live = (enemy, time) => enemy.alive && !enemy.entering && !(time < enemy.wakeUntil);
const centerOf = enemy => enemy.position.clone().add(new THREE.Vector3(0, enemy.capsuleHalfHeight ?? (enemy.crawling ? .42 : .87), 0));
const context = Object.freeze({ credited: false, kind: 'trap', weaponId: 'Trap', chainDepth: 1, headshot: false });
const kindOf = item => item.nativeItem || item.deviceKind || '';

/**
 * Hooks: notice(text), sound(id), claimWeapon(id,game)->boolean, onEvent(kind,id).
 * A claim callback must return true only after it has delivered the weapon.
 * Call update after the enemy director updates its clock. prompt/interact are
 * synchronous and never pause the match or open a menu.
 */
export class NativeExpeditions {
  constructor(world, hooks = {}) {
    this.world = world;
    this.hooks = hooks;
    this.states = new Map();
    this.world.expeditionGates ||= [];
    this.art = hooks.scene ? new NativeExpeditionArt(hooks.scene, world) : null;
    for (const item of world.interactables || []) if (this.handles(item)) this.state(item);
  }

  handles(item) {
    return !!item && (Number.isInteger(item.panelKind) && item.panelKind >= 3 && item.panelKind <= 13 || ['ServicePhone', 'Washdown', 'ShopShutter'].includes(kindOf(item)));
  }

  state(item) {
    if (!this.states.has(item)) {
      const s = { item, active: false, started: -100, pulseAt: 0, setting: 0, reviewer: null, lastFraction: -1 };
      this.states.set(item, s);
      if (kindOf(item) === 'ShopShutter') {
        const t = transitStationTransform(item);
        s.gate = { pos: t.position.clone(), quaternion: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(t.forward.x, t.forward.z)), width: 2.08, height: 0, bottom: 2.16, roomId: item.roomId, collider: { enabled: false } };
        this.world.expeditionGates.push(s.gate);
      }
      this.art?.add(item, s);
    }
    return this.states.get(item);
  }

  _finish(changed, message = '', extra = {}) {
    if (message) this.hooks.notice?.(message);
    if (extra.sound) this.hooks.sound?.(extra.sound);
    if (extra.event) this.hooks.onEvent?.(extra.event, extra.eventId);
    return { handled: true, changed, message, ...extra };
  }

  _roomOpen(id) { return this.world.rooms[id]?.opened !== false && !!this.world.rooms[id]; }
  _phonePeer(item) {
    const from = transitStationTransform(item).position;
    let best = null, distance = 0;
    // Open room flags describe the component connected to the starting room.
    for (const peer of this.world.interactables || []) {
      if (peer === item || kindOf(peer) !== 'ServicePhone' || !this._roomOpen(peer.roomId)) continue;
      const d = from.distanceToSquared(transitStationTransform(peer).position);
      if (d > distance) { distance = d; best = peer; }
    }
    return best;
  }

  prompt(item, game, time = game.time) {
    if (!this.handles(item)) return null;
    const s = this.state(item), k = item.panelKind, info = PANELS[k], age = time - s.started, device = kindOf(item);
    if (device === 'ServicePhone') {
      if (s.active) return `${item.label} · Ringing`;
      if (age < 25) return `Switchboard resetting · ${Math.ceil(25 - age)}s`;
      const peer = this._phonePeer(item);
      return peer ? `Ring ${peer.label} · Divert the horde` : 'Switchboard · Open another wing to connect a line';
    }
    if (device === 'Washdown') return s.active ? 'Deck washdown · Flushing' : age < 17 ? `Building pressure · ${Math.ceil(17 - age)}s` : 'Open washdown valve · Repel the horde';
    if (device === 'ShopShutter') return age < 1.15 ? `Storefront shutter · ${s.active ? 'Closing' : 'Opening'}` : `${s.active ? 'Raise' : 'Lower'} storefront shutter`;
    if (trap(k)) {
      if (!game.power) return `${item.label || info.name} · Restore mains power`;
      if (s.active) return `${item.label || info.name} active · ${Math.max(0, Math.ceil(info.on - age))}s`;
      if (age < info.on + info.rest) return `Recharging · ${Math.ceil(info.on + info.rest - age)}s`;
      return `${item.label || info.name} · ${info.price} pts`;
    }
    if (k === 13) return this.world.anchored ? 'Anchor charged · Holding the next shift' : 'Hold the next mirror shift · 375 pts';
    if (k === 9) {
      if (game.curse) return 'One pact per run';
      const index = (Number(item.stock) >>> 0) % 3;
      return `${s.reviewer === game && age < 12 ? 'Accept' : 'Review'} ${PACTS[index]} for 900 pts · ${PACT_TERMS[index]} · Lasts this run`;
    }
    if (s.active) return 'Cache claimed';
    if (k === 8) return game.power ? 'Release Patient Zero prototype' : 'Containment interlock · Restore mains power';
    if (k === 7) return 'Unlock sealed supplies · 1150 pts';
    if (k === 10) return `Acquire ${item.stock % 2 ? 'Hijacker' : 'Rewind'} prototype · 1650 pts`;
    if (!s.setting) return 'Awaken phase aperture';
    return (age % 3 >= 1.75) ? 'LOCK · Synchronize aperture' : 'SCAN · Wait for LOCK to synchronize';
  }

  interact(item, game, time = game.time) {
    if (!this.handles(item)) return { handled: false, changed: false };
    const s = this.state(item), k = item.panelKind, info = PANELS[k], age = time - s.started;
    if (!(game.health > 0) || !this._roomOpen(item.roomId)) return this._finish(false);
    if (kindOf(item)) {
      if (['ServicePhone', 'Washdown', 'ShopShutter'].includes(kindOf(item))) return this._useDevice(item, s, game, time);
    }
    const denied = () => this._finish(false, this.prompt(item, game, time));
    const pay = price => { if (game.points < price) return false; game.points -= price; return true; };
    if (trap(k)) {
      if (!game.power || s.active || age < info.on + info.rest) return denied();
      if (!pay(info.price)) return this._finish(false, `Requires ${info.price} points`);
      s.active = true; s.started = s.pulseAt = time; s.setting = 0;
      return this._finish(true, '', { sound: k === 12 ? 'RailChime' : 'Power', event: 'Trap', eventId: item.label || info.name });
    }
    if (k === 13) {
      if (this.world.anchored) return denied();
      if (!pay(info.price)) return this._finish(false, 'Requires 375 points');
      this.world.anchored = true;
      return this._finish(true, 'The next shift will pass the hotel by.', { sound: 'ServiceRing' });
    }
    if (k === 9) {
      if (game.curse) return denied();
      if (game.points < info.price) return this._finish(false, 'Requires 900 points');
      if (s.reviewer !== game || age >= 12) { s.reviewer = game; s.started = time; return this._finish(true, this.prompt(item, game, time), { review: true }); }
      game.curse = pactForStock(item.stock);
      game.health = Math.min(game.health, maxHealth(game.perks, game.curse));
      pay(info.price); s.reviewer = null;
      return this._finish(true, `${game.curse} · Pact accepted`, { sound: 'Upgrade', event: 'Curse', eventId: game.curse });
    }
    if (s.active) return denied();
    if (game.points < info.price) return this._finish(false, `Requires ${info.price} points`);
    let message = '', event;
    if (k === 7) {
      pay(info.price);
      const roll = (Number(item.stock) >>> 0) % 3;
      if (roll) {
        if (this.hooks.refillAmmo) this.hooks.refillAmmo(game);
        else { refillNativeAmmo(game.weapons, gun => weaponStats(gun, game.perks, game.curse), game.buffs?.Reserves || 0); game.reloadUntil = 0; }
      }
      game.points += roll === 0 ? 1800 : roll === 1 ? 450 : 850;
      message = roll === 0 ? 'Payroll recovered: 1800 points' : roll === 1 ? 'Ammunition cache and 450 points' : 'Emergency reserves and 850 points';
    } else if (k === 8 || k === 10) {
      if (k === 8 && !game.power) return denied();
      const weapon = k === 8 ? 'PatientZero' : item.stock % 2 ? 'Hijacker' : 'Rewind';
      if (!this.hooks.claimWeapon?.(weapon, game)) return this._finish(false, 'Your weapon must be available before claiming the prototype');
      pay(info.price);
    } else if (k === 11) {
      if (!s.setting) { s.setting = 1; s.started = time; return this._finish(true, 'Aperture awakened · Synchronize when it reads LOCK', { sound: 'Power' }); }
      if (age % 3 < 1.75) return this._finish(false, 'Wait for the rings to align and the readout to show LOCK.');
      if (!this.hooks.claimWeapon?.('Fracture', game)) return this._finish(false, 'Your weapon must be available before claiming the prototype');
      event = 'QuestComplete';
    }
    s.active = true;
    return this._finish(true, message, { sound: 'Box', ...(event ? { event, eventId: 'Phase Aperture' } : {}) });
  }

  _occupied(item, game) {
    const t = transitStationTransform(item);
    return [game, ...(game.director?.enemies || []).filter(e => e.alive)].some(actor => {
      if (!actor?.position) return false;
      const p = actor.position.clone().sub(t.position), radius = actor === game ? .34 : actor.radius ?? .28;
      return Math.abs(p.dot(t.forward)) <= .36 + radius && Math.abs(p.dot(t.right)) <= 1.04 + radius && p.y < 2.14 && p.y + (actor === game ? 1.76 : 1.74) > .02;
    });
  }

  _useDevice(item, s, game, time) {
    const t = transitStationTransform(item), age = time - s.started, kind = kindOf(item);
    if (Math.abs(t.position.y + 1.12 - game.position.y - .88) > 1.5) return this._finish(false);
    if (kind === 'ServicePhone') {
      if (age < 25) return this._finish(false, this.prompt(item, game, time));
      const peer = this._phonePeer(item);
      if (!peer) return this._finish(false, this.prompt(item, game, time));
      for (const other of this.world.interactables) if (kindOf(other) === 'ServicePhone') {
        const state = this.state(other); state.active = other === peer; state.started = time; state.pulseAt = 0;
      }
      const dest = transitStationTransform(peer);
      this.world.phoneLure = { position: dest.position.clone().addScaledVector(dest.forward, .82), until: time + 9 };
      return this._finish(true, 'Switchboard connected · Horde diverted for 9s', { sound: 'MenuConfirm' });
    }
    if (kind === 'Washdown') {
      if (age < 17) return this._finish(false, this.prompt(item, game, time));
      s.active = true; s.started = time;
      return this._finish(true, 'Washdown open · Deck pressure jet', { sound: 'DeckWash' });
    }
    if (age < 1.12) return this._finish(false);
    if (!s.active && this._occupied(item, game)) return this._finish(false, 'Shutter sensor · Clear the doorway', { sound: 'MenuNotice' });
    s.setting = s.active ? 255 : 0; s.active = !s.active; s.started = time;
    return this._finish(true, s.active ? 'Closing shutter · Use the other shop exits' : 'Raising shutter · Reopening the shopping aisle', { sound: 'Door' });
  }

  _lineClear(from, to, item) {
    const delta = to.clone().sub(from), distance = delta.length();
    const ignored = new Set(item.colliders || []);
    return !this.world.raycastDistance || this.world.raycastDistance(from, delta.normalize(), distance, ignored) >= distance - .02;
  }

  _trapPulse(item, s, game, time) {
    const k = item.panelKind, director = game.director;
    if (!director) return;
    const region = this.world.roomAt(item.pos)?.id ?? item.roomId;
    if (k === 3) { director.clearFieldsWhere?.(field => field.kind === 'infection' && this.world.roomAt(field.position)?.id === region); return; }
    const t = transitStationTransform(item), mouth = (item.usePosition?.clone() || t.position.clone().add(new THREE.Vector3(0, 1.12, 0))).addScaledVector(t.forward, .30), zone = mouth.clone().addScaledVector(t.forward, 1.55);
    const targets = director.enemies.filter(enemy => {
      if (!live(enemy, time) || this.world.roomAt(enemy.position)?.id !== region) return false;
      const p = centerOf(enemy), local = p.clone().sub(t.position);
      if (Math.abs(p.y - zone.y) > 1.5 || planar(p, zone) > PANELS[k].range ** 2) return false;
      if (k === 5 && (local.dot(t.forward) < .08 || local.dot(t.forward) > 2.06 || Math.abs(local.dot(t.right)) > .75)) return false;
      return this._lineClear(mouth, p, item);
    }).sort((a, b) => centerOf(a).distanceToSquared(zone) - centerOf(b).distanceToSquared(zone));
    let last = mouth;
    for (let i = 0; i < Math.min(targets.length, k === 4 ? 3 : 8); i++) {
      const enemy = targets[i], p = centerOf(enemy);
      if (k === 6) { director.stun(enemy, enemy.type === 'boss' ? .16 : .65); this.art?.cue('frost', p); continue; }
      if (k === 4 && i && planar(last, p) > 2.85 ** 2) continue;
      const fraction = k === 5 ? (time < enemy.stunUntil ? .84 : .68) : .35;
      if (k === 4) this.art?.arc(last, p);
      const damage = THREE.MathUtils.clamp(enemy.health * fraction, 38, enemy.type === 'boss' ? 110 : 340);
      last = p; director.damage(enemy, damage, { ...context, point: p });
    }
  }

  _train(item, s, game, time) {
    const age = time - s.started;
    if (!s.active || age < 1.55 || age >= 5.3) { this.art?.train(s, null); return; }
    const room = this.world.rooms[item.roomId], origin = transitStationTransform(item).position;
    if (!room) return;
    const t = THREE.MathUtils.clamp((age - 1.55) / 3.75, 0, 1), direction = (room.districtSeed ?? room.DistrictSeed ?? 0) & 1 ? 1 : -1;
    const halfX = room.w / 2, halfZ = room.d / 2;
    const mid = room.center.clone().add(new THREE.Vector3(direction * THREE.MathUtils.lerp(-halfX + 1.74, halfX - 1.74, t), .09, (origin.z < room.center.z ? -1 : 1) * halfZ * .83));
    const length = THREE.MathUtils.clamp(Math.min(t, 1 - t) * 12, .01, 1);
    this.art?.train(s, mid, length);
    if (!s.setting) { s.setting = 1; this.hooks.sound?.('RailBrake'); }
    if (time < s.pulseAt) return; s.pulseAt = time + .14;
    for (const enemy of game.director?.enemies || []) {
      const delta = centerOf(enemy).sub(mid);
      if (!live(enemy, time) || Math.abs(delta.z) > .72 || Math.abs(delta.y) > 1.72 || Math.abs(delta.x) > 1.51 * length + .32) continue;
      if (game.director.launch) game.director.launch(enemy, new THREE.Vector3(4.8 * direction, 1.75, 0));
      else { enemy.velocity?.set(4.8 * direction, (enemy.velocity.y || 0) + 1.75, 0); enemy.trapLaunch = { x: 4.8 * direction, y: 1.75, z: 0, until: time + .25 }; }
      game.director.damage(enemy, enemy.type === 'boss' ? 95 : 460, { ...context, point: centerOf(enemy) });
    }
  }

  _wash(item, game, dt, time) {
    const t = transitStationTransform(item), mouth = t.position.clone().addScaledVector(t.forward, .34).add(new THREE.Vector3(0, .77, 0));
    for (const enemy of game.director?.enemies || []) {
      if (!live(enemy, time) || enemy.type === 'boss') continue;
      const p = enemy.position.clone().sub(t.position), forward = p.dot(t.forward);
      if (forward < .32 || forward > 7.4 || Math.abs(p.dot(t.right)) > 1.18 || Math.abs(p.y) > .38 || !this._lineClear(mouth, centerOf(enemy), item)) continue;
      const next = enemy.position.clone().addScaledVector(t.forward, 4.7 * dt), floor = this.world.groundY(next.x, next.z, next.y);
      if (!Number.isFinite(floor) || Math.abs(floor - next.y) > .56) continue;
      if (!(time < enemy.stunUntil)) game.director.stun(enemy, .42);
      next.y = floor;
      if (this.world.canMove(next.x, next.z, next.y, enemy.radius ?? .28)) { enemy.position.copy(next); enemy.group?.position.copy(next); }
    }
  }

  _shutter(item, s, game, time) {
    let fraction = THREE.MathUtils.clamp(s.setting / 255 + (s.active ? 1 : -1) * Math.max(0, time - s.started) / 1.12, 0, 1);
    if (s.active && s.lastFraction < 1 && this._occupied(item, game)) {
      s.setting = Math.round(fraction * 255); s.active = false; s.started = time;
      this.hooks.sound?.('MenuNotice');
    }
    s.lastFraction = fraction;
    const drop = 2.13 * fraction, bottom = 2.16 - drop;
    s.gate.bottom = bottom; s.gate.height = Math.max(.01, drop); s.gate.collider.enabled = drop > .01;
    const blocked = s.active || bottom < 1.95;
    if (s.routeBlocked !== blocked) { s.routeBlocked = blocked; this.world._openedRevision = (this.world._openedRevision || 0) + 1; this.hooks.shutterRoute?.(item.roomId, blocked); }
    this.art?.shutter(s, fraction);
  }

  update(dt, time, game) {
    for (const [item, s] of this.states) {
      const k = item.panelKind, device = kindOf(item), age = time - s.started;
      if (device === 'ShopShutter') this._shutter(item, s, game, time);
      else if (device === 'ServicePhone') {
        if (s.active && age >= 9) s.active = false;
        if (s.active && time >= s.pulseAt) { s.pulseAt = time + 1.75; this.hooks.sound?.('ServiceRing'); }
      } else if (device === 'Washdown') {
        if (s.active && age >= 2.6) s.active = false;
        if (s.active) this._wash(item, game, dt, time);
      } else if (trap(k)) {
        if (s.active && age >= PANELS[k].on) { s.active = false; if (k !== 12) this.hooks.sound?.('Door'); }
        if (k === 12) this._train(item, s, game, time);
        else if (s.active && time >= s.pulseAt) { s.pulseAt = time + (k === 5 ? 1.5 : .8); this._trapPulse(item, s, game, time); }
      }
      item.active = s.active;
      this.art?.update(item, s, age, dt);
    }
    if (this.world.phoneLure && time >= this.world.phoneLure.until) this.world.phoneLure = null;
    this.art?.tick(dt);
  }

  dispose() {
    this.art?.dispose();
    const gates = new Set([...this.states.values()].map(s => s.gate).filter(Boolean));
    this.world.expeditionGates = (this.world.expeditionGates || []).filter(gate => !gates.has(gate));
    this.world.phoneLure = null; this.states.clear();
  }
}
