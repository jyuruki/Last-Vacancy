import test from 'node:test';
import assert from 'node:assert/strict';
import {traffic,crossing,driveTraffic} from '../src/bay/road-life.js';
import {residents,townRunning,sayHello,stepResident,packResident,followResident,outsideAt} from '../src/bay/street-life.js';
import {dist} from '../src/bay/math.js';

test('The host clock runs for a visiting household in town and freezes on group trips, absence and shutdown',()=>{
  const guest={space:'town'},g={net:{guest:false,active:true,actors:new Map([['a',guest]])},world:{id:'foyer'},motel:{}};
  assert.equal(townRunning(g),true);
  guest.away=true;assert.equal(townRunning(g),false);
  guest.away=false;g.net.active=false;assert.equal(townRunning(g),false);
  g.world.id='town';assert.equal(townRunning(g),true);
  g.motel.trip={started:true};assert.equal(townRunning(g),false);
  g.net.guest=true;g.motel.trip=null;assert.equal(townRunning(g),false);
});

test('All seven crossing drivers stop before a player, give a resident room, and restart after clearance',()=>{
  for(const type of ['people','walkers'])for(const loop of traffic()){
    const p={...loop.path[(loop.at+19)%(loop.path.length-1)]};
    const env={people:[],walkers:[],cars:[]};env[type].push(p);
    let nearest=Infinity;
    for(let i=0;i<170;i++){
      driveTraffic(loop,.05,env,720,false);
      nearest=Math.min(nearest,dist(loop.c,p));
    }
    assert.ok(nearest>=3.6&&nearest<6.4);assert.equal(loop.c.v,0);
    const stop={...loop.c};env[type].length=0;
    for(let i=0;i<80;i++)driveTraffic(loop,.05,env,720,false);
    assert.ok(dist(loop.c,stop)>9&&loop.c.v>2);
  }
});

test('Traffic anticipates a crossing runner without stopping at every occupied sidewalk',()=>{
  const l=traffic()[0],q=l.path[(l.at+8)%(l.path.length-1)];l.c.v=5.68;
  const p={x:q.x,z:q.z+4.3,y:0};
  assert.equal(crossing(l,p),false);
  p.vz=-6.23;assert.equal(crossing(l,p),true);
  p.y=4;assert.equal(crossing(l,p),false);
  p.y=0;p.away=true;assert.equal(crossing(l,p),false);
  assert.equal(crossing(l,{x:l.c.x-4.4,z:l.c.z,y:0}),false);
});

test('Walkers yield to walking and running players. The night shift leaves four people around after dark',()=>{
  const all=residents();
  assert.equal(new Set(all.map(o=>o.x+'/'+o.z)).size,all.length);
  assert.equal(all.filter(o=>outsideAt(o.i,2)).length,4);
  assert.equal(all.filter(o=>outsideAt(o.i,621)).length,16);
  for(const vz of [1,3.76,6.35]){
    const o={...all[0],x:0,z:0,wait:0,loop:[{x:0,z:-8},{x:0,z:0}],target:0},p={x:0,z:-5,y:.04,vz};
    let closest=Infinity;
    for(let i=0;i<11/vz*20;i++){
      p.z+=vz*.05;stepResident(o,.05,[p],()=>true);closest=Math.min(closest,dist(o,p));
    }
    assert.ok(closest>.774&&o.z<0);
  }
});

test('Only visible public movement, including the greeting, is needed to animate the same encounter on a second phone',()=>{
  const o=residents()[0],peer=residents()[0],p={x:o.x+1.6,z:o.z,y:0,id:'other'};
  sayHello(o,p);stepResident(o,.05,[p],()=>true);
  const row=packResident(o);assert.equal(row.length,7);assert.ok(row.every(Number.isInteger));
  followResident(peer,row,.05);assert.ok(peer.wave>1);assert.ok(dist(o,peer)<.01);
  assert.ok(Math.abs(o.yaw-peer.yaw)<.01);
  for(let i=0;i<104;i++)stepResident(o,.05,[],()=>true);
  assert.equal(o.wave,0);assert.equal(o.face,null);
});
