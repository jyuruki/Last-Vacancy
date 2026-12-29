import {hash,id,clone} from './math.js';
export {addParts} from './salvage.js';
import {startClothes,startBody,starterCloset,restoreIdentity} from './wardrobe.js';
export {startClothes,startBody} from './wardrobe.js';
import {restoreFish} from './fish-collection.js';
import {restoreKnight} from './bell-save.js';
import {restoreInventory} from './inventory.js';
import {checkKitchen} from './pizza-save.js';
import {restoreGarage} from './garage-save.js';
import {checkWallet,paymentKey} from './wallet-save.js';
import {restoreOptions} from './options.js';
import {restoreField} from './field-save.js';

export const SCHEMA=3, NS='briar-bay.mobile';
export {DEFAULTS} from './options.js';
export function blank(legacy=null){
  const p={
    schema:SCHEMA,id:id(),name:'Rowan',time:720,cash:95,xp:0,tickets:0,created:Date.now(),
    body:{...startBody},clothes:{...startClothes},closet:[...starterCloset],outfits:[],
    home:{paint:'linen',floor:'honey',outside:'spruce',lamps:{},additions:[],walls:[],zones:[],styles:[],finishes:[],items:[],
      storage:['chair','table','fern'].map((kind,i)=>({kind,id:'gift'+i})),tank:{size:1,theme:0,fish:[]}},
    parts:{copper:0,quartz:0,bars:0,tissue:0,core:0,steel:0,cloth:0,glass:0},plans:[],parcels:[],finds:{},
    garage:{keys:{},active:'',bests:{},ghosts:{}},fish:{book:{},kept:[],gear:['cane'],rod:'cane',landing:null},
    guns:['Pistol'],loadout:['Pistol'],sights:{},lenses:['Iron'],tuning:{},presets:[],power:'Overdrive',
    supply:{aid:0,grenade:0,vest:0,Overdrive:0,'Cold front':0,'Live wire':0,ammo:{}},mastery:{},
    lv:{best:{},chaos:{},seeds:[],kills:0,trophies:[],contracts:[],salvage:[],pending:null,pace:1.3,
      achievements:{},finishes:{},records:{},discoveries:{relics:[],prototypes:[]}},
    bell:{xp:0,skills:[],items:[],equipped:{},sockets:[],watch:false,opened:[],market:[],districts:{},routes:{},counter:0,weapon:0,location:null},
    arcade:{bests:{},redeemed:[],plays:0},stats:{pies:0,recipes:[],distance:0,shots:0,longest:0,deliveries:0,visits:[]},
    reports:[],receipts:{},outbox:{},jobs:null,ledger:[],earned:0
  };
  // The browser edition stays installed under its own key. Read historic achievements
  // once, without converting its cosmetic collection, saved layouts or checkpoint.
  if(legacy?.version===1&&Array.isArray(legacy.items)){
    p.legacy={xp:Math.max(0,Number(legacy.xp)||0),kills:Math.max(0,Number(legacy.kills)||0),best:clone(legacy.venueBests||{})};
    for(const [venue,value] of Object.entries(p.legacy.best)){
      const reached=Number(value?.wave??value?.bestWave??value);
      if(Number.isFinite(reached)&&reached>1)p.lv.best[venue]=Math.floor(reached-1);
    }
  }
  return p;
}
const record=o=>o!=null&&typeof o==='object'&&!Array.isArray(o);
function defaults(value,template){
  if(!record(value))return value??template;
  for(const [key,v] of Object.entries(template)){
    if(value[key]===undefined)value[key]=v;
    else if(record(v)&&record(value[key]))defaults(value[key],v);
  }
  return value;
}
export function migrate(raw){
  if(!record(raw)||!Number.isSafeInteger(raw.schema)||raw.schema<1||raw.schema>SCHEMA)throw Error('This save needs a different version of Briar Bay.');
  const p=clone(raw);
  if(p.schema===1&&p.cash==null)p.cash=p.wallet;
  if(p.schema<3&&Array.isArray(p.receipts))p.receipts=Object.fromEntries(p.receipts.map(k=>[k,1]));
  if(typeof p.id!=='string'||!p.id||!Number.isFinite(p.cash)||p.cash<0||!record(p.home))throw Error('Invalid household');
  defaults(p,blank());
  if(!Array.isArray(p.home.items)||!Array.isArray(p.home.storage)||!record(p.receipts)||!record(p.bell)||!Array.isArray(p.guns)||!Number.isFinite(p.time)||!Number.isFinite(p.tickets)||p.tickets<0)throw Error('Incomplete household');
  const h=p.home;
  if(!['walls','zones','styles','additions','finishes'].every(k=>Array.isArray(h[k]))||h.setAside!=null&&!Array.isArray(h.setAside)||
     ![...h.items,...h.storage,...(h.setAside||[])].every(o=>record(o)&&typeof o.id==='string'&&typeof o.kind==='string')||
     ![...h.walls,...h.zones,...h.styles].every(record)||h.zones.length>3||h.walls.length>48||
     !h.additions.every(k=>typeof k==='string'))throw Error('Incomplete house plan');
  const hall=p.arcade,natural=n=>Number.isSafeInteger(n)&&n>=0;
  if(!record(hall)||!natural(p.tickets)||!natural(hall.plays)||hall.total!=null&&!natural(hall.total)||
    !record(hall.bests)||!Object.values(hall.bests).every(natural)||!Array.isArray(hall.redeemed)||
    hall.cleared!=null&&!record(hall.cleared)||hall.choice!=null&&!record(hall.choice))throw Error('Incomplete arcade record');
  checkWallet(p);restoreInventory(p);restoreGarage(p);checkKitchen(p.jobs);
  restoreIdentity(p);restoreFish(p);restoreField(p);restoreKnight(p);
  p.schema=SCHEMA;
  return p;
}
export const level=p=>1+Math.floor(Math.sqrt(Math.max(0,p.xp)/80));
export const day=p=>1+Math.floor(p.time/2160);
export function pack(payload,rev){
  const body=JSON.stringify(payload);
  return {body,rev,check:hash(String(rev)+'|'+body)};
}
export function unpack(packet){
  if(!Number.isSafeInteger(packet?.rev)||packet.rev<1||hash(String(packet.rev)+'|'+packet.body)!==packet.check)throw Error('Damaged bank');
  return migrate(JSON.parse(packet.body));
}
export function recover(banks,legacy=null){
  const sorted=banks.filter(Boolean).sort((a,b)=>(b.rev||0)-(a.rev||0));
  for(const [i,bank] of sorted.entries()){
    try{
      if(bank.check===hash(String(bank.rev)+'|'+bank.body)&&JSON.parse(bank.body).schema>SCHEMA)
        return {data:null,rev:bank.rev,reason:'A newer version saved this household. Open it with that version to keep your progress.',blocked:true};
      return {data:unpack(bank),rev:bank.rev,recovered:i>0||sorted.some(p=>p.damaged)};
    }catch{}
  }
  if(sorted.length)return {data:null,rev:0,reason:'Both copies failed validation. Your files are preserved. Import a backup to continue.',blocked:true};
  return {data:blank(legacy),rev:0,fresh:true};
}
function dbOpen(name){
  return new Promise((ok,no)=>{
    let req=indexedDB.open(name,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('banks');
    req.onerror=()=>no(req.error);req.onblocked=()=>no(Error('Database busy'));req.onsuccess=()=>ok(req.result);
  });
}
function bankRead(db){
  return new Promise((ok,no)=>{
    const t=db.transaction('banks','readonly'),q=t.objectStore('banks').getAll();
    q.onerror=()=>no(q.error);q.onsuccess=()=>ok(q.result);
  });
}
// Track the last generation seen on each medium. A delayed IndexedDB
// write cannot authorize a stale tab to rotate into an apparently free
// slot. Old clients and backups use the same revision and check fields.
function head(rev=0,packets=[]){
  return {rev,checks:packets.filter(p=>p?.rev===rev).map(p=>p.check)};
}
function changed(banks,known){
  return banks.some(p=>{
    if(!p||!Number.isSafeInteger(p.rev)||p.rev<known.rev||p.rev===known.rev&&known.checks.includes(p.check))return false;
    const state=recover([p]);
    // A readable newer schema belongs to a later game version.
    return state.rev>0;
  });
}
function bankWrite(db,packets,known){
  return new Promise((ok,no)=>{
    const t=db.transaction('banks','readwrite'),store=t.objectStore('banks');
    let conflict=false;
    const cur=store.getAll();
    cur.onsuccess=()=>{
      conflict=changed(cur.result,known);
      if(conflict)return;
      try{for(const packet of packets)store.put(packet,packet.rev%2);}catch{t.abort();}
    };
    t.oncomplete=()=>ok(conflict?'conflict':'saved');
    t.onabort=()=>no(Error('Storage transaction was interrupted'));
    t.onerror=()=>no(t.error||Error('Storage unavailable'));
  });
}
function readBank(key){
  let raw;
  try{raw=localStorage.getItem(key);}catch{return null;}
  if(raw==null)return null;
  try{const p=JSON.parse(raw);if(record(p))return p;}catch{}
  return {damaged:true};
}
function same(a,b){return !!a&&a.rev===b.rev&&a.check===b.check;}
function read(key){try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
// Live systems keep references into the household, from the order board to
// the active fish and garage keys. Replacing an entire nested object after
// a rejected award would leave those systems editing an abandoned copy.
function rollbackPoint(root){
  const rows=new Map();
  const remember=value=>{
    if(value!==null&&typeof value==='object'&&!rows.has(value))
      rows.set(value,Array.isArray(value)?value.slice():{...value});
  };
  remember(root);
  for(const before of rows.values())for(const child of Object.values(before))remember(child);
  return ()=>{
    for(const [value,before] of rows){
      for(const key of Object.keys(value))if(!Object.hasOwn(before,key))delete value[key];
      if(Array.isArray(before)&&value.length!==before.length)value.length=before.length;
      for(const key of Object.keys(before)){
        if(!Object.hasOwn(value,key)||!Object.is(value[key],before[key]))value[key]=before[key];
      }
    }
  };
}

export class Household{
  constructor(slot=''){
    this.key=NS+slot;this.rev=0;this.db=null;this.tail=Promise.resolve();this.durable=0;
    this.localHead=head();this.dbHead=head();this.staged=[];
    this.settings=restoreOptions(read(this.key+'.options'));
  }
  async open(){
    let banks=[];
    try{this.db=await dbOpen(this.key);banks=await bankRead(this.db);}catch{this.db=null;}
    banks.push(...this.mirrors());
    const state=recover(banks,this.key===NS?read('last-vacancy-web-profile-1'):null);
    Object.assign(this,state);
    this.durable=this.rev;
    this.dbHead=this.localHead=head(this.rev,banks);
    if(this.fresh)await this.save();
    return this;
  }
  options(){return write(this.key+'.options',this.settings);}
  mirrors(){return [readBank(this.key+'.0'),readBank(this.key+'.1')];}
  conflict(){
    this.stale=true;
    this.issue='Another tab saved progress · Menu → Backup';
    return false;
  }
  checkCurrent(){
    if(this.stale)return false;
    return !changed(this.mirrors(),this.localHead)||this.conflict();
  }
  rollbackMirrors(){
    // Only unwind our own unconfirmed copies. A newer value in another
    // tab must survive, even during a burst of queued transactions.
    for(let i=this.staged.length-1;i>=0;i--){
      const {slot,packet,previous}=this.staged[i];
      if(!same(readBank(slot),packet))continue;
      if(previous)write(slot,previous);
      else try{localStorage.removeItem(slot);}catch{}
    }
    this.staged.length=0;
  }
  save(){
    if(!this.data||this.blocked||this.stale||this.replacing)return Promise.resolve(false);
    const banks=this.mirrors();
    if(changed(banks,this.localHead))return Promise.resolve(this.conflict());
    let packet;
    try{packet=pack(this.data,this.rev+1);}catch{this.issue='Could not serialize this save';return Promise.resolve(false);}
    this.rev=packet.rev;
    // Synchronous fallback covers a page being killed before an IndexedDB commit.
    const index=packet.rev%2,slot=this.key+'.'+index;
    const mirrored=write(slot,packet);
    if(mirrored){
      this.localHead=head(packet.rev,[packet]);
      if(this.db)this.staged.push({slot,packet,previous:banks[index]});
    }
    this.tail=this.tail.then(async()=>{
      if(this.stale)return false;
      let result;
      if(this.db)try{result=await bankWrite(this.db,[packet],this.dbHead);}catch{}
      if(result==='conflict'){
        this.rollbackMirrors();
        return this.conflict();
      }
      if(result==='saved')this.dbHead=head(packet.rev,[packet]);
      if(this.staged[0]?.packet===packet)this.staged.shift();
      if(this.stale)return false;
      if(result==='saved'||mirrored){this.durable=packet.rev;this.issue='';return true;}
      this.issue='Storage is full or blocked. Keep this tab open and export your save.';
      return false;
    });
    return this.tail;
  }
  async restore(source){return this.replace(unpack(JSON.parse(source)));}
  async reset(){
    if(!this.data||this.blocked)return false;
    const fresh=blank();fresh.id=this.data.id;
    return this.replace(fresh);
  }
  // Import and confirmed reset replace both rolling banks in one database
  // transaction. Until a medium accepts the new household the active
  // reference, including any unsaved session changes, stays untouched.
  async replace(next){
    if(this.replacing||this.stale)return false;
    this.replacing=true;
    try{
      await this.tail;
      if(!this.checkCurrent())return false;
      const first=this.rev+1+(this.rev-this.durable)%2;
      if(!Number.isSafeInteger(first+1))throw Error('Save revision is out of range');
      // Receipt values record the revision of this device's write. A
      // backup can come from a much older installation with higher numbers.
      for(const k of Object.keys(next.receipts))next.receipts[k]=first;
      const batch=[pack(next,first),pack(next,first+1)];
      let result;
      if(this.db)try{result=await bankWrite(this.db,batch,this.dbHead);}catch{}
      if(result==='conflict'||!this.checkCurrent())return this.conflict();
      let last;
      for(const packet of batch){
        if(write(this.key+'.'+(packet.rev%2),packet))last=packet;
      }
      if(last)this.localHead=head(last.rev,[last]);
      if(result==='saved'){
        last=batch[1];this.dbHead=head(last.rev,[last]);
      }
      if(!last){
        this.issue='Could not write the replacement. Check available storage.';
        return false;
      }
      this.data=next;this.rev=this.durable=last.rev;
      this.blocked=this.recovered=this.fresh=false;this.issue=this.reason='';
      return true;
    }finally{this.replacing=false;}
  }
  export(){return JSON.stringify(pack(this.data,Math.max(this.rev,1)));}
  // Apply each host or solo reward exactly once, including when a reply was lost.
  async reward(receipt,apply){
    if(this.replacing||this.blocked||!this.data||!paymentKey(receipt))return false;
    if(Object.hasOwn(this.data.receipts,receipt)){
      await this.tail;
      return this.durable>=this.data.receipts[receipt]||this.save();
    }
    if(this.stale)return false;
    const undo=rollbackPoint(this.data);
    try{
      if(apply(this.data)===false){undo();return false;}
      this.data.receipts[receipt]=this.rev+1;
    }catch(error){undo();throw error;}
    return this.save();
  }
}
export function recordCash(p,value,why){
  if(!Number.isSafeInteger(value)||!Number.isSafeInteger(p.cash+value)||p.cash+value<0||
    value>0&&!Number.isSafeInteger(p.earned+value))return false;
  p.cash+=value;
  if(value>0)p.earned+=value;
  p.ledger.unshift({value,why,time:p.time});p.ledger.length=Math.min(p.ledger.length,36);
  return true;
}
