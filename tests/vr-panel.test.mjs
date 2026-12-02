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
