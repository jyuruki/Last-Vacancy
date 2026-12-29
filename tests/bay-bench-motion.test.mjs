import test from 'node:test';
import assert from 'node:assert/strict';
import {benches} from '../src/bay/bench-plan.js';
import {BenchClaims,Pull,returnStroke,reachBench,shuttleAt,payoutAt,alongTrack} from '../src/bay/bench-motion.js';

test('Pulling, changing fingers or canceling cannot make a second stroke',()=>{
 for(const hz of [30,60,120]){
   for(const pointer of ['key',{},1])for(const cancel of [true,false])for(const complete of [true,false]){
     const s=new Pull();
     assert.ok(s.start(pointer));assert.ok(!s.start('stray'));s.move('stray',1);s.release('stray',false);
     assert.equal(s.stage,'hold');assert.equal(s.want,0);
     const time=complete?.812:.41;
     for(let n=0;n<time*hz;n++){
       if(pointer!=='key')s.move(pointer,n/hz/.755);
       assert.ok(!s.tick(1/hz));
     }
     s.release(pointer,cancel,time);s.release(pointer,false,.812);
     const strikes=Array.from({length:hz},()=>s.tick(1/hz)).filter(Boolean);
     assert.equal(strikes.length,Number(complete&&!cancel));
     assert.equal(s.u,strikes.length);
     assert.equal(s.start(pointer),!strikes.length);
   }
 }
 assert.equal(returnStroke(.07),1);assert.equal(returnStroke(.69),0);
});
test('One committed touch can finish between slow frames, while a partial or reversed swipe springs back',()=>{
 for(const v of [.45,.89,.97,1,1.47]){
   const s=new Pull(),p={};s.start(p);
   s.move(p,1);s.move(p,v);s.move(p,NaN);s.release(p,false);
   assert.equal(s.u,0);
   let taps=0;
   for(let i=0;i<50;i++)if(s.tick(1/60))taps++;
   assert.equal(taps,Number(v>=.93));
 }
});
test('A press claim only accepts one operator in front and one contact per token',()=>{
 const claims=new BenchClaims(),id='press',b=benches[id],a={id:'P',...b.stand,space:'town'},friend={...a,id:'Q'};
 const use=(d,actor=a)=>claims.command(actor,{id,...d},1);
 for(const bad of [{space:'motel'},{seat:'chair'},{z:b.z-b.front},{y:1.1},{away:true},{x:b.x+2},{held:'box'}]){
   assert.ok(!use({op:'take'},{...a,...bad}).ok);
 }
 assert.ok(reachBench(a,b));const first=use({op:'take'});assert.ok(first.ok);
 assert.ok(!use({op:'take'},friend).ok);
 const token=first.data;a.held='workbench';
 assert.ok(!use({op:'contact',token}).ok);
 claims.update(friend.id,{id,token,u:1},2);assert.equal(claims.snapshot()[0].u,0);
 claims.update(a.id,{id,token,u:1},2);
 assert.ok(!use({op:'contact',token},{...a,x:a.x+.48}).ok);
 assert.ok(use({op:'contact',token}).ok);assert.ok(!use({op:'contact',token}).ok);
 assert.ok(!use({op:'leave',token},friend).ok);assert.ok(use({op:'leave',token}).ok);
 const second=use({op:'take'},friend);assert.ok(second.ok);
 assert.notEqual(second.data,token);
 assert.ok(!use({op:'leave',token}).ok);
 claims.expire(2,()=>friend);assert.equal(claims.owners.size,1);
 claims.expire(7,()=>friend);assert.equal(claims.owners.size,0);
 assert.ok(use({op:'take'},friend).ok);claims.expire(2,()=>({...friend,away:true}));assert.deepEqual(claims.snapshot(),[]);
});

test('The feeding tray clears both posts before loading, then follows the cooled bars to the hands',()=>{
 for(let i=0;i<=150;i++){
   const bed=shuttleAt(i/150,-1);
   if(Math.abs(bed.x+.247)<.204)assert.ok(bed.z-.153>.098+.044);
 }
 const centered=shuttleAt(1,-1);
 assert.ok(Math.abs(centered.x+.038)<1e-8&&Math.abs(centered.z-.098)<1e-8);
 for(const t of [0,.5,.611,.7,.785]){
   const bed=shuttleAt(returnStroke(t),t),bars=payoutAt(t);
   assert.ok(Math.abs(bed.x-bars.x)<.001&&Math.abs(bed.z-bars.z)<.001);
   assert.ok(Math.abs(bars.y-bed.y-.044)<.001);
 }
 for(const a of ['x','y','z'])assert.ok(Math.abs(shuttleAt(0,1.56)[a]-shuttleAt(0,-1)[a])<1e-8);
});
test('Grip tracking accounts for the handle moving towards the camera',()=>{
 const ys=Array.from({length:21},(_,i)=>100+Math.sin(i/20*Math.PI*.47)*190);
 for(let i=0;i<18;i++)assert.ok(Math.abs(alongTrack(ys,ys[i])-i/20)<1e-6);
 assert.equal(alongTrack(ys,-1),0);assert.equal(alongTrack(ys,325),1);
});
