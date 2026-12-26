import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {blank} from '../src/bay/save.js';
import {reserveTrip,creditTrip,freshPlan,spendSupply} from '../src/bay/survival-data.js';
import {chaosCards,previewCard,blocks,fused,draft,draftKey,evolved,borrow,compactDraft,expandDraft,pickDraft} from '../src/bay/chaos.js';
import {ProvingHall} from '../src/proving-hall.js';
import {EnemyDirector} from '../src/enemies.js';
import {setupMember,combatCommand,combatTick} from '../src/bay/trip-fight.js';
import {Trip} from '../src/bay/trip.js';
import {installCrewDuels} from '../src/bay/crew-duels.js';

const noop=()=>{};
const ids=o=>o.choices.map(c=>c.id);
function troop(){
  const scene=new Scene(),hall=new ProvingHall(scene,{venue:'Motel',seed:777});
  const p=blank(),plan=freshPlan('Motel',true,'Cedar');
  const t=reserveTrip(p,plan,'trip');
  const d=new EnemyDirector(scene,hall);
  const m=setupMember('host',t,{...hall.spawn,yaw:0,pitch:0},d,1.3);
  m.relics={guard:n=>n,creditedKill:noop,update:noop};
  const beams=[],notices=[];
  const r=Object.assign(Object.create(Trip.prototype),{world:hall,plan,started:true,director:d,time:0,local:m,primary:m,host:true,
    members:new Map([[m.id,m]]),random:()=>.4175,g:{net:{host:false},opt:{chase:1.3},ui:{flash:noop}},myId:m.id,
    message:v=>notices.push(v),signal:noop,site:{killed:noop},fx:{burst:noop,beam:(...args)=>beams.push(args),zone:noop},
    desk:{checkpoint:noop},wave:1,cleared:0});
  installCrewDuels(r,d);d.callbacks.onKill=(e,c)=>r.kill(e,c);
  const enemy=(x=0,z=-3)=>d.spawn('normal',new Vector3(x,0,z),{wave:11,practice:true});
  return {m,r,d,t,p,beams,notices,enemy,close(){d.dispose();hall.dispose();}};
}
test('A shared rarity with independent hands and exact same-tier reshuffle survives serialization',()=>{
  let different=false;
  for(let n=0;n<=100;n++){
    const first=draft('ABC',n,'1');
    const second=draft('ABC',n,'2');
    assert.equal(first.tier,second.tier);
    if(ids(first).join()!==ids(second).join())different=true;
    const re=expandDraft(JSON.parse(JSON.stringify(compactDraft(first))));
    assert.deepEqual(re,first);
    const retry=draft('ABC',n,'1',{},ids(first));
    assert.equal(retry.tier,first.tier);assert.ok(!retry.canRedraw);assert.equal(new Set([...ids(first),...ids(retry)]).size,6);
  }
  assert.ok(different);
});
test('The last four rankable cards still allow a redraw. Beyond the cap borrowed aid and grenades never debit permanent stock',()=>{
  const cards=Object.fromEntries(chaosCards.slice(4).map(c=>[c.id,10]));
  const first=draft('BAY',64,'G',cards);
  assert.ok(first.canRedraw);
  const re=draft('BAY',64,'G',cards,ids(first));
  assert.ok(!ids(first).includes(ids(re)[0]));
  assert.ok(!re.canRedraw);assert.equal(new Set(ids(re)).size,3);
  for(const c of chaosCards)cards[c.id]=10;
  const last=draft('BAY',87,'G',cards);
  assert.ok(last.choices.every(c=>c.supply));
  const s=troop(),{m,p,t}=s;
  try{
    t.cards=cards;t.stock.grenade=1;p.supply.grenade=1;
    borrow(t,'grenade',2);assert.ok(spendSupply(t,'grenade'));assert.ok(spendSupply(t,'grenade'));
    m.draft=last;assert.ok(pickDraft(m,ids(last)[0]));assert.equal(m.draft,null);
    creditTrip(p,t);assert.equal(p.supply.grenade,1);assert.ok(!p.cards);
  }finally{s.close();}
});
test('All sixteen powers state their goal, show evolution before choosing and grant it only at the right rank',()=>{
  for(const c of chaosCards){
    const cards={[c.id]:c.goal-1};
    const grant=previewCard(cards,c.id,0);
    assert.equal(grant.next,c.goal);assert.equal(grant.evolves,true);
    assert.ok(!evolved(cards,c.id));assert.ok(c.gift.length>5);
    const m={t:{cards},draft:{choices:[c],tier:0},cardDue:2};
    assert.ok(pickDraft(m,c.id)?.evolves);assert.ok(evolved(cards,c.id));assert.equal(m.cardDue,-1);
    assert.equal(previewCard({[c.id]:9},c.id,4).next,10);
  }
  assert.equal(blocks({spark:4}),2);
  assert.deepEqual(previewCard({frost:1,familiar:2},'wire',2).active.map(q=>q.id),['stars','winter']);
});
test('A stale offer cannot spend a redraw or choose again. A party has to agree on readiness',()=>{
  const s=troop(),{m,r}=s;
  try{
    const guest={...m,id:'guest',t:structuredClone(m.t)};r.members.set('guest',guest);
    r.offer(m,5);r.offer(guest,5);const deal=draftKey(5,m.draft);
    assert.ok(r.choose(m,{deal,redraw:true}).ok);const next=draftKey(5,m.draft);
    assert.equal(r.choose(m,{deal,key:ids(m.draft)[0]}).ok,false);
    assert.equal(r.choose(m,{deal:next,redraw:true}).ok,false);
    assert.ok(r.choose(m,{deal:next,key:ids(m.draft)[0]}).ok);assert.ok(r.draftWait);
    assert.equal(r.choose(m,{deal:next,key:'familiar'}).ok,false);
    assert.ok(r.choose(guest,{deal:draftKey(5,guest.draft),key:ids(guest.draft)[1]}).ok);
    assert.equal(r.draftWait,false);
  }finally{s.close();}
});

test('Familiar chains from the first enemy, freezes three ordinary foes and leaves a boss mobile',()=>{
  const s=troop(),{r,m,t,beams,enemy,d}=s;
  try{
    t.cards={familiar:5,wire:2,frost:1};
    const enemies=[enemy(),enemy(2),enemy(3)];
    const boss=d.spawn('boss',new Vector3(4,0,-3),{species:1,wave:14,practice:true});
    combatTick(r,m);
    assert.ok(fused(t.cards,'winter'));assert.ok(beams.length>=5);
    for(const e of enemies)assert.ok(e.frozenUntil>m.time);
    assert.equal(boss.frozenUntil,0);
    assert.ok(boss.health<boss.maxHealth);
  }finally{s.close();}
});
test('Running start and Quick Hands improve a moving reload once per wave, without billing the reserve',()=>{
  const s=troop(),{r,t,m}=s;
  try{
    const gun=t.guns[0];gun.mag=4;gun.free=20;m.time=2;
    combatCommand(r,m,'reload',{});const standard=m.reloadUntil-m.time;
    m.reloadUntil=0;t.cards.reload=4;t.cards.pace=1;
    m.velocity.set(3,0,0);r.onWave(2);
    assert.ok(m.bonusReload&&fused(t.cards,'swift'));
    combatCommand(r,m,'reload',{});assert.ok(m.reloadUntil-m.time<standard*.6);
    m.time=m.reloadUntil;combatTick(r,m);
    assert.equal(gun.free,32);assert.equal(gun.mag,12);
    assert.ok(!m.bonusReload);gun.mag=0;
    combatCommand(r,m,'reload',{});m.time=m.reloadUntil;combatTick(r,m);assert.equal(gun.free,32);
    assert.deepEqual(t.spent.ammo,{});
  }finally{s.close();}
});
test('Static Guard blocks hits per rank before Overflow or a paid vest. Siphon works on kill and Rekindle renews a block',()=>{
  const s=troop(),{r,t,m,enemy,d}=s;
  try{
    const e=enemy();
    t.cards={bite:5,spark:4,stance:1};t.stock.vest=1;m.armor=65;
    r.onWave(1);
    r.hurt(m,21);assert.ok(e.stunUntil>0);r.hurt(m,21);
    assert.equal(m.shield,0);assert.equal(m.health,100);assert.equal(m.armor,65);
    t.kills=9;d.damage(e,3000,{attacker:m.id});
    assert.equal(m.shield,1);assert.equal(m.extraArmor,15);
    r.hurt(m,9);r.hurt(m,15);assert.equal(m.extraArmor,0);
    assert.equal(t.stock.vest,1);r.hurt(m,2);assert.equal(t.stock.vest,0);assert.equal(m.armor,63);
  }finally{s.close();}
});
test('An evolved purse pays for a clean wave only. A borrowed grenade is free and the next run loses all powers',()=>{
  const s=troop(),{r,m,t,p}=s;
  try{
    t.cards={lucky:4,wager:4,glass:1};
    r.onWave(1);r.clearWave(1);assert.equal(t.cash,11+8);
    assert.ok(r.draftWait);r.hurt(m,20);assert.equal(m.health,100);
    const choice=ids(m.draft).find(k=>!['spark','wager'].includes(k));
    r.choose(m,{deal:draftKey(1,m.draft),key:choice});
    r.onWave(2);const before=m.health;r.hurt(m,20);assert.equal(m.health,before-28);r.clearWave(2);
    assert.equal(t.cash,11+8+14);assert.ok(spendSupply(t,'grenade'));assert.ok(!t.spent.grenade);
    creditTrip(p,t);assert.deepEqual(reserveTrip(p,t.plan,'next').cards,{});
  }finally{s.close();}
});
test('All pellets and echoes of a chaos shot share one cap per attacker and cannot delete a boss',()=>{
  const s=troop(),{d}=s;
  try{
    const b=d.spawn('boss',new Vector3(0,0,-5),{wave:70,practice:true});
    const blast=(attacker,shotId)=>d.damage(b,200000,{attacker,shotId,instaKill:true});
    for(let n=0;n<7;n++)blast('one',1);
    assert.ok(Math.abs(b.health/b.maxHealth-.68)<1e-6);
    blast('two',1);assert.ok(Math.abs(b.health/b.maxHealth-.36)<1e-6);
    blast('one',2);assert.ok(b.alive);blast('one',3);assert.ok(!b.alive);
  }finally{s.close();}
});
