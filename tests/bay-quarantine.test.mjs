import test from 'node:test';
import assert from 'node:assert/strict';
import {blank} from '../src/bay/save.js';
import {newDrill,joinDrill,lodge,length,lanes,rails,stepDrill,sightTarget,fireDrill,recordDrill,targetPose,reloadDrill} from '../src/bay/quarantine-data.js';
import {installGalleryRange} from '../src/bay/quarantine.js';
import {Party} from '../src/bay/net.js';

const aim=(board,origin,t,height=1.207)=>{
  const q=targetPose(board,t);
  const x=q.x-origin.x,z=origin.z-q.z-Math.sin(q.tilt)*height;
  return [Math.atan2(x,z),Math.atan2(q.y+Math.cos(q.tilt)*height-1.59,Math.hypot(x,z))];
};
function exercise(){
  const d=newDrill('paired'),a=joinDrill(d,'A',0,'Pistol'),b=joinDrill(d,'B',1,'SMG');
  while(d.t<.21)stepDrill(d,1/60);
  return {a,b,d};
}
test('the house and plate range are independent of the level three range and motel finishes',()=>{
  const s=blank(),h=JSON.stringify(s.home);
  delete s.lv.trim;assert.deepEqual(lodge(s),{trim:0,open:false});
  s.xp=319;s.lv.trim=3;assert.deepEqual(lodge(s),{trim:0,open:false});
  s.xp++;assert.deepEqual(lodge(s),{trim:3,open:true});
  assert.equal(JSON.stringify(s.home),h);
});
test('a station is exclusive and a late return preserves score and magazine',()=>{
  const {a,b,d}=exercise();
  assert.equal(joinDrill(d,'A',2,'Pistol'),undefined);
  assert.equal(joinDrill(d,'D',0,'Pistol'),undefined);
  assert.equal(joinDrill(d,'D',2,'Unknown'),undefined);
  assert.equal(joinDrill(d,'D',9,'SMG'),undefined);
  assert.equal(joinDrill(d,'D',2.5,'SMG'),undefined);
  a.active=false;a.mag=2;a.score=100;
  assert.equal(joinDrill(d,'A',0,'SMG'),undefined);
  const again=joinDrill(d,'A',3,'Pistol');
  assert.equal(again.mag,2);assert.equal(again.score,100);
  assert.equal(b.lane,1);assert.equal(d.players.length,2);
});
test('one simultaneous hit, one dry miss, shared total and a real reload',()=>{
  const {a,b,d}=exercise(),o=d.picks[0];
  const first=aim(o,lanes[0],d.t),second=aim(o,lanes[1],d.t);
  assert.equal(sightTarget(d,lanes[0],...first).gold,true);
  assert.equal(fireDrill(d,a,...first).score,100);
  assert.equal(fireDrill(d,b,...second).miss,true);
  assert.equal(d.score,100);assert.equal(a.mag,11);
  assert.equal(fireDrill(d,a,...first),undefined);
  assert.equal(reloadDrill(d,a),true);
  assert.equal(reloadDrill(d,a),false);
  assert.equal(fireDrill(d,a,...first),undefined);
  while(a.reloadUntil)stepDrill(d,1/60);
  assert.equal(a.mag,12);assert.equal(a.shots,1);
  assert.equal(fireDrill(d,a,NaN,.1),undefined);
  assert.equal(a.mag,12);
});
test('four stations see the same targets at both simulation rates, with no shooting a hidden rail',()=>{
  for(const dt of [1/30,1/60]){
    const d=newDrill('675441');
    for(let i=0;i<4;i++)joinDrill(d,'player'+i,i,'Pistol');
    let stopped=0;const seen=new Set(),cross=new Set();
    while(d.t<length){
      if(stepDrill(d,dt))stopped++;
      assert.ok(d.picks.length<=rails);
      assert.equal(new Set(d.picks.map(o=>o.slot)).size,d.picks.length);
      for(const o of d.picks){
        if(o.shield)cross.add(o.n);
        seen.add(o.n);
        const mid=targetPose(o,d.t);
        if(d.t>=length||!mid.ready)continue;
        for(const at of lanes){
          const shot=sightTarget(d,at,...aim(o,at,d.t));
          assert.ok(shot);
        }
      }
    }
    assert.ok(seen.size>60&&cross.size>=5);assert.equal(stopped,1);
    assert.equal(stepDrill(d,.1),false);
    assert.equal(fireDrill(d,d.players[0],.2,-.08),undefined);
  }
});

test('overshooting a protected board breaks the streak and only completed practice records survive',()=>{
 const s=blank(),d=newDrill('score'),a=joinDrill(d,'A',2,'Pistol');
 d.t=1;
 const fire=(shield)=>{
   const o={slot:2,born:d.t-.3,end:d.t+1,speed:1,direction:1,shield};
   d.picks=[o];
   const f=fireDrill(d,a,...aim(o,lanes[2],d.t,1.886));
   d.t+=.35;
   return f;
 };
 for(let j=0;j<4;j++)assert.equal(fire(false).score,100);
 assert.equal(fire(false).score,200);
 assert.equal(fire(true).score,-80);assert.equal(a.peak,5);assert.equal(a.chain,0);assert.equal(d.score,520);
 const {key,hits,crit,bad,peak,shots,score}=a,body={key,hits,crit,bad,peak,shots,score,team:d.score};
 assert.equal(recordDrill(s,{...body,hits:9}),false);assert.equal(recordDrill(s,{...body,team:5}),false);
 assert.equal(s.lv.range,undefined);
 assert.equal(recordDrill(s,body),true);assert.equal(s.lv.range.best,d.score);
 assert.equal(s.cash,95);assert.deepEqual(s.mastery,{});assert.deepEqual(s.supply.ammo,{});
});
test('a host validates room, level, booth, distance and stock, then drops the last abandoned round',()=>{
 const s=blank(),g={s,world:{id:'motel'},systems:[],p:{x:lanes[1].x,y:0,z:-9.67,yaw:0,pitch:0},elapsed:49};
 g.net=new Party(g);installGalleryRange(g);const controller=g.galleryRange;
 const join=()=>g.net.execute(s.id,'gallery',{op:'join',lane:1,key:'SMG'});
 assert.equal(join().ok,false);s.xp=320;g.world.id='town';assert.equal(join().ok,false);
 g.world.id='motel';g.p.x=0;assert.equal(join().ok,false);g.p.x=lanes[1].x;
 assert.equal(join().ok,true);
 assert.equal(join().ok,false);
 const d=controller.round;
 assert.equal(g.net.execute(s.id,'gallery',{op:'fire',at:0,seed:'wrong'}).ok,false);
 const fire=()=>g.net.execute(s.id,'gallery',{op:'fire',at:0,seed:d.seed});
 assert.equal(fire().ok,false);
 Object.assign(g.p,lanes[1]);assert.equal(fire().ok,true);assert.equal(d.players[0].shots,0);
 g.net.channels.get('gallery').leave(s.id);
 assert.equal(controller.round,null);assert.equal(s.lv.range,undefined);
});
