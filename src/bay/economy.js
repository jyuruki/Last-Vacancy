import {WEAPONS,WEAPON_BY_ID} from '../data.js';
import {knownItem} from './inventory.js';
import {level,recordCash,day} from './save.js';
import {id,rng,shuffled,money} from './math.js';
import {product,freeShelves,hasRoom} from './catalogue.js';
import {ammoTypes,partsLabels} from './field-data.js';
export {ammoTypes,caliber,partsLabels} from './field-data.js';

const rates={Pistol:0,Scattergun:245,Carbine:280,SMG:335,Coach:395,Magnum:430,MachinePistol:470,Burst:520,Marksman:690,Drum:870};
export const arms=WEAPONS.map((w,i)=>({kind:'gun',sku:w.id,name:w.name,price:rates[w.id]??(980+95*(i-10)),level:i<4?1:i<10?2+Math.floor((i-4)/3):4+Math.floor((i-10)/4),core:i>=10?1:0,weapon:w})).sort((a,b)=>a.price-b.price);
export const supplyItems=[
  ...Object.entries(ammoTypes).map(([sku,o])=>({kind:'ammo',sku,name:o.name+' × '+o.size,price:o.price})),
  ...[['aid','First aid · +60',22],['grenade','Concussion grenade',17],['vest','Lined vest · 65',49]].map(([sku,name,price])=>({kind:'gear',sku,name,price})),
  ...[['Reflex',36],['Holographic',62],['Magnified',86]].map(([sku,price])=>({kind:'sight',sku,name:sku+' sight',price}))
];
export const partValue={copper:3,bars:8,quartz:5,tissue:4,steel:4,cloth:2,core:46,glass:3};
export const needs=(p,parts={})=>Object.entries(parts).find(([key,q])=>(p.parts[key]||0)<q)?.[0];
export const showParts=parts=>Object.entries(parts||{}).map(([k,v])=>v+' '+(v===1?({core:'Core',bars:'Copper bar',tissue:'Sample'}[k]||partsLabels[k]||k):partsLabels[k]||k)).join(' · ');
export const itemFor=(kind,override={})=>({kind:'home',sku:kind,name:product[kind].name,price:product[kind].price,...override});
export const owned=(p,item)=>(item.kind==='gun'&&p.guns.includes(item.sku))||(item.kind==='sight'&&p.lenses.includes(item.sku));
const countOf=(items,kind,sku)=>items.reduce((n,o)=>n+Number(o.kind===kind&&(!sku||o.sku===sku)),0);
export function canBuy(p,item,cart=[],direct=false){
  if(!knownItem(item)||!Number.isSafeInteger(item.price)||item.price<0)return 'Invalid item';
  const count=countOf(cart,item.kind,item.sku)+countOf(p.parcels,item.kind,item.sku);
  const core=cart.reduce((s,v)=>s+(v.core||0),0)+(item.core||0);
  if(owned(p,item))return 'Owned';
  if(count&&['gun','sight'].includes(item.kind))return 'Already packed';
  if((item.level||1)>level(p))return 'Reach level '+item.level;
  if(core>p.parts.core){
    const need=core-p.parts.core;
    return 'Need '+need+' more '+(need===1?'core':'cores');
  }
  if(item.kind==='home'&&freeShelves(p)<=countOf(cart,'home'))return 'Garage shelves full';
  if(!direct&&!hasRoom(p,cart.length+1))return 'All 12 parcel slots are full';
  if(item.kind==='gear'&&(p.supply[item.sku]||0)+count>=99)return 'Crate full';
  if(item.kind==='ammo'&&(p.supply.ammo[item.sku]||0)>(98-count)*ammoTypes[item.sku].size)return 'Ammo crate full';
  const cost=cart.reduce((sum,a)=>sum+a.price,0)+item.price;
  if(p.cash<cost)return 'Need '+money(cost-p.cash)+' more';
  return '';
}
export function retailPrice(price,cores=0){
  return money(price)+(cores?' + '+cores+(cores===1?' core':' cores'):'');
}
export function cartPrice(cart){
  let price=0,cores=0;
  for(const item of cart){price+=item.price;cores+=item.core||0;}
  return retailPrice(price,cores);
}
export function priceLine(p,item,cart=[],direct=false){
  const why=canBuy(p,item,cart,direct);
  if(why==='Owned')return why;
  return [retailPrice(item.price,item.core),why].filter(Boolean).join(' · ');
}
export function receiveItem(p,item){
  if(!knownItem(item))return false;
  if(item.kind==='home'){
    if(p.home.storage.length>=48)return false;
    p.home.storage.push({id:item.id||id(),kind:item.sku,sealed:true});
  }else if(item.kind==='gun'){
    if(!p.guns.includes(item.sku))p.guns.push(item.sku);
  }else if(item.kind==='sight'){
    if(!p.lenses.includes(item.sku))p.lenses.push(item.sku);
  }else if(item.kind==='gear'){
    if(p.supply[item.sku]>=99)return false;
    p.supply[item.sku]=(p.supply[item.sku]||0)+1;
  }else if(item.kind==='ammo'){
    const s=ammoTypes[item.sku],current=p.supply.ammo[item.sku]||0;
    if(current+s.size>99*s.size)return false;
    p.supply.ammo[item.sku]=current+s.size;
  }else return false;
  return true;
}
export function stow(p,item){
  const i=p.parcels.indexOf(item);
  if(i<0||!receiveItem(p,item))return false;
  p.parcels.splice(i,1);return true;
}
export function buy(p,cart,direct=false){
  if(!cart.length)return 'The bag is empty';
  let total=0,cores=0;
  for(let i=0;i<cart.length;i++){
    const item=cart[i],why=canBuy(p,item,cart.slice(0,i),direct);
    if(why)return why;
    total+=item.price;cores+=item.core||0;
  }
  if(direct){
    const test=structuredClone(p);
    for(const item of cart)if(!receiveItem(test,item))return 'No room in that crate';
  }
  if(!recordCash(p,-total,cart.length>1?cart.length+' parcels':cart[0].name))return 'Not enough cash';
  p.parts.core-=cores;
  for(const item of cart){
    const parcel={id:id(),sku:item.sku,kind:item.kind,name:item.name,price:item.price};
    if(direct)receiveItem(p,parcel);else p.parcels.push(parcel);
  }
  return '';
}
export const plans=[
  ['Motel','neon',{copper:3,glass:2}],['Ferry','ferry',{bars:2,quartz:2}],['Mall','mall',{cloth:3,glass:1}],
  ['Nature','nature',{steel:2,quartz:2}],['Inbetween','fold',{glass:4,core:1}],['Vertigo','lift',{bars:2,steel:3}],['TerminalZero','rail',{steel:4,glass:3}]
];
export const planNames=Object.fromEntries(plans.map(([venue,home])=>[venue,product[home].name]));
export const recipes=[
  {shop:'foundry',name:'Smelt two copper bars',parts:{copper:4},cost:0,out:{bars:2}},
  {shop:'foundry',name:'Polished glass',parts:{quartz:1},cost:2,out:{glass:2}},
  {shop:'foundry',name:'Lined vest',parts:{steel:3,cloth:4},cost:8,gear:'vest'},
  {shop:'foundry',name:'First aid',parts:{cloth:2},cost:5,gear:'aid'},
  {shop:'lamp',name:'Beacon lamp',parts:{bars:2,quartz:2},cost:0,home:'beacon'},
  {shop:'lamp',name:'Reading lamp',parts:{copper:2,glass:2},cost:18,home:'lamp'},
  ...plans.map(([venue,home,parts])=>({shop:'second',name:product[home].name,parts,cost:12,home,venue})),
  ...['Overdrive','Cold front','Live wire'].map((gear,i)=>({shop:'tide',gear,name:gear+' dose',parts:{tissue:2+i},cost:4+i*2}))
];
export function daily(p,today=day(p)){
  const list=shuffled([['cabinet',78,{copper:3,steel:2}],['estate',53,{steel:2}],['quilt',37,{cloth:2}],['vintage',42,{cloth:1}],
    ['records',70,{copper:1}],['radio',15,{copper:1}],['desk',56,{steel:1}],['vase',9,{glass:1}]],rng(today+' salt tide'));
  if(today===1&&!list.slice(0,4).some(x=>x[0]==='cabinet'))list.unshift(list.splice(list.findIndex(x=>x[0]==='cabinet'),1)[0]);
  return list.slice(0,4).map(([home,cost,parts])=>({name:product[home].name,cost,parts,home,find:today+'-'+home}));
}
export function craftReason(p,r,today=day(p)){
  if(r.venue&&!p.plans.includes(r.venue))return 'Recover the first amber case at '+r.venue;
  if(r.find&&r.find!==today+'-'+r.home)return 'The finds have changed. Check today’s stock.';
  if(r.find&&p.finds[r.find])return 'Sold';
  if(r.home&&!freeShelves(p))return 'Garage shelves full';
  const missing=Object.fromEntries(Object.entries(r.parts||{}).filter(([k,v])=>p.parts[k]<v).map(([k,v])=>[k,v-p.parts[k]]));
  if(Object.keys(missing).length)return 'Missing '+showParts(missing);
  if(p.cash<r.cost)return 'Need '+money(r.cost-p.cash)+' more';
  if(r.gear&&p.supply[r.gear]+countOf(p.parcels,'gear',r.gear)>=99||r.out&&Object.entries(r.out).some(([k,v])=>p.parts[k]+v>99))return 'Storage full';
  return '';
}
export function craft(p,r,today=day(p)){
  const reason=craftReason(p,r,today);if(reason)return reason;
  recordCash(p,-r.cost,r.name);
  for(const [k,v] of Object.entries(r.parts))p.parts[k]-=v;
  for(const [k,v] of Object.entries(r.out||{}))p.parts[k]+=v;
  if(r.home)receiveItem(p,itemFor(r.home));
  if(r.gear)p.supply[r.gear]++;
  if(r.find)p.finds[r.find]=true;
  return '';
}
export function tuneCost(p,key){
  const rank=p.tuning[key]||0;
  return {cost:[68,132,224][rank]??0,parts:[{steel:2},{bars:2,steel:3},{core:1,quartz:4}][rank]||{},rank};
}
export function tune(p,key){
  if(!p.guns.includes(key))return 'Permanent ownership required';
  const r=tuneCost(p,key);
  if(r.rank>=3)return 'Fully tuned';
  if(r.rank===2&&(p.mastery[key]||0)<40)return 'Reach 40 kills with this weapon';
  const reason=craft(p,{...r,name:WEAPON_BY_ID[key].name+' tuning'});
  if(!reason)p.tuning[key]=r.rank+1;
  return reason;
}
