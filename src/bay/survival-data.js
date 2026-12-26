import {WEAPON_BY_ID} from '../data.js';
import {caliber,ammoTypes} from './economy.js';
import {clone,id} from './math.js';
import {recordCash,addParts} from './save.js';
export const destinations=[
  ['Motel','Sundown Motor Lodge',4,'A ringing phone draws walkers away.'],
  ['Ferry','Blackwater Ferry Terminal',5,'Use the washdown valves to push a crowd.'],
  ['Mall','Palm Court Galleria',6,'Shutters buy a few seconds.'],
  ['Nature','Timberline Reserve',7,'Rescue lines work in both directions.'],
  ['Inbetween','The Inbetween',8,'A brass anchor can hold a shifting route.'],
  ['Vertigo','Vertigo',10,'Restore power to call the lift.'],
  ['TerminalZero','Terminal Zero',10,'A1 leads up to the streets.']
].map(([id,name,waves,hint],i)=>({id,name,waves,hint,index:i}));
export const venueInfo=Object.fromEntries(destinations.map(d=>[d.id,d]));
export const freshPlan=(venue='Motel',chaos=false,seed='')=>({venue,chaos,seed:seed||Math.floor(100000000+Math.random()*899999999).toString(),size:1,worldVersion:venue==='TerminalZero'?5:4});
export function lockReason(s,v,chaos=false){
  const map=venueInfo[v];if(!map)return 'Unknown destination';
  if(chaos&&(s.lv.best.TerminalZero||0)<10)return 'Clear 10 at Terminal Zero for Chaos';
  if(!map.index)return '';
  const prev=destinations[map.index-1];
  return (s.lv.best[prev.id]||0)<prev.waves?'Clear '+prev.waves+' at '+prev.name:'';
}
export function reserveTrip(p,plan,run=id()){
  const ids=p.loadout.filter(a=>p.guns.includes(a)&&WEAPON_BY_ID[a]).slice(0,2);
  if(!ids.length)ids.push('Pistol');
  const stock=clone(p.supply),rounds={},items={};
  for(const key of ['aid','vest','grenade',p.power]){
    const limit=key==='vest'?1:key==='aid'?2:3;
    items[key]=Math.min(stock[key]||0,limit);
  }
  // A box is never consumed on loading. Permanent stock is debited only by
  // paid shots, with an independently counted emergency allowance and finds.
  const gunIds=Array.from(new Set(ids));
  const make=(key,paid=0,free=0,loan=false)=>{
    const spec=WEAPON_BY_ID[key];return {id:key,paid,free,loan,capacity:spec.magazine,mag:Math.min(paid+free,spec.magazine),tune:loan?0:p.tuning[key]||0,sight:p.sights[key]||'Iron',branch:p.branches?.[key]||'Electrical'};
  };
  const guns=gunIds.map(k=>{
    const type=caliber(k),available=Math.min(8*ammoTypes[type].size,stock.ammo[type]||0),peers=gunIds.filter(q=>caliber(q)===type);
    const paid=Math.floor(available/peers.length)+Number(peers.indexOf(k)<available%peers.length);
    rounds[type]=(rounds[type]||0)+paid;
    return make(k,paid,k==='Pistol'?36:0);
  });
  const fallback=guns.find(w=>w.id==='Pistol')?null:make('Pistol',0,36);
  return {run,plan:clone(plan),guns,fallback,slot:0,stock:items,power:p.power,spent:{ammo:{}},cash:0,xp:0,kills:0,mastery:{},parts:{},trophies:[],plans:[],cleared:0,
    found:[],cards:{},relics:[],opened:[],perks:[],curse:'',powerOn:false,completed:false};
}
export function shootRound(trip,gun,unlimited=false){
  if(unlimited)return true;
  if(gun.mag<=0||gun.free+gun.paid<=0)return false;
  gun.mag--;
  if(gun.free)gun.free--;
  else{gun.paid--;const k=caliber(gun.id);trip.spent.ammo[k]=(trip.spent.ammo[k]||0)+1;}
  return true;
}
export function reloadGun(gun){gun.mag=Math.min(gun.capacity,gun.paid+gun.free);}
export function freeClips(trip,clips=2){
  for(const gun of trip.guns){
    gun.free+=gun.capacity*clips;
    if(!gun.mag)reloadGun(gun);
  }
}
export function emergency(t){
  if(t.guns.some(g=>g.free+g.paid>0)||!t.fallback)return false;
  if(t.guns.length===1){t.guns.push(t.fallback);t.slot=1;}
  else{t.slot=0;t.guns[0]=t.fallback;}
  t.fallback=null;return true;
}
export function spendSupply(t,k){
  if(!(t.stock[k]>0))return false;
  t.stock[k]--;
  if(t.bonusStock?.[k]>0)t.bonusStock[k]--;
  else t.spent[k]=(t.spent[k]||0)+1;
  return true;
}
export function addSalvage(t,parts){
  for(const [k,n] of Object.entries(parts))t.parts[k]=(t.parts[k]||0)+n;
}
export function creditTrip(s,t,reason='Returned'){
  const info=venueInfo[t.plan.venue],board=t.plan.chaos?s.lv.chaos:s.lv.best;
  const previous=board[info.id]||0;
  board[info.id]=Math.max(previous,t.cleared);
  for(const [key,n] of Object.entries(t.spent.ammo))s.supply.ammo[key]=Math.max(0,(s.supply.ammo[key]||0)-n);
  for(const [key,n] of Object.entries(t.spent))if(key!=='ammo')s.supply[key]=Math.max(0,(s.supply[key]||0)-n);
  for(const [k,v] of Object.entries(t.mastery))s.mastery[k]=(s.mastery[k]||0)+v;
  for(const key of t.plans)if(!s.plans.includes(key))s.plans.push(key);
  for(const trophy of t.trophies)if(!s.lv.trophies.includes(trophy))s.lv.trophies.push(trophy);
  s.lv.achievements??={};
  for(const [key,met] of Object.entries({'Night shift':t.cleared>=1,'Clocked out':t.cleared>=10,'Bell of brass':t.trophies.length>0,'Sharp eye':t.headshots>=10,'Curator':t.relics.length>=3,'Trial run':t.found.length>0,'Red beacon':!!t.hunts,'Untouchable':t.cleared>=3&&!t.timesHit})){
    if(met&&!s.lv.achievements[key])s.lv.achievements[key]=t.plan.venue;
  }
  s.lv.kills+=t.kills;
  if(s.lv.pending?.run===t.run)s.lv.pending=null;
  s.lv.lastPlan=t.plan;
  const first=!t.plan.chaos&&previous<info.waves&&t.cleared>=info.waves;
  const unlock=first?(destinations[info.index+1]?.name||'Chaos'):undefined;
  const report={name:info.name+(t.plan.chaos?' · Chaos':''),detail:reason+' · '+t.cleared+' cleared · '+t.kills+(t.kills===1?' kill':' kills')+' · Seed '+t.plan.seed,
    extra:'+$'+t.cash,plan:t.plan,parts:t.parts,unlock};
  s.reports.unshift(report);s.reports=s.reports.slice(0,20);
}
export async function settleTrip(store,t,reason){
  if(!t||!t.run)return false;
  const done=await store.reward('lv/'+t.run,p=>{
    creditTrip(p,t,reason);recordCash(p,t.cash,'Last Vacancy');addParts(p,t.parts);p.xp+=t.xp;
  });
  if(done&&store.data.lv.pending?.run===t.run){store.data.lv.pending=null;await store.save();}
  return done;
}
export {tiers,rarity,chaosCards,fusionRecipes,draft,fusions,draftRank} from './chaos.js';
