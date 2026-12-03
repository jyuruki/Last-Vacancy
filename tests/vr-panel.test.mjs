import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VRPanel } from '../src/vr-panel.js';

function terminal() {
  const panel = Object.create(VRPanel.prototype);
  const width = 1.48, height = width * 752 / 1024;
  panel.surface = {mesh: new THREE.Mesh(new THREE.PlaneGeometry(width, height))};
  panel.cursor = new THREE.Object3D();
  panel.localRay=new THREE.Ray(); panel.panelInverse=new THREE.Matrix4(); panel.contact=new THREE.Vector3(); panel.rot = new THREE.Quaternion();
  panel.surface.mesh.position.set(3, 1.6, -2);
  panel.surface.mesh.rotation.y = .7;
  panel.surface.mesh.updateMatrixWorld(true);
  Object.defineProperty(panel, 'menuOpen', {value: true});
  return panel;
}

test('world controller rays select the corresponding canvas control on a rotated VR terminal', () => {
  const panel = terminal();
  panel.actions = [{x: 10, y: 10, w: 100, h: 60}, {x: 400, y: 320, w: 220, h: 110}];
  const origin = panel.surface.mesh.localToWorld(new THREE.Vector3(.15, -.06, .8));
  const center = panel.surface.mesh.getWorldPosition(new THREE.Vector3());
  const ray = new THREE.Ray(origin, center.sub(origin).normalize());
  assert.equal(panel.point(ray), 1);
  assert.equal(panel.cursor.visible, true);
  panel.actions[1].disabled = true;
  assert.equal(panel.point(ray), -1);
  ray.direction.negate();
  assert.equal(panel.point(ray), -1);
  assert.equal(panel.cursor.visible, false);
});

test('paging and submenus preserve the parent page, and recenter keeps the active submenu', () => {
  const panel = terminal();
  panel.page = 0; panel.pages = 3;
  panel.pageBy(-1); assert.equal(panel.page, 0);
  panel.pageBy(1); panel.pageBy(1); panel.pageBy(1); assert.equal(panel.page, 2);
  panel.openSub('options', {title:'Weapon', el:{}});
  assert.equal(panel.page, 0);
  panel.recenter();
  assert.equal(panel.surface.mesh.visible, false); assert.equal(panel.sub.title, 'Weapon');
  panel.back();
  assert.equal(panel.sub, null); assert.equal(panel.page, 2);
});

test('changing a selection dispatches the existing game control once, and disabled options stay disabled', () => {
  const panel = terminal(), el = new EventTarget();
  const options = [{value:'Ferry',textContent:'Blackwater Ferry',selected:true}, {value:'Mall',textContent:'Palm Court Galleria'}, {value:'offline',textContent:'Unavailable',disabled:true}];
  Object.assign(el,{options, value:'Ferry'});
  let updates=0; el.addEventListener('change',()=>updates++);
  panel.page=1; panel.openSub('options',{el,title:'Location'});
  const menu=panel.model();
  assert.equal(menu.entries[0].selected,true);
  assert.equal(menu.entries[2].disabled,true);
  menu.entries[1].action();
  assert.equal(el.value,'Mall'); assert.equal(updates,1);
  assert.equal(panel.sub,null); assert.equal(panel.page,1);
});

test('the survival readout updates only when its displayed values change', () => {
  const panel = terminal(), labels = [];
  const text = textContent => ({textContent});
  panel.hudNodes = {
    health:text('100 HEALTH'), 'health-bar':{style:{width:'100%'}}, points:text('500 POINTS'),
    ammo:text('12 / 96'), wave:text('01'), 'wave-label':text('ROUND'), remaining:text('5 remaining'),
    objective:text('Restore power'), interaction:{
      classList:{contains:()=>false}, childNodes:[{nodeName:'KBD',textContent:'E'}, text('Open door')]
    }
  };
  panel.hud = {texture:new THREE.Texture(), ctx:{clearRect(){}, fillRect(){}, fillText(value){labels.push(value);}}};
  panel.drawHud();
  assert.ok(labels.includes('100 HP') && labels.includes('500 PTS') && labels.includes('ROUND 01 · 5 left'));
  assert.ok(labels.includes('A   Open door'));
  assert.equal(panel.hud.texture.version,1);
  panel.drawHud();
  assert.equal(panel.hud.texture.version,1);
  panel.hudNodes.interaction.classList.contains = name => name === 'hidden';
  panel.drawHud();
  assert.equal(panel.hud.texture.version,2);
  assert.equal(labels[labels.length-1],'Restore power');
  panel.hudNodes['wave-label'].textContent='PRACTICE';
  assert.equal(panel.readHud().objective,'');
  panel.hudNodes.interaction.classList.contains=()=>false;
  assert.equal(panel.readHud().interaction,'Open door');
});

test('the minimap throttles movement, catches stationary updates, and refreshes on a new run', () => {
  const panel = terminal();
  panel.lastMap = -Infinity; panel.mapRun = null;
  panel.hudNodes = {minimap:{}};
  panel.map = {mesh:new THREE.Object3D(), texture:new THREE.Texture(), ctx:{clearRect(){},drawImage(){}}};
  const game = {record:{id:'one'}, time:0, position:new THREE.Vector3(), yaw:0, power:false};
  const world = {rooms:[{opened:true},{opened:false}]};
  const refresh = time => { game.time=time; return panel.needsMap(game,world); };
  assert.equal(refresh(0),true);
  panel.updateMapTexture(); panel.updateMapTexture();
  assert.equal(panel.map.texture.version,1);
  assert.equal(refresh(.25),false);
  game.position.x=.2;
  assert.equal(refresh(.26),true);
  game.yaw=Math.PI/6;
  assert.equal(refresh(.28),false);
  assert.equal(refresh(.5),true);
  game.yaw+=Math.PI*2;
  assert.equal(refresh(.7),false);
  world.rooms[1].opened=true;
  assert.equal(refresh(.8),true);
  game.power=true;
  assert.equal(refresh(1),true);
  assert.equal(refresh(1.9),false);
  assert.equal(refresh(2.1),true);
  game.record.id='two';
  assert.equal(refresh(2.12),true);
  assert.equal(refresh(0),true);
  panel.updateMapTexture();
  assert.equal(panel.map.texture.version,2);
});

test('the readout stays below eye level, rejects minor head jitter and follows snap turns immediately', () => {
  const panel = terminal(), mesh = new THREE.Object3D();
  panel.hud = {mesh}; panel.hudYaw = null; panel.lastPose = null;
  panel.position = new THREE.Vector3(0,1.65,0);
  panel.forward = new THREE.Vector3(0,0,-1);
  panel.positionHud(0);
  const start = mesh.position.clone();
  assert.ok(start.y < panel.position.y && start.z < 0);
  const up = new THREE.Vector3(0,1,0);
  panel.forward.applyAxisAngle(up,.01);
  panel.positionHud(12);
  assert.ok(mesh.position.equals(start));
  panel.forward.applyAxisAngle(up,Math.PI/6);
  panel.position.x+=2;
  panel.positionHud(24);
  const direction = mesh.position.clone().sub(panel.position); direction.y=0;
  assert.ok(direction.normalize().distanceTo(panel.forward)<1e-6);
});

test('pointer highlights and animated case frames leave the main menu texture untouched', () => {
  const panel = terminal();
  panel.surface.texture = new THREE.Texture();
  panel.highlight = new THREE.Object3D();
  panel.actions = [{x:200,y:200,w:300,h:80}];
  panel.showHover(0);
  assert.equal(panel.highlight.visible,true);
  panel.showHover(-1);
  assert.equal(panel.highlight.visible,false);
  panel.reelSurface = {mesh:new THREE.Object3D(),texture:new THREE.Texture(),canvas:{width:576,height:192},ctx:{drawImage(){}}};
  panel.lastReelPaint=-Infinity;
  panel.ui = {caseReel:{revision:0,canvas:{width:540,height:168},paint(){this.revision++;}}};
  panel.updateReel(0);
  panel.updateReel(10);
  assert.equal(panel.reelSurface.texture.version,1);
  panel.updateReel(60);
  assert.equal(panel.reelSurface.texture.version,2);
  panel.ui.caseReel=null;
  panel.updateReel(80);
  assert.equal(panel.reelSurface.mesh.visible,false);
  assert.equal(panel.surface.texture.version,0);
});
