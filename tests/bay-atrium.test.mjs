import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {fixture} from './support/bay-site.mjs';
import {FieldTravel} from '../src/bay/field-travel.js';
import {atrium} from '../src/bay/atrium-plan.js';

const levelCount=new Map([['6789123',4],['2503',5],['9',4],['12345678',5]]);
function checkPath(n,points,dz=0,r=.32){
  assert.ok(points.length>1);
  let ground=points[0].y;
  for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j],l=Math.ceil(a.distanceTo(b)/.153);
    for(let k=0;k<=l;k++){
      const p=a.clone().lerp(b,k/l);p.z+=dz;
      ground=n.groundY(p.x,p.z,ground);
      assert.ok(Math.abs(p.y-ground)<.18&&n.canMove(p.x,p.z,ground,r,1.78),'blocked at '+p.toArray());
    }
  }
}
test('Sky Court extends both tower sizes, with two-way fire stairs, guarded drops and a walking route to every stop',t=>{
  for(const [seed,levels] of levelCount){
    const {n,open}=fixture(t,'Vertigo',true,seed);
    const floors=n.gallery.floors;
    assert.equal(floors.length,levels);
    assert.ok(floors.every(f=>!n.rooms[f.id].opened));
    const first=floors[0];
    assert.ok(!n.canMove(first.x,atrium.south-1,first.y));
    open();let previous=null;
    for(const f of floors){
      const inner=new Vector3(f.x,f.y,atrium.south+1.72),exit=new Vector3(f.x,f.y,atrium.south-1.655);
      checkPath(n,[inner,exit]);checkPath(n,[exit,inner]);
      const lift=n.interactables.find(i=>i.type==='transit'&&i.roomId===f.id);
      assert.equal(lift.pos.x,atrium.x);
      assert.ok(n.path(n.spawn,lift.pos).length>0);
      assert.ok(!n.canMove(atrium.x,atrium.far,f.y,.3),'cannot jump into an empty shaft');
      assert.ok(!n.canMove(atrium.x,atrium.near,f.y,.3),'rail stops a step into the void');
      checkPath(n,[exit,...n.path(exit,lift.pos)],0,.292);
      if(previous)checkPath(n,[previous,...n.path(previous,lift.pos)],0,.286);
      previous=lift.pos;
    }
    for(const flight of n.doors.filter(d=>d.atriumFlight)){
      // Include sub-step speeds near the crest where a thin crack can
      // strand a walker even if a sprint happens to clear the gap.
      for(const p of flight.path.slice(1,-1))for(let i=-80;i<=80;i++){
        const x=p.x+i/1000,y=n.groundY(x,p.z,p.y);
        assert.ok(Math.abs(y-p.y)<.04&&n.canMove(x,p.z,y,.28));
      }
      for(const dz of [0,.71,-.71]){
        checkPath(n,flight.path,dz);checkPath(n,flight.path.slice().reverse(),dz);
      }
    }
  }
});
function tower(t){
  const f=fixture(t,'Vertigo',true,'2503'),{run,g,site,local}=f;
  f.open();run.time=2;run.myId=local.id;
  g.ui={flash(){}};g.net={actors:new Map(),actor(id){return this.actors.get(id);},announce(){}};
  g.p={yaw:Math.PI,pitch:0};g.tell=()=>{};
  const travel=f.travel=site.travel=new FieldTravel(site);
  for(let i=1;i<=3;i++){
    const guest={...local,id:'guest'+i,position:local.position.clone(),velocity:new Vector3()};
    g.net.actors.set(guest.id,{id:guest.id,yaw:Math.PI});run.members.set(guest.id,guest);
  }
  const at=floor=>{for(const a of run.members.values())a.position.copy(local.lift.levels[floor].item.pos);};
  const tick=time=>{run.time=time;for(const a of run.members.values())a.time=time;travel.step(1/60);};
  return {...f,team:[...run.members.values()],lift:local.lift,at,tick};
}
test('the powered car answers a call, boards four distinct passengers, locks out conflicting calls then releases all on one floor',t=>{
  const {n,team,travel,lift,at,tick}=tower(t);
  const start=lift.levels[1],dest=lift.levels[4];
  at(1);
  assert.equal(travel.board(start.item,team[0],{call:true}).ok,false);
  for(const a of team)a.power=true;
  tick(3);
  assert.equal(travel.board(start.item,team[1],{call:true}).ok,true);
  assert.ok(!travel.board(start.item,team[2],{floor:3}).ok);
  assert.ok(!lift.motion.crew&&!travel.rides.size);
  tick(lift.motion.until+.02);
  assert.equal(lift.docked,start);assert.equal(lift.openness(start,8),1);
  assert.ok(!travel.board(start.item,team[0],{floor:1}).ok);
  assert.ok(!travel.board(start.item,team[0],{floor:5}).ok);
  assert.ok(travel.board(start.item,team[1],{floor:4}).ok);
  assert.ok(!travel.board(start.item,team[2],{floor:2}).ok);
  for(const a of [team[0],team[2],team[3]])assert.ok(travel.board(start.item,a,{floor:4}).ok);
  const trip=lift.motion;
  assert.deepEqual([...travel.rides.values()].map(a=>a.ticket.slot),[0,1,2,3]);
  const mid=(trip.depart+trip.arrive)/2;tick(mid);
  assert.ok(lift.levels.every(s=>lift.openness(s,mid)===0));
  assert.ok(Math.abs(lift.height-(start.y+dest.y)*.5)<.001);
  assert.ok(team.every(a=>Math.abs(a.position.y-lift.height)<.05&&a.transit.riding));
  const separated=()=>team.every(a=>team.every(b=>a===b||a.position.distanceTo(b.position)>.64));
  assert.ok(separated());
  tick(trip.until+.01);
  assert.equal(lift.docked,dest);assert.equal(travel.rides.size,0);
  assert.ok(team.every(a=>!a.transit&&n.roomAt(a.position)?.id===dest.item.roomId));
  assert.ok(separated());
});
test('a passenger dropped in midair frees the seat and the motion still completes',t=>{
  const {team,travel,lift,at,tick}=tower(t);
  at(0);for(const a of team)a.power=true;
  const stop=lift.levels[0];
  tick(5);
  assert.ok(travel.board(stop.item,team[1],{floor:2}).ok);
  const s=lift.motion;
  tick(s.depart+.73);assert.ok(!travel.board(stop.item,team[2],{floor:2}).ok);
  travel.leave(team[1].id);assert.equal(travel.rides.size,0);
  tick(s.until+.1);
  assert.equal(lift.docked,lift.levels[2]);
  assert.ok(travel.board(stop.item,team[0],{call:true}).ok);
});
