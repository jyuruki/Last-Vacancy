import test from 'node:test';
import assert from 'node:assert/strict';
import {CASES,WEAPON_BY_ID} from '../src/data.js';
import {blank,migrate,pack,recover,Household} from '../src/bay/save.js';
import {contracts,finishFor,coatings,earnedFinish,records,setFinish} from '../src/bay/career.js';
import {freshPlan,reserveTrip,creditTrip,settleTrip} from '../src/bay/survival-data.js';
import {fieldManifest,tripResult} from '../src/bay/settlement.js';
import {heldWeapon} from '../src/bay/crew-weapons.js';
import {gunArt,knifeArt} from '../src/bay/weapon-shapes.js';
import {dispose} from '../src/bay/kit.js';

const run=(s,venue,chaos=false)=>Object.assign(reserveTrip(s,freshPlan(venue,chaos)),{
  cleared:8,headshots:10,kills:33,timesHit:6,cash:137,xp:124,revives:1,signals:1,hunts:2,cases:4,
  mastery:{Pistol:11,Plasma:12,Knife:9,'Concussion grenade':1},found:['Plasma'],plans:[venue],
  trophies:['The Cantor'],relics:['JadeOrrery','WinterCrown','EclipseDial']
});
const store=data=>({data,tail:Promise.resolve(),rev:1,async save(){this.durable=++this.rev;return true},reward:Household.prototype.reward});

test('a past household keeps all-time kills and gains per-map records only for new trips',()=>{
  const p=blank();p.lv.kills=48;p.lv.best.Motel=4;p.mastery.Pistol=21;
  for(const k of ['finishes','records','discoveries','achievements'])delete p.lv[k];
  const s=migrate(p);assert.equal(s.lv.kills,48);
  const t=run(s,'Inbetween');creditTrip(s,t);
  assert.equal(s.lv.kills,81);assert.equal(records(s).kills,33);assert.equal(s.mastery.Pistol,32);
  assert.equal(s.lv.achievements['Looking glass'],'Inbetween');assert.equal(s.lv.achievements.Untouchable,undefined);
  assert.equal(s.lv.best.Motel,4);assert.deepEqual(s.lv.discoveries.prototypes,['Plasma']);
  assert.equal(s.lv.discoveries.relics.length,3);assert.equal(s.reports[0].field.marks.includes('Second wind'),true);
});
test('Classic, Chaos, achievements and contracts use one immutable settled result even after repeated delivery',async()=>{
 const s=blank(),db=store(s),t=run(s,'Inbetween');
 const q=tripResult(t);
 await Promise.all([settleTrip(db,q,'Defeat'),settleTrip(db,t,'Again')]);
 const f=s.reports[0].field;
 assert.deepEqual(f.stats,{kills:33,cleared:8,headshots:10,hunts:2,cases:4,signals:1,revives:1,cash:137,xp:124,timesHit:6});
 q.mastery.Pistol=79;q.relics.pop();q.trophies=[];q.cash=3;
 assert.equal(f.mastery.Pistol,11);assert.equal(f.relics.length,3);assert.equal(f.stats.cash,137);
 assert.equal(records(s).runs,1);assert.equal(s.lv.records.Inbetween.classic.cases,4);
 assert.deepEqual(s.lv.trophies,t.trophies);
 const c=run(s,'Inbetween',true);c.cleared=10;c.cash=32;c.timesHit=0;
 await settleTrip(db,c);await settleTrip(db,run(s,'Ferry'));
 const at=records(s,'Inbetween');assert.equal(at.runs,2);assert.equal(at.kills,66);assert.equal(at.bestCash,137);
 assert.equal(s.lv.records.Inbetween.chaos.cleared,10);assert.equal(s.lv.best.Inbetween,8);
 assert.equal(records(s).revives,3);assert.equal(s.lv.discoveries.relics.length,3);
 assert.equal(s.lv.achievements.Untouchable,'Inbetween');
 assert.equal(s.lv.achievements['Full spectrum'],'Inbetween');
 assert.ok(!s.reports[0].field.marks.length);
 const offers=contracts(s);
 assert.equal(offers.find(a=>a[0]==='salvager')[3],12);
 assert.equal(new Set(offers.map(a=>a[0])).size,offers.length);
 assert.equal(offers.every(a=>Number.isFinite(a[3])&&a[3]>=0&&a[5]>0),true);
});
test('finishes from mastery and achievements are optional, local, and cannot grant gear or change combat',()=>{
 const s=blank();const w=run(s,'Motel');creditTrip(s,w);
 const before=fieldManifest(s);
 assert.deepEqual(new Set(coatings.slice(1).map(a=>a.key)),new Set(CASES.map(a=>a.id)));
 assert.equal(setFinish(s,'Pistol','Containment'),false);assert.equal(setFinish(s,'Pistol','Vertigo'),false);
 assert.equal(setFinish(s,'Pistol','missing'),false);
 assert.equal(earnedFinish(s,'Plasma',coatings[1]),true);assert.equal(setFinish(s,'Plasma','Outbreak'),false);
 assert.equal(setFinish(s,'Pistol','Outbreak'),true);assert.equal(setFinish(s,'Knife','Aftermath'),true);
 assert.deepEqual(fieldManifest(s),before);assert.deepEqual(s.guns,['Pistol']);
 const p=recover([pack(s,11)]).data;assert.equal(finishFor(p,'Pistol'),'Outbreak');
 assert.equal(finishFor(p,'Knife'),'Aftermath');
 p.guns.push('Plasma');assert.ok(setFinish(p,'Plasma','Outbreak'));
 const m={t:reserveTrip(p,freshPlan())};
 assert.equal(heldWeapon(m,p),'lv/Pistol/Iron/Outbreak');
 m.knife=true;assert.equal(heldWeapon(m,p),'lv/Knife/Iron/Aftermath');
 m.transit={riding:true};assert.equal(heldWeapon(m,p),'lv/riding');
 assert.ok(setFinish(p,'Pistol','default'));
 assert.deepEqual(fieldManifest(p),before);
});
test('lightweight finishes keep muzzle length and a working magazine for the whole arsenal',()=>{
 for(const key of Object.keys(WEAPON_BY_ID)){
   const plain=gunArt(key,'Iron',true),custom=gunArt(key,'Iron',true,'Relic');
   assert.equal(custom.userData.finish,'Relic');
   assert.equal(custom.userData.barrel,plain.userData.barrel);
   assert.equal(!!custom.userData.magazine,!!plain.userData.magazine);
   if(custom.userData.magazine)assert.ok(custom.userData.magazine.parent);
   dispose(plain);dispose(custom);
 }
 const blade=knifeArt('Containment');assert.equal(blade.userData.finish,'Containment');dispose(blade);
});
