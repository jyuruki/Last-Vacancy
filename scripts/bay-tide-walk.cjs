// Used after two real amber cases. The table, store, trip and receipts
// all use one disposable household. No inventory edits or debug travel.
const assert=require('node:assert/strict');
const {outing}=require('./bay-outing.cjs');
async function carryDose(h,returnToLodge){
 const {page,tap,wait,delay,face,walk,use,shot,boot}=h;
 const {leaveHome,door,press,track,follow}=outing(h);
 const account=()=>page.evaluate(()=>({
   power:bay.s.power,supply:bay.s.supply,parts:bay.s.parts,cash:bay.s.cash
 }));
 const before=await account();
 assert.equal(before.power,'Overdrive');assert.ok(before.parts.tissue>=2);assert.equal(before.supply.Overdrive,0);
 await leaveHome('Tideline','Shops');await face(81,6);await door('tideEntry');
 await walk(81,3.793);await face(81,-4.665,1.565);await shot('walk-tide-shop');
 await face(83.757,.41);await walk(83.757,.41);await face(83.813,-1.151,1.017);
 await shot('walk-tide-try');await use('pool');await wait(()=>bay.activity?.ready);await delay(448);
 await tap('main');await shot('walk-tide-free');
 await tap('second');await tap('main');await wait(()=>bay.activity.lesson.play.targets.some(t=>t.freeze>0));
 await shot('walk-tide-frost');await tap('alt');assert.equal((await account()).power,'Cold front');
 await tap('second');await tap('main');await wait(()=>bay.activity.lesson.play.defeated>0);
 await shot('walk-tide-wire');await tap('menu');
 const practice=await account();assert.deepEqual(practice,{...before,power:'Cold front'});
 await face(79.126,2.186);await walk(79.126,2.186);await face(77.5,2.188,1.543);
 await use('tidePower0');await shot('walk-tide-buy');await press(/Choose/);await press(/^Make$/);
 await wait(()=>!bay.panel&&bay.s.supply.Overdrive===1);
 const paid=await account();assert.deepEqual(paid,{...before,supply:{...before.supply,Overdrive:1},
   cash:before.cash-4,parts:{...before.parts,tissue:before.parts.tissue-2}});
 console.log('Tideline tested and paid',paid);
 await face(81,4.463);await walk(81,4.463);await face(81,6,1.247);
 const route=await track('Your House','Activities');await door('tideEntry');await follow(route);
 await face(0,4.52);await door('front');await walk(0,2.953);await delay(751);
 await page.reload({waitUntil:'domcontentloaded'});await boot();await delay(269);assert.deepEqual(await account(),paid);
 await returnToLodge();
 const field=()=>page.evaluate(()=>{
   const r=bay.activity,t=r.mine;
   return {power:t.power,n:t.stock.Overdrive,mag:t.guns[0].mag,left:t.guns[0].free,spent:t.spent.Overdrive||0,
     free:r.local.infiniteUntil>r.time,shots:r.local.sequence};
 });
 const arrived=await field();assert.equal(arrived.power,'Overdrive');assert.equal(arrived.n,1);
 await tap('tool');await shot('walk-tide-ready');await tap('power');await delay(247);await shot('walk-tide-active');
 await wait(()=>!bay.activity.extra);await tap('main');await delay(201);await tap('main');
 const fired=await field();assert.deepEqual(fired,{...arrived,n:0,spent:1,free:true,shots:arrived.shots+2});
 console.log('Cast used once',fired);
 await tap('menu');await press(/Return home|^Leave$/);await press(/^Return$/);
 await wait(()=>bay.world.id==='town'&&bay.panel,null,22000);await delay(257);await shot('walk-tide-report');
 await press(/^Stay home/);await delay(784);
 const spent=await account();assert.equal(spent.supply.Overdrive,0);assert.equal(spent.power,'Overdrive');
 await page.reload({waitUntil:'domcontentloaded'});await boot();assert.deepEqual(await account(),spent);
 console.log('Final inventory',spent);
}
module.exports={carryDose};
