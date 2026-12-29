import * as THREE from 'three';
import { DUELISTS, DUEL_ATTACKS, castTime } from './boss-duels.js';
import { authoredHitRig, authoredRayHit } from './authored-hit-regions.js';
import { flightPose } from './flight-pose.js';
import { tickDuel } from './duel-director.js';
import { poseDuel, restoreDuelPose } from './duel-pose.js';
import { orientWidow } from './duel-travel.js';
import { ResidentRoster, residentStyle } from './resident-roster.js';
import { createZombie } from './models.js';
import { StalkerCrawl } from './stalker-crawl.js';
import { NativeZiplineRide, canBoardZipline, ziplineConnected } from './zipline.js';
import { nativePosition } from './native-collision.js';

// Native rules from MotelWaves.h / MotelPopulation.cpp, with centimetres
// converted to metres. Rendering, collision and scheduling are the web port.
export const MUTATIONS = ['Berserker', 'Armored', 'Regenerative', 'Volatile', 'Adrenal', 'Pack hunter', 'Resilient', 'Adaptive'];
const MUTATION_COLORS = [0xa73c29, 0x89958c, 0x5bc884, 0xf59643, 0xc65b85, 0xcbb367, 0x65bdd8, 0xad7ecb];
const CONTACT = [.29, .36, .45, .31];
const ATTACK_LENGTH = [.85, 1.03, 1.20, .98];
const ELEMENTS = ['Stock', 'Incendiary', 'Electrical', 'Kinetic', 'Cryogenic', 'Explosive'];
const NOOP = () => {};
const UPRIGHT_HITS = [
  { y: 1.61, r: .18, region: 'head', x: 0 },
  { y: 1.20, r: .28, region: 'torso', x: 0 },
  { y: .87, r: .24, region: 'torso', x: 0 },
  { y: .43, r: .15, region: 'leftLeg', x: -.13 },
  { y: .43, r: .15, region: 'rightLeg', x: .13 },
];
const CARRIER_HITS = UPRIGHT_HITS.map(part=>part.y===1.20 ? {...part,r:.36} : part);
export const BOSS_ATTACKS = DUEL_ATTACKS;
export const waveHealth = wave => Math.min(1200, 100 + 17 * Math.max(0, wave - 1) + 1.7 * Math.max(0, wave - 1) ** 2);
export function waveCount(wave) { const r = Math.min(1000, Math.max(0, wave - 1)); return 5 + 3 * r + 3 * Math.floor(r / 4); }
export const waveCap = wave => Math.min(26, 3 + Math.min(23, wave));
export const waveInterval = wave => .38 + 1.56 * Math.exp(-.14 * Math.max(0, wave - 1));
export function gaitFor(wave, ordinal) {
  const roll = ((ordinal % 20) * 7) % 20;
  if (wave >= 10) return roll < Math.min(16, 3 + wave - 10) ? 3 : roll < 19 ? 2 : 1;
  if (wave >= 6) return roll < Math.min(14, 4 + 3 * (wave - 6)) ? 2 : roll < 18 ? 1 : 0;
  return wave >= 3 && roll < 6 + 4 * (wave - 3) ? 1 : 0;
}
export function paceFor(gait, ordinal, style = 0) {
  const lo = [1.365, 2.392, 3.9, 5.733], hi = [1.69, 3.094, 4.862, 6.175];
  return THREE.MathUtils.lerp(lo[gait], hi[gait], ((ordinal % 9 + style * 5) % 9) / 8);
}
export const mutationStages = wave => Number(wave >= 10) + Number(wave >= 20) + Number(wave >= 30) + Number(wave >= 50);

function hash(value) {
  if (typeof value === 'number') return value >>> 0;
  let h = 2166136261;
  for (const ch of String(value ?? 'last-vacancy')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
function seeded(seed) {
  let s = hash(seed);
  return () => { s = (Math.imul(s, 196314165) + 907633515) >>> 0; return (s & 0x7fffff) / 0x800000; };
}
// UE's portable HashCombine mix. HashCombineFast's UE5.7.4 header was not
// included in the handoff, so exact native random-stream parity still requires
// comparing fixed seeds against an engine capture.
function combineHash(a, c) {
  a >>>= 0; c >>>= 0; let b = 0x9e3779b9;
  a = (a + b) >>> 0;
  a = ((a - b - c) ^ (c >>> 13)) >>> 0;
  b = ((b - c - a) ^ (a << 8)) >>> 0;
  c = ((c - a - b) ^ (b >>> 13)) >>> 0;
  a = ((a - b - c) ^ (c >>> 12)) >>> 0;
  b = ((b - c - a) ^ (a << 16)) >>> 0;
  c = ((c - a - b) ^ (b >>> 5)) >>> 0;
  a = ((a - b - c) ^ (c >>> 3)) >>> 0;
  b = ((b - c - a) ^ (a << 10)) >>> 0;
  return ((c - a - b) ^ (b >>> 15)) >>> 0;
}
export function mutationPool(seed) {
  const rng = seeded(seed), pool = [...MUTATIONS], result = [];
  while (pool.length) result.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return result;
}
export function sourceMutationStages(seed) {
  // MotelPopulation.cpp's StrainIndex recreates FRandomStream(Seed) for
  // EACH stage, discards stage random picks, then takes one remaining index.
  // This is not a shuffle without replacement across all four stages.
  return Array.from({ length: 4 }, (_, stage) => {
    const random = seeded(seed);
    const remaining = [...MUTATIONS];
    for (let i = 0; i < stage; i++) remaining.splice(Math.floor(random() * remaining.length), 1);
    return remaining[Math.floor(random() * remaining.length)];
  });
}
export function scheduledBoss(wave, seed) {
  if (wave < 11) return 0;
  const cycle = Math.floor((wave - 11) / 12);
  const random = seeded(combineHash(hash(seed), cycle * 173 + 193));
  const due = 11 + cycle * 12 + Math.floor(random() * 3);
  return wave === due ? 1 + Math.floor(random() * 5) : 0;
}
export const bossDue = (wave, seed) => scheduledBoss(wave, seed) !== 0;
function vec(v) { return v?.clone ? v.clone() : new THREE.Vector3(v?.x || 0, v?.y || 0, v?.z || 0); }
function dist2(a, b) { return (a.x - b.x) ** 2 + (a.z - b.z) ** 2; }
function angleLerp(a, b, t) { return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, t); }
function smooth(a, b, v) { const x = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
function elementName(value) {
  if (typeof value === 'number') return ELEMENTS[value] || 'Stock';
  const s = String(value || 'Stock').toLowerCase();
  const alias = { fire: 'Incendiary', ice: 'Cryogenic', electric: 'Electrical', explosive: 'Explosive', kinetic: 'Kinetic' };
  return alias[s] || ELEMENTS.find(n => n.toLowerCase() === s) || 'Stock';
}

/**
 * Approximate the source City's navigation-field spawn annulus using the
 * native collision floor and appended source city rooms. The PC BFS field
 * permits street spawns 17.5–37 m from the target and upstairs spawns
 * 6.4–37 m away; it never emits synthetic room-perimeter candidates.
 * These are browser collision-filtered probes, NOT a certified reproduction
 * of the full Unreal CitySpawn navigation and visibility queries.
 */
export function nativeCitySpawnCandidates(world, player, ordinal = 0) {
  if (world.venue !== 'TerminalZero' || world.nativeData?.worldVersion !== 5 || !player?.position) return [];
  const room = world.roomAt?.(player.position);
  const street = room?.metroKind === 'street' || room?.metroKind === 'plaza';
  const upper = room?.metroKind === 'shop';
  if (!street && !upper) return [];
  const radii = street ? [18, 24, 30, 36] : [7, 10, 14, 18];
  const floor = street ? 15 : room.center.y;
  const results = [];
  const phase = (ordinal * 0.6180339887498949 % 1) * Math.PI * 2;
  for (const radius of radii) {
    for (let i = 0; i < 16; i++) {
      const angle = phase + i * Math.PI / 8;
      const x = player.position.x + radius * Math.cos(angle);
      const z = player.position.z + radius * Math.sin(angle);
      const p = new THREE.Vector3(x, floor, z);
      const destination = world.roomAt?.(p);
      if (street ? !(destination?.metroKind === 'street' || destination?.metroKind === 'plaza') : destination?.id !== room.id) continue;
      const ground = world.groundY?.(x, z, floor);
      if (!Number.isFinite(ground) || Math.abs(ground - floor) > .6) continue;
      p.y = ground;
      if (world.canMove?.(x, z, ground, .32) === false) continue;
      results.push(p);
    }
  }
  return results;
}

/** Call update with the player's FEET position (not the eye/camera position).
 * onKill is emitted exactly once. damage() accepts base damage; this module
 * applies head/armor multipliers, status procs and source head-trauma rules.
 */
export class EnemyDirector {
  constructor(scene, world, callbacks = {}) {
    this.scene = scene;
    this.world = world;
    this.callbacks = { onPlayerHit: NOOP, onKill: NOOP, onWaveStart: NOOP, onWaveEnd: NOOP, onEvent: NOOP, onDrop: NOOP, ...callbacks };
    this.enemies = [];
    this.fields = [];
    this.effects = [];
    this.wave = 0;
    this.pending = 0;
    this.ordinal = 0;
    this.time = 0;
    this.nextSpawn = 0;
    this.started = false;
    this.waveComplete = false;
    this.pressure = 0;
    this.recoveryUntil = 0;
    this.nextRecovery = 0;
    this.nextPoolHurt = 0;
    this.seed = hash(callbacks.mutationSeed ?? world.mutationSeed ?? world.nativeSeed ?? world.seed ?? world.options?.seed ?? 1);
    this.random = seeded(this.seed ^ 0x9e3779b9);
    this.visualRandom = seeded(this.seed ^ 0x46f0d9a3);
    this.residents = new ResidentRoster(seeded(this.seed ^ 0x51ad3297));
    this.strains = sourceMutationStages(this.seed);
    this.lastPlayerPosition = null;
    this.player = null;
    this.serial = 0;
    this.kills = 0;
    this.disposed = false;
    this.enemyRadius = .25;
    this.spawnStarvedAt = null;
    this.spawnWarning = null;
    this.visibleSpawn = false;
    this.atlasDuelPending = false;
    this.lastSpawnPlayerPosition = null;
    this.killsUntilDrop = 0;
    this.remainingDropTypes = ['MaxAmmo', 'InfiniteAmmo', 'Nuke', 'InstaKill', 'DoublePoints'];
  }

  get alive() { return this.enemies.filter(e => e.alive); }
  get activeCount() { let n = 0; for (const e of this.enemies) if (e.alive && !e.practice) n++; return n; }
  get remaining() { return this.pending + this.activeCount; }
  get remainingToSpawn() { return this.pending; }
  get boss() { return this.enemies.find(e => e.alive && e.type === 'boss') || null; }

  startWave(wave = this.wave + 1) {
    if (this.disposed) return;
    this.wave = Math.max(1, Math.floor(wave));
    this.scheduledBoss = this.atlasDuelPending ? 1 : scheduledBoss(this.wave, this.seed);
    this.atlasDuelPending = false;
    this.pending = this.scheduledBoss ? 1 : waveCount(this.wave);
    this.ordinal = 0;
    this.waveComplete = false;
    this.started = true;
    this.bossSpawned = false;
    this._clearSpawnWarning();
    this.spawnStarvedAt = null;
    this.nextSpawn = this.time;
    this.callbacks.onWaveStart(this.wave);
    const previous = mutationStages(this.wave - 1), current = mutationStages(this.wave);
    if (current > previous) this.callbacks.onEvent({ type: 'mutation', text: `NEW MUTATION · ${this.strains[current - 1].toUpperCase()}`, mutation: this.strains[current - 1] });
  }

  queueAtlasDuel() { this.atlasDuelPending = true; }

  nuke() {
    for (const enemy of this.enemies) if (enemy.alive) {
      this._burst(enemy.position.clone().add(new THREE.Vector3(0, .9, 0)), 0xe8c582, 1.4);
      this._kill(enemy, { weaponId: 'Nuke', nuke: true, credited: false, chainDepth: 1 });
    }
  }

  spawn(type = 'normal', position = null, options = {}) {
    if (this.disposed) return null;
    const p = position ? vec(position) : this._spawnPoint(this.player);
    if (!p) return null;
    const visibleSpawn = !position && this.visibleSpawn;
    this.visibleSpawn = false;
    const ordinal = options.ordinal ?? this.ordinal;
    const wave = options.wave ?? Math.max(1, this.wave);
    let style = (this.serial * 7 + this.seed) % 9;
    const species = type === 'boss' ? (options.practice ? THREE.MathUtils.clamp(Math.floor(options.species || 1), 1, 8) : this._bossSpecies(options.species ?? this.scheduledBoss ?? 1)) : 0;
    const traits = new Set(options.mutations || (options.practice?[]:this._rollMutations(wave, type, ordinal)));
    const residentId = type === 'normal' && traits.size === 0 ? options.residentId??this.residents.draw(this.world.venue, !options.practice) : 0;
    if(options.residentId!=null&&residentId)style=residentStyle(residentId);
    const rig = createZombie(type, (this.seed + this.serial * 137) >>> 0, { bossId: species, venue: this.world.venue, residentId, mutations: [...traits] });
    const group = rig.group || rig;
    const scale = type === 'boss' ? BOSS_ATTACKS[species].scale : 1;
    const nativeScale = group.scale.clone(), hitFit = rig.authored ? authoredHitRig(rig,species) : null;
    if (type === 'boss') group.scale.multiplyScalar(scale);
    group.position.copy(p);
    const maxHealth = type === 'boss' ? Math.min(5200, 560 + wave * 68) : waveHealth(wave);
    const enemy = {
      id: ++this.serial, type, position: p, group, rig, residentId, scale, nativeScale, hitFit, roofLimit: scale, nextRoofCheck: 0,
      name: type === 'boss' ? DUELISTS[species-1][0] : type === 'stalker' ? 'Stalker' : type === 'carrier' ? 'Carrier' : 'Resident', species,
      health: type === 'boss' && options.enraged ? maxHealth * .5 : maxHealth, maxHealth, alive: true, wave, ordinal, style, traits, mutations: [...traits],
      radius: options.practice && type === 'boss' ? .8 : .28, gait: gaitFor(wave, ordinal),
      speed: paceFor(gaitFor(wave, ordinal), ordinal, style),
      attackDamage: 20 + Math.min(28, 1.1 * Math.max(0, wave - 1)),
      tempo: 1 + Math.min(.32, .014 * Math.max(0, wave - 1)),
      velocity: new THREE.Vector3(), goal: p.clone(), path: [], pathIndex: 0,
      nextPlan: this.time, nextStatus: this.time,
      attackAge: -1, attackPattern: 0, attackCount: 0, strikeDone: false, strikeYaw: 0,
      nextHurtInterrupt: 0, nextAttack: 0, hitAt: -10, hitSide: ordinal % 2 ? 1 : -1,
      born: this.time, wakeUntil: options.practice ? this.time : this.time + (visibleSpawn ? 1.1 : .6), spawnDepth: visibleSpawn ? 1.15 : .15,
      headTrauma: 0, lastDamage: this.time, boostUntil: 0, packBoost: 1,
      burnUntil: 0, burnDamage: 0, burnTier: 0, nextBurn: 0, burnContext: null,
      chillUntil: 0, chillStacks: 0, frozenUntil: 0, freezeTier: 0, stunUntil: 0,
      blastUntil: 0, adaptedElement: '', adaptUntil: 0, lastProc: '',
      phase: this.random() * Math.PI * 2, walked: 0, statusArt: '',
      past: [], nextMemory: 0, convertedUntil: 0, allyNextAttack: 0, allyTargetId: null,
      castCount: 0, nextBossAction: this.time + (options.practice ? 1.3 : 3.5), bossAction: null, exposedUntil: 0,
      lastProgress: this.time, progressPoint: p.clone(), blockedSince: 0,
      practice: !!options.practice, stationary: !!options.stationary,
      patrolBounds:options.practice?options.patrolBounds?.clone():null,nextPatrol:0,patrolGoal:p.clone(),
      lastContext: { weaponId: '' },
    };
    enemy.stridePhase = enemy.phase;
    if (type === 'stalker') {
      enemy.crawl = new StalkerCrawl(rig);
      enemy.crawl.pose(enemy, 0, this.world, 0, 0, 0, 0);
    }
    if (!rig.authored) this._decorateTraits(enemy);
    this.scene.add(group);
    this.enemies.push(enemy);
    if (type === 'boss') this.callbacks.onEvent({ type: 'boss', text: `${enemy.name.toUpperCase()} HAS ARRIVED`, enemy, position: p.clone() });
    else if (type !== 'normal') this.callbacks.onEvent({ type: `${type}-spawn`, text: '', enemy, position: p.clone() });
    return enemy;
  }

  update(dt, time, player) {
    if (this.disposed || !player?.position) return;
    dt = Math.min(Math.max(0, dt), .08);
    this.time = Number.isFinite(time) ? time : this.time + dt;
    this.player = player;
    if (this.spawnWarning) {
      this.spawnWarning.marker.material.opacity = .38 + .18 * Math.sin(this.time * 12);
    }
    const living = this.activeCount;
    if (this.started && !this.waveComplete && player.health > 0 && this.pending > 0 && living < waveCap(this.wave) && this.time >= this.nextSpawn) {
      const type = this.scheduledBoss ? 'boss' : this._variant(this.ordinal);
      const enemy = this.spawn(type, null, { ordinal: this.ordinal });
      if (enemy) {
        this.pending--;
        this.ordinal++;
        if (type === 'boss') this.bossSpawned = true;
        this.nextSpawn = this.time + this._spawnInterval(player, enemy.ordinal);
      } else this.nextSpawn = this.time + .25; // PC v39 queues a busy entrance for 250 ms.
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        if(e.launchVelocity){this._tickLaunched(e,dt);e.group.position.copy(e.position);}
        this._animateCorpse(e);
        if (this.time - e.died > 6.5) this._removeEnemy(i);
        continue;
      }
      this._tickStatus(e);
      if (!e.alive) continue;
      if (!e.launchVelocity && !e.zipRide && this.time >= e.nextMemory) {
        e.past.push({ time: this.time, position: e.position.clone() });
        if (e.past.length > 13) e.past.shift();
        e.nextMemory = this.time + .4;
      }
      if (e.zipRide) {
        if (e.zipRide.update(dt, this.time, e)) { e.zipRide.dispose(); e.zipRide = null; e.nextPlan = 0; }
      } else if (e.launchVelocity) this._tickLaunched(e, dt);
      else if (player.health > 0 && this.time > e.wakeUntil) this._tickEnemy(e, dt, player);
      else e.velocity.set(0, 0, 0);
      e.group.position.copy(e.position);
      if (this.time < e.wakeUntil) e.group.position.y -= (e.wakeUntil - this.time) / (e.wakeUntil - e.born) * e.spawnDepth;
      this._animate(e, dt);
    }
    this._updateFields(dt, player);
    this._updateEffects(dt);
    if (this.started && !this.waveComplete && this.pending === 0 && this.activeCount === 0) {
      this.waveComplete = true;
      this.callbacks.onWaveEnd(this.wave);
    }
    this.lastPlayerPosition = vec(player.position);
  }

  damage(enemy, amount, context = {}) {
    if (!enemy?.alive || amount <= 0 || !Number.isFinite(amount)) return { hit: false, killed: false, damage: 0, enemy };
    const e = enemy, now = this.time;
    const ctx = { ...context, element: elementName(context.element) };
    const knife = /knife|melee/i.test(ctx.kind || ctx.weaponId || '');
    const headshot = !!ctx.headshot;
    let damage = amount;
    if (!ctx.kinetic && e.traits.has('Armored') && (!ctx.region || ctx.region === 'torso' || ctx.region === 'leftArm') && !headshot) damage *= .65;
    if (e.type === 'boss' && headshot) {
      const exposed = now < e.exposedUntil;
      if (e.bossAction?.phase === 'windup') {
        const cast = e.bossAction;
        cast.pressure += damage;
        if(cast.shots)cast.shots.add(ctx.shotId==null?cast.shots.size:(ctx.attacker||'')+'/'+ctx.shotId);
        const threshold=cast.threshold??e.maxHealth*(cast.fierce?.16:.10);
        if (cast.pressure>=threshold&&(!cast.shots||cast.shots.size>=2))this._interruptBoss(e);
      }
      damage *= exposed ? 2 : this.crewDuel ? 1 : 1.12;
    }
    const raw = damage;
    if (headshot && !knife) damage *= 1.85;
    if (ctx.region && ctx.region !== 'head' && ctx.region !== 'torso' && !knife) damage *= .56;
    if(e.type==='boss'&&this.crewDuel?.chaos){
      // A shotgun's pellets and an Echo all belong to one trigger press.
      // Account separately for different crew members hitting on the same tick.
      const presses=e.chaosShots??=new Map();
      const id=ctx.attacker||'field',last=presses.get(id);
      const same=last&&(ctx.shotId!=null?last.n===ctx.shotId:last.at===now);
      const press=same?last:{n:ctx.shotId,used:0,at:now};
      damage=Math.max(0,Math.min(damage,e.maxHealth*.32-press.used));
      if(!damage)return {hit:true,killed:false,damage:0,enemy:e,health:e.health};
      press.used+=damage;presses.set(id,press);
    }
    const before = e.health;
    const instant=ctx.instaKill&&(!this.crewDuel||e.type!=='boss'&&!e.hunt);
    e.health = instant ? 0 : Math.max(0, e.health - damage);
    if (headshot && !knife && e.type !== 'boss' && !e.hunt) {
      e.headTrauma += raw;
      if (e.headTrauma >= 44 * (1 + Math.min(1.65, .065 * Math.max(0, e.wave - 1)))) e.health = 0;
    }
    e.lastDamage = now;
    e.lastContext = ctx;
    e.hitAt = now;
    e.hitSide *= -1;
    const injury = this.limbs?.strike(this, e, ctx, before - e.health);
    if (e.traits.has('Berserker') || (e.traits.has('Adrenal') && e.health < e.maxHealth * .4)) e.boostUntil = now + 1.8;
    if (e.attackAge >= 0 && e.attackAge < CONTACT[e.attackPattern] * .32 && now >= e.nextHurtInterrupt) {
      e.attackAge = -1;
      e.nextHurtInterrupt = now + .72;
      e.nextAttack = now + .25;
    }
    this._impact(e, ctx.point || e.position.clone().add(new THREE.Vector3(0, headshot ? 1.6 * e.scale : 1.05 * e.scale, 0)), headshot);
    this.callbacks.onEvent({ type: 'enemy-hit', enemy: e, headshot, damage: before - e.health, position: e.position.clone() });
    const killed = e.health <= 0;
    if (killed) this._kill(e, ctx);
    else if ((ctx.tier || 0) > 0 && ctx.element !== 'Stock' && !(ctx.chainDepth > 0)) this._applyElement(e, raw, ctx);
    const result = { hit: true, killed: !e.alive, damage: before - e.health, health: e.health, enemy: e };
    if (injury && e.alive) result.injury = injury;
    return result;
  }

  /** Sorted geometric hits, capped at the first opaque world surface. */
  raycast(origin, direction, maxDistance = 100, worldAlreadyChecked = false, sweepRadius = 0) {
    const ray = new THREE.Ray(vec(origin), vec(direction).normalize()), hits = [];
    if (!worldAlreadyChecked) maxDistance = Math.min(maxDistance, this.world.raycastDistance?.(ray.origin, ray.direction, maxDistance) ?? maxDistance);
    const hit = new THREE.Vector3(), sphere = new THREE.Sphere(), center = sphere.center;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if(e.hitFit){const contact=authoredRayHit(e,ray,maxDistance,sweepRadius);if(contact)hits.push(contact);continue;}
      const s = e.scale;
      if (!e.crawl) {
        // This envelope encloses all upright hit regions at any heading.
        center.set(e.position.x,e.group.position.y+s,e.position.z);
        if (ray.distanceSqToPoint(center) > (.85*s+sweepRadius)**2) continue;
      }
      const parts = e.crawl ? e.crawl.hitRegions : e.type === 'carrier' ? CARRIER_HITS : UPRIGHT_HITS;
      const cos = Math.cos(e.group.rotation.y)*s, sin = Math.sin(e.group.rotation.y)*s;
      let best = null;
      for (const part of parts) {
        let region;
        if (e.crawl) {
          const [bone, offset, r, name] = part;
          bone.localToWorld(center.copy(offset)); sphere.radius = r + sweepRadius; region = name;
        } else {
          center.set(e.position.x+cos*part.x,e.group.position.y+part.y*s,e.position.z-sin*part.x);
          sphere.radius = part.r*s + sweepRadius; region = part.region;
        }
        if (!ray.intersectSphere(sphere, hit)) continue;
        const distance = hit.distanceTo(origin);
        if (distance > maxDistance || (best && distance >= best.distance)) continue;
        best = { enemy: e, distance, headshot: region === 'head', region, point: hit.clone() };
      }
      if (best) hits.push(best);
    }
    return hits.sort((a, b) => a.distance - b.distance);
  }

  meleeRaycast(origin, direction, reach = 1.4, radius = .15) {
    const wall = this.world.raycastDistance?.(origin, direction, reach + radius) ?? reach + radius;
    return this.raycast(origin, direction, Math.min(reach, Math.max(0, wall - radius)), true, radius)[0] || null;
  }

  damageRadius(position, radius, amount, context = {}) {
    let count = 0;
    const center = vec(position);
    for (const e of [...this.enemies]) {
      if (!e.alive || e === context.excludeEnemy || dist2(e.position, center) > radius * radius || Math.abs(e.position.y - center.y) > 2.0 || !this._lineClear(center, e.position, .04)) continue;
      this.damage(e, amount, { ...context, headshot: false, chainDepth: Math.max(1, context.chainDepth || 0), point: e.position.clone().add(new THREE.Vector3(0, 1, 0)) });
      count++;
    }
    return count;
  }

  stun(enemy, seconds = .5) {
    if (!enemy?.alive) return;
    enemy.stunUntil = Math.max(enemy.stunUntil, this.time + seconds * (enemy.traits.has('Resilient') ? .55 : 1));
    enemy.attackAge = -1;
  }

  launch(enemy, velocity) {
    if (!enemy?.alive || enemy.zipRide?.riding) return false;
    if(!enemy.launchVelocity){
      enemy.launchOrigin=enemy.position.clone();
      enemy.launchAge=enemy.launchBlocked=0;
    }
    const priorY=enemy.launchVelocity?.y||0;
    enemy.launchVelocity=vec(velocity);
    if(priorY>0)enemy.launchVelocity.y=Math.max(enemy.launchVelocity.y,priorY);
    enemy.attackAge=-1;enemy.path=[];enemy.nextPlan=0;
    return true;
  }

  _tickLaunched(e, dt) {
    const v=e.launchVelocity,p=e.position,before=p.clone(),w=this.world;
    e.launchAge+=dt;
    v.y-=9.8*dt;
    const steps=Math.max(1,Math.ceil(v.length()*dt/.14)),step=dt/steps;
    for(let i=0;i<steps;i++){
      const x=p.x+v.x*step,z=p.z+v.z*step;
      if(this._insidePatrol(e,x,z)&&(w.canMove?.(x,z,p.y,e.radius)??true)){
        p.x=x;p.z=z;
      }else v.x=v.z=0;
      const floor=w.groundY?.(p.x,p.z,p.y),y=p.y+v.y*step;
      if(v.y<=0&&Number.isFinite(floor)&&y<=floor&&(w.canMove?.(p.x,p.z,floor,e.radius)??true)){
        p.y=floor;e.launchVelocity=null;e.launchOrigin=null;e.nextPlan=0;break;
      }
      if(w.canMove?.(p.x,p.z,y,e.radius)??true){p.y=y;e.launchBlocked=0;}
      else if(v.y>0)v.y=0;
      else e.launchBlocked+=step;
    }
    // A void or a gate closing around the feet must never leave one flying
    // resident outside the pursuit system and lock the crew out of a clear.
    if(e.launchVelocity&&(e.launchAge>4||e.launchBlocked>.21||p.y<(w.bounds?.min?.y??e.launchOrigin.y-40)-2)){
      let back=e.launchOrigin;
      if(!this._valid(back,e.radius)){
        for(let i=e.past.length-1;i>=0;i--){
          const q=e.past[i].position;
          if(this._valid(q,e.radius)&&this._insidePatrol(e,q.x,q.z)){back=q;break;}
        }
      }
      p.copy(back);e.launchVelocity=null;e.launchOrigin=null;e.nextPlan=0;
      e.velocity.set(0,0,0);return;
    }
    e.velocity.copy(p).sub(before).divideScalar(Math.max(.001,dt));
  }

  rewind(enemy, seconds = 3) {
    if (!enemy?.alive || enemy.type === 'boss') return false;
    const sample = [...enemy.past].reverse().find(p => p.time <= this.time - seconds && this._valid(p.position, enemy.radius));
    if (!sample) { this.stun(enemy, .55); return false; }
    const route = this.world.path?.(enemy.position, sample.position) || [];
    if (dist2(enemy.position, sample.position) > 1 && route.length === 0) return false;
    this._burst(enemy.position.clone().add(new THREE.Vector3(0, 1, 0)), 0xb29cf5, 1);
    enemy.position.copy(sample.position);
    enemy.group.position.copy(enemy.position);
    enemy.path = [];
    enemy.attackAge = -1;
    enemy.nextPlan = 0;
    enemy.past = [];
    this.stun(enemy, .25);
    return true;
  }

  convert(enemy, seconds = 6, owner = {}) {
    if (!enemy?.alive || enemy.type === 'boss') return false;
    enemy.convertedUntil = this.time + THREE.MathUtils.clamp(seconds, 1, 10);
    this.paintStatus(enemy);
    enemy.allyContext={attacker:owner.attacker,weaponId:owner.weaponId||'Hijacker'};
    enemy.allyTargetId=null;enemy.unreachable=null;enemy.allyNextAttack=0;
    enemy.attackAge = -1;
    enemy.nextPlan = 0;
    this._burst(enemy.position.clone().add(new THREE.Vector3(0, 1, 0)), 0x7de8fa, .65);
    return true;
  }

  pull(center, radius, strength, dt) {
    for (const e of this.enemies) {
      if (!e.alive || e.type === 'boss' || Math.abs(e.position.y - center.y) > 1.5 || dist2(e.position, center) > radius * radius) continue;
      const d = vec(center).sub(e.position); d.y = 0;
      if (d.lengthSq() < .15) continue;
      d.normalize().multiplyScalar(Math.min(strength * dt, .3));
      this._move(e, d.x, d.z, dt);
      this.stun(e, .12);
    }
  }

  addField(kind, position, options = {}) {
    const p = vec(position), now = this.time;
    const floor = this.world.groundY?.(p.x, p.z, p.y);
    if (Number.isFinite(floor)) p.y = floor;
    if (this.fields.some(f => f.kind === kind && dist2(f.position, p) < .84 ** 2 && Math.abs(f.position.y - p.y) < .4)) return null;
    const same = this.fields.filter(f => f.kind === kind);
    if (same.length >= 3) this._removeField(this.fields.indexOf(same[0]));
    const color = kind === 'infection' ? 0xa2c748 : kind === 'volatile' ? 0xef7937 : kind === 'cryo' ? 0x8ee9d6 : 0x6ddcff;
    const radius = options.radius || (kind === 'volatile' ? 1.48 : 1.12);
    const duration = options.duration || (kind === 'infection' ? Math.min(8, 5.5 + .045 * this.wave) : kind === 'volatile' ? 1.35 : 3.4);
    const g = new THREE.Group();
    const surface = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .24, depthWrite: false, side: THREE.DoubleSide }));
    surface.rotation.x = -Math.PI / 2;
    const ring = new THREE.Mesh(new THREE.RingGeometry(.955, 1, 36), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = .012;
    g.add(surface, ring);
    for (let i = 0; i < 7; i++) {
      const foam = new THREE.Mesh(new THREE.SphereGeometry(.04 + i % 3 * .012, 5, 4), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .6 }));
      const a = i * 2.4;
      foam.position.set(Math.cos(a) * (.17 + i % 4 * .17), .03, Math.sin(a) * (.17 + i % 4 * .17));
      g.add(foam);
    }
    g.position.copy(p); g.position.y += .025;
    this.scene.add(g);
    const field = { kind, position: p, radius, born: now, duration, group: g, nextDamage: now + .77, context: options.context || { weaponId: options.weaponId || '' }, activated: false };
    this.fields.push(field);
    this.callbacks.onEvent({ type: 'hazard', text: kind === 'infection' ? 'Carrier spill — move clear' : '', position: p.clone(), kind });
    return field;
  }

  clearFields(position = null, radius = Infinity) {
    for (let i = this.fields.length - 1; i >= 0; i--) if (!position || this.fields[i].position.distanceTo(position) <= radius) this._removeField(i);
  }

  clearFieldsWhere(predicate) {
    let removed = 0;
    for (let i = this.fields.length - 1; i >= 0; i--) if (predicate(this.fields[i])) { this._removeField(i); removed++; }
    return removed;
  }

  clear() {
    this._clearSpawnWarning();
    for (let i = this.enemies.length - 1; i >= 0; i--) this._removeEnemy(i);
    for (let i = this.fields.length - 1; i >= 0; i--) this._removeField(i);
    for (const effect of this.effects) this._disposeEffect(effect);
    this.effects.length = 0;
    this.pending = 0;
    this.started = false;
    this.waveComplete = true;
  }
  dispose() { this.clear(); this.disposed = true; }

  _variant(ordinal) {
    const wave = this.wave, seed = this.seed;
    let stalkers = 0, carriers = 0;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.type === 'stalker') stalkers++;
      else if (e.type === 'carrier') carriers++;
    }
    if (this.time < this.recoveryUntil) return 'normal';
    if (wave >= 5 && stalkers < 1 && ordinal % Math.max(9, 19 - Math.floor(wave / 3)) === seed % 5) return 'stalker';
    if (wave >= 7 && carriers < 2 && (!stalkers || carriers === 0) && ordinal % Math.max(8, 17 - Math.floor(wave / 4)) === seed % 7) return 'carrier';
    return 'normal';
  }

  _rollMutations(wave, type, ordinal) {
    if (type === 'boss') return [];
    const chosen = [], random = seeded(combineHash(this.seed, combineHash(wave, ordinal)));
    for (const strain of this.strains.slice(0, mutationStages(wave))) {
      const roll = random();
      if (chosen.length >= 2 || roll >= Math.min(.35, .15 + .003 * wave)) continue;
      if (type === 'carrier' && strain === 'Volatile') continue;
      if ((strain === 'Adrenal' && chosen.includes('Berserker')) || (strain === 'Berserker' && chosen.includes('Adrenal'))) continue;
      chosen.push(strain);
    }
    return chosen;
  }

  _spawnPoint(player) {
    const rooms = (this.world.rooms || []).filter(r => r.opened);
    if (!rooms.length) return null;
    const candidates = [];
    for (const point of this.world.spawnPoints || []) {
      const p = vec(point.pos || point.position || point);
      const room = this.world.roomAt?.(p);
      if (!room || room.opened) candidates.push(p);
    }
    // PC CitySpawn uses its own connected outdoor navigation field rather
    // than NearbyEntrances. Its browser adapter must likewise use city floor
    // probes, not the synthetic rectangles of an arbitrary source city room.
    candidates.push(...nativeCitySpawnCandidates(this.world, player, this.ordinal));
    // Native C++ captures already provide authored entrance exits. Do not
    // invent twelve additional spawn pads along every nearby room boundary:
    // those never appear in the source director and may put residents inside
    // furniture, on upper floors, or directly in the player's view.
    // Only pre-native legacy layouts need the browser room-edge fallback.
    if (!this.world.nativeData) {
      const nearbyRooms = player ? [...rooms].sort((a, b) => a.center.distanceToSquared(player.position) - b.center.distanceToSquared(player.position)).slice(0, 5) : rooms.slice(0, 2);
      for (const room of nearbyRooms) {
      const c = room.center, hw = (room.w || 12) / 2 - .7, hd = (room.d || 12) / 2 - .7;
      for (let side = 0; side < 4; side++) {
        for (let k = 0; k < 3; k++) {
          const t = (k - 1) * .68;
          candidates.push(new THREE.Vector3(c.x + (side < 2 ? (side ? -1 : 1) * hw : t * hw), c.y, c.z + (side >= 2 ? (side === 2 ? -1 : 1) * hd : t * hd)));
        }
      }
      }
    }
    if (this.spawnWarning) {
      const warning = this.spawnWarning;
      const distance = player ? warning.position.distanceTo(player.position) : 10;
      if (distance < 4.8 || !this._valid(warning.position, .3)) this._clearSpawnWarning();
      else if (this.time >= warning.readyAt) {
        const p = warning.position.clone();
        this._clearSpawnWarning();
        this.visibleSpawn = true;
        this.spawnStarvedAt = this.time - 2.1;
        this._burst(p.clone().add(new THREE.Vector3(0, .25, 0)), 0x917e65, .8);
        return p;
      } else return null;
    }
    const hidden = [], visible = [];
    const forward = player?.forward;
    for (let i = 0; i < candidates.length; i++) {
      const p = candidates[(i + this.ordinal * 7) % candidates.length];
      const distance = player ? p.distanceTo(player.position) : 10;
      if (distance < 4.8 || distance > 45) continue;
      if (!this._valid(p, .3)) continue;
      if (this.enemies.some(e => e.alive && dist2(e.position, p) < .75 ** 2 && Math.abs(e.position.y - p.y) < 1)) continue;
      const direction = player ? p.clone().sub(player.position).setY(0).normalize() : new THREE.Vector3();
      const ahead = forward ? direction.dot(forward) : -1;
      const score = -Math.abs(distance - 10) + (ahead < 0 ? 3 : 0) + this.random() * 2;
      if (player && ahead > -.1 && this._lineClear(player.position, p, .08)) visible.push({ p, score: distance });
      else hidden.push({ p, score });
    }
    const reachable = items => {
      items.sort((a, b) => b.score - a.score);
      for (const { p } of items) {
        const route = player && this.world.path ? this.world.path(p, player.position) : [p];
        if (route.length) return p;
      }
      return null;
    };
    const best = reachable(hidden);
    if (best) { this.spawnStarvedAt = null; return best.clone(); }
    this.spawnStarvedAt ??= this.time;
    // A player against a wall may see every valid point. Preserve the round's
    // budget, announce a distant emergence and give time to react before contact.
    if (this.time - this.spawnStarvedAt >= 2.1) {
      const fallback = reachable(visible);
      if (fallback) {
        const position = fallback.clone(), marker = this._groundMarker(position, .8, 0xe5c69c);
        this.spawnWarning = { position, marker, readyAt: this.time + 1.25 };
        this.callbacks.onEvent({ type: 'spawn-warning', text: 'RESIDENT EMERGING', position: position.clone() });
      }
    }
    return null;
  }

  _clearSpawnWarning() {
    if (this.spawnWarning) this._destroyMarker(this.spawnWarning.marker);
    this.spawnWarning = null;
  }

  _spawnInterval(player, ordinal = Math.max(0, this.ordinal - 1)) {
    let near = 0, specials = 0;
    for (const e of this.enemies) if (e.alive) { if (this.time >= e.wakeUntil && dist2(e.position, player.position) < 5.2 ** 2) near++; if (e.type !== 'normal') specials++; }
    const healthRatio = player.health / (player.maxHealth || 100);
    const target = THREE.MathUtils.clamp(.09 * near + .16 * specials + .4 * (1 - healthRatio), 0, 1);
    this.pressure = THREE.MathUtils.lerp(this.pressure, target, .35);
    const phase = (ordinal + Math.floor(seeded(combineHash(this.seed, this.wave * 11))() * 6)) % 12;
    const motion = this.lastSpawnPlayerPosition ? Math.sqrt(dist2(player.position, this.lastSpawnPlayerPosition)) : Math.sqrt(dist2(player.position, new THREE.Vector3()));
    this.lastSpawnPlayerPosition = vec(player.position);
    let scale = 1;
    if (this.wave >= 3) {
      if (this.pressure > .65 && this.time >= this.nextRecovery) { this.recoveryUntil = this.time + 2.25; this.nextRecovery = this.time + 12; }
      if (this.time < this.recoveryUntil) scale = 1.42;
      else if (phase < 2) scale = 1.16;
      else if (phase < 8 && this.pressure < .62) scale = motion > 2.2 ? .69 : .80;
      else scale = phase >= 10 ? .86 : 1.02;
      if (this.pending < 3) scale = Math.min(1, scale);
    }
    return waveInterval(this.wave) * scale;
  }

  _tickEnemy(e, dt, player) {
    const previousSpeed = Math.hypot(e.velocity.x, e.velocity.z);
    e.velocity.set(0, 0, 0);
    if (e.stationary) return;
    // Generic stagger prevents a new cast; only sustained weak-point
    // pressure interrupts one already underway, as in TickBossAttack.
    if(e.type==='boss'&&e.bossAction){this._tickBoss(e,dt,player);return;}
    if(this.time < e.stunUntil) return;
    if(e.practice&&e.type==='boss'&&!e.castCount&&this.time-e.born<1.3)return;
    if (this.time < e.convertedUntil) { this._tickAlly(e, dt); return; }
    if (e.allyContext || e.allyTargetId !== null) {
      e.allyContext = null; e.allyTargetId = null; e.nextPlan = 0; e.attackAge = -1;
    }
    const bounds=e.patrolBounds,p=player.position;
    if(bounds&&(p.x<=bounds.min.x||p.x>=bounds.max.x||p.z<=bounds.min.z||p.z>=bounds.max.z)){
      this._tickPatrol(e,dt,previousSpeed,player.chaseScale??1);return;
    }
    if (e.type === 'boss' && this._tickBoss(e, dt, player)) return;
    const mirror = e.hunt ? null : this._followMirror(e, player);
    if (mirror?.delivered) return;
    const lure = !e.practice && e.type !== 'boss' && e.type !== 'stalker' && this.world.phoneLure?.until > this.time ? this.world.phoneLure : null;
    if (e.phoneLure !== lure) { e.phoneLure = lure; e.nextPlan = 0; }
    if (lure && e.attackAge < 0 && e.position.distanceToSquared(lure.position) < 1.12 ** 2) return;
    const landing = e.huntHome || (player.transit?.kind === 'zipline' && player.transit.riding ? player.transit.route[player.transit.route.length - 1] : player.position);
    const cable = this._ziplineGoal(e, mirror?.goal || lure?.position || landing);
    if (cable?.riding) return;
    const distanceSq = e.huntHome ? Infinity : dist2(e.position, player.position);
    const standoff=this.crewDuel&&e.type==='boss'?THREE.MathUtils.clamp(.87*e.scale,.91,1.8):.68;
    const startMelee=standoff+.42;
    if (e.attackAge >= 0) {
      const previous = e.attackAge;
      e.attackAge += dt * e.tempo;
      const contact = CONTACT[e.attackPattern];
      if (!e.strikeDone && previous <= contact + .095 && e.attackAge >= contact - .035) {
        const toPlayer = vec(player.position).sub(e.position).setY(0).normalize();
        const facing = new THREE.Vector3(Math.sin(e.strikeYaw), 0, Math.cos(e.strikeYaw));
        if (distanceSq < (standoff+.81) ** 2 && Math.abs(e.position.y - player.position.y) < .8 && toPlayer.dot(facing) > .3 && this._lineClear(e.position, player.position, .05)) {
          e.strikeDone = true;
          this.callbacks.onPlayerHit(e.attackDamage, { type: e.name, enemy: e, position: e.position.clone() });
        } else if (e.attackAge >= contact + .095) e.strikeDone = true;
      }
      if (e.attackAge >= ATTACK_LENGTH[e.attackPattern]) { e.attackAge = -1; e.nextAttack = this.time + .12; }
      return;
    }
    if (distanceSq < startMelee ** 2 && Math.abs(e.position.y - player.position.y) < .7 && this.time >= e.nextAttack && this._lineClear(e.position, player.position, .05)) {
      e.attackPattern = (e.attackCount++ + e.style) % 3;
      if (e.injury) this.limbs?.attack(e);
      e.attackAge = 0;
      e.strikeDone = false;
      e.strikeYaw = Math.atan2(player.position.x - e.position.x, player.position.z - e.position.z);
      e.group.rotation.y = e.strikeYaw;
      this.callbacks.onEvent({ type: 'enemy-attack', enemy: e, position: e.position.clone() });
      return;
    }
    if (this.time >= e.nextPlan) {
      let target = cable?.goal || mirror?.goal || (lure ? vec(lure.position) : vec(landing));
      if (!cable && !mirror && e.type === 'stalker') target = this._intercept(e, player);
      if(this.world.folds&&!cable&&!mirror)target=this.world.folds.chase(e,target,this.time);
      e.goal.copy(target);
      e.path = this.fieldPursuit?.route(e,target) ?? (this._lineClear(e.position, target, e.radius) ? [target] : (this.world.path?.(e.position, target) || []));
      e.pathIndex = 0;
      e.nextPlan = this.time + (e.type === 'stalker' ? .66 : .7 + (e.id % 5) * .11);
    }
    let goal = e.path[e.pathIndex];
    while (goal && e.position.distanceTo(goal) < (e.path===e.localDetour ? .14 : .4) && e.pathIndex < e.path.length - 1) goal = e.path[++e.pathIndex];
    if (!goal) return;
    const transition = goal.teleport || goal.userData?.teleport;
    if (transition && e.position.distanceTo(goal) < .6) {
      const destination = vec(transition.destination || transition);
      if (this._valid(destination, e.radius)) {
        e.position.copy(destination); e.nextPlan = 0; e.path = []; e.attackAge = -1;
        this.callbacks.onEvent({ type: 'enemy-transit', enemy: e, position: destination.clone() });
      }
      return;
    }
    const direction = vec(goal).sub(e.position).setY(0);
    const distance = direction.length();
    if (distance < .05) { e.pathIndex++; e.nextPlan = Math.min(e.nextPlan, this.time + .06); return; }
    direction.multiplyScalar(1 / distance);
    let factor = this.time < e.frozenUntil ? .05 : this.time < e.chillUntil ? .64 : 1;
    factor *= this.time < e.boostUntil ? 1.22 : e.packBoost;
    const chaseScale=player.chaseScale??1;
    const pace = Math.min(6.175, e.speed * factor)*chaseScale;
    // Native MaxAcceleration is (520 + 240*gait)*1.30 cm/s² at the default chase setting.
    const speed = Math.min(pace, previousSpeed + (5.20 + 2.40 * e.gait) * 1.30 * chaseScale * dt);
    const contactGap = !lure && distanceSq < (standoff+.82) ** 2 && Math.abs(e.position.y - player.position.y) < .8 ? Math.max(0, Math.sqrt(distanceSq) - standoff) : Infinity;
    const step = Math.min(distance, speed * dt, contactGap);
    // Stable separation prevents bodies occupying one point, without increasing pursuit speed.
    const separation = new THREE.Vector3();
    for (const other of this.enemies) {
      if (other === e || !other.alive || Math.abs(other.position.y - e.position.y) > .8) continue;
      const d2 = dist2(e.position, other.position);
      if (d2 > .68 ** 2 || d2 < .00001) continue;
      const d = Math.sqrt(d2), force = (.68 - d) / .68;
      separation.x += (e.position.x - other.position.x) / d * force;
      separation.z += (e.position.z - other.position.z) / d * force;
    }
    direction.addScaledVector(separation, .7).normalize();
    const before = e.position.clone();
    this._move(e, direction.x * step, direction.z * step, dt);
    e.velocity.copy(e.position).sub(before).divideScalar(Math.max(dt, .001));
    const moving = e.velocity.length();
    if (moving > .05) e.group.rotation.y = angleLerp(e.group.rotation.y, Math.atan2(e.velocity.x, e.velocity.z), dt * 9);
    e.walked += moving * dt;
    if (dist2(e.position, e.progressPoint) > .45 ** 2) { e.lastProgress = this.time; e.progressPoint.copy(e.position); }
    else if (this.time - e.lastProgress > 2.5) { e.nextPlan = this.time + .06; e.path = []; e.lastProgress = this.time; }
  }

  _move(e, dx, dz, dt) {
    const oldY = e.position.y;
    const attempt = (x, z) => {
      if(!this._insidePatrol(e,x,z))return false;
      const y = this.world.groundY?.(x, z, oldY) ?? oldY;
      if (!Number.isFinite(y) || Math.abs(y - oldY) > Math.max(.6, Math.hypot(dx, dz) * 1.7)) return false;
      if (!(this.world.canMove?.(x, z, y, e.radius) ?? true)) return false;
      e.position.set(x, y, z); return true;
    };
    if (attempt(e.position.x + dx, e.position.z + dz)) return;
    if (Math.abs(dx) > 1e-6 && attempt(e.position.x + dx, e.position.z)) return;
    if (Math.abs(dz) > 1e-6 && attempt(e.position.x, e.position.z + dz)) return;
    // Slide around a local obstacle; never bypass collision or jump to a player.
    const sign = e.id % 2 ? 1 : -1;
    if (!attempt(e.position.x - dz * sign, e.position.z + dx * sign)) attempt(e.position.x + dz * sign, e.position.z - dx * sign);
  }

  _insidePatrol(e,x,z){
    const b=e.patrolBounds,r=e.radius;
    return !b||(x-r>=b.min.x&&x+r<=b.max.x&&z-r>=b.min.z&&z+r<=b.max.z);
  }

  _tickPatrol(e,dt,previousSpeed,chaseScale){
    e.attackAge=-1;e.path=[];e.nextPlan=0;
    if(this.time<e.frozenUntil)return;
    const b=e.patrolBounds;
    if(this.time>=e.nextPatrol||dist2(e.position,e.patrolGoal)<.75**2){
      const marginX=Math.min(1.25,(b.max.x-b.min.x)/2),marginZ=Math.min(1.25,(b.max.z-b.min.z)/2);
      e.patrolGoal.set(THREE.MathUtils.lerp(b.min.x+marginX,b.max.x-marginX,this.random()),e.position.y,
        THREE.MathUtils.lerp(b.min.z+marginZ,b.max.z-marginZ,this.random()));
      e.nextPatrol=this.time+4+3*this.random();
    }
    const direction=e.patrolGoal.clone().sub(e.position).setY(0),distance=direction.length();
    if(distance<.01)return;
    direction.divideScalar(distance);
    const factor=(this.time<e.chillUntil?.64:1)*(this.time<e.boostUntil?1.22:e.packBoost);
    const speed=Math.min(Math.min(6.175,e.speed*factor)*.72*chaseScale,previousSpeed+(5.2+2.4*e.gait)*1.3*chaseScale*dt);
    const step=Math.min(distance,speed*dt),before=e.position.clone();
    this._move(e,direction.x*step,direction.z*step,dt);
    e.velocity.copy(e.position).sub(before).divideScalar(Math.max(.001,dt));e.walked+=e.velocity.length()*dt;
    const target=Math.atan2(direction.x,direction.z),delta=Math.atan2(Math.sin(target-e.group.rotation.y),Math.cos(target-e.group.rotation.y));
    e.group.rotation.y+=THREE.MathUtils.clamp(delta,-210*Math.PI/180*dt,210*Math.PI/180*dt);
  }

  _ziplineGoal(e, goal) {
    const lines = this.world.nativeData?.ziplines;
    if (e.practice || !lines?.length) return null;
    const travelDistance = (a, b) => this.world.pursuitDistance?.(a, b) ?? this.world.physics?.pursuitDistance(a, b) ?? a.distanceTo(b);
    if (!(this.time < e.nextCableDecision)) {
      let best = travelDistance(e.position, goal) * .85, choice = -1;
      for (let socket = 0; socket < lines.length * 2; socket++) {
        const item = { socket }; if (!ziplineConnected(this.world, item)) continue;
        const line = lines[Math.floor(socket / 2)], end = socket % 2, foot = nativePosition(line.feet[end]);
        const approach = travelDistance(e.position, foot); if (approach >= best) continue;
        const departure = travelDistance(nativePosition(line.feet[1 - end]), goal);
        const total = approach + line.length / 100 * (e.speed / 23.5) + departure + 1.3;
        if (total < best) { best = total; choice = socket; }
      }
      e.pursuitSocket = choice; e.nextCableDecision = this.time + .45;
    }
    if (!(e.pursuitSocket >= 0)) return null;
    const item = { socket: e.pursuitSocket }, line = lines[Math.floor(item.socket / 2)], foot = nativePosition(line.feet[item.socket % 2]);
    if (dist2(e.position, foot) < 1.25 ** 2 && canBoardZipline(this.world, item, e)) {
      e.zipRide = new NativeZiplineRide(this.scene, this.world, item, e, this.time);
      e.attackAge = -1; e.path = []; e.pursuitSocket = -1; e.nextCableDecision = 0;
      this.callbacks.onEvent({ type: 'enemy-zipline', enemy: e, position: e.position.clone() });
      return { riding: true };
    }
    return { goal: foot };
  }

  _followMirror(e, player) {
    const route = this.world.mirrorTransit;
    if (!route || e.type === 'boss' || this.time - route.usedAt > 8) return null;
    const source = route.source, destination = route.destination;
    if (!source || !destination || this.world.roomAt?.(e.position)?.id !== source.roomId || this.world.roomAt?.(player.position)?.id !== destination.roomId) return null;
    const goal = vec(source.pos);
    const distance = dist2(e.position, goal);
    if (distance > 8.2 ** 2) return null;
    if (distance > 1.17 ** 2 || this.time < route.nextFollowerAt) return { goal };
    const station = destination.stationPosition ? vec(destination.stationPosition) : destination.model?.getWorldPosition ? destination.model.getWorldPosition(new THREE.Vector3()) : vec(destination.pos);
    const forward = destination.forward ? vec(destination.forward) : destination.model?.getWorldDirection ? destination.model.getWorldDirection(new THREE.Vector3()) : new THREE.Vector3(0, 0, 1);
    forward.y = 0; forward.normalize();
    const side = new THREE.Vector3(forward.z, 0, -forward.x);
    for (const along of [1.42, 2.42, 3.32]) for (const lateral of [-1.5, 1.5, 0]) {
      const landing = station.clone().addScaledVector(forward, along).addScaledVector(side, lateral);
      const floor = this.world.groundY?.(landing.x, landing.z, destination.pos.y);
      if (Number.isFinite(floor)) landing.y = floor;
      if (this.world.roomAt?.(landing)?.id !== destination.roomId || landing.distanceTo(player.position) < 3.3 || !this._valid(landing, e.radius)) continue;
      if (this.enemies.some(other => other !== e && other.alive && other.position.distanceTo(landing) < e.radius + other.radius)) continue;
      e.position.copy(landing); e.group.position.copy(landing); e.group.rotation.y = Math.atan2(forward.x, forward.z); e.velocity.set(0, 0, 0);
      e.path = []; e.nextPlan = 0; this.stun(e, .48); route.nextFollowerAt = this.time + .65;
      this.callbacks.onEvent({ type: 'enemy-transit', enemy: e, position: landing.clone() });
      return { goal: landing, delivered: true };
    }
    return { goal };
  }

  _intercept(e, player) {
    const target = vec(player.position), velocity = vec(player.velocity).setY(0);
    if (velocity.lengthSq() < .25 || dist2(e.position, target) < 3.5 ** 2) return target;
    const heading = velocity.clone().normalize();
    const playerRoom = this.world.roomAt?.(target), enemyRoom = this.world.roomAt?.(e.position);
    if (playerRoom && enemyRoom && playerRoom.id !== enemyRoom.id) {
      let best = .35, intercept = null;
      for (const door of this.world.doors || []) {
        if (!door.opened || (door.a !== playerRoom.id && door.b !== playerRoom.id)) continue;
        const mouth = vec(door.pos), delta = mouth.clone().sub(target).setY(0);
        if (delta.length() < 2.5 || delta.normalize().dot(heading) <= best) continue;
        const farId = door.a === playerRoom.id ? door.b : door.a;
        const far = this.world.rooms.find(r => r.id === farId);
        if (!far?.opened || e.position.distanceTo(far.center) > 35) continue;
        const route = this.world.path?.(e.position, far.center) || [];
        if (!route.length || route.some(p => this.world.roomAt?.(p)?.id === playerRoom.id)) continue;
        best = delta.dot(heading); intercept = vec(far.center);
      }
      if (intercept) return intercept;
    }
    const ahead = target.clone().addScaledVector(heading, Math.min(4.6, velocity.length() * .85));
    if (this._valid(ahead, e.radius) && this.world.roomAt?.(ahead)?.id === playerRoom?.id && dist2(e.position, ahead) < dist2(e.position, target) * 1.18) return ahead;
    return target;
  }

  _tickStatus(e) {
    if (this.time < e.nextStatus) return;
    e.nextStatus = this.time + .35;
    if (e.traits.has('Regenerative') && this.time - e.lastDamage > 4) e.health = Math.min(e.maxHealth, e.health + e.maxHealth * .009);
    if (e.traits.has('Pack hunter')) e.packBoost = this._neighbors(e, 2.15, 2).length >= 2 ? 1.12 : 1;
    if (this.time < e.burnUntil && this.time >= e.nextBurn) {
      e.nextBurn = this.time + .65;
      this.damage(e, e.burnDamage * (e.traits.has('Resilient') ? .78 : 1), { ...e.burnContext, element: 'Stock', chainDepth: 1, headshot: false, kind: 'burn' });
    }
    if (this.time >= e.burnUntil) e.burnDamage = 0;
    this.paintStatus(e);
  }

  // Guests can paint a replicated effect without ticking burns or healing.
  paintStatus(e) {
    const status = this.time < e.convertedUntil ? 'ally' : this.time < e.frozenUntil ? 'ice' : this.time < e.burnUntil ? 'fire' : this.time < e.chillUntil ? 'chill' : this.time < e.boostUntil ? 'rage' : '';
    if (status !== e.statusArt) {
      e.statusArt = status;
      const colors = { ally: 0x178b8e, ice: 0x388b9c, fire: 0x87320b, chill: 0x164c56, rage: 0x5b130a };
      for (const m of e.rig.mesh.material) {
        m.userData.baseEmissive ??= m.emissive.getHex();
        m.userData.baseEmissiveIntensity ??= m.emissiveIntensity;
        m.emissive.setHex(colors[status] ?? m.userData.baseEmissive);
        m.emissiveIntensity = status ? .65 : m.userData.baseEmissiveIntensity;
      }
    }
  }

  _applyElement(e, amount, ctx) {
    const now = this.time, tier = THREE.MathUtils.clamp(ctx.tier, 1, 3), element = ctx.element;
    const stamp = ctx.shotId !== undefined ? `${ctx.attacker||''}/${ctx.weaponId}:${ctx.shotId}:${element}` : '';
    const origin = ctx.attacker ? {weaponId:ctx.weaponId,attacker:ctx.attacker,shotId:ctx.shotId} : {weaponId:ctx.weaponId};
    if (stamp && e.lastProc === stamp) return;
    e.lastProc = stamp;
    if (e.traits.has('Adaptive') && e.adaptedElement === element && now < e.adaptUntil) amount *= .74;
    e.adaptedElement = element;
    e.adaptUntil = now + 2;
    const strength = THREE.MathUtils.clamp(amount * (ctx.pellets > 1 ? .65 : 1), 10, 155);
    const precision = ctx.weaponId === 'Marksman' || ctx.weaponId === 'Magnum';
    const cadence = ctx.automatic ? (ctx.weaponId === 'Drum' ? 7 : 5) : ctx.pellets > 1 ? 2 : 3;
    const shot = ctx.procShot ?? ctx.shotId ?? 0;
    const pulse = ctx.pulse ?? (precision || shot % cadence === 0);
    if (element === 'Incendiary') {
      e.burnUntil = now + 2 + .4 * tier; e.burnTier = tier; e.burnDamage = Math.max(e.burnDamage, strength * .27 + tier * 3); e.burnContext = origin;
      if (tier >= 2 && pulse) for (const n of this._neighbors(e, 2.1, 2)) { n.burnUntil = now + 1.6; n.burnDamage = e.burnDamage * .6; n.burnTier = 1; n.burnContext = e.burnContext; }
    } else if (element === 'Cryogenic') {
      e.chillStacks = now < e.chillUntil ? e.chillStacks + 1 : 1; e.chillUntil = now + 2.4; e.freezeTier = tier;
      if (tier >= 2 && e.chillStacks >= (precision ? 1 : 3)) { e.frozenUntil = now + .95; e.chillStacks = 0; this.stun(e, .85); }
      if (pulse) this._burst(e.position.clone().add(new THREE.Vector3(0, 1, 0)), 0x8be8df, .5);
    } else if (pulse && (element !== 'Kinetic' || tier === 3)) {
      const spark = element === 'Electrical', blast = element === 'Explosive';
      const nearby = this._neighbors(e, blast ? 1.25 + .45 * tier : 2.3 + .35 * tier, spark ? tier + 1 : blast ? 5 : 1);
      if (spark) this.stun(e, .32 + .11 * tier);
      for (const n of nearby) {
        if (spark) { this.stun(n, .36 + .1 * tier); this._arc(e, n); }
        this.damage(n, strength * (blast ? .68 : .54) + 5 * tier, { ...origin, chainDepth: 1, headshot: false, kind: 'element' });
      }
      if (blast) {
        if (tier === 3) e.blastUntil = now + .4;
        this._burst(e.position.clone().add(new THREE.Vector3(0, .8, 0)), 0xff9446, .8 + .3 * tier);
        this.damage(e, strength * .36, { ...origin, chainDepth: 1, kind: 'element' });
      }
      if (spark && tier === 3 && shot % (cadence * 2) === 0) this.addField('discharge', e.position, { context:origin });
    }
  }

  _neighbors(e, range, limit) {
    return this.enemies.filter(n => n !== e && n.alive && Math.abs(n.position.y - e.position.y) < 1.2 && dist2(n.position, e.position) < range ** 2 && this._lineClear(e.position, n.position, .04)).sort((a, b) => dist2(a.position, e.position) - dist2(b.position, e.position)).slice(0, limit);
  }

  _kill(e, ctx) {
    if (!e.alive) return;
    e.alive = false; e.health = 0; e.died = this.time; e.attackAge = -1;
    e.velocity.set(0, 0, 0);
    e.zipRide?.dispose(); e.zipRide = null;
    if (e.bossAction?.marker) this._destroyMarker(e.bossAction.marker);
    e.bossAction = null;
    if (ctx.credited !== false) this.kills++;
    if (e.type === 'carrier') this.addField('infection', e.position);
    if (e.traits.has('Volatile')) this.addField('volatile', e.position);
    if (ctx.credited !== false && !(ctx.chainDepth > 0) && ((e.burnTier >= 3 && this.time < e.burnUntil) || (e.freezeTier === 3 && this.time < e.frozenUntil) || this.time < e.blastUntil)) {
      const color = this.time < e.frozenUntil ? 0x9aeadd : 0xfba366;
      this._burst(e.position.clone().add(new THREE.Vector3(0, .9, 0)), color, 1.5);
      for (const n of this._neighbors(e, 1.95, 4)) this.damage(n, 46, { weaponId: ctx.weaponId, chainDepth: 1, kind: 'death-splash' });
    }
    if (ctx.headshot && e.type !== 'boss' && e.rig.head) {
      // The skull and eyes are drawn in the same skinned mesh as the body.
      e.rig.head.visible = false;
      e.rig.head.scale.setScalar(0);
    }
    this.callbacks.onKill(e, { ...ctx, boss: e.type === 'boss', bossReward: !e.practice && (e.species === 3 || e.species === 7) ? 'Harvester' : null, bossPoints: e.type === 'boss' ? 650 : 0, mutations: [...e.traits], position: e.position.clone(), practice: e.practice });
    if (!e.practice && ctx.credited !== false) {
      if (e.type === 'boss') {
        this.callbacks.onEvent({ type: 'boss-defeated', text: `${e.name.toUpperCase()} DEFEATED`, enemy: e });
      }
      this._tryDrop(e);
    }
  }

  _tryDrop(enemy) {
    // MotelPowerup.cpp uses a kill countdown and draws without replacement.
    if (this.killsUntilDrop <= 0) this.killsUntilDrop = 9 + Math.floor(this.random() * 9);
    if (--this.killsUntilDrop > 0) return;
    const index = Math.floor(this.random() * this.remainingDropTypes.length);
    const type = this.remainingDropTypes[index];
    if (this.callbacks.onDrop({ type, position: enemy.position.clone(), enemy }) === false) { this.killsUntilDrop = 1; return; }
    this.remainingDropTypes.splice(index, 1);
    if (!this.remainingDropTypes.length) this.remainingDropTypes = ['MaxAmmo', 'InfiniteAmmo', 'Nuke', 'InstaKill', 'DoublePoints'];
    this.killsUntilDrop = 15 + Math.floor(this.random() * 13);
  }

  _allyTarget(e) {
    // Do not retarget in the middle of a planted swing. Outside the swing,
    // prefer a resident on this floor and avoid the last unreachable goal.
    const now=this.time;
    let best=null, score=Infinity;
    for(const n of this.enemies){
      if(n===e||!n.alive||n.convertedUntil>now||n.wakeUntil>now||n.entering||n.zipRide)continue;
      if(e.attackAge>=0&&e.allyTargetId!==n.id)continue;
      const d=n.position.distanceToSquared(e.position);
      if(d>100)continue;
      const delta=Math.abs(n.position.y-e.position.y);
      const cost=d+(delta>1.25?100:0)+(n.id===e.unreachable&&now<e.retryAt?220:0)-(n.id===e.allyTargetId?.72:0);
      if(cost<score){best=n;score=cost;}
    }
    return best;
  }

  _tickAlly(e, dt) {
    const target=this._allyTarget(e);
    if(!target){e.attackAge=-1;e.allyTargetId=null;return;}
    if(e.allyTargetId!==target.id){e.allyTargetId=target.id;e.nextPlan=0;}
    const a=e.position,b=target.position;
    const near=Math.abs(a.y-b.y)<.8;
    const d=dist2(a,b);
    if(e.attackAge>=0){
      e.attackAge+=dt;
      if(!e.strikeDone&&e.attackAge>=CONTACT[e.attackPattern]){
        e.strikeDone=true;
        const forward=(b.x-a.x)*Math.sin(e.strikeYaw)+(b.z-a.z)*Math.cos(e.strikeYaw);
        if(near&&d<1.56**2&&forward>=Math.sqrt(d)*.3&&this._lineClear(a,b,.05)){
          this.damage(target,55+e.wave*2,{...e.allyContext,chainDepth:1});
          this._arc(e,target);
          this.callbacks.onEvent({type:'ally-hit',enemy:e,target,position:a.clone(),sound:'slap',volume:.43,pitch:.87});
        }
      }
      if(e.attackAge>=ATTACK_LENGTH[e.attackPattern]){e.attackAge=-1;e.nextPlan=0;}
      return;
    }
    if(near&&d<1.31**2&&this._lineClear(a,b,.05)){
      if(this.time<e.allyNextAttack)return;
      e.attackPattern=0;e.attackCount++;
      if(e.injury)this.limbs?.attack(e);
      e.attackAge=0;e.strikeDone=false;e.allyNextAttack=this.time+.91;
      e.group.rotation.y=e.strikeYaw=Math.atan2(b.x-a.x,b.z-a.z);
      return;
    }
    if(this.time>=e.nextPlan){
      e.path=this._lineClear(a,b,e.radius)?[b.clone()]:this.world.path?.(a,b)||[];
      e.pathIndex=0;e.nextPlan=this.time+.47;
      if(!e.path.length){e.unreachable=target.id;e.retryAt=this.time+1.47;return;}
    }
    let goal=e.path[e.pathIndex];
    while(goal&&a.distanceTo(goal)<(e.path===e.localDetour?.14:.4)&&e.pathIndex<e.path.length-1)goal=e.path[++e.pathIndex];
    if(!goal)return;
    const before=a.clone(),move=vec(goal).sub(a).setY(0).normalize();
    const step=e.speed*(this.player?.chaseScale??1)*dt;
    this._move(e,move.x*step,move.z*step,dt);
    e.velocity.copy(e.position).sub(before).divideScalar(Math.max(dt,.001));
    e.group.rotation.y=angleLerp(e.group.rotation.y,Math.atan2(move.x,move.z),dt*8);
    e.walked+=e.velocity.length()*dt;
  }

  _bossSpecies(species) {
    const venue = this.world.venue ?? this.world.options?.venue;
    return venue === 'Inbetween' ? 6 : venue === 'Vertigo' ? 7 : venue === 'TerminalZero' ? 8 : THREE.MathUtils.clamp(Math.floor(species || 1), 1, 5);
  }

  _tickBoss(e, dt, player) { return tickDuel(this, e, dt, player); }

  _interruptBoss(e) {
    this.callbacks.onEvent({ type: 'boss-interrupted', text: 'WEAK POINT EXPOSED', enemy: e });
    this._finishBoss(e, true);
  }

  _finishBoss(e, interrupted = false) {
    const cast = e.bossAction, missed = !cast?.hits.size;
    if (cast?.kind === 5 || cast?.kind === 7) {
      const floor = this.world.groundY?.(e.position.x, e.position.z, e.position.y);
      e.position.y = Number.isFinite(floor) ? floor : cast.from.y;
    }
    if (e.bossAction?.marker) this._destroyMarker(e.bossAction.marker);
    e.bossAction = null;
    e.nextBossAction = this.time + (interrupted ? 3.25 : cast?.fierce ? 1.65 : 2.85);
    if (interrupted || missed) { e.exposedUntil = this.time + 2.5; this.stun(e, interrupted ? .85 : .54); }
    if (this.crewDuel && e.nextBossAction < e.exposedUntil) e.nextBossAction=e.exposedUntil;
  }

  _updateFields(dt, player) {
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const f = this.fields[i], age = this.time - f.born;
      if (age >= f.duration) { this._removeField(i); continue; }
      const grow = (.5 + .5 * smooth(0, .65, age)) * f.radius;
      f.group.scale.set(grow, 1, grow);
      const fade = Math.min(1, f.duration - age);
      f.group.children[0].material.opacity = .24 * fade;
      f.group.children[1].material.opacity = (.55 + .25 * Math.sin(this.time * 7)) * fade;
      for (let k = 2; k < f.group.children.length; k++) f.group.children[k].position.y = .025 + Math.max(0, Math.sin(age * 3 + k * 2.4)) * .08;
      if (age < .77 || age > f.duration - .25 || this.time < f.nextDamage) continue;
      f.nextDamage = this.time + (f.kind === 'volatile' ? 2 : .7);
      if (f.kind === 'discharge') this.damageRadius(f.position, f.radius, 32, { ...f.context, chainDepth: 1, kind: 'field' });
      else if (f.kind === 'cryo') {
        for (const e of this.enemies) if (e.alive && dist2(e.position, f.position) < f.radius ** 2 && Math.abs(e.position.y - f.position.y) < 1.2 && this._lineClear(f.position, e.position, .04)) { e.chillUntil = this.time + 1; this.stun(e, .3); }
      } else {
        if (f.kind === 'volatile' && !f.activated) { f.activated = true; this._burst(f.position.clone().add(new THREE.Vector3(0, .3, 0)), 0xfba561, f.radius); }
        for (const member of this.crewDuel?.targets() || [player]) {
          const timer=this.crewDuel?member:this;
          if (member.health > 0 && this.time >= (timer.nextPoolHurt||0) && dist2(member.position, f.position) < f.radius ** 2 && Math.abs(member.position.y - f.position.y) < 1.24 && this._lineClear(f.position, member.position, .02)) {
            timer.nextPoolHurt = this.time + .65;
            this.callbacks.onPlayerHit(f.kind === 'volatile' ? 22 : 8, { type: f.kind === 'volatile' ? 'Volatile' : 'Carrier pool', position: f.position.clone(), member:this.crewDuel?member:undefined });
          }
        }
      }
    }
  }

  _animate(e, dt) {
    const limbs = e.rig.limbs || {}, now = this.time;
    restoreDuelPose(e);
    e.rig.resetPose?.();
    if(e.type==='boss' && e.hitFit){
      const maximum=BOSS_ATTACKS[e.species].scale;
      if(now>=e.nextRoofCheck){
        const cast=e.bossAction;
        const feet=cast&&(cast.kind===5||cast.kind===7)?cast.from:e.position;
        const origin=feet.clone();origin.y+=.05;
        const height=this.world.raycastDistance?.(origin,new THREE.Vector3(0,1,0),e.hitFit.crown*maximum+.2)??Infinity;
        e.roofLimit=THREE.MathUtils.clamp((height+.02)/e.hitFit.crown,.78,maximum);
        e.nextRoofCheck=now+.12;
      }
      e.scale=THREE.MathUtils.damp(e.scale,e.roofLimit,8,dt);
      e.group.scale.copy(e.nativeScale).multiplyScalar(e.scale);
    }
    const speed = Math.hypot(e.velocity.x,e.velocity.z);
    const moving = Math.min(1, speed / 1.16);
    const drive = THREE.MathUtils.clamp((speed - 1.45) / 3, 0, 1);
    e.stridePhase += dt * speed * (2 * Math.PI / (1.08 + .96 * drive));
    const stride = e.stridePhase;
    const swing = Math.sin(stride) * (.48 + .37 * drive) * moving;
    const flinch = Math.max(0, 1 - (now - e.hitAt) / .32);
    const breath = Math.sin(now * 2 + e.phase) * .02;
    let leftArm = -.2 - swing * (.6 + .4*drive), rightArm = -.2 + swing * (.6 + .4*drive);
    let windup=0, slash=0;
    if (e.attackAge >= 0) {
      const contact = CONTACT[e.attackPattern], a = e.attackAge;
      windup = smooth(0, contact * .75, a) * (1 - smooth(contact * .75, contact, a));
      slash = smooth(contact * .55, contact, a) * (1 - smooth(contact + .08, ATTACK_LENGTH[e.attackPattern], a));
      if (e.attackCount % 2) rightArm = .65 * windup - 1.75 * slash;
      else leftArm = .65 * windup - 1.75 * slash;
    }
    const creatureFrame={time:now+e.phase,motion:moving,step:stride,breath:breath*50,swing:slash,casting:!!e.bossAction};
    e.rig.animateAppendages?.(creatureFrame.time,creatureFrame);
    if (e.crawl) {
      e.crawl.pose(e,dt,this.world,breath*50,slash,windup,flinch);
      return;
    }
    if (limbs.leftArm) limbs.leftArm.rotation.x = leftArm + flinch * .5;
    if (limbs.rightArm) limbs.rightArm.rotation.x = rightArm - flinch * .35;
    if (limbs.leftLeg) limbs.leftLeg.rotation.x = swing;
    if (limbs.rightLeg) limbs.rightLeg.rotation.x = -swing;
    if (e.rig.knees?.left) e.rig.knees.left.rotation.x = Math.max(0, -Math.sin(stride)) * (.5 + .6*drive) * moving;
    if (e.rig.knees?.right) e.rig.knees.right.rotation.x = Math.max(0, Math.sin(stride)) * (.5 + .6*drive) * moving;
    if (e.rig.elbows?.left) e.rig.elbows.left.rotation.x = -.15 - drive*.55 - Math.max(0, -leftArm) * .3;
    if (e.rig.elbows?.right) e.rig.elbows.right.rotation.x = -.15 - drive*.55 - Math.max(0, -rightArm) * .3;
    if (e.rig.torso) { e.rig.torso.rotation.x = (e.type === 'carrier' ? .35 : .24) + .19*drive + breath + flinch * -.2; e.rig.torso.rotation.z = moving * Math.sin(stride) * .03 + flinch * e.hitSide * .08; }
    if (e.rig.head) { e.rig.head.rotation.x = breath * -1.5 - flinch * .25; e.rig.head.rotation.z = .025 * Math.sin(now * 1.4 + e.phase) + flinch * e.hitSide * .14; }
    e.group.rotation.z = moving * Math.sin(stride) * .012;
    if (this.time < e.frozenUntil) { if (limbs.leftArm) limbs.leftArm.rotation.x = -.7; if (limbs.rightArm) limbs.rightArm.rotation.x = -.5; }
    e.rig.animateCreature?.(creatureFrame);
    if(e.launchVelocity||e.airPose||Number.isFinite(e.remoteRise))flightPose(e,dt);
    if (e.injury) this.limbs?.pose(e, moving, stride, slash);
    if(e.bossAction){
      const elapsed=castTime(e.bossAction,now);
      poseDuel(e,elapsed);
      if(e.bossAction.widow&&elapsed<4.1)orientWidow(e,elapsed);
    }
  }

  _animateCorpse(e) {
    restoreDuelPose(e);
    const age = this.time - e.died, fall = smooth(0, .65, age);
    if (e.crawl) {
      e.group.position.y = e.position.y - Math.max(0,age-4.5)*.38;
      if (!e.settled) {
        e.crawl.pose(e,0,this.world,0,0,0,0,fall);
        e.settled = fall === 1;
      }
      return;
    }
    e.group.rotation.x = -1.48 * fall;
    e.group.rotation.z = e.hitSide * .23 * fall;
    e.group.position.y = e.position.y + .12 * fall - Math.max(0, age - 4.5) * .38;
    const limbs = e.rig.limbs || {};
    if (limbs.leftArm) limbs.leftArm.rotation.x = -.7 * fall;
    if (limbs.rightArm) limbs.rightArm.rotation.x = -.8 * fall;
    if (limbs.leftLeg) limbs.leftLeg.rotation.x = .22 * fall;
    if (limbs.rightLeg) limbs.rightLeg.rotation.x = -.15 * fall;
  }

  _decorateTraits(e) {
    if (!e.traits.size) return;
    const geometry = new THREE.IcosahedronGeometry(.055, 0);
    e.ownedGeometry = geometry;
    let n = 0;
    for (const trait of e.traits) {
      const idx = MUTATIONS.indexOf(trait), color = MUTATION_COLORS[idx];
      const material = new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.45,roughness:.65});
      const pair = new THREE.InstancedMesh(geometry,material,2);
      pair.userData.trait = true;
      for (let i=0;i<2;i++) {
        const placement = new THREE.Matrix4().makeScale(trait==='Armored'?3:1,1.8,1);
        placement.setPosition(i ? .14 : -.14,.30+n*.09,.065);
        pair.setMatrixAt(i,placement);
      }
      e.rig.torso.add(pair);
      n++;
    }
  }

  _valid(p, radius = .25) {
    const room = this.world.roomAt?.(p);
    return (!room || room.opened) && (this.world.canMove?.(p.x, p.z, p.y, radius) ?? true);
  }
  _lineClear(a, b, radius = .05) {
    const distance = a.distanceTo(b);
    if (distance < .05) return true;
    if (this.world.raycastDistance) {
      const origin = a.clone().add(new THREE.Vector3(0, 1, 0)), direction = b.clone().sub(a).normalize();
      if (this.world.raycastDistance(origin, direction, distance) < distance - .04) return false;
    }
    const steps = Math.min(150, Math.ceil(distance / .32));
    for (let i = 1; i < steps; i++) {
      const t = i / steps, x = THREE.MathUtils.lerp(a.x, b.x, t), z = THREE.MathUtils.lerp(a.z, b.z, t), y = THREE.MathUtils.lerp(a.y, b.y, t);
      if (!(this.world.canMove?.(x, z, y, radius) ?? true)) return false;
    }
    return true;
  }

  _groundMarker(position, radius, color) {
    const m = new THREE.Mesh(new THREE.RingGeometry(radius * .91, radius, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.copy(position); m.position.y += .06;
    this.scene.add(m); return m;
  }
  _destroyMarker(m) {
    this.scene.remove(m);
    const materials = new Set();
    m.traverse(object => { object.geometry?.dispose(); if (object.material) materials.add(object.material); });
    for (const material of materials) material.dispose();
  }
  _impact(e, point, headshot) {
    if (this.effects.length > 90) return;
    const count = headshot ? 6 : 3;
    const points = new Float32Array(count * 3), velocities = [];
    for (let i = 0; i < count; i++) { points.set([point.x, point.y, point.z], i * 3); velocities.push(new THREE.Vector3((this.visualRandom() - .5) * 2, .5 + this.visualRandom(), (this.visualRandom() - .5) * 2)); }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
    const object = new THREE.Points(geometry, new THREE.PointsMaterial({ color: e.type === 'carrier' ? 0xb5bb56 : 0x7b2d25, size: .055, transparent: true, opacity: .9, depthWrite: false }));
    this.scene.add(object); this.effects.push({ object, born: this.time, life: .45, velocities });
  }
  _burst(position, color, radius) {
    if (this.effects.length > 90) return;
    const object = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .24, wireframe: true, depthWrite: false }));
    object.position.copy(position); object.scale.setScalar(.15);
    this.scene.add(object); this.effects.push({ object, born: this.time, life: .45, radius });
  }
  _arc(a, b) {
    if (this.effects.length > 90) return;
    const start = a.position.clone().add(new THREE.Vector3(0, 1.15, 0)), end = b.position.clone().add(new THREE.Vector3(0, 1.15, 0));
    const points = [];
    for (let i = 0; i <= 5; i++) { const p = start.clone().lerp(end, i / 5); if (i && i < 5) p.add(new THREE.Vector3((this.visualRandom() - .5) * .22, (this.visualRandom() - .5) * .24, (this.visualRandom() - .5) * .22)); points.push(p); }
    const object = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0x8ce9ff, transparent: true, opacity: .95 }));
    this.scene.add(object); this.effects.push({ object, born: this.time, life: .2 });
  }
  _updateEffects(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const f = this.effects[i], age = this.time - f.born;
      if (age >= f.life) { this._disposeEffect(f); this.effects.splice(i, 1); continue; }
      f.object.material.opacity = (1 - age / f.life) * (f.radius ? .25 : .9);
      if (f.radius) f.object.scale.setScalar(.1 + age / f.life * f.radius);
      if (f.velocities) {
        const positions = f.object.geometry.attributes.position;
        for (let k = 0; k < f.velocities.length; k++) { const v = f.velocities[k]; v.y -= 4 * dt; positions.setXYZ(k, positions.getX(k) + v.x * dt, positions.getY(k) + v.y * dt, positions.getZ(k) + v.z * dt); }
        positions.needsUpdate = true;
      }
    }
  }
  _disposeEffect(f) { this.scene.remove(f.object); f.object.geometry.dispose(); f.object.material.dispose(); }
  remove(enemy){const index=this.enemies.indexOf(enemy);if(index>=0)this._removeEnemy(index);}
  _removeEnemy(index) {
    const e = this.enemies[index];
    if (!e) return;
    e.zipRide?.dispose();
    if (e.bossAction?.marker) this._destroyMarker(e.bossAction.marker);
    this.scene.remove(e.group);
    e.group.userData.dispose?.();
    e.group.traverse(o => { if (o.userData?.trait) { o.dispose(); o.material.dispose(); } });
    e.ownedGeometry?.dispose();
    this.enemies.splice(index, 1);
  }
  _removeField(index) {
    const f = this.fields[index]; if (!f) return;
    this.scene.remove(f.group);
    f.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    this.fields.splice(index, 1);
  }
}
