import test from 'node:test';
import assert from 'node:assert/strict';
import {stepPlayingFrame} from '../src/frame-timing.js';
import {EnemyDirector} from '../src/enemies.js';
import * as THREE from 'three';

test('10, 15, and 60 Hz rendering each advances real chase time and walking distance', t => {
  for (const fps of [10,15,60]) {
    const world={seed:1,venue:'Motel',canMove:()=>true,groundY:()=>0,
      raycastDistance:(_o,_d,max)=>max,roomAt:()=>({id:0,opened:true})};
    const director=new EnemyDirector(new THREE.Scene(),world,{});
    t.after(()=>director.dispose());
    const player={position:new THREE.Vector3(0,0,100),health:100,velocity:new THREE.Vector3()};
    const enemy=director.spawn('normal',new THREE.Vector3(),{practice:true,mutations:[],wave:10,ordinal:0});
    let time=0;
    const tick=dt=>{
      assert.ok(dt<=.05);
      time+=dt;
      director.update(dt,time,player);
    };
    for(let frame=0;frame<fps;frame++)stepPlayingFrame(1/fps,tick,()=>true);
    const initial=enemy.position.clone();
    for(let frame=0;frame<3*fps;frame++)stepPlayingFrame(1/fps,tick,()=>true);
    assert.ok(Math.abs(time-4)<1e-10,`${fps}fps: ${time} s`);
    assert.ok(Math.abs(enemy.position.distanceTo(initial)-enemy.speed*3)<1e-7);
  }
});

test('a slow frame uses at most four steps and a pause immediately stops subsequent steps', () => {
  const ticks=[];
  stepPlayingFrame(20,dt=>ticks.push(dt),()=>true);
  assert.deepEqual(ticks,[.05,.05,.05,.05]);
  let playing=true, count=0;
  stepPlayingFrame(.2,()=>{count++;playing=false;},()=>playing);
  assert.equal(count,1);
  stepPlayingFrame(.2,()=>count++,()=>playing);
  assert.equal(count,1);
  for(const elapsed of [0,-1,NaN,Infinity])stepPlayingFrame(elapsed,()=>count++,()=>true);
  assert.equal(count,1);
});
