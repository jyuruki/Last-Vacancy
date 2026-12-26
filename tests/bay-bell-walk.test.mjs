import test from 'node:test';
import assert from 'node:assert/strict';
import {bellCity} from '../src/bay/bell-city.js';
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
import {insideAttack} from '../src/bay/bell-foes.js';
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
