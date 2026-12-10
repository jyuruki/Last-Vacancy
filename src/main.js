import * as THREE from 'three';
import './style.css';
import { NativeWorld } from './native-world.js';
import { World as LegacyWorld } from './world.js';
import { generateNativeWorldAsync } from './native-runtime.js';
import { loadNativeAssetsForVenue } from './native-assets.js';
import { TEXTURES } from './assets-manifest.js';
import { prepareBestiary, clearBestiary } from './bestiary.js';
import { offerBuffs, takeBuff, WAVE_BUFFS } from './wave-draft.js';
import { MapSurvey } from './map-survey.js';
import { MetroService } from './metro-service.js';
import { TransitRide } from './transit.js';
import { NativeMachines } from './machines.js';
import { NativeExpeditions } from './expeditions.js';
import { NativeZiplineRide, canBoardZipline, ziplinePrompt } from './zipline.js';
import { VENUES, SIZE_NAMES, randomFor } from './world-data.js';
import { WEAPONS, WEAPON_BY_ID, PERKS, EVOLUTIONS } from './data.js';
import { loadAssets, prepareWeaponArt, createGun, createKnife } from './models.js';
import { EnemyDirector } from './enemies.js';
import { DUELISTS, duelHint } from './boss-duels.js';
import { ProvingHall } from './proving-hall.js';
import { GalleryWorld } from './gallery-world.js';
import { showLibrary } from './model-library.js';
import { showCurator } from './gallery-menu.js';
import { installRangeExhibit } from './range-exhibit.js';
import { FoldingArches } from './folding-arches.js';
import { PanoramaLift } from './panorama-lift.js';
import { ProfileStore, uid } from './profile.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { stepPlayingFrame } from './frame-timing.js';
import { autoFireIntent, autoFireTarget } from './auto-fire.js';
import { createPowerupArt } from './powerup-art.js';
import { SurvivalRelics } from './relics.js';
import { createRelicArt } from './relic-art.js';
import { UI } from './ui.js';
import { VRRig } from './vr-rig.js';
import { VRPanel } from './vr-panel.js';
import { makeWeapon, weaponStats, maxHealth, packPrice, upgradeWeapon, newRecord, recordKill } from './rules.js';
import { NativeQuest } from './quests.js';
import { SURVIVOR, verticalFieldOfView, advanceReload, refillNativeAmmo } from './player-native.js';
import { WeaponPointer, WeaponScope } from './vr-weapon.js';
import { attachSight, drawSight, sightPose, SIGHT_NAMES } from './sights.js';

const $=s=>document.querySelector(s);
const clamp=THREE.MathUtils.clamp;
const lerp=THREE.MathUtils.lerp;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
document.querySelector('#app').innerHTML=`
 <canvas id="game" aria-label="Last Vacancy 3D game"></canvas><div id="menu"></div>
 <div id="hud" class="hidden">
  <canvas id="scope" aria-hidden="true"></canvas>
  <div class="hurt" id="hurt"></div><div id="travel-screen" class="travel-screen"></div>
  <div class="hud-top"><div><div class="wave-label" id="wave-label">ROUND</div><div class="wave-number" id="wave">01</div><div class="small" id="remaining"></div></div><div class="location"><span id="location"></span><small id="objective"></small></div></div>
  <div class="hud-buttons"><button id="pause-button" aria-label="Pause game">Ⅱ PAUSE</button><button id="map-button" aria-label="Open map">MAP</button></div>
  <canvas class="minimap" id="minimap" width="310" height="310" aria-label="Nearby rooms"></canvas>
  <div class="boss-health hidden" id="boss-hud"><span id="boss-name"></span><span id="boss-hint"></span><div class="progress-track"><i id="boss-bar"></i></div></div>
  <div class="crosshair" id="crosshair"><div class="hitmarker" id="hitmarker"></div></div>
  <div class="reload-meter" id="reload-meter"><i></i></div><div class="interaction hidden" id="interaction"></div><div class="notice" id="notice"></div>
  <div class="hud-bottom"><div><div class="points" id="points">500</div><div class="health-value" id="health">100 HEALTH</div><div class="health-track"><i id="health-bar"></i></div><div class="perks" id="perks"></div></div><div class="weapon-info"><strong id="weapon-name"></strong><div class="ammo" id="ammo"></div><div class="build-tag" id="build-tag"></div></div></div>
  <div class="powerups"><span id="powerups"></span><span id="relics"></span></div><div class="keys-help">WASD MOVE · SHIFT SPRINT · E INTERACT · R RELOAD · Q SWITCH · 3 KNIFE · I INSPECT</div>
 </div>
 <div class="touch-controls hidden" id="touch-controls"><div class="look-zone" id="look-zone" aria-label="Drag to look"></div><div class="stick" id="stick" aria-label="Movement joystick"><div class="stick-knob" id="stick-knob"></div></div>
  <button class="touch-button sprint-button" data-control="sprint" aria-label="Toggle sprint">SPRINT</button>
  <div class="touch-actions">
   <button class="touch-button" data-control="aim" aria-label="Toggle aim">AIM</button>
   <button class="touch-button" data-control="jump">JUMP</button>
   <button class="touch-button" data-control="knife" aria-label="Melee knife">KNIFE</button>
   <button class="touch-button" data-control="reload">RELOAD</button>
   <button class="touch-button" data-control="switch" aria-label="Switch weapon">SWAP</button>
  </div>
  <button type="button" id="context-action" class="context-action hidden" data-control="interact"></button>
 </div>`;

const profile=new ProfileStore();
const sound=new Sound({...profile.data.settings});
let renderer,graphicsReady=true;
try{renderer=new THREE.WebGLRenderer({canvas:$('#game'),antialias:true,alpha:false,powerPreference:'high-performance'});}catch(e){
 graphicsReady=false;
 // Keep the collection and backup tools available when a device disables WebGL.
 renderer={domElement:$('#game'),setPixelRatio(){},setSize(){},clear(){},clearDepth(){},render(){},info:{render:{calls:0,triangles:0}}};
}
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.22;
renderer.autoClear=false;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(verticalFieldOfView(profile.data.settings.fov,innerWidth/innerHeight),innerWidth/innerHeight,.045,5000);
camera.rotation.order='YXZ';
// Each original venue supplies its own environment and captured light fixtures.
const torch=new THREE.SpotLight(0xffedc8,30,24,Math.PI/4,.7,1.5);torch.position.set(0,0,0);torch.target.position.set(0,-.06,-1);camera.add(torch,torch.target);scene.add(camera);
const viewScene=new THREE.Scene(),viewCamera=new THREE.PerspectiveCamera(verticalFieldOfView(SURVIVOR.weaponFov,innerWidth/innerHeight),innerWidth/innerHeight,.01,8);
viewScene.add(new THREE.HemisphereLight(0xe1eddf,0x3e3430,2.1));
const gunLight=new THREE.DirectionalLight(0xffd5a9,3.1);gunLight.position.set(-1,2,2);viewScene.add(gunLight);
const gunPivot=new THREE.Group();viewScene.add(gunPivot);
let world=null,game=null,gunModel=null,knifeModel=null,arms=null,loaded=false,previewConfig=null,previewTime=0,starting=false,previewAbort=null,previewRequest=0;
let lastLoadFailure=null;
let last=performance.now(),frameCount=0,fpsTime=0,adaptiveScale=1,hudTick=0,lastFootstep=0,noticeUntil=0,hitUntil=0,saveAt=0;
const visualRandom=randomFor('last-vacancy-web-visuals');
const temp=new THREE.Vector3(),direction=new THREE.Vector3();
const effects=[],drops=[],specialFields=[];
const weaponPointer=new WeaponPointer(), combatRay=new THREE.Ray();
let weaponScope=null;
let ui;
const contextAction = $('#context-action');
const interactionPrompt = $('#interaction');
let touchOffer = null;
let previewEnabled=false;
const actions={
 trigger, reload, switch:()=>switchWeapon(), slot1:()=>switchWeapon(0), slot2:()=>switchWeapon(1),
 tapFire:()=>{if(profile.data.settings.autoFire===false)trigger();},
 touchInteract:()=>{if(touchOffer)interact(touchOffer);},
 knife, jump, interact, pause, map:showMap, inspect:inspectWeapon, fullscreen
};
const input=new Input(renderer.domElement,actions);
contextAction.addEventListener('click', event => { if (event.detail === 0) actions.touchInteract(); });
input.attachTouch();document.body.classList.toggle('touch-mode',input.touch);
let vrPanel=null;
const vr=graphicsReady?new VRRig({renderer,scene,onAction:handleVRAction,onStart:enterImmersion,onEnd:leaveImmersion,onPause:pause}):null;
let immersiveAvailable=false;
ui=new UI({profile,onStart:config=>start(config),onPractice:id=>startPractice(id),onHeadquarters:startHeadquarters,onGalleryChange:refreshGalleryDisplays,onBossPractice:(bossId,enraged,id)=>startPractice(id,bossId,enraged),onExhibit:exhibitInRange,onResume:resume,onEndRun:()=>endRun('retired'),onPreview:selectLobbyVenue,onPreparePreview:prepareWeaponArt,onRequestPreview:config=>{previewEnabled=true;return preview(config);},onSettings:settings=>applySettings(settings),onSound:key=>{sound.unlock();sound.play(key);},
 onVR:toggleVR,inVR:()=>!!vr?.active,hasVR:()=>immersiveAvailable,onMap:showMap,onInspect:()=>{resume();inspectWeapon();}});
async function refreshVRSupport(){
 try{immersiveAvailable=!!(await vr?.supported());}catch{immersiveAvailable=false;}
 ui.updateVRButton();
}
refreshVRSupport();
navigator.xr?.addEventListener('devicechange',refreshVRSupport);

async function toggleVR(){
 if(vr?.active){await vr.exit();return;}
 if(!immersiveAvailable||!vr){ui.vrHelp();return;}
 try{await vr.enter(profile.data.settings.quality);}
 catch(error){ui.vrHelp(error.name==='NotAllowedError'?'The browser did not grant permission for this session.':('The headset could not start VR. '+error.message));}
}
function enterImmersion(){
 resetFrameTime();
 input.setImmersive(true);
 vrPanel??=new VRPanel(scene,ui);
 document.body.classList.add('immersive');
 if(game&&game.state!=='ended')vr.place(game.position,game.yaw);
 else if(world)vr.place(world.spawn,world.spawnYaw??0);
 vr.offhandMount.add(torch,torch.target);
 syncWeaponPresentation();
 lightTrackedEquipment();
 ui.refreshPreviewMode();
 if(document.pointerLockElement)document.exitPointerLock?.();
 ui.updateVRButton();
}
function leaveImmersion(){
 input.setImmersive(false);vrPanel?.reset();
 document.body.classList.remove('immersive');
 world?.fixtureLighting?.remove(gunPivot);
 world?.fixtureLighting?.remove(vr.offhandMount);
 camera.add(torch,torch.target);
 if(active())pause();
 syncWeaponPresentation();
 ui.refreshPreviewMode();
 resize();ui.updateVRButton();resetFrameTime();
}
function handleVRAction(name,hand){
 if(!vrPanel)return;
 if(name==='recenterMenu'){vrPanel.recenter();return;}
 if(name==='select'){if(vrPanel.menuOpen)vrPanel.select(vr.pointerRay(hand));return;}
 if(name==='menuUp'||name==='menuDown'){vrPanel.pageBy(name==='menuUp'?-1:1);return;}
 if(name==='back'){if(vrPanel.menuOpen)vrPanel.back();return;}
 if(active()&&!vrPanel.menuOpen)actions[name]?.();
}
$('#pause-button').onclick=()=>pause();$('#map-button').onclick=()=>showMap();
addEventListener('resize',resize);
addEventListener('pagehide',()=>checkpoint());
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();ui.toast('Graphics paused. Reload to recover; your last round checkpoint is saved.');});
function resize(){if(vr?.active||renderer.xr?.isPresenting)return;const area=$('#app'),width=area.clientWidth||innerWidth,height=area.clientHeight||innerHeight,q=profile.data.settings.quality;const cap=q==='low'?.85:q==='high'?1.8:input.touch?1.25:1.5;renderer.setPixelRatio(Math.min(devicePixelRatio||1,cap)*adaptiveScale);renderer.setSize(width,height,false);camera.aspect=viewCamera.aspect=width/height;camera.fov=verticalFieldOfView(profile.data.settings.fov,camera.aspect);viewCamera.fov=verticalFieldOfView(SURVIVOR.weaponFov,viewCamera.aspect);camera.updateProjectionMatrix();viewCamera.updateProjectionMatrix();const scope=$('#scope');if(scope.width!==width)scope.width=width;if(scope.height!==height)scope.height=height;}
resize();
new ResizeObserver(resize).observe($('#app'));

// A small still keeps the lobby responsive while the player chooses a venue.
const lobbyArt={Motel:'SundownNight',Ferry:'BlackwaterNight',Mall:'PalmCourtNoon',Nature:'TimberlineSky',Inbetween:'Inbetween',Vertigo:'Vertigo',TerminalZero:'TerminalZero'};
function selectLobbyVenue(config){
 const app=$('#app'),art=TEXTURES[lobbyArt[config.venue]];
 if(art)app.style.setProperty('--lobby-art',`url("${new URL(art,document.baseURI).href}")`);
 app.classList.toggle('lightweight-lobby',!previewEnabled||!previewConfig);
 if(previewEnabled)preview(config);
}
async function preview(config={}){
 if(!graphicsReady||!loaded||!previewEnabled||starting||game&&game.state!=='ended')return;
 const venue=VENUES[config.venue]?config.venue:(profile.data.settings.venue||'TerminalZero');
 const seed=String(config.seed||'LAST-VACANCY');
 previewAbort?.abort();const request=++previewRequest;
 if(previewConfig?.venue===venue&&previewConfig.seed===seed){previewAbort=null;return;}
 const abort=previewAbort=new AbortController();
 try{
  const nativeData=await generateNativeWorldAsync({venue,size:0,seed,worldVersion:venue==='TerminalZero'?5:4},{signal:abort.signal});
  if(abort.signal.aborted||request!==previewRequest||starting||game&&game.state!=='ended')return;
  const wallWeapons=new Set((nativeData.stations||[]).filter(station=>station.kind===3&&WEAPON_BY_ID[station.item]).map(station=>station.item));
  await Promise.all([loadNativeAssetsForVenue(venue,nativeData),...Array.from(wallWeapons,id=>prepareWeaponArt(id))]);
  if(abort.signal.aborted||request!==previewRequest||starting)return;
  clearWorld();world=new NativeWorld(scene,{venue,size:0,seed,nativeData});previewConfig={venue,seed};
  $('#app').classList.remove('lightweight-lobby');
  const room=world.roomAt(world.spawn)||world.rooms[0];
  camera.position.copy(world.spawn).add(new THREE.Vector3(0,1.85,0));camera.rotation.set(-.06,world.spawnYaw??0,0);previewTime=0;
  if(room){camera.position.x+=.2;camera.position.z+=.3;}
  if(vr?.active){vr.place(world.spawn,world.spawnYaw??0);vrPanel?.recenter();}
 }catch(error){if(error.name!=='AbortError'){console.error(error);ui.toast(`The lobby preview could not load: ${error.message}`);}}
 finally{if(previewAbort===abort)previewAbort=null;}
}
function clearWorld(){world?.folds?.dispose();game?.lift?.dispose();game?.metro?.dispose();game?.rangeExhibit?.dispose();if(game)game.rangeExhibit=null;game?.relics?.dispose();game?.machines?.dispose(game);game?.expeditions?.dispose?.();for(const display of game?.machineDisplays?.values()||[]){scene.remove(display);display.userData.dispose?.();}game?.transit?.dispose?.();if(game?.director)game.director.dispose();clearBestiary();for(const a of [effects,drops,specialFields]){for(const e of a)disposeEffect(e);a.length=0;}world?.dispose();world=null;clearGun();}
// Controller mounts predate the venue, so its scene listener misses these meshes.
function lightTrackedEquipment(){
 if(!vr?.active||!world?.fixtureLighting)return;
 world.fixtureLighting.apply(gunPivot);
 world.fixtureLighting.apply(vr.offhandMount);
}
function clearGun(){world?.fixtureLighting?.remove(gunPivot);weaponScope?.dispose();weaponScope=null;if(gunModel){gunPivot.remove(gunModel);gunModel.userData.dispose?.();gunModel=null;}if(knifeModel){gunPivot.remove(knifeModel);knifeModel.userData.dispose?.();knifeModel=null;}if(arms){gunPivot.remove(arms);arms.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});arms=null;}}
function syncWeaponPresentation(){
 const immersive=!!vr?.active;
 const mount=immersive?vr.gunMount:viewScene;
 if(gunPivot.parent!==mount){mount.add(gunPivot);gunPivot.position.set(0,0,0);gunPivot.rotation.set(0,0,0);}
 gunPivot.visible=!immersive||active();
 if(immersive&&arms)arms.visible=false;
 if(!immersive&&weaponScope)weaponScope.lens.visible=false;
}
function fittedFinish(id){const item=profile.equipped(id);return item?{...item,collection:item.caseIndex}:'default';}
function setGun(){if(!game)return;clearGun();const weapon=game.weapons[game.slot];gunModel=createGun(weapon.id,fittedFinish(weapon.id),{packed:weapon.tier>0});attachSight(gunModel,weapon.id,weapon.sight);game.sightPose=sightPose(weapon.id,weapon.sight,gunModel.userData.sightHeight);gunPivot.add(gunModel);knifeModel=createKnife(fittedFinish('Knife'));knifeModel.visible=false;knifeModel.rotation.set(-.7,.2,-.3);knifeModel.position.set(.04,.01,-.06);gunPivot.add(knifeModel);
 arms=new THREE.Group();const sleeveMat=new THREE.MeshStandardMaterial({color:0x323c33,roughness:.95}),skinMat=new THREE.MeshStandardMaterial({color:0xa18e72,roughness:.9});
 for(const [x,y,z,len] of [[.015,-.13,.16,.32],[-.15,-.12,-.12,.4]]){const a=new THREE.Mesh(new THREE.CylinderGeometry(.041,.058,len,7),sleeveMat.clone());a.position.set(x,y-.12,z+.1);a.rotation.x=.95;a.rotation.z=x<0?-.35:.05;arms.add(a);const h=new THREE.Mesh(new THREE.BoxGeometry(.072,.083,.09),skinMat.clone());h.position.set(x,y+.035,z-.025);h.rotation.x=.15;arms.add(h);}sleeveMat.dispose();skinMat.dispose();gunPivot.add(arms);lightTrackedEquipment();game.reloadUntil=0;game.burstLeft=0;game.inspectUntil=0;}
function safeSave(fn){try{return fn();}catch(e){ui.toast(e.message);return null;}}
function yieldLoadingFrame(){
 return new Promise(resolve=>{
  // The session may end during a load; a queued task must still complete.
  if(vr?.active)setTimeout(resolve,24);
  else requestAnimationFrame(resolve);
 });
}
async function start(config,practice=false,practiceGun='Pistol'){
 if(starting)return;
 if(!graphicsReady){ui.modal({title:'3D graphics are unavailable',kicker:'WEBGL REQUIRED',body:'<p>This browser has disabled 3D graphics. Open the game in Safari or Chrome with WebGL available, then reload.</p><p>Your collection and save backup tools remain available here.</p>',buttons:[{label:'Back to lobby',primary:true,onClick:()=>ui.home()}]});return;}
 if(!loaded)return;starting=true;
 const startedImmersive=!!vr?.active;
 const drill=practice&&DUELISTS[config.bossId-1]?{id:config.bossId,enraged:!!config.enraged,hits:0,damage:0,defeated:false}:null;
 const rangeKit=practice&&game?.practice&&game.state!=='ended'&&current()?.id===practiceGun?{weapons:game.weapons.map(g=>g&&{...g}),slot:game.slot}:null;
 let loadStage='artwork',loadDetails={};
 try{
 // A browser may suspend audio until another gesture. World loading can proceed independently.
 sound.unlock().catch(()=>{});
 input.setActive(false);if(game)game.state='loading';
 $('#app').classList.remove('lightweight-lobby');
 previewAbort?.abort();previewRequest++;clearWorld();previewConfig=null;
 const venue=VENUES[config.venue]?config.venue:'TerminalZero',size=clamp(Math.floor(config.size||0),0,3),seed=String(config.seed||Math.floor(Math.random()*900000000+100000000));
 loadDetails={venue,size,seed,facilitySeed:config.facilitySeed};
 ui.loading(.02,'Loading game artwork');
 await yieldLoadingFrame();
 await loadAssets((progress,label)=>ui.loading(.02+progress*.55,label));
 loadStage='generation';
 ui.loading(.60,drill?'Opening the Proving Hall':practice?'Opening the Ordnance Gallery':'Building the original procedural map');
 const nativeData=practice||config.worldVersion===1?null:await generateNativeWorldAsync({venue,size,seed,worldVersion:config.worldVersion??(venue==='TerminalZero'?5:4),facilitySeed:config.facilitySeed});
 loadStage='map-artwork';
 if(nativeData){loadDetails.facilitySeed=nativeData.facilitySeed;loadDetails.nativeSeed=nativeData.nativeSeed;await loadNativeAssetsForVenue(venue,nativeData);}
 if(practice&&!drill)await Promise.all([prepareBestiary('Motel'),prepareBestiary('Ferry')]);
 else await prepareBestiary(drill?'':venue);
 loadStage='scene';
 ui.loading(.82,'Building the scene and collision');await yieldLoadingFrame();
 world=drill?new ProvingHall(scene,{venue,seed}):practice?new GalleryWorld(scene,{venue,seed,range:!config.headquarters,modelFactory:{gun:createGun,knife:createKnife},profile:profile.data}):config.worldVersion===1?new LegacyWorld(scene,{venue,size,seed}):new NativeWorld(scene,{venue,size,seed,nativeData});
 if(world.gallery){ui.loading(.86,'Hanging the original gallery artwork');await world.loadGalleryArt();}
 lastFootstep=-1;hitUntil=0;hudTick=0;saveAt=0;noticeUntil=0;$('#travel-screen').style.opacity='0';
 const position=world.spawn.clone(),mutationSeed=1+Math.floor(Math.random()*2147483645);
 game={state:'playing',practice,venue,size,seed,mutationSeed,position,velocity:new THREE.Vector3(),yaw:world.spawnYaw||0,pitch:0,vertical:0,grounded:true,health:100,points:500,perks:new Set(),weapons:[makeWeapon(practiceGun),null],slot:0,power:false,curse:'',quest:0,questSouls:0,questComplete:false,questTarget:null,time:0,waveWait:practice?Infinity:1,record:newRecord({id:uid(),venue,size,seed}),rng:randomFor(`loot:${venue}:${size}:${seed}`),nextShot:0,reloadUntil:0,reloadStart:0,knifeUntil:0,nextKnife:0,recoil:0,aimBlend:0,bob:0,lastHurt:-10,invulnUntil:0,instaUntil:0,doubleUntil:0,infiniteUntil:0,slowUntil:0,burstLeft:0,nextBurst:0,shotId:0,harvest:0,inspectUntil:0,interaction:null,finishRequested:false,nextGrowl:6,nextCheckpoint:25};
 game.drill=drill;
 game.gallery=!!world.gallery;
 if(game.gallery)refreshGalleryDisplays();
 if(!practice&&world.layout.version===4&&venue==='Inbetween')world.folds=new FoldingArches(world);
 if(!practice&&world.layout.version===4&&venue==='Vertigo')game.lift=new PanoramaLift(scene,world);
 if(rangeKit){game.weapons=rangeKit.weapons;game.slot=rangeKit.slot;}
 game.waveWait=practice?Infinity:1;game.questState=new NativeQuest(world.nativeSeed??seed,venue);game.hasQuest=world.interactables.filter(i=>i.type==='quest').length===3;game.record.nativeSeed=world.nativeSeed;game.record.facilitySeed=world.nativeData?.facilitySeed;game.record.mutationSeed=mutationSeed;game.record.worldVersion=world.layout.version;game.machineSlot=-1;game.weaponInMachine=false;game.machineDisplays=new Map();
 game.buffs={};game.chaseScale=profile.data.settings.chaseSpeed/1.3;
 const tag=(world.nativeSeed>>>24);
 const standardRoute=config.procedural===false || (tag>=0x20&&tag<=0x2d||tag===0x3a)&&tag%2===0;
 game.record.runMode=standardRoute?'standard':profile.data.settings.waveDrafts?'draft':'procedural';
 game.drafts=!practice&&game.record.runMode==='draft';
 if(profile.data.settings.sights[practiceGun])game.weapons[game.slot].sight=profile.data.settings.sights[practiceGun];
 if(!practice&&world.layout.version>=4 && (venue==='Nature'||world.metroPlan)){
  game.survey=new MapSurvey(world);
  game.survey.observe(game.position,world.roomAt(game.position));
 }
 if(world.metroPlan)game.metro=new MetroService(world,scene,game,(key,volume)=>sound.play(key,volume));
 game.machines=new NativeMachines({venue,random:game.rng,spend,giveWeapon,onEvent:machineEvent});
 if(practice){game.points=99999;game.power=true;world.setPower?.(true);for(const gun of game.weapons)if(gun){gun.reserve=9999;gun.mag=weaponStats(gun,game.perks,game.curse).magazine;}game.health=100;}
 game.director=new EnemyDirector(scene,world,{onPlayerHit:(amount,ctx)=>hurt(amount,ctx),onKill:(enemy,ctx)=>onKill(enemy,ctx),onWaveStart:n=>{game.record.wave=n;notice(`ROUND ${String(n).padStart(2,'0')}`,3.6);sound.play('Wave',.6);world.shiftMirrors?.(n);checkpoint();},onWaveEnd:completeWave,onEvent:event=>enemyEvent(event),onDrop:drop=>spawnDrop(drop),mutationSeed,practice});
 if(!practice)game.relics=new SurvivalRelics(world,{makeArt:(gift,position)=>createRelicArt(scene,gift,position),
  onCollect:gift=>{notice(`${gift.label.toUpperCase()} · ${gift.effect}`,3);sound.play('Buff',.6);},burst:burstEffect,beam});
 game.expeditions=new NativeExpeditions(world,{scene,notice,sound:id=>sound.play(id,.65),claimWeapon:giveWeapon,onEvent:(kind,id)=>{(game.record.events??=[]).push({kind,id,at:game.time});if(kind==='QuestComplete')game.record.questComplete=true;}});
 if(vr?.active)vr.place(position,game.yaw);
 setGun();ui.loaded();ui.hide();$('#hud').classList.remove('hidden');$('#touch-controls').classList.toggle('hidden',!input.touch);input.setActive(true);camera.rotation.set(0,game.yaw,0);camera.position.copy(position).add(new THREE.Vector3(0,SURVIVOR.eye,0));
 if(!practice)safeSave(()=>profile.settings({venue,size}));resize();
 sound.play('MenuConfirm',.7);sound.ambience(venue==='Nature'?'ambient':'');
 if(drill){
  game.director.spawn('boss',world.bossSpawn,{practice:true,species:drill.id,enraged:drill.enraged,wave:18});
  notice('PROVING HALL · '+DUELISTS[drill.id-1][0].toUpperCase()+' · '+(drill.enraged?'ENRAGED':'NORMAL'),4);
 }else if(practice){spawnPracticeTargets();notice('FIRING RANGE · NO CAREER REWARDS',5);}else notice(input.touch&&!vr?.active?'DRAG RIGHT TO LOOK · LEFT STICK TO MOVE':'SURVIVE THE NIGHT · FIND THE POWER',4.7);
 if(startedImmersive&&(!vr?.active||!vr.tracked||vr.session?.visibilityState==='hidden'||vr.session?.visibilityState==='visible-blurred'))pause();
 else if(!input.touch&&!vr?.active)renderer.domElement.requestPointerLock?.()?.catch?.(()=>notice('CLICK THE GAME TO CAPTURE YOUR MOUSE',3));
 }catch(error){
  // Keep the failed stage and original cause available for device diagnostics.
  // Artwork downloads happen before generation and should not blame the map.
  lastLoadFailure={stage:loadStage,...loadDetails,message:error?.message||String(error),name:error?.name||'Error',stack:error?.stack?.slice(0,4000),cause:error?.cause?.message,at:new Date().toISOString()};
  console.error('Last Vacancy loading failure',lastLoadFailure,error);
  clearWorld();game=null;ui.loaded();ui.home();
  const subject=loadStage==='artwork'?'The game artwork':loadStage==='map-artwork'?'The map artwork':'The map';
  ui.toast(`${subject} could not load: ${lastLoadFailure.message}`);
 }
 finally{starting=false;resetFrameTime();}
}
function startPractice(id='Pistol',bossId=0,enraged=false){
 return start({venue:profile.data.settings.venue||'TerminalZero',size:0,seed:bossId?'PROVING-HALL':'FIRING-RANGE',bossId,enraged},true,WEAPON_BY_ID[id]?id:'Pistol');
}
function startHeadquarters(){
 if(game?.gallery&&game.state!=='ended'){
  game.position.set(-2,0,-1.8);game.yaw=world.headquartersYaw??0;game.pitch=0;game.velocity.set(0,0,0);
  if(vr?.active)vr.place(game.position,game.yaw);
  refreshGalleryDisplays();resume();return;
 }
 return start({venue:profile.data.settings.venue||'TerminalZero',size:0,seed:'ORDNANCE-GALLERY',headquarters:true},true);
}
function refreshGalleryDisplays(){
 if(!world?.gallery)return;
 const p=profile.data;
 world.refreshDisplays({theme:p.settings.hq,stands:p.gallery.stands,items:p.gallery.items.map(id=>p.items.find(item=>item.id===id)),career:p,cases:p.cases});
}
async function exhibitInRange(metadata,model,{requestedImmersive=!!vr?.active}={}){
 let installed=false;
 try{
  if(!game?.practice||game.drill||game.state==='ended')await startPractice();
  if(!game?.practice||game.drill||!world||game.state==='ended')return;
  const next=world.setExhibit?world.setExhibit(model,metadata.label):installRangeExhibit(scene,world,game,model,metadata.label);
  installed=true;
  game.rangeExhibit?.dispose();game.rangeExhibit=next;
  if(world.gallery){
   game.position.set(12.6,0,-6.5);game.velocity.set(0,0,0);game.vertical=0;game.grounded=true;
   game.yaw=-Math.atan2(.6,4.5);game.pitch=Math.atan2(1.62-SURVIVOR.eye,Math.hypot(.6,4.5));
   if(vr?.active)vr.place(game.position,game.yaw);
  }
  const interrupted=requestedImmersive&&(!vr?.active||!vr.tracked||vr.session?.visibilityState==='hidden'||vr.session?.visibilityState==='visible-blurred');
  if(interrupted){if(active())pause();}
  else if(!active())resume();
  notice(metadata.label+' · RANGE EXHIBIT',4);
 }finally{if(!installed)model.userData.dispose?.();}
}
function spawnPracticeTargets(){
 if(!game?.practice)return;
 if(world.gallery){game.gallerySeats=world.specimens.map(specimen=>({...specimen,enemy:null,replaceAt:0}));serviceGalleryTargets();return;}
 const room=world.roomAt(game.position);if(!room)return;
 const forward=new THREE.Vector3(-Math.sin(game.yaw),0,-Math.cos(game.yaw)),right=new THREE.Vector3(Math.cos(game.yaw),0,-Math.sin(game.yaw));
 for(let i=0;i<3;i++){
  let pos=game.position.clone().addScaledVector(forward,4.2+(i%2)*1.2).addScaledVector(right,(i-1)*2);
  if(!world.canMove(pos.x,pos.z,pos.y,.35)){pos=room.center.clone();pos.x+=(i-1)*1.3;pos.y=game.position.y;}
  game.director.spawn(['normal','stalker','carrier'][i],pos,{practice:true,stationary:true,wave:1});
 }
}
function serviceGalleryTargets(){
 for(const seat of game.gallerySeats||[]){
  if(seat.enemy?.alive||game.time<seat.replaceAt||seat.position.distanceTo(game.position)<.9)continue;
  if(!world.canMove(seat.position.x,seat.position.z,seat.position.y,.28,1.74))continue;
  if(game.director.enemies.some(enemy=>enemy!==seat.enemy&&enemy.alive&&enemy.position.distanceTo(seat.position)<.65))continue;
  if(seat.enemy)game.director.remove(seat.enemy);
  seat.enemy=game.director.spawn('normal',seat.position,{practice:true,stationary:seat.stationary,residentId:seat.residentId,wave:seat.wave,patrolBounds:seat.patrolBounds});
  if(seat.enemy)seat.enemy.practiceSeat=seat.index;
 }
}
function active(){return game?.state==='playing';}
function pause(){if(!active())return;game.state='paused';updateInteractionPrompt(null);input.setActive(false);sound.pause();checkpoint();ui.pause({wave:game.record.wave,kills:game.record.kills,venue:game.venue,location:game.gallery?'Ordnance Gallery':game.drill?'The Proving Hall':undefined,seed:game.seed,seconds:game.time,practice:game.practice,gallery:game.gallery,drill:game.drill,weaponId:game.weapons[game.slot].id});}
function pauseForModal(){if(!game||game.state==='ended')return;game.state='paused';updateInteractionPrompt(null);input.setActive(false);}
function resume(){if(!game||game.state==='ended')return;refreshGalleryDisplays();resetFrameTime();game.state='playing';ui.hide();sound.resume();input.setActive(true);if(!input.touch&&!vr?.active)renderer.domElement.requestPointerLock?.()?.catch?.(()=>notice('CLICK THE GAME TO CAPTURE YOUR MOUSE',3));}
function endRun(reason='death'){
 if(!game||game.state==='ended'||game.finishRequested)return;
 game.finishRequested=true;game.state='ended';updateInteractionPrompt(null);input.setActive(false);$('#hud').classList.add('hidden');$('#touch-controls').classList.add('hidden');game.record.reason=reason;game.record.seconds=Math.floor(game.time);sound.resume();
 if(game.practice){ui.home();preview({venue:profile.data.settings.venue});return;}
 const result=safeSave(()=>profile.finish(game.record));
 if(result)ui.results(result);else{game.finishRequested=false;ui.modal({title:'Your run is ready to save',body:'The browser could not write your progress. Export your existing profile from Settings, free some space, then retry.',buttons:[{label:'Retry saving',primary:true,onClick:()=>{game.state='paused';endRun(reason);}}]});}
}
function checkpoint(){if(!game||game.practice||game.state==='ended')return;game.record.seconds=Math.floor(game.time);try{profile.checkpoint(game.record);}catch(e){if(game.time-saveAt>30){saveAt=game.time;ui.toast(e.message);}}}
function applySettings(settings){
 safeSave(()=>profile.settings(settings));
 if(game){
  game.chaseScale=profile.data.settings.chaseSpeed/1.3;
  if(settings.sights){
   for(const gun of game.weapons){
    const choice=gun&&profile.data.settings.sights[gun.id];
    if(!choice||choice===gun.sight)continue;
    gun.sight=choice;
    if(gun===current()&&gunModel&&game.state!=='ended'){weaponScope?.dispose();weaponScope=null;attachSight(gunModel,gun.id,choice);game.sightPose=sightPose(gun.id,choice,gunModel.userData.sightHeight);}
   }
  }
 }
 Object.assign(sound.settings,profile.data.settings);sound.setVolume(profile.data.settings.sound);
 if(sound.ambientGain)sound.ambientGain.gain.value=profile.data.settings.music;
 resize();
}
function notice(text,seconds=3){$('#notice').textContent=text;$('#notice').classList.add('show');noticeUntil=(game?.time??previewTime)+seconds;}
function fullscreen(){if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>{});}

function readWeaponRay(){return weaponPointer.read(vr,camera,world,game.time,combatRay);}
function completeWave(n){
 game.record.completedWaves=n;
 checkpoint();
 if(!game.drafts){game.waveWait=5;notice(`ROUND ${n} CLEARED · NEXT ROUND IN 5`,4);return;}
 game.draftOffer=offerBuffs(game.rng);
 game.waveWait=Infinity;pauseForModal();
 ui.waveDraft(game.draftOffer,chooseWaveBuff);
}
function chooseWaveBuff(id){
 if(!game?.draftOffer || !takeBuff(game,id,stats().magazine))return;
 game.waveWait=3;resume();notice(WAVE_BUFFS[id][0].toUpperCase()+' · NEXT ROUND IN 3',3);
}
addEventListener('keydown',e=>{
 if(game?.draftOffer && /^[123]$/.test(e.key) && !e.repeat){e.preventDefault();chooseWaveBuff(game.draftOffer[Number(e.key)-1]);}
});
function current(){return game.weapons[game.slot];}
function stats(){const spec=weaponStats(current(),game.perks,game.curse);spec.damage*=1+.13*(game.buffs?.Heavy||0);return spec;}
function trigger(){if(!active())return;game.inspectUntil=0;shoot();}
function shoot(burst=false){
 if(!active()||game.health<=0||game.weaponInMachine||game.time<game.nextShot||game.time<game.knifeUntil||game.reloadUntil>game.time)return;
 if(!readWeaponRay())return;
 const gun=current(),spec=stats();
 if(gun.mag<=0&&game.time>=game.infiniteUntil){if(game.time>game.nextShot){sound.play('Empty',.4);game.nextShot=game.time+.2;}reload();return;}
 if(game.burstLeft&&!burst)return;
 if(game.time>=game.infiniteUntil)gun.mag--;gun.shots++;game.shotId++;game.nextShot=game.time+(burst?.075:spec.interval);game.recoil=Math.min(.14,game.recoil+.032*spec.recoil);if(!vr.active)game.pitch=clamp(game.pitch-.005*spec.recoil,-1.35,1.35);game.inspectUntil=0;
 if(spec.burst>1&&!burst){game.burstLeft=spec.burst-1;game.nextBurst=game.time+.075;game.burstNext=game.time+spec.interval;game.nextShot=game.nextBurst;}
 const origin=combatRay.origin.clone();direction.copy(combatRay.direction);
 const pulse=['Magnum','Marksman'].includes(gun.id)||gun.shots%(spec.automatic?(gun.id==='Drum'?7:5):spec.pellets>1?2:3)===0||gun.mag===0;
 let didHit=false;const context={weaponId:gun.id,element:gun.evolution,tier:gun.tier,shotId:game.shotId,procShot:gun.shots,pellets:spec.pellets,automatic:spec.automatic,pulse,instaKill:game.time<game.instaUntil};
 for(let pellet=0;pellet<spec.pellets;pellet++){
  const dir=direction.clone();if(pellet>0&&spec.spread){const cone=THREE.MathUtils.degToRad(spec.spread),azimuth=game.rng()*Math.PI*2,cos=1-game.rng()*(1-Math.cos(cone)),sin=Math.sqrt(1-cos*cos);const side=new THREE.Vector3().crossVectors(direction,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(side,direction);dir.multiplyScalar(cos).addScaledVector(side,Math.cos(azimuth)*sin).addScaledVector(up,Math.sin(azimuth)*sin);}
  const wallDistance=Math.min(120,world.raycastDistance?.(origin,dir,120)??120),hits=game.director.raycast(origin,dir,wallDistance,true);
  const maxBodies=spec.maxBodies+(gun.evolution==='Kinetic'?gun.tier+1:0);let damage=spec.damage;
  const end=hits[0]?.point.clone()||origin.clone().addScaledVector(dir,wallDistance);
  for(const hit of hits.slice(0,maxBodies)){
   if(game.buffs?.Stagger&&gun.mag===0&&game.time>=game.infiniteUntil)game.director.stun(hit.enemy,Math.min(3,1+.3*game.buffs?.Stagger));
   const dealt=game.director.damage(hit.enemy,damage,{...context,headshot:hit.headshot,region:hit.region,point:hit.point});
   if(dealt.hit){didHit=true;damage*=gun.evolution==='Kinetic'&&gun.tier?(.88+.05*gun.tier):spec.retainedDamage;applyWonder(gun,spec,hit,end,context);}
  }
  const plate=world.hitTarget?.(origin,dir,wallDistance+.025);
  if(plate&&hits.length<maxBodies){world.strikeTarget(plate,game.time);didHit=true;sound.play('ImpactHard',.3);}
  if(!hits.length&&spec.kind!=='bullet')applyWonder(gun,spec,null,end,context);
  if(pellet===0||spec.pellets<3){
   const from=origin.clone();
   if(vr.active){
    const barrelLength=Math.max(0,-gunModel.userData.muzzlePosition.z);
    from.addScaledVector(dir,Math.min(end.distanceTo(origin),barrelLength));
   }else from.addScaledVector(dir,.5).add(new THREE.Vector3(.1,-.13,0));
   beam(from,end,spec.kind==='bullet'?0xf6ce88:weaponColor(gun.id),spec.kind==='bullet'?.045:.14,spec.kind==='bullet'?.018:.045);
  }
 }
 if(didHit){game.points+=10*(game.time<game.doubleUntil?2:1);hitUntil=game.time+.12;}
 sound.play(gun.tier?`${spec.shot}Pack`:spec.shot,.55,.97+visualRandom()*.06);
 if(gun.mag===0&&gun.reserve>0)game.autoReloadAt=game.time+SURVIVOR.autoReloadDelay;
}
function weaponColor(id){return {Plasma:0x76ef9b,Blade:0x81e8ff,Relay:0x63c5ff,Singularity:0xb88cff,Rewind:0xb69cfa,Hijacker:0x69e9d4,Horizon:0xf2b1f2,Architect:0x8addec,Harvester:0xbdde6a,Fracture:0xd1a6fa,RealityFracture:0xd49ae6,GravityBreaker:0x9acbe5,Railstorm:0x7cdde4,PatientZero:0xb7d16b}[id]||0xeeb97b;}
function applyWonder(gun,spec,hit,point,ctx){
 const d=game.director,e=hit?.enemy,t=gun.tier;
 if(spec.kind==='bullet')return;
 if(gun.id==='Plasma') {d.damageRadius(point,1.35+t*.15,spec.damage*.5,{...ctx,chainDepth:1,excludeEnemy:e});burstEffect(point,0x83de95,.5);}
 if(gun.id==='Relay'||gun.id==='Railstorm'){const n=d.enemies.filter(n=>n.alive&&n!==e&&n.position.distanceTo(point)<(gun.id==='Railstorm'?4.5:3.2)).slice(0,2+t);for(const target of n){const chest=target.position.clone().add(new THREE.Vector3(0,1,0)),delta=chest.clone().sub(point),distance=delta.length();if(world.raycastDistance(point,delta.normalize(),distance)<distance-.05)continue;d.damage(target,spec.damage*.55,{...ctx,chainDepth:1});beam(point,chest,0x86e3fa,.2,.025);}}
 if(gun.id==='Singularity')specialField('gravity',point,{radius:3.3+t*.5,duration:3+t*.5,damage:spec.damage*.14,ctx});
 if(gun.id==='Rewind'&&e)d.rewind(e,2.4+t*.4);
 if(gun.id==='Hijacker'&&e)d.convert(e,4+t);
 if(gun.id==='Horizon'){burstEffect(point,0xfac6f4,1.2);d.damageRadius(point,2.1,spec.damage*.5,{...ctx,chainDepth:1,excludeEnemy:e});}
 if(gun.id==='Architect')specialField('barrier',point,{radius:1.9+t*.2,duration:4+t,damage:spec.damage*.15,ctx});
 if(gun.id==='Harvester'){game.harvest++;if(game.harvest>=3){game.harvest=0;d.damageRadius(point,4,spec.damage*1.4,{...ctx,chainDepth:1});burstEffect(point,0xc6dd73,2);}}
 if(gun.id==='Fracture'||gun.id==='RealityFracture')specialField('fracture',point,{radius:2.2+t*.25,duration:3.1+t*.3,damage:spec.damage*.28,rewind:gun.id==='RealityFracture',ctx});
 if(gun.id==='GravityBreaker'){specialField('lift',point,{radius:2.6+t*.4,duration:1.6,damage:spec.damage*.65,ctx});}
 if(gun.id==='PatientZero'){specialField('spore',point,{radius:2.4+t*.3,duration:4+t*.4,damage:spec.damage*.23,ctx});if(e?.alive){e.burnUntil=d.time+4;e.burnDamage=spec.damage*.2;e.nextBurn=d.time+.6;e.burnContext=ctx;}}
}
function reload(){if(!active()||game.health<=0||game.weaponInMachine||game.time<game.infiniteUntil||game.reloadUntil>game.time||game.time<game.knifeUntil)return;const gun=current(),s=stats();if(gun.mag>=s.magazine||gun.reserve<=0)return;game.reloadStart=game.time;game.reloadUntil=game.time+s.reload;game.magazineSeated=false;game.burstLeft=0;game.inspectUntil=0;sound.play(s.reload>2?'ReloadLong':'Reload',.6);}
function switchWeapon(slot){if(!active()||game.health<=0||game.time<game.knifeUntil)return;const next=slot??(1-game.slot);if(!game.weapons[next]||next===game.slot||game.machines?.blocksSlot(game,next))return;game.slot=next;game.weaponInMachine=false;setGun();sound.play('KnifeDraw',.25);game.nextShot=game.time+.2;}
function giveWeapon(id){
 if(!WEAPON_BY_ID[id]||game.health<=0||game.weaponInMachine)return false;
 const ownIndex=game.weapons.findIndex(weapon=>weapon?.id===id);
 if(ownIndex>=0){const own=game.weapons[ownIndex],capacity=weaponStats(own,game.perks,game.curse).magazine;own.reserve=Math.min(9999,own.reserve+capacity*(ownIndex===game.slot?3:2)+3*(game.buffs?.Reserves||0));notice(`${WEAPON_BY_ID[id].name.toUpperCase()} · RESERVE AMMO`,2);return true;}
 const slot=game.weapons[1]?game.slot:1;game.weapons[slot]=makeWeapon(id,game.rng);game.weapons[slot].reserve=WEAPON_BY_ID[id].magazine*5+10*(game.buffs?.Reserves||0);if(profile.data.settings.sights[id])game.weapons[slot].sight=profile.data.settings.sights[id];game.slot=slot;setGun();sound.play('Buy',.65);notice(WEAPON_BY_ID[id].name.toUpperCase(),2.5);return true;
}
function machineEvent(event){
 const item=event.item;item.machineState=event.state;
 if(event.type.endsWith('-started')){item.active=true;sound.play(item.type==='pack'?'PackJingle':'BoxJingle',.65);notice(item.type==='pack'?'UPGRADING · COLLECT YOUR WEAPON':'MYSTERY BOX · ROLLING',2);}
 if(event.type.endsWith('-ready')){
  if(!item.nativeArt){const previous=game.machineDisplays.get(item.id);if(previous){scene.remove(previous);previous.userData.dispose?.();}const display=createGun(event.weaponId,fittedFinish(event.weaponId));display.position.copy(item.stationPosition||item.pos).add(new THREE.Vector3(0,1.3,0));display.rotation.y=item.model?.rotation.y||0;scene.add(display);game.machineDisplays.set(item.id,display);}
  notice(item.type==='pack'?'YOUR UPGRADED WEAPON IS READY':WEAPON_BY_ID[event.weaponId].name.toUpperCase(),2.5);
 }
 if(['box-collected','box-expired','pack-returned'].includes(event.type)){
  item.active=false;item.machineState=null;const display=game.machineDisplays.get(item.id);if(display){scene.remove(display);display.userData.dispose?.();game.machineDisplays.delete(item.id);}
  if(event.type==='pack-returned'){if(event.slot===game.slot)setGun();notice(`${WEAPON_BY_ID[event.weaponId].upgradedName.toUpperCase()} · TIER ${event.weapon.tier}`,3);sound.play('Upgrade',.6);}
 }
}

function knife(){
 if(!active()||game.health<=0||game.time<game.nextKnife)return;
 game.nextKnife=game.time+SURVIVOR.knifeLock;game.knifeUntil=game.time+SURVIVOR.knifeDuration;game.knifeContactAt=game.time+SURVIVOR.knifeContact;game.reloadUntil=0;game.burstLeft=0;game.inspectUntil=0;sound.play('KnifeDraw',.6);
}
function resolveKnife(){
 game.knifeContactAt=0;if(game.health<=0)return;
 if(!readWeaponRay())return;
 const hit=game.director.meleeRaycast(combatRay.origin,combatRay.direction,SURVIVOR.knifeReach,SURVIVOR.knifeRadius);
 if(hit){const result=game.director.damage(hit.enemy,SURVIVOR.knifeDamage,{weaponId:'Knife',kind:'melee',headshot:hit.headshot,region:hit.region,point:hit.point,instaKill:game.time<game.instaUntil});if(result.hit){game.points+=(hit.enemy.alive?10:40)*(game.time<game.doubleUntil?2:1);hitUntil=game.time+.15;sound.play('KnifeFlesh',.65);}}
 else {
  const distance=world.raycastDistance(combatRay.origin,combatRay.direction,SURVIVOR.knifeReach);
  const plate=world.hitTarget?.(combatRay.origin,combatRay.direction,distance+.025);
  if(plate){world.strikeTarget(plate,game.time);hitUntil=game.time+.15;sound.play('ImpactHard',.3);}
 }

}
function jump(){if(active()&&game.health>0&&!game.transit?.riding&&game.grounded){game.vertical=SURVIVOR.jump*(game.chaseScale??1);game.grounded=false;}}
function inspectWeapon(){if(active()&&game.reloadUntil<=game.time)game.inspectUntil=game.time+2.4;}
function hurt(amount,context){
 if(active()&&game.drill&&context?.enemy===game.director.boss){
  game.drill.hits++;game.drill.damage+=amount;game.lastHurt=game.time;game.hurtStrength=.24;
  sound.play('ZombieStrike_1',.3);return;
 }
 if(!active()||game.practice||game.health<=0||game.revivingUntil||game.time<game.invulnUntil)return;
 amount=game.relics.guard(amount,game);
 if(amount<=0)return;
 game.health=Math.max(0,game.health-amount);game.lastHurt=game.time;game.hurtStrength=Math.min(.85,.25+amount/100);sound.play('ZombieStrike_1',.45);
 if(game.health>0)return;
 if(game.curse==='Second Life'){game.curse='Spent Pact';game.points=0;game.health=maxHealth(game.perks)*.5;notice('THE PACT HAS BEEN PAID',3);return;}
 game.reloadUntil=0;game.burstLeft=0;game.knifeContactAt=0;game.velocity.set(0,0,0);
 if(game.perks.has('Revive')){game.perks.delete('Revive');game.revivingUntil=game.time+2;notice('SECOND WIND · REVIVING',2);}
 else endRun('death');
}
function onKill(enemy,context={}){
 if(!game||game.state==='ended'||context.credited===false)return;
 if(game.drill){
  game.drill.defeated=true;game.drill.finishedAt=game.time;
  notice(enemy.name.toUpperCase()+' DEFEATED',4);return;
 }
 if(game.gallery){game.practiceKills=(game.practiceKills||0)+1;const seat=game.gallerySeats?.[enemy.practiceSeat];if(seat)seat.replaceAt=game.time+2.4;return;}
 if(game.practice){const runId=game.record.id;setTimeout(()=>{if(active()&&game.practice&&game.record.id===runId)game.director.spawn(enemy.type,enemy.position,{practice:true,stationary:true});},1800);return;}
 game.relics.creditedKill(game,enemy);
 recordKill(game.record,enemy,context);game.points+=(90+(enemy.stunUntil>game.time?45*(game.buffs?.Bounty||0):0))*(game.time<game.doubleUntil?2:1);
 if(game.health>0&&game.buffs?.Leech)game.health=Math.min(maxHealth(game.perks,game.curse),game.health+8*game.buffs?.Leech);sound.play('ZombieDeath_1',.16,.85+visualRandom()*.3);
 const relay=world.interactables.find(i=>i.type==='quest'&&i.questIndex===2);
 if(relay&&game.questState.recordKill({distance:Math.hypot(enemy.position.x-relay.pos.x,enemy.position.z-relay.pos.z),sameRoom:world.roomAt(enemy.position)?.id===relay.roomId})&&game.questState.charge===4)notice('CELL CHARGED · DISCHARGE THE SERVICE RELAY',4);
 const rewardGiven=context.bossReward&&!game.weapons.some(gun=>gun?.id===context.bossReward)&&giveWeapon(context.bossReward);
 if(context.boss&&!rewardGiven)game.points+=650;
 if(context.boss)notice('BOSS DEFEATED · COSMETIC MILESTONE EARNED',4);
}
function enemyEvent(event){if(!game)return;if(event.sound)sound.play(event.sound,event.volume??.51,event.pitch);if(event.text)notice(event.text,event.type==='boss'?4:2.5);if(event.type==='enemy-hit'){hitUntil=game.time+.12;if(event.headshot)sound.play('KnifeSever',.13);}if(event.type==='stalker-spawn')sound.play('ZombieHunt_2',.35,.8);if(event.type==='carrier-spawn')sound.play('ZombieClose_Growl',.3,.7);}

function findInteraction(){
 if(!readWeaponRay())return null;
 const origin=combatRay.origin, direction=combatRay.direction;let best=null,score=-10;
 // Rescue-line handles are selected before stations, using the source's
 // generous near-handle focus and vertical footing check, without a wall trace.
 let zipline=null,zipDistance=2.4;
 for(const item of world.interactables){if(item.type!=='zipline'||!world.rooms[item.roomId]?.opened)continue;const to=focusDelta.subVectors(item.usePosition,origin),distance=to.length();if(distance>zipDistance||Math.abs((vr.active?game.position.y:origin.y-1.55)-item.pos.y)>1)continue;if(distance>1.04&&to.divideScalar(distance).dot(direction)<.32)continue;zipline=item;zipDistance=distance;}
 if(zipline)return zipline;
 for(const item of world.interactables){
  if(item.type==='zipline')continue;
  if(item.type==='door'){if(item.opened||!world.rooms[item.a].opened&&!world.rooms[item.b].opened)continue;}else if(!world.rooms[item.roomId].opened)continue;
  const to=focusDelta.subVectors(item.usePosition||item.pos,origin);
  if(!item.usePosition)to.y+=1.12;
  if(item.type==='door'&&item.door.width>3){
   const across=focusAcross.set(1,0,0).applyQuaternion(item.door.quaternion);
   to.addScaledVector(across,clamp(-to.dot(across),-item.door.width/2+.12,item.door.width/2-.12));
  }
  const distance=to.length();if(distance>2.45||distance<.01)continue;
  const ray=to.divideScalar(distance),aim=ray.dot(direction);if(aim<.56||aim<.69&&distance>1.15)continue;
  const quality=aim-distance/8.2;if(quality<=score)continue;
  if(world.raycastDistance(origin,ray,distance,new Set(item.colliders||[]))<distance-(item.type==='door'?.16:.06))continue;
  score=quality;best=item;
 }
 if(best?.type==='door'){const here=world.roomAt(game.position),other=best.a===here?.id?best.b:best.a;best.label=`Open ${world.rooms[other].name}`;}
 return best;
}
const focusDelta=new THREE.Vector3(),focusAcross=new THREE.Vector3();
function interactionText(i){
 if(game.lift?.stops.has(i))return game.lift.prompt(i,game.power);
 if(game.expeditions?.handles(i))return game.expeditions.prompt(i,game,game.time);
 if(i.type==='zipline')return ziplinePrompt(world,i);
 if(i.type==='box'||i.type==='pack')return game.machines.prompt(i,game);
 if(i.type==='door')return `${i.label} · ${i.cost.toLocaleString()} points`;
 if(i.type==='weapon'&&game.weapons.some(gun=>gun?.id===i.weaponId))return `Restock ${WEAPON_BY_ID[i.weaponId].name} ammo · ${Math.floor(i.cost/3).toLocaleString()} points`;
 if(i.type==='power')return game.power?'Power restored':i.label;
 if(i.type==='pack')return current().tier>=3?'Weapon fully evolved':`${current().tier?'Evolve':'Pack-a-Punch'} ${WEAPON_BY_ID[current().id].name} · ${packPrice(current()).toLocaleString()}`;
 if(i.type==='perk'){const p=PERKS.find(p=>p.id===i.perkId);return game.perks.has(i.perkId)?`${p.name} · active`:`${p.name} · ${p.cost.toLocaleString()}`;}
 if(i.type==='transit')return (i.readyAt||0)>game.time?`${i.label} · ${Math.ceil(i.readyAt-game.time)}s until departure`:i.target?`${i.label} → ${world.rooms[i.targetRoom]?.address}`:`${i.label} · open another stop`;
 if(i.type==='trap'&&i.cooldown>0)return `${i.label} · ${Math.ceil(i.cooldown)}s cooldown`;
 if(i.type==='quest')return game.questState.prompt(i.questIndex,{power:game.power});
 if(i.type==='anchor')return world.anchored?'Reality anchored':`${i.label} · ${i.cost}`;
 return `${i.label}${i.cost?` · ${i.cost.toLocaleString()} points`:''}`;
}
function updateInteractionPrompt(item){
 const onPhone=input.touch&&!vr?.active;
 let offer=onPhone?item:null;
 if(offer){
  const machine=item.type==='box'||item.type==='pack'?game.machines.state(item):null;
  const waiting=machine&&game.time<machine.readyAt||item.type==='trap'&&item.cooldown>0||item.type==='transit'&&game.time<item.readyAt;
  const completed=item.type==='power'&&game.power||item.type==='perk'&&game.perks.has(item.perkId)||item.type==='anchor'&&world.anchored;
  if(waiting||completed)offer=null;
 }
 const label=item?interactionText(item):'';
 if(offer&&contextAction.textContent!==label)contextAction.textContent=label;
 if(offer!==touchOffer)contextAction.classList.toggle('hidden',!offer);
 touchOffer=offer;
 const showHint=!!item&&!onPhone;
 interactionPrompt.classList.toggle('hidden',!showHint);
 if(showHint){
  const key=vr?.active?'A':'E';
  const hint=key+' '+label;
  if(interactionPrompt.dataset.hint!==hint){
   interactionPrompt.dataset.hint=hint;
   interactionPrompt.innerHTML=`<kbd>${key}</kbd>${esc(label)}`;
  }
 }
}
function spend(amount){if(game.practice)return true;if(game.points<amount){notice(`NEED ${(amount-game.points).toLocaleString()} MORE POINTS`,2);sound.play('Empty',.35);return false;}game.points-=amount;return true;}
function needsPower(i){return i.type==='pack'||i.type==='perk'&&i.perkId!=='Revive'||i.type==='transit'&&i.requiresPower;}
function interact(expected){
 if(!active()||game.health<=0||game.transit)return;
 const i=findInteraction();if(!i||expected&&expected!==i)return;
 if(i.type==='gallery-weapon'){
  const index=game.weapons.findIndex(gun=>gun?.id===i.weaponId);
  if(index>=0)switchWeapon(index);else giveWeapon(i.weaponId);
  current().reserve=9999;current().mag=stats().magazine;notice(WEAPON_BY_ID[i.weaponId].name.toUpperCase()+' · RANGE LOADOUT',2.5);return;
 }
 if(i.type==='gallery-console'){
  pause();const back=()=>ui.pause(ui.pauseSummary);
  if(i.action==='Cases')ui.collection('cases');
  else if(i.action==='Ledger')ui.career();
  else if(i.action==='Loadout')ui.settings(back);
  else if(i.action==='Customize')showCurator(ui,0,back);
  else if(i.action==='BossPractice')ui.bossPractice(current().id,false,back);
  else if(i.action==='ModelLibrary')showLibrary(ui,undefined,0,back);
  else if(/^Exhibit[0-2]$/.test(i.action)){
   const slot=Number(i.action.slice(-1)),item=profile.data.items.find(item=>item.id===profile.data.gallery.items[slot]);
   if(item)ui.inspectItem(item,back);else showCurator(ui,slot,back);
  }
  return;
 }
 if(i.type==='practice-console'){pause();ui.bossPractice(current().id,game.drill?.enraged,()=>ui.pause(ui.pauseSummary));return;}
 if(game.expeditions?.handles(i)){game.expeditions.interact(i,game,game.time);return;}
 if(i.type==='zipline'){if(!canBoardZipline(world,i,game)){notice(ziplinePrompt(world,i),2.5);return;}game.transit=new NativeZiplineRide(scene,world,i,game,game.time);sound.play(game.transit.departureSound,game.transit.departureVolume,game.transit.departurePitch);return;}
 if(needsPower(i)&&!game.power){notice('RESTORE THE POWER FIRST',2.5);return;}
 if(i.type==='door'){if(spend(i.cost)){if(world.unlock(i.doorId)){sound.play('Door',.55);notice(i.label.replace(/^Open /,'').toUpperCase(),2);}else game.points+=i.cost;}return;}
 if(i.type==='power'){if(!game.power){game.power=true;i.complete=true;i.active=true;i.started=game.time;world.setPower(true);sound.play('Power',.7);notice('POWER RESTORED · MACHINES ONLINE',4);}return;}
 if(i.type==='weapon'){if(game.weaponInMachine){notice('COLLECT YOUR WEAPON FROM PACK-A-PUNCH',2);return;}const own=game.weapons.find(w=>w?.id===i.weaponId),price=own?Math.floor(i.cost/3):i.cost;if(spend(price)){i.started=game.time;if(own){own.reserve=Math.min(9999,own.reserve+WEAPON_BY_ID[own.id].magazine*4+3*(game.buffs?.Reserves||0));sound.play('Buy',.6);notice('RESERVE AMMO RESTOCKED',2);}else giveWeapon(i.weaponId);}return;}
 if(i.type==='box'||i.type==='pack'){const result=game.machines.interact(i,game);if(result.choose)openPack(i,result);else if(result.message)notice(result.message,2.5);return;}
 if(i.type==='perk'){const p=PERKS.find(p=>p.id===i.perkId);if(!p||game.perks.has(p.id))return;if(spend(p.cost)){i.started=game.time;game.perks.add(p.id);if(p.id==='Jug')game.health=maxHealth(game.perks,game.curse);sound.play('Drink',.6);notice(`${p.name.toUpperCase()} · ${p.description}`,3);}return;}
 if(i.type==='trap'){if(i.cooldown>0)return;if(spend(i.cost)){const t=world.triggerTrap(i.id);if(t){specialField('trap',t.pos,{radius:t.radius,duration:8,damage:280,ctx:{weaponId:'Trap'},trapType:t.type});sound.play(t.type==='train'?'RailChime':'RelaySnap',.65);notice(`${i.label} · STAY CLEAR`,2.5);}}return;}
 if(i.type==='transit'){
  if(game.lift?.stops.has(i)){
   const result=game.lift.use(i,game,game.time);
   if(result?.ride)game.transit=result.ride;
   if(result)sound.play('Door',.6);
   notice(result?.called?'The panorama car is on its way.':result?.ride?'Riding to '+result.ride.label:game.lift.prompt(i,game.power),2.5);
   return;
  }
  if((i.readyAt||0)>game.time)return;if(!i.destination){notice('OPEN ANOTHER CONNECTED STOP FIRST',2.6);return;}
  game.transit=new TransitRide(scene,world,i,game,game.time);sound.play(game.transit.departureSound,.6);return;
 }
 if(i.type==='anchor'){if(!world.anchored&&spend(i.cost)){world.anchored=true;sound.play('Switch',.6);notice('MIRROR ROUTES ANCHORED FOR THE NEXT SHIFT',3);}return;}
 if(i.type==='quest'){questInteract(i);return;}
 if(i.type==='curse'){openCurse();}
}
const WONDER_BRANCHES={Singularity:['Crushing core','Binary stars','Capture orbit','Slow collapse','Supernova'],Rewind:['Deep rewind','Parallel reels','Long exposure','Stopped clock','Broken second'],Hijacker:['Heavy suggestion','Party line','Long distance','Quiet signal','Final command'],Horizon:['Dense star','Wave front','Endless night','Red giant','Starfall'],Architect:['Tempered glass','Broad shield','Stay of execution','Prism brake','Shatterwall'],Harvester:['Deep tithe','Shared debt','Compound interest','Revoked passage','Liquidation'],Fracture:['Cutting edge','Widening tear','Broken space','Frozen seam','Afterimage'],RealityFracture:['Refraction','Mirror dimension','Infinite echo','Temporal fracture','Collapsed reality'],GravityBreaker:['Counterweight','Tidal lift','Apoapsis','Stasis lock','Terminal velocity'],Railstorm:['Contact shoe','Live junction','Express line','Signal hold','Substation overload'],PatientZero:['Nightshade','Airborne spores','Long incubation','Paralysis','Bloom burst']};
function openPack(item,selection){
 const gun=selection.weapon,cost=selection.cost;pauseForModal();
 const choices=EVOLUTIONS.filter(e=>selection.choices.includes(e.id)),branchName=e=>WONDER_BRANCHES[gun.id]?.[EVOLUTIONS.indexOf(e)]||e.name;
 ui.modal({title:gun.tier?`${WEAPON_BY_ID[gun.id].upgradedName} · Tier ${gun.tier+1}`:'Choose your evolution',kicker:`PACK-A-PUNCH / ${cost.toLocaleString()} POINTS`,body:`<p>${gun.tier?'Deepen the current branch.':'Your first upgrade increases damage and doubles the magazine. Choose a branch for this weapon.'} Collect your weapon from the machine when it is ready.</p><div class="upgrade-options">${choices.map(e=>`<button data-evolution="${e.id}"><strong style="color:${e.color}">${esc(branchName(e))}</strong><small>${esc(e.description)}</small></button>`).join('')}</div>`,buttons:[{label:'Cancel',onClick:resume}],onClose:resume});
 document.querySelectorAll('[data-evolution]').forEach(button=>button.onclick=()=>{const result=game.machines.interact(item,game,{evolution:button.dataset.evolution});if(result.message)notice(result.message,2.5);resume();});
}
function openCurse(){pauseForModal();const choices=[{name:'Glass Heart',desc:'Deal 60% more damage. Maximum health falls by 35%.'},{name:'Heavy Hand',desc:'Deal 40% more damage. Reloads take 65% longer.'},{name:'Second Life',desc:'Survive one fatal blow with half health. Lose all match points when the pact triggers.'}];ui.modal({title:'Make a pact',kicker:'CURSED UPGRADE / 1,500 POINTS',body:`<p>Choose one bargain for this run. Taking another replaces your current pact${game.curse?`: ${esc(game.curse)}`:''}.</p><div class="upgrade-options">${choices.map((c,index)=>`<button data-curse="${index}"><strong>${c.name}</strong><small>${c.desc}</small></button>`).join('')}</div>`,buttons:[{label:'Walk away',onClick:resume}],onClose:resume});document.querySelectorAll('[data-curse]').forEach(b=>b.onclick=()=>{if(spend(1500)){game.curse=choices[+b.dataset.curse].name;game.health=Math.min(game.health,maxHealth(game.perks,game.curse));notice(`${game.curse.toUpperCase()} · PACT ACCEPTED`,3);sound.play('FieldHarvester',.5);}resume();});}
function questInteract(i){
 const panels=world.interactables.filter(t=>t.type==='quest');
 const panelRoom=index=>world.rooms[panels.find(p=>p.questIndex===index)?.roomId]?.name;
 const result=game.questState.interact(i.questIndex,{power:game.power,labels:{input:panelRoom(1),output:panelRoom(2)},claimReward:id=>giveWeapon(id)});
 notice(result.message,result.complete?4:3.5);
 if(result.sound)sound.play(result.sound==='Upgrade'?'PackJingle':result.sound,.6);
 if(result.complete){game.questComplete=true;game.record.questComplete=true;for(const panel of panels)panel.complete=true;if(result.queueBoss)game.director.queueAtlasDuel();checkpoint();}
}
function showMap(){if(!game||game.state==='ended')return;pauseForModal();ui.modal({title:game.gallery?'Ordnance Gallery':game.drill?'The Proving Hall':VENUES[game.venue].name,kicker:game.practice?'PRACTICE / NO CAREER REWARDS':`${SIZE_NAMES[game.size].toUpperCase()} / SEED ${esc(game.seed)}`,body:'<div class="map-modal"><canvas id="full-map" width="900" height="650" aria-label="Map"></canvas></div><div class="map-legend"><span>● You</span><span>Green: open room</span>'+(game.practice?'':'<span>Gold: locked route</span><span>⚡ Power · P Upgrade · ? Mystery box</span>')+'</div>'+(game.gallery?'<p class="small">Headquarters and weapon stations open into the Ballistics Annex and Pursuit Court.</p>':game.practice?'':'<p class="small">Exploration and purchases last for this run. Transit connects stops you have reached.</p>'),buttons:[{label:'Back to game',primary:true,onClick:resume}],onClose:resume});drawMap($('#full-map'),true);}

function disposeEffect(effect){if(effect?.art){effect.art.dispose();return;}if(!effect?.group)return;scene.remove(effect.group);effect.group.traverse(o=>{if(o.isMesh||o.isLine){o.geometry?.dispose();const materials=Array.isArray(o.material)?o.material:[o.material];materials.forEach(m=>m?.dispose());}});}
function beam(from,to,color,life=.12,width=.025){if(effects.length>75)return;const delta=to.clone().sub(from),length=delta.length();if(length<.01)return;const g=new THREE.Mesh(new THREE.CylinderGeometry(width*.4,width,length,5),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.75,depthWrite:false}));g.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());g.position.copy(from).lerp(to,.5);scene.add(g);effects.push({group:g,born:game.time,life,kind:'beam'});}
function burstEffect(pos,color,size=.7){if(effects.length>65)return;const group=new THREE.Group();group.position.copy(pos);for(let i=0;i<7;i++){const p=new THREE.Mesh(new THREE.IcosahedronGeometry(.055,0),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.8}));p.userData.velocity=new THREE.Vector3((visualRandom()-.5)*size,visualRandom()*size,(visualRandom()-.5)*size);group.add(p);}scene.add(group);effects.push({group,born:game.time,life:.45,kind:'burst'});}
function specialField(kind,pos,options){
 if(specialFields.filter(f=>f.kind===kind).length>=3){const index=specialFields.findIndex(f=>f.kind===kind);disposeEffect(specialFields[index]);specialFields.splice(index,1);}
 const p=pos.clone(),floor=world.groundY(p.x,p.z,p.y);if(Number.isFinite(floor))p.y=floor;const g=new THREE.Group();g.position.copy(p);const color={gravity:0xb19be7,fracture:0xc3a7ec,barrier:0x88d6e6,lift:0x8cbee3,spore:0xb4d779,trap:0xe4b66b}[kind];
 const ring=new THREE.Mesh(new THREE.RingGeometry(options.radius*.94,options.radius,32),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.6,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.035;g.add(ring);
 if(kind==='barrier'){const wall=new THREE.Mesh(new THREE.BoxGeometry(options.radius*1.5,1.9,.11),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.35,depthWrite:false}));wall.position.y=.95;wall.rotation.y=game.yaw;g.add(wall);}
 else{const orb=new THREE.Mesh(new THREE.IcosahedronGeometry(kind==='gravity'?.32:.18,1),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.7,wireframe:kind!=='gravity'}));orb.position.y=1;g.add(orb);}
 scene.add(g);specialFields.push({group:g,kind,pos:p,born:game.time,nextTick:game.time+.4,...options});sound.play({gravity:'FieldSingularity',fracture:'FieldFracture',barrier:'FieldArchitect',lift:'FieldSingularity',spore:'FieldPatientZero',trap:'RelaySnap'}[kind],.18);
}
function spawnDrop({type,position}){
 if(!game||game.practice||drops.length>=8)return false;
 const art=createPowerupArt(type);
 if(!art)return false;
 const drop={type,position:position.clone(),art,group:art.group,born:game.time,life:24};
 art.group.position.copy(drop.position);
 art.update(0,drop.life,camera.position);
 scene.add(art.group);drops.push(drop);
 return true;
}
function takeDrop(d){
 const t=game.time;
 if(d.type==='MaxAmmo'){refillNativeAmmo(game.weapons,g=>weaponStats(g,game.perks,game.curse),game.buffs?.Reserves||0);game.reloadUntil=0;sound.play('Buff',.6);notice('MAX AMMO',3);}
 else if(d.type==='InstaKill'){game.instaUntil=t+30;notice('INSTA-KILL · 30 SECONDS',3);}
 else if(d.type==='DoublePoints'){game.doubleUntil=t+30;notice('DOUBLE POINTS · 30 SECONDS',3);}
 else if(d.type==='InfiniteAmmo'){game.infiniteUntil=t+30;game.reloadUntil=0;notice('INFINITE AMMO · 30 SECONDS',3);}
 else if(d.type==='Nuke'){game.director.nuke();game.points+=1000;sound.play('NukeBoom',.65);notice('NUKE · +1,000',3);}
 sound.play('Buy',.55);
}
function updatePlayerCamera(state){
 if(vr?.active){vr.syncPlayer(game,camera);return;}
 const moving=Math.hypot(game.velocity.x,game.velocity.z),eye=game.health<=0?SURVIVOR.downEye:state.crouch?SURVIVOR.crouchEye:SURVIVOR.eye,bob=game.grounded?Math.sin(game.bob*2)*Math.min(.022,moving*.004):0;
 camera.position.copy(game.position);camera.position.y+=eye+bob;camera.rotation.set(game.pitch,game.yaw,0);camera.updateMatrixWorld(true);
}
function tick(dt){
 game.time+=dt;game.metro?.update(game.time);game.record.seconds=game.time;game.machines.update(game);
 if(game.revivingUntil&&game.time>=game.revivingUntil){game.revivingUntil=0;game.health=maxHealth(game.perks,game.curse);sound.play('Drink',.6);}
 const state=vr?.active?vr.poll():input.poll(dt),sensitivity=profile.data.settings.sensitivity;
 if(!state.crouch&&game.crouching&&!world.canMove(game.position.x,game.position.z,game.position.y,SURVIVOR.radius,SURVIVOR.height))state.crouch=true;game.crouching=state.crouch;

 const lookScale=state.aim?.66:1;game.yaw-=state.dx*.0023*sensitivity*lookScale;game.pitch=clamp(game.pitch-state.dy*.0023*sensitivity*lookScale,-1.36,1.36);
 if(game.health<=0){state.x=state.y=0;state.fire=state.aim=state.sprint=false;}
 const aim=state.aim&&game.health>0&&!game.weaponInMachine&&game.time>=game.knifeUntil&&game.reloadUntil<=game.time;game.aimBlend=THREE.MathUtils.damp(game.aimBlend,aim?1:0,14,dt);
 updatePlayerCamera(state);
 const autoOptions={enabled:!vr?.active&&profile.data.settings.autoFire!==false,inputActive:input.active,hidden:document.hidden};
 const autoIntent=autoOptions.enabled&&state.sprint&&!state.fire&&readWeaponRay()?autoFireIntent(game,combatRay.origin,combatRay.direction,autoOptions):null;
 const firing=(state.fire||autoIntent)&&game.reloadUntil<=game.time;
 const sprint=game.health>0&&!game.weaponInMachine&&!state.crouch&&(game.reloadUntil>game.time||(state.sprint&&!firing&&!aim&&game.time>=game.knifeUntil));
 const speed=(state.crouch?SURVIVOR.crouch:sprint?SURVIVOR.sprint:aim?SURVIVOR.aim:SURVIVOR.walk)*(game.time<game.slowUntil?.65:1)*(game.chaseScale??1)*(state.crouch?1:1+Math.min(.55,.09*(game.buffs?.Fleet||0)));
 const vx=(state.x*Math.cos(game.yaw)-state.y*Math.sin(game.yaw))*speed,vz=(-state.x*Math.sin(game.yaw)-state.y*Math.cos(game.yaw))*speed;
 const changeX=vx-game.velocity.x,changeZ=vz-game.velocity.z,changeLength=Math.hypot(changeX,changeZ),acceleration=(state.x||state.y?SURVIVOR.acceleration:SURVIVOR.braking)*(game.chaseScale??1),velocityStep=Math.min(1,acceleration*dt/Math.max(1e-6,changeLength));
 game.velocity.x+=changeX*velocityStep;game.velocity.z+=changeZ*velocityStep;
 const riding=game.transit?.riding;
 if(riding){if(!game.transit.locksMovement){game.position.x+=game.velocity.x*dt;game.position.z+=game.velocity.z*dt;}}
 else {
  const height=state.crouch?SURVIVOR.crouchHeight:SURVIVOR.height;
  const steps=Math.max(1,Math.ceil(Math.hypot(game.velocity.x,game.velocity.z)*dt/.14));
  const move=(x,z)=>{
   const floor=world.groundY(x,z,game.position.y),step=game.grounded&&Number.isFinite(floor)&&floor-game.position.y<=.45&&floor-game.position.y>=-.45;
   const y=step?floor:game.position.y;
   if(world.canMove(x,z,y,SURVIVOR.radius,height)){game.position.set(x,y,z);if(game.grounded&&!step){game.grounded=false;game.vertical=0;}}
  };
  for(let j=0;j<steps;j++){
   // Still check support once at rest in case the floor moved.
   if(game.velocity.x||!game.velocity.z)move(game.position.x+game.velocity.x*dt/steps,game.position.z);
   if(game.velocity.z)move(game.position.x,game.position.z+game.velocity.z*dt/steps);
  }
  if(!game.grounded){
   game.vertical-=SURVIVOR.gravity*(game.chaseScale??1)**2*dt;const nextY=game.position.y+game.vertical*dt,floor=world.groundY(game.position.x,game.position.z,game.position.y);
   if(game.vertical<=0&&Number.isFinite(floor)&&nextY<=floor){game.position.y=floor;game.vertical=0;game.grounded=true;}
   else if(world.canMove(game.position.x,game.position.z,nextY,SURVIVOR.radius,height))game.position.y=nextY;
   else game.vertical=Math.min(0,game.vertical);
   if(game.position.y<world.bounds.min.y-20){hurt(10000,{type:'Fall'});if(game.health>0||game.revivingUntil){game.position.copy(world.spawn);game.grounded=true;game.vertical=0;}}
  }
 }
 game.lift?.update(game.time);
 if(world.folds&&game.health>0&&!game.transit&&world.folds.move(game,game,game.director.enemies,game.time)){
  game.transitFade={born:game.time,from:.29,duration:.21};$('#travel-screen').style.background='rgb(114,141,147)';sound.play('ServiceRing',.42,.79);
 }
 if(game.transit){
  const ride=game.transit,finished=ride.update(dt,game.time,game),screen=$('#travel-screen');screen.style.background=ride.fadeColor||'transparent';screen.style.opacity=String(ride.fadeOpacity);
  if(finished){notice(ride.delivered?ride.label:'Boarding cancelled',2.4);if(ride.delivered)sound.play(ride.arrivalSound,ride.arrivalVolume??.6,ride.arrivalPitch??1);game.transitFade=ride.finishFadeDuration?{born:game.time,from:ride.finishFadeFrom,duration:ride.finishFadeDuration}:null;ride.dispose();game.transit=null;}
 }else if(game.transitFade){const fade=game.transitFade;$('#travel-screen').style.opacity=String(fade.from*Math.max(0,1-(game.time-fade.born)/fade.duration));if(game.time-fade.born>=fade.duration)game.transitFade=null;}
 // Contact with living bodies slows a player but cannot push them through walls.
 if(!game.transit?.locksMovement)for(const e of game.director.enemies){if(!e.alive||game.practice&&!game.drill||Math.abs(e.position.y-game.position.y)>1.1)continue;const dx=game.position.x-e.position.x,dz=game.position.z-e.position.z,dist=Math.hypot(dx,dz),min=game.drill?1.1:e.type==='boss'?.66:.5;if(dist<min&&dist>.01){const push=Math.min(.08,min-dist);const nx=game.position.x+dx/dist*push,nz=game.position.z+dz/dist*push;if(world.canMove(nx,nz,game.position.y,.3)){game.position.x=nx;game.position.z=nz;}}}
 const moving=Math.hypot(game.velocity.x,game.velocity.z);if(moving>.4&&game.grounded){game.bob+=dt*(sprint?11:8);if(game.time-lastFootstep>(sprint?.28:.43)){lastFootstep=game.time;sound.play(`Step_${1+Math.floor(visualRandom()*3)}`,sprint?.15:.085,.9+visualRandom()*.2);}}
 updatePlayerCamera(state);
 if(game.knifeContactAt&&game.time>=game.knifeContactAt)resolveKnife();
 if(!vr?.active){const fov=verticalFieldOfView(lerp(profile.data.settings.fov,current().sight==='Magnified'?39:Math.max(54,stats().aimFov),game.aimBlend)+(sprint?3:0),camera.aspect);camera.fov=THREE.MathUtils.damp(camera.fov,fov,10,dt);camera.updateProjectionMatrix();}
 game.forward=new THREE.Vector3(-Math.sin(game.yaw),0,-Math.cos(game.yaw));game.maxHealth=maxHealth(game.perks,game.curse);
 advanceReload(game,game.time,current(),stats().magazine);
 if(game.autoReloadAt&&game.time>=game.autoReloadAt){game.autoReloadAt=0;if(current().mag===0)reload();}
 if(game.burstLeft&&game.time>=game.nextBurst){shoot(true);game.burstLeft=Math.max(0,game.burstLeft-1);game.nextBurst=game.time+.075;if(!game.burstLeft)game.nextShot=Math.max(game.nextShot,game.burstNext);}
 if(state.fire&&stats().automatic&&!game.burstLeft)shoot();
 if(autoOptions.enabled&&readWeaponRay()&&autoFireTarget(game,combatRay.origin,combatRay.direction,autoOptions))trigger();
 if(game.waveWait>0&&Number.isFinite(game.waveWait)){game.waveWait-=dt;if(game.waveWait<=0)game.director.startWave(game.director.wave+1);}
 game.director.update(dt,game.time,game);if(!active())return;
 if(game.gallery)serviceGalleryTargets();
 if(world.folds)for(const enemy of game.director.enemies)if(enemy.alive&&enemy.type!=='boss'&&!enemy.entering)world.folds.move(enemy,game,game.director.enemies,game.time);
 if(game.drill?.defeated&&!game.drill.reviewed&&game.time>=game.drill.finishedAt+1.4){game.drill.reviewed=true;pause();return;}
 game.expeditions?.update(dt,game.time,game);
 if(game.health>0&&game.health<game.maxHealth&&game.time-game.lastHurt>=5)game.health=Math.min(game.maxHealth,game.health+15*dt);
 game.relics?.update(game,camera.position);
 world.update(dt,game.time,game.position);
 if(game.survey)game.survey.observe(game.position,world.roomAt(game.position),!!game.metro?.rider||game.transit?.riding);
 updateEffects(dt);
 if(game.time>=game.nextGrowl){game.nextGrowl=game.time+4+visualRandom()*5;const nearest=game.director.enemies.find(e=>e.alive&&e.position.distanceTo(game.position)<14);if(nearest)sound.play('ZombieHunt_1',.18,.85+visualRandom()*.15);}
 if(game.time>=game.nextCheckpoint){game.nextCheckpoint=game.time+25;checkpoint();}
 animateGun(dt,state,moving,sprint);
 hudTick-=dt;
}
// A missed display frame can require several physics steps. Only the final
// pose needs an interaction trace, HUD refresh and optional lens render.
function advanceFrame(elapsed){
 stepPlayingFrame(elapsed,tick,active);
 if(!active())return;
 game.interaction=game.health>0&&!game.transit?findInteraction():null;
 updateInteractionPrompt(game.interaction);
 if(hudTick<=0){hudTick=.09;updateHud();}
 if(vr?.active&&weaponScope)weaponScope.update(renderer,scene,vr,game.time,gunModel.visible&&game.reloadUntil<=game.time);
}
function animateGun(dt,state,moving,sprint){if(!gunModel)return;game.recoil=THREE.MathUtils.damp(game.recoil,0,19,dt);const aiming=game.aimBlend,inspect=game.inspectUntil>game.time?Math.sin((2.4-(game.inspectUntil-game.time))/2.4*Math.PI):0;const reloading=game.reloadUntil>game.time?Math.sin((game.time-game.reloadStart)/(game.reloadUntil-game.reloadStart)*Math.PI):0,knifing=game.knifeUntil>game.time;
 if(vr.active){
  gunModel.visible=!knifing&&!game.weaponInMachine;
  knifeModel.visible=knifing;
  arms.visible=false;
  // Align the original barrel with the controller's target ray. Keep the
  // headset independent of the reload, recoil and inspection animations.
  gunPivot.position.set(0,-gunModel.userData.muzzlePosition.y,game.recoil);
  gunPivot.rotation.set(reloading*.40-inspect*.18,inspect*.65,reloading*-.46);
  if(knifing)gunPivot.rotation.z-=Math.sin((1-(game.knifeUntil-game.time)/SURVIVOR.knifeDuration)*Math.PI)*.65;
  if(current().sight==='Magnified'&&!weaponScope)weaponScope=new WeaponScope(gunModel);
  const slide=gunModel.userData.action;if(slide){slide.userData.restZ??=slide.position.z;slide.position.z=slide.userData.restZ+game.recoil*.4;}
  return;
 }
 const scopeAlpha=drawSight($('#scope'),current().sight,aiming);$('#crosshair').style.opacity=scopeAlpha>.002?'0':'1';
 gunModel.visible=!knifing&&!game.weaponInMachine&&scopeAlpha<=.97;knifeModel.visible=knifing&&scopeAlpha<=.97;arms.visible=(knifing||!game.weaponInMachine)&&scopeAlpha<=.97;
 const pose=game.sightPose;gunPivot.position.copy(pose.hip).lerp(pose.aim,aiming);gunPivot.position.x+=Math.sin(game.bob)*moving*.0015;gunPivot.position.y+=-reloading*.15+Math.cos(game.bob*2)*moving*.001-(sprint?.045:0);gunPivot.position.z+=game.recoil;
 gunPivot.rotation.set(game.recoil*1.7+reloading*.38-inspect*.22,inspect*.9+sprint*.1,reloading*-.35+inspect*.45);
 if(knifing){const progress=1-(game.knifeUntil-game.time)/SURVIVOR.knifeDuration;gunPivot.position.x+=Math.sin(progress*Math.PI)*-.22;gunPivot.rotation.z-=Math.sin(progress*Math.PI)*1.1;}
 const action=gunModel.userData.action;if(action){action.userData.restZ??=action.position.z;action.position.z=action.userData.restZ+game.recoil*.4;}
}
function updateEffects(dt){
 for(let i=effects.length-1;i>=0;i--){const e=effects[i],age=game.time-e.born;if(age>=e.life){disposeEffect(e);effects.splice(i,1);continue;}if(e.kind==='beam')e.group.material.opacity=(1-age/e.life)*.7;else for(const p of e.group.children){p.position.addScaledVector(p.userData.velocity,dt*6);p.material.opacity=1-age/e.life;}}
 for(let i=drops.length-1;i>=0;i--){
  const d=drops[i],age=game.time-d.born;
  if(age>=d.life||d.position.distanceTo(game.position)<1.05){
   if(age<d.life)takeDrop(d);
   disposeEffect(d);drops.splice(i,1);
  }else d.art.update(age,d.life-age,camera.position);
 }
 for(let i=specialFields.length-1;i>=0;i--){const f=specialFields[i],age=game.time-f.born;if(age>=f.duration){if(f.kind==='lift'){game.director.damageRadius(f.pos,f.radius,f.damage,f.ctx);burstEffect(f.pos.clone().add(new THREE.Vector3(0,.5,0)),0x9ed4ec,1);}disposeEffect(f);specialFields.splice(i,1);continue;}f.group.rotation.y+=dt*.25;for(const c of f.group.children)if(c.material)c.material.opacity=(1-age/f.duration)*.5+.15;
  if(f.kind==='gravity')game.director.pull(f.pos,f.radius,2.9,dt);
  if(f.kind==='barrier'||f.kind==='lift'){for(const e of game.director.enemies){if(e.alive&&e.position.distanceTo(f.pos)<f.radius){game.director.stun(e,.2);if(f.kind==='lift')e.group.position.y+=Math.sin(age/f.duration*Math.PI)*1.3;}}}
  if(game.time>=f.nextTick){f.nextTick=game.time+.55;game.director.damageRadius(f.pos,f.radius,f.damage,{...f.ctx,chainDepth:1});if(f.rewind)for(const e of game.director.enemies)if(e.alive&&e.position.distanceTo(f.pos)<f.radius)game.director.rewind(e,2);if(f.kind==='trap'&&age>1&&f.pos.distanceTo(game.position)<f.radius)hurt(12,{type:'Trap'});}
 }
}
function hudText(selector,value){
 const node=$(selector);
 if(node.textContent!==value)node.textContent=value;
}
function updateHud(){
 if(!game)return;
 const g=current(),s=stats(),time=game.time;
 hudText('#wave-label',game.practice?'PRACTICE':'ROUND');
 hudText('#wave',game.practice?'∞':String(game.record.wave).padStart(2,'0'));
 hudText('#remaining',game.drill?`${game.drill.hits} hits · ${Math.round(game.drill.damage)} damage prevented`:game.gallery?`${world.targets.reduce((sum,target)=>sum+target.hits,0)} plate hits · ${game.practiceKills||0} specimens`:game.practice?'No progression earned':game.waveWait>0?`Next round in ${Math.ceil(game.waveWait)}`:`${game.director.remaining} remaining`);
 const room=world.roomAt(game.position);
 hudText('#location',game.metro?.description(game.position)||room?.address||(game.practice?room?.name:null)||VENUES[game.venue].name);
 hudText('#objective',game.drill?(game.drill.defeated?'Drill complete':'Evade both moves and defeat the boss'):game.gallery?'Choose a weapon, test the lanes or visit Headquarters':game.hasQuest?game.questState.objective({power:game.power}):game.power?'Survive the night':'Find the main breaker');
 hudText('#points',game.drill?(game.drill.enraged?'ENRAGED START':'NORMAL START'):game.gallery?'PROTECTED PRACTICE':`${Math.floor(game.points).toLocaleString()} POINTS`);
 hudText('#health',game.practice?'INVULNERABLE':`${Math.ceil(game.health)} HEALTH`);
 $('#health-bar').style.width=`${clamp(game.health/maxHealth(game.perks,game.curse)*100,0,100)}%`;
 $('#health-bar').style.background=game.health<35?'#d56855':'#d5ddbf';
 hudText('#weapon-name',g.tier?s.upgradedName:s.name);
 const ammo=$('#ammo'),reserve=game.practice?'∞':g.reserve;
 if(ammo.textContent!==`${g.mag} / ${reserve}`)ammo.innerHTML=`${g.mag}<span> / ${reserve}</span>`;
 hudText('#build-tag',[g.tier?`${g.evolution.toUpperCase()} ${'◆'.repeat(g.tier)}`:'',SIGHT_NAMES[g.sight],game.curse].filter(Boolean).join(' · '));
 const perks=$('#perks'),owned=[...game.perks].join(',');
 if(perks.dataset.owned!==owned){
  perks.dataset.owned=owned;
  perks.innerHTML=PERKS.filter(p=>game.perks.has(p.id)).map(p=>`<span class="perk-icon" title="${p.name}" style="color:${p.color}">${p.id==='DoubleTap'?'D':p.id[0]}</span>`).join('');
 }
 $('#hitmarker').classList.toggle('flash',time<hitUntil);
 $('#hurt').style.opacity=time-game.lastHurt<.75?String((1-(time-game.lastHurt)/.75)*(game.hurtStrength||.5)):'0';
 $('#notice').classList.toggle('show',time<noticeUntil);
 const reloading=game.reloadUntil>time;
 $('#reload-meter').style.display=reloading?'block':'none';
 if(reloading)$('#reload-meter i').style.width=`${(time-game.reloadStart)/(game.reloadUntil-game.reloadStart)*100}%`;
 const buffs=[];
 if(game.infiniteUntil>time)buffs.push(`INFINITE AMMO ${Math.ceil(game.infiniteUntil-time)}s`);
 if(game.instaUntil>time)buffs.push(`INSTA-KILL ${Math.ceil(game.instaUntil-time)}s`);
 if(game.doubleUntil>time)buffs.push(`2× POINTS ${Math.ceil(game.doubleUntil-time)}s`);
 hudText('#powerups',buffs.join(' · '));
 hudText('#relics',game.relics?.activeText(time)||'');
 const boss=game.director.boss;
 $('#boss-hud').classList.toggle('hidden',!boss);
 if(boss){
  hudText('#boss-hint',duelHint(boss,time));
  hudText('#boss-name',boss.name+(boss.health<=boss.maxHealth*.5?' · ENRAGED':''));
  $('#boss-bar').style.width=`${boss.health/boss.maxHealth*100}%`;
 }
 if(!vr?.active||vrPanel?.needsMap(game,world))drawMap($('#minimap'),false);
}
function drawMap(canvas,full=false){if(!canvas||!world||!game)return;const c=canvas.getContext('2d'),W=canvas.width,H=canvas.height;c.clearRect(0,0,W,H);c.fillStyle=full?'#07110d':'#07110dc0';c.fillRect(0,0,W,H);
 const here=world.roomAt(game.position),floor=here?.level??0;let rooms=world.rooms.filter(r=>r.opened);
 // A skyscraper map shows the current floor. Elevator links identify vertical travel.
 if(!game.practice&&game.venue==='Vertigo')rooms=rooms.filter(r=>r.level===floor);
 const survey=game.survey, chart=survey?.current;
 if(chart)rooms=rooms.filter(room=>survey.charts.get(survey.chartKey(room))===chart);
 let minX,maxX,minZ,maxZ;if(full&&chart){minX=chart.minX-4;maxX=chart.maxX+4;minZ=chart.minZ-4;maxZ=chart.maxZ+4;}else if(full&&rooms.length){minX=Math.min(...rooms.map(r=>r.center.x-r.w/2))-4;maxX=Math.max(...rooms.map(r=>r.center.x+r.w/2))+4;minZ=Math.min(...rooms.map(r=>r.center.z-r.d/2))-4;maxZ=Math.max(...rooms.map(r=>r.center.z+r.d/2))+4;}else{minX=game.position.x-23;maxX=game.position.x+23;minZ=game.position.z-23;maxZ=game.position.z+23;}
 const scale=Math.min(W/(maxX-minX),H/(maxZ-minZ)),ox=(W-(maxX-minX)*scale)/2,oz=(H-(maxZ-minZ)*scale)/2,px=x=>ox+(x-minX)*scale,pz=z=>oz+(z-minZ)*scale;
 c.save();
 if(chart)survey.clip(c,px,pz,minX,maxX,minZ,maxZ);
 c.lineWidth=full?3:2;for(const d of world.doors){
  if(chart&&![world.rooms[d.a],world.rooms[d.b]].some(r=>survey.charts.get(survey.chartKey(r))===chart))continue;if(!world.rooms[d.a].opened&&!world.rooms[d.b].opened)continue;if(!game.practice&&game.venue==='Vertigo'&&world.rooms[d.a].level!==floor&&world.rooms[d.b].level!==floor)continue;c.strokeStyle=d.opened?'#59796a':'#c1985c';c.beginPath();c.moveTo(px(d.A.x),pz(d.A.z));for(const p of d.path||[d.B])c.lineTo(px(p.x),pz(p.z));c.stroke();}
 for(const r of rooms){c.fillStyle=r.opened?'#2a463b':'#17231d';c.strokeStyle=r.opened?'#658b77':'#414c3e';c.fillRect(px(r.center.x-r.w/2),pz(r.center.z-r.d/2),r.w*scale,r.d*scale);c.strokeRect(px(r.center.x-r.w/2),pz(r.center.z-r.d/2),r.w*scale,r.d*scale);if(full&&r.opened&&r.w*scale>55){c.font='11px Arial';c.fillStyle='#a9bdad';c.textAlign='center';const short=r.name.length>20?r.name.slice(0,19)+'…':r.name;c.fillText(short,px(r.center.x),pz(r.center.z)+3);}}
 const symbols={power:'ϟ',pack:'P',box:'?',perk:'+',quest:'◇',transit:'↔',trap:'!'};for(const item of world.interactables){if(!symbols[item.type]||chart&&!survey.contains(world.rooms[item.roomId],item.pos)||!world.rooms[item.roomId].opened||!game.practice&&game.venue==='Vertigo'&&world.rooms[item.roomId].level!==floor)continue;c.font=`bold ${full?16:17}px Arial`;c.fillStyle=item.complete?'#668979':item.type==='power'?'#e9c76b':item.type==='pack'?'#bea0ef':'#a2c5b5';c.textAlign='center';c.fillText(symbols[item.type],px(item.pos.x),pz(item.pos.z)+5);}
 c.restore();c.save();c.translate(px(game.position.x),pz(game.position.z));c.rotate(-game.yaw);if(vr?.active&&!full)c.scale(2,2);c.fillStyle='#f6d294';c.beginPath();c.moveTo(0,-7);c.lineTo(-5,5);c.lineTo(0,2);c.lineTo(5,5);c.closePath();c.fill();c.restore();if(full&&!game.practice&&game.venue==='Vertigo'){c.font='15px Arial';c.textAlign='left';c.fillStyle='#d7c8a5';c.fillText(`FLOOR ${floor+1} · stairs and lifts connect floors`,18,24);}
}
function resetFrameTime(){last=performance.now();frameCount=0;fpsTime=0;}
function frame(now,xrFrame){
 const elapsed=Math.max(0,(now-last)/1000);last=now;
 if(vr?.active){
  const currentGame=starting||game?.state==='ended'?null:game;
  const wasPlaying=active();
  vr.updateFrame(xrFrame,{game:currentGame,world,playing:wasPlaying});
  if(vr.tracked){
   if(wasPlaying&&active()&&world&&!starting){
    vr.observeFrame(elapsed);
    advanceFrame(elapsed);
   }
   syncWeaponPresentation();
   vrPanel?.update(vr.head,vr.pointerRay(),now);
  }
  // Draw the world, controller equipment and headset UI in a single stereo pass.
  renderer.clear();
  renderer.render(scene,vr.camera);
  return;
 }
 if(!loaded||!world||starting)return;
 if(active())advanceFrame(elapsed);
 else if(!game||game.state==='ended'){
  const dt=Math.min(.05,elapsed);
  previewTime+=dt;camera.rotation.y=(world.spawnYaw||0)+Math.sin(previewTime*.09)*.38;
  world.update(dt,previewTime,camera.position);
 }
 renderer.clear();renderer.render(scene,camera);
 if(game&&game.state!=='ended'){renderer.clearDepth();renderer.render(viewScene,viewCamera);}
 if(profile.data.settings.quality==='auto'&&active()){
  frameCount++;fpsTime+=elapsed;
  if(fpsTime>5){
   if(frameCount/fpsTime<31&&adaptiveScale>.65){adaptiveScale=Math.max(.65,adaptiveScale-.1);resize();}
   frameCount=0;fpsTime=0;
  }
 }
}
if(graphicsReady)renderer.setAnimationLoop(frame);
function boot(){try{
 loaded=graphicsReady;
 ui.loaded();
 ui.ready=graphicsReady;
 ui.graphicsUnavailable=!graphicsReady;
 ui.home();
 if(!graphicsReady){ui.toast('3D graphics are disabled in this browser. Collection and backup tools are available.');return;}
 if(profile.error)ui.toast(`Your saved profile could not be read: ${profile.error}`);
  if(profile.data.checkpoint&&!profile.data.finalized.includes(profile.data.checkpoint.id)){const r=profile.data.checkpoint;ui.modal({title:'An unfinished night',kicker:'SAVED ROUND CHECKPOINT',body:`<p>Your browser kept the last checkpoint from ${esc(VENUES[r.venue]?.name||r.venue)}. Bank the recorded kills and completed rounds before starting again.</p><p class="small">The world and combat state are not resumed. Only the checkpoint’s career results are recovered.</p>`,buttons:[{label:'Bank checkpoint',primary:true,onClick:()=>{const result=safeSave(()=>profile.finish({...r,reason:'interrupted'}));if(result)ui.results(result);}},{label:'Later',onClick:()=>ui.home()}]});}
 }catch(e){console.error(e);ui.loaded();$('#menu').innerHTML=`<div class="screen"><span class="eyebrow">LAST VACANCY</span><h1>The game could not finish loading.</h1><p>${esc(e.message)}</p><p>Check your connection and reload this page. Your local cosmetics are kept.</p><button onclick="location.reload()">Reload</button></div>`;}}
boot();

// Read-only diagnostics are useful for support; no currency, kill or unlock cheats.
globalThis.lastVacancyStatus=()=>({version:'0.30.1',immersive:!!vr?.active,headTracked:!!vr?.tracked,loaded,state:game?.state||'menu',venue:world?.venue,seed:world?.seed,rooms:world?.rooms.length,nativeSeed:world?.nativeSeed,geometry:world?.geometryOrigin,nativeShapes:world?.renderedNativeShapes,opened:world?.rooms.filter(r=>r.opened).length,wave:game?.record.wave,enemies:game?.director.activeCount,gallery:!!game?.gallery,practice:!!game?.practice,drill:game?.drill?{...game.drill,boss:game.director.boss?.name,health:game.director.boss?.health,maxHealth:game.director.boss?.maxHealth,cast:game.director.boss?.bossAction?.kind}:null,remaining:game?.director.remaining,health:game?.health,position:game?.position.toArray(),renderCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,lastLoadFailure});
