import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Ray,Vector3} from 'three';
import {fight} from './support/bay-combat.mjs';
import {splitGlass,scatterArt} from '../src/bay/mirror-shot.js';
import {spill,arc} from '../src/bay/trip-fight.js';
import {FirstPersonKit} from '../src/bay/weapon-view.js';

test('Toll Collector charges on its own third round across a weapon swap and keeps a live gauge with free rounds',t=>{
  const {r,m,gun,command,tick,signals}=fight(t,'Harvester');
  const kit=Object.create(FirstPersonKit.prototype);
  m.t.guns.push({...gun,id:'Pistol'});m.infiniteUntil=20;m.health=91;
  const gauge=()=>kit.counter(m.t.guns[m.t.slot],true);
  assert.match(gauge(),/0 of 3/);
  command('fire');command('fire');assert.match(gauge(),/1 of 3/);
  command('swap');tick(1.4);assert.doesNotMatch(gauge(),/toll/);command('fire');
  command('swap');tick(2.2);command('fire');
  assert.equal(m.sequence,3);assert.equal(m.health,91);assert.match(gauge(),/2 of 3/);
  tick(3.1);command('fire');
  assert.equal(m.health,100);assert.equal(gun.mag,7);assert.match(gauge(),/0 of 3/);
  assert.equal(signals.filter(s=>s.kind==='trail'&&s.pulse).length,1);
  assert.equal(r.fx.active.filter(o=>o.shape==='ring').length,1);
});

function block(world,...boxes){
  const obstacles=boxes.map(([a,b])=>new Box3(new Vector3(...a),new Vector3(...b)));
  world.raycastDistance=(p,dir,max)=>{
    const ray=new Ray(p,dir);
    for(const box of obstacles){
      const hit=ray.intersectBox(box,new Vector3());
      if(hit)max=Math.min(max,hit.distanceTo(p));
    }
    return max;
  };
}

test('splash crosses a low rail while a full shutter, another floor and a converted target stay protected',t=>{
  const {r,enemy}=fight(t,'Plasma'),p=new Vector3(0,1.51,0);
  const open=enemy(-2),behind=enemy(-2),up=enemy(-2),charmed=enemy(-2),direct=enemy(-1);
  behind.position.x=2;up.position.y=2.99;charmed.convertedUntil=7;
  const all=[open,behind,up,charmed,direct];
  for(const e of all){e.health=e.maxHealth=500;e.traits.clear();}
  block(r.world,[[-2,0,-1.1],[2,.91,-.93]],[[.8,0,-1.22],[1.12,2.1,-.76]],[[-4,2.35,-4],[4,2.55,3]]);
  const n=spill(r,p,4,80,{weaponId:'Plasma',attacker:'one'},direct);
  assert.equal(n,1);assert.deepEqual(all.map(e=>e.health),[420,500,500,500,500]);
  assert.equal(open.lastContext.attacker,'one');assert.equal(open.lastContext.chainDepth,1);
});

test('an indirect plasma hit gives feedback and an electrical arc skips a converted body',t=>{
  const {r,d,m,enemy,signals,command}=fight(t,'Plasma');
  const foe=enemy(-10.78);foe.position.x=.74;foe.health=foe.maxHealth=505;
  d.raycast=()=>[];command('fire');
  assert.ok(foe.health<505);assert.equal(signals.filter(s=>s.kind==='hit').length,1);
  const ally=enemy(-9.7);ally.convertedUntil=8;const safe=ally.health;
  const count=arc(r,m,21,new Vector3(0,1,-9),null,2,3.4);
  assert.equal(count,1);assert.equal(ally.health,safe);
});

test('mirror cuts stop at the first body, respect a shutter and carry the original shooter',t=>{
  const p=new Vector3(0,1.14,0),forward=new Vector3(0,0,-1);
  for(const closed of [true,false]){
    const {r,enemy,signals}=fight(t,'Fracture');
    const direct=enemy(-.15),target=enemy(-1.41),back=enemy(-2.88);
    for(const e of [direct,target,back]){e.health=e.maxHealth=500;e.traits.clear();}
    if(closed)block(r.world,[[-4,0,-1.1],[4,3,-.86]]);
    const hits=splitGlass(r,p,forward,direct,90,{weaponId:'Fracture',attacker:'guest',shotId:34},0);
    assert.equal(hits,closed?0:1);
    assert.equal(direct.health,500);assert.equal(back.health,500);
    if(closed)assert.equal(target.health,500);
    else{
      assert.ok(target.health<500);assert.equal(target.lastContext.attacker,'guest');
      assert.equal(target.lastContext.shotId,34);assert.equal(target.lastContext.kind,'shard');
    }
    const {cuts}=signals[0];assert.equal(cuts.length,21);
    if(closed)assert.ok(cuts[2]>=-86);else assert.ok(cuts[2]<-86&&cuts[2]>-141);
  }
});

test('a radial volley cannot stack multiple cuts on one blocker or chain through a temporary ally',t=>{
  const {r,enemy,d,signals}=fight(t,'RealityFracture');
  const e=enemy();e.health=e.maxHealth=400;e.traits.clear();
  const p=new Vector3(0,.17,-1.43),dir=new Vector3(0,-1,0);
  d.raycast=()=>[{enemy:e,distance:.73,region:'torso',point:p}];
  const fire=()=>splitGlass(r,p,dir,null,100,{weaponId:'RealityFracture',attacker:'one'},2);
  e.convertedUntil=4;assert.equal(fire(),0);assert.equal(e.health,400);
  e.convertedUntil=0;assert.equal(fire(),1);assert.ok(e.health>346&&e.health<365);
  const event=signals[0];assert.equal(event.cuts.length,27);
  for(let i=1;i<27;i+=3)assert.ok(event.cuts[i]>0);
  assert.ok(JSON.stringify(event).length<267);
});

test('the guest replays only the actual cuts, works with a reduced effect budget and frees the pool',t=>{
  const {r,signals,command}=fight(t,'Fracture');
  command('fire');
  const msg=JSON.parse(JSON.stringify(signals.find(e=>e.kind==='shatter')));
  assert.ok(msg.cuts.length);assert.equal(r.fx.zones.length,1);
  const other=fight(t);
  other.d.raycast=()=>assert.fail('No guest damage simulation');
  for(const low of [true,false]){
    other.g.opt.power=low;
    scatterArt(other.r,msg);
    assert.equal(other.r.fx.active.length,msg.cuts.length/3);
    for(let i=0;i<14;i++)other.r.fx.tick(1/60);
    assert.equal(other.r.fx.active.length,0);assert.equal(other.r.fx.shared.remote.size,0);
    assert.equal(other.r.fx.pool.length,msg.cuts.length/3);
  }
});

test('a head-height gravity well draws visible walkers inward while cover, friends, rides and bosses resist',t=>{
  const {r,m,enemy,d}=fight(t,'Singularity');
  const open=enemy(-2.3),wall=enemy(-2.3),ally=enemy(-2.3),ride=enemy(-2.3);
  wall.position.x=1.75;ally.convertedUntil=10;ride.zipRide={riding:true,dispose(){}};
  const boss=d.spawn('boss',new Vector3(-1.87,0,-1.1),{practice:true,wave:8,species:1});
  for(const e of [open,wall,ally,ride,boss])e.health=e.maxHealth=500;
  block(r.world,[[.7,0,-1.5],[1.3,4,-.7]]);
  r.fx.zone(m,'gravity',new Vector3(0,1.75,0),3.7,2,12,'Singularity');
  for(let i=0;i<23;i++){
    r.time=m.time=d.time=1+i/60;r.fx.tick(1/60);
  }
  assert.ok(open.position.z>-1.25&&open.stunUntil>r.time&&open.health<500);
  assert.ok(Math.abs(open.position.x)>.03);
  assert.equal(wall.health,500);assert.equal(wall.position.z,-2.3);assert.ok(!(wall.stunUntil>r.time));
  assert.equal(ally.health,500);assert.equal(ally.position.z,-2.3);assert.equal(ride.position.z,-2.3);
  assert.equal(boss.position.x,-1.87);assert.ok(boss.health<500&&!(boss.stunUntil>r.time));
});

test('a rising shock throws in opposite directions, then yields to a real landing before a second impulse',t=>{
  const {r,m,enemy,d}=fight(t,'GravityBreaker');
  const pair=[enemy(),enemy()];
  for(const [i,e] of pair.entries()){e.position.x=i?1:-1;e.health=e.maxHealth=1400;}
  const fire=()=>{r.fx.zone(m,'lift',new Vector3(0,1,-3),2.5,1.6,10,'GravityBreaker');r.fx.tick(1/60);};
  fire();
  const first=pair.map(e=>e.launchVelocity.clone());
  assert.ok(first[0].x<-1&&first[1].x>1);
  fire();
  for(const [i,e] of pair.entries()){
    assert.deepEqual(e.launchVelocity,first[i]);
    for(let j=0;j<125&&e.launchVelocity;j++)d._tickLaunched(e,1/60);
    assert.equal(e.position.y,0);assert.equal(e.launchVelocity,null);
    assert.ok(Math.abs(e.position.x)>2);
  }
});
