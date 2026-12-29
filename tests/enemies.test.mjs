import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EnemyDirector, waveHealth, waveCount, waveCap, waveInterval, gaitFor, paceFor, mutationStages, mutationPool, bossDue, scheduledBoss, BOSS_ATTACKS } from '../src/enemies.js';
import { World } from '../src/world.js';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function fixture(overrides = {}, callbacks = {}) {
  const room = { id: 0, name: 'Test room', center: v(), w: 30, d: 30, level: 0, opened: true };
  const world = { seed: 1327, venue: 'TerminalZero', rooms: [room], doors: [],
    roomAt: () => room,
    canMove: (x, z, y, radius = .25) => Math.abs(x) + radius < 15 && Math.abs(z) + radius < 15 && Math.abs(y) < .5,
    groundY: () => 0,
    path: (a, b) => [b.clone()],
    raycastDistance: (o, d, max) => max,
    ...overrides };
  const scene = new THREE.Scene(), director = new EnemyDirector(scene, world, callbacks);
  const player = { position: v(), velocity: v(), forward: v(0, 0, 1), health: 100, maxHealth: 100 };
  return { world, scene, director, player };
}
function steps(d, p, from, to, dt = .02) {
  for (let t = from + dt; t <= to + 1e-8; t += dt) d.update(dt, t, p);
}

test('solo wave counts, health, active caps and gaits retain the native rules', () => {
  assert.deepEqual([1, 3, 5, 10, 20].map(waveCount), [5, 11, 20, 38, 74]);
  assert.equal(waveHealth(1), 100);
  assert.equal(waveHealth(5), 195.2);
  assert.ok(Math.abs(waveHealth(20) - 1036.7) < 1e-9);
  assert.equal(waveHealth(100), 1200);
  assert.deepEqual([1, 5, 20, 50].map(waveCap), [4, 8, 23, 26]);
  assert.equal(waveInterval(1), 1.94);
  assert.ok(waveInterval(30) > .38 && waveInterval(30) < .42);
  const mix = wave => [0, 1, 2, 3].map(g => Array.from({ length: 20 }, (_, n) => gaitFor(wave, n)).filter(x => x === g).length);
  assert.deepEqual(mix(1), [20, 0, 0, 0]);
  assert.deepEqual(mix(3), [14, 6, 0, 0]);
  assert.deepEqual(mix(6), [2, 14, 4, 0]);
  assert.deepEqual(mix(10), [0, 1, 16, 3]);
  assert.equal(paceFor(0, 0, 0), 1.365);
  assert.equal(paceFor(3, 8, 0), 6.175);
  assert.deepEqual([9, 10, 20, 30, 50].map(mutationStages), [0, 1, 2, 3, 4]);
  assert.equal(new Set(mutationPool(7)).size, 8);
  assert.deepEqual(mutationPool(7), mutationPool(7));
  assert.equal([11, 12, 13].filter(n => bossDue(n, 7)).length, 1);
});

test('a wave consumes a fixed visible budget and completes exactly once', t => {
  let killed = 0, ended = 0, peak = 0;
  const { director: d, player: p } = fixture({}, { onKill: () => killed++, onWaveEnd: () => ended++ });
  t.after(() => d.dispose());
  d.startWave(1);
  assert.equal(d.remaining, 5);
  for (let at = .05; at < 18; at += .05) {
    d.update(.05, at, p);
    peak = Math.max(peak, d.activeCount);
    if (at > 10) for (const e of d.alive) d.damage(e, 5000, { weaponId: 'Test' });
    assert.equal(d.remaining + killed, 5);
  }
  assert.equal(killed, 5);
  assert.equal(ended, 1);
  assert.equal(d.remaining, 0);
  assert.ok(peak <= 4);
});

test('head, armor and death attribution are applied once', t => {
  const deaths = [];
  const { director: d } = fixture({}, { onKill: (e, ctx) => deaths.push({ e, ctx }) });
  t.after(() => d.dispose());
  const armored = d.spawn('normal', v(0, 0, 5), { mutations: ['Armored'] });
  assert.equal(d.damage(armored, 20, { weaponId: 'Pistol' }).damage, 13);
  const a = d.damage(armored, 30, { weaponId: 'Pistol', headshot: true });
  assert.equal(a.damage, 55.5);
  assert.equal(a.killed, false);
  assert.equal(d.damage(armored, 14, { weaponId: 'Pistol', headshot: true }).killed, true);
  assert.equal(d.damage(armored, 999, { weaponId: 'Pistol' }).hit, false);
  assert.equal(deaths.length, 1);
  assert.equal(deaths[0].ctx.weaponId, 'Pistol');
  assert.equal(deaths[0].ctx.headshot, true);
  assert.deepEqual(deaths[0].ctx.mutations, ['Armored']);
  assert.equal(armored.rig.head.visible, false);
});

test('facing a room from the back wall cannot stall the round; visible spawns announce their emergence', t => {
  const warnings = [];
  const { director: d, player: p } = fixture({}, { onEvent: event => { if (event.type === 'spawn-warning') warnings.push({ at: d.time, event }); } });
  t.after(() => d.dispose());
  p.position.set(-14, 0, 0); p.forward.set(1, 0, 0);
  d.startWave(1);
  steps(d, p, 0, 2);
  assert.equal(d.ordinal, 0);
  steps(d, p, 2, 7);
  assert.ok(warnings.length > 0);
  assert.ok(d.ordinal > 0);
  const e = d.enemies[0];
  assert.ok(e.born >= warnings[0].at + 1.25);
  assert.ok(e.wakeUntil - e.born >= 1.09);
  assert.ok(warnings[0].event.position.distanceTo(p.position) >= 4.8);
  assert.equal(d.remaining, 5);
});

test('element chains stop at neighbors and shotgun pellets cannot stack one cryo proc', t => {
  const { director: d, player: p } = fixture();
  t.after(() => d.dispose());
  const a = d.spawn('normal', v(0, 0, 5), { wave: 20, mutations: [], stationary: true });
  const b = d.spawn('normal', v(.7, 0, 5), { wave: 20, mutations: [], stationary: true });
  const c = d.spawn('normal', v(1.4, 0, 5), { wave: 20, mutations: [], stationary: true });
  const base = a.health;
  d.damage(a, 20, { element: 'Explosive', tier: 3, weaponId: 'Pistol', pulse: true, shotId: 1 });
  assert.ok(Math.abs(a.health - (base - 27.2)) < 1e-8);
  assert.ok(Math.abs(b.health - (base - 28.6)) < 1e-8);
  assert.ok(Math.abs(c.health - (base - 28.6)) < 1e-8);
  d.damage(b, 1, { element: 'Cryogenic', tier: 2, weaponId: 'Shotgun', shotId: 1, pellets: 8 });
  d.damage(b, 1, { element: 'Cryogenic', tier: 2, weaponId: 'Shotgun', shotId: 1, pellets: 8 });
  assert.equal(b.chillStacks, 1);
  d.damage(b, 1, { element: 'Cryogenic', tier: 2, weaponId: 'Shotgun', shotId: 2, pellets: 8 });
  d.damage(b, 1, { element: 'Cryogenic', tier: 2, weaponId: 'Shotgun', shotId: 3, pellets: 8 });
  assert.equal(b.frozenUntil, .95);
  d.update(.02, .1, p);
  assert.equal(b.statusArt, 'ice');
  d.update(.02, 3, p);
  assert.equal(b.statusArt, '');
});

test('overlapping pools warn before damage, share one damage timer and expire', t => {
  const hits = [];
  const { director: d, player: p } = fixture({}, { onPlayerHit: amount => hits.push(amount) });
  t.after(() => d.dispose());
  const a = d.addField('infection', v(-.45, 1.5, 0));
  const b = d.addField('infection', v(.45, 0, 0));
  assert.equal(a.position.y, 0);
  assert.ok(b);
  assert.equal(d.addField('infection', v(.5, 0, 0)), null);
  d.update(.02, .7, p);
  assert.equal(hits.length, 0);
  d.update(.02, .8, p);
  assert.deepEqual(hits, [8]);
  d.update(.02, 1.05, p);
  assert.deepEqual(hits, [8]);
  d.update(.02, 1.6, p);
  assert.deepEqual(hits, [8, 8]);
  d.update(.02, 9, p);
  assert.equal(d.fields.length, 0);
});

test('a converted resident fights enemies, then immediately resumes player pursuit when conversion expires', t => {
  let hits = 0;
  const { director: d, player: p } = fixture({}, { onPlayerHit: () => hits++ });
  t.after(() => d.dispose());
  const ally = d.spawn('normal', v(0, 0, 5), { mutations: [] });
  const target = d.spawn('normal', v(), { wave: 20, mutations: [], stationary: true });
  p.position.set(10, 0, 5);
  d.convert(ally, 4);
  steps(d, p, 0, 4.5, .025);
  assert.ok(target.health < target.maxHealth);
  assert.equal(hits, 0);
  assert.equal(ally.allyTargetId, null);
  assert.ok(ally.goal.distanceTo(p.position) < .01);
});

test('Carrier death produces one bounded pool and field count remains capped', t => {
  const { director: d } = fixture();
  t.after(() => d.dispose());
  const e = d.spawn('carrier', v(0, 0, 4), { mutations: [] });
  d.damage(e, 10000, {}); d.damage(e, 10000, {});
  assert.equal(d.fields.length, 1);
  for (let i = 0; i < 5; i++) d.addField('infection', v(2 + i * 2, 0, 0));
  assert.equal(d.fields.length, 3);
});

test('enemy movement and melee respect a locked wall, then pursue through an opened door', t => {
  let opened = false, damage = 0;
  const { director: d, player: p } = fixture({
    canMove: (x, z, y, r = .25) => Math.abs(x) < 15 && Math.abs(z) < 15 && (opened || Math.abs(x) > r + .15),
    path: (a, b) => opened ? [b.clone()] : [],
    raycastDistance: (o, dir, max) => !opened && o.x * (o.x + dir.x * max) < 0 ? Math.abs(o.x / dir.x) : max,
  }, { onPlayerHit: amount => damage += amount });
  t.after(() => d.dispose());
  p.position.set(2, 0, 0);
  const e = d.spawn('stalker', v(-2, 0, 0), { mutations: [] });
  steps(d, p, 0, 4);
  assert.ok(e.position.x < -.4);
  assert.equal(damage, 0);
  opened = true;
  steps(d, p, 4, 10);
  assert.ok(e.position.x > .5);
  assert.ok(damage > 0);
  assert.ok(e.position.distanceTo(p.position) >= .68 - 1e-6);
});

test('physical Vertigo stairs carry enemies between floors without teleporting', t => {
  const scene = new THREE.Scene(), world = new World(scene, { venue: 'Vertigo', size: 0, seed: 'enemy-nav-validation' });
  for (let pass = 0; pass < world.rooms.length; pass++) for (const door of world.doors) world.unlock(door.id);
  const stairs = world.doors.find(door => world.rooms[door.a].level !== world.rooms[door.b].level);
  assert.ok(stairs);
  let hits = 0;
  const d = new EnemyDirector(scene, world, { onPlayerHit: () => hits++ });
  t.after(() => { d.dispose(); world.dispose(); });
  const from = world.rooms[stairs.a].center.clone(), to = world.rooms[stairs.b].center.clone();
  const e = d.spawn('normal', from, { wave: 10, mutations: [] });
  const p = { position: to, velocity: v(), health: 100 };
  let previous = e.position.clone();
  for (let n = 1; n <= 800 && !hits; n++) {
    d.update(.025, n * .025, p);
    assert.ok(e.position.distanceTo(previous) < .2, 'enemy must travel along the ramp in bounded steps');
    assert.ok(world.canMove(e.position.x, e.position.z, e.position.y, e.radius));
    previous.copy(e.position);
  }
  assert.ok(hits > 0, 'enemy must reach the player across floors');
  assert.ok(Math.abs(e.position.y - to.y) < .1);
});

test('an attack has a windup and moving out of its fixed strike aim avoids it', t => {
  let hits = 0;
  const { director: d, player: p } = fixture({}, { onPlayerHit: () => hits++ });
  t.after(() => d.dispose());
  const e = d.spawn('normal', v(0, 0, .8), { mutations: [] });
  e.wakeUntil = 0;
  d.update(.02, .02, p);
  assert.equal(e.attackAge, 0);
  assert.equal(hits, 0);
  steps(d, p, .02, .2);
  assert.equal(hits, 0);
  p.position.set(4, 0, 0);
  steps(d, p, .2, 1.1);
  assert.equal(hits, 0);
});

test('the v38 bell strike is telegraphed and sustained head pressure interrupts the second cast', t => {
  let hits=0;
  const {director:d,player:p}=fixture({venue:'Nature'},{onPlayerHit:()=>hits++});
  t.after(()=>d.dispose());
  const e=d.spawn('boss',v(),{wave:11,species:3});
  const original=e.health;
  e.wakeUntil=0;e.nextBossAction=0;p.position.set(2,0,0);
  d.update(.02,.02,p);
  assert.equal(e.bossAction.phase,'windup');
  assert.equal(e.bossAction.kind,3);
  steps(d,p,.02,1.44);assert.equal(hits,0);
  steps(d,p,1.44,1.66);assert.equal(hits,1);assert.equal(e.health,original);
  steps(d,p,1.66,3.08);assert.equal(e.bossAction,null);
  e.nextBossAction=0;d.update(.02,3.10,p);
  assert.equal(e.bossAction.kind,11);
  d.damage(e,10,{headshot:true,weaponId:'Pistol'});assert.ok(e.bossAction);
  d.damage(e,original*.10,{headshot:true,weaponId:'Pistol'});
  assert.equal(e.bossAction,null);assert.ok(e.exposedUntil>d.time);
});

test('geometric head hits stop at opaque world geometry', t => {
  let wall = true;
  const { director: d } = fixture({ raycastDistance: (o, dir, max) => wall ? Math.min(max, 2) : max });
  t.after(() => d.dispose());
  const e = d.spawn('normal', v(0, 0, 5), { mutations: [] });
  assert.equal(d.raycast(v(0, 1.61, 0), v(0, 0, 1)).length, 0);
  wall = false;
  const [hit] = d.raycast(v(0, 1.61, 0), v(0, 0, 1));
  assert.equal(hit.enemy, e);
  assert.equal(hit.headshot, true);
  assert.ok(Math.abs(hit.distance - 4.82) < 1e-8);
  e.group.position.y = 1;
  assert.equal(d.raycast(v(0, 2.61, 0), v(0, 0, 1))[0]?.headshot, true, 'hit geometry follows visible emergence and lift offsets');
});

test('visual effects do not advance gameplay randomness, and disposal preserves shared mesh geometry', t => {
  const a = fixture(), b = fixture();
  t.after(() => { a.director.dispose(); b.director.dispose(); });
  const ea = a.director.spawn('normal', v(0, 0, 5), { mutations: [] });
  const eb = b.director.spawn('normal', v(0, 0, 5), { mutations: [] });
  a.director.damage(ea, 1, {});
  assert.equal(a.director.random(), b.director.random());
  let disposed = false;
  eb.rig.mesh.geometry.addEventListener('dispose', () => { disposed = true; });
  a.director.dispose();
  assert.equal(a.scene.children.length, 0);
  assert.equal(disposed, false);
  assert.equal(eb.alive, true);
});

test('scheduled and quest boss waves spend a one-enemy duel budget', t => {
  let completed = 0;
  const { director: d, player: p } = fixture({}, { onWaveEnd: () => completed++ });
  t.after(() => d.dispose());
  for (let cycle = 0; cycle < 5; cycle++) {
    const window = [11, 12, 13].map(w => w + cycle * 12);
    assert.equal(window.filter(w => scheduledBoss(w, d.seed)).length, 1);
    for (const wave of window) assert.ok(scheduledBoss(wave, d.seed) >= 0 && scheduledBoss(wave, d.seed) <= 5);
  }
  const wave = [11, 12, 13].find(w => scheduledBoss(w, d.seed));
  d.startWave(wave);
  assert.equal(d.remaining, 1);
  d._spawnPoint = () => v(0, 0, 10);
  d.update(.02, .02, p);
  assert.equal(d.activeCount, 1);
  assert.equal(d.pending, 0);
  assert.equal(d.boss.species, 8, 'Terminal Zero uses the Conductor and its rail attacks');
  d.damage(d.boss, 10000, { weaponId: 'Pistol' });
  d.update(.02, .04, p);
  assert.equal(completed, 1);
  d.queueAtlasDuel(); d.startWave(4);
  assert.equal(d.remaining, 1);
  d.update(.02, .06, p);
  assert.equal(d.boss.name, 'The Conductor');
});

test('a nuke removes bosses and residents without credit, drops, or a weapon kill', t => {
  const killed = [], drops = [];
  const { director: d } = fixture({}, { onKill: (e, context) => killed.push(context), onDrop: drop => drops.push(drop) });
  t.after(() => d.dispose());
  d.spawn('normal', v(0, 0, 4), { mutations: [] });
  d.spawn('carrier', v(3, 0, 4), { mutations: [] });
  d.spawn('boss', v(-3, 0, 4), { mutations: [] });
  d.nuke(); d.nuke();
  assert.equal(d.activeCount, 0);
  assert.equal(d.kills, 0);
  assert.equal(killed.length, 3);
  assert.ok(killed.every(context => context.nuke && context.credited === false));
  assert.equal(drops.length, 0);
  assert.equal(d.fields.filter(field => field.kind === 'infection').length, 1);
});

test('powerup drops use the native kill-count windows and exhaust all five kinds before repeating', t => {
  const drops = [];
  let count = 0;
  const { director: d } = fixture({}, { onDrop: drop => drops.push({ type: drop.type, count }) });
  t.after(() => d.dispose());
  for (count = 1; count <= 150 && drops.length < 5; count++) {
    const enemy = d.spawn('normal', v(0, 0, 5), { mutations: [], stationary: true });
    d.damage(enemy, 10000, { weaponId: 'Pistol' });
    d._removeEnemy(d.enemies.indexOf(enemy));
  }
  assert.equal(drops.length, 5);
  assert.ok(drops[0].count >= 9 && drops[0].count <= 17);
  for (let i = 1; i < drops.length; i++) assert.ok(drops[i].count - drops[i - 1].count >= 15 && drops[i].count - drops[i - 1].count <= 27);
  assert.equal(new Set(drops.map(drop => drop.type)).size, 5);
});

test('stalker/carrier simultaneous caps and pressure recovery match the source', t => {
  const { director: d } = fixture({}, { mutationSeed: 1327 });
  t.after(() => d.dispose());
  d.wave = 30;
  const stalkerOrdinal = Array.from({ length: 100 }, (_, i) => i).find(i => d._variant(i) === 'stalker');
  assert.ok(stalkerOrdinal !== undefined);
  const first = d.spawn('stalker', v(0, 0, 5), { mutations: [] });
  assert.notEqual(d._variant(stalkerOrdinal), 'stalker');
  const carrierOrdinal = Array.from({ length: 100 }, (_, i) => i).find(i => d._variant(i) === 'carrier');
  assert.ok(carrierOrdinal !== undefined);
  d.spawn('carrier', v(4, 0, 5), { mutations: [] });
  assert.notEqual(d._variant(carrierOrdinal), 'carrier');
  d.damage(first, 10000, { weaponId: 'Pistol' });
  assert.equal(d._variant(carrierOrdinal), 'carrier');
  d.recoveryUntil = 5;
  assert.equal(d._variant(carrierOrdinal), 'normal');
  assert.equal(d._variant(stalkerOrdinal), 'normal');
});

test('both expanding Cantor waves can be jumped and a clean dodge exposes the boss', t => {
  let hits=0;
  const {director:d,player:p}=fixture({venue:'Nature',canMove:()=>true},{onPlayerHit:()=>hits++});
  t.after(()=>d.dispose());
  const e=d.spawn('boss',v(),{wave:11,species:2});e.wakeUntil=0;e.nextBossAction=0;
  p.position.set(0,0,2);d.update(.02,.02,p);assert.equal(e.bossAction.kind,2);
  p.position.y=.65;steps(d,p,.02,4.28);
  assert.equal(hits,0);assert.equal(e.bossAction,null);
  assert.ok(e.exposedUntil>d.time);assert.equal(BOSS_ATTACKS[e.species].damage,19);
});

test('Cantor waves follow nearby stair treads without hitting a jumping visitor or another floor',t=>{
  for(const [height,floor,expected] of [[.6,.6,2],[1.1,.6,0],[2.8,2.8,0]]){
    let hits=0;
    const {director:d,player:p}=fixture({venue:'Nature',canMove:()=>true,groundY:x=>x>1?floor:0},{onPlayerHit:()=>hits++});
    t.after(()=>d.dispose());
    const e=d.spawn('boss',v(),{wave:11,species:2});e.wakeUntil=0;e.nextBossAction=0;
    p.position.set(2,height,0);d.update(.02,.02,p);steps(d,p,.02,4.28);
    assert.equal(hits,expected,`feet ${height}, local tread ${floor}`);
  }
});

test('Brakeman charge damage follows the blocked body and an active cast keeps its clock through ordinary stagger',t=>{
  let hits=0;
  // A narrow opening admits the visibility ray, but not the large practice body.
  const {director:d,player:p}=fixture({venue:'Motel',canMove:(x,z,y,r=.28)=>r<.4||x<1},{onPlayerHit:()=>hits++});
  t.after(()=>d.dispose());
  const e=d.spawn('boss',v(),{wave:18,species:1,practice:true});
  p.position.set(3,0,0);d.update(.02,.02,p);assert.equal(e.position.length(),0);
  d.update(.02,1.3,p);assert.equal(e.bossAction.kind,1);
  d.stun(e,20);steps(d,p,1.3,3.9);
  assert.equal(hits,0);assert.equal(e.bossAction,null);assert.ok(e.position.x<1);
  assert.ok(e.exposedUntil>d.time,'the fully dodged charge still grants its recovery opening');
});

test('gallery residents patrol their court, pursue visitors inside it and cannot be launched across its threshold',t=>{
  const hits=[],kills=[],drops=[];
  const {director:d,player:p}=fixture({}, {onPlayerHit:n=>hits.push(n),onKill:(e,ctx)=>kills.push(ctx),onDrop:drop=>drops.push(drop)});
  t.after(()=>d.dispose());
  const bounds=new THREE.Box3(v(-4,0,-4),v(4,3,4));
  const e=d.spawn('normal',v(),{practice:true,wave:50,residentId:187,patrolBounds:bounds});
  assert.equal(e.traits.size,0);assert.notEqual(e.patrolBounds,bounds);
  p.position.set(-10,0,0);d.random=()=>.8;steps(d,p,0,3);
  assert.ok(e.position.distanceTo(v())>.5);assert.equal(hits.length,0);
  p.position.set(0,0,0);steps(d,p,3,9);assert.ok(hits.length>0);
  d.launch(e,v(100,3,0));steps(d,p,9,9.4);
  assert.ok(e.position.x+e.radius<=bounds.max.x);
  d.damage(e,100000,{weaponId:'Pistol'});
  assert.equal(kills[0].practice,true);assert.equal(drops.length,0);
  d.remove(e);assert.ok(!d.enemies.includes(e));assert.equal(e.group.parent,null);
});

test('mirror followers use a clear landing, respect the player exclusion radius, and expire after eight seconds', t => {
  const left = { id: 0, opened: true }, right = { id: 1, opened: true };
  const route = { source: { roomId: 0, pos: v(-5, 0, 0) }, destination: { roomId: 1, pos: v(5, 0, 0), stationPosition: v(5, 0, -1), forward: v(0, 0, 1) }, usedAt: 0, nextFollowerAt: 1.45 };
  const { director: d, player: p } = fixture({ mirrorTransit: route, roomAt: point => point.x < 0 ? left : right });
  t.after(() => d.dispose());
  p.position.set(10, 0, 10);
  const e = d.spawn('normal', v(-5, 0, 0), { mutations: [] });
  d.time = 1;
  assert.equal(d._followMirror(e, p).delivered, undefined);
  d.time = 1.5;
  assert.equal(d._followMirror(e, p).delivered, true);
  assert.ok(e.position.x > 0);
  assert.ok(e.position.distanceTo(p.position) >= 3.3);
  assert.equal(route.nextFollowerAt, 2.15);
  assert.equal(e.stunUntil, 1.98);
  e.position.set(-5, 0, 0); d.time = 8.01;
  assert.equal(d._followMirror(e, p), null);
});

test('a level knife sweep reaches the native head height and stops at walls', t => {
  const { director: d, world } = fixture(); t.after(() => d.dispose());
  const enemy = d.spawn('normal', v(0, 0, 1.3), { stationary: true });
  const hit = d.meleeRaycast(v(0, 1.54, 0), v(0, 0, 1));
  assert.equal(hit.enemy, enemy); assert.equal(hit.region, 'head');
  world.raycastDistance = () => .6;
  assert.equal(d.meleeRaycast(v(0, 1.54, 0), v(0, 0, 1)), null);
});

test('a ringing service phone diverts residents and carriers while stalkers retain their target', t => {
  const { director: d, world, player } = fixture(); t.after(() => d.dispose());
  player.position.set(8, 0, 0); world.phoneLure = { position: v(-8, 0, 0), until: 9 };
  const resident = d.spawn('normal', v(0, 0, 2), { wave: 8, mutations: [] });
  const carrier = d.spawn('carrier', v(0, 0, -2), { wave: 8, mutations: [] });
  const stalker = d.spawn('stalker', v(0, 0, 4), { wave: 8, mutations: [] });
  steps(d, player, 0, 2);
  assert.ok(resident.position.x < -1); assert.ok(carrier.position.x < -1); assert.ok(stalker.position.x > 1);
  const before = resident.position.x; world.phoneLure.until = 2;
  steps(d, player, 2, 3);
  assert.ok(resident.position.x > before);
});

test('train launch follows a bounded ballistic path and settles onto the real floor', t => {
  const { director: d, player } = fixture(); t.after(() => d.dispose());
  const enemy = d.spawn('normal', v(0, 0, 5), { stationary: true, mutations: [] });
  assert.equal(d.launch(enemy, v(4.8, 1.75, 0)), true);
  steps(d, player, 0, .15, .01);
  assert.ok(enemy.position.x > .6 && enemy.position.y > .1);
  steps(d, player, .15, .6, .01);
  assert.equal(enemy.launchVelocity, null);
  assert.equal(enemy.position.y, 0);
  assert.ok(enemy.position.x > 1 && enemy.position.x < 2);
});

test('residents select an open rescue line when its native travel cost beats walking', t => {
  let rides = 0;
  const { director: d, world, player } = fixture({}, { onEvent: event => { if (event.type === 'enemy-zipline') rides++; } });
  t.after(() => d.dispose());
  world.rooms.push({ ...world.rooms[0], id: 1, center: v(10, 0, 0) });
  world.nativeData = { ziplines: [{ areas: [0, 1], feet: [[0, 0, 0], [1000, 0, 0]], cable: [[0, 0, 300], [1000, 0, 300]], length: 1000, names: ['Near bank', 'Far bank'] }] };
  player.position.set(12, 0, 0);
  const enemy = d.spawn('normal', v(), { wave: 10, mutations: [] });
  steps(d, player, 0, 5);
  assert.equal(rides, 1);
  assert.equal(enemy.zipRide, null);
  assert.ok(enemy.position.x > 10.5);
  assert.ok(Math.abs(enemy.position.y) < .1);
});

test('real scheduled arrivals accelerate to their source wave gait and cover the corresponding distance', t => {
  const distances=[];
  for (const [wave,gait,lo,hi] of [[1,0,1.365,1.69],[3,1,2.392,3.094],[6,2,3.9,4.862],[10,3,5.733,6.175]]) {
    const {director:d, player:p}=fixture({canMove:()=>true});
    t.after(()=>d.dispose());
    p.position.set(0,0,100);
    d._spawnPoint=()=>v();
    d.startWave(wave);
    d.update(.02,.02,p);
    const e=d.enemies[0];
    assert.equal(e.wave,wave);
    assert.equal(e.gait,gait);
    assert.ok(e.speed>=lo && e.speed<=hi);
    d.pending=0;
    steps(d,p,.02,.64);
    assert.ok(e.velocity.length()>0 && e.velocity.length()<e.speed, 'chase accelerates after emergence');
    steps(d,p,.64,2);
    const start=e.position.clone(), startPhase=e.stridePhase;
    steps(d,p,2,3);
    const travelled=e.position.distanceTo(start);
    assert.ok(Math.abs(travelled-e.speed)<1e-5, `wave ${wave}: ${travelled} m in one second`);
    distances.push(travelled);
    assert.ok(e.stridePhase>startPhase,'visible footsteps advance with actual pursuit');
  }
  assert.ok(distances.every((x,i)=>i===0||x>distances[i-1]));
  const mix = wave => Array.from({length:20},(_,i)=>gaitFor(wave,i)).reduce((totals,gait)=>(totals[gait]++,totals),[0,0,0,0]);
  assert.deepEqual(mix(5),[6,14,0,0]);
  assert.deepEqual(mix(9),[2,5,13,0]);
  assert.deepEqual(mix(16),[0,1,10,9]);
  assert.deepEqual(mix(23),[0,1,3,16]);
  assert.deepEqual(mix(60),mix(23));
});

test('Stalker plants four independently moving hands and feet and can be shot at its crawling head', t => {
  const {director:d,player:p}=fixture({canMove:()=>true});
  t.after(()=>d.dispose());p.position.set(0,0,100);
  const e=d.spawn('stalker',v(),{wave:5,ordinal:0,practice:true,mutations:[]});
  const armHeights=[], standing=v(-3,1.55,0), across=v(1,0,0);
  assert.deepEqual(d.raycast(standing,across,6,true),[],'standing chest height shoots over a Stalker');
  const last=e.crawl.contacts.map(c=>({end:c.end.getWorldPosition(v()), planted:false}));
  let stable=0;
  for(let i=1;i<=120;i++){
    d.update(1/60,i/60,p);
    const head=e.rig.head.localToWorld(v(0,.13,.04)), hips=e.rig.hips.getWorldPosition(v());
    assert.ok(head.y<.65 && hips.y<.3);
    assert.ok(head.z-hips.z>.4,'the torso extends forward close to the floor');
    assert.ok(e.crawl.contacts.every(c=>Number.isFinite(c.end.quaternion.length())));
    for(let j=0;j<4;j++){
      const c=e.crawl.contacts[j], end=c.end.getWorldPosition(v());
      if(c.progress===1 && last[j].planted && end.distanceTo(last[j].end)<.001) stable++;
      last[j].end.copy(end);last[j].planted=c.progress===1;
    }
    armHeights.push(e.crawl.contacts[0].end.getWorldPosition(v()).y);
  }
  assert.ok(stable>30,'supporting limbs stay fixed in world space as the body moves');
  assert.ok(Math.max(...armHeights)-Math.min(...armHeights)>.08,'moving palms visibly lift off the ground');
  const head=e.rig.head.localToWorld(v(0,.13,.04));
  assert.equal(d.raycast(head.clone().add(v(-2,0,0)),across,3,true)[0]?.region,'head');
  assert.equal(d.raycast(v(-2,1.55,e.position.z),across,5,true).length,0);
  d.damage(e,10000,{weaponId:'Pistol',point:head});
  steps(d,p,2,3);
  assert.ok(e.rig.hips.getWorldPosition(v()).y<.2,'the crawling corpse settles onto the floor');
});

test('articulated enemy batches preserve joints, isolate poses and release per-actor skin textures', t => {
  const {director:d}=fixture();
  t.after(()=>d.dispose());
  const a=d.spawn('normal',v(2,0,4),{mutations:[]});
  const mesh=a.rig.mesh, {geometry,skeleton}=mesh;
  assert.equal(geometry.groups.length,4);
  assert.ok(geometry.index.count > geometry.attributes.position.count * 3);
  assert.equal(geometry.groups.reduce((sum,g)=>sum+g.count,0),geometry.index.count);
  // Spawn the same appearance again. Both meshes can reuse all vertex data,
  // but poses, damage effects and texture disposal must stay independent.
  let b;
  for(let i=0;i<8;i++)b=d.spawn('normal',v(0,0,-4),{mutations:[]});
  assert.equal(mesh.geometry,b.rig.mesh.geometry);
  assert.notEqual(skeleton,b.rig.mesh.skeleton);
  assert.notEqual(mesh.material[0],b.rig.mesh.material[0]);
  const head=skeleton.bones.indexOf(a.rig.head), joints=geometry.attributes.skinIndex;
  let index=0;
  while(index<joints.count && joints.getX(index)!==head)index++;
  assert.ok(index<joints.count);
  assert.equal(geometry.attributes.skinWeight.getX(index),1);
  a.group.rotation.y=.71;
  a.rig.head.rotation.x=.42;
  a.group.updateMatrixWorld(true);
  const original=v().fromBufferAttribute(geometry.attributes.position,index);
  const posed=()=>mesh.getVertexPosition(index,v()).applyMatrix4(mesh.matrixWorld);
  assert.ok(posed().distanceTo(a.rig.head.localToWorld(original))<1e-6);
  d.damage(a,10000,{headshot:true});
  a.group.updateMatrixWorld(true);
  assert.ok(posed().distanceTo(a.rig.head.getWorldPosition(v()))<1e-6);
  assert.equal(b.rig.head.scale.x,1);
  skeleton.computeBoneTexture();
  let released=false;
  skeleton.boneTexture.addEventListener('dispose',()=>{released=true;});
  d._removeEnemy(0);
  assert.equal(released,true);
});

test('mutation marks follow the crawling torso and share one draw per strain', t => {
  const {director:d}=fixture();
  t.after(()=>d.dispose());
  const stalker=d.spawn('stalker',v(),{mutations:['Armored']});
  assert.equal(stalker.rig.mesh.geometry.groups.length,2);
  const mark=stalker.rig.torso.children.find(node=>node.userData.trait);
  assert.ok(mark?.isInstancedMesh);
  assert.equal(mark.count,2);
  const transform=new THREE.Matrix4();
  mark.getMatrixAt(0,transform);
  assert.ok(mark.localToWorld(v().setFromMatrixPosition(transform)).y<.65);
});

test('a converted fighter holds its lunge, respects a shutter, a sidestep and a second conversion', t=>{
  for(const change of ['closed','aside','charmed']){
    let closed=false;
    const {director:d}=fixture({raycastDistance:(a,b,m)=>closed?.15:m});
    t.after(()=>d.dispose());
    const fighter=d.spawn('normal',v(),{practice:true}),target=d.spawn('normal',v(0,0,1),{practice:true});
    d.convert(fighter,4,{attacker:'guest',weaponId:'Hijacker'});
    const hp=target.health;
    d._tickAlly(fighter,.02);assert.equal(fighter.attackAge,0);
    for(let j=1;j<=10;j++){d.time=j*.02;d._tickAlly(fighter,.02);}
    assert.equal(target.health,hp);assert.ok(fighter.position.equals(v()));
    if(change==='closed')closed=true;
    if(change==='aside')target.position.set(1,0,0);
    if(change==='charmed')d.convert(target,3);
    for(let j=11;j<=30;j++){d.time=j*.02;d._tickAlly(fighter,.02);}
    assert.equal(target.health,hp);assert.ok(fighter.position.equals(v()));
  }
});

test('a charm prioritizes this floor, skips blocked goals and credits its owner once at contact',t=>{
  const kills=[],arcs=[];
  const {director:d}=fixture({path:()=>[],raycastDistance:(a,b,m)=>b.x>.8?.11:m},{
    onKill:(e,c)=>kills.push(c),onEvent:e=>{if(e.type==='ally-hit')arcs.push(e);}
  });
  t.after(()=>d.dispose());
  const fighter=d.spawn('normal',v(),{practice:true});
  d.convert(fighter,5,{attacker:'tourist',weaponId:'MothLantern'});
  const above=d.spawn('normal',v(0,2.7,0),{practice:true});
  const blocked=d.spawn('normal',v(1.51,0,0),{practice:true});
  const target=d.spawn('normal',v(0,0,3.6),{practice:true});
  assert.equal(d._allyTarget(fighter),blocked);
  d._tickAlly(fighter,1/60);assert.equal(d._allyTarget(fighter),target);
  target.position.z=1;target.health=1;
  for(let i=1;i<49;i++){d.time=i/60;d._tickAlly(fighter,1/60);}
  assert.ok(!target.alive&&above.alive&&blocked.alive);
  assert.equal(kills.length,1);assert.equal(arcs.length,1);
  assert.equal(kills[0].attacker,'tourist');assert.equal(kills[0].weaponId,'MothLantern');
});

test('a launched resident lands on a real lower deck, stores no midair rewind and recovers from an unsupported edge',t=>{
  for(const landing of [-3,-Infinity]){
    const {director:d,player}=fixture({
      bounds:new THREE.Box3(v(-10,-8,-10),v(10,6,10)),
      groundY:x=>x<=.85?0:landing,
      canMove:(x,z,y)=>Math.abs(x)<12&&y>=-10
    });
    t.after(()=>d.dispose());
    const e=d.spawn('normal',v(0,0,4),{stationary:true,practice:true,mutations:[]});
    d.launch(e,v(2.2,5,0));steps(d,player,0,.74);
    assert.ok(e.position.x>.85&&e.position.y>0);assert.equal(e.past.length,0);
    steps(d,player,.74,3);
    assert.equal(e.launchVelocity,null);
    if(Number.isFinite(landing))assert.ok(e.position.y===-3&&e.position.x>2);
    else assert.ok(e.position.equals(v(0,0,4)));
    assert.ok(e.past.every(s=>s.position.y===e.position.y));
  }
});
test('coincident gravity launches respect a low ceiling even on a long display frame',t=>{
  const {director:d,player}=fixture({canMove:(x,z,y)=>y>=0&&(y<.49||y>1.16)});
  t.after(()=>d.dispose());
  const e=d.spawn('normal',v(0,0,4),{stationary:true,practice:true,mutations:[]});
  for(let i=0;i<4;i++)d.launch(e,v(0,12,0));
  assert.equal(e.launchVelocity.y,12);
  d._tickLaunched(e,.13);assert.ok(e.position.y>0&&e.position.y<.49);
  steps(d,player,.13,1.21);assert.equal(e.launchVelocity,null);assert.equal(e.position.y,0);
});

test('an airborne defeat follows the remaining arc and pays only once',t=>{
  const kills=[];
  const {director:d,player}=fixture({canMove:(x,z,y)=>y>=0},{onKill:(e,c)=>kills.push(c)});
  t.after(()=>d.dispose());
  const e=d.spawn('normal',v(0,0,4),{stationary:true,practice:true,mutations:[]});
  d.launch(e,v(1.46,5.41,0));steps(d,player,0,.24);
  assert.ok(e.position.y>.8&&e.airPose.w>.9);
  assert.ok(Math.abs(e.rig.limbs.leftArm.rotation.z)>.41);
  d.damage(e,10000,{weaponId:'GravityBreaker',attacker:'one'});const at=e.position.clone();
  steps(d,player,.24,.48);assert.ok(e.position.y>at.y&&e.position.x>at.x);
  steps(d,player,.48,1.7);assert.equal(e.launchVelocity,null);assert.equal(e.position.y,0);
  assert.equal(e.group.position.x,e.position.x);assert.ok(e.group.position.y<.2);
  assert.equal(kills.length,1);assert.equal(kills[0].attacker,'one');
});
test('a guest flight pose releases both shoulders after touching down without an impulse simulation',t=>{
  const {director:d}=fixture();t.after(()=>d.dispose());
  const e=d.spawn('normal',v(),{practice:true,mutations:[]}),limbs=e.rig.limbs;
  const rest=limbs.rightArm.rotation.z;
  e.remoteRise=0;
  for(let i=0;i<10;i++)d._animate(e,1/60);
  assert.ok(Math.abs(limbs.rightArm.rotation.z-rest)>.6);
  e.remoteRise=undefined;
  for(let i=0;i<37;i++)d._animate(e,1/60);
  assert.equal(limbs.rightArm.rotation.z,rest);assert.equal(e.airPose,null);assert.ok(!e.launchVelocity);
});
