import { savedLayout } from './layout-book.js';
import { galleryState, canExhibit } from './gallery-state.js';
import { WEAPONS, CASES, RARITIES } from './data.js';

// Cosmetic RNG deliberately never consumes the seeded match generator.
export function cosmeticRandom() { const b=new Uint32Array(1); globalThis.crypto.getRandomValues(b); return b[0]/4294967296; }
export function uid() { return globalThis.crypto.randomUUID?.() || `${Date.now()}-${cosmeticRandom().toString(36).slice(2)}`; }
export const threshold = l => 400*(l-1)**2+800*(l-1);
export function level(xp) { let l=1; while(l<100&&xp>=threshold(l+1))l++; return l; }
export const wearName = n => n<.07?'Pristine':n<.23?'Lightly worn':n<.55?'Field worn':n<.8?'Heavily worn':'Battle scarred';
export function rollItem(caseIndex,rng=cosmeticRandom) {
  const v=rng(); let rarity=v<.55?0:v<.8?1:v<.92?2:v<.975?3:v<.995?4:5;
  let weaponId=caseIndex===5?'Knife':WEAPONS[(caseIndex+Math.floor(rng()*6)*5)%WEAPONS.length].id;
  if(caseIndex>=6&&Math.floor(rng()*6)===0)weaponId='Knife';
  return {id:uid(),caseIndex,rarity,weaponId,shape:weaponId==='Knife'?Math.floor(rng()*6):0,pattern:1+Math.floor(rng()*999999),wear:rng(),acquired:Date.now(),favorite:false};
}
export const itemName = item => item.award || CASES[item.caseIndex]?.finishes?.[item.rarity] || 'Field finish';
const KEY='last-vacancy-web-profile-1';
const fresh=()=>({version:1,xp:0,prestige:0,kills:0,heads:0,bestWave:0,runs:0,cases:Array(9).fill(0),items:[],equipped:{},mastery:{},history:[],savedLayouts:[],venueBests:{},finalized:[],achievements:[],pendingReveal:null,dust:0,checkpoint:null,settings:{venue:'TerminalZero',size:1,autoFire:true,waveDrafts:false,chaseSpeed:1.3,sights:{},sensitivity:1,sound:.65,music:.2,quality:'auto',fov:86,hq:'amber'}});
function normalize(raw) {
 if(!raw||raw.version!==1||!Array.isArray(raw.items)||!Array.isArray(raw.cases)) throw Error('This is not a Last Vacancy browser save.');
 const p={...fresh(),...raw,settings:{...fresh().settings,...raw.settings}};
 p.settings.autoFire=p.settings.autoFire!==false;
 p.settings.waveDrafts=p.settings.waveDrafts===true;
 p.settings.chaseSpeed=Math.min(2,Math.max(.5,Number(p.settings.chaseSpeed)||1.3));
 p.settings.sights=Object.fromEntries(Object.entries(p.settings.sights||{}).filter(([id,opt])=>WEAPONS.some(w=>w.id===id)&&['Iron','Reflex','Holographic','Magnified'].includes(opt)));
 p.savedLayouts=(Array.isArray(p.savedLayouts)?p.savedLayouts:[]).flatMap(item=>{
  try{return [savedLayout(item,item.name)];}catch{return [];}
 });
 for(const k of ['xp','kills','heads','bestWave','runs','dust'])p[k]=Math.max(0,Math.min(1e12,Number(p[k])||0));
 const prestige=Number(p.prestige);p.prestige=Number.isFinite(prestige)?Math.max(0,Math.min(2147483647,Math.floor(prestige))):0;
 p.items=p.items.filter(i=>i&&typeof i.id==='string'&&Number.isInteger(i.rarity)&&i.rarity>=0&&i.rarity<6&&Number.isInteger(i.caseIndex)&&i.caseIndex>=0&&i.caseIndex<9&&(i.weaponId==='Knife'||WEAPONS.some(w=>w.id===i.weaponId))).slice(0,20000).map(i=>({...i,wear:Math.min(1,Math.max(0,Number(i.wear)||0)),shape:Math.min(5,Math.max(0,Math.floor(Number(i.shape)||0))),pattern:Math.min(999999,Math.max(1,Math.floor(Number(i.pattern)||1))),favorite:!!i.favorite}));
 p.cases=Array.from({length:9},(_,i)=>Math.min(1000000,Math.max(0,Math.floor(Number(p.cases[i])||0))));
 p.history=Array.isArray(p.history)?p.history.slice(0,200):[];p.finalized=Array.isArray(p.finalized)?p.finalized.slice(-500):[];
 const bests={};
 for(const [venue,records] of Object.entries(p.venueBests||{})){
  if(!['Motel','Ferry','Mall','Nature','Inbetween','Vertigo','TerminalZero'].includes(venue))continue;
  bests[venue]=Object.fromEntries(['standard','procedural','draft'].map(mode=>[mode,Math.max(0,Number(records?.[mode])||0)]));
 }
 for(const record of p.history){if(!record||!['Motel','Ferry','Mall','Nature','Inbetween','Vertigo','TerminalZero'].includes(record.venue))continue;
  const mode=['standard','draft'].includes(record.runMode)?record.runMode:'procedural';
  const best=bests[record.venue]??={};best[mode]=Math.max(best[mode]||0,record.wave||1);
 }
 p.venueBests=bests;
 p.achievements=Array.isArray(p.achievements)?p.achievements:[];p.mastery=p.mastery&&typeof p.mastery==='object'?p.mastery:{};
 p.equipped=Object.fromEntries(Object.entries(p.equipped||{}).filter(([w,id])=>p.items.some(i=>i.id===id&&i.weaponId===w)));
 p.gallery=galleryState(p.gallery,p.items);
 if(!p.items.some(i=>i.id===p.pendingReveal))p.pendingReveal=null;
 return p;
}
export class ProfileStore {
 constructor(storage=globalThis.localStorage){this.storage=storage;this.error=null;this.rawSave=null;this.data=fresh();this.data.gallery=galleryState();try{this.rawSave=storage?.getItem(KEY);if(this.rawSave)this.data=normalize(JSON.parse(this.rawSave));this.rawSave=null;}catch(e){this.error=e.message;}}
 commit(fn){
  if(this.error)throw Error(this.rawSave?'The existing save is unreadable. Export a backup from Settings, then import a valid browser save.':'The existing save could not be read. Reload to retry storage access before saving, or import a valid browser save.');
  // Profiles are JSON on disk. Older headset browsers can use that same
  // format to isolate changes until the storage write succeeds.
  const copy=typeof structuredClone==='function'?structuredClone(this.data):JSON.parse(JSON.stringify(this.data));
  const result=fn(copy);
  try{this.storage.setItem(KEY,JSON.stringify(copy));}
  catch(e){throw Error('Your browser could not save. Free storage or export a backup before continuing.');}
  this.data=copy;
  return result;
 }
 saveLayout(record,name){return this.commit(p=>{
  const layout=savedLayout(record,name);
  p.savedLayouts=[layout,...p.savedLayouts.filter(item=>item.name!==layout.name || item.venue!==layout.venue || item.seed!==layout.seed || item.size!==layout.size || item.facilitySeed!==layout.facilitySeed || item.worldVersion!==layout.worldVersion)];
  return layout;
 });}
 settings(patch){this.commit(p=>Object.assign(p.settings,patch));}
 prestige(){return this.commit(p=>{
  if(level(p.xp)<100)throw Error('Reach level 100 before earning a prestige.');
  // MotelCareer.cpp's explicit Locker action keeps XP overflow and grants
  // no case, item or achievement. All other career progress stays intact.
  p.prestige++;p.xp-=threshold(100);
  return {prestige:p.prestige,level:level(p.xp),xp:p.xp};
 });}
 display(slot,patch){
  if(!Number.isInteger(slot)||slot<0||slot>2)throw Error('Choose one of the three gallery stands.');
  this.commit(p=>{
   p.gallery=galleryState(p.gallery,p.items);
   if(patch.style!==undefined){
    if(!canExhibit(p,patch.style))throw Error('This display award has not been earned yet.');
    p.gallery.stands[slot]=patch.style;
   }
   if(patch.itemId!==undefined){
    if(patch.itemId&&!p.items.some(item=>item.id===patch.itemId))throw Error('That finish is not in your collection.');
    p.gallery.items[slot]=patch.itemId;
   }
  });
 }
 equipped(weaponId){return this.data.items.find(i=>i.id===this.data.equipped[weaponId])||null;}
 equip(id){this.commit(p=>{const item=p.items.find(i=>i.id===id);if(item)p.equipped[item.weaponId]=id;});}
 favorite(id){this.commit(p=>{const i=p.items.find(i=>i.id===id);if(i)i.favorite=!i.favorite;});}
 clearFinish(weaponId){this.commit(p=>delete p.equipped[weaponId]);}
 checkpoint(record){this.commit(p=>{if(!p.finalized.includes(record.id))p.checkpoint=record;});}
 finish(record){if(this.data.finalized.includes(record.id))return null;return this.commit(p=>{
  const previousLevel=level(p.xp),previousBest=p.bestWave;const r={...record};
  r.xp=(r.kills||0)*18+(r.heads||0)*9+(r.specials||0)*32+(r.mutants||0)*20+Math.max(0,r.completedWaves??((r.wave||1)-1))*65;
  p.xp+=r.xp;p.kills+=r.kills||0;p.heads+=r.heads||0;p.runs++;p.bestWave=Math.max(p.bestWave,r.wave||1);r.newRecord=(r.wave||1)>previousBest;r.newItems=[];r.caseRewards=[];
  const award=(weaponId,title,rarity,caseIndex=2)=>{const key=`${weaponId}.${title}`;if(p.achievements.includes(key))return;const item={...rollItem(caseIndex),weaponId,rarity,award:title,wear:.035};p.achievements.push(key);p.items.push(item);r.newItems.push(item.id);};
  for(const [weaponId,d] of Object.entries(r.weapons||{})){const m=p.mastery[weaponId] ||= {kills:0,heads:0,specials:0,mutants:0,bestWave:0};for(const k of ['kills','heads','specials','mutants'])m[k]+=(d[k]||0);m.bestWave=Math.max(m.bestWave,r.wave||1);[100,500,1000,5000,10000].forEach((v,i)=>{if(m.kills>=v)award(weaponId,['Service ribbon','Veteran','Gold','Obsidian','Black star'][i],Math.min(5,i+1));});if(m.heads>=250)award(weaponId,'Deadeye',3);if(m.specials>=75)award(weaponId,'Hunter',3);if(m.mutants>=250)award(weaponId,'Strain hunter',4);if(m.bestWave>=50)award(weaponId,'Night watch',4);}
  if(level(p.xp)>previousLevel||p.runs===1||r.wave>=5){const n=1+Math.min(2,Math.floor(r.wave/20));for(let i=0;i<n;i++){const mapCase={Inbetween:6,Vertigo:7,TerminalZero:8}[r.venue];const ci=i===0&&mapCase!==undefined?mapCase:Math.floor(cosmeticRandom()*6);p.cases[ci]++;r.caseRewards.push(ci);}}
  if(level(p.xp)>=5)award('Knife','First watch',2);if(p.bestWave>=20)award('Pistol','Night porter',3);
  if(r.bosses)award('Knife','Breaker of crowns',3,5);if(r.questComplete)award({Inbetween:'RealityFracture',Vertigo:'GravityBreaker',TerminalZero:'Railstorm'}[r.venue]||'Pistol','Signal keeper',5,{Inbetween:6,Vertigo:7,TerminalZero:8}[r.venue]||2);
  const mode=['standard','draft'].includes(r.runMode)?r.runMode:'procedural';
  if(['Motel','Ferry','Mall','Nature','Inbetween','Vertigo','TerminalZero'].includes(r.venue)){
   const best=p.venueBests[r.venue]??={};best[mode]=Math.max(best[mode]||0,r.wave||1);
  }
  r.finishedAt=Date.now();p.history.unshift(r);p.history=p.history.slice(0,200);p.finalized.push(r.id);p.finalized=p.finalized.slice(-500);p.checkpoint=null;return r;
 });}
 openCase(caseIndex){if(!Number.isInteger(caseIndex)||!CASES[caseIndex])throw Error('Unknown cosmetic case.');return this.commit(p=>{if(p.pendingReveal){const pending=p.items.find(i=>i.id===p.pendingReveal);if(pending)return pending;p.pendingReveal=null;}if(!p.cases[caseIndex])throw Error('Earn this case by finishing a survival run.');const item=rollItem(caseIndex);p.cases[caseIndex]--;p.items.push(item);p.pendingReveal=item.id;return item;});}
 revealDone(){this.commit(p=>p.pendingReveal=null);}
 salvage(id){this.commit(p=>{const item=p.items.find(i=>i.id===id);if(!item)return;if(p.equipped[item.weaponId]===id)delete p.equipped[item.weaponId];if(p.pendingReveal===id)p.pendingReveal=null;p.items=p.items.filter(i=>i.id!==id);p.gallery=galleryState(p.gallery,p.items);p.dust+=5*(item.rarity+1);});}
 craftCase(ci){if(!Number.isInteger(ci)||!CASES[ci])throw Error('Unknown cosmetic case.');this.commit(p=>{if(p.dust<100)throw Error('100 cosmetic scraps required.');p.dust-=100;p.cases[ci]++;});}
 import(text){const p=normalize(JSON.parse(text));this.storage.setItem(KEY,JSON.stringify(p));this.data=p;this.error=null;this.rawSave=null;}
 export(){if(this.error&&!this.rawSave)throw Error('The browser did not allow the existing save to be read. Reload to retry storage access before exporting a backup.');return this.rawSave||JSON.stringify(this.data,null,2);}
}
