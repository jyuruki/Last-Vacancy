import {clamp,id,rng,pick,hash} from './math.js';

export const weapons=['sword','staff','axe','bow'];
export const attire=['helm','cuirass','cloak','boots'];
export const equipment=[...weapons,...attire];
export const category={sword:'Sword & shield',staff:'Staff',axe:'Heavy axe',bow:'Longbow',helm:'Helm',cuirass:'Cuirass',cloak:'Cloak',boots:'Boots'};
export const tiers=['Plain Iron','Tempered','Hallowed','Legendary'];
export const rarityInk=['#ced6df','#93d4c2','#a9b8ff','#ffd27e'];
export const stats={power:'Attack',life:'Health',armor:'Armor',stride:'Stamina',grace:'Flask healing',focus:'Stagger'};
export const sigils={
  ember:['Ember','Weapon · Strong blows inflict a burn','fire'],
  echo:['Echo','Weapon · Every third hit deals 18% more damage','echo'],
  cobalt:['Cobalt','Weapon · Successful defense restores stamina','restore'],
  salt:['Brine pearl','Weapon · Slows unguarded targets','chill'],
  thorn:['Thorn','Armor · Blocking returns damage','thorn'],
  silk:['Silkwind','Armor · Evading costs less stamina','evade'],
  silt:['Siltstone','Armor · One more layer of protection','armor'],
  sun:['Sunseed','Armor · Restore a little health after kills','leech']
};
export const socketsFor=slot=>Object.keys(sigils).slice(...(weapons.includes(slot)?[0,4]:[4,8]));
const sets={
  sword:['Watch blade','Orchard foil','Dawn sabre','Bell tongue'],
  staff:['Wayside staff','Tidemaker','Stormglass','Salt spire'],
  axe:['Ashwood axe','Anchor cleaver','Brass giant','Sunder'],
  bow:['Wren bow','Maple arc','Gullwing','Silversong'],
  helm:['Iron visor','Reed circlet','Sable hood','Mariner’s helm','Gilded mask','Thorn crown','Floodwarden','Vesper crown'],
  cuirass:['Iron coat','Pilgrim’s vest','Garrison mail','Quay plate','Forge coat','High sentinel','Glass cuirass','Toll cuirass'],
  cloak:['Votive cloak','Old pennant','Azure mantle','Ward sash','Tern feathers','Ashfall','Saint’s shroud','Evening veil'],
  boots:['Patrol boots','Leather greaves','Stone climbers','Canal treads','Torch sabatons','Crimson spurs','Harrier boots','Choir tread']
};
const signatures={
  'Dawn sabre':['dawn','Ripostes deal 85% more damage.'],
  'Bell tongue':['bell','Perfect guards send out a damaging ring.'],
  Stormglass:['storm','Store one extra spell and chain to two more targets.'],
  'Salt spire':['ice','A fully charged pane freezes weaker enemies.'],
  'Brass giant':['giant','Both chops deal 65% more stagger.'],
  Sunder:['sunder','A counter fractures defenses for four seconds.'],
  Gullwing:['pierce','Full draws pierce three foes.'],
  Silversong:['split','Full draws loose three arrows in a fan.'],
  Floodwarden:['tide','Environmental water and heat deal half damage.'],
  'Vesper crown':['vesper','Restore eight stamina on a hit.'],
  'Toll cuirass':['toll','Every fifth injury is absorbed.'],
  'Glass cuirass':['mirror','Reflect a fraction of an incoming spell.'],
  'Saint’s shroud':['saint','Begin each rest with an extra flask.'],
  'Evening veil':['veil','Evade through danger for slightly longer.'],
  'Harrier boots':['flight','Travel farther when evading.'],
  'Choir tread':['choir','Guarding never suppresses stamina recovery.']
};
const palette=['#85919d','#967654','#5e8492','#854848','#ba8847','#856886','#5eada2','#b6a4cb'];
export const designs=equipment.flatMap(slot=>sets[slot].map((name,n)=>{
  const special=signatures[name]||null;
  const color=slot==='cloak'&&n===0?'#8d3147':slot==='boots'&&n===0?'#483641':palette[n];
  return {key:slot+'-'+n,slot,n,name,color,special};
}));
export const blueprint=Object.fromEntries(designs.map(d=>[d.key,d]));
export const disciplines=[
 {name:'Steel',icon:'sword',tone:'#ed9670',nodes:[
  ['red','Red Steel','Raise weapon damage by 12%.'],
  ['riposte','Riposte','Perfect guards leave a longer opening and improve the next riposte.'],
  ['momentum','Momentum','A third sword strike or second axe chop returns 16 stamina.'],
  ['invictus','Invictus','Gain 22 health and stronger block.']]},
 {name:'Stormglass',icon:'wave',tone:'#72cadd',nodes:[
  ['brine','Brine','A glass pane catches spells from a wider angle. Add one spell slot.'],
  ['frost','Hoarfrost','The last link in a spell chain chills its target.'],
  ['covenant','Covenant','An intercepted spell heals you and allies within 8 m.'],
  ['revenant','Revenant','Once between rests, survive a fatal strike with 25% health.']]},
 {name:'Wing',icon:'aim',tone:'#c6aff1',nodes:[
  ['night','Nightwing','Evade for 6 less stamina. A perfect evade restores 8 more.'],
  ['ravenous','Ravenous','Defeated foes restore 6 health.'],
  ['flock','Flock','A full draw pierces an extra enemy and does 15% more damage.'],
  ['harrier','Harrier','Nock the next arrow faster and recover 12% more stamina.']]},
 {name:'Light',icon:'sun',tone:'#ffd680',nodes:[
  ['first','First Light','Your first strike on an uninjured foe deals 25% more damage.'],
  ['mercy','Mercy','Revive faster. Return from being downed with 20 more health.'],
  ['hearth','Hearthfire','Flasks restore 20 more health and warm nearby allies.'],
  ['reprisal','Reprisal','The next strike after a perfect defense sends a shock through nearby foes.']]}
];
export const talents=Object.fromEntries(disciplines.flatMap(d=>d.nodes.map(a=>[a[0],{id:a[0],name:a[1],help:a[2],school:d.name}])));
export const totalPoints=h=>Math.min(16,1+Math.floor(h.xp/95));
export const freePoints=h=>totalPoints(h)-h.skills.length;
export function replaceSkill(h,from,to){
  const index=h.skills.indexOf(from);
  if(index<0||typeof to!=='string'||!Object.hasOwn(talents,to)||h.skills.includes(to))return false;
  h.skills[index]=to;return true;
}
export function learn(h,key){
  if(typeof key!=='string'||!Object.hasOwn(talents,key))return false;
  if(h.skills.includes(key)){h.skills=h.skills.filter(k=>k!==key);return true;}
  if(freePoints(h)<=0)return false;
  h.skills.push(key);return true;
}
function baseStats(slot,n,rarity,seed){
  const random=rng(seed);
  const choice=(a,b)=>a+Math.floor(random()*(b-a+1));
  const s={};
  if(weapons.includes(slot)){
    s.power=[0,6,13,20][rarity]+(n===0?0:2+choice(0,3));
    s.focus=[0,3,7,12][rarity]+(n===1?3:0);
    if(rarity>0)s.stride=choice(1,3+rarity);
  }else{
    s.armor=(slot==='cuirass'?3:1)+rarity+(n>1?choice(0,2):0);
    if(slot==='cloak'||slot==='helm')s.life=3+4*rarity+(n?choice(1,5):0);
    if(slot==='boots'||slot==='cuirass')s.stride=2+rarity*2+(n?choice(0,3):0);
    if(rarity)s[slot==='boots'||slot==='cloak'?'grace':'focus']=choice(1,2*rarity+2);
  }
  return s;
}
export function forge(key,rarity=0,uid=id(),serial=0){
  const d=blueprint[key];if(!d)throw Error('Unknown design');
  const n=clamp(Math.round(rarity),0,3),options=socketsFor(d.slot);
  const sockets=n===0?[]:[pick(options,rng(uid+'rune'))];
  if(n>=2)sockets.push('');
  const item={id:uid,design:key,tier:n,serial,stats:baseStats(d.slot,d.n,n,uid),sockets};
  return item;
}
export function gearRecord(o){
  if(!o||typeof o.design!=='string'||!Object.hasOwn(blueprint,o.design)||typeof o.id!=='string'||!o.id||o.id.length>150||
    !Number.isInteger(o.tier)||o.tier<0||o.tier>3)return;
  const slot=blueprint[o.design].slot;
  if(o.id.startsWith('plain-')&&(o.id!=='plain-'+slot||o.design!==slot+'-0'||o.tier!==0))return;
  const item=forge(o.design,o.tier,o.id,o.serial??0);
  const sockets=o.sockets??(o.tier===0?[]:null);
  if(!Array.isArray(sockets)||sockets.length!==item.sockets.length)return;
  const allowed=socketsFor(slot);
  for(let i=0;i<sockets.length;i++){
    if(sockets[i]!==''&&!allowed.includes(sockets[i]))return;
    item.sockets[i]=sockets[i];
  }
  return item;
}
export const baseItem=slot=>forge(slot+'-0',0,'plain-'+slot,0);
export function ensureKnight(h){
  h.items??=[];h.equipped??={};h.skills??=[];h.market??=[];h.counter??=0;h.districts??={};h.routes??={};h.opened??=[];
  h.found??=[];h.ledger??={};h.pending??={};h.runes??=[];h.weapon=clamp(Math.trunc(h.weapon||0),0,3);
  h.cityId??=id();h.claims??={};h.contributions??={};h.cityCleared??={};h.personalChests??=[];
  for(const slot of equipment){
    const cur=h.items.find(a=>h.equipped[slot]===a.id);
    if(blueprint[cur?.design]?.slot===slot)continue;
    const start=baseItem(slot);
    if(!h.items.some(a=>a.id===start.id))h.items.push(start);
    h.equipped[slot]=start.id;
  }
  return h;
}
export const wearer=(h,slot)=>h.items.find(a=>a.id===h.equipped[slot])||baseItem(slot);
export const worn=h=>equipment.map(slot=>wearer(h,slot));
export function receiveGear(h,item){
  const copy=gearRecord(item);
  if(!copy||h.items.some(a=>a.id===copy.id))return false;
  copy.serial=++h.counter;h.items.push(copy);return true;
}
export function equip(h,itemId){
  const item=h.items.find(a=>a.id===itemId);if(!item)return false;
  const slot=blueprint[item.design].slot;h.equipped[slot]=itemId;
  if(weapons.includes(slot))h.weapon=weapons.indexOf(slot);return true;
}
export const signature=item=>item?.tier===3?blueprint[item.design].special:null;
export const rating=item=>item.tier*20+Math.round(Object.values(item.stats).reduce((a,b)=>a+b,0)*.75+item.sockets.filter(Boolean).length*5);
export const nameOf=item=>blueprint[item.design].name;
export function exchange(h,fromId,a,toId,b){
  const from=h.items.find(i=>i.id===fromId),to=h.items.find(i=>i.id===toId);
  if(!from||!to||fromId===toId||!from.sockets[a]||typeof to.sockets[b]!=='string')return false;
  if(!socketsFor(blueprint[to.design].slot).includes(from.sockets[a]))return false;
  if(to.sockets[b]&&!socketsFor(blueprint[from.design].slot).includes(to.sockets[b]))return false;
  [from.sockets[a],to.sockets[b]]=[to.sockets[b],from.sockets[a]];return true;
}
export function makeLoadout(h){
  return {items:worn(h).map(a=>[a.design,a.tier,a.id,a.sockets]),skills:h.skills.slice(),xp:h.xp,weapon:h.weapon};
}
// Host reconstructs every roll from the immutable item ID and design. A visitor
// transmits only worn items, chosen skills, weapon index and earned hero XP.
export function readLoadout(o={}){
  const xp=Number.isSafeInteger(o.xp)?clamp(o.xp,0,1e6):0;
  const keys=Array.isArray(o.skills)?[...new Set(o.skills)].filter(k=>typeof k==='string'&&Object.hasOwn(talents,k)):[];
  const skills=keys.slice(0,totalPoints({xp}));
  const slot=clamp(Number.isInteger(o.weapon)?o.weapon:0,0,3);
  const items=equipment.map((key,j)=>{
    const rec=o.items?.[j];
    if(!Array.isArray(rec)||typeof rec[0]!=='string'||blueprint[rec[0]]?.slot!==key)return baseItem(key);
    return gearRecord({design:rec[0],tier:rec[1],id:rec[2],sockets:rec[3]})||baseItem(key);
  });
  return {items,skills,xp,slot};
}
export function battleStats(load,slot=load.slot){
  const skills=load.skills,has=k=>skills.includes(k);
  const z={power:0,armor:0,life:0,stride:0,grace:0,focus:0},sig={},runes={};
  for(const [i,a] of load.items.entries()){
    if(i<4&&i!==slot)continue;
    for(const [k,n] of Object.entries(a.stats))z[k]=(z[k]||0)+n;
    if(signature(a))sig[signature(a)[0]]=true;
    for(const key of a.sockets)if(key)runes[key]=(runes[key]||0)+1;
  }
  const val=1+Math.min(15,Math.floor(load.xp/95));
  return {...z,hp:112+z.life+(has('invictus')?22:0)+(val-1)*2,stamina:96+z.stride,guard:has('invictus')?.115:.264,
    dmg:(1+z.power*.013+(val-1)*.021)*(has('red')?1.12:1),stagger:(1+z.focus*.019)*(sig.giant?1.65:1),
    mitigation:clamp((z.armor+(runes.silt||0)*2)*.013,0,.46),recovery:23*(has('harrier')?1.12:1),
    roll:Math.max(11,23-(runes.silk||0)*2-(has('night')?6:0)),flasks:sig.saint?4:3,flask:58+z.grace+(has('hearth')?20:0),
    panes:2+(has('brine')?1:0)+(sig.storm?1:0),signature:sig,runes,has};
}
export function armorLook(load){
  const gear=load.items.slice(4).map(item=>blueprint[item.design]);
  return {helm:gear[0].color,armor:gear[1].color,cape:gear[2].color,boots:gear[3].color,style:gear.map(a=>a.n),tiers:load.items.slice(4).map(a=>a.tier)};
}
export const findId=(key,seed)=>'drop-'+hash(key+'|'+seed).toString(36)+'-'+hash(key).toString(36);
export function rollFind(key,seed,tier=1,slot=''){
  const random=rng(key+'|'+seed);
  const quality=clamp(tier+(random()<.145?1:0),1,3);
  let list=designs.filter(d=>d.n!==0&&(!slot||d.slot===slot));
  if(quality===3)list=list.filter(d=>d.special);
  return forge(pick(list,random).key,quality,findId(key,seed));
}
export const legendaryChoice=(weapon,side)=>weapon+'-'+(side==='quay'?2:3);
export function choices(h,ownerId,side){
  const marks=h.market.filter(r=>r.owner===ownerId);
  const chests=h.personalChests.filter(r=>r.owner===ownerId&&r.side===side);
  return {keys:Math.max(0,Math.min(2,chests.length)-marks.filter(m=>m.side===side).length),taken:marks.map(m=>m.slot)};
}
export const knightId=k=>typeof k==='string'&&k.length>0&&k.length<=150&&k!=='prototype'&&!Object.hasOwn(Object.prototype,k);
export const marketMark=o=>!!o&&knightId(o.owner)&&['quay','ward'].includes(o.side);
export function awardBell(p,body){
  if(!body||typeof body!=='object'||body.cash||body.parts||body.xp)return false;
  const xp=body.heroXP??0;
  if(!Number.isSafeInteger(xp)||xp<0||xp>3000||body.mark&&!knightId(body.mark))return false;
  if(body.item&&!gearRecord(body.item))return false;
  const {market,chest}=body;
  if(chest&&(!marketMark(chest)||!knightId(chest.id)||market||body.item))return false;
  if(market&&(!marketMark(market)||!weapons.includes(market.slot)||body.item?.tier!==3||
    body.item.design!==legendaryChoice(market.slot,market.side)))return false;
  if(!chest&&!body.item&&!xp)return false;
  const h=ensureKnight(p.bell);
  if(body.item&&h.items.some(i=>i.id===body.item.id)||body.mark&&h.found.includes(body.mark))return false;
  if(chest&&(h.personalChests.some(o=>o.id===chest.id)||
    h.personalChests.filter(o=>o.owner===chest.owner&&o.side===chest.side).length>=2))return false;
  if(body.market){
    const {owner,side,slot}=body.market;
    const c=choices(h,owner,side);
    if(!weapons.includes(slot)||!c.keys||c.taken.includes(slot))return false;
    h.market.push({owner,side,slot});
  }
  if(chest)h.personalChests.push({id:chest.id,owner:chest.owner,side:chest.side});
  if(body.item)receiveGear(h,body.item);
  if(body.mark)h.found.push(body.mark);
  h.xp+=xp;return true;
}
