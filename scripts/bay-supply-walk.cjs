// Walk a new household to West End. Leave an item at the till, pay for
// the rest, reopen the seven parcels and unpack them using the bag.
const {touchPhone}=require('./bay-touch.cjs');
const {outing}=require('./bay-outing.cjs');
const assert=require('node:assert/strict');
(async()=>{
 const h=await touchPhone('supply-walk');
 const {page,wait,delay,tap,use,face,walk,boot,shot,down,cancel}=h;
 const {leaveHome,door,press}=outing(h);
 const read=()=>page.evaluate(()=>({cash:bay.s.cash,ammo:bay.s.supply.ammo.pistol||0,aid:bay.s.supply.aid,
   parcels:bay.s.parcels.map(a=>a.sku),bag:bay.cart.map(a=>a.sku)}));
 const reopen=async()=>{await delay(420);await page.reload({waitUntil:'domcontentloaded'});await boot();};
 const select=async label=>{
   const {bag}=await read();
   await use('westDesk');if(bag.length)await press('Keep shopping');
   await press(/^Field kit/);await press(label);
 };
 try{
   await leaveHome('West End Outfitters');
   await face(-41,7,1.273);await door('westEntry');await walk(-41,1.872);await face(-41,-.25,1.164);
   await select(/^Pistol ×/);
   await press(/^Max/);await shot('walk-eight-boxes');
   const fewer=page.getByRole('button',{name:'One fewer'}),r=await fewer.boundingBox();
   await down(r.x+18,r.y+18);await cancel();await delay(178);
   await wait(()=>document.querySelector('.supply-picker strong')?.textContent==='8 boxes');
   await press('One fewer');await press('One fewer');await press('Put in bag');
   const bag=Array(6).fill('pistol');
   assert.deepEqual((await read()).bag,bag);
   await select(/^First aid/);await press('Put in bag');bag.push('aid');
   await select(/^Pistol ×/);await shot('walk-spare-box');await press('Put in bag');
   await use('westDesk');await shot('walk-supply-checkout');
   await press('Undo last');
   assert.deepEqual(await read(),{cash:95,ammo:0,aid:0,parcels:[],bag});
   await press(/^Pay \$76/);
   const paid={cash:19,ammo:0,aid:0,parcels:bag,bag:[]};
   assert.deepEqual(await read(),paid);await reopen();
   assert.deepEqual(await read(),paid);
   await tap('bag');await press('Previous');await shot('walk-supply-paid');
   await press(/^Stow$/);
   assert.equal((await read()).aid,1);
   await press('Stow all that fit');
   const stowed={cash:19,ammo:216,aid:1,parcels:[],bag:[]};
   assert.deepEqual(await read(),stowed);await reopen();assert.deepEqual(await read(),stowed);
   assert.deepEqual(h.errors,[]);console.log('Saved',stowed);
 }catch(error){
   console.error(error.stack,await h.read(),await read());
   console.log(await page.evaluate(()=>document.body.innerText.slice(0,380)));
   await shot('walk-supply-stop');process.exitCode=1;
 }finally{await h.browser.close();}
})();
