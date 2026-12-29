import test from 'node:test';
import assert from 'node:assert/strict';
import {Space,RADIUS} from '../src/bay/space.js';
import {leafAt,leafPoint} from '../src/bay/hinge.js';
import {kitchen as K,recipeArea} from '../src/bay/pizza-plan.js';
import {pizzaRoom} from '../src/bay/pizza-room.js';
const ctx={fillRect(){},fillText(){},createRadialGradient(){return {addColorStop(){}};}};
globalThis.document={createElement(){return {getContext(){return ctx;}};}};
function kitchen(){
 const g={},w=new Space(g,'town');w.interiors=[];
 pizzaRoom({g},w,recipeArea);
 return w;
}

for(const sign of [-1,1])test('Staff door opens '+(sign<0?'into the kitchen':'into the dining room')+' clear of pans, booths and customers',t=>{
 const w=kitchen(),d=w.pierStaff;
 t.after(()=>w.free());
 d.sign=sign;
 assert.ok(!w.safe({x:d.x,z:d.z,y:.064}),'shut door is solid');
 for(let i=0;i<=60;i++){
   d.t=i/60;d.sync();
   const leaf=leafAt(d);
   // The first 22 cm include fixed trim. Check the rest of the leaf in
   // both directions, all the way to the moving end of the panel.
   for(let u=.221;u<d.width-.04;u+=.052){
     const p=leafPoint(leaf,u,1.226,0);
     assert.ok(w.safe(p,.07,.44,d.id),'frame '+i+' along leaf '+u);
     for(const guest of K.line)assert.ok(Math.hypot(guest.x-p.x,guest.z-p.z)>RADIUS+.08);
   }
 }
 const gap=.341;assert.ok(gap>RADIUS);
 for(const offset of [-gap,gap]){
   const p={x:d.x+offset,z:30.404,y:.064};
   assert.equal(w.move(p,0,8.23),false,'in to the prep benches');
   assert.equal(w.move(p,0,-8.23),false,'out with the door still open');
   assert.ok(Math.abs(p.z-30.404)<.001);
 }
 const p={x:d.x,z:30.43,y:.064};
 for(const [x,z] of [[d.x,33.43],[K.till.x,33.43],[K.pickup.x,33.43],[d.x,33.43],[d.x,38.55],[K.prep[0].x,38.55]]){
   assert.equal(w.move(p,x-p.x,z-p.z),false,'service route to '+[x,z]);
 }
});
