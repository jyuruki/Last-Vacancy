import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FoldingArches } from '../src/folding-arches.js';
import { PanoramaLift } from '../src/panorama-lift.js';

const v=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);

test('folds require crossing an arch, turn the player, respect occupancy, and let a pursuing resident follow',()=>{
  const room={id:0,w:30,d:24,center:v(),group:new THREE.Group(),districtSeed:18};
  const world={rooms:[room],startingRoom:0,roomAt:()=>room,groundY:()=>0,canMove:()=>true};
  const folds=new FoldingArches(world),[entry,exit]=folds.pairs.get(0);
  const actor={position:v(),velocity:v(2,0,0),yaw:0,health:100};
  const step=(pawn,plane,n)=>pawn.position.copy(plane.center).addScaledVector(plane.normal,n);
  step(actor,entry,-.15);assert.equal(folds.move(actor,actor,[],1),false);
  step(actor,entry,.15);assert.equal(folds.move(actor,actor,[],1.04),true);
  assert.ok(actor.position.distanceTo(exit.center)<1.1);
  assert.ok(Math.abs(Math.abs(actor.yaw)-Math.PI/2)<.001);
  const enemy={position:v(),alive:true,group:new THREE.Group(),path:[]};
  step(enemy,entry,-.25);folds.move(enemy,actor,[enemy],1.9);
  assert.ok(folds.chase(enemy,actor.position,1.95).distanceTo(entry.center)<1.1);
  step(enemy,entry,.10);assert.equal(folds.move(enemy,actor,[enemy],2),false,'cannot emerge on player');
  actor.position.addScaledVector(exit.normal,5);
  step(enemy,entry,-.12);assert.equal(folds.move(enemy,actor,[enemy],2.2),true);
  assert.ok(enemy.position.distanceTo(exit.center)<1.1);
  folds.dispose();assert.equal(room.group.children.length,0);
});

test('one powered panorama car can be called empty, boarded on a second use and ridden back',()=>{
  const rooms=[{id:0,level:0,opened:true,center:v()},{id:1,level:1,opened:true,center:v(0,6,0)}];
  const stops=rooms.map(r=>({type:'transit',roomId:r.id,stationPosition:r.center.clone(),forward:v(0,0,1)}));
  const world={rooms,interactables:stops,canMove:()=>true,roomAt:p=>rooms[p.y>3?1:0]};
  const scene=new THREE.Scene(),lift=new PanoramaLift(scene,world),player={position:v(0,6,1.55),velocity:v(),health:100,power:false};
  assert.match(lift.prompt(stops[1],false),/Restore power/);
  assert.equal(lift.use(stops[1],player,0),null);
  player.power=true;
  assert.match(lift.prompt(stops[1],true),/Call.*L01/);
  assert.equal(lift.use(stops[1],player,1).called,true);
  const before=player.position.clone();lift.update(2.3);
  assert.ok(lift.cabin.position.y>0&&lift.cabin.position.y<6);
  assert.equal(player.position.distanceTo(before),0);
  assert.equal(lift.use(stops[0],player,2),null);
  lift.update(6);assert.match(lift.prompt(stops[1],true),/Ride.*L01/);
  const ride=lift.use(stops[1],player,6.2).ride;
  assert.ok(ride.locksMovement);lift.update(8.6);assert.ok(player.position.y<6);
  lift.update(11);assert.equal(ride.update(),true);assert.ok(ride.delivered);
  assert.ok(player.position.distanceTo(v(0,.06,1.55))<.001);
  assert.match(lift.prompt(stops[0],true),/Ride.*L02/);
  lift.dispose();assert.equal(scene.children.length,0);
});
