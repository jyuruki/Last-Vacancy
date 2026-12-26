import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {FoldingArches} from '../src/folding-arches.js';
import {nativePosition} from '../src/native-collision.js';
import {FieldTravel} from '../src/bay/field-travel.js';
import {towerPairs} from '../src/bay/field-art.js';
import {fixture} from './support/bay-site.mjs';

function prepare(t,venue,seed){
  const f=fixture(t,venue,true,seed),{run,local,site,g,n}=f;
  run.time=2;run.myId=local.id;run.director=local.director;
  g.ui={flash(){}};g.net={actors:new Map(),actor(id){return this.actors.get(id);},announce(){}};g.p={};g.tell=()=>{};
  const travel=f.travel=site.travel=new FieldTravel(site);
  f.open();
  const guest=f.guest={...local,id:'friend',position:local.position.clone(),velocity:new Vector3()};
  const actor=f.actor={id:guest.id};g.net.actors.set(guest.id,actor);
  run.members.set(guest.id,guest);n.update(1,3,local.position);
  return f;
}
test('boarded mirror retains the approved destination through a bell, and neither the traveler nor a second actor can re-trigger during reset',t=>{
  const {run,travel,guest,actor,n,local}=prepare(t,'Inbetween');
  const mirror=travel.mirrors[0],destination=mirror.destination;
  assert.match(travel.prompt(mirror,guest),/Mirror \d+ → \d+ · /);
  guest.position.copy(mirror.pos);local.position.copy(mirror.pos);
  assert.ok(travel.board(mirror,guest).ok);
  assert.equal(travel.board(mirror,local).ok,false);
  const ticket=travel.snapshot().trips[0];assert.equal(ticket.to,destination.id);
  n.shiftMirrors(3);assert.notEqual(mirror.destination,destination);
  run.time+=.7;travel.step(.7);
  assert.equal(n.roomAt(guest.position).id,destination.roomId);assert.ok(!guest.transit);
  assert.equal(n.mirrorTransit.destination,destination);
  assert.equal(actor.x,guest.position.x);assert.equal(actor.z,guest.position.z);
  const stale={...mirror.pos,space:'survival'};assert.ok(travel.anchor(actor,stale));
  assert.equal(stale.x,guest.position.x);
  assert.ok(travel.anchor(actor,{...guest.position,space:'survival'}));
  assert.equal(travel.anchor(actor,stale),false);
  assert.equal(travel.board(mirror,local).ok,false);
  local.time=run.time=11;
  assert.ok(travel.board(mirror,local).ok);
  const from=local.position.clone();
  run.director.enemies=[{alive:true,position:mirror.destination.pos.clone()},{alive:true,
    position:mirror.destination.pos.clone().addScaledVector(mirror.destination.forward,3.1)}];
  run.time+=1;travel.step(1);
  assert.ok(!local.transit);
  assert.ok(local.position.distanceTo(from)<.01,'a blocked destination returns to the boarding spot');
});
test('a host repeats the actual arch crossing before accepting a guest skip, with bounds, crowding and cooldown',t=>{
  const {run,n,guest,travel}=prepare(t,'Inbetween');
  const arches=n.folds=new FoldingArches(n);t.after(()=>arches.dispose());
  const [entry,exit]=arches.pairs.get(n.startingRoom);
  const from=entry.center.clone().addScaledVector(entry.normal,-.066);
  const to=entry.center.clone().addScaledVector(entry.normal,.022);
  const fold={a:from.toArray(),b:to.toArray()},out=exit.center.clone().addScaledVector(exit.normal,1.016);
  const check=(a=from,p=out)=>travel.checkFold(guest,a,p,fold);
  assert.ok(!check(exit.center));assert.ok(!check(from,from));
  assert.ok(!travel.checkFold(guest,from,out,{a:[null,2,3],b:to.toArray()}));
  run.director.enemies=[{alive:true,position:out}];
  assert.ok(!check());run.director.enemies=[];
  assert.ok(check());assert.equal(arches.recent.room,n.startingRoom);
  assert.ok(!check());run.time+=1.1;assert.ok(check());
});
test('the reserve carries multiple riders, releases both trolleys and lets them return from the actual opposite sockets',t=>{
  const {run,n,local,guest,actor,site,travel}=prepare(t,'Nature','6789124');
  assert.equal(n.nativeData.ziplines.length,6);
  const signs=n.nativeData.texts.filter(a=>a.text==='RESCUE LINE');
  assert.equal(signs.length,12);assert.ok(signs.every(a=>a.height>11));
  assert.equal(n.nativeData.trailBins.count,n.physics.triangleCount);
  const trees=n.mobileView.trails.filter(m=>m.userData.nativeSource.tag==='TimberlineFoliage');
  assert.ok(trees.length>10);
  for(const mesh of trees){
    const raw=mesh.userData.nativeSource;
    const {positionArray,trailOrigin,farIndex,trailCells,indexArray}=raw;
    assert.ok(positionArray instanceof Int16Array);assert.ok(trailOrigin.step<.019);
    assert.ok(farIndex.length<indexArray.length*.45);
    assert.ok(farIndex.every(i=>i<positionArray.length/3));
    const p=new Vector3();
    for(const c of trailCells){
      for(let i=c.start;i<c.end;i+=19){
        p.fromArray(positionArray,indexArray[i]*3).applyMatrix4(mesh.matrix);
        assert.ok(p.x>=c.ax&&p.x<=c.bx&&p.y>=c.ay&&p.y<=c.by&&p.z>=c.az&&p.z<=c.bz);
      }
    }
  }
  const towers=towerPairs(n.nativeData);assert.ok(towers.length>12);
  for(const tower of towers){
    assert.ok(tower.left[1].y>tower.left[0].y+2.4);
    assert.ok(tower.left[1].distanceTo(tower.right[1])<1.31);
  }
  for(const j of [0,1]){
    const i=site.byId.get('zipline-4-'+j);
    guest.time=local.time=run.time;
    if(!j){guest.position.copy(i.pos);local.position.copy(i.pos);}
    assert.ok(travel.board(i,guest).ok);assert.ok(travel.board(i,local).ok);
    assert.equal(travel.snapshot().trips.length,2);
    const cart=local.transit,other=guest.transit,delta=cart.duration*.5;
    const away={x:0,y:0,z:0,space:'survival'};
    run.time+=delta;travel.step(delta);
    assert.ok(travel.anchor(actor,away));assert.equal(away.x,guest.position.x);
    assert.ok(guest.position.distanceTo(local.position)<.1);
    assert.ok(guest.position.distanceTo(i.pos)>25);
    assert.equal(travel.pose(guest.id).hands[0][1],1.775);
    run.time+=delta+.031;travel.step(delta);
    const dest=nativePosition(i.zipline.feet[1-j]);
    assert.ok(dest.distanceTo(guest.position)<.073);
    assert.ok(dest.distanceTo(local.position)<.073);
    assert.equal(travel.rides.size,0);
    assert.equal(cart.trolley.parent,null);assert.equal(other.trolley.parent,null);
  }
  const start=site.byId.get('zipline-4-0');assert.ok(travel.board(start,guest).ok);
  const last=guest.transit;travel.leave(guest.id);
  assert.equal(last.trolley.parent,null);assert.equal(guest.transit,null);
});
