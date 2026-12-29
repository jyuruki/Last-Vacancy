import test from 'node:test';
import assert from 'node:assert/strict';
import {group,dispose} from '../src/bay/kit.js';
import {releasePoint,landing,parcelAt,installUnpacking} from '../src/bay/unpack.js';
import {blank} from '../src/bay/save.js';
import {furniture} from '../src/bay/furniture.js';
import {Space} from '../src/bay/space.js';
const item={id:'present',x:-3.3,y:.04,z:-1.7,rot:-Math.PI/2,kind:'table'};
const from={id:'present',x:-2.9,y:.843,z:.6,rot:1.58};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,[a,b].join(' ≠ '));
test('release point is the carried object after parent translation and turn',()=>{
  const rig=group(null,4,.04,-2,Math.PI/2),box=group(rig,-.21,.843,.5);
  const r=releasePoint(box,'x');
  assert.deepEqual(Object.keys(r),['id','x','y','z','rot']);
  close(r.x,4.5);close(r.y,.883);close(r.z,-1.79);close(r.rot,Math.PI/2);
});
test('flight under gravity meets the floor or table and never overshoots the contact plane',()=>{
  for(const rate of [24,30,60,120])for(const y of [.04,.52,1.07]){
    const p=landing(from,{...item,y});
    const start=parcelAt(p,0),touch=parcelAt(p,p.flight),stop=parcelAt(p,p.flight+.351);
    for(const k of ['x','y','z']){close(start[k],from[k]);close(touch[k],p[k]);close(stop[k],p[k]);}
    assert.ok(touch.contact&&!touch.done);
    assert.ok(stop.done);close(stop.growth,1);close(stop.settle,0);close(stop.rot,item.rot);
    const a=parcelAt(p,1/rate),b=parcelAt(p,2/rate);
    close((start.y+b.y-2*a.y)*rate*rate,-9.81);
    for(let t=0;t<1;t+=1/rate)assert.ok(parcelAt(p,t).y>=Math.min(y,from.y)-1e-6);
  }
});
test('packed stops closed, unboxing moves the flaps before the contents rise, a wall mount lands in front',()=>{
  const p=landing(from,{...item,kind:'carton'});
  const packed=parcelAt(p,p.flight+.132);
  assert.ok(packed.done);assert.equal(packed.lid,0);assert.equal(packed.flatten,0);
  const print={...item,kind:'print',y:1.1},hit=landing(from,print);
  assert.ok(hit.wall&&hit.x<print.x-.18&&hit.y>print.y);close(hit.z,print.z);
  const u=landing(from,item),opening=parcelAt(u,u.flight+.091),growing=parcelAt(u,u.flight+.211);
  assert.ok(opening.lid>0&&opening.growth===0);
  assert.ok(growing.lid===1&&growing.flatten>0&&growing.growth>0&&growing.growth<1);
});
function harness(t,kind){
  const prior=globalThis.document;
  const ctx={createRadialGradient:()=>({addColorStop(){}}),fillRect(){}};
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>{if(prior)globalThis.document=prior;else delete globalThis.document;});
  const h=blank().home,record={...item,kind},events=[],net={guest:false,on:(k,f)=>net.receive=f,channel:(k,c)=>net.perPlayer=c};
  const g={systems:[],p:{...from},net,homeData:()=>h,sound:{play:s=>events.push(s),vibrate:()=>events.push('pulse')}};
  const w=g.world=new Space(g,'town');
  const focus=w.focus('item:'+item.id,item.x,1,item.z,'Test',()=>{},{edit:record});
  const root=group(w.dynamic),obj=furniture(root,kind,item.x,item.y,item.z,item.rot,true,h,record);
  w.homeStuff={root,things:{[item.id]:obj}};
  t.after(()=>w.free());installUnpacking(g);
  return {w,net,root,obj,focus,record,events,sys:g.systems[0]};
}
test('settle plays one contact, restores unit scale and cannot change the saved object',t=>{
  const {net,sys,obj,focus,root,events,record}=harness(t,'table');
  net.receive(from);assert.equal(focus.disabled,true);assert.equal(obj.visible,false);
  for(let i=0;i<100;i++)sys.tick(1/60);
  assert.equal(root.children.length,1);assert.equal(obj.visible,true);assert.equal(focus.disabled,false);
  assert.deepEqual(events,['thud','pulse']);assert.deepEqual(record,item);
  assert.deepEqual(obj.scale.toArray(),[1,1,1]);assert.deepEqual(obj.position.toArray(),[item.x,item.y,item.z]);
});
test('interruption safely shows settled furniture and a subsequent rebuild can dispose an in-flight case',t=>{
  const {w,net,sys,obj,focus,root,events}=harness(t,'carton');
  net.receive(from);sys.tick(.142);assert.ok(obj.position.z>item.z);
  net.perPlayer.closed();assert.deepEqual(obj.position.toArray(),[item.x,item.y,item.z]);
  assert.equal(focus.disabled,false);
  net.receive(from);dispose(root);w.homeStuff={};sys.tick(1/30);
  assert.deepEqual(events,[]);
});
