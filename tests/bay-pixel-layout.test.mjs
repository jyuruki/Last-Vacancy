import test from 'node:test';
import assert from 'node:assert/strict';
import {layout,packPad,padName,restorePad,dragKey} from '../src/bay/pixel/layout.js';
import {start} from '../src/bay/pixel/core.js';
import {lineup} from '../src/bay/pixel/lineup.js';

const dimensions=[
  [568,272,10,8,10,9],[568,320,10,8,10,9],[667,333,10,8,10,9],
  [740,360,32,8,10,16],[812,375,44,8,44,21],[844,390,47,8,47,21],
  [932,430,10,12,59,21],[1024,768,14,12,14,20],[1366,1024,14,16,14,24],
  [320,568,14,12,14,12],[360,760,14,44,14,34],[430,932,14,59,14,34],[768,1024,14,24,14,20],
].map(([w,h,l,t,r,b])=>({w,h,l,t,r:w-r,b:h-b}));
const setup=spec=>({keys:(spec.padKeys||spec.keys(start(spec,9731,[]))).map(q=>q[0]),stick:spec.control.startsWith('stick')});
const separate=(a,b,min)=>a.x+a.d+min<=b.x||a.y+a.d+min<=b.y||b.x+b.d+min<=a.x||b.y+b.d+min<=a.y;
function check(q){
  const {slots,joy,view,bounds}=q;
  const all=joy?[...slots,joy]:slots;
  for(const [i,button] of all.entries()){
    assert.ok(button.d>=44);
    assert.ok(button.x>=bounds.l&&button.x+button.d<=bounds.r);
    assert.ok(button.y>=bounds.t&&button.y+button.d<=bounds.b);
    for(const other of all.slice(i+1))assert.ok(separate(button,other,6));
  }
  assert.ok(Math.abs(view.w/view.h-16/9)<.0001);
  assert.ok(view.x>=bounds.l-10.01&&view.x+view.w<=bounds.r+10.01);
  assert.ok(view.y>=bounds.t-53-8.01&&view.y+view.h<=bounds.b+9.01);
}
test('cabinet buttons keep their clearance and mirror for both hands across safe areas and scales',()=>{
  for(const view of dimensions)for(const spec of lineup)for(const scale of [.85,1,1.15,1.38]){
    const args={...view,...setup(spec),scale};
    const a=layout(args),b=layout({...args,southpaw:true});
    check(a);check(b);
    for(const [i,k] of a.slots.entries())assert.equal(k.x+k.d+b.slots[i].x,view.l+view.r);
    if(a.joy)assert.equal(a.joy.x+a.joy.d+b.joy.x,view.l+view.r);
    assert.ok(Math.abs(a.view.x+a.view.w+b.view.x-view.l-view.r)<.01);
  }
});
test('Tug Tactics reserves the same spot for Wait before and after picking a square',()=>{
  const spec=lineup.find(q=>q.id==='tug'),r=start(spec,1735,[]);
  const pad=layout({...dimensions[3],...setup(spec)});
  const visible=()=>spec.keys(r).map(([key])=>pad.slots.find(slot=>slot.key===key));
  const [wait]=visible();
  r.pick=3;
  assert.deepEqual(visible(),[pad.slots[0],wait]);
  assert.equal(wait.key,'second');
});
test('drop to swap, reject crowded placement and keep the stick usable',()=>{
  const spec=lineup.find(q=>q.id==='third');
  const original=layout({...dimensions[5],...setup(spec)});
  const [jab,,guard]=original.slots;
  const swap=dragKey(original,jab.key,guard.x,guard.y);
  assert.equal(swap.swap,guard.key);
  assert.equal(swap.blocked,false);
  assert.deepEqual(swap.plan.slots[0],{...guard,key:jab.key});
  assert.deepEqual(swap.plan.slots[2],{...jab,key:guard.key});
  assert.equal(dragKey(original,jab.key,guard.x,guard.y+guard.d*.72).blocked,true);
  assert.equal(dragKey(original,jab.key,original.joy.x,original.joy.y).blocked,true);
  const moved=dragKey(swap.plan,jab.key,332,259);
  const positions=packPad(moved.plan);
  assert.deepEqual(restorePad(original,positions),moved.plan);
  assert.equal(restorePad(original,{...positions,main:[0,NaN]}),original);
  assert.equal(restorePad(original,{main:'bad'}),original);
  const ids=new Set();
  for(const dims of dimensions)for(const southpaw of [false,true])for(const scale of [.85,1.38]){
    const plan=restorePad(layout({...dims,...setup(spec),southpaw,scale}),positions);
    ids.add(padName(spec.id,plan.portrait,southpaw));check(plan);
  }
  assert.equal(ids.size,4);
});

import {touchLanes} from '../src/bay/pixel/lanes.js';
import {laneX,tapLane} from '../src/bay/pixel/charts.js';

test('rhythm tap pads and wide rows keep a 44px minimum and map back to the cabinet tape',()=>{
  for(const view of dimensions)for(const scale of [.85,1,1.38]){
    const plan=layout(view),q=touchLanes(plan,{scale});
    assert.ok(q.view.y>=view.t-8.01&&q.view.y+q.view.h<=view.b+9.01);
    assert.ok(q.rise>=200);
    if(plan.portrait)assert.ok(q.view.h>plan.view.h);
    for(let lane=0;lane<6;lane++){
      const x=laneX[lane],wide=lane>=4;
      const top=wide?q.wideY:q.top,h=wide?q.wide:q.pad,w=wide?366:179;
      assert.ok(h*q.view.h/q.height>=43.9&&w*q.view.w/960>=43.9);
      for(const y of [top,top+h/2,top+h])for(const dx of [0,w*.49,-w*.49]){
        assert.equal(tapLane(Math.round(x+dx),Math.round(q.pointY(y/q.height))),lane);
      }
    }
  }
});
