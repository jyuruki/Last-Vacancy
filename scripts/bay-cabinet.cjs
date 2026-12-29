// Spend only what was earned on the real two-wave trip. No record injection.
const assert=require('node:assert/strict');
const {outing}=require('./bay-outing.cjs');
async function restoreCabinet(h){
 const {leaveHome,follow,press,track,door}=outing(h);
 const {page,read,face,walk,wait,delay,tap,look,shot,use,boot}=h;
 const account=()=>page.evaluate(()=>({
   cash:bay.s.cash,parts:bay.s.parts,loot:bay.s.home.storage.map(a=>[a.id,a.kind]),
   cab:bay.s.home.items.find(a=>a.kind==='cabinet'),tickets:bay.s.tickets,finds:bay.s.finds
 }));
 const byHand=!!process.env.BAY_HAND_FIX;
 const begin=await account();assert.ok(begin.cash>=78&&begin.parts.copper>=3&&begin.parts.steel>=2);
 await leaveHome('Second Tide','Shops');await face(93,6);await door('secondEntry');
 await walk(93,1.49);await face(91.426,1.49);await walk(91.426,1.49);
 await face(90.24,1.49,1.047);await shot('walk-ada-cabinet');await use('secondFind0');
 await wait(()=>bay.panel?.name==='Reclaimed arcade');await shot('walk-ada-cost');
 if(byHand){
   await press(/^Cancel$/);await wait(()=>!bay.panel);
   await face(93,-4.928);await walk(93,-4.928);await face(96.541,-5.352);await walk(96.541,-5.352);
   await face(96.541,-6.57,1.377);await shot('walk-ada-repair');await use('deck');
   await wait(()=>bay.activity?.ready);await delay(338);await shot('walk-ada-pay');
   const point=(x,y)=>h.point(96.541+x,.052+y,-6.817+.216);
   const x=[-.391,0,.391];
   for(const i of [2,0,1]){
     const start=await point(x[i],1.074),end=await point(x[(i+1)%3],1.561);
     await h.swipe(start,end,11,22);
     await wait(i=>!!(bay.activity.leads.mask&(1<<i)),i);
     if(i===0)await shot('walk-ada-wires');
   }
   for(const dx of [-.689,.689]){
     const [left,top]=await point(dx,1.272);
     await h.down(left,top);await delay(93);await h.up();await delay(123);
   }
   await wait(()=>bay.activity?.armed);await delay(187);await shot('walk-ada-power');
   assert.deepEqual(await account(),begin);
   await tap('second');await wait(()=>!bay.activity);
   await face(93,-4.922);await walk(93,-4.922);await face(93,1.49);await walk(93,1.49);
   await walk(91.426,1.49);await face(90.24,1.49,1.047);
 }else await press(/^Make$/);
 await wait(()=>!bay.panel&&bay.s.home.storage.some(a=>a.kind==='cabinet'));
 await delay(311);await shot('walk-ada-sold');await use('secondFind0');await delay(271);
 const paid=await account();console.log('Repaired',paid);
 assert.equal(paid.cash,begin.cash-78);assert.equal(paid.parts.steel,begin.parts.steel-2);
 assert.equal(paid.parts.copper,begin.parts.copper-3);assert.equal(paid.loot.length,begin.loot.length+1);
 await face(93,4.46);await walk(93,4.46);await face(93,6,1.247);
 const route=await track('Your House','Activities');await door('secondEntry');await follow(route);
 await face(0,4.52);await door('front');await walk(0,2.96);await look(Math.PI/2);
 const id=paid.loot.at(-1)[0];
 await walk(5.9,2.96);await door('garageIn');await walk(9.32,2.98);
 await look(0);await walk(9.22,-3.282);await face(7.93,-3.282,1.538);await shot('walk-arcade-box');
 await use('parcel:21');await wait(id=>bay.activity?.source?.id===id,id);
 await walk(9.22,2.97);await face(5.62,2.97);await walk(4.76,2.97);
 await walk(-3.1,2.8);await look(Math.PI,-.559);await delay(342);
 const wrong=await read();console.log('Room at the front',wrong);await shot('walk-arcade-clearance');
 assert.match(wrong.reason,/play in front/);await use();
 assert.equal((await account()).loot.length,paid.loot.length);
 await tap('main');await tap('main');await wait(()=>!bay.activity.reason&&!bay.activity.checking);
 await shot('walk-arcade-plan');await use();await wait(()=>!bay.activity);await delay(1214);
 const home=await account();assert.equal(home.cab?.id,id);assert.deepEqual(home.loot,begin.loot);
 assert.equal(home.cash,paid.cash);await shot('walk-arcade-home');
 await page.reload({waitUntil:'domcontentloaded'});await boot();assert.deepEqual(await account(),home);
 await look(Math.PI/2);await walk(0,-1.62);await look(Math.PI);await walk(0,2.994);
 await face(-3.1,3.268);await walk(-3.1,3.268);
 await face(home.cab.x,home.cab.z,1.183);await shot('walk-arcade-return');
 await use('item:'+id);await press(/Claw Cove/);await press(/^Practice$/);
 await wait(()=>bay.activity?.r?.practice);await delay(1338);await shot('walk-arcade-play');
 assert.deepEqual(await account(),home);console.log('Real home practice',home);
}
module.exports={restoreCabinet};
