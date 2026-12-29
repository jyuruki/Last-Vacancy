import test from 'node:test';
import assert from 'node:assert/strict';
import {newLine,drawCast,scoop,stepLine} from '../src/bay/angling.js';
import {launch,fishWater,hullOverlap,rodOrigin} from '../src/bay/boating.js';
import {stations,SEA,rollCatch} from '../src/bay/fish-data.js';
import {returnFish,wetAt} from '../src/bay/swim-away.js';
import {netRig} from '../src/bay/landing-net.js';
import {publicLine,restoreLine,RodPreview} from '../src/bay/rod-sync.js';
import {range,offset} from '../src/bay/math.js';

function landed(spot=stations[0],length=92){
 const s=newLine('cast1','a','fish','cane',spot);
 s.lure=offset(spot,spot.yaw,0,2.575);s.lure.y=SEA-.103;
 Object.assign(s,{phase:'reach',nonce:1,hooked:true,showFish:true,energy:.04,fish:{...rollCatch('return01',2,3,99),length}});
 assert.ok(scoop(s,offset(spot,spot.yaw,.25,.204),'friend'));
 for(let i=0;i<86;i++)stepLine(s,1/60);
 return s;
}
test('All seven shores and four launch positions lower the net into clear water and take it back empty',()=>{
 const b=launch();
 for(const spot of [...stations,...b.seats.map((_,i)=>rodOrigin(b,i,0))])for(const length of [10,48,92])for(const hz of [30,60]){
   const s=landed(spot,length),next=s.serial;
   assert.ok(returnFish(s,b),String(spot.id??spot.index));
   assert.equal(s.helper,'');assert.equal(s.netter,null);
   assert.ok(!scoop(s,spot,s.angler));
   assert.ok(!returnFish(s,b));
   let old=s.lure,water=0;
   for(let i=0;i<2*hz;i++){
     stepLine(s,1/hz);
     if(s.phase==='ready')break;
     assert.ok(range(s.lure,old)<.354);
     if(s.t>=wetAt){
       water++;assert.ok(fishWater(s.lure,.264));assert.ok(!hullOverlap(b,s.lure,.264));
     }
     const {center,base,clip,pitch}=netRig(s);
     assert.ok(Number.isFinite(pitch)&&range(base,clip)<3.89&&range(center,clip)<.428);
     old=s.lure;
   }
   assert.ok(water>hz);assert.equal(s.serial,next+1);assert.equal(s.phase,'ready');
   assert.equal(s.fish,null);assert.equal(s.showFish,false);assert.equal(s.nonce,1);
 }
});
test('A release from a helper switches to the actual angler, advances on late guests and cannot replay after the next draw',()=>{
 const b=launch(),s=landed();returnFish(s,b);
 for(let i=0;i<40;i++)stepLine(s,1/60);
 const p=publicLine(s);assert.equal(p.phase,'swim');
 for(const k of ['helper','price','grams','netStart','netter','release'])assert.ok(!(k in p)&&!(k in p.fish));
 const g=restoreLine(p),preview=new RodPreview();
 for(let i=0;i<37;i++){
   preview.step(g,1/60);stepLine(s,1/60);
   assert.ok(range(s.lure,g.lure)<.002);
 }
 for(let i=0;i<50;i++)preview.step(g,1/60);
 assert.equal(g.phase,'ready');preview.merge(g,p,true);assert.equal(g.phase,'ready');
 assert.ok(drawCast(s));assert.equal(s.phase,'draw');assert.equal(s.fish,null);
 assert.equal(s.nonce,1);
 const guest=restoreLine(p);assert.ok(preview.start(guest,'draw',{yaw:guest.yaw},b));assert.equal(guest.phase,'draw');
});
test('Releasing never starts for a line still in the water or a landing in the middle of its lift',()=>{
 const s=landed();s.t=.164;
 assert.ok(!returnFish(s,null));assert.equal(s.phase,'land');
 s.phase='fight';s.t=2;assert.ok(!returnFish(s,null));
});
