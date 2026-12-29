import test from 'node:test';
import assert from 'node:assert/strict';
import {Space,localToWorld} from '../src/bay/space.js';
import {leafAt,leafPoint,swingAngle,hinges,receiveHinges,canOperate,openSide} from '../src/bay/hinge.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<.000001,`${a} != ${b}`);
function frame(dir=0,attrs={}){
  const people=[],g={p:{x:2,y:0,z:0},people:()=>people,net:{},sound:{play(){}}};
  const w=g.world=new Space(g,'town');
  g.travel={spaces:new Map([['town',w]])};
  const d=w.door('oak',3,0,5,dir,{width:1.8,...attrs});
  const point=(x,z,y=0)=>({...localToWorld(d,x,y,z),space:w.id});
  const run=(n,rate=60)=>{for(let i=0;i<n;i++)d.tick(1/rate);};
  return {people,w,g,d,point,run};
}

test('hinge pins, visible panel and collision centres coincide on both sides of angled frames',()=>{
  for(const dir of [0,.641,Math.PI*.5,Math.PI,-Math.PI*.5])for(const side of [-1,1]){
    const {d,run,people,point,w}=frame(dir);
    const actor=point(.32,.43*side);people.push(actor);
    assert.equal(openSide(d,actor),side);
    d.set(true,side);const pin=point(-.9,0);
    for(let i=0;i<17;i++){
      run(1,30);const l=leafAt(d);near(l.x,pin.x);near(l.z,pin.z);
      near(d.leaf.parent.rotation.y,swingAngle(d));
      d.root.updateMatrixWorld(true);
      for(const [j,b] of w.moving.entries()){
        const p=d.leaf.localToWorld(d.leaf.position.clone().set((j-2.5)*.3,1.22,0));
        near(b.x,p.x);near(b.z,p.z);near(b.y,p.y);
      }
    }
    assert.equal(d.t,1);assert.equal(d.moving,false);
    assert.equal(w.safe(point(0,0)),true);
    const far=leafPoint(leafAt(d),1.53,0,0);assert.ok(Math.hypot(pin.x-far.x,pin.z-far.z)>1.52);
    w.free();
  }
});
test('a shoulder in the arc stops a swing on either side until clear and a threshold crossing reverses a close',()=>{
  for(const rate of [30,60])for(const side of [-1,1]){
    const {d,people,point,run,w}=frame(Math.PI*.5);
    const actor=point(.05,-1*side);people.push(actor);
    d.set(true,side);run(40,rate);
    assert.ok(d.t>.1&&d.t<.49);assert.ok(d.stalled);const t=d.t;
    run(15,rate);near(d.t,t);
    actor.away=true;run(40,rate);assert.equal(d.t,1);
    d.set(false);run(4,rate);assert.ok(d.t<1);
    people.push(point(0,0));run(1,rate);assert.ok(d.open);assert.equal(d.sign,side);
    run(40,rate);assert.equal(d.t,1);
    people.length=0;d.set(false);run(40,rate);assert.equal(d.t,0);w.free();
  }
});
test('a half-open door keeps its hinge direction even when pulled from the opposite face',()=>{
  const {d,run,w}=frame();
  d.set(true,-1);run(10);d.set(false);run(2);
  const before=swingAngle(d);d.set(true,1);near(before,swingAngle(d));run(50);assert.equal(d.sign,-1);
  d.set(false);run(50);d.set(true,1);assert.equal(d.sign,1);w.free();
});
test('a loose parcel, vehicle and extended car door stop the panel at their own height',()=>{
  for(const type of ['parcel','vehicle','carDoor']){
    const {d,point,run,w}=frame();
    const object={...point(-.19,-1.12,.291),loose:true,w:.31,d:.44,h:.5,[type]:true};
    if(type==='parcel')w.stock={active:true,boxes:[object]};else w.moving.push(object);
    d.set(true);run(48);assert.ok(d.stalled);assert.ok(d.t>.1&&d.t<.8);
    object.y=3;run(48);assert.equal(d.t,1);assert.ok(!d.stalled);w.free();
  }
});
test('joining mid-swing and at rest matches the host and network interruptions never run a door through a blocker',()=>{
  const host=frame(),guest=frame();
  guest.g.net.guest=true;
  const sync=initial=>receiveHinges(guest.g,hinges(host.g.travel.spaces),initial);
  host.d.set(true);host.run(6);sync(true);assert.ok(Math.abs(guest.d.t-host.d.t)<.001);
  guest.run(120);assert.ok(guest.d.t<.46);
  host.people.push(host.point(.05,-1.25));host.run(64);sync(false);guest.run(80);
  assert.ok(host.d.stalled);assert.ok(guest.d.stalled);assert.ok(Math.abs(guest.d.t-host.d.t)<.001);
  host.people.length=0;host.run(40);sync(false);assert.equal(guest.d.t,1);assert.equal(guest.d.moving,false);
  host.d.set(false);host.run(12);sync(true);assert.equal(guest.d.open,false);
  host.run(40);sync(false);assert.equal(guest.d.t,0);
  host.w.free();guest.w.free();
});
test('operation uses the actual door range, floor and visibility from the actor',()=>{
  const {d,w,point}=frame(0,{reach:2.68});
  assert.equal(canOperate(w,d,point(0,2.66)),true);
  assert.equal(canOperate(w,d,point(0,2.97)),false);
  assert.equal(canOperate(w,d,point(.03,.7,3.1)),false);
  w.solid(d.x,1.36,d.z+1,1.5,2.72,.21);
  assert.equal(canOperate(w,d,point(0,2.28)),false);
  assert.equal(canOperate(w,d,point(0,-1.2)),true);w.free();
});

test('looking at the moving leaf still selects its handle when the original opening is behind the camera',()=>{
  const {d,w,point,run}=frame();
  d.set(true,1);run(50);
  const p={...point(.41,-1.52),yaw:-Math.PI/2,pitch:-.358};
  assert.equal(w.target(p),d.focus);assert.ok(canOperate(w,d,p));
  const edge={...point(-2.66,-1.62),yaw:Math.PI/2,pitch:-.209};
  assert.equal(w.target(edge),d.focus);assert.ok(canOperate(w,d,edge));
  const b=point(-1.496,-1.52,1.12);
  w.solid(b.x,b.y,b.z,.04,2.24,.68);
  assert.equal(w.target(edge),null);assert.ok(!canOperate(w,d,edge));
  w.free();
});

test('a guest arriving as the hand pushes the latch waits for the same release, including after a reversal',()=>{
  const host=frame(),guest=frame();
  guest.g.net.guest=true;
  const sync=initial=>receiveHinges(guest.g,hinges(host.g.travel.spaces),initial);
  host.d.set(true,1,true,true);host.run(2);sync(true);
  assert.ok(Math.abs(host.d.latchTime-guest.d.latchTime)<=.001);
  for(let i=0;i<6;i++){
    host.run(1);guest.run(1);assert.ok(Math.abs(host.d.t-guest.d.t)<.002);
    if(i<3)assert.equal(guest.d.t,0);
  }
  host.run(34);sync(false);
  host.d.set(false,1,true,true);host.run(7);
  host.d.set(true,1,true,true);sync(false);assert.equal(guest.d.latchTime,0);
  host.run(38);sync(false);assert.equal(guest.d.t,1);
  host.d.set(false);host.run(38);sync(false);assert.equal(guest.d.t,0);
  host.d.set(true,-1,true,true);host.run(2);sync(false);
  host.d.set(false,-1,true,true);host.run(1);sync(false);
  assert.equal(guest.d.t,0);assert.equal(guest.d.latchTime,0);assert.equal(guest.d.open,false);
  guest.w.free();host.w.free();
});
