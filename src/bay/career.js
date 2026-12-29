import {WEAPON_BY_ID} from '../data.js';

export const displayGun=k=>k==='Knife'?'Service knife':WEAPON_BY_ID[k]?.name||k;
export const ownsWeapon=(s,k)=>k==='Knife'||s.guns.includes(k);
export const coatings=[
  {key:'default',name:'Factory',kills:0,stock:'#375161',metal:'#adbbc5'},
  {key:'Outbreak',name:'Field dress',kills:8,stock:'#446340',metal:'#b1bf7a'},
  {key:'Containment',name:'Safety stripe',kills:20,stock:'#d59217',metal:'#252e36'},
  {key:'BloodMoon',name:'Blood moon',kills:40,stock:'#943743',metal:'#eb9474'},
  {key:'Relic',name:'Relic',kills:100,stock:'#342630',metal:'#edbe66'},
  {key:'Aftermath',name:'Aftermath',achievement:'Sharp eye',stock:'#733f36',metal:'#dd8851'},
  {key:'Inbetween',name:'Inversion',achievement:'Looking glass',stock:'#794ba2',metal:'#d69bff'},
  {key:'Vertigo',name:'High wire',achievement:'High wire',stock:'#427480',metal:'#64dad4'},
  {key:'TerminalZero',name:'Night service',achievement:'Last train',stock:'#313d55',metal:'#ec9d52'},
  {key:'Singularity',name:'Singularity',achievement:'Full spectrum',stock:'#604289',metal:'#e680ea'}
];
export const paintFor=key=>coatings.find(o=>o.key===key)||coatings[0];
export const earnedFinish=(s,k,o)=>o.achievement?!!s.lv.achievements?.[o.achievement]:(s.mastery[k]||0)>=o.kills;
export function finishFor(s,k){
  if(!s?.lv?.finishes?.[k]||!ownsWeapon(s,k))return 'default';
  const choice=paintFor(s.lv.finishes[k]);
  return earnedFinish(s,k,choice)?choice.key:'default';
}
export function setFinish(s,k,key){
  const o=paintFor(key);
  if(!ownsWeapon(s,k)||!earnedFinish(s,k,o)||o.key!==key)return false;
  s.lv.finishes??={};s.lv.finishes[k]=o.key;
  return true;
}
export const awards=[
  ['Night shift','Clear the opening wave',t=>t.cleared>=1],
  ['Clocked out','Clear ten waves in a run',t=>t.cleared>=10],
  ['Bell of brass','Defeat a boss',t=>t.trophies.length>0],
  ['Sharp eye','Land ten lethal headshots in one trip',t=>t.headshots>=10],
  ['Curator','Collect three different relics in a run',t=>t.relics.length>=3],
  ['Trial run','Borrow a prototype',t=>t.found.length>0],
  ['Red beacon','Finish an optional hunt',t=>!!t.hunts],
  ['Untouchable','Return after three or more clears without a hit',t=>t.cleared>=3&&!t.timesHit],
  ['Looking glass','Clear eight waves at The Inbetween',t=>t.plan.venue==='Inbetween'&&t.cleared>=8],
  ['High wire','Clear ten waves at Vertigo',t=>t.plan.venue==='Vertigo'&&t.cleared>=10],
  ['Last train','Clear ten waves at Terminal Zero',t=>t.plan.venue==='TerminalZero'&&t.cleared>=10],
  ['Full spectrum','Clear ten waves of Chaos in one trip',t=>t.plan.chaos&&t.cleared>=10],
  ['Second wind','Revive a teammate',t=>!!t.revives],
  ['On the air','Complete a field transmission',t=>!!t.signals],
  ['Home from home','Recover a restoration plan from all seven locations',(t,p)=>p.plans.length>=7],
  ['High table','Bring home all eight boss trophies',(t,p)=>p.lv.trophies.length>=8]
];
export const awardName=key=>awards.find(a=>a[0]===key)?.[1]||key;

const fields=['kills','cleared','headshots','hunts','cases','signals','revives','cash','xp','timesHit'];
function absorb(row,stats){
  for(const key of fields)row[key]=(row[key]||0)+(stats[key]||0);
  row.runs=(row.runs||0)+(stats.runs??1);
  row.bestKills=Math.max(row.bestKills||0,stats.bestKills??stats.kills);
  row.bestCash=Math.max(row.bestCash||0,stats.bestCash??stats.cash);
}
export function records(s,venue){
  const out={runs:0,bestKills:0,bestCash:0};
  for(const k of fields)out[k]=0;
  for(const [id,record] of Object.entries(s.lv.records||{})){
    if(venue&&venue!==id)continue;
    for(const mode of [record.classic,record.chaos])if(mode)absorb(out,mode);
  }
  return out;
}
export function recordField(s,t){
  const lv=s.lv,venue=t.plan.venue;
  lv.records??={};lv.achievements??={};lv.discoveries??={relics:[],prototypes:[]};
  const record=lv.records[venue]??={},mode=t.plan.chaos?'chaos':'classic';
  absorb(record[mode]??={},t);
  for(const [list,found] of [[lv.discoveries.relics,t.relics],[lv.discoveries.prototypes,t.found]])
    for(const k of found)if(!list.includes(k))list.push(k);
  const marks=[],unlocks=[];
  for(const [name,,met] of awards){
    if(!lv.achievements[name]&&met(t,s)){
      lv.achievements[name]=venue;marks.push(name);
      for(const o of coatings)if(o.achievement===name)unlocks.push([o.key,'all']);
    }
  }
  for(const [k,v] of Object.entries(t.mastery)){
    const old=s.mastery[k]||0;
    s.mastery[k]=old+v;
    if(k!=='Knife'&&!Object.hasOwn(WEAPON_BY_ID,k))continue;
    for(const o of coatings)if(old<o.kills&&s.mastery[k]>=o.kills)unlocks.push([o.key,k]);
  }
  lv.kills+=t.kills;
  return {stats:Object.fromEntries(fields.map(k=>[k,t[k]||0])),marks,unlocks,mastery:{...t.mastery},
    trophies:[...t.trophies],loans:[...t.found],relics:[...t.relics]};
}
export function contracts(s){
  const q=records(s),d=s.lv.discoveries;
  return [
    ['cook','First service','Pizzas served',s.stats.pies,3,21],
    ['local','Coast to coast','Deliveries completed',s.stats.deliveries,3,30],
    ['hook','Harbour sampler','Species landed',Object.keys(s.fish.book).length,4,50],
    ['long','Long range','Longest basket in metres',s.stats.longest,6.75,32],
    ['arcade','Arcade regular','Public rounds',s.arcade.plays,10,35],
    ['night','Night shift','Enemies defeated',s.lv.kills,25,40],
    ['motel','Check out','Classic waves in a single Sundown run',s.lv.best.Motel||0,4,45],
    ['salvager','Amber trail','Cases recovered',q.cases,4,42],
    ['tracker','Beacon hunter','Optional encounters finished',q.hunts,3,85],
    ['dispatch','Open channel','Transmissions completed',q.signals,2,84],
    ['rescuer','No one left behind','Hands-on revivals',q.revives,2,64],
    ['fine','Fine work','Lethal headshots',q.headshots,30,69],
    ['loan','Test pilot','Different prototypes tried',d?.prototypes.length||0,3,72],
    ['relic','Cabinet of wonders','Different relics claimed',d?.relics.length||0,6,120],
    ['guardian','Mantelpiece','Different boss trophies',s.lv.trophies.length,3,182],
    ['blade','Close quarters','Service knife kills',s.mastery.Knife||0,20,65],
    ['chaos','Wild hand','Chaos clears in one trip',Math.max(0,...Object.values(s.lv.chaos)),5,145]
  ];
}
