import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {Space} from '../src/bay/space.js';
import {armorPoint,guardPoint,impactPan,impactTime,rebound} from '../src/bay/bell-impact.js';
import {knightPose} from '../src/bay/bell-arms.js';
import {dispose} from '../src/bay/kit.js';
import {BellArena,packetHero} from '../src/bay/bell-fight.js';
import {blank} from '../src/bay/save.js';
import {ensureKnight,makeLoadout} from '../src/bay/bell-data.js';
import {advanceArrow,arrowFlight} from '../src/bay/bell-arrows.js';
import {createEnemy} from '../src/bay/bell-foes.js';

const actor={id:'guest',space:'bell',x:0,y:0,z:0,yaw:0,pitch:0};
test('spark positions meet the shield face and axe shaft before the recoil',t=>{
 const rig={rig:new Group()};t.after(()=>dispose(rig.rig));
 for(const slot of [0,2])for(const yaw of [0,1.38,Math.PI,-1.2]){
  const p={...actor,yaw},h={p,slot,guard:true,clash:impactTime};
  const {hands}=knightPose(rig,h,0,p);const k=rig.armsKit;
  const actual=slot?k.u.localToWorld(new Vector3(0,.27,0)):k.v.localToWorld(new Vector3(0,0,.119));
  actual.applyAxisAngle(new Vector3(0,1,0),Math.PI-yaw);
  assert.ok(actual.distanceTo(guardPoint(h))<.064);
  const before=hands[slot?0:1][2];h.clash-=.061;
  assert.ok(rebound(h)>.45);
  assert.ok(knightPose(rig,h,.061,p).hands[slot?0:1][2]<before-.073);
 }
});
test('a tapped parry keeps its visual impact after release and allows an immediate answer',()=>{
 for(const slot of [0,2]){
  const events=[],book=ensureKnight(blank().bell);book.weapon=slot;book.cityCleared.watch=true;
  const z=new BellArena(new Space({},'bell'),book,{effect:(area,e)=>events.push(e),hint(){},save(){}});
  const h=z.visit(actor,makeLoadout(book));h.invincible=0;
  const e=createEnemy({kind:'warden',x:0,y:0,z:-1.94},'watch');
  z.command(actor,{type:'guard'});z.hurt(h,e,19);z.command(actor,{type:'guardEnd',tap:true});
  assert.deepEqual(events.find(e=>e.kind==='parry').point,guardPoint(h));
  assert.equal(h.guard,false);assert.ok(packetHero(h).clash);
  assert.equal(z.command(actor,{type:'press'}).ok,true);
  assert.equal(packetHero(h).clash,undefined);assert.equal(h.action,slot?'counter':'riposte');
 }
});
test('a piercing arrow keeps a different surface contact for each victim',()=>{
 const w=new Space({},'bell');
 const m=arrowFlight(w,actor,1);m.pierce=2;
 const victims=[-2.974,-3.086].map((z,i)=>createEnemy({x:0,y:0,z,kind:'warden'},'watch',i));
 const points=[];
 for(let i=0;i<5&&m.life>0;i++)advanceArrow(w,m,victims,1/30,(_,high,point)=>points.push(point));
 assert.equal(points.length,2);assert.ok(points[0].z>points[1].z+.088);
 for(const [i,p] of points.entries()){
  assert.ok(p.z>victims[i].z);assert.ok(p.y>.82);
  const facing=armorPoint({p:actor},victims[i]);assert.ok(facing.z>victims[i].z);
 }
});
test('camera-relative stereo preserves centre, changes side on a half turn and avoids close hard pans',()=>{
 const right={x:6,z:0};
 assert.ok(impactPan(actor,0,right)>.82&&impactPan(actor,Math.PI,right)<-.82);
 assert.ok(Math.abs(impactPan(actor,Math.PI/2,right))<.001);
 assert.ok(impactPan(actor,0,{x:.23,z:0})<.12);
 assert.equal(impactPan(actor,1.844,actor),0);
});
