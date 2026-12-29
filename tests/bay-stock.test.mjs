import test from 'node:test';
import assert from 'node:assert/strict';
import {ShelfStock} from '../src/bay/stock-motion.js';
import {rng} from '../src/bay/math.js';

const counter={x:0,y:.532,z:0,w:5.69,h:1.064,d:1.038};
function display(walls=[],impact){
  const s=new ShelfStock(counter,.052,()=>[counter,...walls],impact);
  for(let j=0;j<8;j++)s.add((j-3.5)*.686,0);
  return s;
}
const person={x:-.343,y:.052,z:1.36,vx:0,vz:0};
function pass(s,seconds,hz=60){for(let i=0;i<seconds*hz;i++)s.step(1/hz);}

test('A carton crosses the lip, lands, slows down and returns to its label at both simulation rates',()=>{
  for(const hz of [30,60]){
    const events=[],s=display([],(_,e)=>events.push(e)),b=s.boxes[3];
    assert.equal(s.snapshot(),null);
    assert.equal(s.kick(b,person,true),true);
    assert.equal(s.kick(b,person,true),false);
    pass(s,.5,hz);assert.ok(b.y>s.floor&&b.y<s.surface&&b.z< -1);
    pass(s,1.5,hz);assert.equal(b.y,s.floor);
    assert.ok(b.landed&&b.vx===0&&b.vz===0&&b.z< -2&&b.z> -3);
    assert.deepEqual(events,['brush','land']);
    pass(s,7,hz);assert.ok(b.loose);
    pass(s,1,hz);assert.equal(s.snapshot(),null);
    assert.deepEqual([b.x,b.y,b.z],[b.rest.x,b.rest.y,b.rest.z]);
  }
});

test('Loose stock collides with a second table and can be nudged again on the floor',()=>{
  const wall={...counter,z:-2},s=display([wall]),b=s.boxes[3];
  s.kick(b,person,true);pass(s,2);
  assert.ok(b.z> -1.25&&b.z< -.74&&b.y===s.floor);
  assert.equal(s.kick(b,{...person,z:b.z,x:b.x+1.2},true),true);pass(s,2);
  assert.ok(b.x<b.rest.x-1&&b.y===s.floor);
});

test('Only close, fast, approaching walkers brush boxes. Standing, moving away and absent players leave the shelf alone',()=>{
  const s=display(),a={...person,z:.876};
  for(const p of [a,{...a,vz:4},{...a,vz:-4,away:true},{...a,vz:-4,seat:'first'},{...a,vz:-4,y:3.26}])s.touch(p);
  assert.equal(s.snapshot(),null);
  s.touch({...a,vz:-4});pass(s,.25);assert.ok(s.boxes[3].z< -.5);
  assert.equal(s.kick(s.boxes[4],{...a,x:4},true),false);
});

test('A late visitor receives only active transforms and tracks the reset without a second simulation',()=>{
  const host=display(),guest=display();host.kick(host.boxes[3],person,true);
  pass(host,2);
  const frame=host.snapshot();assert.equal(frame.length,1);
  guest.receive(frame);assert.deepEqual(guest.snapshot(),frame);
  pass(host,8);guest.receive(host.snapshot());assert.equal(guest.snapshot(),null);
  assert.deepEqual(guest.boxes,host.boxes);
});

test('A collision chain never restarts its own timer or leaves a floating box under the table',()=>{
  const random=rng('counter-top');
  for(let i=0;i<300;i++){
    const s=display();
    for(let j=0;j<8;j++){
      const b=s.boxes[Math.floor(random()*8)],f=random()*Math.PI*2;
      s.kick(b,{...person,x:b.x+Math.cos(f),z:b.z+Math.sin(f)},true);pass(s,16/60);
    }
    pass(s,2);
    for(const b of s.boxes){
      assert.ok(b.y===s.floor||b.y===s.surface);
      if(b.y===s.floor)assert.ok(Math.abs(b.x)>counter.w/2+.18||Math.abs(b.z)>counter.d/2+.18);
    }
    pass(s,8);
    assert.equal(s.snapshot(),null);
    for(const b of s.boxes)assert.deepEqual([b.x,b.y,b.z],[b.rest.x,b.rest.y,b.rest.z]);
  }
});
