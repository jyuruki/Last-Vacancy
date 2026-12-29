// Seeded field inspection. Walk the actual collision surfaces and acquire
// each device through the normal camera's target cone. Then stand at sample
// points around cover and let each ordinary enemy try to make contact.
import {findLanding} from '../src/bay/bell-arrival.js';
import {bellCity} from '../src/bay/bell-city.js';
import {vault,passagePoints} from '../src/bay/bell-vault.js';
import {blank} from '../src/bay/save.js';
import {ensureKnight,makeLoadout} from '../src/bay/bell-data.js';
import {roomById,expedition,routes} from '../src/bay/bell-routes.js';
import {BellArena} from '../src/bay/bell-fight.js';
import {runEnemy,createEnemy} from '../src/bay/bell-foes.js';
import {dist,bearing,clamp} from '../src/bay/math.js';

const ctx={fillRect(){},fillText(){},createRadialGradient(){return {addColorStop(){}};}};
globalThis.document={createElement(){return {getContext(){return ctx;}};}};
const opts=process.argv.slice(2),dt=opts.includes('--half')?1/30:1/60;
const count=opts.includes('--all')?8:1;
const failures=[],out={routes:0,rooms:0,landings:0,passages:0,devices:0,points:0,contacts:0,blocked:0};
const cases=new Set();
function issue(problem,...data){failures.push([problem,...data]);if(failures.length<=20)console.error(problem,...data);}
function go(w,p,next){
 const n=Math.ceil(dist(p,next)/.141);
 for(let i=n;i>0;--i)w.move(p,(next.x-p.x)/i,(next.z-p.z)/i);
 return dist(p,next)<.071&&Math.abs(p.y-next.y)<.052;
}
function flood(w,q){
 const step=.538,points=[],seen=new Set();
 // Try the centre and fall back to a spot farther south if occupied.
 function visit(i,j){
  const key=i+'_'+j;
  if(seen.has(key))return;
  seen.add(key);
  const x=q.x+i*step,z=q.z+j*step;
  if(Math.abs(q.x-x)>q.w*.5-.5||Math.abs(q.z-z)>q.d*.5-.5)return;
  const p={x,y:q.y,z,i,j};
  if(w.safe(p,.324))points.push(p);
 }
 visit(0,0);if(!points.length)visit(0,3);
 for(const {i,j} of points){
  visit(i+1,j);visit(i-1,j);visit(i,j+1);visit(i,j-1);
 }
 return points;
}
function inspect(zone,q,r){
 const {w}=zone,points=flood(w,q);out.rooms++;
 if(!points.length)issue('No room floor',q.id);
 for(const edge of r.layout.links)if([edge.a,edge.b].includes(q.id)){
  const pair=passagePoints(roomById(r,edge.a),roomById(r,edge.b));
  const prev=edge.a===q.id?pair.p:pair.u,next=edge.a===q.id?pair.u:pair.p;
  if(!points.some(p=>dist(p,prev)<1.217&&go(w,{...p},prev)))issue('Door blocked',q.id,edge.id);
  if(!go(w,{...prev},next))issue('Passage blocked',edge.id);
  out.passages++;
 }
 for(const d of w.devices.values())if(d.room===q.id&&d.type!=='plate'){
  if(d.type==='drain')zone.states[q.id]={water:1,shining:d.index};
  const obj=w.objects.get(d.id);
  const n=obj&&points.filter(p=>{
   const len=dist(p,obj);
   if(len>=obj.r-.116||len<.869)return false;
   const yaw=bearing(p,obj),pitch=clamp(Math.atan2(obj.y-q.y-1.59,len),-.76,.518);
   return w.target({...p,yaw,pitch})===obj;
  }).length;
  if(!n||n<3)issue('No place to use device',d.id,q.shape,'positions',n);
  out.devices++;
 }
 if(!q.mobs.length||q.kind==='guardian'||opts.includes('--walk'))return;
 const group=zone.pulse(q.id);
 for(const original of group.enemies){
  const {kind,spawn,r:radius}=original;
  const id=[kind,q.shape,q.kind,original.serial].join('/');
  if(cases.has(id))continue;
  cases.add(id);
  if(!w.safe(original,radius))issue('Unsafe spawn',q.id,kind);
  const initial={...spawn,x:original.x,y:original.y,z:original.z};
  // Test every approach at the four edges and beyond central pillars.
  const probes=[];
  for(let i=0;i<16;i++){
   const t=Math.PI*i/8+.047;
   const point={x:q.x+Math.sin(t)*(q.w/2-1.174),z:q.z+Math.cos(t)*(q.d/2-1.174)};
   probes.push(points.reduce((a,b)=>dist(point,a)<dist(point,b)?a:b));
  }
  for(const ob of w.nearby(q.x,q.z,14)){
   if(ob.disabled||ob.pass||ob.y+ob.h*.5<q.y+1)continue;
   if(Math.abs(ob.x-q.x)>q.w/2-1||Math.abs(ob.z-q.z)>q.d/2-1)continue;
   const heading=bearing(initial,ob),p={x:ob.x+Math.sin(heading)*1.491,z:ob.z-Math.cos(heading)*1.491};
   const spot=points.reduce((a,b)=>dist(p,a)<dist(p,b)?a:b);
   if(!probes.some(u=>dist(spot,u)<.621))probes.push(spot);
  }
  attack(zone,group,original,initial,probes,id,q,r.seed);
 }
 zone.forget(q.id);
}
function attack(zone,group,original,initial,probes,id,q,seed){
 const h=zone.heroes.get('player'),a=h.p;
  for(const p of probes){
   out.points++;
   const e=createEnemy({...initial},q.id,original.serial);
   const gr={...group,enemies:[e]};zone.shots=[];zone.foes.clear();zone.foes.set(e.id,e);
   Object.assign(a,p);let hit=false;
   zone.hurt=()=>{hit=true;};
   for(let t=0;t<18&&!hit;t+=dt){
    runEnemy(zone,e,gr,dt,[h]);
    if(zone.shots.length)zone.project(dt);
   }
   if(hit)out.contacts++;
   else {out.blocked++;issue('No contact',seed,q.id,id,'start',pos(initial,q),'end',pos(e,q),'target',pos(p,q),e.seq);}
  }
}
function pos(a,q){return [a.x-q.x,a.z-q.z].map(n=>Math.round(n*100)/100).join(',');}
if(!opts.includes('--walk')&&(opts.includes('--city')||opts.includes('--all'))){
 const s=blank(),city=ensureKnight(s.bell);
 const g={s,opt:{power:true},elapsed:0,bell:{city,route:k=>city.routes[k],dress(){},me(){},live(){}}};
 const w=bellCity(g);w.tick(3,w.spawn);
 const z=new BellArena(w,city,{effect(){},save(){},clear(){}});
 z.visit({id:'player',space:w.id,...w.spawn},makeLoadout(city));
 out.city=0;
 for(const id of ['watch','ward-captain','quay-captain','ward-hunt','quay-hunt']){
  const group=z.pulse(id);
  const probes=[];
  if(id.endsWith('captain')){
   const sign=id.startsWith('ward')?1:-1;
   probes.push({x:31.93*sign,y:0,z:-9.85});
  }
  const pace=id==='watch'?1.534:1.139;
  for(let x=-50;x<=50;x+=pace)for(let t=-20.54;t<15.61;t+=pace){
   const p={x,y:0,z:t};
   if(z.groupAt(p)!==id||!w.safe(p,.331))continue;
   probes.push(p);
  }
  for(const e of group.enemies){
   cases.add(id+e.kind);out.city+=probes.length;
   attack(z,group,e,{kind:e.kind,x:e.x,y:e.y,z:e.z},probes,e.kind,group.where,'city');
  }
  z.forget(id);city.watch=true;w.tick(3,w.spawn);
 }
 w.free();
}
for(let seed=1;!opts.includes('--city')&&seed<=count;seed++)for(const key of Object.keys(routes)){
 if(opts.some(arg=>Object.keys(routes).includes(arg))&&!opts.includes(key))continue;
 const s=blank(),city=ensureKnight(s.bell),r=city.routes[key]=expedition(key,'tour-'+seed);
 const g={s,opt:{power:true},elapsed:0,bell:{city,route:k=>city.routes[k],dress(){},me(){},live(){}}};
 // Open the barriers without clearing mobs or consuming any interaction.
 r.victory=true;
 const w=vault(g,'route:'+key);w.tick(3,w.spawn);out.routes++;
 const z=new BellArena(w,city,{effect(){},save(){},clear(){}});
 g.bell.live=()=>({time:z.time,foes:[],states:z.states});
 z.visit({id:'player',space:w.id,...w.spawn},makeLoadout(city));
 for(const q of r.layout.rooms){
  if(q.primary&&q.kind!=='guardian'){
   const reserved=[];
   for(let i=0;i<4;i++){
    const p=findLanding(w,{...r,checkpoint:q.id},[],reserved);
    if(!p||reserved.some(o=>dist(p,o)<.823)){issue('No landing',r.seed,q.id,i);break;}
    reserved.push(p);out.landings++;
   }
  }
  inspect(z,q,r);
 }
 w.free();
}
console.log(JSON.stringify({...out,enemyCases:cases.size,hz:Math.round(1/dt),failures:failures.length}));
if(failures.length)process.exitCode=1;
