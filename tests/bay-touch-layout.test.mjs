import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutButtons,openPosition,overlap,padGroup,packButton} from '../src/bay/touch-layout.js';
import {restoreOptions} from '../src/bay/options.js';

function board(width,height,left,d=52){
  const l=left?27:12,r=width-(left?15:26),t=11,b=height-22;
  const bounds={l,t,r,b},slots=[],add=(key,x,y,w=d,h=d)=>slots.push({key,action:key,x,y,w,h});
  for(let i=0;i<3;i++)add('top-'+i,r-44-49*i,t,44,44);
  for(let i=0;i<8;i++)add('a'+i,left?l+(i%3)*(d+6):r-d-(i%3)*(d+6),b-d-Math.floor(i/3)*(d+6));
  add('use',left?l:r-155,b-3*(d+6)-60,155,60);
  const avoid=[{x:width/2-14,y:height/2-14,w:28,h:28}];
  return {width,height,bounds,slots,avoid};
}
function verify(plan,placed){
  const {l,t,r,b}=plan.bounds;
  assert.equal(placed?.size,plan.slots.length);
  const seen=[...(plan.fixed||[])];
  for(const {key} of plan.slots){
    const q=placed.get(key);
    assert.ok(q.x>=l-.01&&q.x+q.w<=r+.01&&q.y>=t-.01&&q.y+q.h<=b+.01,key);
    assert.ok(!seen.some(old=>overlap(q,old)),key);
    seen.push(q);
  }
}
test('a remap follows usable screen area, separately for each hand and orientation',()=>{
  const a=board(844,390,false);
  const pos=packButton({x:400,y:256,w:52,h:52},a.bounds);
  const o=restoreOptions({touchPads:{'wide-right':{a0:pos,broken:['x',.5]},bogus:{a1:pos}}});
  assert.deepEqual(o.touchPads,{'wide-right':{a0:pos}});
  for(const [w,h,left] of [[844,390,false],[568,320,false],[844,390,true],[390,844,false],[390,844,true]]){
    const p=board(w,h,left);p.positions=o.touchPads[padGroup(w,h,left)];
    const result=layoutButtons(p);verify(p,result);
    const moved=result.get('a0');
    if(w>h&&!left){
      const pair=packButton(moved,p.bounds);
      assert.ok(pair.every((n,i)=>Math.abs(n-pos[i])<.00001));
    }else assert.deepEqual(moved,p.slots[3]);
  }
});
test('restored and old offsets cannot cover a shortcut, a second action or the fixed toolbar',()=>{
  let count=0;
  for(const [w,h] of [[568,320],[640,275],[320,568],[390,844],[844,390],[1024,768]])for(const left of [false,true]){
    for(const size of [44,51.5,60,69])for(const mode of ['default','stack','offscreen','inverted']){
      const p=board(w,h,left,size);
      if(mode==='stack')p.positions=Object.fromEntries(p.slots.map(q=>[q.key,[1,1]]));
      if(mode==='inverted')p.positions=Object.fromEntries(p.slots.map(q=>[q.key,[0,0]]));
      if(mode==='offscreen')p.offsets={a0:[1,1],a5:[-1,-1],a1:[1,-.8],use:[-1,1]};
      p.fixed=[{x:w/2-67,y:p.bounds.t,w:134,h:48}];
      verify(p,layoutButtons(p));count++;
    }
  }
  assert.equal(count,192);
});
test('dragging finds the nearest clear edge and never makes a negative safe area',()=>{
  const q={x:58,y:92,w:44,h:44},block={x:90,y:88,w:72,h:55};
  const bounds={l:16,r:323,t:9,b:253};
  assert.deepEqual(openPosition(q,bounds,[block]),{...q,x:42});
  assert.equal(openPosition(q,{...bounds,r:45},[]),null);
  assert.deepEqual(openPosition({...q,x:-20,y:500},bounds,[]),{...q,x:16,y:209});
});
import {padPresets,padScope,padKey} from '../src/bay/pad-presets.js';
test('the editor exposes each special control with the same distinct key used in play',()=>{
  const ids=new Set();
  for(const preset of padPresets){
    const scope=padScope(preset);
    assert.ok(!ids.has(scope));ids.add(scope);
    for(const keys of [preset.items,preset.top])assert.equal(new Set(keys.map(k=>k.key)).size,keys.length);
  }
  assert.equal(ids.size,14);assert.ok(ids.has(''));
  for(const [mode,pad,action] of [['ride',null,'second'],['bell','swap','slot4'],['bell',null,'lock'],
    ['lv','gear','grenade'],['lv',null,'crouch'],['fish','helm','toggle'],['fish',null,'net'],
    ['air',null,'toggle'],['court',null,'jump'],['prep',null,'second'],['',null,'wave']]){
    const scope=padScope({mode,pad:pad??undefined});
    assert.ok(padPresets.find(p=>p.pad===scope)?.items.some(i=>i.key===action),scope+'/'+action);
    const key=padKey('tall-left',scope);
    assert.deepEqual(restoreOptions({touchPads:{[key]:{[action]:[.42,.36]}}}).touchPads[key][action],[.42,.36]);
  }
});
test('activity controls take precedence without overwriting the common layout',()=>{
  const p=board(844,390,false);
  p.inherited={a1:[.5,.72],a2:[.25,.64],a7:[.1,.5]};
  p.positions={a2:[.5,.72]};
  const result=layoutButtons(p);
  verify(p,result);
  const point=k=>packButton(result.get(k),p.bounds);
  assert.deepEqual(point('a2'),[.5,.72]);
  assert.notDeepEqual(point('a1'),[.5,.72]);
  assert.deepEqual(point('a7'),[.1,.5]);
  assert.deepEqual(p.inherited.a2,[.25,.64]);
  p.positions={};
  assert.deepEqual(packButton(layoutButtons(p).get('a2'),p.bounds),[.25,.64]);
});