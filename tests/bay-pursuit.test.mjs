import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Scene} from 'three';
import {EnemyDirector} from '../src/enemies.js';
import {inArrivalLane,exposure,takeWarning,glowWarning} from '../src/bay/approaches.js';
import {Detour,followFloor,installPursuit} from '../src/bay/field-pursuit.js';
import {RouteGrid} from '../src/native-route-grid.js';
import {pursue} from './support/bay-horde.mjs';

const point=(x,z,y=0)=>new Vector3(x,y,z);
const actor=(id,p,forward=point(0,-1))=>({id,position:p,health:100,forward});
function block(t,points=[]){
  const events=[],scene=new Scene(),m=actor('one',point(0,0));
  const n={venue:'Motel',spawn:point(0,-60),spawnYaw:0,spawnPoints:points,path:(_,q)=>[q.clone()]};
  const d=new EnemyDirector(scene,n,{onEvent:e=>events.push(e.type)});
  const run={members:new Map([[m.id,m]]),world:n,plan:{},closest:()=>m};
  const h=installPursuit(run,d);
  t.after(()=>d.dispose());
  return {n,d,m,h,run,a:h.approach,events};
}

test('five generator room walkers approach from three entrances and climb the first flight',()=>{
  const r=pursue({venue:'Motel'});
  assert.equal(r.start,'Generator Room');assert.equal(r.approaches,3);
  assert.equal(r.contacts,5);assert.equal(r.missing,0);assert.equal(r.unsafe,0);
  assert.ok(r.closest>=4.85);assert.equal(r.relocations,0);
});
test('ferry pursuit around a cable station counter reaches the cornered player in sight',()=>{
  const r=pursue({venue:'Ferry',seed:'6789125',wave:7,expand:true,motion:true,seconds:68});
  assert.equal(r.start,'Cable landing station');assert.equal(r.contacts,26);
  assert.equal(r.missing,0);assert.equal(r.relocations,0);
});
test('the protected entrance follows the authored yaw and leaves side passages available',()=>{
  const n={spawn:point(5,5),spawnYaw:-Math.PI/2};
  assert.ok(inArrivalLane(n,point(8.7,5)));
  assert.ok(inArrivalLane(n,point(5,7.72)));
  assert.ok(!inArrivalLane(n,point(5,8.7)));
  assert.ok(!inArrivalLane(n,point(8.7,5,4)));
});
test('entrances rotate away from the camera, squadmates, and the previous two slots',t=>{
  const {a,m,run,n}=block(t,[point(0,10),point(9,6),point(-9,6),point(6,11),point(3,2)]);
  const second=actor('two',point(1,9),point(0,1));run.members.set(second.id,second);
  const p=a.next(m);
  assert.ok(p.distanceTo(second.position)>4.85);assert.equal(exposure(n,second,p),0);
  second.health=0;a.recent.length=0;
  const seq=Array.from({length:8},()=>a.next(m).toArray().join());
  for(let i=0;i<6;i++)assert.equal(new Set(seq.slice(i,i+3)).size,3);
  m.transit={riding:true};assert.equal(a.next(m),null);
  m.transit=null;m.coach={};assert.equal(a.next(m),null);
  m.coach=null;m.metro={rider:true};assert.equal(a.next(m),null);
});
test('a second camera can expose a candidate hidden from the host, including over a low counter',t=>{
  const p=point(0,9),{n,a,m,run}=block(t,[p]);
  const second=actor('two',point(0,1),point(0,1));run.members.set(second.id,second);
  n.raycastDistance=(_,dir,length)=>dir.y>0?length:.9;
  assert.equal(exposure(n,m,p),0);assert.ok(exposure(n,second,p)>1);
  assert.equal(a.next(m),null);second.forward.z=-1;
  assert.deepEqual(a.next(m).toArray(),p.toArray());
});
test('an exposed mouth warns first, mirrors its geometry, cancels on approach and disposes on both peers',t=>{
  const p=point(0,-10),{a,d,m,events}=block(t,[p]),guest=block(t).d;
  assert.equal(a.next(m),null);
  d.time=.76;assert.equal(a.next(m),null);
  const w=d.spawnWarning;
  assert.ok(w);assert.equal(events[0],'spawn-warning');
  takeWarning(guest,[...p.toArray(),w.readyAt]);
  const marker=guest.spawnWarning.marker;
  let disposed=0;
  marker.traverse(q=>q.geometry.addEventListener('dispose',()=>disposed++));
  d.time=guest.time=1.52;glowWarning(d);glowWarning(guest);
  assert.deepEqual(marker.position,w.marker.position);
  assert.equal(marker.children[0].scale.z,w.marker.children[0].scale.z);
  m.position.copy(point(0,-8));d.time=2.2;
  assert.equal(a.next(m),null);assert.equal(w.marker.parent,null);
  takeWarning(guest,null);assert.equal(marker.parent,null);assert.equal(disposed,2);
  m.position.copy(point(0,0));d.time=2.56;assert.equal(a.next(m),null);
  d.time=d.spawnWarning.readyAt+.01;
  assert.deepEqual(a.next(m),p);assert.equal(d.visibleSpawn,true);
});
test('a missing floor and a newly locked gate invalidate a reserved entrance',t=>{
  const {n,m,d,a}=block(t,[point(0,11)]);
  d.started=true;d.pending=3;d.wave=1;d.nextSpawn=1;d.player=m;
  a.prime();assert.ok(a.pending);
  n.roomAt=()=>({opened:false});d.time=1;
  assert.equal(a.next(m),null);
  n.roomAt=()=>({opened:true});n.groundY=()=>-Infinity;
  assert.equal(a.next(m),null);
});
test('stalls require an unseen old and new position and preserve damage, credit, and the pending wave',t=>{
  const {n,d,h,m,events}=block(t,[point(-7,7)]);
  const e=d.spawn('normal',point(9,-7));e.health-=9;
  e.lastContext={attacker:'one',weaponId:'Pistol'};e.past.push({time:0,position:e.position.clone()});
  d.time=10;const before=[e.id,e.health,e.lastContext,d.remaining,d.kills];
  assert.equal(h.reenter(e,m),false);
  n.raycastDistance=()=>1;
  e.position.copy(point(2,1));assert.equal(h.reenter(e,m),false);
  e.position.copy(point(9,-7));e.lastDamage=9;
  e.checkpoint={member:m.id,point:e.position.clone(),since:0,next:0,attempt:0};
  h.listen(e,m);assert.equal(h.evacuated,0);
  d.time=13;h.listen(e,m);assert.equal(h.evacuated,1);
  assert.deepEqual([e.id,e.health,e.lastContext,d.remaining,d.kills],before);
  assert.equal(events.at(-1),'new-route');assert.equal(e.past.length,0);
  assert.equal(e.position.x,-7);assert.ok(e.nextAttack>e.wakeUntil&&e.wakeUntil>d.time);
});
test('local detours respect solid geometry, changing ground and a hard step limit',()=>{
  const pos=point(0,0),dest=point(3.8,0),e={position:pos};
  const n={canMove:(x,z)=>x<.86||x>2.4||Math.abs(z)>1.07,groundY:x=>x>.7?.415:0};
  dest.y=.415;
  assert.equal(followFloor(n,pos,dest),undefined);
  const job=new Detour(n,e,dest);
  let path=null;for(let i=0;i<46&&!path;i++)path=job.walk(3);
  assert.ok(path.length);let prev=pos;
  for(const p of path){assert.ok(followFloor(n,prev,p));prev=p;}
  assert.ok(prev.distanceTo(dest)<.001);
  n.groundY=x=>x>.7?.69:0;
  assert.equal(followFloor(n,pos,point(1,1.6,.69)),undefined);
});
test('a short grid connection beside a wall only samples its neighborhood',()=>{
  const grid=new RouteGrid({center:point(0,0),half:[44,44]},()=>true,(_a,_b,r)=>r<=.36);
  const a=point(-1,-3),b=point(1,2);
  const result=grid.path(a,b);
  assert.ok(result.at(-1).distanceTo(b)<.001);
  assert.ok(grid.cells.size<120);
});

test('a warning keeps its original crew member when the lead changes to another district',t=>{
  const p=point(0,-10),{a,d,m,run}=block(t,[p]);
  const far=actor('two',point(121,0));run.members.set(far.id,far);
  Object.assign(d,{started:true,pending:2,wave:4,nextSpawn:1.18,player:m});
  a.prime();assert.ok(d.spawnWarning);
  d.player=far;d.time=d.spawnWarning.readyAt+.01;
  assert.deepEqual(a.next(far),p);assert.equal(d.visibleSpawn,true);
});
test('a nearby ally looking into a marked entrance cancels it before a resident emerges',t=>{
  const p=point(0,-10),{a,d,m,run}=block(t,[p]);
  Object.assign(d,{started:true,pending:2,wave:4,nextSpawn:1.18,player:m});
  a.prime();assert.ok(d.spawnWarning);
  const near=actor('two',point(0,-3.9));run.members.set(near.id,near);
  d.time=d.spawnWarning.readyAt+.01;
  assert.equal(a.next(m),null);assert.equal(d.spawnWarning,null);assert.equal(a.turn,0);
});
test('a reserved approach survives a lead change only if its intended player is still on foot',t=>{
  const p=point(0,11),{a,d,m,run}=block(t,[p]);
  const far=actor('two',point(128,0));run.members.set(far.id,far);
  Object.assign(d,{started:true,pending:2,wave:3,nextSpawn:1.2,player:m});
  a.prime();assert.ok(a.pending);
  d.player=far;d.time=d.nextSpawn;
  assert.deepEqual(a.next(far),p);
  d.time=4;d.nextSpawn=5;d.player=m;
  a.prime();assert.ok(a.pending);
  m.coach=2;d.player=far;d.time=5;
  assert.equal(a.next(far),null);
});

test('a searched third approach breaks an alternating pair when a safe recess exists',t=>{
  for(const points of [[point(-4,9),point(4,9)],[point(-5,-10),point(5,-10)]]){
    const {a,m,n}=block(t,points);
    n.canMove=()=>true;n.groundY=()=>0;n.roomAt=()=>({id:0,opened:true});
    for(const p of points)a.record(p);
    const choice=a.pick(m,[m],null,true);
    assert.ok(choice);
    assert.ok(points.every(p=>p.distanceTo(choice.q)>2.22));
    assert.ok(choice.show);
    assert.ok(a.viable(choice.q,m));
  }
});

test('a hidden resident pacing the same corridor uses a new route after a local detour fails',t=>{
  const {n,d,h,m}=block(t,[point(-7,7)]);
  const e=d.spawn('normal',point(7,5));e.health-=14;
  n.raycastDistance=()=>1;
  for(let j=0;j<33&&!h.evacuated;j++){
    d.time=1+j*.42;e.position.x=7+(j%2?1.64:0);
    h.listen(e,m);
    if(j<14)assert.equal(h.evacuated,0);
  }
  assert.ok(h.jobs.length>0);assert.equal(h.evacuated,1);
  assert.equal(e.health,e.maxHealth-14);assert.equal(e.position.x,-7);
});
test('a player kiting the crowd, a freeze or a working detour does not trigger a relocation',t=>{
  const {n,d,h,m}=block(t,[point(-7,7)]);
  n.raycastDistance=()=>1;
  for(const kind of ['player','detour','freeze']){
    const e=d.spawn('normal',point(7,5));
    for(let j=0;j<41;j++){
      d.time+=.42;
      e.position.x=7+(j%2?1.64:0);e.position.z=kind==='detour'?5+j*.42:5;
      m.position.z=kind==='player'?j*.41:0;
      if(kind==='freeze'&&j%10===8)e.frozenUntil=d.time+.69;
      h.listen(e,m);
    }
    assert.equal(h.evacuated,0,kind);
  }
});
