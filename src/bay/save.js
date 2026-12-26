import {hash,id,clone,clamp} from './math.js';

export const SCHEMA=3, NS='briar-bay.mobile';
export const DEFAULTS={
  sense:1,invert:false,southpaw:false,shake:.35,haptics:true,sprint:true,autoFire:false,assist:true,
  render:'adaptive',fps:60,power:false,scale:1,offsets:{},effects:.7,ambience:.45,music:.2,
  audio:{},intro:true,guide:true,calibration:0,chase:1.3,ghost:true
};
export const startClothes={top:'salt',outer:'',bottom:'jeans',shoes:'deck',face:'',wrist:''};
export const startBody={preset:0,build:0,skin:2,eyes:1,jaw:1,nose:1,freckles:true,hair:0,dye:1,brow:1,beard:0};
export function blank(legacy=null){
  const p={
    schema:SCHEMA,id:id(),name:'Rowan',time:720,cash:95,xp:0,tickets:0,created:Date.now(),
    body:{...startBody},clothes:{...startClothes},closet:['salt','coral','polo','jeans','shorts','deck','jacket'],outfits:[],
    home:{paint:'linen',floor:'honey',outside:'spruce',lamps:{},additions:[],walls:[],zones:[],styles:[],finishes:[],items:[],
      storage:['chair','table','fern'].map((kind,i)=>({kind,id:'gift'+i})),tank:{size:1,theme:0,fish:[]}},
    parts:{copper:0,quartz:0,bars:0,tissue:0,core:0,steel:0,cloth:0,glass:0},plans:[],parcels:[],finds:{},
    garage:{keys:{},active:'',bests:{},ghosts:{}},fish:{book:{},kept:[],gear:['cane'],rod:'cane',landing:null},
    guns:['Pistol'],loadout:['Pistol'],sights:{},lenses:['Iron'],tuning:{},presets:[],power:'Overdrive',
    supply:{aid:0,grenade:0,vest:0,Overdrive:0,'Cold front':0,'Live wire':0,ammo:{}},mastery:{},
    lv:{best:{},chaos:{},seeds:[],kills:0,trophies:[],contracts:[],salvage:[],pending:null,pace:1.3},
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
  const sorted=banks.filter(Boolean).sort((a,b)=>b.rev-a.rev);
  for(const [i,bank] of sorted.entries()){
    try{
      if(bank.check===hash(String(bank.rev)+'|'+bank.body)&&JSON.parse(bank.body).schema>SCHEMA)
        return {data:null,rev:bank.rev,reason:'A newer version saved this household. Open it with that version to keep your progress.',blocked:true};
      return {data:unpack(bank),rev:bank.rev,recovered:i>0};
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
function bankWrite(db,packet){
  return new Promise((ok,no)=>{
    const t=db.transaction('banks','readwrite'),store=t.objectStore('banks');
    const cur=store.get(packet.rev%2);
    cur.onsuccess=()=>{
      if(cur.result&&cur.result.rev>=packet.rev&&cur.result.check!==packet.check){
        try{unpack(cur.result);t.abort();return;}catch{}
      }
      store.put(packet,packet.rev%2);
    };
    t.oncomplete=()=>ok(true);
    t.onabort=()=>no(Error('Storage changed in another tab or is full'));
    t.onerror=()=>no(t.error||Error('Storage unavailable'));
  });
}
function read(key){try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
export class Household{
  constructor(slot=''){
    this.key=NS+slot;this.rev=0;this.db=null;this.tail=Promise.resolve();this.durable=0;
    this.settings=defaults(read(this.key+'.options')||{},clone(DEFAULTS));
  }
  async open(){
    let banks=[];
    try{this.db=await dbOpen(this.key);banks=await bankRead(this.db);}catch{this.db=null;}
    for(const i of [0,1])banks.push(read(this.key+'.'+i));
    const state=recover(banks,this.key===NS?read('last-vacancy-web-profile-1'):null);
    Object.assign(this,state);
    this.durable=this.rev;
    if(this.fresh)await this.save();
    return this;
  }
  options(){return write(this.key+'.options',this.settings);}
  save(){
    if(!this.data||this.blocked)return Promise.resolve(false);
    let packet;
    try{packet=pack(this.data,++this.rev);}catch{this.issue='Could not serialize this save';return Promise.resolve(false);}
    // Synchronous fallback covers a page being killed before an IndexedDB commit.
    const slot=this.key+'.'+(this.rev%2);
    const last=read(slot);
    if(last&&last.rev>=packet.rev&&last.check!==packet.check){
      let valid=false;
      try{unpack(last);valid=true;}catch{}
      if(valid){this.issue='Another tab has newer progress. Close this tab to avoid overwriting it.';return Promise.resolve(false);}
    }
    const mirrored=write(slot,packet);
    this.tail=this.tail.then(async()=>{
      let main=false;
      if(this.db)try{main=await bankWrite(this.db,packet);}catch{}
      if(main||mirrored){this.durable=packet.rev;this.issue='';return true;}
      this.issue='Storage is full or blocked. Keep this tab open and export your save.';
      return false;
    });
    return this.tail;
  }
  async restore(source){
    const data=unpack(JSON.parse(source));
    this.blocked=false;
    this.data=data;
    return this.save();
  }
  export(){return JSON.stringify(pack(this.data,Math.max(this.rev,1)));}
  // Apply each host or solo reward exactly once, including when a reply was lost.
  async reward(receipt,apply){
    if(typeof receipt!=='string'||!receipt||receipt.length>250)return false;
    if(Object.hasOwn(this.data.receipts,receipt)){
      await this.tail;
      return this.durable>=this.data.receipts[receipt]||this.save();
    }
    const before=clone(this.data);
    try{
      if(apply(this.data)===false){Object.assign(this.data,before);return false;}
      this.data.receipts[receipt]=this.rev+1;
    }catch(error){Object.assign(this.data,before);throw error;}
    return this.save();
  }
}
export function recordCash(p,value,why){
  if(!Number.isSafeInteger(value)||p.cash+value<0)return false;
  p.cash+=value;
  if(value>0)p.earned+=value;
  p.ledger.unshift({value,why,time:p.time});p.ledger.length=Math.min(p.ledger.length,36);
  return true;
}
export function addParts(p,parts){
  for(const [k,v] of Object.entries(parts)){
    if(!(k in p.parts)||!Number.isSafeInteger(v)||v<0)continue;
    const extra=Math.max(0,p.parts[k]+v-99);
    p.parts[k]=clamp(p.parts[k]+v,0,99);
    if(extra)p.lv.salvage.push({kind:k,amount:extra});
  }
}
