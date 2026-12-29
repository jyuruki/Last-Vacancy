import {packKit,fieldManifest,supplyReport} from './packing.js';
import {caliber,planNames} from './economy.js';
import {clone,id} from './math.js';
import {recordCash,addParts} from './save.js';
import {recordField} from './career.js';
import {destinations,venueInfo} from './field-data.js';
export {destinations,venueInfo,freshPlan,lockReason} from './field-data.js';
export function reserveTrip(p,plan,run=id()){
  return startTrip(fieldManifest(p),plan,run);
}
export function startTrip(manifest,plan,run){
  return {run,plan:clone(plan),...packKit(manifest),slot:0,spent:{ammo:{}},cash:0,xp:0,kills:0,mastery:{},parts:{},trophies:[],plans:[],cleared:0,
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
  const issued=s.lv.pending?.run===t.run?s.lv.pending.issued:null;
  const supplies=supplyReport(issued,t.spent,s.supply);
  board[info.id]=Math.max(previous,t.cleared);
  for(const [key,n] of Object.entries(t.spent.ammo))s.supply.ammo[key]=Math.max(0,(s.supply.ammo[key]||0)-n);
  for(const [key,n] of Object.entries(t.spent))if(key!=='ammo')s.supply[key]=Math.max(0,(s.supply[key]||0)-n);
  const newPlan=t.plans.includes(info.id)&&!s.plans.includes(info.id)?planNames[info.id]:undefined;
  if(newPlan)s.plans.push(info.id);
  for(const trophy of t.trophies)if(!s.lv.trophies.includes(trophy))s.lv.trophies.push(trophy);
  const field=recordField(s,t);if(supplies.length)field.supplies=supplies;
  if(s.lv.pending?.run===t.run)s.lv.pending=null;
  s.lv.lastPlan=t.plan;
  const first=!t.plan.chaos&&previous<info.waves&&t.cleared>=info.waves;
  const unlock=first?(destinations[info.index+1]?.name||'Chaos'):undefined;
  const report={name:info.name+(t.plan.chaos?' · Chaos':''),detail:reason+' · '+t.cleared+' cleared · '+t.kills+(t.kills===1?' kill':' kills')+' · Seed '+t.plan.seed,
    extra:'+$'+t.cash,plan:clone(t.plan),parts:{...t.parts},unlock,newPlan,field};
  s.reports.unshift(report);s.reports=s.reports.slice(0,20);return report;
}
export async function settleTrip(store,t,reason){
  if(!t||!t.run)return false;
  const done=await store.reward('lv/'+t.run,p=>{
    if(!Number.isSafeInteger(p.xp+t.xp)||!recordCash(p,t.cash,'Last Vacancy'))return false;
    const report=creditTrip(p,t,reason),overflow=addParts(p,t.parts);
    if(Object.keys(overflow).length)report.overflow=overflow;
    p.xp+=t.xp;
  });
  if(done&&store.data.lv.pending?.run===t.run){store.data.lv.pending=null;await store.save();}
  return done;
}
export {tiers,rarity,chaosCards,fusionRecipes,draft,fusions,draftRank} from './chaos.js';
