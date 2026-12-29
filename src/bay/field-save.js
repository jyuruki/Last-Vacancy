import {ammoTypes,partsLabels,knownPlan} from './field-data.js';
import {knownGun,fieldPowers,optics,branches,readKit,currentKit} from './kit-state.js';
import {fieldManifest,fitsStock,issuedStock} from './packing.js';
import {validRecord,tripResult,ticketKey} from './settlement.js';

const object=o=>o!=null&&typeof o==='object'&&!Array.isArray(o);
const count=n=>Number.isSafeInteger(n)&&n>=0;
const key=k=>typeof k==='string'&&k.length>0&&k.length<=96&&k!=='prototype'&&!Object.hasOwn(Object.prototype,k);
const validList=a=>Array.isArray(a)&&a.every(key);
const numbers=o=>object(o)&&Object.entries(o).every(([k,v])=>key(k)&&count(v));
const names=o=>object(o)&&Object.entries(o).every(([k,v])=>key(k)&&key(v));

function plan(input){
  if(!object(input))throw Error('Missing saved route');
  const route={...input};
  // Early households omitted the standard map size and the classic mode.
  if(count(route.seed))route.seed=String(route.seed);
  route.size??=1;route.chaos??=false;
  route.worldVersion??=route.venue==='TerminalZero'?5:4;
  if(!knownPlan(route))throw Error('Damaged saved route');
  return route;
}

function recoverPending(p){
  const t=p.lv.pending;
  if(t==null)return null;
  if(!object(t)||typeof t.run!=='string')throw Error('Missing trip receipt');
  if(Object.hasOwn(p.receipts,ticketKey(t)))return null;
  // Older checkpoints held an entire live trip including temporary loans.
  // Only the immutable settlement record is allowed back into the household.
  const record=tripResult(t);
  record.plan=plan(record.plan);
  if(!validRecord(record))throw Error('Damaged trip checkpoint');
  if(!fitsStock(record.spent,p.supply))throw Error('Trip expenses exceed stock');
  if(t.issued!=null){
    const reserved=issuedStock(fieldManifest(p));
    if(!object(t.issued)||!numbers(t.issued.ammo)||Object.keys(t.issued).some(k=>
      k!=='ammo'&&(!Object.hasOwn(reserved,k)||!count(t.issued[k])))||
      !fitsStock(t.issued,reserved)||!fitsStock(record.spent,t.issued))throw Error('Invalid trip reservation');
    record.issued=t.issued;
  }
  if(t.completed)record.completed=true;
  return record;
}

// Never guess at purchased quantities or unlocks. Damaged economic state
// falls back to the other bank. A stale selection can safely return to an
// owned gun or the permanent service pistol without losing the household.
export function restoreField(p){
  const h=p.lv,s=p.supply;
  if(!validList(p.guns)||!p.guns.every(knownGun)||!validList(p.lenses)||!p.lenses.every(k=>optics.includes(k))||
      !Array.isArray(p.loadout)||!Array.isArray(p.presets)||!object(p.sights)||!numbers(p.tuning)||
      Object.values(p.tuning).some(v=>v>3)||!numbers(p.mastery)||p.branches!=null&&!object(p.branches))
    throw Error('Damaged weapon collection');
  if(!object(s)||!numbers(s.ammo)||Object.entries(s.ammo).some(([k,v])=>!Object.hasOwn(ammoTypes,k)||v>99*ammoTypes[k].size)||
      !['aid','vest','grenade',...fieldPowers].every(k=>count(s[k])&&s[k]<=99)||!numbers(p.parts)||!validList(p.plans))
    throw Error('Damaged supply inventory');
  p.guns=[...new Set(['Pistol',...p.guns])];
  p.lenses=[...new Set(['Iron',...p.lenses])];
  p.sights=Object.fromEntries(Object.entries(p.sights).filter(([k,v])=>p.guns.includes(k)&&p.lenses.includes(v)));
  if(p.branches)p.branches=Object.fromEntries(Object.entries(p.branches).filter(([k,v])=>p.guns.includes(k)&&branches.includes(v)));
  p.loadout=currentKit(p)?.guns||['Pistol'];
  if(!fieldPowers.includes(p.power))p.power=fieldPowers[0];
  p.presets=Array.from(p.presets,slot=>readKit(p,slot));
  if(!object(h)||!count(h.kills)||!numbers(h.best)||!numbers(h.chaos)||!names(h.achievements)||!names(h.finishes)||
      !object(h.records)||!object(h.discoveries)||!['relics','prototypes'].every(k=>validList(h.discoveries[k]))||
      !validList(h.contracts)||!validList(h.trophies)||!Array.isArray(h.seeds)||
      !Array.isArray(h.salvage)||!h.salvage.every(o=>object(o)&&Object.hasOwn(partsLabels,o.kind)&&count(o.amount)))
    throw Error('Damaged field journal');
  for(const o of Object.values(h.records)){
    if(!object(o)||['classic','chaos'].some(k=>o[k]!=null&&!numbers(o[k])))throw Error('Damaged field record');
  }
  h.seeds=h.seeds.map(plan);
  if(h.lastPlan!=null)h.lastPlan=plan(h.lastPlan);
  h.pending=recoverPending(p);
}
