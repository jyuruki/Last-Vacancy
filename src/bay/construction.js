import {dist,clone,within,hash} from './math.js';
import {additions,finishes,product,reservedShelves,garageRecord} from './catalogue.js';
import {extensionBays,extension,validateLayout,shellPlan} from './plan.js';
import {lampStyles,survey} from './survey.js';
import {recordCash} from './save.js';

const upgrades=Object.fromEntries(additions.map(r=>[r[0],r]));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const wallPrice=o=>8+Math.ceil(o.len*9)+({door:35,window:22}[o.kind]||0);
export const wingPrice=o=>125+Math.ceil(o.w*o.d*22);
export const wallKinds={wall:'Wall',door:'Door',window:'Window'};
export const roomCost=(h,slot,key)=>key===h[slot]||h.finishes?.includes(slot+':'+key)?0:finishes[slot]?.[key]?.[2]||0;
export function design(h){
  return clone({additions:h.additions,walls:h.walls,zones:h.zones,styles:h.styles||[]});
}
export function revision(h){
  // Exclude personal inventory and guests' unavailable catalogue history.
  return hash(JSON.stringify([h.paint,h.floor,h.outside,h.additions,h.zones,h.walls,h.styles||[],h.items])).toString(36);
}
function doorRect(o){
  return {x:o.x,y:o.y,z:o.z,w:Math.abs(Math.cos(o.dir))>.5?o.w:.11,d:Math.abs(Math.sin(o.dir))>.5?o.w:.11,h:o.h};
}
function hasBody(p,r){
  return p.y+1.71>r.y-r.h/2+.017&&p.y+.185<r.y+r.h/2&&within(p,r,.314);
}
function added(a,old){
  return !old.some(b=>Math.abs(a.x-b.x)<.001&&Math.abs(a.y-b.y)<.001&&Math.abs(a.z-b.z)<.001&&Math.abs(a.w-b.w)<.001&&Math.abs(a.h-b.h)<.001&&Math.abs(a.d-b.d)<.001);
}
export function transition(base,h,people=[]){
  const was=shellPlan(base),plan=shellPlan(h);
  const occupied=people.filter(p=>p&&p.x>-16&&p.x<15.5&&p.z>-19&&p.z<7.251&&p.y<6.4);
  if(!occupied.length)return '';
  const solids=p=>[...p.walls,...p.windows.map(doorRect),...p.fixtures];
  const old=solids(was);
  for(const b of solids(plan))if(added(b,old)&&occupied.some(p=>hasBody(p,b)))return 'Wait for someone to move clear';
  for(const d of plan.doors){
    if(was.doors.some(v=>d.id===v.id&&dist(d,v)<.016&&v.dir===d.dir))continue;
    if(occupied.some(p=>Math.abs((d.y||0)-p.y)<1.79&&dist(p,d)<d.w*.74))return 'Wait for the new doorway to clear';
  }
  for(const p of occupied){
    if(p.seat==='gardenSeat'&&!same(was.garden?.bench,plan.garden?.bench))return 'The garden bench is in use';
    if(p.seat?.startsWith('item:')){
      const key=p.seat.slice(5),existing=base.items.find(o=>o.id===key),now=h.items.find(o=>o.id===key);
      if(!now||!same(existing,now))return 'The seat is in use';
    }
    if(was.rooms.some(r=>within(p,r))&&!plan.rooms.some(r=>within(p,r)))return 'Someone is still in that room';
  }
  return '';
}
const straightforward=s=>typeof s==='string'&&/^[a-z][0-9a-z_-]{1,53}$/i.test(s);
const finite=(...v)=>v.every(Number.isFinite);
const moneyOnce=(pay,name,cost)=>pay.push({name,cost:Math.max(0,cost)});
function preparedWall(input){
  if(!input||!straightforward(input.id)||!Object.hasOwn(wallKinds,input.kind)||typeof input.vertical!=='boolean')return null;
  const {x,z,len,kind,vertical,id}=input;
  const y=input.y||0,offset=input.offset||0;
  if(!finite(x,z,len,y,offset)||Math.abs(x)>16||Math.abs(z)>19||len<.62||len>12||![0,3.22].includes(y)||Math.abs(offset)>6)return null;
  return {id,x,z,y,vertical,len,kind,offset};
}
function canonicalWing(input){
  const bay=input?.bay;
  if(!Object.hasOwn(extensionBays,bay))return null;
  const {w,d}=input,b=extensionBays[bay];
  if(!finite(w,d)||w<b.w[0]||w>b.w[1]||d<b.d[0]||d>b.d[1]||!Number.isInteger(w*2)||!Number.isInteger(d*2))return null;
  return extension(bay,w,d);
}
const bad=error=>({error,cost:0,pay:[]});
// Only the geometry and the paint samples enter here. Always start from
// the homeowner's real inventory, prices and unlocked finishes.
export function estimate(base,input,visitor=false){
  if(!input||!['walls','additions','zones','styles'].every(k=>Array.isArray(input[k])))return bad('Incomplete plan');
  if(input.walls.length>48||input.additions.length>additions.length||input.zones.length>3||input.styles.length>48)return bad('This plan is too large');
  const h={...base,walls:[],zones:[],styles:[],finishes:[...base.finishes||[]],additions:[]},pay=[];
  for(const key of input.additions){
    if(typeof key!=='string'||!Object.hasOwn(upgrades,key)||h.additions.includes(key))return bad('Choose a listed addition');
    if(!base.additions.includes(key))moneyOnce(pay,upgrades[key][1],upgrades[key][2]);
    h.additions.push(key);
  }
  if(base.additions.some(k=>!h.additions.includes(k)))return bad('Built additions must stay');
  for(const q of input.zones){
    const wing=canonicalWing(q);if(!wing)return bad('Use one of the three extension sites');
    const site=extensionBays[wing.bay],was=base.zones.find(b=>b.bay===wing.bay);
    if(h.additions.includes(site.conflict))return bad('That site is used by the '+upgrades[site.conflict][1].toLowerCase());
    if(h.zones.some(b=>b.bay===wing.bay))return bad('That site is already occupied');
    if(!same(was,wing))moneyOnce(pay,site.name,wingPrice(wing)-(was?wingPrice(was):0));
    h.zones.push(wing);
  }
  for(const q of base.zones)if(!h.zones.some(b=>b.bay===q.bay)){
    if(visitor)return bad('Only the owner can remove a room');
    moneyOnce(pay,'Remove '+extensionBays[q.bay].name,0);
  }
  for(const raw of input.walls){
    const a=preparedWall(raw);
    if(!a||h.walls.some(o=>o.id===a.id))return bad('Check wall measurements');
    const was=base.walls.find(o=>o.id===a.id);
    if(!was&&!a.id.startsWith('stud-'))return bad('Choose a new segment');
    if(!same(was,a))moneyOnce(pay,wallKinds[a.kind]+' · '+a.len.toFixed(2)+' m',wallPrice(a)-(was?wallPrice(was):0));
    h.walls.push(a);
  }
  for(const a of base.walls)if(!h.walls.some(b=>b.id===a.id)){
    if(visitor)return bad('Only the owner can remove walls');
    moneyOnce(pay,'Remove '+wallKinds[a.kind].toLowerCase(),0);
  }
  const rooms=survey(shellPlan(h));
  const painted=new Map();
  for(const a of input.styles){
    if(!a||!finite(a.x,a.y,a.z)||Math.abs(a.x)>16||Math.abs(a.z)>19||![.04,3.26].includes(a.y))return bad('Pick a room to decorate');
    const where=rooms.at(a.x,a.z,a.y);
    if(!where)continue;
    const style={x:a.x,y:a.y,z:a.z};
    for(const k of ['paint','floor','light']){
      if(a[k]==null)continue;
      if(!Object.hasOwn(k==='light'?lampStyles:finishes[k],a[k]))return bad('Choose an available finish');
      style[k]=a[k];
    }
    painted.set(where.id,style);
  }
  for(const [id,style] of painted){
    const area=rooms.areas.find(v=>v.id===id);
    if(!area)continue;
    for(const k of ['paint','floor']){
      const key=style[k];if(!key)continue;
      const label=finishes[k][key][0],price=roomCost(h,k,key);
      if(price)moneyOnce(pay,label,price);
      if(!h.finishes.includes(k+':'+key))h.finishes.push(k+':'+key);
    }
    h.styles.push(style);
  }
  if(!same(base.styles||[],h.styles))moneyOnce(pay,'Room finishes and lighting',0);
  return {h,pay,cost:pay.reduce((a,b)=>a+b.cost,0),error:''};
}
export function quote(base,input,people=[],visitor=false){
  const q=estimate(base,input,visitor);if(q.error)return q;
  q.error=validateLayout(q.h,people,base)||transition(base,q.h,people);
  return q;
}
export function settlePlan(profile,baseRevision,proposal,people=[],visitor=false){
  const base=profile.home;
  if(revision(base)!==baseRevision)return bad('The house changed. Reopen the architect.');
  const q=quote(base,proposal,people,visitor);
  if(q.error)return q;
  if(!q.pay.length)return bad('The house already matches the plan');
  if(q.cost>profile.cash)return {...q,error:'Need $'+(q.cost-profile.cash)+' more'};
  if(q.cost&&!recordCash(profile,-q.cost,'House construction'))return bad('Could not pay for the work');
  profile.home=q.h;profile.stats.builds=(profile.stats.builds||0)+1;
  return q;
}
export function finishRoom(h,area,slot,key){
  const chart=survey(shellPlan(h),h.styles),at=chart.at(area.center.x,area.center.z,area.center.y);
  if(!at)return false;
  const style={...at.style,...at.center,[slot]:key};
  if(!key)delete style[slot];
  h.styles=(h.styles||[]).filter(o=>chart.at(o.x,o.z,o.y)!==at);
  if(style.paint||style.floor||style.light)h.styles.push(style);
  return true;
}
export class Draft{
  constructor(home){
    this.base=clone(home);this.start=revision(home);
    this.past=[];this.future=[];this.data=design(home);
  }
  // A preview can be mutated by a tab, slider or drag and then cancelled.
  // Keep that work apart from the undo stack until the user accepts it.
  get home(){return {...this.base,...clone(this.data)};}
  get changed(){return !same(this.data,design(this.base));}
  push(next){
    if(same(this.data,next))return false;
    this.past.push(this.data);
    if(this.past.length>64)this.past.shift();
    this.future=[];this.data=clone(next);return true;
  }
  edit(fn){
    const next={...this.base,...clone(this.data)};fn(next);
    return this.push(design(next));
  }
  undo(){
    if(!this.past.length)return false;
    this.future.push(this.data);this.data=this.past.pop();return true;
  }
  redo(){
    if(!this.future.length)return false;
    this.past.push(this.data);this.data=this.future.pop();return true;
  }
}


// Recheck old floor plans on load. Keep an intact house byte-for-byte. When
// a permanent fixture has moved in an update, only rebox the affected pieces.
// Keep fish, IDs and variants with their item even if the shelves are full.
export function collectRepairs(h,reserved=0){
  const n=Math.min(h.setAside?.length||0,Math.max(0,48-h.storage.length-reserved));
  if(n)h.storage.push(...h.setAside.splice(0,n));
  return n;
}
export function refitHome(p){
  const h=p.home;
  const report={packed:0,credit:0,reason:''};
  let updated=false;
  for(const key of ['paint','floor','outside']){
    if(Object.hasOwn(finishes[key],h[key]))continue;
    h[key]=Object.keys(finishes[key])[0];updated=true;
  }
  const before={...h,items:[],walls:[],zones:[],styles:[],additions:[]};
  // User imports can also originate in a release with no room finishes.
  const good=estimate(before,design(h));
  const valid=!good.error&&h.items.every(o=>Object.hasOwn(product,o.kind))&&same(good.h.zones,h.zones)&&h.styles.every(o=>['paint','floor','light'].every(k=>o[k]==null||Object.hasOwn(k==='light'?lampStyles:finishes[k],o[k])));
  if(valid&&!validateLayout(h))return updated?report:null;
  const ready={...h,items:[],walls:[],zones:[],styles:[]};
  // All combinations of the original six upgrades have an exit. Refit
  // extensions before the walls drawn on their floors.
  const keep=(key,raw,normal,price)=>{
    const next=raw.map(normal).filter(Boolean);
    const ok=list=>{
      const trial=estimate(before,{...design(ready),[key]:list});
      return !trial.error&&!validateLayout(trial.h);
    };
    if(ok(next)){ready[key]=next;return;}
    for(const o of next){
      const candidate=[...ready[key],o];
      if(ok(candidate))ready[key]=candidate;
      else report.credit+=price(o);
    }
  };
  keep('zones',h.zones,canonicalWing,wingPrice);
  keep('walls',h.walls,preparedWall,wallPrice);
  for(const s of h.styles){
    const clean=estimate(before,{...design(ready),styles:[...ready.styles,s]});
    if(!clean.error)ready.styles=clean.h.styles;
  }
  const byParent=h.items.slice().sort((a,b)=>Number(!!a.parent)-Number(!!b.parent));
  ready.setAside=h.setAside?.slice()||[];
  for(const raw of byParent){
    const candidate={...ready,items:[...ready.items,raw]};
    const why=Object.hasOwn(product,raw.kind)?validateLayout(candidate):'Unknown furniture';
    if(!why){ready.items=candidate.items;continue;}
    report.reason||=why;
    ready.setAside.push(garageRecord(raw));report.packed++;
  }
  collectRepairs(ready,reservedShelves(p));
  if(report.credit)recordCash(p,report.credit,'House refit');
  p.home=ready;
  return report;
}
