import test from 'node:test';
import assert from 'node:assert/strict';
import {Trip} from '../src/bay/trip.js';
import {Input} from '../src/bay/input.js';
import {setupMember} from '../src/bay/trip-fight.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' versus '+b);
function scene(guest=false){
  const sent=[],g={p:{x:0,y:0,z:0,yaw:0,pitch:0},s:{id:'you'},opt:{assist:false},net:{guest}};
  const a=g.activity=new Trip(g,{dynamic:null},{plan:{seed:'47'}});
  g.action=(...args)=>a.act(...args);
  a.started=true;a.time=7;a.kit={sight:'Iron'};
  a.local=setupMember('you',{slot:0,guns:[{id:'Pistol',mag:7}],stock:{},cards:{}},g.p,{enemies:[]},1.3);
  a.command=(k,data)=>sent.push({k,data,...g.p});
  a.recoil=()=>{g.p.pitch+=.21;};
  const input=g.input=Object.assign(Object.create(Input.prototype),{
    g,held:new Map(),pointers:new Map(),turnX:.162,turnY:.091,stick:{x:0,y:0},keys:new Set()
  });
  return {a,input,g,sent};
}
test('between frames a tap fires along the newest drag and only consumes the turn once',()=>{
  const {input,a,sent}=scene();
  input.press('main',1,14);
  near(sent[0].yaw,.162);near(sent[0].pitch,.091);
  const frame=input.sample(1/60);
  near(frame.dx,0);near(frame.dy,0);
  a.look(frame);near(a.g.p.yaw,.162);
});
test('a guest sends the pre-recoil shot direction, then predicts the kick on that same press',()=>{
  const {input,g,sent}=scene(true);
  input.takeLook();input.press('main',2,100);
  near(sent[0].pitch,0);near(g.p.pitch,.21);
});
test('scope sensitivity and slowdown apply once to the final aiming drag, before toggling hip fire',()=>{
  const {input,a,g}=scene();
  a.ads=true;a.kit.sight='Magnified';a.nearAim=g.opt.assist=true;
  input.press('alt',5,12);
  assert.equal(a.ads,false);
  near(g.p.yaw,.162*.356*.725);near(g.p.pitch,.091*.356*.725);
});
test('pointer-up coordinates finish a combat drag but cancellation discards its final sample',()=>{
  for(const cancel of [true,false])for(const type of ['look','button']){
    const {input}=scene();
    const p={x:211,y:88,x0:176,y0:88,max:35,at:90,type,action:'main',aim:type==='button'};
    input.pointers.set(33,p);
    input.move=e=>{p.x=e.clientX;};
    const old=globalThis.document;
    try{
      globalThis.document={pointerLockElement:null};
      input.up({pointerId:33,clientX:255,clientY:88,timeStamp:92},cancel);
      assert.equal(p.x,cancel?211:255);
    }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
  }
});

for(const guest of [false,true])test((guest?'guest':'host')+' can tap near the next shot without losing the tap or twisting back',()=>{
  const {a,g,input,sent}=scene(guest);
  g.elapsed=12;a.fire();const at=a.nextFire;
  a.time+=.1;g.elapsed+=.1;
  input.press('main',7,100);
  input.release('main',7,102,false);
  assert.equal(sent.length,1);
  assert.equal(a.pendingTap.due,at);
  const yaw=g.p.yaw,pitch=g.p.pitch;
  a.look({dx:.65,dy:-.328});
  const moved=g.p.yaw;
  a.finishTap();assert.equal(sent.length,1);
  a.time+=.067;g.elapsed+=.067;
  a.finishTap();a.finishTap();
  assert.equal(sent.length,2);assert.equal(sent[1].k,'fire');
  assert.deepEqual(sent[1].data.tap,['Pistol',yaw,pitch]);
  near(g.p.yaw,moved);assert.notEqual(g.p.yaw,yaw);
  near(g.p.pitch,pitch-.328+(guest?.21:0));
});

test('current aim, early and held inputs never stack extra rounds onto a buffered tap',()=>{
  const {a,g,input,sent}=scene();
  a.fire();a.time+=.02;a.tapFire();assert.ok(!a.pendingTap);
  a.time+=.11;
  input.press('main',1,24);input.release('main',1,29,false);
  a.fire(true);a.fire();a.look({dx:.43,dy:.021});a.tapFire();
  a.time+=.04;a.finishTap();a.fire();assert.equal(sent.length,2);
  near(sent[1].data.tap[1],.162);
  assert.notEqual(g.p.yaw,sent[1].data.tap[1]);
});

test('cancelling a touch, doing other work or losing contact clears a pending trigger',()=>{
  for(const stop of [
    ({input})=>input.release('main',1,77,true),
    ({a})=>a.act('second','down'),({a})=>a.act('extra','down'),
    ({a})=>a.act('inspect','down'),({a})=>a.act('knife','down'),
    ({a})=>a.inputReset(),({g})=>g.panel={},({a})=>a.draftWait=true,
    ({a})=>a.local.transit={riding:true},({a})=>a.local.health=0,
    ({a})=>a.time+=2,({a})=>a.local.reloadUntil=15,
    ({a})=>a.local.t.guns[0].id='SMG'
  ]){
    const s=scene(),{a,input,sent}=s;
    a.fire();a.time+=.112;input.press('main',1,6);assert.ok(a.pendingTap);
    stop(s);a.time+=.061;a.finishTap();
    assert.equal(a.pendingTap,null);
    assert.equal(sent.filter(x=>x.k==='fire').length,1);
  }
});
