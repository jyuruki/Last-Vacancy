import test from 'node:test';
import assert from 'node:assert/strict';
import {Space} from '../src/bay/space.js';
import {treasure} from '../src/bay/bell-chest.js';
import {clearGrip,gripPose,stepToGrip} from '../src/bay/bell-contact.js';
import {barOffset,barSpan,railHeight,barTravel,releaseAt} from '../src/bay/bell-latch.js';

const ctx={fillRect(){},createRadialGradient(){return {addColorStop(){}};}};
globalThis.document={createElement(){return {getContext(){return ctx;}};}};

function stage(t,type){
 const h={id:'owner',channel:'box',action:'take',progress:0};
 const state={heroes:[h],open:false,taps:[]};
 const game={s:{id:'owner'},bell:{live:()=>state},sound:{play:key=>state.taps.push(key)}};
 const w=game.world=new Space(game,'hall'),o={type,x:0,y:0,z:0,angle:0,id:'box'};
 w.devices=new Map([[o.id,o]]);
 treasure(w,o.id,0,0,0,0,()=>state.open,'Open',()=>{});
 w.finish();t.after(()=>w.free());
 const rail=w.scene.getObjectByName('Reliquary lock'),lid=w.scene.getObjectByName('Reliquary lid');
 return {h,state,w,o,rail,lid};
}

for(const type of ['cache','market'])test('both hands follow the '+type+' bar from the front, sides and back without reaching through the lock',t=>{
 const {h,state,w,o,rail,lid}=stage(t,type);
 const span=type==='cache'?.81:1.077;
 for(const hz of [30,60])for(const r of [1.14,1.492,2.616])for(let i=0;i<48;i++){
  const a=i*Math.PI/24;
  const p={x:r*Math.sin(a),y:0,z:r*Math.cos(a),yaw:-a,phase:0,walk:0};
  if(!w.safe(p))continue;
  assert.ok(clearGrip(w,p,o));
  const hand=[0,.954,0];
  state.open=false;h.progress=0;
  w.tick(1,p);
  const side=Math.round(i/12)%4,angle=side*Math.PI/2;
  for(let k=0;k<=Math.ceil(hz*span);k++){
   const u=h.progress=Math.min(1,k/hz/span);
   stepToGrip(w,p,h,o,1/hz);w.tick(1/hz,p);
   const pose=gripPose(p,h,o,hand,hand);
   if(u<releaseAt(type))assert.equal(lid.rotation.x,0);
   if(u>=.479&&u<=.672){
    for(const [x,y,z] of pose.hands){
     const dx=p.x-x*Math.cos(pose.yaw)+z*Math.sin(pose.yaw);
     const dz=p.z-x*Math.sin(pose.yaw)-z*Math.cos(pose.yaw);
     assert.ok(Math.abs(y-rail.position.y)<.003);
     const depth=dx*Math.sin(angle)+dz*Math.cos(angle);
     const width=dx*Math.cos(angle)-dz*Math.sin(angle);
     assert.ok(Math.abs(depth-barOffset(side))<.019&&Math.abs(Math.abs(width)-barSpan)<.019,
      JSON.stringify({hz,r,i,side,depth,width,x,y,z,p}));
    }
   }
   if(u>=releaseAt(type))state.open=true;
  }
  w.tick(.72,p);
  assert.ok(lid.rotation.x< -1.8&&w.safe(p));
  assert.equal(rail.position.y,railHeight);
 }
});

test('interrupted pulls close without payment, a guest can see a key taken and still use the same chest',t=>{
 const {w,h,state,rail,lid}=stage(t,'market'),p={x:0,y:0,z:1.3,yaw:0,pitch:-.411};
 h.progress=.527;w.tick(.187,p);
 assert.ok(rail.position.y<railHeight-barTravel*.49);
 state.heroes=[];w.tick(.9,p);assert.equal(lid.rotation.x,0);
 assert.ok(Math.abs(rail.position.y-railHeight)<.001);assert.deepEqual(state.taps,[]);
 h.id='visitor';h.progress=.71;state.heroes=[h];w.tick(.54,p);
 assert.ok(lid.rotation.x< -1.8);
 state.heroes=[];w.tick(1,p);
 assert.equal(lid.rotation.x,0);
 assert.equal(w.target(p,null)?.id,'box');
 assert.deepEqual(state.taps,['bolt','latch']);
 state.open=true;w.tick(.58,p);assert.equal(w.target(p,null),null);
 assert.ok(lid.rotation.x< -1.8);
 w.tick(1,p);assert.deepEqual(state.taps,['bolt','latch','bolt']);
});
