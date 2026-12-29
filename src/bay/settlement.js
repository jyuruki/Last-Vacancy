import {clone} from './math.js';
import {ammoTypes,partsLabels,knownPlan} from './field-data.js';
import {crateSlots,gearLimit,fitsStock} from './packing.js';
export {fieldManifest} from './packing.js';

export const ticketKey=t=>'lv/'+t.run;

// Capture the immutable report only. Rental guns, boosts, cards, live poses and
// remaining ammunition can never be brought into the house by a delayed receipt.
const resultKeys=['run','plan','spent','cash','xp','kills','mastery','parts','trophies','plans','cleared',
  'found','relics','headshots','hunts','timesHit','cases','signals','revives'];
export function tripResult(t){
  return clone(Object.fromEntries(resultKeys.filter(k=>t[k]!==undefined).map(k=>[k,t[k]])));
}
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9;
const list=q=>Array.isArray(q)&&q.length<=128&&q.every(n=>typeof n==='string'&&n.length<=64);
const map=o=>o&&typeof o==='object'&&!Array.isArray(o);
export function verifiesTrip(t,expected,who){
  if(!expected?.plan||!validRecord(t)||t.run!==expected.run||!t.run.endsWith('-'+who))return false;
  return ['venue','seed','chaos','size','worldVersion'].every(k=>t.plan[k]===expected.plan[k])&&
    (!expected.issued||fitsStock(t.spent,expected.issued));
}
export function validRecord(t){
  if(!map(t)||typeof t.run!=='string'||!t.run.length||t.run.length>160||!knownPlan(t.plan))return false;
  if(![t.cash,t.xp,t.kills,t.cleared,t.headshots??0,t.hunts??0,t.timesHit??0,t.cases??0,t.signals??0,t.revives??0].every(count))return false;
  if(![t.trophies,t.plans,t.found,t.relics].every(list)||!map(t.spent?.ammo)||!map(t.parts)||!map(t.mastery))return false;
  if(t.plans.length>1||t.plans.some(k=>k!==t.plan.venue))return false;
  for(const [k,n] of Object.entries(t.mastery))if(!count(n)||!k||k.length>48||Object.hasOwn(Object.prototype,k)||k==='prototype')return false;
  for(const [k,n] of Object.entries(t.parts))if(!count(n)||!Object.hasOwn(partsLabels,k))return false;
  for(const [k,n] of Object.entries(t.spent.ammo))if(!count(n)||!Object.hasOwn(ammoTypes,k)||n>crateSlots*ammoTypes[k].size)return false;
  for(const [k,n] of Object.entries(t.spent)){
    if(k==='ammo')continue;
    if(!gearLimit(k)||!count(n)||n>gearLimit(k))return false;
  }
  return true;
}

// A checkpoint event can arrive before the next full world snapshot. In
// that gap suspension must not put an older counter back in storage. Cash
// is omitted because a rescue pact can legitimately halve it mid-wave.
export function coversProgress(t,prior){
  if(!prior||prior.run!==t.run)return true;
  if(['cleared','xp','kills','revives','hunts','cases','signals','timesHit'].some(k=>(prior[k]||0)>(t[k]||0)))return false;
  const covers=(a,b)=>Object.entries(b||{}).every(([k,n])=>typeof n==='object'||(a?.[k]||0)>=n);
  return covers(t.spent,prior.spent)&&covers(t.spent?.ammo,prior.spent?.ammo)&&covers(t.parts,prior.parts)
    &&['trophies','plans','found','relics'].every(k=>!prior[k]?.length||prior[k].every(id=>t[k]?.includes(id)));
}
