import {equipment,gearRecord,talents,totalPoints,knightId,marketMark,weapons} from './bell-data.js';

import {bossRoom,layoutOK,routes,startRoom} from './bell-routes.js';

const map=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
const count=n=>Number.isSafeInteger(n)&&n>=0;

// The item ID and design determine its roll. Only sockets can travel between
// items. A damaged exchange is not recoverable by randomly refilling a socket.
function wardrobe(h){
  if(!count(h.xp)||!count(h.counter)||!Number.isInteger(h.weapon)||h.weapon<0||h.weapon>3||
    !Array.isArray(h.skills)||h.skills.length>totalPoints(h)||new Set(h.skills).size!==h.skills.length||
    !h.skills.every(s=>typeof s==='string'&&Object.hasOwn(talents,s)))throw Error('Damaged knight training');
  if(!Array.isArray(h.items)||!map(h.equipped))throw Error('Damaged knight equipment');
  const found=new Map();
  for(let i=0;i<h.items.length;i++){
    const raw=h.items[i],item=gearRecord(raw);
    if(!item||found.has(item.id)||!count(item.serial))throw Error('Damaged knight item');
    h.items[i]=item;
    found.set(item.id,item);
    h.counter=Math.max(h.counter,item.serial);
  }
  for(const [slot,id] of Object.entries(h.equipped)){
    if(!equipment.includes(slot)||!found.get(id)?.design.startsWith(slot+'-'))throw Error('Damaged knight loadout');
  }
}

const unique=(a,valid=knightId)=>Array.isArray(a)&&new Set(a).size===a.length&&a.every(valid);
const book=(o,test)=>map(o)&&Object.entries(o).every(([k,v])=>knightId(k)&&test(v,k));
const flag=v=>typeof v==='boolean';
const earned=v=>Number.isFinite(v)&&v>=0;
const records=(o,entry)=>book(o,list=>book(list,entry));

function markets(h){
  const keys=new Map(),slots=new Map(),opened=new Set();
  const district=o=>JSON.stringify([o.owner,o.side]);
  if(!Array.isArray(h.market)||h.personalChests!==undefined&&!Array.isArray(h.personalChests))
    throw Error('Damaged market');
  for(const o of h.personalChests||[]){
    if(!marketMark(o)||!knightId(o.id)||opened.has(o.id))throw Error('Damaged strongbox');
    opened.add(o.id);
    const k=district(o),n=(keys.get(k)||0)+1;
    if(n>2)throw Error('Duplicate strongbox');
    keys.set(k,n);
  }
  for(const o of h.market){
    if(!marketMark(o)||!weapons.includes(o.slot))throw Error('Damaged market selection');
    const k=district(o),used=slots.get(o.owner)||new Set();
    if(!keys.get(k)||used.has(o.slot))throw Error('Unfunded market selection');
    used.add(o.slot);slots.set(o.owner,used);keys.set(k,keys.get(k)-1);
  }
  if(h.ledger!==undefined&&!book(h.ledger,ledger=>map(ledger)&&unique(ledger.slots,v=>weapons.includes(v))&&
    book(ledger.keys,(n,k)=>['quay','ward'].includes(k)&&count(n)&&n<=2)))throw Error('Damaged market ledger');
}

function city(h){
  const districts=book(h.districts,(d,k)=>['quay','ward','spire'].includes(k)&&map(d)&&
    (d.captain===undefined||flag(d.captain))&&(d.done===undefined||flag(d.done))&&(d.times===undefined||count(d.times)));
  if(!districts||!flag(h.watch)||h.cityId!==undefined&&!knightId(h.cityId)||h.cityCleared!==undefined&&!book(h.cityCleared,flag)||
    h.claims!==undefined&&!records(h.claims,flag)||h.contributions!==undefined&&!records(h.contributions,earned)||
    h.found!==undefined&&!unique(h.found)||!map(h.routes))throw Error('Damaged Bellgrave city');
}

const dial=(n,max)=>count(n)&&n<=max;
const dials=(a,length,max)=>Array.isArray(a)&&a.length===length&&a.every(v=>dial(v,max));

function ritualRecord(r,key,d){
  if(!routes[r.key].rituals.includes(key)||!map(d)||d.complete!==undefined&&!flag(d.complete))return false;
  switch(key){
    case 'sluice':return (d.turns===undefined||dials(d.turns,3,2))&&(d.steps===undefined||dials(d.steps,3,2));
    case 'prism':return d.mirrors===undefined||dials(d.mirrors,2,3);
    case 'anvil':return d.links===undefined||dial(d.links,3);
    case 'chimes':return d.bars===undefined||dial(d.bars,3);
    case 'escort':{
      if(d.soul===undefined)return true;
      const q=r.layout.rooms.find(q=>q.kind===key),a=d.soul;
      return map(a)&&[a.x,a.y,a.z].every(Number.isFinite)&&Math.abs(a.y-q.y)<1&&
        Math.abs(a.x-q.x)<q.w/2+2&&Math.abs(a.z-q.z)<q.d/2+2;
    }
    default:return true;
  }
}

function progress(r,key){
  if(!Object.hasOwn(routes,key)||!map(r)||r.key!==key||!layoutOK(r))return false;
  const rooms=new Map(r.layout.rooms.map(q=>[q.id,q]));
  const exists=id=>rooms.has(id);
  return flag(r.victory)&&unique(r.cleared,exists)&&unique(r.discovered,exists)&&
    (r.checkpoint===startRoom(r).id||r.cleared.includes(r.checkpoint))&&
    r.victory===r.cleared.includes(bossRoom(r).id)&&
    unique(r.chests,id=>rooms.get(id)?.kind==='treasury')&&book(r.solved,(d,k)=>ritualRecord(r,k,d))&&
    records(r.claimed,flag)&&records(r.contributions,earned);
}

export function restoreKnight(p){
  const h=p.bell;
  wardrobe(h);markets(h);city(h);
  if(!book(h.routes,progress))throw Error('Damaged Bellgrave expedition');
}
