import test from 'node:test';
import assert from 'node:assert/strict';
import {expedition,routes,bossRoom,roomById,rituals,gateOpen,recordClear} from '../src/bay/bell-routes.js';
import {trail,nextGuide,markPath,destination,trailOrigin,journeyStep} from '../src/bay/bell-trail.js';
import {passagePoints} from '../src/bay/bell-vault.js';
import {bearing,wrap,dist} from '../src/bay/math.js';

for(const key in routes)test(routes[key].dungeon+' lights lead through each prerequisite without crossing a closed seal',()=>{
 for(let seed=0;seed<80;seed++){
  const r=expedition(key,'guide-'+seed);
  let start=r.checkpoint;
  for(let n=0;n<9;n++){
   const plan=trail(r,start);
   assert.ok(plan);
   const {path,stop}=plan;
   assert.equal(path[0],start);
   for(let i=1;i<path.length;i++){
    const a=roomById(r,path[i-1]),b=roomById(r,path[i]);
    const l=r.layout.links.find(l=>l.a===a.id&&l.b===b.id||l.a===b.id&&l.b===a.id);
    assert.ok(l&&gateOpen(r,l.gate));
    const mark=nextGuide(r,a,plan.goal).point;
    assert.ok(mark);
    assert.ok(Math.abs(wrap(mark.yaw-bearing(a,b)))<.01);
   }
   if(stop===plan.goal){start=stop;break;}
   const q=roomById(r,stop);assert.ok(rituals[q.kind]||q.mobs.length);
   if(rituals[q.kind])r.solved[q.kind]={complete:true};
   recordClear(r,q.id);start=q.id;
  }
  assert.equal(start,bossRoom(r).id);
 }
});
test('Light choice follows the expedition identity, not a friend with the same map seed',()=>{
 const r=expedition('spire','own'),other=expedition('spire','own'),h={};
 markPath(r,h,bossRoom(r).id);
 assert.equal(destination(other,h),null);
 assert.equal(destination(r,JSON.parse(JSON.stringify(h))),bossRoom(r));
 markPath(r,h,null);assert.equal(destination(r,h),null);
});
test('Every lit passage stays on the stairs when walking either way',()=>{
 for(const key in routes){
  const r=expedition(key,17);r.victory=true;
  for(const l of r.layout.links)for(const [from,to] of [[l.a,l.b],[l.b,l.a]]){
   const a=roomById(r,from),b=roomById(r,to),{p,u,height}=passagePoints(a,b);
   for(const t of [.13,.337,.714,.811]){
    const point={x:p.x+(u.x-p.x)*t,z:p.z+(u.z-p.z)*t};
    const guide=nextGuide(r,point,b.id);
    assert.equal(trailOrigin(r,point).id,t<.5?from:to);
    assert.ok(Math.abs(wrap(guide.point.yaw-bearing(a,b)))<.015);
    assert.ok(Math.abs(guide.point.y-height(guide.point.x,guide.point.z))<.005);
    assert.ok(dist(guide.point,b)<dist(point,b));
   }
  }
 }
});

test('Journey names the same first seal as the map and follows a personal light through a reload',()=>{
 for(const key of Object.keys(routes)){
  const r=expedition(key,'book'),hero={},p=roomById(r,r.checkpoint);
  const first=journeyStep(r,hero,p);
  assert.equal(first.stop,trail(r,p.id).stop);
  assert.equal(first.target,bossRoom(r).id);
  const stop=roomById(r,first.stop);
  if(key==='spire')assert.ok(stop.mobs.length&&first.detail.includes('sentries'));
  else assert.equal(first.detail,rituals[stop.kind][1]);
  markPath(r,hero,first.target);
  const saved=structuredClone(hero);
  const active=journeyStep(r,saved,stop);
  assert.ok(active.lit&&active.here);assert.equal(active.target,'');
  if(rituals[stop.kind])r.solved[stop.kind]={complete:true};
  recordClear(r,stop.id);
  assert.notEqual(journeyStep(r,saved,stop).stop,stop.id);
  markPath(r,saved,p.id);
  const back=journeyStep(r,saved,stop);assert.equal(back.stop,p.id);
  assert.equal(journeyStep(r,{},p).lit,false);
 }
});
