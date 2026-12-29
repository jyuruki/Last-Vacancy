import test from 'node:test';
import assert from 'node:assert/strict';
import {blank} from '../src/bay/save.js';
import {Party} from '../src/bay/net.js';
import {ArcadeFloor} from '../src/bay/pixel/rooms.js';
import {byKey} from '../src/bay/pixel/lineup.js';
import {encode,silent} from '../src/bay/pixel/core.js';

const key='tide-lock';
function room(){
  const monitor={x:1,y:.06,z:1,key,rot:0};
  const world={id:'town',arcade:[monitor],sight:()=>1};
  const actor={x:1,y:.06,z:2.67,space:'town',id:'guest',name:'Mina',yaw:0,walk:0,pitch:0,phase:0};
  const g={s:blank(),activity:null,panel:null,world,travel:{spaces:new Map([['town',world]])},p:{...actor},tell(...m){g.msg=m[0];}};
  const n=g.net=new Party(g),hall=new ArcadeFloor(g);
  n.active=true;n.actors.set(actor.id,actor);
  const events=[];n.event=(e,data)=>events.push([e,data]);
  const first=(ticket='one')=>n.execute(actor.id,'tideStart',{key,game:'lock',opt:[0],ticket});
  const play=(token,from=0)=>n.execute(actor.id,'tideInput',{key,token,from,runs:[[6,encode(silent)]]});
  const leave=fields=>n.execute(actor.id,'tideOut',{key,...fields});
  return {g,n,hall,actor,monitor,events,first,play,leave};
}
test('a reservation can be cancelled without a reply and a stale request cannot close another round',()=>{
  const {hall,n,actor,events,first,leave,play}=room();
  const t=first().data.token;assert.ok(t);assert.equal(events.length,0);
  assert.equal(n.ownership.slots.get(key),actor.id);assert.ok(!first('other').ok);
  leave({ticket:'other'});assert.equal(hall.sessions.size,1);
  leave({ticket:'one'});assert.equal(hall.sessions.size,0);assert.equal(n.ownership.slots.size,0);
  const current=first('two').data.token;
  leave({ticket:'one'});leave({token:t});assert.equal(hall.sessions.size,1);
  assert.equal(play(t).ok,false);assert.equal(play(current).ok,true);
  assert.deepEqual(events.filter(e=>e[0]==='tideOn').map(e=>e[1].r.t),[6]);
  leave({ticket:'two'});assert.ok(hall.sessions.get(key));
  assert.ok(play(current,6).ok);assert.equal(events.at(-1)[0],'tideMoves');
  assert.equal(hall.sessions.get(key).r.t,12);
  leave({token:current});assert.equal(n.ownership.slots.size,0);
});
test('unconfirmed entries expire, sleeping players release their slot and a host pause consumes no play time',()=>{
  const {hall,n,g,actor,first,play}=room();
  first();hall.sessions.get(key).last-=4741;hall.tick();
  assert.equal(hall.sessions.size,0);assert.equal(n.ownership.slots.size,0);
  const token=first('two').data.token;assert.ok(play(token).ok);
  n.suspend();const live=hall.sessions.get(key);
  live.last-=21000;live.created-=21000;hall.pausedAt-=21000;
  hall.tick();assert.equal(hall.sessions.size,1);
  n.resume();hall.tick();assert.ok(performance.now()-live.last<2000);
  assert.equal(hall.sessions.size,1);assert.ok(play(token,6).ok);
  n.members.set(actor.id,actor);n.receive({type:'pose',from:actor.id,data:{away:true}});
  assert.equal(hall.sessions.size,0);assert.equal(n.ownership.slots.size,0);assert.equal(g.s.arcade.plays,0);
});
test('cabinet claims need a free player in front at the right floor with a sight line',()=>{
  const {actor,first,g}=room();
  for(const props of [{y:3.52},{x:6.12},{z:-.44},{seat:'chair'},{held:'basket'},{away:true},{down:true}]){
    const original={...actor};Object.assign(actor,props);assert.ok(!first().ok);
    for(const k of Object.keys(props))delete actor[k];
    Object.assign(actor,original);
  }
  g.world.sight=()=>.5;assert.ok(!first().ok);assert.equal(g.net.ownership.slots.size,0);
});
test('a delayed start cannot reopen the picker after a menu change, a walk or a phone interruption',()=>{
  for(const problem of ['menu','step','sleep']){
    const {g,n,hall}=room(),requests=[];
    n.guest=true;n.shared={};n.socket={};n.announce=()=>{};
    n.request=(op,data,ok,no)=>requests.push({op,data,ok,no});
    let opened=0;
    const launch=()=>hall.requestRound(byKey.lock,key,[0],()=>opened++);
    g.panel={};launch();launch();assert.equal(requests.length,1);
    const first=requests[0],entry={key,token:'stale',who:g.s.id};
    if(problem==='menu'){g.panel.cleanup();g.panel=null;}
    if(problem==='step')g.p.x=7;
    if(problem==='sleep')n.channels.get('pixel').sleep();
    hall.tick();assert.equal(hall.pending,null);
    g.panel={};g.p.x=1;launch();
    const second=requests.at(-1);assert.equal(second.op,'tideStart');
    first.ok(entry);
    assert.equal(opened,0);assert.notEqual(hall.pending,null);
    second.ok({...entry,token:'new'});
    assert.equal(opened,1);assert.equal(hall.sessions.get(key).token,'new');
  }
});

test('a guest who steps away while the host is paused returns only that session on resume',()=>{
  const {g,n,hall}=room(),sent=[];
  n.guest=n.waiting=true;n.shared={};n.socket={};n.request=(op,data)=>sent.push([op,data]);
  const o={key,token:'round',who:g.s.id};
  hall.sessions.set(key,o);
  hall.release(o);hall.release(o);
  assert.equal(hall.sessions.size,0);assert.equal(sent.length,0);assert.equal(hall.returns.length,1);
  n.waiting=false;hall.tick();hall.tick();
  assert.deepEqual(sent,[['tideOut',{key,token:o.token}]]);
  n.waiting=true;hall.giveBack({key,token:'retired'});n.socket={};n.waiting=false;hall.tick();
  assert.equal(sent.length,1);
});
test('failed starts do not accumulate panel cleanups or hold another pending reservation',()=>{
  const {g,n,hall}=room();
  n.guest=true;n.shared={};n.socket={};const cleanup=()=>{};g.panel={cleanup};
  n.request=(op,data,ok,no)=>{if(op==='tideStart')no('In use');};
  for(let i=0;i<30;i++)hall.requestRound(byKey.lock,key,[0],()=>assert.fail('occupied'));
  assert.equal(hall.pending,null);assert.equal(g.panel.cleanup,cleanup);assert.equal(g.msg,'In use');
});
