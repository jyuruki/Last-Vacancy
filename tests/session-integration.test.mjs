import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as THREE from 'three';
import { NativeWorld } from '../src/native-world.js';
import { World as LegacyWorld } from '../src/world.js';
import { loadNativeRuntime, generateNativeWorldAsync } from '../src/native-runtime.js';
import { prepareBestiary, clearBestiary } from '../src/bestiary.js';
import { EnemyDirector } from '../src/enemies.js';
import { NativeMachines } from '../src/machines.js';
import { NativeExpeditions } from '../src/expeditions.js';
import { NativeQuest } from '../src/quests.js';
import { MetroService } from '../src/metro-service.js';
import { MapSurvey } from '../src/map-survey.js';
import { FoldingArches } from '../src/folding-arches.js';
import { PanoramaLift } from '../src/panorama-lift.js';
import { ProvingHall } from '../src/proving-hall.js';
import { GalleryWorld } from '../src/gallery-world.js';
import { attachSight, sightPose } from '../src/sights.js';
import { WeaponScope } from '../src/vr-weapon.js';
import { SurvivalRelics } from '../src/relics.js';
import { DUELISTS } from '../src/boss-duels.js';
import { ProfileStore } from '../src/profile.js';
import { VENUES, randomFor } from '../src/world-data.js';
import { WEAPON_BY_ID } from '../src/data.js';
import { makeWeapon, weaponStats, newRecord, recordKill, maxHealth } from '../src/rules.js';
import { SURVIVOR } from '../src/player-native.js';
import { installRangeExhibit } from '../src/range-exhibit.js';

const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const section = (from, to) => source.slice(source.indexOf(from), source.indexOf(to));
const startCode = section('async function start(config,', 'function endRun(');
const clearCode = section('function clearWorld()', '// Controller mounts');
const rewardsCode = section('function hurt(amount,', 'function enemyEvent(');
const settingsCode = section('function applySettings(settings)', 'function notice(');

// Execute the production mode callbacks, generators, worlds and actors in Node.
// Only DOM presentation, recorded audio and GPU artwork setup are substituted.
// This is a startup/lifecycle check, not a rendered or physical-device playtest.
async function session(t, immersive = false) {
  await loadNativeRuntime(readFileSync(new URL('../public/assets/native/motel-world.wasm', import.meta.url)));
  await loadNativeRuntime(readFileSync(new URL('../public/assets/native/terminal-zero-v39.wasm', import.meta.url)),{venue:'TerminalZero',worldVersion:5});
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => new Response(readFileSync(new URL('../public/' + String(url).replace(/^\.\//, ''), import.meta.url)));
  const nodes = new Map();
  const node = selector => {
    if (!nodes.has(selector)) nodes.set(selector, {style: {}, classList: {add(){}, remove(){}, toggle(){}}});
    return nodes.get(selector);
  };
  const ui = {notices: [], loaded(){}, hide(){}, home(){}, loading(){}, pause(){},
    toast(text){this.notices.push(text);}, modal(){}};
  const profile = new ProfileStore({getItem: () => null, setItem(){}});
  const scene = new THREE.Scene();
  const makeArt = () => {
    const model = new THREE.Mesh(new THREE.BoxGeometry(.1,.15,.4),new THREE.MeshBasicMaterial());
    model.userData.dispose=()=>{model.geometry.dispose();model.material.dispose();};
    return model;
  };
  // Original artwork has separate integrity/render checks. Keep the real gallery
  // layout, actors, collision and display ownership in this CPU lifecycle check.
  class SessionGalleryWorld extends GalleryWorld { async loadGalleryArt(){} }
  let nextId = 0;
  const sandbox = {
    THREE, NativeWorld, LegacyWorld, generateNativeWorldAsync, prepareBestiary, clearBestiary,
    EnemyDirector, NativeMachines, NativeExpeditions, NativeQuest, MetroService, MapSurvey,
    FoldingArches, PanoramaLift, ProvingHall, GalleryWorld:SessionGalleryWorld, SurvivalRelics, DUELISTS, ProfileStore,
    createGun:makeArt,createKnife:makeArt,attachSight,sightPose,gunModel:null,weaponScope:null,
    VENUES, randomFor, WEAPON_BY_ID, makeWeapon, weaponStats, newRecord, recordKill,
    maxHealth, SURVIVOR, installRangeExhibit,
    game: null, world: null, starting: false, loaded: true, graphicsReady: true,
    previewAbort: null, previewRequest: 0, previewConfig: null, lastLoadFailure: null,
    scene, camera: new THREE.PerspectiveCamera(), profile, ui, $: node,
    effects: [], drops: [], specialFields: [],
    vr: {active: immersive, tracked: immersive, places: [], place(position, yaw){this.places.push([position.clone(), yaw]);}},
    input: {touch: true, active: false, setActive(value){this.active = value;}},
    sound: {settings:{},setVolume(){},unlock: async () => {}, play(){}, ambience(){}, pause(){}, resume(){}},
    renderer: {domElement: {}}, clamp: THREE.MathUtils.clamp,
    uid: () => 'test-session-' + ++nextId,
    current: () => sandbox.game?.weapons[sandbox.game.slot],
    setGun(){
      sandbox.gunRefreshes=(sandbox.gunRefreshes||0)+1;
      sandbox.gunModel=makeArt();
      const gun=sandbox.game.weapons[sandbox.game.slot];attachSight(sandbox.gunModel,gun.id,gun.sight);
    }, clearGun(){sandbox.weaponScope?.dispose();sandbox.weaponScope=null;sandbox.gunModel?.userData.dispose?.();sandbox.gunModel=null;}, resize(){}, resetFrameTime(){}, checkpoint(){},
    notice(){}, completeWave(){}, enemyEvent(){}, machineEvent(){}, spawnDrop(){},
    updateInteractionPrompt(){}, disposeEffect(){}, burstEffect(){}, beam(){},
    spend: () => false, giveWeapon: () => false,
    createRelicArt: () => ({update(){}, dispose(){}}),
    safeSave: fn => fn(), loadAssets: async () => {}, loadNativeAssetsForVenue: async () => {},
    yieldLoadingFrame: async () => {},
    console: {error(...args){ui.notices.push(args[0]);}},
    setTimeout: () => 0,
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(clearCode + '\n' + startCode + '\n' + rewardsCode + '\n' + settingsCode, context);
  t.after(() => {context.clearWorld(); globalThis.fetch = originalFetch;});
  return context;
}

test('new survival launches all seven v39 venues with their mode-specific services and releases the previous scene', async t => {
  const s = await session(t);
  for (const venue of Object.keys(VENUES)) {
    const previous = s.world;
    await s.start({venue, size: 0, seed: '12037', facilitySeed: 37});
    assert.equal(s.lastLoadFailure, null, JSON.stringify(s.lastLoadFailure));
    assert.equal(s.game.state, 'playing', venue);
    assert.equal(s.game.record.worldVersion, venue==='TerminalZero'?5:4, venue);
    assert.equal(s.game.record.facilitySeed, 37, venue);
    assert.equal(s.game.health, 100);
    assert.equal(s.game.points, 500);
    assert.equal(s.game.weapons[0].id, 'Pistol');
    assert.ok(s.game.relics instanceof SurvivalRelics);
    assert.equal(!!s.game.metro, venue === 'TerminalZero');
    assert.equal(!!s.game.survey, venue === 'TerminalZero' || venue === 'Nature');
    assert.equal(!!s.world.folds, venue === 'Inbetween');
    assert.equal(!!s.game.lift, venue === 'Vertigo');
    assert.ok(s.world.canMove(s.game.position.x, s.game.position.z, s.game.position.y), venue + ' spawn');
    if (previous) assert.equal(previous.group.parent, null, 'previous venue released');
  }
});

test('saved pre-metro layouts keep the recorded generator and facilities when launched after a new run', async t => {
  const s = await session(t);
  await s.start({venue: 'TerminalZero', size: 0, seed: '12345', facilitySeed: 0});
  assert.ok(s.game.metro);
  assert.equal(s.world.geometryOrigin,'pc-0.39-native-metro');
  assert.equal(s.world.nativeData.metroPlan.source,'native-cpp');
  for(const worldVersion of [2,3,4]){
    await s.start({venue:'TerminalZero',size:0,seed:'12345',facilitySeed:0,worldVersion});
    assert.equal(s.lastLoadFailure,null,JSON.stringify(s.lastLoadFailure));
    assert.equal(s.game.record.worldVersion,worldVersion);
    assert.equal(s.game.record.facilitySeed,0);
    assert.equal(!!s.game.metro,worldVersion>=3);
    assert.equal(s.world.geometryOrigin,worldVersion>=3?'pc-0.38-metro':'original-cpp');
  }
  await s.start({venue: 'Motel', size: 0, seed: 'old-browser-layout', worldVersion: 1});
  assert.equal(s.lastLoadFailure, null, JSON.stringify(s.lastLoadFailure));
  assert.equal(s.game.record.worldVersion, 1);
  assert.ok(s.world instanceof LegacyWorld);
});

test('screen and headset practice switches preserve the loadout and keep hits, kills and exhibits outside career rewards', async t => {
  for (const immersive of [false, true]) {
    const s = await session(t, immersive);
    await s.startPractice('Railstorm');
    assert.equal(s.lastLoadFailure, null, JSON.stringify(s.lastLoadFailure));
    assert.equal(s.game.practice, true);
    assert.equal(s.game.director.enemies.length, 11);
    assert.ok(s.world instanceof GalleryWorld);
    assert.equal(s.game.survey,undefined);
    assert.equal(s.game.lift,undefined);
    assert.equal(s.world.folds,undefined);
    assert.equal(s.game.relics, undefined);
    s.game.weapons[0].tier = 2;
    const before = s.profile.export();
    await s.startPractice('Railstorm', 8, true);
    assert.equal(s.lastLoadFailure, null, JSON.stringify(s.lastLoadFailure));
    assert.ok(s.world instanceof ProvingHall);
    assert.equal(s.game.weapons[0].tier, 2);
    assert.equal(s.game.director.boss.name, 'The Conductor');
    assert.equal(s.game.director.boss.health, s.game.director.boss.maxHealth / 2);
    s.hurt(30, {enemy: s.game.director.boss});
    assert.equal(s.game.health, 100);
    assert.equal(s.game.drill.hits, 1);
    assert.equal(s.game.drill.damage, 30);
    s.onKill(s.game.director.boss, {boss: true});
    assert.equal(s.game.drill.defeated, true);
    assert.equal(s.profile.export(), before);
    await s.startPractice('Railstorm');
    assert.equal(s.game.weapons[0].tier, 2);
    s.pause();
    let disposed = 0;
    const exhibit = new THREE.Mesh(new THREE.BoxGeometry(.4, .4, .4), new THREE.MeshBasicMaterial());
    exhibit.userData.dispose = () => {disposed++; exhibit.geometry.dispose(); exhibit.material.dispose();};
    await s.exhibitInRange({label: 'Integration exhibit'}, exhibit);
    assert.ok(s.game.rangeExhibit);
    assert.equal(s.game.state, 'playing');
    s.clearWorld();
    assert.equal(disposed, 1);
    assert.equal(s.profile.export(), before);
    if (immersive) assert.ok(s.vr.places.length >= 3);
  }
});

test('optic changes preserve reloads and replace VR scope ownership while Random preserves held and spare sights', async t => {
  const s = await session(t);
  await s.startPractice('Railstorm');
  s.game.weapons[1] = makeWeapon('Pistol');
  const refreshes = s.gunRefreshes;
  s.game.reloadUntil=5;s.game.reloadStart=1;
  s.applySettings({sights:{Railstorm:'Magnified',Pistol:'Reflex'}});
  assert.equal(s.game.weapons[0].sight, 'Magnified');
  assert.equal(s.game.weapons[1].sight, 'Reflex');
  assert.equal(s.game.reloadUntil,5);
  assert.equal(s.game.reloadStart,1);
  assert.equal(s.gunRefreshes,refreshes,'changing an optic does not rebuild or reset the weapon');
  s.weaponScope=new WeaponScope(s.gunModel);
  const oldScope=s.weaponScope,oldOptic=s.gunModel.userData.optic;
  s.applySettings({sights:{Railstorm:'Reflex',Pistol:'Reflex'}});
  assert.equal(s.weaponScope,null,'scope from the removed optic is released');
  assert.equal(oldScope.lens.parent,null);
  s.applySettings({sights:{Railstorm:'Magnified',Pistol:'Reflex'}});
  s.weaponScope=new WeaponScope(s.gunModel);
  assert.notEqual(s.gunModel.userData.optic,oldOptic);
  assert.equal(s.weaponScope.lens.parent,s.gunModel.userData.optic,'new lens belongs to the current optic');
  s.applySettings({sights:{}});
  assert.equal(s.game.weapons[0].sight, 'Magnified');
  assert.equal(s.game.weapons[1].sight, 'Reflex');
  assert.equal(s.game.reloadUntil,5);
  assert.equal(s.gunRefreshes, refreshes);
});

test('an exhibit cannot unpause a range after headset tracking or session visibility is lost during loading', async t => {
  const s=await session(t,true);
  for(const interruption of ['hidden','visible-blurred','tracking','ended']){
    s.vr.active=interruption!=='ended';
    s.vr.tracked=interruption!=='tracking';
    s.vr.session={visibilityState:['hidden','visible-blurred'].includes(interruption)?interruption:'visible'};
    const model=new THREE.Mesh(new THREE.BoxGeometry(.4,.4,.4),new THREE.MeshBasicMaterial());
    model.userData.dispose=()=>{model.geometry.dispose();model.material.dispose();};
    await s.exhibitInRange({label:'Paused exhibit'},model,{requestedImmersive:true});
    assert.equal(s.lastLoadFailure,null,JSON.stringify(s.lastLoadFailure));
    assert.ok(s.game.rangeExhibit,interruption);
    assert.equal(s.game.state,'paused',interruption);
    assert.equal(s.input.active,false,interruption);
    s.clearWorld();s.game=null;
  }
});
