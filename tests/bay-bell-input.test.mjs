import test from 'node:test';
import assert from 'node:assert/strict';
import {Knight} from '../src/bay/bell-mode.js';
import {Input} from '../src/bay/input.js';

function stage(slot=3){
  const h={slot,down:false,drawing:false},sent=[];
  const g={p:{x:0,z:0,y:0,yaw:0,pitch:0},opt:{assist:false},elapsed:1,cameraMode:1};
  const b={g,me:()=>h,live:()=>({heroes:[h],foes:[]}),order:(type,data={})=>sent.push({type,...data,...{p:{...g.p}}})};
  const a=g.activity=Object.assign(Object.create(Knight.prototype),{
    b,g,focus:'',covered:0,orbitAge:1,swapOpen:false
  });
  g.action=(...args)=>a.act(...args);
  const i=g.input=Object.assign(Object.create(Input.prototype),{
    g,held:new Map(),pointers:new Map(),keys:new Set(),stick:{x:0,y:0},turnX:0,turnY:0
  });
  return {a,b,g,h,i,sent};
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b);

test('turning into a ward uses the current look before the parry, including a drag between simulation steps',()=>{
  const {i,sent}=stage(0);
  i.turnX=.31;i.press('second',5,1);assert.equal(sent[0].type,'guard');near(sent[0].p.yaw,.31);
  i.release('second',5,30,true);assert.equal(sent[1].type,'guardEnd');
  assert.equal(i.sample(1/60).dx,0);
});

test('bow release consumes the last aim precisely once at the tighter draw sensitivity',()=>{
  const {h,i,sent}=stage();
  i.turnX=.09;i.press('main',1,0);h.drawing=true;
  i.turnX=-.165;i.turnY=.113;
  i.release('main',1,1200,false);
  assert.equal(sent[1].type,'loose');assert.equal(sent[1].cancel,false);
  near(sent[1].p.yaw,.09-.165*.538);near(sent[1].p.pitch,.113*.538);
  assert.deepEqual(i.takeLook(),{dx:0,dy:0});
});

test('a quick guest tap or cancelled draw after choosing the bow sends the lift before the next snapshot',()=>{
  for(const cancel of [true,false]){
    const {a,h,i,sent}=stage(0);
    a.swap(3);i.press('main',3,0);i.release('main',3,20,cancel);
    assert.equal(h.slot,0);assert.deepEqual(sent.map(s=>s.type),['swap','press','loose']);
    assert.equal(sent.at(-1).cancel,cancel);
  }
});

test('evade reads the current movement stick plus keyboard, or backsteps at rest',()=>{
  const {i,sent}=stage(2);
  i.stick.x=1;i.turnX=.38;
  i.press('jump',3,4);i.release('jump',3,15,false);near(sent[0].yaw,.38+Math.PI/2);
  i.keys.add('KeyW');i.press('jump',3,21);i.release('jump',3,31,false);near(sent[1].yaw,.38+Math.PI/4);
  i.stick.x=.09;i.keys.clear();i.press('jump',3,42);near(sent[2].yaw,.38+Math.PI);
});
