import test from 'node:test';
import assert from 'node:assert/strict';
import {Space} from '../src/bay/space.js';
import {cartonScale} from '../src/bay/catalogue.js';
import {doorwayOccupied} from '../src/bay/garage-door.js';
import {obstructed} from '../src/bay/hinge.js';
import {carrySpace,carryCentre,carryPush,carriedBy} from '../src/bay/carry-space.js';

function walk(w,p,dx,dz,dt=1/60,catching=false){
  const {x,z}=p;
  w.move(p,dx,dz,.306);carrySpace(w,p,x,z,dt,catching);
}
function corners(p){
  const centre=carryCentre(p),c=Math.cos(p.yaw),s=Math.sin(p.yaw),out=[];
  for(const a of [-1,1])for(const b of [-1,1]){
    const side=a*.347*cartonScale,depth=b*.28*cartonScale;
    out.push({x:centre.x+c*side+s*depth,z:centre.z+s*side-c*depth});
  }
  return out;
}
test('the carried carton stops at hairline panels and preserves tangential movement',()=>{
  const w=new Space({},'sample');
  w.solid(0,1,0,40,2,.008);
  for(const pitch of [0,-.48,-1.15])for(const yaw of [-.88,-.31,0,.31,.88]){
    const p={x:0,z:2,y:0,pitch,yaw};
    for(let i=0;i<45;i++){
      walk(w,p,.041,-6.35/60);
      for(const corner of corners(p))assert.ok(corner.z>.004);
      assert.ok(p.z>.306);
    }
    assert.ok(Math.abs(p.x-.041*45)<.0001);
    assert.equal(carryPush(w,p),undefined);
    const end={...p};
    for(let i=0;i<45;i++)walk(w,p,0,0);
    assert.deepEqual(p,end);
  }
  w.free();
});
test('a pickup against the rack makes room gradually and clears both boards and inside corners',()=>{
  const w=new Space({},'sample');
  w.solid(0,1,0,6,2,.08);w.solid(0,1,0,.08,2,6);
  const p={x:.346,y:0,z:.346,pitch:0,yaw:-Math.PI/4};
  for(let i=0;i<20;i++){
    const {x,z}=p;
    walk(w,p,0,0,1/60,true);
    assert.ok(Math.hypot(p.x-x,p.z-z)<.0461);
    assert.ok(p.x>=.346&&p.z>=.346);
  }
  assert.equal(carryPush(w,p,true),undefined);
  for(const corner of corners(p))assert.ok(corner.x>.04&&corner.z>.04);
  w.free();
});
test('a normal door, a low coffee table and disabled collision do not snag the load',()=>{
  const w=new Space({},'sample');
  for(const s of [-1,1])w.solid(s*1.01,1,0,1.07,2.1,.17);
  w.solid(0,1,0,.92,2.1,.1,{disabled:true});
  w.solid(0,.23,-2.1,1.4,.46,1.2);
  for(const pitch of [-.99,0]){
    const p={x:0,z:1.2,y:0,pitch,yaw:0};
    for(let i=0;i<52;i++)walk(w,p,0,-.045);
    assert.ok(p.z< -1&&Math.abs(p.x)<.001);
    assert.equal(carryPush(w,p),undefined);
  }
  w.free();
});
test('both the rolling gate and closing house doors see a carton before the carrier reaches them',()=>{
  const p={x:10.9,y:.04,z:5.29,pitch:0,yaw:Math.PI};
  const door={x:10.9,y:.04,z:6,dir:0,width:1.68,height:2.4,sign:1,t:1,open:false};
  const w={id:'town',g:{p},moving:[]};
  assert.equal(obstructed(w,door,.94,[p]),false);
  assert.equal(doorwayOccupied([p]),false);
  w.g.activity={id:'place',boxed:true};
  assert.equal(obstructed(w,door,.94,[p]),true);
  assert.equal(doorwayOccupied([p],null,null,w.g),true);
  const friend={...p,held:'box:stool'};
  assert.ok(carriedBy(friend));
  assert.ok(doorwayOccupied([friend]));
  friend.held='arrange';assert.equal(doorwayOccupied([friend]),false);
  friend.held='place';friend.away=true;assert.equal(doorwayOccupied([friend]),false);
  p.yaw=0;assert.equal(doorwayOccupied([p],null,null,w.g),false);
});