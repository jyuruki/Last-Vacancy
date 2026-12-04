import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {loadNativeRuntime,generateNativeWorld} from '../src/native-generator.js';
import {nativePosition,NativeCollision} from '../src/native-collision.js';
import {SurvivalArt,selectScenery} from '../src/survival-art.js';
import {scenerySeed} from '../src/world-data.js';

const request={size:0,seed:'scenery',facilitySeed:1};
const runtime=()=>loadNativeRuntime(readFileSync(new URL('../public/assets/native/motel-world.wasm',import.meta.url)));
const capture=(venue,worldVersion)=>generateNativeWorld({...request,venue,worldVersion});

test('v39 draws matching destination crests, while earlier layouts keep their scenery and train schedules',async()=>{
  await runtime();
  const hotel=capture('Inbetween',4);
  assert.equal(capture('Inbetween',2).scenery,undefined);
  const crests=hotel.scenery.filter(l=>l.selectionSize);
  assert.equal(crests.length,hotel.passages.length*2);
  for(const edge of hotel.passages)for(const [from,to] of [[edge.a,edge.b],[edge.b,edge.a]]){
    const key=scenerySeed(hotel.nativeSeed,hotel.rooms[to].districtSeed);
    assert.ok(crests.some(l=>l.room===from&&l.key===key));
  }
  const old=capture('TerminalZero',3),metro=capture('TerminalZero',4);
  assert.equal(old.scenery,undefined);assert.equal(old.metroPlan.seed,metro.metroPlan.seed);
  assert.deepEqual(old.metroPlan.lines.map(l=>l.name),metro.metroPlan.lines.map(l=>l.name));
  assert.ok(metro.scenery.some(l=>/FareGate|PassReader/.test(l.match)));
  assert.ok(metro.scenery.some(l=>l.match==='PlatformTactileTile'));
  assert.ok(hotel.scenery.some(l=>l.group==='Lost Property'&&l.labelPlaque));
  for(const l of [...hotel.scenery,...metro.scenery])assert.ok(l.size.every(v=>v>0));
});

test('Timberline is open for a new run and its imported footbridge supports a player from bank to bank',async()=>{
  await runtime();
  const data=capture('Nature',4);
  assert.deepEqual(data.openEdges,data.passages.map((_,i)=>i));assert.ok(data.roomOpen.every(Boolean));
  assert.equal(data.stations.some(s=>s.kind===1),false);assert.equal(data.trailClosures.length,0);
  const bridge=data.scenery.find(l=>l.match==='AvalancheFootbridge');assert.ok(bridge);
  const world={rooms:data.rooms.map(r=>({...r,opened:true})),doors:[],interactables:[]};
  const collision=new NativeCollision(data,world),p=nativePosition(bridge.position);
  let floor,maximum=0;
  for(let x=-3;x<=3;x+=.25){
    const y=collision.groundY(p.x+x,p.z,p.y+1.1);
    assert.ok(Number.isFinite(y)&&collision.canMove(p.x+x,p.z,y));
    if(floor!==undefined)maximum=Math.max(maximum,Math.abs(floor-y));floor=y;
  }
  assert.ok(maximum<.12);
});

test('streamed scenery instances share a model and revert to captured fixtures outside the budget',async()=>{
  const lot={room:0,group:'Offices',match:'Desk',size:[220,120,165],yaw:0,position:[0,0,0],key:83};
  const other={...lot,position:[300,0,0]};
  const model={group:'Offices',name:'Desk',label:'Desk',metres:[1,2,1],rigged:false};
  const catalog={Offices:[model]};
  assert.equal(selectScenery(catalog,lot),model);
  const original=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),1),matrix=new THREE.Matrix4().makeTranslation(2,1,3);
  original.setMatrixAt(0,matrix);
  const world={group:new THREE.Group(),nativeData:{scenery:[lot,other]},sceneryFallbacks:new Map([[lot,[{mesh:original,index:0,matrix}]]])};
  let downloads=0,disposed=0;
  const art=new SurvivalArt(world,{catalog,loadModel:async()=>{
    downloads++;
    const root=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());
    root.userData.dispose=()=>{disposed++;root.geometry.dispose();root.material.dispose();};return root;
  }});
  const viewer=new THREE.Vector3();art.update(viewer,0);await Promise.resolve();art.update(viewer,.3);
  assert.equal(downloads,1);assert.equal(world.group.children[0].count,2);
  const observed=new THREE.Matrix4();original.getMatrixAt(0,observed);assert.equal(observed.determinant(),0);
  art.update(viewer.set(300,0,300),.6);
  assert.equal(world.group.children[0].visible,false);original.getMatrixAt(0,observed);assert.ok(observed.equals(matrix));
  art.dispose();assert.equal(disposed,1);assert.equal(world.group.children.length,0);original.dispose();original.geometry.dispose();original.material.dispose();
});

test('leaning trees retain their authored trunk contact while furniture is seated by its bounds',async()=>{
  for(const group of ['Trees','RidgeTrees','ValleyTrees','Offices']){
    const lot={room:0,group,match:'',size:[1200,1200,1200],yaw:90,position:[500,700,110],key:31};
    const row={group,name:'Offset crown',label:'Offset crown',metres:[2,2,4],rigged:false};
    const world={group:new THREE.Group(),nativeData:{scenery:[lot]}};
    const art=new SurvivalArt(world,{catalog:{[group]:[row]},loadModel:async()=>{
      const geometry=new THREE.BoxGeometry(2,4,2).translate(2,3,-1);
      const material=new THREE.MeshBasicMaterial(),root=new THREE.Mesh(geometry,material);
      root.userData.dispose=()=>{geometry.dispose();material.dispose();};return root;
    }});
    const viewer=new THREE.Vector3(5,1.1,7);art.update(viewer,0);await Promise.resolve();art.update(viewer,.1);
    const transform=new THREE.Matrix4();world.group.children[0].getMatrixAt(0,transform);
    const contact=new THREE.Vector3(...(group==='Offices'?[2,1,-1]:[0,0,0])).applyMatrix4(transform);
    assert.ok(contact.distanceTo(viewer)<.000001,group+' original base meets the terrain');
    art.dispose();assert.equal(world.group.children.length,0);
  }
});

test('leaning source trees keep their authored roots at the terrain pad',async()=>{
  for(const group of ['Trees','RidgeTrees','ValleyTrees','Offices']){
    const lot={room:0,group,match:'',size:[200,200,600],yaw:90,position:[400,500,300],key:83};
    const model={group,name:'Asymmetric',label:'Asymmetric',metres:[2,2,6],rigged:false};
    const world={group:new THREE.Group(),nativeData:{scenery:[lot]}};
    const art=new SurvivalArt(world,{catalog:{[group]:[model]},loadModel:async()=>{
      // A canopy can be offset from the trunk's origin in two directions.
      const root=new THREE.Mesh(new THREE.BoxGeometry(2,6,2).translate(2,3,1),new THREE.MeshBasicMaterial());
      root.userData.dispose=()=>{root.geometry.dispose();root.material.dispose();};return root;
    }});
    art.update(new THREE.Vector3(4,3,5),0);await Promise.resolve();art.update(new THREE.Vector3(4,3,5),.3);
    const transform=new THREE.Matrix4();world.group.children[0].getMatrixAt(0,transform);
    const origin=new THREE.Vector3().applyMatrix4(transform);
    assert.deepEqual(origin.toArray(),group==='Offices'?[2,3,4]:[4,3,5],group);
    art.dispose();
  }
});
