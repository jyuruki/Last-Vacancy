import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Space} from '../src/bay/space.js';
import {dispose} from '../src/bay/kit.js';
import {cartonScale} from '../src/bay/catalogue.js';
import {shelfOrder,shelfName,shelfCell,shelfSlots,takeShelfItem,visitingSlots} from '../src/bay/shelf-grid.js';
import {stockRack,cartonBatch} from '../src/bay/parcel-rack.js';
import {walkingEye} from '../src/bay/body-view.js';

const home=(n=48)=>({storage:Array.from({length:n},(_,i)=>({id:'piece'+i,kind:i%2?'fern':'chair'}))});
const addresses=h=>new Map(shelfSlots(h).map((slot,i)=>[h.storage[i].id,slot]));
test('old garages start at eye height and retain addresses across empty cells, reloads and refills',()=>{
  let h=home();
  assert.deepEqual(shelfSlots(h).slice(0,3).map(shelfName),['C4','C5','C3']);
  const first=addresses(h);
  assert.equal(new Set(first.values()).size,48);
  for(const i of [23,4,1,0]){
    const item=h.storage[i];
    assert.ok(takeShelfItem(h,item));
    assert.equal(takeShelfItem(h,item),false);
    first.delete(item.id);
    h=JSON.parse(JSON.stringify(h));
    assert.deepEqual(addresses(h),first);
  }
  h.storage.push({id:'extra',kind:'table'});
  assert.equal(shelfName(addresses(h).get('extra')),'C4');
  h.shelves=[10,'piece5','piece5','removed'];
  const slots=shelfSlots(h);
  assert.equal(slots.length,new Set(slots).size);
  assert.equal(addresses(h).get('piece5'),1);
});

test('guest slots disclose occupancy only and support count-only homes',()=>{
  const slots=[3,14,18,30];
  assert.deepEqual(visitingSlots({shelfCount:4,shelfSlots:slots}),slots);
  for(const list of [undefined,['piece1'],[3,1,-1,38],[1,2,3,3],[1,2,3,50]]){
    assert.deepEqual(visitingSlots({shelfCount:4,shelfSlots:list}),shelfOrder.slice(0,4));
  }
  assert.deepEqual(visitingSlots(null),[]);
  assert.equal(visitingSlots({shelfCount:90}).length,48);
});

test('walk-up rays take the exact parcel in all 48 cells with one hit test and preserve gaps',()=>{
  const h=home(),p={x:9.61,y:.04,z:0,yaw:-Math.PI/2,pitch:0},g={p,net:{guest:false}},w=new Space(g,'demo');
  const s=w.homeStuff={root:w.dynamic,hot:[]};
  let picked;
  stockRack(g,w,s,h,item=>{picked=item;},()=>{});
  w.solid(7.51,1.25,-2.11,.85,2.5,6.69,{owner:'bays'});
  assert.equal(w.objects.size,1);
  for(const [i,slot] of shelfOrder.entries()){
    const {z,y}=shelfCell(slot);
    p.z=z;
    for(let j=0;j<6;j++){
      const v=walkingEye(p);
      p.pitch=Math.atan2(y+.15-v.y,v.x-7.93);
    }
    const target=w.target(p);
    assert.equal(target?.id,'parcel:'+slot);
    target.use();assert.equal(picked,h.storage[i]);
    p.z+=.24;
    assert.equal(w.target(p,target),target);
    assert.equal(w.target(p),null);
    p.z+=.062;assert.equal(w.target(p,target),null);
  }
  const slot=shelfOrder[0],pt=shelfCell(slot);
  p.z=pt.z;p.pitch=Math.atan2(pt.y+.15-1.63,p.x-7.93-.093);
  assert.ok(w.target(p));
  const block=w.solid(8.63,1.33,p.z,.248,1.221,.47);
  assert.equal(w.target(p),null);
  block.disabled=true;p.x=10.65;
  assert.equal(w.target(p),null);
  p.x=7.1;p.yaw=Math.PI/2;
  assert.equal(w.target(p),null);
  w.free();
});

test('one rack draw matches the box in hand and releases its instance buffer',()=>{
  const parent=new T.Group(),rack=cartonBatch(parent,shelfOrder),m=new T.Matrix4();
  let released=false;
  rack.boxes.addEventListener('dispose',()=>{released=true;});
  assert.equal(parent.children.length,1);
  for(const slot of [...shelfOrder,undefined]){
    rack.carry(slot);
    const left=new Set(shelfOrder);left.delete(slot);
    assert.equal(rack.boxes.count,left.size);
    for(let i=0;i<rack.boxes.count;i++){
      rack.boxes.getMatrixAt(i,m);
      const point=new T.Vector3().setFromMatrixPosition(m);
      const match=[...left].find(s=>point.distanceTo(shelfCell(s))<.00001);
      assert.ok(left.delete(match));
      assert.ok(Math.abs(new T.Vector3().setFromMatrixScale(m).x-cartonScale)<1e-6);
      assert.ok(point.y+.492*cartonScale<point.y+.397-.072);
    }
    assert.equal(left.size,0);
  }
  dispose(parent);assert.ok(released);
});
