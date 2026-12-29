import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Object3D,Group,Matrix4,Ray} from 'three';
import {Range,rangeArt} from '../src/bay/arsenal.js';
import {plateContact,tipPlate} from '../src/bay/plate-rack.js';
import {dispose} from '../src/bay/kit.js';
import {WEAPON_BY_ID} from '../src/data.js';

function lane(key='Burst',count=12){
  const g={p:{x:0,y:0,z:0,yaw:0,pitch:0,eye:1.6},clock:()=>0,s:{receipts:{}},
    sound:{play(){},vibrate(){}},ui:{flash(){}},opt:{},input:{},tell(){}};
  const centers=Array.from({length:count},(_,i)=>({node:new Object3D(),center:new Vector3(i,1.6,-5)}));
  const r=new Range(g,{centers,yaw:0},key,{});
  r.kit={fire(){},free(){}};
  r.reset();
  const ticks=n=>{for(let i=0;i<n;i++)r.tick(1/60);};
  const fire=()=>{r.act('main','down');r.act('main','up');};
  return {r,g,ticks,fire,w:WEAPON_BY_ID[key]};
}

test('tap emits three rounds with a chance to swing the muzzle between them',()=>{
  const {r,g,ticks,fire,w}=lane();
  fire();assert.equal(r.mag,w.magazine-1);assert.equal(r.hits,1);
  g.p.yaw=Math.atan2(1,5);ticks(4);assert.equal(r.hits,1);ticks(1);assert.equal(r.hits,2);
  g.p.yaw=Math.atan2(2,5);ticks(5);assert.equal(r.hits,3);
  assert.equal(r.mag,w.magazine-3);
  fire();assert.equal(r.mag,w.magazine-3);
  ticks(4);assert.equal(r.mag,w.magazine-4);
});

test('cancel or pause stops a burst and a held automatic trigger',()=>{
  for(const key of ['Burst','SMG']){
    const {r,g,ticks,w}=lane(key);
    r.act('main','down');r.act('main','cancel');ticks(20);assert.equal(r.mag,w.magazine-1);
    r.act('main','down');g.panel={};ticks(2000);assert.equal(r.done,false);
    g.panel=null;ticks(60);assert.equal(r.mag,w.magazine-2);assert.equal(r.pressed,false);
    r.act('main','down');ticks(14);assert.ok(r.mag<=w.magazine-5);
    r.suspend();const mag=r.mag;ticks(30);assert.equal(r.mag,mag);
  }
});

test('an empty magazine starts a free reload which can never continue after Again',()=>{
  const {r,g,ticks,fire,w}=lane('Coach');
  fire();ticks(30);fire();ticks(15);assert.ok(r.reload>0);assert.equal(r.mag,0);
  ticks(Math.ceil(w.reload*60));assert.equal(r.reload,0);assert.equal(r.mag,w.magazine);
  r.act('second','down');fire();r.act('extra','down');assert.ok(r.reload>0);
  r.done=true;r.act('use','down');
  assert.equal(r.mag,w.magazine);assert.equal(r.ads,false);assert.equal(r.reload,0);assert.equal(r.hits,0);
  assert.equal(g.p.pitch,0);assert.equal(r.remaining,30);assert.equal(r.startAt,null);
  assert.ok(r.r.centers.every(c=>!c.hit&&c.node.rotation.x===0));
  fire();assert.equal(r.hits,1);
});

test('thirty seconds run from first hit. No scoring or spending after the bell',()=>{
  const {r,g,ticks,fire,w}=lane('Pistol');
  g.p.yaw=2;ticks(2100);fire();ticks(30);assert.equal(r.startAt,null);
  g.p.yaw=0;fire();ticks(1801);assert.equal(r.done,true);
  g.p.yaw=Math.atan2(1,5);fire();assert.equal(r.mag,w.magazine-2);assert.equal(r.hits,1);
});

test('the last plate stops a burst and gives one clean finish',()=>{
  const {r,g,ticks,fire,w}=lane();
  let wins=0;
  r.r.id='west';g.reward=(key,amount)=>{g.s.receipts[key]=1;wins++;assert.equal(amount,25);};
  for(let j=0;j<2;j++){
    r.hits=11;fire();ticks(30);assert.equal(r.hits,12);assert.equal(r.done,true);
    assert.equal(r.mag,w.magazine-1);assert.equal(wins,1);r.act('use','down');
  }
});

for(const yaw of [0,Math.PI/2])test('all plates fall onto local stops and misses stay at the backstop for wall '+yaw,t=>{
  const w={fixed:new Group(),dynamic:new Group(),cleanup:[],solid(){}};
  rangeArt(w,w.fixed,-2,3,yaw,'west');
  t.after(()=>{for(const fn of w.cleanup)fn();dispose(w.fixed);dispose(w.dynamic);});
  const r=w.range,root=w.dynamic.children[0],[plates,marks]=root.children;
  root.updateMatrixWorld(true);
  assert.ok(plates.isInstancedMesh);
  assert.equal(plates.count,12);
  assert.equal(root.children.length,2);
  const normal=new Vector3(-Math.sin(yaw),0,Math.cos(yaw));
  const eye=new Vector3(r.x,1.59,r.z),ray=new Ray(eye);
  const matrix=new Matrix4();
  for(const c of r.centers){
    plates.getMatrixAt(c.index,matrix);
    const face=new Vector3(0,.39,.058).applyMatrix4(matrix).applyMatrix4(root.matrixWorld);
    assert.ok(face.distanceTo(c.center)<1e-6);
    ray.direction.subVectors(c.center,eye).normalize();
    const hit=plateContact(r,ray);
    assert.equal(hit.plate,c);assert.equal(hit.inner,true);
    ray.direction.y+=.041;ray.direction.normalize();
    assert.equal(plateContact(r,ray).inner,false);
    c.hit=true;c.speed=7;
    for(let f=0;f<60;f++)if(tipPlate(c,1/60))r.rack.write(c);
    plates.getMatrixAt(c.index,matrix);
    const down=new Vector3(0,0,1).transformDirection(matrix).transformDirection(root.matrixWorld);
    assert.ok(down.y<-.9999);
    assert.equal(c.rest,true);
    const top=new Vector3(0,.75,0).applyMatrix4(matrix).applyMatrix4(root.matrixWorld);
    assert.ok(top.sub(c.center).dot(normal)>.67);
  }
  ray.direction.copy(normal);
  assert.ok(!r.rack.miss(ray));
  ray.direction.negate();
  for(let i=0;i<100;i++)assert.ok(r.rack.miss(ray));
  assert.equal(marks.count,16);
  marks.getMatrixAt(0,matrix);
  const mark=new Vector3().applyMatrix4(matrix).applyMatrix4(root.matrixWorld);
  assert.ok(ray.distanceToPoint(mark)<1e-5);
  r.rack.reset();assert.equal(marks.count,0);
});

test('an early tap waits for the cycle and retains the original aim point at low frame rates',()=>{
  const {r,g,ticks,fire,w}=lane('Pistol');
  fire();ticks(5);g.p.yaw=Math.atan2(1,5);fire();fire();
  assert.equal(r.mag,w.magazine-1);
  g.p.yaw=Math.atan2(2,5);ticks(6);
  assert.equal(r.hits,2);assert.equal(r.r.centers[1].hit,true);
  assert.equal(r.r.centers[2].hit,false);
  ticks(5);r.act('main','down');r.act('main','cancel');ticks(12);
  assert.equal(r.mag,w.magazine-2);
});
