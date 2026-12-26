import {clone} from './math.js';
import {caliber,ammoTypes,partsLabels} from './economy.js';
import {venueInfo} from './survival-data.js';
import {WEAPON_BY_ID} from '../data.js';

export const ticketKey=t=>'lv/'+t.run;

// The host only needs the selected kit and the stock that actually fits in it.
export function fieldManifest(p){
  const loadout=Array.from(new Set(p.loadout.filter(k=>p.guns.includes(k)&&Object.hasOwn(WEAPON_BY_ID,k)))).slice(0,2);
  if(!loadout.length)loadout.push('Pistol');
  const ammo={};
  for(const k of loadout){
    const type=caliber(k);
    ammo[type]=Math.min(p.supply.ammo[type]||0,8*ammoTypes[type].size);
  }
  const stock=['aid','vest','grenade',p.power].map((key,i)=>Math.min(p.supply[key]||0,[2,1,3,3][i]));
  return {loadout,ammo,stock,power:p.power,tune:loadout.map(k=>p.tuning[k]||0),
    sights:loadout.map(k=>p.sights[k]||'Iron'),finish:loadout.map(k=>p.branches?.[k])};
}

// Capture the immutable report only. Rental guns, boosts, cards, live poses and
// remaining ammunition can never be brought into the house by a delayed receipt.
const resultKeys=['run','plan','spent','cash','xp','kills','mastery','parts','trophies','plans','cleared',
  'found','relics','headshots','hunts','timesHit'];
export function tripResult(t){
  return clone(Object.fromEntries(resultKeys.filter(k=>t[k]!==undefined).map(k=>[k,t[k]])));
}
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9;
const list=q=>Array.isArray(q)&&q.length<=128&&q.every(n=>typeof n==='string'&&n.length<=64);
const map=o=>o&&typeof o==='object'&&!Array.isArray(o);
export function verifiesTrip(t,expected,who){
  if(!t||!expected||typeof t.run!=='string'||t.run!==expected.run||!t.run.endsWith('-'+who))return false;
  if(!t.plan||!Object.hasOwn(venueInfo,t.plan.venue)||typeof t.plan.seed!=='string'||!/^[a-zA-Z0-9_-]{1,26}$/.test(t.plan.seed))return false;
  for(const k of ['venue','seed','chaos','size','worldVersion'])if(t.plan[k]!==expected.plan[k])return false;
  if(![t.cash,t.xp,t.kills,t.cleared,t.headshots??0,t.hunts??0,t.timesHit??0].every(count))return false;
  if(![t.trophies,t.plans,t.found,t.relics].every(list)||!map(t.spent?.ammo)||!map(t.parts)||!map(t.mastery))return false;
  for(const [k,n] of Object.entries(t.mastery))if(!count(n)||!k||k.length>48||Object.hasOwn(Object.prototype,k)||k==='prototype')return false;
  for(const [k,n] of Object.entries(t.parts))if(!count(n)||!Object.hasOwn(partsLabels,k))return false;
  for(const [k,n] of Object.entries(t.spent.ammo))if(!count(n)||!Object.hasOwn(ammoTypes,k)||n>8*ammoTypes[k].size)return false;
  for(const [k,n] of Object.entries(t.spent)){
    if(k==='ammo')continue;
    if(!['vest','aid','grenade','Overdrive','Live wire','Cold front'].includes(k)||!count(n)||n>(k==='vest'?1:k==='aid'?2:3))return false;
  }
  return true;
}
