const assert=require('node:assert/strict');
const {outing}=require('./bay-outing.cjs');
async function stockTank(h,fish){
 const {page,shot,delay,walk,wait,face,look,use,read,boot}=h;
 const {press,door}=outing(h);
 const home=()=>page.evaluate(()=>({
   cash:bay.s.cash,xp:bay.s.xp,book:bay.s.fish.book,kept:bay.s.fish.kept,
   shelf:bay.s.home.storage.map(i=>i.kind),tank:bay.s.home.items.find(i=>i.kind==='tank')
 }));
 const start=await home();
 assert.ok(start.cash>=215);assert.equal(start.kept.length,1);
 await look(-Math.PI/2);await walk(-1.221,2.96);await face(-2.41,.914,1.25);
 await shot('walk-fish-desk');await use('desk');await press(/^Home catalogue/);await press(/^Glass aquarium/);
 await delay(316);await shot('walk-tank-buy');await press(/^Buy \$215$/);await wait(()=>!bay.panel);
 const paid=await home();assert.equal(await page.evaluate(()=>bay.s.home.storage.at(-1).sealed),true);assert.equal(paid.cash,start.cash-215);assert.deepEqual(paid.shelf,[...start.shelf,'tank']);
 await look(Math.PI/2);await walk(5.9,2.96);await door('garageIn');await walk(9.32,2.98);
 await look(0);await walk(9.22,-3.282);await face(7.93,-3.282,1.538);
 await shot('walk-tank-box');await use('parcel:21');await wait(()=>bay.activity?.source?.kind==='tank');
 await walk(9.22,2.97);await face(5.62,2.97);await walk(4.792,2.97);await face(2.465,3.078,.117);
 await delay(277);const plan=await read();console.log('Placing tank',plan);assert.equal(plan.reason,'');
 await shot('walk-tank-plan');await use();await wait(()=>!bay.activity&&bay.s.home.items.some(o=>o.kind==='tank'));
 await delay(967);const placed=await home();
 assert.deepEqual(placed.shelf,start.shelf);const {x,z,id}=placed.tank;assert.equal(placed.tank.sealed,false);
 await face(4.794,z+1.748);await walk(4.794,z+1.748);await face(x,z+1.748);await walk(x,z+1.748);await face(x,z,1.081);
 await use('item:'+id);await press(/^Kept$/);await shot('walk-tank-choice');
 await page.locator('.fish-card').first().tap({timeout:3200});await delay(241);
 await press(/^Swimming$/);await delay(422);await shot('walk-tank-own');
 await press(/^Done$/);await delay(689);await shot('walk-tank-home');
 const end=await home();assert.deepEqual(end.kept,[]);assert.equal(end.tank.aquarium.fish.length,1);
 assert.equal(end.tank.aquarium.fish[0].id,fish);assert.deepEqual(end.book,start.book);
 assert.equal(end.cash,paid.cash);assert.equal(end.xp,paid.xp);
 await page.reload({waitUntil:'domcontentloaded'});await boot();await delay(242);
 assert.deepEqual(await home(),end);console.log('Window tank restored',end.tank,end.tank.aquarium.fish);
}
module.exports={stockTank};
