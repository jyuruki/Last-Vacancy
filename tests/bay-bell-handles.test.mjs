import test from 'node:test';
import assert from 'node:assert/strict';
import {Space} from '../src/bay/space.js';
import {clearGrip,gripPose,stepToGrip} from '../src/bay/bell-contact.js';
import {drawFixtures,forgeHeight} from '../src/bay/bell-devices.js';
import {bars} from '../src/bay/bell-rituals.js';
import {routes} from '../src/bay/bell-routes.js';
import {dist} from '../src/bay/math.js';

const ctx={fillRect(){},createRadialGradient(){return {addColorStop(){}};}};
globalThis.document={createElement(){return {getContext(){return ctx;}};}};

function station(type){
  const kind=type==='hammer'?'hammer':type==='rope'?'guardian':'chimes';
  const key=type==='hammer'?'ward':'spire',room={id:'room',x:0,y:0,z:0,seed:1759,kind};
  const state={time:0,states:{room:{}},heroes:[]};
  const r={layout:{rooms:[room]},key,solved:{[kind]:{}},cleared:[]};
  const bell={route:()=>r,live:()=>state,me:()=>null};
  const world=new Space({bell},'route:'+key);
  const o={type,id:room.id+'-'+type+'-0',index:0,x:0,y:0,z:0,angle:0,room:room.id,reach:2.77};
  world.devices=new Map([[o.id,o]]);
  drawFixtures(world,r,routes[key]);world.finish();
  return {w:world,state,r,room,o};
}

for(const type of ['chime','hammer','rope'])test(type+' handle follows both hands through the pull and release after batching',t=>{
  const {w,state,room,o}=station(type);
  t.after(()=>w.free());
  const grip=w.scene.getObjectByName('Pull handle');
  assert.ok(grip.children.length);
  const rest=grip.position.y;
  const h={progress:0,action:'turn',channel:o.id};state.heroes.push(h);
  for(const hz of [30,60])for(const yaw of [0,.22,Math.PI,-Math.PI/4]){
    const p={x:-1.88*Math.sin(yaw),y:0,z:1.88*Math.cos(yaw),yaw,phase:0,walk:0};
    assert.ok(w.safe(p));assert.equal(w.sight({...p,y:1.37},{...o,y:1.154}),1);
    const hand=[0,1,0];
    let low=Infinity;
    for(let k=0;k<=Math.ceil(hz*.654);k++){
      state.time=k/hz;h.progress=Math.min(1,state.time/.654);
      stepToGrip(w,p,h,o,1/hz);w.tick(1/hz,p);
      const pose=gripPose(p,h,o,hand,hand);
      low=Math.min(grip.position.y,low);
      if(h.progress>=.462&&h.progress<=.79){
        for(const [x,y,z] of pose.hands){
          assert.ok(Math.abs(y-grip.position.y-.102)<.075);
          assert.ok(Math.hypot(z-dist(p,o),x)<.061);
        }
        if(type==='chime'){
          const bell=w.scene.getObjectByName('Chime '+bars(room)[0]);
          assert.ok(bell.rotation.x>.2);
          assert.equal(grip.position.z,0);
        }
      }
    }
    assert.ok(rest-low>.328);
    assert.ok(Math.abs(grip.position.y-rest)<1e-6);
  }
});

test('the forge matches the host warning, impact and lift at either frame rate',t=>{
  const {w,state,r,o}=station('hammer');t.after(()=>w.free());
  const s=state.states.room,impact=1.734,head=w.scene.getObjectByName('Forge hammer');
  const control=w.objects.get(o.id);
  for(const hz of [30,60]){
    s.dropped=impact;r.solved.hammer.complete=false;
    assert.ok(control.hidden());
    for(let frame=0;frame<hz*3;frame++){
      const time=state.time=frame/hz;
      if(time>=impact){s.dropped=0;r.solved.hammer.complete=true;}
      w.tick(1/hz,o);
      assert.ok(Math.abs(head.position.y-forgeHeight(time,impact))<1e-6);
      if(time>=impact&&time<impact+.18)assert.equal(head.position.y,0);
      if(time>=impact+1)assert.equal(head.position.y,4.3);
    }
    assert.ok(control.hidden());
  }
  assert.equal(forgeHeight(impact,impact),0);
  assert.equal(forgeHeight(impact-1,impact),4.3);
  assert.ok(forgeHeight(impact-.1,impact)>.8);
});

test('the forge and chime columns keep their centres solid with a clear approach to the grip',t=>{
  for(const [type,x] of [['chime',1.4245],['hammer',4.94]]){
    const {w}=station(type);t.after(()=>w.free());
    for(const s of [-1,1]){
      const p={x:s*x,y:0,z:2};assert.ok(w.move(p,0,-4));
      assert.ok(p.z>.49);
      const mid={x:0,y:0,z:2};assert.equal(w.move(mid,0,-1.42),false);
      assert.ok(Math.abs(mid.z-.58)<.01);
    }
  }
});

test('a sliver of visible chime beside the post never invites a blocked pull',t=>{
  const {w,o}=station('chime');
  t.after(()=>w.free());
  const point=(x,z)=>({x,y:0,z,eye:1.59,yaw:Math.atan2(-x,z),pitch:Math.atan2(1.132-1.59,Math.hypot(x,z))});
  const side=point(1.99,.432),front=point(0,1.552);
  assert.ok(w.safe(side));
  assert.equal(clearGrip(w,side,o),false);
  assert.equal(w.target(side,null),null);
  assert.equal(w.target(front,null)?.id,o.id);
  let allowed=0;
  for(let k=0;k<180;k++){
    const p=point(2.15*Math.sin(k*Math.PI/90),2.15*Math.cos(k*Math.PI/90));
    if(!w.safe(p))continue;
    const prompt=w.target(p,null);
    assert.equal(prompt?.id===o.id,clearGrip(w,p,o));
    if(prompt)allowed++;
  }
  assert.ok(allowed>84&&allowed<176);
});
