import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bearing,clamp,dist,wrap} from '../src/bay/math.js';
import {blank} from '../src/bay/save.js';
import {rods,shoal,habitat,rollCatch,stands,receiveCatch,chooseCatch,tankFor,stockFish} from '../src/bay/fish-data.js';
import {newLine,drawCast,aimLine,releaseCast,hook,stepLine,nettable,scoop,twitch,targetWater} from '../src/bay/angling.js';
import {launch,stepBoat,rodOrigin,aboard,fitsBoat,atPier,moor} from '../src/bay/boating.js';
const dt=1/60;
const advance=(s,n,u)=>{for(let i=0;i<n;i++)stepLine(s,dt,u);};
function cast(place='head',rod='cane',seed=24){
  const p=stands[place],s=newLine('try'+seed,'angler',place,rod,p);
  drawCast(s);advance(s,56);assert.ok(releaseCast(s,.825));assert.equal(s.phase,'air');
  advance(s,99);assert.equal(s.phase,'soak');return s;
}
function bite(s){
  for(let i=0;i<580&&s.phase!=='bite';i++)stepLine(s,dt);
  assert.equal(s.phase,'bite');assert.equal(s.nibbles,2);
}
test('cane reaches every habitat and each presentation targets one of four fish',()=>{
  assert.equal(shoal.length,12);assert.equal(new Set(shoal.map(s=>s.key)).size,12);
  const sites=Object.keys(stands).map(v=>cast(v));
  assert.deepEqual([...new Set(sites.map(s=>s.zone))].sort(),[0,1,2]);
  for(const [i,f] of shoal.entries()){
    let hits=0;
    for(let j=0;j<160;j++)hits+=rollCatch('spot'+j,f.habitat,f.presentation).kind===f.key;
    assert.ok(hits>86&&hits<156,i+' '+hits);
  }
});
test('targeted wait, wind, twitch and deep lift yield choices without rare gating',()=>{
  const discovery=new Set();
  for(let i=0;i<79;i++)for(const site of ['slip','kelp','head']){
    const s=cast(site,'cane',i);
    if(i%4===1)advance(s,84,{reel:true});
    if(i%4===2)twitch(s);
    if(i%4===3){advance(s,127);twitch(s);}
    bite(s);discovery.add(s.fish.kind);
  }
  assert.equal(discovery.size,12);
});
test('late, early, repeated and missed lifts never collect a catch',()=>{
  const early=cast();assert.ok(!hook(early));assert.equal(early.phase,'miss');
  const late=cast();bite(late);advance(late,103);assert.ok(!hook(late));assert.ok(!scoop(late,late.spot,'friend'));
  const good=cast();bite(good);assert.ok(hook(good));assert.ok(!hook(good));advance(good,1804);assert.ok(!good.hooked);
});
test('all gear can land all twelve fish, pulling continuously can break the line',()=>{
  let snapped=0;
  for(const gear of Object.keys(rods))for(const fish of shoal)for(const hold of [true,false]){
    const s=cast('head',gear,79);
    bite(s);s.fish.kind=fish.key;s.fish.length=fish.max;hook(s);
    let peak=0;
    for(let i=0;i<2200&&s.phase==='fight';i++){
      if(i%8===0)s.u=hold?{reel:true}:{x:-Math.sign(s.turn)*.776,y:s.mode==='dive'?.698:.19,reel:s.tension<.804||s.slack>.18};
      stepLine(s,dt,s.u);peak=Math.max(peak,s.tension);
    }
    if(hold){snapped+=s.reason==='Line snapped';continue;}
    assert.equal(s.phase,'reach',gear+' '+fish.key+' '+s.reason);
    assert.ok(peak>.21);
    advance(s,78,{reel:true});
    assert.ok(nettable(s,s.spot));
    assert.ok(!nettable(s,{...s.spot,x:81}));
    assert.ok(scoop(s,s.spot,'friend'));
    assert.equal(s.angler,'angler');assert.ok(!scoop(s,s.spot,'angler'));
  }
  assert.ok(snapped>=6&&snapped<33,'snaps '+snapped);
});
test('a single netted fish has one record and one choice, including after reload',()=>{
  const p=blank(),f=rollCatch('catch1',0,1),o={fish:f};
  receiveCatch(p,o);assert.equal(p.fish.book[f.kind].count,1);
  assert.ok(chooseCatch(p,f.id,'keep'));assert.ok(!chooseCatch(p,f.id,'sell'));assert.equal(p.cash,95);
  p.home.items.push({id:'glass',kind:'tank'});const item=p.home.items[0];
  assert.ok(stockFish(p,item.id,f.id,true));assert.ok(!stockFish(p,item.id,f.id,true));
  assert.equal(p.fish.kept.length,0);assert.equal(tankFor(p.home,item).fish[0].id,f.id);
  const again=structuredClone(p);
  assert.ok(stockFish(again,item.id,f.id,false));assert.ok(!chooseCatch(again,f.id,'sell'));
  const b=rollCatch('catch2',2,3),c=rollCatch('catch3',0,2);
  receiveCatch(again,{fish:b});receiveCatch(again,{fish:c});assert.ok(chooseCatch(again,b.id,'sell'));
  assert.equal(again.cash,95+b.price);assert.ok(!chooseCatch(again,b.id,'release'));
  assert.ok(chooseCatch(again,c.id,'release'));assert.equal(again.fish.landing,null);
});
test('four casting positions, anchored stop, pier contact, wake route and Bellwater clearance',()=>{
  const b=launch();assert.ok(atPier(b));assert.ok(fitsBoat(b));b.pilot='pilot';
  for(let i=0;i<4;i++){
    const p=rodOrigin(b,i);
    assert.ok(targetWater(newLine('s','angler','boat','cane',p),.86,b));
    for(let j=0;j<i;j++)assert.ok(dist(p,aboard(b,j))>1.13);
  }
  for(let i=0;i<95;i++)stepBoat(b,{x:1,y:1},dt);
  assert.ok(atPier(b));b.anchor=false;
  for(const [x,z] of [[191,44],[207,151],[207,391],[207,479]]){
    const dest={x,z};
    for(let i=0;i<2150&&dist(b,dest)>3;i++){
      const a=wrap(bearing(b,dest)-b.yaw);
      stepBoat(b,{x:clamp(a*1.5,-1,1),y:Math.abs(a)>.66?.25:1},dt);
      assert.ok(fitsBoat(b));assert.equal(b.bump,0);
    }
    assert.ok(dist(b,dest)<3.15);
  }
  b.pilot='';for(let i=0;i<165;i++)stepBoat(b,{y:1},dt);assert.ok(!b.v);
  moor(b);assert.ok(atPier(b));
  b.pilot='id';b.anchor=false;
  for(let i=0;i<255;i++)stepBoat(b,{y:-1},dt);
  assert.ok(fitsBoat(b));assert.ok(b.x>128&&b.x<133);
});

import {Party} from '../src/bay/net.js';
import {Saltglass} from '../src/bay/fishing.js';
import {refitTank,tanks} from '../src/bay/fish-data.js';
import {validateLayout,itemRect} from '../src/bay/plan.js';

function crew(){
  const g={s:blank(),elapsed:0,world:{id:'town'},p:{x:134,z:39,y:.04},people:()=>[]};
  const net=g.net=new Party(g),salt=new Saltglass(g);
  const players=['green','gold','pink','blue'].map(id=>({id,space:'town',x:134,z:39,y:.04,held:''}));
  for(const p of players)net.actors.set(p.id,p);
  return {g,net,salt,players};
}
test('guest rod binding preserves player identity, a helper cannot take the catch',()=>{
  const {net,salt,players:[player,friend]}=crew();
  Object.assign(player,{x:139,z:35});Object.assign(friend,{x:140.1,z:36.1});
  const begin={act:'begin',place:'head',rod:'cane'};
  const line=salt.fish(player,begin).data.entry;
  assert.equal(player.id,'green');assert.equal(player.held,'angler');assert.equal(salt.fish(friend,begin).ok,false);
  const s=salt.lines.get(player.id),data={id:s.id,owner:player.id};
  const next={x:400,z:60,y:20};
  net.channels.get('salt').anchor(player,next,{x:.3});
  assert.equal(next.id,undefined);assert.equal(next.x,s.spot.x);assert.equal(salt.intent(player.id).x,.3);
  const paid=[];net.pay=(who,key,body)=>paid.push({who,key,body});net.event=()=>{};
  assert.ok(salt.fish(player,{...data,act:'draw'}).ok);advance(s,28);
  assert.ok(salt.fish(player,{...data,act:'cast',seconds:.471}).ok);advance(s,81);bite(s);
  assert.equal(salt.frame().lines[0].fish,null);assert.ok(hook(s));
  assert.ok(!salt.fish(player,{...data,act:'wind'}).ok);
  for(let i=0;i<1250&&s.phase==='fight';i++)stepLine(s,dt,{reel:s.tension<.81||s.slack>.18,x:-Math.sign(s.turn)*.809,y:.19});
  assert.equal(s.phase,'reach');advance(s,74);
  Object.assign(friend,{x:s.lure.x-.4,z:s.lure.z-.31});
  assert.ok(salt.assist(friend,data).ok);assert.ok(!salt.assist(player,data).ok);
  assert.equal(paid.length,1);assert.equal(paid[0].who,'green');assert.equal(paid[0].body.fish.id,s.fish.id);
  assert.equal(salt.fish(player,{act:'put',id:line.id}).ok,false);
  advance(s,85);assert.ok(salt.fish(player,{act:'next',id:line.id}).ok);
  assert.ok(salt.fish(player,{act:'put',id:line.id}).ok);
  assert.equal(net.ownership.slots.size,0);assert.ok(!player.held);
});
test('four seats support four independent lines, hold the boat and yield the helm on departure',()=>{
  const {net,salt,players}=crew();
  for(const a of players)assert.ok(salt.sail(a,{act:'board'}).ok);
  assert.deepEqual(salt.boat.seats,players.map(p=>p.id));
  for(const a of players)assert.ok(salt.fish(a,{act:'begin',rod:'cane'}).ok);
  assert.equal(salt.boatLines().length,4);assert.ok(!salt.boat.pilot);
  assert.ok(!salt.sail(players[0],{act:'helm'}).ok);
  salt.stow(players[0].id);assert.ok(salt.sail(players[0],{act:'helm'}).ok);
  for(const act of ['home','anchor'])assert.ok(!salt.sail(players[0],{act}).ok);
  for(const a of players)salt.stow(a.id);
  assert.ok(salt.sail(players[0],{act:'anchor'}).ok);
  salt.boat.v=6.3;salt.leave(players[0].id);
  assert.ok(salt.boat.anchor);assert.ok(!salt.boat.pilot);
  assert.ok(salt.sail(players[3],{act:'helm'}).ok);assert.ok(salt.sail(players[3],{act:'home'}).ok);
  assert.ok(atPier(salt.boat));
  for(const a of players)salt.leave(a.id);
  assert.equal(net.ownership.slots.size,0);
});
test('independent upgrades obey footprint, price differences and fish limits',()=>{
  const p=blank(),h=p.home;
  const item={id:'display',kind:'tank',x:3.5,z:3.1,y:.04,rot:0};
  h.items.push(item);
  let a=tankFor(h,item);assert.equal(validateLayout(h),'');
  let fit=refitTank(a,2,1,1,true);assert.equal(fit.cost,tanks[1].cost);
  a=fit.next;fit=refitTank(a,3,2,0,true);assert.equal(fit.cost,tanks[2].cost-tanks[1].cost);
  item.aquarium=fit.next;
  assert.equal(validateLayout(h),'');
  const rect=itemRect(item);assert.ok(rect.w>3.2&&rect.h>1.73);
  assert.ok(validateLayout(h,[{x:4.961,z:3.45,y:.04}]));
  const turned=itemRect({...item,rot:Math.PI/2});assert.equal(turned.d,rect.w);assert.equal(turned.w,rect.d);
  const smaller=refitTank(item.aquarium,1,0,0,false);
  assert.equal(smaller.cost,0);assert.equal(refitTank(smaller.next,3,0,2,true).cost,0);
  for(let i=0;i<13;i++){
    const f=rollCatch('v'+i,2,3);f.length=82;p.fish.kept.push(f);
    assert.equal(stockFish(p,item.id,f.id,true),i<12);
  }
  assert.ok(refitTank(item.aquarium,2,0,0,true).error);
  const extra={...item,id:'spare',aquarium:null};h.items.push(extra);
  assert.equal(stockFish(p,'spare','v12',true),false);
  assert.equal(tankFor(h,extra).fish.length,0);assert.equal(item.aquarium.fish.length,12);
});
