import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {FieldBatches,encloseInstance} from '../src/bay/field-batches.js';
import {fitDevice,FieldView,prepareStations} from '../src/bay/field-view.js';
import {signSheet} from '../src/bay/field-signs.js';
import {buildNativeStationArt} from '../src/native-station-art.js';

function block(){
  const group=new T.Group(),rooms=[];
  const nativePrimitives=[new T.BoxGeometry(),new T.CylinderGeometry(),new T.SphereGeometry()];
  const material=new T.MeshStandardMaterial();
  const world={group,rooms,nativePrimitives,_geometries:new Set(nativePrimitives),sceneryFallbacks:new Map()};
  const originals=[];
  for(const [id,x] of [15,41].entries()){
    const room={id,group:new T.Group()};group.add(room.group);room.group.position.set(x,id*6,0);rooms.push(room);
    const source=new T.InstancedMesh(nativePrimitives[0],material,2);
    source.name='Native primitives 0/7';room.group.add(source);
    for(let i=0;i<2;i++){
      source.setMatrixAt(i,new T.Matrix4().makeTranslation(i*2,.5,1));
      source.setColorAt(i,new T.Color(i/2,.25,id/2));
    }
    originals.push(source);
  }
  world.sceneryFallbacks.set('parcel',[{mesh:originals[0],index:1}]);
  return {world,originals,render:new FieldBatches(world)};
}
const yes=()=>true;
const eye={position:new T.Vector3()};

test('Rotated and nonuniform room props stay inside their per-cell visibility bounds',()=>{
  const origin=new T.Vector3(-12,56,-1);
  for(let i=1;i<80;i++){
    const m=new T.Matrix4().compose(new T.Vector3(i%2,i*.41,-i),new T.Quaternion().setFromEuler(new T.Euler(i*.1,i,i*.7)),new T.Vector3(.12*i,.12,2.01));
    const box=new T.Box3();
    encloseInstance(box,m.elements,0,origin);
    const ref=new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5)).applyMatrix4(m).translate(origin);
    assert.ok(box.min.distanceTo(ref.min)<.00001&&box.max.distanceTo(ref.max)<.00001);
  }
});
test('A shared primitive list keeps room offsets, tints, streaming replacements and occlusion independent',()=>{
  const {world,render,originals}=block();
  assert.equal(render.layers.length,1);
  const mesh=render.layers[0].mesh;
  const spot=i=>{const mat=new T.Matrix4();mesh.getMatrixAt(i,mat);return new T.Vector3().setFromMatrixPosition(mat).toArray();};
  render.draw(eye,yes,false);
  assert.equal(mesh.count,4);
  assert.deepEqual(spot(0),[15,.5,1]);
  assert.deepEqual(spot(3),[43,6.5,1]);
  const tint=new T.Color();mesh.getColorAt(3,tint);assert.deepEqual(tint.toArray(),[.5,.25,.5]);
  const stable=mesh.instanceMatrix.version;
  render.draw(eye,yes,false);
  assert.equal(mesh.instanceMatrix.version,stable);
  render.draw(eye,box=>box.min.x>30,false);
  assert.equal(mesh.count,2);assert.deepEqual(spot(1),[43,6.5,1]);
  world.rooms[1].group.visible=false;
  render.draw(eye,box=>box.min.x>30,false);
  assert.equal(mesh.count,0);
  const packageRoot=originals[0];packageRoot.setMatrixAt(1,new T.Matrix4().makeScale(0,0,0));packageRoot.instanceMatrix.needsUpdate=true;
  render.draw(eye,yes,false);
  const scale=new T.Matrix4();mesh.getMatrixAt(1,scale);
  assert.equal(scale.determinant(),0);assert.equal(mesh.count,2);
  packageRoot.setMatrixAt(1,new T.Matrix4().makeTranslation(2,.5,1));packageRoot.instanceMatrix.needsUpdate=true;
  render.draw(eye,yes,true);
  assert.deepEqual(spot(1),[17,.5,1]);
  render.dispose();
  assert.equal(mesh.parent,null);
});

test('Fitted device groups keep dynamic shutter courses and jets out of the static part list',()=>{
  const root=new T.Group(),geometry=new T.BoxGeometry(),paint=new T.MeshStandardMaterial();
  const bits=Array.from({length:7},(_,i)=>{
    const source=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({color:0xffaa00+i*20}),2);
    root.add(source);source.position.z=i;
    for(let j=0;j<2;j++)source.setMatrixAt(j,new T.Matrix4().makeTranslation(j,i,0));
    return source;
  });
  const [jet,slat,lip]=bits;
  fitDevice({world:{fixtureLighting:{apply(){}}},_material:()=>paint},{art:{root,jets:jet,slats:[{slat:{group:{mesh:slat}},lip:{group:{mesh:lip}}}]}});
  assert.deepEqual(root.children.slice(0,3),[jet,slat,lip]);
  const merged=root.children[3];assert.equal(merged.count,8);
  for(let i=0;i<8;i++){
    const id=3+Math.floor(i/2),tint=new T.Color(),mat=new T.Matrix4();
    merged.getColorAt(i,tint);merged.getMatrixAt(i,mat);
    assert.equal(tint.getHex(),bits[id].material.color.getHex());
    assert.deepEqual(new T.Vector3().setFromMatrixPosition(mat).toArray(),[i%2,id,id]);
  }
});


test('One caption sheet submits only visible room labels at readable distances',()=>{
  const mesh=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial());
  mesh.geometry.setAttribute('position',new T.Float32BufferAttribute([2,60,70].flatMap(z=>[-1,1,z,-1,0,z,1,0,z,1,1,z]),3));
  mesh.geometry.setIndex([0,1,2,0,2,3,4,5,6,4,6,7,8,9,10,8,10,11]);
  mesh.userData.spans=[{room:0,height:.13},{room:1,height:.14},{room:2,height:1}];
  const rooms=[true,true,false].map(visible=>({group:{visible}}));
  const draw=signSheet(mesh,{rooms});draw(eye,yes,false);
  assert.equal(mesh.geometry.drawRange.count,6);
  const before=mesh.geometry.index.version;draw(eye,yes,false);
  assert.equal(mesh.geometry.index.version,before);
  rooms[2].group.visible=true;
  draw(eye,box=>box.min.z>3,false);
  assert.deepEqual(Array.from(mesh.geometry.index.array.slice(0,6)),[8,9,10,8,10,11]);
  draw(eye,()=>false,false);assert.equal(mesh.visible,false);
  draw({position:new T.Vector3(0,0,65)},yes,false);
  assert.equal(mesh.geometry.drawRange.count,12);assert.ok(mesh.visible);
});

test('Retracting queue belts keep the same pivots, collider timing and open state with a single draw',()=>{
  const room={center:new T.Vector3(),group:new T.Group()};
  const mat=new T.MeshStandardMaterial(),display=new FieldView({});
  const world={mobileView:display,nativePalette:[mat],_batchPalette:[mat],rooms:[room],colliders:[],_geometries:new Set()};
  const data={id:'queue',kind:1,item:'CourtService',price:0,room:0,position:[0,0,0],yaw:0,apertureHalfWidth:200,art:{
    moving:{position:[0,0,0],rotation:[0,0,0]},meshes:[],texts:[],lights:[],
    shapes:[[3,0,0,0,185,12,400,370,0,0,0,true,0,false,''],...[-95,95].map(y=>[0,0,0,y,85,1.5,190,5.7,0,0,0,false,0,true,'moving'])]
  }};
  const item={door:{opened:false,collider:{enabled:true}}};
  const station=buildNativeStationArt(world,data,item);
  const mesh=station.moving.children.find(o=>o.isInstancedMesh);
  assert.equal(mesh.count,2);
  const first=mesh.instanceMatrix.version;
  station.update(.2,.2);assert.equal(mesh.instanceMatrix.version,first);
  item.door.opened=true;item.door.openedAt=.2;
  station.update(.3,.5);
  assert.equal(item.door.collider.enabled,true);
  for(let i=0;i<2;i++){
    const sample=new T.Matrix4();mesh.getMatrixAt(i,sample);
    assert.ok(sample.elements.every((n,k)=>Math.abs(n-station.belts[i].matrix.elements[k])<.00001));
  }
  station.update(1,1.5);
  assert.equal(item.door.collider.enabled,false);assert.equal(station.moving.visible,false);
  const changed=mesh.instanceMatrix.version;
  station.update(.016,4);assert.equal(mesh.instanceMatrix.version,changed);
  station.dispose();assert.equal(room.group.children.length,0);
});

test('Baked gate lettering agrees with free field access on both faces, without removing location names',()=>{
  const stations=[1,2,3,4,5,6].map(kind=>({kind,price:850,item:'Shutter',art:{texts:['PALM COURT','650 PTS','1','400  PTS'].map(text=>({text}))}}));
  const list=prepareStations(stations);
  assert.deepEqual(list.map(a=>a.kind),[1,2,5]);
  assert.ok(list.every(a=>!a.price));
  assert.deepEqual(list[0].art.texts.map(a=>a.text),['PALM COURT','RAISE','1','RAISE']);
  assert.deepEqual(list[2].art.texts.map(a=>a.text),['PALM COURT','READY','1','READY']);
});
