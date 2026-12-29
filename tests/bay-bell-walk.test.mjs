import test from 'node:test';
import assert from 'node:assert/strict';
import {bellCity} from '../src/bay/bell-city.js';
import {forecastArrow} from '../src/bay/bell-arrows.js';
import {vault,passagePoints} from '../src/bay/bell-vault.js';
import {blank} from '../src/bay/save.js';
import {ensureKnight} from '../src/bay/bell-data.js';
import {expedition,roomById,routes,checkpoint} from '../src/bay/bell-routes.js';
import {dist,mix} from '../src/bay/math.js';

// Exercise the actual scene factories, batches, collision hulls and slopes in
// Node. Texture painting and rendering are separately tested in the browser.
const ctx={fillRect(){},fillText(){},createRadialGradient(){return {addColorStop(){}};}};
globalThis.document={createElement(){return {getContext(){return ctx;}};}};
function game(){
 const s=blank(),city=ensureKnight(s.bell);
 return {s,opt:{power:true},elapsed:0,bell:{city,route:key=>city.routes[key],dress(){},me(){},live(){}}};
}
function walk(w,p,target,tries=0){
 const n=Math.ceil(dist(p,target)/.134);
 for(let i=0;i<n;i++)w.move(p,(target.x-p.x)/(n-i),(target.z-p.z)/(n-i));
 assert.ok(dist(p,target)<.591,'Could not walk from here '+JSON.stringify(p)+' to '+JSON.stringify(target));
}
test('Two side gates require the watch, two drawbridges stay independent, the detour remains walkable',()=>{
 const g=game(),w=bellCity(g),p={...w.spawn},city=g.s.bell;
 walk(w,p,{x:0,z:0});w.move(p,14,0);assert.ok(p.x<12);
 city.watch=true;w.tick(1,p);
 for(const s of [-1,1]){
  const side=s<0?'quay':'ward',p={x:0,y:0,z:0};
  walk(w,p,{x:18.15*s,z:0});w.move(p,12*s,0);assert.ok(Math.abs(p.x)<24.52);
  walk(w,p,{x:18.15*s,z:0});walk(w,p,{x:18.15*s,z:-14.72});walk(w,p,{x:42.27*s,z:-14.72});
  w.move(p,0,11);assert.ok(p.z< -7.48);city.districts[side]={captain:true};
  w.tick(1,p);walk(w,p,{x:42.27*s,z:0});walk(w,p,{x:50.09*s,z:0});
  city.districts[side].done=true;w.tick(3,p);walk(w,p,{x:0,z:0});
 }
 w.free();
});
for(const [key,d] of Object.entries(routes))test(d.dungeon+' walk both directions on every generated passage with and without locks',()=>{
 const g=game(),r=g.s.bell.routes[key]=expedition(key,'crossings');
 const w=vault(g,'route:'+key);w.tick(.0167,w.spawn);
 assert.ok(w.safe(w.spawn),'Unsafe start '+JSON.stringify(w.spawn));
 const links=r.layout.links.map(l=>[l,passagePoints(roomById(r,l.a),roomById(r,l.b))]);
 for(const [l,{p,u}] of links)if(l.gate){
  const here={...p};
  for(let i=0;i<100;i++)w.move(here,(u.x-p.x)*.01,(u.z-p.z)*.01);
  assert.ok(dist(here,u)>1.712,l.id+' crossed a locked gate');
 }
 r.victory=true;w.tick(2,w.spawn);
 for(const [l,{p,u}] of links){
  const here={...p};
  walk(w,here,u);assert.ok(Math.abs(here.y-u.y)<.087,l.id+' slope ended at '+here.y+' expected '+u.y);
  walk(w,here,p);assert.ok(Math.abs(here.y-p.y)<.087);
 }
 for(const q of r.layout.rooms)if(q.primary&&q.kind!=='guardian'){
  r.checkpoint=q.id;const start=checkpoint(r);
  assert.ok(w.safe(start),'Unsafe checkpoint '+JSON.stringify(q));
 }
 w.free();
});

// A conservative solo bow build with one found item. The controller can walk,
// turn, hold, release, use a device, dodge and heal. All damage and phase
// changes come from the fixed-step gameplay code.
import {BellArena} from '../src/bay/bell-fight.js';
import {insideAttack,runEnemy} from '../src/bay/bell-foes.js';
import {makeLoadout,receiveGear,forge,equip,learn} from '../src/bay/bell-data.js';
import {bossRoom,recordClear} from '../src/bay/bell-routes.js';
import {bearing,clamp} from '../src/bay/math.js';
for(const key of Object.keys(routes))test('Solo ' + routes[key].boss+' encounter on a live collision mesh with normal damage',()=>{
 const g=game(),c=g.s.bell,r=c.routes[key]=expedition(key,'solo-pace');
 c.xp=key==='spire'?875:392;
 const item=forge('bow-1',1,'trial-113');receiveGear(c,item);equip(c,item.id);
 for(const k of ['red','flock','revenant','hearth','invictus','harrier','first','brine','night'])learn(c,k);
 const w=vault(g,'route:'+key),q=bossRoom(r);
 const io={save(){},effect(){},hint(){},clear(z,group){recordClear(r,group.key);}};
 const z=new BellArena(w,c,io);
 const p={id:'player',x:q.x+3.492,y:q.y,z:q.z+8.654,yaw:0,pitch:0,space:w.id};
 const h=z.visit(p,makeLoadout(c)),act=(type,opts={})=>z.command(p,{type,...opts});
 z.tick(1/60,[p]);const boss=[...z.foes.values()][0];
 const log=[],phases=new Set();let shots=0,n=0;
 const operations=new Set();
 for(;n<60*130&&boss.hp>0&&!h.down;n++){
  const list=[...z.foes.values()].filter(e=>e.hp>0).sort((a,b)=>(a.kind==='choir'?-1000:0)-(b.kind==='choir'?-1000:0)+dist(a,p)-dist(b,p));
  const aim=list[0]||boss;phases.add(boss.phase);
  const s=z.states[q.id]||{},a=boss.attack,t=a?.wind-a?.t;
  const d=dist(p,aim),yaw=bearing(p,aim);p.yaw=yaw;
  p.pitch=Math.atan2(aim.height*.55-1.365+.0027*d*d,d);
  if(n%180===0)log.push([Math.floor(n/60),Math.ceil(h.hp),Math.floor(boss.hp),a?.key,Math.round(d)]);
  const rope=a?.type==='peal'&&!(s.bellUntil>z.time),drain=s.water>0;
  const device=[...w.devices.values()].find(o=>o.room===q.id&&(rope&&o.type==='rope'||drain&&o.type==='drain'&&o.index===(s.shining||0)));
  const target=device||a?.type==='peal'&&q;
  const escape=a&&t>=0&&t<.138&&insideAttack(a,p)||a&&a.t>a.wind&&['wave','hands'].includes(a.type)&&insideAttack(a,p,.473);
  const threat=z.shots.some(m=>m.kind==='spell'&&dist(m,p)<1.116);
  if(target&&dist(target,p)>1.612){
    const yaw=bearing(p,target);w.move(p,.074*Math.sin(yaw),-.074*Math.cos(yaw));
  }else if(device&&dist(p,device)<device.reach-.24&&!h.action){
    if(h.drawing)act('loose');else if(act('use',{id:device.id}).ok)operations.add(device.type);
  }else if(!target&&d<3.467){
    const side=dist(p,q)>9.44?bearing(p,q):yaw+Math.PI;
    w.move(p,.035*Math.sin(side),-.035*Math.cos(side));
  }
  if((escape||threat)&&!h.action&&h.dash<=0&&h.stamina>26)act('evade',{yaw:yaw+1.57});
  if(h.drawing&&h.drawTime>1){act('loose');shots++;}
  else if(!h.action&&!h.drawing&&!device){
    if(h.hp<h.stats.hp*.485&&h.flasks)act('flask');
    else if(h.stamina>=13)act('press');
  }
  z.tick(1/60,[p]);w.tick(1/60,p);
 }
 const detail=key+' · '+shots+' shots · '+Math.ceil(n/60)+' s · '+JSON.stringify(log);
 assert.ok(r.victory,detail);
 assert.deepEqual([...phases],[1,2,3]);assert.ok(shots>=5);assert.ok(r.contributions[q.id].player>0);
 w.free();
});

for(const hz of [30,60])test(`A Warden flanks the chapel column and respects cover at ${hz} Hz`,()=>{
 const g=game(),city=g.s.bell,r=city.routes.quay=expedition('quay','tour-1');
 const w=vault(g,'route:quay'),q=roomById(r,'quay-1C');
 const z=new BellArena(w,city,{effect(){},save(){},clear(){}});
 const p={id:'player',x:q.x+6.99,y:q.y,z:q.z+6.99,space:w.id,yaw:Math.PI,pitch:0};
 const h=z.visit(p,makeLoadout(city)),wave=z.pulse(q.id),e=wave.enemies[0];
 const clear=()=>w.sight({...p,y:p.y+1.11},{...e,y:e.y+1.06},.017)>.97;
 assert.equal(e.kind,'warden');assert.ok(!clear());
 for(let n=0;n<12*hz&&h.hp===h.stats.hp;n++){
  z.tick(1/hz,[p]);
  if(!clear())assert.equal(h.hp,h.stats.hp);
 }
 assert.ok(h.hp<h.stats.hp);assert.ok(clear());w.free();
});

test('the drawn arrow clears a lowered drawbridge but stays blocked by the pillars beside it',t=>{
 const g=game(),city=g.s.bell,w=bellCity(g);t.after(()=>w.free());
 const shot=(s,z)=>{
   const p={x:22.613*s,y:0,z:z-.244*s,yaw:s*Math.PI/2,pitch:.014};
   assert.ok(w.safe(p));
   const hit=forecastArrow(w,p,1,[]);
   return hit.surface&&dist(p,hit)<2.27;
 };
 for(const [s,key] of [[-1,'quay'],[1,'ward']]){
   assert.equal(shot(s,2.438),true);
   assert.equal(shot(s,1.222),true);
   city.districts[key]={done:true};
   w.tick(3,w.spawn);
   assert.equal(shot(s,1.222),false);
   assert.equal(shot(s,2.438),true);
 }
});

test('the bookmark lectern keeps a clear aisle and selects the last unfinished route',t=>{
 const g=game(),c=g.bell.city;
 c.watch=true;c.districts={ward:{captain:true},quay:{captain:true}};
 const quay=c.routes.quay=expedition('quay','book'),ward=c.routes.ward=expedition('ward','book');
 c.bookmark=ward.id;
 const w=bellCity(g),p=g.p={...w.spawn,eye:1.586};t.after(()=>w.free());
 const book=w.objects.get('waybook');
 assert.equal(w.target(p),book);assert.equal(book.title(),'Resume Iron Abbey');
 const calls=[];g.bell.startRoute=(...args)=>calls.push(args);
 book.use();assert.deepEqual(calls,[['ward',false,true,ward.id]]);
 walk(w,p,{x:0,z:-6.34});walk(w,p,w.spawn);
 ward.victory=true;w.tick(.28,p);assert.equal(book.title(),'Resume Tidevault');
 quay.victory=true;w.tick(.28,p);assert.equal(book.hidden(),true);
 assert.ok(w.safe({x:book.x,z:book.z,y:0}));
});
test('a replacement route cannot accept a tap aimed at an abandoned layout',t=>{
 const g=game(),c=g.bell.city;c.watch=true;c.districts.quay={captain:true};
 c.routes.quay=expedition('quay','old');g.p={x:0,y:0,z:8.9};
 let called=false;g.bell.startRoute=()=>called=true;
 const messages=[];g.tell=s=>messages.push(s);
 const w=bellCity(g);t.after(()=>w.free());const book=w.objects.get('waybook');
 c.routes.quay=expedition('quay','new');book.use();
 assert.ok(!called&&messages.length===1);w.tick(.28,g.p);book.use();assert.ok(called);
});
test('a companion inside the expedition takes precedence over an older solo bookmark',async()=>{
 const {bookmarked}=await import('../src/bay/bell-bookmark.js');
 const g=game(),c=g.bell.city;c.watch=true;
 const quay=c.routes.quay=expedition('quay','sea'),ward=c.routes.ward=expedition('ward','fire');
 const friends=[{space:'route:ward',away:true},{space:'route:quay',down:true}];
 assert.equal(bookmarked(c,quay.id,friends),null);
 c.districts={ward:{captain:true},quay:{captain:true}};
 assert.equal(bookmarked(c,quay.id,friends).r,quay);
 friends[0].away=false;assert.equal(bookmarked(c,quay.id,friends).r,ward);
 friends[1].down=false;assert.equal(bookmarked(c,quay.id,friends).r,quay);
 ward.victory=quay.victory=true;assert.equal(bookmarked(c,quay.id,friends),null);
});

test('The Quay captain can see past the rail after a blocked rush or a retreat behind the pillar',()=>{
 const g=game(),city=g.s.bell;city.watch=true;
 const w=bellCity(g);w.tick(3,w.spawn);
 const p={id:'player',space:w.id,x:-31.823,y:0,z:-9.929,yaw:0};
 assert.ok(w.safe(p));
 for(const rate of [30,60])for(const behind of [null,-9.32,-9.17,-8.76]){
  const zone=new BellArena(w,city,{effect(){},save(){},clear(){}});
  const h=zone.visit(p,makeLoadout(city)),gr=zone.pulse('quay-captain');
  const e=gr.enemies[0];gr.enemies=[e];
  if(behind){
   Object.assign(e,{x:-33.32,z:behind,seq:1});
   assert.ok(w.sight({...e,y:1.04},{...p,y:1.11},.017)<.928);
  }
  let hit=null;
  zone.hurt=()=>{
   assert.ok(w.sight({...e,y:1.06},{...p,y:1.11},.017)>=.928);
   hit=e.attack.key;
  };
  for(let i=0;i<8*rate&&!hit;i++)runEnemy(zone,e,gr,1/rate,[h]);
  assert.equal(hit,'cleave',rate+' Hz from '+(behind||'spawn'));
 }
 w.free();
});

for(const [seed,room] of [[1,'quay-3B'],[3,'quay-1C']])test(room+' glint has a clear kneeling spot beside the octagonal pier',t=>{
 const g=game(),r=g.s.bell.routes.quay=expedition('quay','tour-'+seed);
 const w=vault(g,'route:quay');
 t.after(()=>w.free());
 w.tick(1,w.spawn);
 const d=w.devices.get(room+'-find-0');
 assert.equal(roomById(r,room).shape,'octagon');
 assert.ok(w.safe(d));
 const p={x:d.x-1.8,y:d.y,z:d.z,pitch:-.471,yaw:Math.PI/2};
 assert.ok(w.safe(p));
 assert.equal(w.target(p,null)?.id,d.id);
 walk(w,p,{...d,x:d.x-.557});
 g.s.bell.found.push(r.id+'/'+d.id);
 assert.equal(w.target(p,null),null);
});
