import {clamp,dist,hash,rng} from './math.js';
import {recordCash} from './save.js';

export const SEA=-.724;
export const rods={
  cane:{name:'Harbour cane',cost:0,length:1.874,range:21,wind:2.75,drag:.814,spring:.708,strength:1,sweep:1,color:'#d69953',note:'Soft through the tip. Forgiving around the pilings.'},
  tide:{name:'Tideline spinner',cost:85,length:2.111,range:26,wind:3.465,drag:.772,spring:.764,strength:1.12,sweep:1.417,color:'#579e95',note:'A quick reel for darts, jumps and sudden slack.'},
  surf:{name:'Gull Light surf',cost:135,length:2.492,range:34,wind:3.061,drag:.793,spring:.673,strength:1.16,sweep:1.172,color:'#efb555',note:'Reaches the outer shoals from shore. Lifts a deep fish.'},
  channel:{name:'Bellwater boat rod',cost:184,length:1.774,range:20,wind:3.116,drag:.758,spring:.695,strength:1.395,sweep:1.238,color:'#ab5a6c',note:'A short lever with heavy drag for offshore runs.'}
};
export const waters=[
  {name:'Sheltered docks',hint:'Try the dark water close to the timber pilings.',color:'#65c2a9'},
  {name:'Rocky shallows',hint:'Find kelp, pale foam and black rocks south of the landing.',color:'#d4aa69'},
  {name:'Open water',hint:'Aim beyond the green marker or follow diving gulls in the launch.',color:'#74abdf'}
];
export const presentations=['Let it rest','Slow retrieve','Twitch and pause','Lift from deep'];
// The first four columns determine the economy and presentation. Remaining
// data drives a shared in-water model, a journal illustration and tank motion.
export const shoal=[
  ['silver','Bay silverside',10,21,6,'dart','Bright shoals flicker under the dock. Give them a moment to settle.','#92d8c6','#f6edba','#3e8a90',.181,'stripe',.217],
  ['perch','White perch',16,32,9,'turn','Wind a little line along the outer pilings. Follow the striped flank.','#9eb7b3','#fff3c7','#54706f',.329,'bars',.167],
  ['scup','Rose scup',20,35,11,'dart','A short, sharp twitch tempts the pink fins near the steps.','#cf8e74','#ffe4ae','#995c62',.418,'fleck',.194],
  ['flat','Winter flounder',22,45,14,'deep','Let the lure settle to the sand for a few seconds, then lift once.','#ae8a55','#e6c492','#6f5b36',.397,'spot',.061],
  ['cunner','Kelp cunner',14,26,9,'dive','Leave the line still beside kelp. Watch for a quick dive.','#8fab66','#ffd28b','#517559',.333,'bars',.095],
  ['black','Black sea bass',23,47,15,'deep','Wind slowly past rock ledges. Keep the tip up when the fish digs in.','#668595','#b2ded9','#354865',.362,'fleck',.189],
  ['tog','Tautog',25,56,18,'turn','Tap twice along the reef. A broad, dark tail turns hard in the weeds.','#73847d','#d4c5a3','#384548',.338,'spot',.067],
  ['striper','Striped bass',35,79,23,'run','Sink the lure at the outside edge of the kelp, then twitch it free.','#a0b2a7','#f4deb0','#35556a',.272,'lines',.183],
  ['mackerel','Atlantic mackerel',24,44,13,'dart','Rest just outside the green buoy. Look for ripples in a tight circle.','#3d9cad','#d4efdf','#214e6b',.219,'wave',.213],
  ['blue','Bluefish',36,73,21,'jump','A steady retrieve under the gulls draws a flash of blue. Let a jumper run.','#6397b6','#d6e6e8','#305478',.227,'stripe',.201],
  ['bonito','Atlantic bonito',37,76,24,'run','Two lively twitches past the current line tempt a fast silver runner.','#5e99a9','#eae8d5','#315885',.247,'slant',.245],
  ['tunny','Little tunny',43,92,30,'jump','Sink first, then pop the lure up. Look for a burst of white water.','#4f9c99','#ebedde','#24516b',.274,'wave',.277]
].map(([key,name,min,max,base,style,hint,back,belly,fin,depth,pattern,fork],index)=>({
  key,name,min,max,base,style,hint,back,belly,fin,depth,pattern,fork,index,habitat:Math.floor(index/4),presentation:index%4,
  power:.78+(index%4)*.081+Math.floor(index/4)*.167,
  bulk:pattern==='spot'?.018:depth>.3?.016:.01
}));
export const species=Object.fromEntries(shoal.map(a=>[a.key,a]));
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
export function receiveCatch(p,o){
  const f=o.fish,b=p.fish;
  if(!f||!Object.hasOwn(species,f.kind)||!Number.isFinite(f.length)||f.length<=0||!Number.isSafeInteger(f.price)||f.price<0||f.price>100)return false;
  if(b.landing&&b.landing.id!==f.id){
    // A previously committed catch can still be waiting when a disconnected
    // friend's delivery arrives. Keep both decisions explicit.
    const pending=b.pending??=[];
    if(!pending.some(q=>q.id===f.id))pending.push(f);
  }else b.landing=f;
  const page=b.book[f.kind]??={count:0,length:0,grams:0,first:p.time};
  page.count++;page.length=Math.max(page.length,f.length);page.grams=Math.max(page.grams,f.grams);page.last=p.time;
  page.best=page.length===f.length?f.id:page.best;
  p.stats.fish=(p.stats.fish||0)+1;
  return true;
}
export function chooseCatch(p,fishId,choice){
  const b=p.fish,f=b.landing;
  if(!f||f.id!==fishId||!['keep','sell','release'].includes(choice))return false;
  if(choice==='sell'&&!recordCash(p,f.price,species[f.kind].name))return false;
  if(choice==='keep')b.kept.push(f);
  const page=b.book[f.kind];
  if(page)page[choice]=(page[choice]||0)+1;
  b.landing=b.pending?.shift()||null;p.xp+=3;
  return true;
}
export const tanks=[
  {name:'Window',spots:5,max:36,scale:1,cost:0},
  {name:'Reef',spots:8,max:62,scale:1.321,cost:126},
  {name:'Panorama',spots:12,max:105,scale:1.718,cost:274}
];
export const tankSize=f=>tanks.findIndex(t=>t.max>=f.length)+1;
export const themes=[
  {name:'Seagrass',frame:'#243443',back:'#206071',sand:'#e1b479',weed:'#3d8a6d'},
  {name:'Sunset rock',frame:'#d8a559',back:'#404667',sand:'#ca906b',weed:'#d26e61'},
  {name:'Moon cove',frame:'#566e88',back:'#172d51',sand:'#95b3c7',weed:'#6ed2ce'}
];
export function tankFor(home,item){
  if(item.aquarium)return item.aquarium;
  if(home?.tank?.fish?.length&&home.items?.find(v=>v.kind==='tank')?.id===item.id)return home.tank;
  return {size:1,theme:0,layout:0,fish:[]};
}
export function stockFish(p,itemId,fishId,into){
  const h=p.home,v=h.items.find(i=>i.kind==='tank'&&i.id===itemId);
  if(!v)return false;
  const a=tankFor(h,v),size=tanks[a.size-1],src=into?p.fish.kept:a.fish,dest=into?a.fish:p.fish.kept;
  const at=src.findIndex(f=>f.id===fishId);
  if(at<0||dest.some(f=>f.id===fishId))return false;
  if(into&&(dest.length>=size.spots||src[at].length>size.max))return false;
  if(a===h.tank)h.tank={size:1,theme:0,fish:[]};
  v.aquarium=a;dest.push(...src.splice(at,1));
  return true;
}

export function tankShape(a){
  const def=tanks[(a?.size||1)-1]||tanks[0];
  return {x:def.scale,z:def.scale,y:1+(def.scale-1)*.325};
}
export function refitTank(a,size,theme,layout,light){
  const t=tanks[size-1],paid=Math.max(a.unlocked||1,a.size||1);
  if(!t||!themes[theme]||![0,1,2].includes(layout))return {error:'Choose a size and scenery'};
  if(a.fish.length>t.spots||a.fish.some(f=>f.length>t.max))return {error:'Move larger or extra fish to your collection first'};
  return {next:{...a,size,theme,layout,light:!!light,unlocked:Math.max(paid,size)},cost:Math.max(0,t.cost-tanks[paid-1].cost)};
}
