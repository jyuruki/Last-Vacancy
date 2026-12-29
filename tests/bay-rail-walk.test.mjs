import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {createLine,sampleTrain} from '../src/metro-rail.js';
import {RailWalk,boarding,gatePoint} from '../src/bay/rail-walk.js';
import {RailGuide} from '../src/bay/rail-guide.js';
import {trackSignal,trackedHint} from '../src/bay/dispatch.js';
import {dispose} from '../src/bay/kit.js';

function service(axis='x'){
  const stops=['Willow','Western','Wharf'].map((name,i)=>({
    name,roomId:i,stationId:i,x:axis==='x'?i*528:173,z:axis==='z'?i*528:-4,y:-10.3
  }));
  const line=createLine({axis,stops,id:0,name:'Arc'});
  return {line,stops};
}
test('boarding cues require the right train, side, floor, timing and an actual doorway on either axis',()=>{
  for(const axis of ['x','z'])for(const face of [-1,1]){
    const {line,stops}=service(axis),leg={line,from:1,face};
    const clock=line.arrivals[face>0?1:4]+27;
    const train={line,pose:sampleTrain(line,0,clock)},svc={near:[train],clock};
    assert.ok(train.pose.docked&&train.pose.open===1);
    for(let car=0;car<8;car++)for(const side of [-1,1]){
      const p=gatePoint(line,stops[1],face,car,side);
      assert.equal(boarding(svc,leg,p)?.text,'Walk aboard');
      const wrong=gatePoint(line,stops[1],-face,car,side);
      assert.equal(boarding(svc,leg,wrong),null);
      assert.notEqual(boarding(svc,{...leg,face:-face},wrong)?.text,'Walk aboard');
      const between=gatePoint(line,stops[1],face,car,0);
      assert.equal(boarding(svc,leg,between)?.text,'Find a door');
      assert.equal(boarding(svc,leg,p.clone().setY(p.y-4.72)),null);
      assert.equal(boarding(svc,leg,p.clone().setY(0)),null);
    }
    const p=gatePoint(line,stops[1],face,1,1);
    train.pose.age=8.1;assert.equal(boarding(svc,leg,p).text,'Closing');
    train.pose.age=.58;train.pose.open=.5;assert.equal(boarding(svc,leg,p).text,'Opening');
    train.pose.open=1;train.pose.here=0;assert.notEqual(boarding(svc,leg,p).text,'Walk aboard');
  }
});
test('the walking leg reuses one small geometry and handles an underpass beneath the starting point',()=>{
  const root=new Group(),points=[[6,0,0],[12,-4,0],[12,-4,7],[0,-4,7],[0,-4,0],[0,-4,-7],[6,0,-7]];
  const path=points.map(q=>new Vector3(...q)),p=new Vector3(),goal=path.at(-1);
  let calls=0;
  const walk=new RailWalk({root,n:{physics:{path(){calls++;return path;}},groundY:(x,z,y)=>y}});
  try{
    let step=walk.update('Wharf',goal,p,0);const paint=walk.paint;
    assert.equal(root.children.length,1);assert.ok(paint.visible);
    assert.equal(step.pos,path[0]);
    for(let i=0;i<path.length;i++){
      const from=p.clone(),to=path[i];
      for(let j=1;j<=24;j++){
        p.copy(from).lerp(to,j/24);
        const next=walk.update('Wharf',goal,p,1+i+j/24);
        assert.ok(next.remain<step.remain);
        assert.equal(walk.paint,paint);
        assert.ok(paint.geometry.drawRange.count<=144);
        step=next;
      }
    }
    assert.equal(calls,1);
    assert.equal(step.remain,0);assert.equal(paint.visible,false);
    walk.reset();assert.equal(walk.goal,null);
  }finally{dispose(root);}
});

test('a signal picks a connected station, changes to a platform leg, and yields to a manually pinned stop',()=>{
  const {line,stops}=service('z'),start=stops[0],end=stops[2];
  const root=new Group(),svc={lines:[line],attached:null,near:[],clock:3};
  const world={rooms:stops,metroPlan:{stations:[]},groundY:(x,z,y)=>y,
    physics:{canMove:()=>true,path:(p,q)=>[q]}};
  const position=new Vector3(start.x+12,start.y,start.z);
  const m={metro:svc,health:100,position,t:{},yaw:0};
  const site={n:world,root,room:{id:0,stationId:0},travel:{}};
  const run={world,site,local:m,g:{p:{yaw:0}}};
  const guide=site.travel.guide=new RailGuide(run);
  const power={roomId:2,pos:new Vector3(end.x,end.y,end.z),type:'power'};
  try{
    trackSignal(run,power);guide.walkStep();
    assert.equal(guide.target(),end);
    assert.equal(guide.leg.platform,1);
    assert.ok(guide.walk.paint.visible);
    assert.match(trackedHint(run),/Arc P1/);
    assert.ok(!position.equals(guide.walk.goal));assert.equal(site.room.id,0);

    const wrong=gatePoint(line,start,-1,4,1);position.copy(wrong);
    svc.near=[{line,pose:{docked:true,face:-1,here:0,open:1,age:3}}];svc.clock++;
    guide.walkStep();assert.doesNotMatch(trackedHint(run),/Walk aboard/);
    position.copy(gatePoint(line,start,1,1,-1));svc.near[0].pose.face=1;
    guide.walkStep();assert.match(trackedHint(run),/Walk aboard/);
    assert.equal(guide.walk.paint.visible,false);

    svc.attached=svc.near[0];svc.attached.pose.here=2;guide.walkStep();
    assert.match(trackedHint(run),/Get off at Wharf/);
    svc.attached=null;position.copy(power.pos);position.z-=7;
    site.room={id:2,stationId:2};guide.walkStep();
    assert.match(trackedHint(run),/Mains power/);assert.ok(guide.walk.paint.visible);

    guide.pin(start);guide.walkStep();
    assert.equal(run.tracked,null);assert.equal(guide.target(),start);
    assert.match(guide.hint(),/Arc P2/);
    trackSignal(run,power);guide.walkStep();
    assert.equal(guide.chosen,null);assert.equal(guide.target(),end);
    m.power=true;assert.equal(trackedHint(run),'');guide.walkStep();
    assert.equal(guide.walk.paint.visible,false);assert.equal(guide.target(),null);
  }finally{dispose(root);}
});

test('a ride past intermediate stations never asks the rider to change to the same line',()=>{
  const {line,stops}=service('z');
  const svc={lines:[line],attached:null,near:[],clock:3};
  const world={rooms:stops,metroPlan:{stations:[]},groundY:(x,z,y)=>y,
    physics:{canMove:()=>true,path:(p,q)=>[q]}};
  const site={n:world,root:new Group(),room:{id:0,stationId:0}};
  const m={metro:svc,position:gatePoint(line,stops[0],1,2,1),health:100};
  const guide=new RailGuide({world,site,local:m});
  try{
    guide.pin(stops[2]);guide.walkStep();
    assert.equal(guide.status(),'Arc P1 → Wharf');
    assert.equal(guide.legs.length,1);
    svc.attached={line,pose:{docked:true,face:1,here:0}};
    assert.equal(guide.status(),'Wharf · 2 stops');
    svc.attached.pose.docked=false;svc.attached.pose.next=1;
    assert.equal(guide.status(),'Wharf · 2 stops');
    svc.attached.pose={docked:true,face:-1,here:2};
    guide.pin(stops[0]);assert.equal(guide.status(),'Willow · 2 stops');
  }finally{dispose(site.root);}
});
