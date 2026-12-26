import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {MetroService} from '../src/metro-service.js';
import {carCenter,RAIL,sampleTrain,gangwayCenter} from '../src/metro-rail.js';
import {CrewRail,coachPoint,worldPoint} from '../src/bay/crew-rail.js';
import {DistrictView} from '../src/bay/district-view.js';
import {CommuterFleet} from '../src/bay/metro-cars.js';

function fixture(axis='z',face=1,boardAt=1){
  const world={metroPlan:{lines:[{id:0,name:'Nami',axis,stops:['Sango','Uji','Harbor'].map((name,i)=>({
    name,stationId:i,roomId:i+1,x:axis==='x'?525*i:40,z:axis==='z'?525*i:40,y:-20.6
  }))}]},spawn:new Vector3(40,-20.6,40),canMove(){return true;},groundY(){return -20.6;}};
  const local={id:'bean',position:new Vector3(-75,0,85),time:26};
  const other={id:'tea'},member={id:other.id,position:new Vector3()};
  const events=[];
  const run={g:{net:{actors:new Map([[other.id,other]])}},myId:local.id,local,
    signal:(data,to)=>events.push({data,to}),members:new Map([[local.id,local],[other.id,member]])};
  const svc=local.metro=new MetroService(world,null,local),t=svc.trains[0];
  const at=24+t.line.arrivals[face>0?boardAt:t.line.calls.length-1-boardAt]+2;
  const u=carCenter(0)-RAIL.doorCenter;
  svc.update(at);
  worldPoint(t,{u,v:2*face,h:0},other);
  const rail=new CrewRail(run);
  const tick=(time,dt=1/60)=>{svc.update(time);rail.step(dt);};
  const input=(u,v,h=0,clock=svc.clock,train=t)=>{
    const next=worldPoint(train,{u,v,h},{},sampleTrain(train.line,train.ordinal,clock));
    rail.anchor(other,next,{rail:[train.id,clock,u,v,h]});Object.assign(other,next);
  };
  const board=()=>input(u,face*1.38);
  return {local,other,member,run,svc,t,rail,at,u,board,tick,input,events};
}
const near=(value,expected,eps=.0001)=>assert.ok(Math.abs(value-expected)<eps,value+' mismatched '+expected);
test('Terminal Zero keeps guests anchored to a local step across both axes, platform sides and all seven gangways',()=>{
  for(const axis of ['x','z'])for(const face of [1,-1]){
    const {rail,other,member,t,svc,at,u,board,tick,input,events}=fixture(axis,face);
    board();
    assert.equal(member.coach,t.id);assert.equal(rail.riders.size,1);
    tick(at+.15);input(u,.1*face);
    const doors=new Set(),last=carCenter(7)+RAIL.doorCenter;
    for(let i=1;i<=275;i++){
      const time=at+.15+i/15;
      tick(time,1/15);
      input(u+(last-u)*i/275,.1*face,0,time-.086);
      const pos=coachPoint(t,other);
      near(pos.u,u+(last-u)*i/275);
      near(pos.v,.1*face);
      for(let j=0;j<t.holds.length;j++)if(t.holds[j]>time)doors.add(j);
      near(rail.position(other.id).y,t.pose.y);
    }
    assert.deepEqual([...doors],[0,1,2,3,4,5,6]);assert.equal(events.length,0);
    assert.equal(t.pose.docked,false);
    const next=24+t.line.arrivals[face>0?2:5]+2;
    tick(next);
    assert.equal(t.pose.open,1);
    input(last,face*1.15);tick(next+.09);
    const step=worldPoint(t,{u:last,v:face*1.73,h:0});
    assert.equal(rail.anchor(other,step),true);
    Object.assign(other,step);
    assert.equal(rail.riders.size,0);assert.equal(member.coach,null);
    tick(next+22);near(other.x,step.x);near(other.z,step.z);
    assert.equal(events.length,0);svc.dispose();
  }
});
test('Both host and observer open a gangway for a distant guest, independent of their own positions',()=>{
  const a=fixture(),b=fixture();
  a.board();a.tick(a.at+.32);a.input(a.u,0);
  a.tick(a.at+1.4);a.input(gangwayCenter(0),0);
  b.tick(a.svc.clock);b.rail.read(a.rail.snapshot());
  assert.equal(b.rail.riders.get('tea').train,b.t);
  assert.ok(b.t.holds[0]>b.svc.clock);
  a.rail.leave('tea');b.rail.read(a.rail.snapshot());
  assert.equal(b.rail.position('tea'),undefined);
});
test('The host rejects jumping between cars, submitting a foreign service clock and exiting on the wrong side',()=>{
  const {rail,at,tick,input,t,u,other,events,board}=fixture();
  input(u,-1.35);assert.equal(rail.riders.size,0);
  input(u,1,0,at+3);assert.equal(rail.riders.size,0);
  input(u,1,0,at,t.line.fleet>1?rail.trains.get('0-1'):t);assert.equal(rail.riders.size,0);
  board();assert.equal(rail.riders.size,1);
  tick(at+.2);input(u,.115);
  tick(at+.4);input(carCenter(7),.1);near(coachPoint(t,other).u,u);
  tick(at+.83);input(u,-1.34);near(coachPoint(t,other).v,.115);
  tick(at+13);
  const jump=worldPoint(t,{u,v:2.3,h:0});
  rail.anchor(other,jump);near(coachPoint(t,jump).v,.115);
  assert.ok(events.length>=3);assert.equal(rail.riders.size,1);
  for(const {data,to} of events){assert.equal(data.kind,'arrive');assert.equal(to,other.id);}
  rail.leave(other.id);input(u,1.26);assert.equal(rail.riders.size,0);
});
test('Re-entry chooses a walkable berth beside a rider, including a crossing to the return track',()=>{
  const a=fixture('x',1,2),b=fixture('x',1,2);
  a.local.position.set(a.t.pose.x+carCenter(5),a.t.pose.y,a.t.pose.z);
  a.tick(a.at+.01);
  assert.equal(a.rail.local().train.id,'0-0');
  a.tick(a.at+18);
  assert.ok(a.t.pose.turning&&!a.t.pose.docked);
  const landing=a.rail.arrive(a.local,a.other.id);
  assert.ok(landing.rail);assert.ok(Math.abs(landing.x-a.local.position.x)>1.2);
  const current=b.rail.relocate(landing);
  b.local.position.copy(current);
  assert.equal(b.svc.attached.id,a.t.id);
  assert.equal(b.svc.rider,a.t.id);
  for(const dt of [19,23,26,30]){
    a.tick(a.at+dt);b.tick(a.at+dt);
    near(b.local.position.x,a.other.x);near(b.local.position.z,a.other.z);
  }
  assert.equal(a.t.pose.face,-1);
  a.rail.dispose();a.svc.dispose();b.svc.dispose();
});
test('Mobile train art reuses one batch of rails and filters trains a floor away',()=>{
  const scene=new Scene(),fleet=new CommuterFleet(scene),a=fixture(),b=fixture();
  b.t.pose.y+=10.3;
  a.t.distance=b.t.distance=1;
  const p={x:a.t.pose.x,y:a.t.pose.y,z:a.t.pose.z};
  fleet.render([a.t,b.t],p);
  assert.equal(fleet.models.length,1);assert.equal(fleet.models[0].rails.count,3);
  assert.ok(fleet.geometry.rails.index.count<14000);
  assert.equal(fleet.models[0].group.children[0].count,8);
  p.y=b.t.pose.y;fleet.render([b.t,a.t],p);
  assert.equal(fleet.models.length,1);assert.equal(fleet.models[0].train,b.t);
  fleet.dispose();assert.equal(scene.children.length,0);
});
test('Underground survey culls the city alone, without dropping A1, approach walls or elevated scenery',()=>{
  const view=new DistrictView({nativeData:{city:{exits:[{door:[13000,0,0]}]}},_occluders:[]});
  const city={box:{min:{x:-311,y:8,z:-700},max:{x:111,y:111,z:785}},object:{name:'PC39/City/Backdrop'}};
  const tunnel={box:{min:{x:-35,y:-22,z:-8},max:{x:99,y:-17,z:65}},object:{name:'Tunnel'}};
  const stair={box:{min:{x:-10,y:-12,z:-2},max:{x:76,y:2,z:32}},object:{name:'Access'}};
  view.prepare({x:0,y:-19,z:0});assert.ok(view.show(stair)&&view.show(tunnel));assert.ok(!view.show(city));
  view.prepare({x:0,y:1.53,z:0});assert.ok(!view.show(city));
  view.prepare({x:121,y:1.53,z:0});assert.ok(view.show(city));
  view.prepare({x:27,y:29.5,z:0});assert.ok(view.show(city)&&!view.show(tunnel));
});

import {route,routeStatus} from '../src/bay/rail-guide.js';

test('Timetable directions choose physical platforms and a change, even with a wrong-way train',()=>{
  const stops=['Ash','Briar','Cedar','Dawn','Eider','Ferry','Gull','Heron'].map((name,i)=>({name,stationId:i,roomId:i+16,x:i*65,z:0,y:-10.3}));
  const join=(name,id,...ids)=>({name,id,axis:'x',stops:ids.map(i=>stops[i])});
  const lines=[join('West',0,0,1,2),join('East',1,3,4,5),join('Vale',2,6,1,4,7)];
  for(const a of stops)for(const b of stops){
    const hops=route(lines,a.stationId,b.stationId);
    let last=a;
    for(const leg of hops){
      assert.equal(last.stationId,leg.line.stops[leg.from].stationId);
      assert.equal(leg.face,Math.sign(leg.to-leg.from));last=leg.stop;
    }
    assert.equal(last,b);
  }
  const journey=route(lines,3,0);
  assert.deepEqual(journey.map(q=>q.platform),[3,6,2]);
  const s={lines,attached:null},here={id:19};
  assert.equal(routeStatus(s,here,stops[3],stops[0]),'East P3 → Eider · Change to Vale');
  const train=s.attached={line:lines[1],pose:{docked:false,here:0,next:1,face:1}};
  assert.equal(routeStatus(s,here,stops[3],stops[0]),'Change at Eider · Vale P6');
  train.pose={docked:true,here:1,next:2,face:1};
  assert.equal(routeStatus(s,here,stops[4],stops[3]),'Cross to P4 → Dawn');
  train.pose={docked:true,here:2,next:2,face:1,turning:true};
  assert.match(routeStatus(s,here,stops[5],stops[3]),/^Stay aboard/);
  train.pose={docked:true,here:0,next:0,face:-1,turning:true};
  assert.equal(routeStatus(s,here,stops[3],stops[3]),'Get off at Dawn');
});
