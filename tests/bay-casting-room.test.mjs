import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newLine,inSwing,aimLine,targetWater,drawCast,releaseCast,stepLine,hook} from '../src/bay/angling.js';
import {launch,rodOrigin,hullOverlap,fishWater} from '../src/bay/boating.js';
import {stands,rods} from '../src/bay/fish-data.js';
import {offset,dist} from '../src/bay/math.js';
import {segments,roadSection} from '../src/bay/geography.js';

test('every default shore stand and loaded boat position can place four types of tackle',()=>{
 const ferry=launch(),offshore={...ferry,x:179,z:123,yaw:1.893};
 for(const type of Object.keys(rods)){
   for(const spot of Object.values(stands)){
     const s=newLine(spot.id,'player',spot.id,type,spot);
     const p=targetWater(s,.943,ferry);
     assert.ok(p&&fishWater(p,.401)&&!hullOverlap(ferry,p,.5));
   }
   for(const b of [ferry,offshore]){
     const crew=b.seats.map((_,i)=>({...rodOrigin(b,i),id:'person'+i}));
     for(const spot of crew){
       const s=newLine(spot.id,spot.id,'launch'+spot.index,type,spot);
       assert.ok(!crew.some(p=>inSwing(s,p)));
       const p=targetWater(s,.849,b);assert.ok(p&&dist(p,spot)>3);
       let ready=0;
       for(let j=-50;j<=50;j++){
         aimLine(s,spot.yaw+j*.0165);
         const p=targetWater(s,1,b);
         if(p&&!crew.some(q=>inSwing(s,q))){
           assert.ok(fishWater(p,.401)&&!hullOverlap(b,p,.5));
           ready++;
         }
       }
       assert.ok(ready>=25,'safe aim range for '+type+' in '+spot.index+' was '+ready);
     }
   }
 }
});
test('the back of the launch, shore deck, nearby people and bridge foundations block a cast',()=>{
 const s=newLine('test','me','head','surf',stands.head);
 const friend=offset(s.spot,s.yaw,.191,.96);
 assert.ok(inSwing(s,friend));
 assert.ok(!inSwing(s,{...friend,away:true}));
 assert.ok(!inSwing(s,{...friend,y:4.46}));
 assert.ok(!inSwing(s,offset(s.spot,s.yaw,.72,.981)));
 assert.ok(!inSwing(s,offset(s.spot,s.yaw,.16,-.72)));
 const boat={...launch(),...offset(s.spot,s.yaw,0,2.55),yaw:s.yaw};
 assert.equal(targetWater(s,1,boat),null);
 const b=launch(),spot=rodOrigin(b,0),d=newLine('a','me','launch0','cane',spot);
 aimLine(d,spot.yaw-.81);assert.equal(targetWater(d,.84,b),null);
 aimLine(d,spot.yaw+.823);assert.ok(inSwing(d,rodOrigin(b,1)));
 const span=segments.filter(g=>g.bridge&&g.i%6===0);let posts=0;
 for(const seg of span)for(const side of [-1,1]){
   const [x,,z]=roadSection(seg,0)(side*6.45,0);
   assert.ok(!fishWater({x,z}));posts++;
 }
 assert.ok(posts>=4);
});

test('a lateral run into the reef stays inside the swimming speed limit and follows the edge home',()=>{
 for(const dt of [1/30,1/60]){
   const s=newLine('shoal-cane-silver','river','head','cane',stands.head),b=launch();
   aimLine(s,s.yaw-.69);drawCast(s);s.t=.896;
   assert.ok(releaseCast(s,.86,0,b));
   while(s.phase!=='bite'&&s.life<12)stepLine(s,dt,{},b);
   s.fish.kind='silver';s.fish.length=21;assert.ok(hook(s));
   let u;
   for(let i=0;i<1600&&s.phase==='fight';i++){
     if(i%(2/15/dt)===0)u={x:-Math.sign(s.turn)*.776,y:s.mode==='dive'?.698:.19,reel:s.tension<.804||s.slack>.18};
     const p={...s.lure};stepLine(s,dt,u,b);
     assert.ok(dist(s.lure,p)<6.841*dt);assert.ok(fishWater(s.lure,.038));
   }
   assert.equal(s.phase,'reach');
 }
});
