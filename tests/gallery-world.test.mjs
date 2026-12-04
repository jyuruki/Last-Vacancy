import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GalleryWorld } from '../src/gallery-world.js';
import { WEAPONS } from '../src/data.js';
import { VRRig } from '../src/vr-rig.js';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadGalleryArt } from '../src/gallery-assets.js';

const v=(x,y,z)=>new THREE.Vector3(x,y,z);
function fixture(t,options={}){
  const scene=new THREE.Scene(),world=new GalleryWorld(scene,options);
  t.after(()=>world.dispose());return {scene,world};
}
function walk(world,from,to){
  const route=world.path(from,to);assert.ok(route.length,'the rooms have a navigable route');
  let a=from;
  for(const b of route){
    const steps=Math.ceil(a.distanceTo(b)/.15);
    for(let i=1;i<=steps;i++){
      const p=a.clone().lerp(b,i/steps),floor=world.groundY(p.x,p.z,p.y);
      assert.ok(Number.isFinite(floor)&&Math.abs(floor-p.y)<.05,'continuous gallery floor');
      assert.ok(world.canMove(p.x,p.z,floor,.32,1.76),'clear standing capsule');
    }
    a=b;
  }
}

test('the authored gallery has every weapon, headquarters station, source specimen seat and bounded pursuit court',t=>{
  const {world}=fixture(t);
  assert.deepEqual(world.rooms.map(r=>[r.name,r.w,r.d]),[
    ['The Ordnance Gallery',31.6,26],['Ballistics Annex',21.8,18.2],['Pursuit Court',25.4,18.2]
  ]);
  assert.deepEqual(world.interactables.filter(i=>i.type==='gallery-weapon').map(i=>i.weaponId),WEAPONS.map(w=>w.id));
  assert.deepEqual(world.interactables.filter(i=>i.type==='gallery-console').map(i=>i.action),[
    'Cases','Ledger','Customize','Loadout','BossPractice','ModelLibrary','Exhibit0','Exhibit1','Exhibit2'
  ]);
  assert.equal(world.specimens.filter(s=>s.stationary).length,5);
  assert.equal(world.specimens.filter(s=>s.patrolBounds).length,6);
  assert.deepEqual(world.specimens.map(s=>s.wave),[1,1,4,4,12,3,5,5,7,8,4]);
  assert.ok(world.specimens.every(s=>world.canMove(s.position.x,s.position.z,s.position.y,.28,1.76)));
  assert.ok(world.specimens.filter(s=>s.patrolBounds).every(s=>s.patrolBounds.containsPoint(s.position)));
  assert.deepEqual(world.exhibitPosition.toArray(),[13.2,.83,-11]);
  assert.ok(world.staticGroup.children.length<=12,'architecture remains instanced');
});

test('screen capsule paths and Quest room-scale walking traverse the annex doors while walls and counters remain solid',t=>{
  const {world}=fixture(t);
  assert.ok(world.canMove(world.spawn.x,world.spawn.z,world.spawn.y));
  walk(world,world.spawn,v(6.2,0,22.1));walk(world,v(6.2,0,22.1),v(29.8,0,22.1));
  const player={position:v(6.2,0,12.4),grounded:true,vertical:0};
  const rig={displacement:v(0,0,1.2),inputs:{crouch:false}};
  VRRig.prototype.moveRoomScale.call(rig,player.position,world,player);
  assert.ok(player.position.z>13.5,'room-scale motion passes the gallery doorway');
  const courtVisitor={position:v(16.5,0,20.9),grounded:true,vertical:0};rig.displacement.set(1.3,0,0);
  VRRig.prototype.moveRoomScale.call(rig,courtVisitor.position,world,courtVisitor);
  assert.ok(courtVisitor.position.x>17.7,'player can enter the protected pursuit court');
  assert.equal(world.canMove(6.2,12.9,0,.32,3),false,'header blocks a capsule taller than the door');
  assert.equal(world.canMove(1.4,0,0),false,'firing bench is solid');
  assert.equal(world.canMove(-10.6,0,0),false,'gallery exterior wall is solid');
  assert.equal(world.canMove(43,22,0),false,'cannot leave the floor footprint');
  for(const item of world.interactables){
    const ray=item.usePosition.clone().sub(v(0,1.55,0));
    const approach=item.usePosition.clone();
    if(item.type==='gallery-weapon')approach.x+=1.6;
    else approach.z+=item.pos.z<0?1.6:-1.6;
    approach.y=1.55;ray.subVectors(item.usePosition,approach);const distance=ray.length();
    assert.ok(world.canMove(approach.x,approach.z,0),item.label+' has a clear approach');
    assert.ok(world.raycastDistance(approach,ray.normalize(),distance)>=distance-.06,item.label+' has an exposed use point');
  }
});

test('live lane plates catch traces, swing only when struck, respect cover, and settle on the source clock',t=>{
  const {world}=fixture(t),direction=v(1,0,0),origin=v(3,1.76,-5.45);
  const original=origin.clone(),hit=world.hitTarget(origin,direction,30);
  assert.equal(hit.index,0);assert.ok(Math.abs(hit.distance-8.06)<.00001);
  assert.ok(origin.equals(original));assert.deepEqual(direction.toArray(),[1,0,0]);
  assert.equal(world.raycastDistance(origin,direction,30),hit.distance);
  assert.equal(world.hitTarget(v(-12,1.76,-5.45),direction,40),null,'solid wall occludes the target');
  assert.ok(world.strikeTarget(hit,10));world.update(.016,10.1);
  assert.ok(Math.abs(world.targets[0].rig.rotation.z)>.01);assert.equal(world.targets[1].rig.rotation.z,0);
  const movedHit=world.hitTarget(origin,direction,30);assert.equal(movedHit?.index,0);
  world.update(.016,11.7);assert.equal(world.targets[0].rig.rotation.z,0);assert.equal(world.targets[0].hits,1);
});

test('exhibits occupy the authored stand and replacing or leaving the gallery releases owned models once',t=>{
  const {world,scene}=fixture(t);let releases=0;
  const model=()=>{const g=new THREE.BoxGeometry(2,3,4),m=new THREE.MeshBasicMaterial(),o=new THREE.Mesh(g,m);o.userData.dispose=()=>{releases++;g.dispose();m.dispose();};return o;};
  const first=model(),firstHandle=world.setExhibit(first,'First model');
  first.updateWorldMatrix(true,false);const box=new THREE.Box3().setFromObject(first),center=box.getCenter(new THREE.Vector3());
  assert.ok(Math.abs(box.min.y-world.exhibitPosition.y)<.000001);assert.ok(Math.abs(center.x-world.exhibitPosition.x)<.000001);assert.ok(Math.abs(center.z-world.exhibitPosition.z)<.000001);
  world.setExhibit(model(),'Replacement');assert.equal(releases,1);firstHandle.dispose();assert.equal(releases,1);
  world.dispose();assert.equal(releases,2);assert.equal(scene.children.length,0);world.dispose();assert.equal(releases,2);
});

test('original gallery artifacts fit their source stands, account plaques use the saved kills, and stocked cases are solid',async t=>{
  const {world}=fixture(t),loader=new GLTFLoader();let releases=0;
  world.refreshDisplays({theme:'cool',stands:[1,2,3],career:{kills:867,bestWave:21,prestige:3},cases:[4,2,0,1,0,0]});
  const art=await world.loadGalleryArt(()=>loadGalleryArt({
    loadModel:async name=>{const bytes=await readFile(new URL('../public/assets/gallery/'+name+'.glb',import.meta.url));return (await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;},
    loadTexture:async ()=>new THREE.Texture()
  }));
  assert.ok(world.labels.some(label=>label.text==='867'),'lifetime plaque uses the browser profile counter');
  for(const slot of world.displaySlots){
    const artifact=slot.group.children.find(child=>child.name.startsWith('SM_'));assert.ok(artifact,'each selected original trophy exists');
    const box=new THREE.Box3().setFromObject(artifact),center=box.getCenter(new THREE.Vector3());
    assert.ok(center.distanceTo(slot.artifactPosition)<.00001,'source bounds are centered on the trophy point');
    assert.ok(Math.abs(box.getSize(new THREE.Vector3()).y-.6)<.15,'trophy retains source scale rather than being scaled twice');
  }
  const clock=world.artGroup.getObjectByName('SM_ServiceClock'),clockBounds=new THREE.Box3().setFromObject(clock),size=clockBounds.getSize(new THREE.Vector3());
  assert.ok(size.x<.1&&Math.abs(size.y-.61)<.00001&&Math.abs(size.z-.61)<.00001,'clock faces out of its original west wall');
  assert.ok(clockBounds.getCenter(new THREE.Vector3()).distanceTo(v(-10.29,3.92,0))<.00001);
  assert.deepEqual(world.artGroup.getObjectByName('HarbourDial').position.toArray(),[-8.95,2.29,12.56]);
  assert.equal(world.canMove(-6.85,-12.02,0),false,'four stacked cases obstruct a standing capsule');
  assert.ok(Math.abs(world.groundY(-6.85,-12.02,0,.7)-.62)<.00001,'case stacks retain their native top surface');
  assert.equal(world.caseGroup.children[0].count,7);
  world.refreshDisplays({stands:[0,0,0],cases:[]});assert.equal(world.canMove(-6.85,-12.02,0),true,'opening the cases removes the stack collision');
  art.models.SM_Armillary.traverse(o=>{if(o.geometry)o.geometry.addEventListener('dispose',()=>releases++);});
  world.dispose();const total=releases;world.dispose();assert.ok(total>0);assert.equal(releases,total,'shared artifact resources release once');
});

test('gallery atmosphere restores the previous venue and art that finishes after leaving is immediately released',async()=>{
  const scene=new THREE.Scene(),background=new THREE.Color(0xabcdef),fog=new THREE.Fog(0xabcdef,10,30);scene.background=background;scene.fog=fog;
  const world=new GalleryWorld(scene);assert.equal(scene.fog,null);assert.notEqual(scene.background,background);
  let finish,releases=0;
  const pending=world.loadGalleryArt(()=>new Promise(resolve=>{finish=resolve;}));
  world.dispose();finish({dispose:()=>releases++});await pending;
  assert.equal(releases,1);assert.equal(scene.children.length,0);assert.equal(scene.background,background);assert.equal(scene.fog,fog);
});
