import {rods,species,tanks,themes} from './fish-guide.js';

const record=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const whole=(n,min,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const catchId=id=>typeof id==='string'&&/^[A-Za-z0-9._-]{1,120}$/.test(id);
export const decisionKey=id=>'catch-choice/'+id;

// Copy only the landed specimen. Network state, fight animation and object
// references from another player never belong in the household.
export function catchCopy(f){
  if(!record(f))return null;
  const {id,kind,length,grams,price,mark}=f;
  if(!catchId(id)||typeof kind!=='string'||!Object.hasOwn(species,kind)||
     !Number.isFinite(length)||length<1||length>tanks.at(-1).max||
     !whole(grams,1,35000)||!whole(price,0,100)||!whole(mark,0,65535))return null;
  return {id,kind,length,grams,price,mark};
}
export function storedTanks(h){
  return [...h.storage,...(h.setAside||[]),...h.items.filter(o=>o.kind==='carton')]
    .filter(o=>(o.kind==='tank'||o.kind==='carton'&&o.contents==='tank')&&o.aquarium?.fish?.length);
}
export function ownedFish(p,id){
  const h=p.home,match=o=>o.id===id;
  return p.fish.kept.some(match)||h.tank?.fish?.some(match)||
    h.items.some(o=>o.kind==='tank'&&o.aquarium?.fish?.some(match))||
    storedTanks(h).some(o=>o.aquarium.fish.some(match));
}
export function unpackFish(p,itemId,id){
  const item=storedTanks(p.home).find(o=>o.id===itemId),list=item?.aquarium.fish;
  const at=list?.findIndex(f=>f.id===id)??-1;
  if(at<0||p.fish.kept.some(f=>f.id===id)||p.fish.landing?.id===id)return false;
  p.fish.kept.push(...list.splice(at,1));return true;
}

function requireValid(ok){
  if(!ok)throw Error('Incomplete fishing record');
}
export function restoreFish(p){
  const b=p.fish,h=p.home;
  requireValid(record(b)&&record(b.book)&&Array.isArray(b.kept)&&Array.isArray(b.gear)&&
    (b.pending==null||Array.isArray(b.pending))&&record(p.stats)&&
    (p.stats.fish==null||whole(p.stats.fish,0)));
  b.gear=[...new Set(['cane',...b.gear.filter(k=>typeof k==='string'&&Object.hasOwn(rods,k))])];
  if(!b.gear.includes(b.rod))b.rod='cane';
  for(const [kind,page] of Object.entries(b.book)){
    requireValid(Object.hasOwn(species,kind)&&record(page)&&whole(page.count,0)&&
      Number.isFinite(page.length)&&page.length>=0&&page.length<=tanks.at(-1).max&&whole(page.grams,0,35000)&&
      ['keep','release','sell'].every(k=>page[k]==null||whole(page[k],0)));
  }
  // Older files used one household tank. Attach it to the first cabinet
  // once so moving or packing a second cabinet never swaps their residents.
  requireValid(record(h.tank)&&Array.isArray(h.tank.fish));
  const first=h.items.find(o=>o.kind==='tank');
  if(first&&!first.aquarium&&(h.tank.fish.length||h.tank.size>1||h.tank.theme)){
    first.aquarium=h.tank;h.tank={size:1,theme:0,fish:[]};
  }
  const claimed=new Map(),overflow=[];
  function take(raw){
    const f=catchCopy(raw);requireValid(f);
    const prev=claimed.get(f.id);
    if(prev){
      requireValid(Object.keys(f).every(k=>prev[k]===f[k]));
      return null;
    }
    claimed.set(f.id,f);return f;
  }
  function cabinet(a,placed=true){
    requireValid(record(a)&&Array.isArray(a.fish)&&whole(a.size,1,tanks.length)&&whole(a.theme,0,themes.length-1)&&
      (a.layout==null||whole(a.layout,0,2))&&(a.unlocked==null||whole(a.unlocked,1,tanks.length)));
    const t=tanks[a.size-1],resident=[];
    for(const raw of a.fish){
      const f=take(raw);if(!f)continue;
      if(!placed||f.length>t.max||resident.length>=t.spots)overflow.push(f);
      else resident.push(f);
    }
    a.fish=resident;
  }
  for(const o of [...h.items,...h.storage,...(h.setAside||[])]){
    if(!o.aquarium)continue;
    requireValid(o.kind==='tank'||o.kind==='carton'&&o.contents==='tank');
    cabinet(o.aquarium);
    if(o.aquarium.fish.length&&o.sealed)o.sealed=false;
  }
  // A missing cabinet cannot strand a fish behind a future purchase.
  cabinet(h.tank,false);
  b.kept=b.kept.map(take).filter(Boolean).concat(overflow);
  const decisions=[];
  for(const raw of [b.landing,...(b.pending||[])]){
    if(raw==null)continue;
    const f=take(raw);
    if(f&&!Object.hasOwn(p.receipts,decisionKey(f.id)))decisions.push(f);
  }
  b.landing=decisions.shift()||null;
  if(decisions.length||b.pending)b.pending=decisions;
}
