import test from 'node:test';
import assert from 'node:assert/strict';
import {bindLifecycle} from '../src/bay/lifecycle.js';
import {Input} from '../src/bay/input.js';
import {AudioBay} from '../src/bay/sound.js';

function game(){
  const calls=[],count=key=>calls.filter(k=>k===key).length,mark=key=>()=>calls.push(key);
  const page=new EventTarget(),doc=new EventTarget(),canvas=new EventTarget();
  doc.hidden=false;
  const town={reflection:{release:mark('town')}},shop={reflection:{release:mark('shop')}};
  const g={input:{reset:mark('input')},quality:{reset:mark('quality')},cadence:{reset:mark('clock')},
    ui:{hud:{},panels:{},editnote:{},graphics:{hidden:true},bay:canvas},world:town,
    travel:{spaces:new Map([['town',town],['shop',shop]]),resetScreens:mark('doors')},
    renderer:{shadowMap:{}},resize:mark('size'),tell:mark('tell'),save:mark('save'),
    net:{suspend(){this.sleeping=true;calls.push('away');},resume(){this.sleeping=false;calls.push('resume');}},
    activity:{suspend:mark('activity')},panel:{suspend:mark('panel')},
    sound:{ctx:{},unlock:mark('audio'),pause:mark('mute')}};
  const sync=bindLifecycle(g,page,doc);
  const emit=(target,type)=>target.dispatchEvent(new Event(type,{cancelable:true}));
  const visible=v=>{doc.hidden=!v;emit(doc,'visibilitychange');};
  const show=v=>emit(page,v?'pageshow':'pagehide');
  const lost=v=>emit(canvas,v?'webglcontextlost':'webglcontextrestored');
  return {count,g,calls,sync,show,lost,visible};
}
test('the last pause reason owns recovery regardless of GL, page and tab event order',()=>{
  for(const order of [[0,1,2],[2,0,1],[1,2,0],[1,0,2],[0,2,1],[2,1,0]]){
    const {g,count,show,lost,visible}=game();
    show(true);visible(true);assert.equal(count('audio'),0);
    visible(false);show(false);assert.equal(lost(true),false);
    assert.ok(g.suspended&&g.net.sleeping&&g.ui.panels.inert&&g.ui.hud.inert&&!g.ui.graphics.hidden);
    for(const k of ['save','activity','panel','clock','input','mute','away'])assert.equal(count(k),1,k);
    const wake=[()=>show(true),()=>visible(true),()=>lost(false)];
    for(const i of order){assert.equal(count('resume'),0);wake[i]();}
    show(true);visible(true);lost(false);
    assert.ok(!g.suspended&&!g.net.sleeping&&!g.ui.hud.inert&&!g.ui.panels.inert&&g.ui.graphics.hidden);
    assert.ok(g.camReset&&g.renderer.shadowMap.needsUpdate);
    for(const k of ['town','shop','doors','size','audio','resume'])assert.equal(count(k),1,k);
    assert.equal(count('input'),2);
    visible(false);visible(true);assert.equal(count('resume'),2);assert.equal(count('save'),2);
  }
});
test('restoration cannot save the old household or start an audio context before a user gesture',()=>{
  const {g,count,show,visible}=game();
  g.sound.ctx=null;visible(false);visible(true);assert.equal(count('audio'),0);
  g.reloadingHousehold=true;show(false);visible(false);show(true);visible(true);
  assert.equal(count('save'),1);assert.equal(count('away'),1);assert.equal(count('resume'),1);
});
test('an interrupted draw, mouse turn, key or look cannot start a fresh action',()=>{
  const i=Object.assign(Object.create(Input.prototype),{g:{suspended:true},held:new Map(),keys:new Set(),turnX:0,turnY:0});
  assert.equal(i.press('main',9,10),false);i.key({code:'KeyW'},true);
  i.down({pointerId:3});i.look(50,80);assert.equal(i.keys.size+i.held.size,0);
  assert.deepEqual(i.takeLook(),{dx:0,dy:0});
});
test('WebKit audio can recover from interrupted after graphics are ready',async()=>{
  const g={suspended:true,opt:{effects:.8}},s=new AudioBay(g);
  let calls=0;s.old.ctx={state:'interrupted',resume(){calls++;this.state='running';}};s.noise={};
  await s.unlock();assert.equal(calls,0);
  g.suspended=false;await s.unlock();await s.unlock();assert.equal(calls,1);
});
import {Party} from '../src/bay/net.js';
test('a new player learns of a paused host and an in-flight purchase is rejected even on retry',async()=>{
  const g={s:{id:'owner'},tell(){}},n=new Party(g),sent=[];n.active=true;n.sleeping=true;
  n.setup=()=>{};n.send=m=>sent.push(m);
  n.receive({type:'roster',players:[{id:'owner',name:'A'},{id:'guest',name:'B'}]});
  assert.deepEqual(sent.shift(),{type:'event',name:'hostAway',to:'guest',data:true});
  let paid=0;n.handle('buy',()=>{paid++;});
  const buy={from:'guest',op:'buy',data:{},seq:3};
  await n.receiveRequest(buy);assert.equal(sent.at(-1).result.ok,false);n.resume();
  await n.receiveRequest(buy);assert.equal(sent.at(-1).result.ok,false);assert.equal(paid,0);
  await n.receiveRequest({...buy,seq:4});assert.equal(sent.at(-1).result.ok,true);assert.equal(paid,1);
});
test('pending guest controls get a failure callback while waiting for a host',()=>{
  const g={s:{id:'guest'}},n=new Party(g);
  n.active=true;n.guest=true;n.shared={};n.waiting=true;
  let pending=true;
  n.request('seat',{},()=>assert.fail(),why=>{assert.match(why,/host/);pending=false;});
  assert.equal(pending,false);assert.equal(n.pending.size,0);
});