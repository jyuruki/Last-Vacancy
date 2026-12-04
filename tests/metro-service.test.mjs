import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VRRig } from '../src/vr-rig.js';
import { MetroService } from '../src/metro-service.js';
import { RAIL, carCenter, createLine, sampleTrain, scheduledArrival } from '../src/metro-rail.js';

function plan(axis='x') {
  return {version:38,lines:[{id:0,name:'Nami',axis,stops:['Sango','Kasumi','Kusunoki'].map((name,i)=>({
    name,stationId:i,roomId:i+1,x:axis==='x'?220*i:0,z:axis==='z'?220*i:0,y:-10.3
  }))}]};
}
const close=(a,b,epsilon=.00001)=>assert.ok(Math.abs(a-b)<epsilon,'expected '+a+' to equal '+b);
function setup(options={}) {
  const source=plan(options.axis);
  const world={metroPlan:source,spawn:new THREE.Vector3(0,-10.3,0),canMove(){return true;},groundY(x,z){
    const side=this.metroPlan.lines[0].axis==='z'?-x:z;
    return Math.abs(side)>=3.26?-10.3:-11.8;
  }};
  const game={position:new THREE.Vector3(carCenter(0)-RAIL.doorCenter,-10.3,4.1),grounded:true,vertical:0,
    time:options.time??26};
  if (options.position) game.position.copy(options.position);
  const service=new MetroService(world,options.scene??null,game);
  const tick=(clock)=>{game.time=clock;service.update(clock);};
  const step=(x,z)=>{
    const floor=world.groundY(x,z,game.position.y);
    if (Math.abs(floor-game.position.y)>.45 || !world.canMove(x,z,floor,.32,1.76)) return false;
    game.position.set(x,floor,z);
    tick(game.time+.01);
    return true;
  };
  return {world,game,service,tick,step};
}

// Use the actual VR room-scale capsule stepping code to cross the lip of the
// platform. Smooth locomotion and touch consult the same world collision API.
function physicalStep(run,dx,dz) {
  const rig={displacement:new THREE.Vector3(dx,0,dz),inputs:{crouch:false}};
  VRRig.prototype.moveRoomScale.call(rig,run.game.position,run.world,run.game);
  run.tick(run.game.time+.01);
}

test('two-track timetable preserves headways, face-specific arrivals and terminal crossovers at wrap',()=>{
  for (const axis of ['x','z']) {
    const source=plan(axis).lines[0], line=createLine(source,source.stops[0]);
    assert.deepEqual(line.calls,[0,1,2,2,1,0]);
    close(line.fleet*line.interval,line.cycle);
    assert.equal(scheduledArrival(line,0,1,0),24);
    for (let i=0;i<line.calls.length;i++) {
      const callTime=24+line.arrivals[i], p=sampleTrain(line,0,callTime+2);
      const here=line.stops[line.calls[i]];
      assert.equal(p.docked,true); assert.equal(p.open,1);
      assert.equal(scheduledArrival(line,line.calls[i],p.face,callTime+2),0);
      close(axis==='x'?p.z:-p.x,RAIL.trackOffset*p.face);
      close(p[axis],here[axis]); close(p.y,here.y);
    }
    const hiTime=24+line.arrivals[2];
    const turn=sampleTrain(line,0,hiTime+20);
    assert.equal(turn.turning,true); assert.equal(turn.docked,false);
    close(turn[axis],440+162); close(axis==='x'?turn.z:turn.x,0);
    const other=sampleTrain(line,0,hiTime+32);
    assert.equal(other.face,-1); close(other[axis],440); assert.equal(other.open,1);
    const lowTime=24+line.arrivals[5];
    close(sampleTrain(line,0,lowTime+20)[axis],-162);
    close(sampleTrain(line,0,lowTime+32)[axis],0);
    for (let i=0;i<line.fleet;i++) {
      const p=sampleTrain(line,i,137.6), q=sampleTrain(line,0,137.6+i*line.interval);
      close(p.x,q.x); close(p.z,q.z); close(p.y,q.y);
    }
  }
});

test('room-scale player boards through an open train door, visits all eight coaches, and alights at a different station',()=>{
  const run=setup(), {world,game,service,tick,step}=run;
  assert.match(service.description(game.position),/Doors open/);
  physicalStep(run,0,-.85); physicalStep(run,0,-.85); physicalStep(run,0,-.68);
  assert.equal(service.rider,'0-0');
  const train=service.attached, line=train.line;
  close(game.position.z,train.pose.z);
  assert.equal(world.canMove(game.position.x,game.position.z,game.position.y,.32,2.3),false);
  // Simulate ordinary forward motion at 4 m/s, including proximity-operated
  // doors between cars while the train is moving.
  const visited=new Set();
  for (let i=0;i<850;i++) {
    const onboard=service.description(game.position).match(/Car (\d+) \/ 8/);
    assert.ok(onboard); visited.add(Number(onboard[1]));
    const local=game.position.x-train.pose.x;
    if (local>=carCenter(7)-RAIL.doorCenter) break;
    step(game.position.x+Math.min(.125,carCenter(7)-RAIL.doorCenter-local),game.position.z);
    tick(game.time+.025);
  }
  assert.deepEqual([...visited],[1,2,3,4,5,6,7,8]);
  const nextCall=24+line.arrivals[2]+2;
  assert.ok(game.time<nextCall);
  tick(nextCall);
  close(train.pose.x,440); assert.equal(train.pose.open,1);
  const savedPosition=game.position.clone(), restored=setup({time:game.time,position:savedPosition});
  assert.equal(restored.service.rider,service.rider);
  close(restored.game.position.x,game.position.x);
  restored.service.dispose();
  // The track-facing opposite wall remains shut, even during this stop.
  assert.equal(world.canMove(game.position.x,train.pose.z-RAIL.halfWidth,game.position.y,.32,1.76),false);
  physicalStep(run,0,.8); physicalStep(run,0,.8); physicalStep(run,0,.8);
  assert.equal(service.rider,null);
  const exited=game.position.clone(); tick(nextCall+18);
  close(game.position.x,exited.x); close(game.position.z,exited.z);
  service.dispose();
});

test('terminal-pocket crossover carries an onboard rider to the other face; closed doors block exit',()=>{
  const source=plan('z').lines[0], line=createLine(source,source.stops[0]);
  const time=24+line.arrivals[2]+2, at=sampleTrain(line,0,time);
  const p=new THREE.Vector3(at.x,at.y,at.z+carCenter(3)+RAIL.doorCenter);
  const {game,world,service,tick}=setup({time,position:p,axis:'z'});
  assert.equal(service.rider,'0-0');
  tick(time+12);
  assert.equal(service.attached.pose.open,0);
  assert.equal(world.canMove(service.attached.pose.x-RAIL.halfWidth,game.position.z,game.position.y,.32,1.76),false);
  tick(time+18); close(game.position.x,0);
  tick(time+30);
  assert.equal(service.attached.pose.face,-1);
  close(game.position.x,RAIL.trackOffset);
  close(game.position.z,440+carCenter(3)+RAIL.doorCenter);
  physicalStep({game,world,tick},.8,0); physicalStep({game,world,tick},.8,0); physicalStep({game,world,tick},.8,0);
  assert.equal(service.rider,null);
  service.dispose();
});

test('rendered consist uses eight car bodies and only opens the platform doors, then releases scene and collision hooks',()=>{
  const scene=new THREE.Scene(), run=setup({scene}), {service,world}=run;
  const model=service.fleet.models.find(m=>m.train.id==='0-0');
  assert.ok(model?.group.visible);
  assert.equal(model.group.children[0].count,8);
  assert.ok(model.leaves.filter(l=>l.side===1).every(l=>Math.abs(l.mesh.position.x)>1));
  assert.ok(model.leaves.filter(l=>l.side===-1).every(l=>l.mesh.position.x===0));
  assert.equal(model.gates[0].mesh.count,7);
  const nativeFloor=service.baseFloor, nativeMove=service.baseMove;
  service.dispose();
  assert.equal(scene.children.length,0);
  assert.equal(world.canMove,nativeMove); assert.equal(world.groundY,nativeFloor);
});

test('train rendering starts in a headset browser without Array.prototype.at',()=>{
  const original=Array.prototype.at;
  let service;
  try{
    Array.prototype.at=undefined;
    const scene=new THREE.Scene();
    ({service}=setup({scene}));
    assert.ok(service.fleet.models.some(model=>model.group.visible));
  }finally{
    Array.prototype.at=original;
    service?.dispose();
  }
});
