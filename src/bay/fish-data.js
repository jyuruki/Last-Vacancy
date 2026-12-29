import {dist,rng} from './math.js';
import {recordCash} from './save.js';
import {shoal,species,tanks,themes} from './fish-guide.js';
import {catchCopy,decisionKey,ownedFish} from './fish-collection.js';
export * from './fish-guide.js';

export const SEA=-.724;
export const rockBeds=[
  {x:143,z:62,r:9.4},{x:157,z:79,r:13.61},{x:134,z:86,r:8.43},
  {x:166,z:29,r:8.27},{x:193,z:137,r:14.47},{x:214,z:318,r:12.5}
];
export const rocks=rockBeds.flatMap(({x,z,r},i)=>[0,1,2].map(j=>({
  x:x+(j-1)*2.995+Math.sin(i*4.151)*.89,z:z+Math.cos(j*6.97+i*.52)*3.53,r:1.148+(i+j*2)%3*.389,h:.525+Math.sin(i+j*4)*.299
})));
export const stations=[
  {id:'head',name:'Wharf end',x:140.07,z:35.8,y:.04,yaw:1.53,reach:1.12},
  {id:'stern',name:'Outer piling',x:139.73,z:38.36,y:.04,yaw:2.19,reach:1.12},
  {id:'slip',name:'Quiet slip',x:132.26,z:34.576,y:.04,yaw:.267,reach:.93},
  {id:'pier',name:'Parcel Pier',x:133.07,z:-10.93,y:.04,yaw:1.111,reach:1.09},
  {id:'kelp',name:'Kelp steps',x:123.266,z:65.23,y:0,yaw:1.466,reach:1.01},
  {id:'rock',name:'Shell rocks',x:123.29,z:81.362,y:0,yaw:1.841,reach:1.02},
  {id:'point',name:'Fern Bluff',x:4.022,z:122.024,y:0,yaw:2.892,reach:.932}
];
export const stands=Object.fromEntries(stations.map(a=>[a.id,a]));
export function habitat(p){
  if(p.x>124&&p.x<166&&p.z>52&&p.z<99||rockBeds.some(q=>dist(q,p)<q.r))return 1;
  if(p.x<155&&p.x>114&&p.z>15&&p.z<55||p.x<144&&p.x>112&&p.z<4&&p.z>-35)return 0;
  return 2;
}
export function rollCatch(seed,zone,presentation,disturbance=0){
  const u=rng(seed),weights=shoal.slice(zone*4,zone*4+4).map(v=>v.presentation===presentation?7+disturbance:1);
  let dart=u()*weights.reduce((a,b)=>a+b,0),index=0;
  while(index<3&&dart>weights[index])dart-=weights[index++];
  const s=shoal[zone*4+index],size=.22*u()+.78*u();
  const length=Math.round((s.min+(s.max-s.min)*size)*10)/10;
  const grams=Math.round(length**3*s.bulk*(.88+u()*.24));
  const price=Math.round(s.base*(.767+.582*size));
  return {id:seed,kind:s.key,length,grams,price,mark:Math.floor(u()*65535)};
}
export const measurement=f=>f.length.toFixed(1)+' cm · '+(f.grams<1000?f.grams+' g':(f.grams/1000).toFixed(2)+' kg');
export function deliverCatch(store,key,body){
  const f=catchCopy(body?.fish);
  if(!f||body.record!==true||body.cash||body.xp||body.parts)return false;
  const base='landing/'+f.id;
  if(key!==base&&key!==base+'/'+store.data.id)return false;
  return store.reward(key,p=>receiveCatch(p,{fish:f}));
}
export function receiveCatch(p,o){
  const f=catchCopy(o?.fish),b=p.fish;
  if(!f)return false;
  // A retry can use a different envelope after a change of host. Receipt
  // success is safe to acknowledge even when the decision already happened.
  if(Object.hasOwn(p.receipts,decisionKey(f.id))||b.landing?.id===f.id||
     b.pending?.some(q=>q.id===f.id)||ownedFish(p,f.id))return true;
  if(b.landing){
    // A previously committed catch can still be waiting when a disconnected
    // friend's delivery arrives. Keep both decisions explicit.
    (b.pending??=[]).push(f);
  }else b.landing=f;
  const page=b.book[f.kind]??={count:0,length:0,grams:0,first:p.time};
  page.count++;page.length=Math.max(page.length,f.length);page.grams=Math.max(page.grams,f.grams);page.last=p.time;
  page.best=page.length===f.length?f.id:page.best;
  p.stats.fish=(p.stats.fish||0)+1;
  return true;
}
export function chooseCatch(p,fishId,choice){
  const b=p.fish,f=catchCopy(b.landing);
  if(!f||f.id!==fishId||!['keep','sell','release'].includes(choice)||
     Object.hasOwn(p.receipts,decisionKey(f.id))||ownedFish(p,f.id))return false;
  if(choice==='sell'&&!recordCash(p,f.price,species[f.kind].name))return false;
  if(choice==='keep')b.kept.push(f);
  const page=b.book[f.kind];
  if(page)page[choice]=(page[choice]||0)+1;
  // Household.reward stamps this decision with the actual save revision.
  p.receipts[decisionKey(f.id)]=1;
  if(b.pending)b.pending=b.pending.filter(q=>q.id!==f.id);
  b.landing=b.pending?.shift()||null;p.xp+=3;
  return true;
}
export function tankFor(home,item){
  if(item.aquarium)return item.aquarium;
  if(home?.tank?.fish?.length&&home.items?.find(v=>v.kind==='tank')?.id===item.id)return home.tank;
  return {size:1,theme:0,layout:0,fish:[]};
}
export function stockFish(p,itemId,fishId,into){
  const h=p.home,v=h.items.find(i=>i.kind==='tank'&&i.id===itemId);
  if(!v||typeof into!=='boolean'||p.fish.landing?.id===fishId||p.fish.pending?.some(f=>f.id===fishId))return false;
  const a=tankFor(h,v),size=tanks[a.size-1],src=into?p.fish.kept:a.fish,dest=into?a.fish:p.fish.kept;
  const at=src.findIndex(f=>f.id===fishId);
  if(!size||at<0||!catchCopy(src[at])||dest.some(f=>f.id===fishId))return false;
  if(into&&(dest.length>=size.spots||src[at].length>size.max))return false;
  if(a===h.tank)h.tank={size:1,theme:0,fish:[]};
  v.aquarium=a;dest.push(...src.splice(at,1));
  return true;
}

export function refitTank(a,size,theme,layout,light){
  const t=tanks[size-1],paid=Math.max(a.unlocked||1,a.size||1);
  if(!t||!themes[theme]||![0,1,2].includes(layout))return {error:'Choose a size and scenery'};
  if(a.fish.length>t.spots||a.fish.some(f=>f.length>t.max))return {error:'Move larger or extra fish to your collection first'};
  return {next:{...a,size,theme,layout,light:!!light,unlocked:Math.max(paid,size)},cost:Math.max(0,t.cost-tanks[paid-1].cost)};
}
