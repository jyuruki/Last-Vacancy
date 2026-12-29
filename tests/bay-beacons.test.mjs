import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Scene} from 'three';
import {EnemyDirector} from '../src/enemies.js';
import {Trip} from '../src/bay/trip.js';
import {Site} from '../src/bay/trip-site.js';
import {installPursuit} from '../src/bay/field-pursuit.js';
import {watchBeacon,scanBeacons} from '../src/bay/beacons.js';
import {limbHits} from '../src/bay/limbs.js';

const point=(x,z,y=0)=>new Vector3(x,y,z);
const person=(id,z=38)=>({id,health:100,maxHealth:100,position:point(0,z),velocity:point(0,0),yaw:0,pitch:0,forward:point(0,-1),t:{cash:0,xp:0,parts:{}}});
function setup(t,guardian){
  const local=person('one'),guest=person('two'),third=person('three'),fourth=person('four');
  const spot={index:0,roomId:0,type:'hunt',pos:point(0,0),guardian,model:{}};
  const n={venue:'Motel',spawn:point(0,-60),rooms:[{opened:true}],path:(_,q)=>[q.clone()],raycastDistance:(a,dir,len)=>n.closed?.03:len};
  const run={time:0,world:n,plan:{},members:new Map([local,guest,third,fourth].map(a=>[a.id,a])),host:true,local,
    signal(){},message(){},closest:Trip.prototype.closest,kill:Trip.prototype.kill};
  const site=run.site=Object.assign(Object.create(Site.prototype),{n,run,spots:[spot]});
  const hits=[];
  const d=run.director=new EnemyDirector(new Scene(),n,{onKill:(e,c)=>run.kill(e,c),onPlayerHit:x=>hits.push(x)});
  d.limbs=limbHits;
  installPursuit(run,d);t.after(()=>d.dispose());
  const walk=(seconds=1)=>{
    for(let j=0;j<Math.round(seconds*60);j++){
      run.time+=1/60;
      if(j%9===0&&!spot.done)watchBeacon(site,spot);
      d.update(1/60,run.time,local);
    }
  };
  return {site,n,d,run,spot,local,guest,third,fourth,hits,walk};
}

test('a dormant target requires a living player and a clear approach, then pursues around corners without stopping a wave',t=>{
  const {n,site,spot,guest,local,walk,d}=setup(t);
  guest.position.z=9.2;guest.health=0;
  local.position.z=12;
  walk(.3);
  assert.equal(spot.mark,undefined);assert.equal(scanBeacons(site),spot);
  local.yaw=Math.PI;assert.equal(scanBeacons(site),null);
  guest.health=100;n.closed=true;walk(.3);assert.equal(spot.mark,undefined);
  n.closed=false;walk(1.7);
  const e=spot.mark;
  assert.ok(e&&e.position.z>0&&e.focus===guest.id);
  assert.equal(d.remaining,0);
  n.closed=true;
  const old=e.position.clone();
  walk(1.25);
  assert.ok(e.position.z>old.z&&e.alive&&!e.stationary);
  assert.ok(!e.huntHome);
  walk(2.4);
  assert.equal(e.huntHome,spot.pos);assert.equal(e.attackAge,-1);
  d.started=true;d.waveComplete=false;
  walk(.1);assert.equal(d.waveComplete,true);
});
test('an unseen retreat frees the body and reactivates exactly the damaged hunter even on a later wave',t=>{
  const {site,spot,n,run,d,walk,local,guest}=setup(t,true);
  local.position.z=7;walk(2);
  const e=spot.mark;
  const hit=d.damage(e,175,{weaponId:'Sniper',region:'rightLeg',attacker:local.id});
  assert.equal(hit.injury,'fall');
  assert.ok(e.crawl);
  const stats=g=>[g.health,g.maxHealth,g.attackDamage,g.speed,g.tempo,g.injury,g.residentId,g.wave];
  const before=stats(e);
  local.position.z=34;
  walk(.3);assert.equal(e.huntHome,spot.pos);
  assert.equal(e.attackAge,-1);
  n.closed=true;walk(7);
  assert.equal(spot.mark,null);assert.equal(d.enemies.length,0);
  assert.equal(d.kills,0);assert.equal(spot.active,false);
  assert.equal(spot.rest.health,hit.health);assert.deepEqual(stats(spot.rest),before);
  run.members.delete(guest.id);
  d.wave=12;n.closed=false;local.position.z=5;
  walk(.1);
  assert.notEqual(spot.mark,e);assert.deepEqual(stats(spot.mark),before);
  assert.equal(spot.mark.crawl.side,1);
  assert.equal(scanBeacons(site),spot);
  assert.equal(d.remaining,0);
});
for(const guardian of [false,true])test((guardian?'guardian':'sentry')+' pays finder and living allies within 18.5 m once',t=>{
  const {site,spot,local,guest,third,fourth,d,walk}=setup(t,guardian);
  guest.position.z=5;local.position.z=23.5;third.position.z=23.51;
  fourth.position.z=6;fourth.health=0;
  walk(1);
  const e=spot.mark;
  d.damage(e,10000,{attacker:guest.id,weaponId:'Carbine'});
  site.killed(e,guest);
  walk(.2);
  assert.equal(spot.done,true);assert.equal(spot.active,false);assert.equal(spot.mark,null);
  assert.equal(guest.t.hunts,1);
  for(const p of [guest,local]){
    assert.equal(p.t.cash,guardian?205:32);
    assert.deepEqual(p.t.parts,guardian?{core:1,steel:3}:{tissue:3});
  }
  for(const p of [third,fourth]){assert.equal(p.t.cash,0);assert.deepEqual(p.t.parts,{});}
});
