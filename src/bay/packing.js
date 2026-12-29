import {WEAPON_BY_ID} from '../data.js';
import {caliber,ammoTypes} from './field-data.js';
import {fieldPowers,branches,optics} from './kit-state.js';
export const crateSlots=8;
export const gearLimit=k=>k==='vest'?1:k==='aid'?2:k==='grenade'||fieldPowers.includes(k)?3:0;
const count=(n,cap)=>Number.isSafeInteger(n)&&n>0?Math.min(cap,n):0;
const list=a=>Array.isArray(a)?a:[];
const stockKeys=power=>['aid','vest','grenade',power];

// Local packing and host intake use the same ceilings. Keep the original
// array positions when rejecting an unknown or duplicate slot on the wire.
export function limitManifest(t){
  const power=fieldPowers.includes(t?.power)?t.power:fieldPowers[0];
  const loadout=[],ammo={},tune=[],sights=[],finish=[];
  for(const [j,key] of list(t?.loadout).entries()){
    if(typeof key!=='string'||!Object.hasOwn(WEAPON_BY_ID,key)||loadout.includes(key))continue;
    loadout.push(key);
    tune.push(count(t.tune?.[j],3));
    const lens=t.sights?.[j],branch=t.finish?.[j];
    sights.push(optics.includes(lens)?lens:'Iron');
    finish.push(branches.includes(branch)?branch:undefined);
    if(loadout.length===2)break;
  }
  if(!loadout.length){loadout.push('Pistol');tune.push(0);sights.push('Iron');finish.push(undefined);}
  for(const key of loadout){
    const type=caliber(key);
    ammo[type]=count(t?.ammo?.[type],crateSlots*ammoTypes[type].size);
  }
  const stock=stockKeys(power).map((key,i)=>count(t?.stock?.[i],gearLimit(key)));
  return {loadout,ammo,stock,power,tune,sights,finish};
}

// Invitees share only what can leave with them. Keep stored ammunition,
// unselected powers, other weapons, presets and paint in the household.
export function fieldManifest(p){
  const loadout=list(p.loadout).filter(k=>list(p.guns).includes(k));
  const power=fieldPowers.includes(p.power)?p.power:fieldPowers[0];
  return limitManifest({loadout,power,ammo:p.supply.ammo,
    stock:stockKeys(power).map(k=>p.supply[k]),
    tune:loadout.map(k=>p.tuning[k]),sights:loadout.map(k=>p.sights[k]),finish:loadout.map(k=>p.branches?.[k])});
}

// The free Desk Clerk allotment is separate even when both selected guns
// take pistol cartridges. Odd purchased rounds go to the earlier slot.
export function packKit(manifest){
  const {loadout,ammo,stock,power,tune,sights,finish}=manifest;
  const make=(key,j,paid)=>{
    const free=key==='Pistol'?36:0,capacity=WEAPON_BY_ID[key].magazine;
    return {id:key,paid,free,loan:false,capacity,mag:Math.min(paid+free,capacity),
      tune:tune[j]||0,sight:sights[j]||'Iron',branch:finish[j]||'Electrical'};
  };
  const guns=loadout.map((key,j)=>{
    const type=caliber(key),total=ammo[type];
    const split=loadout.length===2&&caliber(loadout[1-j])===type;
    return make(key,j,split?Math.floor((total+1-j)/2):total);
  });
  const fallback=loadout.includes('Pistol')?null:make('Pistol',-1,0);
  const items=Object.fromEntries(stockKeys(power).map((k,j)=>[k,stock[j]]));
  return {guns,fallback,stock:items,power};
}

export function crateContents(p,manifest=fieldManifest(p)){
  return Object.entries(ammoTypes).map(([key,{size,name}])=>{
    const available=count(p.supply.ammo[key],Number.MAX_SAFE_INTEGER);
    const ready=Math.min(available,crateSlots*size),packed=manifest.ammo[key]||0;
    return {key,name,size,available,ready,packed,boxed:available-packed,overflow:available-ready,
      match:Object.hasOwn(manifest.ammo,key),
      slots:Array.from({length:crateSlots},(_,j)=>Math.max(0,Math.min(size,available-size*j)))};
  });
}

// Captured once on the player's own device. Frames and delayed receipts
// refer to this private ceiling and can never select another stock item.
export function issuedStock(manifest){
  const {ammo,stock,power}=manifest;
  return {ammo:{...ammo},...Object.fromEntries(stockKeys(power).map((k,i)=>[k,stock[i]]))};
}
export function fitsStock(spent,stock){
  return Object.entries(spent.ammo).every(([k,n])=>n<=(stock.ammo?.[k]||0))&&
    Object.entries(spent).every(([k,n])=>k==='ammo'||n<=(stock[k]||0));
}

// Snapshot settlement values at the time of return. Looking at a journal
// entry later must never substitute today's crate counts for yesterday's.
export function supplyReport(issued,spent,inventory){
  const rows=[];
  const add=(key,available,used,packed)=>{
    if(!used&&!packed)return;
    rows.push({key,used:used||0,unused:issued?Math.max(0,(packed||0)-(used||0)):null,
      remaining:Math.max(0,(available||0)-(used||0))});
  };
  for(const key of Object.keys(ammoTypes))add(key,inventory.ammo[key],spent.ammo[key],issued?.ammo[key]);
  for(const key of ['aid','vest','grenade',...fieldPowers])add(key,inventory[key],spent[key],issued?.[key]);
  return rows;
}
