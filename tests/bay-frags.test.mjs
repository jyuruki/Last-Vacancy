import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {ProvingHall} from '../src/proving-hall.js';
import {rayFor} from '../src/bay/arsenal.js';
import {canThrow,holdFrag,releaseFrag,hoverCancel} from '../src/bay/frag-guide.js';
import {FragProjection,launchFrag,advanceFrag,projectFrag,fuse} from '../src/bay/frag-flight.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' versus '+b);
function room(t){
  const n=new ProvingHall(new Scene(),{venue:'Motel',seed:716});
  t.after(()=>n.dispose());return n;
}
const pos=(x,z,pitch=0,yaw=0)=>rayFor({x,y:0,z,eye:1.54,pitch,yaw});
test('the throw releases on the near side of a wall and uses the rest of the step to rebound',t=>{
  const n=room(t),edge=n.bounds.min.z,ray=pos(0,edge+.22);
  const o=launchFrag(n,ray);near(o.p.z,edge+.054);
  let bumps=0;advanceFrag(n,o,1/60,()=>bumps++);
  assert.equal(bumps,1);assert.ok(o.v.z>0&&o.p.z>edge+.12);
  near(ray.origin.z,edge+.22);near(ray.direction.z,-1);
});
test('a real grenade and its dotted guide agree on ceiling, side, low and open throws',t=>{
  const n=room(t);
  for(const pitch of [-1.12,-.178,.025,.742,1.21])for(const yaw of [-1.452,0,.6,2.3]){
    const ray=pos(1,1,pitch,yaw),path=projectFrag(n,ray),shot=launchFrag(n,ray);
    assert.ok(path.points.length>1&&path.points.length<=40);
    for(let i=0;i<145;i++)advanceFrag(n,shot,1/60);
    assert.ok(shot.ttl>0&&shot.ttl<=1/60);
    advanceFrag(n,shot,1/60);
    assert.equal(shot.ttl,0);near(shot.p.distanceTo(path.end),0);
    assert.ok(n.bounds.containsPoint(shot.p));assert.ok(path.hits.length>0);
  }
});
test('drops settle with no floor chatter and the fuse keeps running at rest',t=>{
  const n=room(t),o={p:new Vector3(0,n.bounds.min.y+.12,0),v:new Vector3(),ttl:fuse};
  let bumps=0;
  for(let i=0;i<60;i++)advanceFrag(n,o,1/60,()=>bumps++);
  assert.equal(o.rest,true);assert.equal(o.v.length(),0);assert.ok(bumps<=1);
  const p=o.p.clone();advanceFrag(n,o,2);assert.deepEqual(o.p,p);assert.equal(o.ttl,0);
});

test('time-sliced path generation retains every impact and the final fuse position',t=>{
  const n=room(t),ray=pos(.13,1,-.32,1.31);
  const path=new FragProjection(n,ray),expected=projectFrag(n,ray);
  let ticks=0;
  while(!path.advance(0)){ticks++;assert.ok(ticks<21);}
  assert.ok(ticks>=2);assert.deepEqual(path.end,expected.end);
  assert.deepEqual(path.hits,expected.hits);assert.deepEqual(path.points,expected.points);
});
test('a grenade is charged only on a valid release, never on a cancel, an interruption or a second release',()=>{
  const commands=[];
  const g={elapsed:3,sound:{vibrate(){}},input:{takeLook:()=>({dx:.1,dy:0})},net:{},
    ui:{buttons:new Map([['tool',{getBoundingClientRect:()=>({left:10,top:50,right:80,bottom:120})}]])}};
  const local={health:95,swing:0,aidUntil:0,grenading:0,t:{stock:{grenade:1}}};
  const r={local,g,time:3,started:true,look:p=>commands.push(p),command:k=>commands.push(k)};
  holdFrag(r);assert.ok(r.priming);assert.equal(local.readyFrag,true);assert.equal(commands.length,0);
  hoverCancel(r,{action:'grenade',max:32,x:25,y:74});assert.equal(r.priming.over,true);
  releaseFrag(r,true);assert.equal(commands.length,0);
  assert.equal(local.readyFrag,false);
  holdFrag(r);releaseFrag(r,false);assert.equal(commands.length,0);
  holdFrag(r);g.panel={};releaseFrag(r,true);assert.equal(commands.length,0);
  g.panel=null;holdFrag(r);local.health=0;releaseFrag(r,true);assert.equal(commands.length,0);
  local.health=95;holdFrag(r);releaseFrag(r,true);releaseFrag(r,true);
  assert.equal(local.readyFrag,false);
  assert.deepEqual(commands,[{dx:.1,dy:0},'grenade']);
  local.t.stock.grenade=0;assert.equal(canThrow(r),false);
});
