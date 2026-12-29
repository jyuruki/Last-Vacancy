import test from 'node:test';
import assert from 'node:assert/strict';
import {Input} from '../src/bay/input.js';

function stage(){
  const actions=[],captures=[],pressed=new Set();
  const mark={add:name=>pressed.add(name),remove:name=>pressed.delete(name)};
  const button={dataset:{action:'main',aim:'1'},classList:mark};
  const g={action:(k,phase)=>actions.push([k,phase]),sound:{unlock(){}},opt:{sense:1}};
  const i=Object.assign(Object.create(Input.prototype),{g,pointers:new Map(),held:new Map(),keys:new Set(),
    pad:{style:{},classList:mark},knob:{style:{}},layer:{setPointerCapture:id=>captures.push(id)},turnX:0,turnY:0});
  const touch=(pointerId,x=500,hit=true,width=9,height=10)=>({pointerId,pointerType:'touch',clientX:x,clientY:203,width,height,
    target:{closest:()=>hit?button:null},timeStamp:91,preventDefault(){}});
  return {i,g,actions,captures,pressed,touch};
}
function screen(t){
  const prev={innerWidth:globalThis.innerWidth,innerHeight:globalThis.innerHeight,document:globalThis.document};
  Object.assign(globalThis,{innerWidth:640,innerHeight:320,document:{}});
  t.after(()=>{for(const [k,v] of Object.entries(prev))if(v===undefined)delete globalThis[k];else globalThis[k]=v;});
}
test('the first finger alone can aim and release the held key with movement and look still live',t=>{
  screen(t);
  for(const left of [false,true]){
    const {i,g,touch,pressed,actions,captures}=stage();g.opt.southpaw=left;
    const x=left?510:103,y=left?195:424;
    i.down(touch(2,x,false));i.down(touch(3,x+8,false));assert.equal(i.lookID,undefined);
    i.down(touch(4,y,false));i.down(touch(5));i.down(touch(6));i.move(touch(6,145));i.up(touch(6),false);
    assert.deepEqual(captures,[2,4,5]);assert.equal(i.turnX,0);assert.equal(i.pointers.size,3);assert.ok(pressed.has('pressed'));
    i.move(touch(4,y-41,false));assert.ok(i.takeLook().dx<0);i.move(touch(5,556));assert.ok(i.takeLook().dx>0);
    i.up(touch(5,556),false);assert.deepEqual(actions,[['main','down'],['main','up']]);
    assert.ok(!pressed.has('pressed'));i.reset();assert.equal(i.pointers.size,0);
  }
});
test('a broad palm is ignored at contact and cancels a held action once if detected later',t=>{
  screen(t);
  for(const phase of ['move','up']){
    const {i,touch,actions}=stage();
    const palm=touch(1,481,true,129,49);
    i.down(palm);assert.equal(i.pointers.size,0);
    i.down(touch(1));i[phase](palm,false);i.up(touch(1),false);
    assert.equal(i.pointers.size,0);assert.equal(i.held.size,0);
    assert.deepEqual(actions,[['main','down'],['main','cancel']]);
  }
});
test('the court can change possession and a modifier can change state before a physical key is lifted',()=>{
  const {i,g,actions}=stage();
  g.keyMap=code=>code==='Space'?'second':null;
  const e={code:'Space',preventDefault(){}};
  i.key(e,true);g.keyMap=()=>null;
  i.key({...e,ctrlKey:true},false);i.key(e,false);
  assert.deepEqual(actions,[['second','down'],['second','up']]);assert.equal(i.held.size,0);
});