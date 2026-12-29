import test from 'node:test';
import assert from 'node:assert/strict';
import {Input} from '../src/bay/input.js';
import {CabinetPlayer} from '../src/bay/pixel/play.js';
import {start,decode,advance} from '../src/bay/pixel/core.js';
import {signal} from '../src/bay/pixel/signal.js';
import {bank} from '../src/bay/pixel/bank.js';
import {moonHopper as moon} from '../src/bay/pixel/moon.js';

function rig(spec){
  const g={s:{arcade:{bests:{}}},opt:{}},r=start(spec,83);
  const input=g.input=Object.assign(Object.create(Input.prototype),{g,pointers:new Map(),keys:new Set(),held:new Map()});
  const a=g.activity=new CabinetPlayer({g},{r});
  g.pointer=(...args)=>a.pointer(...args);g.action=(...args)=>a.act(...args);
  a.stage={getBoundingClientRect:()=>({left:0,top:0,width:960,height:540})};
  const press=(id,x=850,y=426,button=true)=>{
    const p={x,y,x0:x,y0:y,max:0,at:performance.now(),type:button?'button':'work'};
    input.pointers.set(id,p);
    if(button){p.action='main';input.press('main',id,p.at);}
    else a.pointer('down',p,{timeStamp:p.at});
  };
  const lift=(id,x,y,cancel=false)=>input.up({pointerId:id,clientX:x,clientY:y,timeStamp:performance.now(),preventDefault(){}},cancel);
  const tick=()=>advance(spec,r,decode(a.sample({x:0,y:0})));
  return {press,lift,tick,r,input,a};
}

test.before(()=>{globalThis.document={};globalThis.innerWidth=960;});
test.after(()=>{delete globalThis.document;delete globalThis.innerWidth;});
test('Signal Range keeps the final aim between frames and never shoots from the ignored second finger',()=>{
  const {press,lift,tick,r}=rig(signal);
  press(1);press(2);lift(2,786,390);tick();
  assert.equal(r.total,0);assert.deepEqual(r.aim,{x:480,y:267});
  lift(1,802,462);tick();
  assert.equal(r.total,1);
  assert.deepEqual(r.aim,{x:372,y:348});
  assert.equal(r.shots[0].x,372);
  assert.equal(r.shots[0].y,348);
});
test('a direct tracking touch receives its final release point even without pointermove',()=>{
  const {press,lift,tick,r}=rig(signal);
  press(1,515,200,false);lift(1,716,418);tick();
  assert.equal(r.total,1);assert.deepEqual(r.aim,{x:716,y:418});
  assert.equal(r.trigger,null);
});
test('Bank Shot lets the shooting hand change the angle up to release and a system cancel costs nothing',()=>{
  const {press,lift,tick,r}=rig(bank);
  press(4);for(let i=0;i<17;i++)tick();lift(4,850,391,true);tick();
  assert.equal(r.shots,7);assert.equal(r.power,0);assert.equal(r.loading,false);
  press(5);for(let i=0;i<31;i++)tick();
  const power=r.power,angle=r.angle;lift(5,850,380);tick();
  assert.ok(r.last.angle>angle+.1);
  assert.equal(r.last.power,power);assert.equal(r.shots,6);
});
test('a second tap on the board cannot release an already held thruster',()=>{
  const {press,lift,tick,input,a}=rig(moon);
  press(2);press(3,611,374,false);lift(3,621,373);tick();
  assert.ok(input.held.has('main'));assert.equal(a.inputs.held,1);
  lift(2,850,426);tick();assert.equal(a.inputs.held,0);
});
