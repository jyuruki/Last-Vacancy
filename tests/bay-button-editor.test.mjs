import test from 'node:test';
import assert from 'node:assert/strict';
import {Input} from '../src/bay/input.js';
import {TouchSurface} from '../src/bay/touch-surface.js';

function drag(old){
  const pad=old?{main:old}:{},last={saved:0};
  const button={dataset:{action:'main'},style:{},classList:{remove(){}}};
  const g={opt:{touchPads:{'wide-right':pad}},store:{options(){last.saved++;return true;}}};
  const item={key:'main',action:'main',node:button,x:170,y:120,w:50,h:50};
  const surface=Object.assign(Object.create(TouchSurface.prototype),{
    ui:{g},fit(){last.fit=true;},placed:new Map([['main',item]]),
    plan:{group:'wide-right',slots:[item],fixed:[],avoid:[],bounds:{l:10,r:460,t:10,b:260}}
  });
  g.ui={surface};assert.ok(surface.begin(button));surface.move(40,-35);
  const i=Object.assign(Object.create(Input.prototype),{
    g,configuring:true,keys:new Set(),held:new Map(),resetStick(){},
    pointers:new Map([[7,{type:'adjust',action:'main',button}]])
  });
  return {pad,last,i,surface,button};
}
test('an interrupted adjustment recovers the original position without writing a partial edit',()=>{
  for(const old of [undefined,[.4,.55]])for(const reason of ['cancel','resize']){
    const {i,pad,last,surface,button}=drag(old);
    assert.equal(button.style.translate,'40px -35px');
    if(reason==='cancel')i.up({pointerId:7},true);else i.reset();
    assert.deepEqual(pad,old?{main:old}:{});
    assert.equal(surface.drag,null);assert.ok(last.fit);
    assert.equal(last.saved,0);assert.equal(i.pointers.size,0);
  }
});
test('a released key commits once even if pointer capture is subsequently lost',()=>{
  const {i,last,pad}=drag();
  i.up({pointerId:7},false);i.up({pointerId:7},true);i.reset();
  assert.deepEqual(pad.main,[.5,.375]);assert.equal(last.saved,1);
});