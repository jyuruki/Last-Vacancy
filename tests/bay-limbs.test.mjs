import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {prepareBestiary,clearBestiary} from '../src/bestiary.js';
import {ProvingHall} from '../src/proving-hall.js';
import {EnemyDirector} from '../src/enemies.js';
import {Scene,Vector3} from 'three';
import {limbHits,readInjury} from '../src/bay/limbs.js';

function setup(t){
  const hall=new ProvingHall(new Scene(),{venue:'Motel',seed:5});
  const hits=[];
  const d=new EnemyDirector(hall.scene,hall,{onPlayerHit:n=>hits.push(n)});
  t.after(()=>{d.dispose();hall.dispose();});
  d.limbs=limbHits;
  const spawn=(type='normal',wave=1,other={})=>d.spawn(type,hall.bossSpawn,{wave,mutations:[],...other});
  return {hall,d,spawn,hits};
}
function fire(d,e,region,amount=34,extra={}){
  return d.damage(e,amount,{region,headshot:region==='head',weaponId:'Pistol',...extra});
}
const head=e=>e.rig.head.getWorldPosition(new Vector3()).y-e.position.y;

test('aimed hits accumulate per limb and survive a group update, while splash and bosses cannot trigger an injury',t=>{
  const {d,spawn}=setup(t);
  const boss=spawn('boss',8,{practice:true,species:1});
  fire(d,boss,'leftArm',120);fire(d,boss,'leftLeg',130);
  assert.equal(boss.injury,undefined);
  const e=spawn(),speed=e.speed;
  assert.equal(fire(d,e,'leftLeg',18,{chainDepth:1}).injury,undefined);
  assert.equal(fire(d,e,'leftLeg',19).injury,undefined);
  assert.equal(fire(d,e,'leftLeg',15).injury,'leg');
  assert.ok(e.speed<speed);
  const limp=e.speed;
  assert.equal(fire(d,e,'rightLeg',32).injury,undefined);
  assert.equal(e.speed,limp);
  assert.equal(fire(d,e,'rightLeg',31).injury,'fall');
  assert.equal(e.crawl.side,1);
  assert.ok(e.speed<limp);
  assert.equal(d.remaining,1);
  const mirror=spawn('normal',1,{practice:true,residentId:e.residentId});
  readInjury(d,mirror,e.injury,e.fallAt);
  const original=mirror.crawl;
  d.time+=3;
  readInjury(d,mirror,e.injury,e.fallAt);
  assert.equal(mirror.crawl,original);
  for(const guy of [mirror,e])d._animate(guy,1/60);
  assert.ok(Math.abs(head(mirror)-head(e))<.06);
  assert.equal(mirror.health,100);
  fire(d,e,'torso',999);
  assert.equal(d.remaining,0);
});

test('one interruption for each arm, a chance to escape and a weaker counter with the good hand',t=>{
  const {d,spawn,hits}=setup(t);
  const e=spawn(),initial=e.attackDamage;
  e.attackAge=.22;e.attackCount=1;
  assert.equal(fire(d,e,'rightArm').injury,'arm');
  assert.equal(e.attackAge,-1);
  assert.ok(e.nextAttack>e.stunUntil&&e.stunUntil>d.time);
  e.attackAge=.22;
  assert.equal(fire(d,e,'rightArm').injury,undefined);
  assert.equal(e.attackAge,.22);
  assert.equal(e.attackDamage,initial*.74);
  const m={position:e.position.clone(),velocity:new Vector3(),health:100,maxHealth:100};
  m.position.z+=.9;
  e.attackAge=-1;d.time=2;
  d._tickEnemy(e,1/60,m);
  assert.equal(e.attackAge,0);
  assert.equal(e.attackCount%2,0);
  for(let i=0;i<30;i++){d.time+=1/60;d._tickEnemy(e,1/60,m);}
  assert.deepEqual(hits,[initial*.74]);
});

test('a hunt takes precision damage without inheriting the ordinary head-trauma kill or instant boost',t=>{
  const {d,spawn}=setup(t);
  d.crewDuel={};
  const sentry=spawn('normal',2,{practice:true});
  sentry.hunt=3;sentry.health=sentry.maxHealth=258;
  fire(d,sentry,'head',50,{instaKill:true});
  assert.ok(sentry.alive);
  assert.equal(sentry.health,258-50*1.85);
  assert.equal(sentry.headTrauma,0);
  const guard=spawn('carrier',2,{practice:true});
  guard.hunt=6;guard.health=guard.maxHealth=859;
  for(let i=0;i<4;i++)fire(d,guard,'head',34);
  assert.ok(guard.health>600&&guard.alive);
  const e=spawn('normal',2);
  fire(d,e,'head',50);
  assert.equal(e.alive,false);
  assert.equal(d.remaining,0);
});

test('the moving head stays hittable across the fall and at crawler height in all seven locations',async t=>{
  const old=globalThis.fetch;
  globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)));
  t.after(()=>{globalThis.fetch=old;clearBestiary();});
  const {hall,d,spawn}=setup(t);
  for(const venue of ['Motel','Ferry','Mall','Nature','Inbetween','Vertigo','TerminalZero']){
    await prepareBestiary(venue);hall.venue=venue;
    for(const type of ['normal','carrier']){
      const e=spawn(type);
      d.time+=1;d._animate(e,1/60);
      assert.ok(e.rig.authored);
      if(type==='normal')assert.equal(e.rig.creature,e.residentId);
      const down=fire(d,e,'leftLeg',72);
      assert.equal(down.injury,'fall');
      const start=head(e);let prior=start;
      const dir=new Vector3(0,0,-1);
      const region=e.hitFit.regions.find(r=>r.region==='head');
      for(const dt of [1/60,...Array(16).fill(1/30)]){
        d.time+=dt;d._animate(e,dt);
        const y=head(e);
        assert.ok(Math.abs(y-prior)<.21);
        const p=e.rig.head.localToWorld(region.offset.clone());p.z+=2;
        assert.ok(d.raycast(p,dir,3,true)[0]?.headshot,venue+' '+type+' '+y);
        prior=y;
      }
      assert.ok(start>1.25&&prior<.61&&prior>.22);
      assert.ok(!d.raycast(e.position.clone().add(new Vector3(0,1.5,2)),dir,3,true).length);
      assert.equal(e.crawl.before,null);
      fire(d,e,'torso',900);
      d.time+=1;d._animateCorpse(e);
      assert.ok(head(e)<prior);
    }
  }
});
