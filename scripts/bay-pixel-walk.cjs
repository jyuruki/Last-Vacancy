// Reach a public cabinet and exchange the actual payout for a garage prize.
// Only the phone canvas and controls receive input. All page reads are passive.
const assert=require('node:assert/strict');
const {touchPhone}=require('./bay-touch.cjs');
const {outing}=require('./bay-outing.cjs');

async function playClaw(h){
 const {page,wait,delay,shot,press,up}=h;
 for(let i=0;i<4;i++){
   await wait(i=>bay.activity.r.phase==='aim'&&bay.activity.r.attempt===i,i,8340);
   const r=await page.locator('.pixel-view').boundingBox();
   const bear=await page.evaluate(()=>{
     const toys=bay.activity.r.plush;
     const {x,z,kind}=toys.find(o=>o.kind===4&&!o.gone)||toys.find(o=>!o.gone);
     return {x,z,kind};
   });
   const x=486+(bear.x-486)*(.906+.00081*bear.z),y=303+bear.z*.718-28*(.826+.00142*bear.z);
   await page.touchscreen.tap(r.x+x*r.width/960,r.y+y*r.height/540);
   await wait(o=>{
     const s=bay.activity.r;
     return Math.hypot(s.x-o.x,s.z-o.z)<2&&Math.hypot(s.sx,s.sz)<9;
   },bear,4600);
   if(!i)await shot('walk-claw-aim');
   await press('main',11);
   try{
     await wait(()=>['haul','miss'].includes(bay.activity.r.phase));
     if(!i){await delay(235);await shot('walk-claw-lift');}
   }finally{await up(11);}
   console.log('Grab',i+1,bear,await page.evaluate(()=>bay.activity.r.phase));
 }
 await wait(()=>bay.panel&&bay.activity?.award);
 await delay(718);await shot('walk-claw-result');
}

async function takeHome(h,id){
 const {walk,face,look,shot,use,page,wait,delay}=h,{door}=outing(h);
 await face(0,4.466);await door('front');await walk(0,2.971);await look(Math.PI/2);
 for(const [box,slot,level,kind] of [['gift1',20,-2.534,'table'],[id,21,-3.282,'bear']]){
   await look(Math.PI/2);await walk(5.9,2.96);await door('garageIn');await walk(9.32,2.98);
   await look(0);await walk(9.22,level);await face(7.93,level,1.538);await shot('walk-'+kind+'-box');
   await use('parcel:'+slot);await wait(id=>bay.activity?.source?.id===id,box);
   await walk(9.22,2.97);await face(5.62,2.97);await walk(4.76,2.97);await walk(-3.1,2.8);
   await look(Math.PI,kind==='table'?-.559:-.401);await delay(322);
   if(kind==='bear'){await h.tap('main');await h.tap('main');}
   const next=await page.evaluate(()=>bay.activity.next);
   console.log('Placing',next);await shot('walk-'+kind+'-plan');
   assert.equal(next.id,box);assert.equal(next.kind,kind);
   if(kind==='bear')assert.equal(next.parent,'gift1');
   await use();await wait(id=>!bay.activity&&bay.s.home.items.some(o=>o.id===id),box);
   await delay(922);await shot('walk-'+kind+'-home');
 }
}

(async()=>{
 const h=await touchPhone('pixel-walk');
 const {browser,errors,page,wait,read,face,use,delay,shot,boot,walk}=h;
 const {track,follow,leaveHome,press,door}=outing(h);
 const records=()=>page.evaluate(()=>{
   const s=bay.s;
   return {cash:s.cash,tickets:s.tickets,cleared:s.arcade.cleared,bests:s.arcade.bests,
     plays:s.arcade.plays,prizes:s.arcade.redeemed,storage:s.home.storage.map(o=>[o.kind,o.id]),
     bear:s.home.items.find(o=>o.kind==='bear')};
 });
 try{
   const start=await records();
   assert.equal(start.tickets,0);assert.equal(start.plays,0);assert.equal(start.cash,95);
   await leaveHome('Pixel Tide Arcade','Activities');await face(-84,7.5,1.654);await shot('walk-regent');
   await door('arcadeEntry');await walk(-84,3.212);await face(-84,-4.935,1.652);await shot('walk-regent-entry');
   await face(-87.33,-3.814);await walk(-87.33,-3.814);await face(-87.33,-5.924,1.413);
   await shot('walk-claw-cabinet');await use('tide-claw');await press(/Play free/);
   await wait(()=>bay.activity?.id==='pixel');await delay(539);await shot('walk-claw-start');
   assert.deepEqual(await records(),start);await playClaw(h);
   const won=await records();console.log('Won',won);
   assert.equal(won.tickets,28);assert.equal(won.cash,95);assert.equal(won.plays,1);
   await press(/^Leave$/);await wait(()=>!bay.activity&&!bay.panel);
   await face(-87.43,.756);await walk(-87.43,.756);await face(-92.465,.714);await walk(-92.465,.714);
   await face(-92.686,-1.045,.956);await shot('walk-prizes');await use('tickets');await press(/Cove bear/);
   await shot('walk-prize-preview');await press(/Redeem 24/);await wait(()=>bay.s.tickets===4);
   const paid=await records(),[kind,id]=paid.storage.at(-1);console.log('Claimed',paid);
   assert.equal(kind,'bear');assert.equal(paid.prizes.includes('bear'),true);
   assert.equal(paid.cash,95);assert.equal(paid.plays,1);
   await face(-84,5.91);await walk(-84,5.91);await face(-84,7.5,1.436);
   const route=await track('Your House','Activities');await door('arcadeEntry');await follow(route);
   await takeHome(h,id);
   const installed=await records();assert.deepEqual(installed.storage,start.storage.filter(q=>q[1]!=='gift1'));
   assert.equal(installed.bear.parent,'gift1');assert.equal(installed.bear.id,id);assert.equal(installed.tickets,4);assert.equal(installed.cash,95);
   await page.reload({waitUntil:'domcontentloaded'});await boot();
   assert.deepEqual(await records(),installed);assert.deepEqual(errors,[]);
   console.log('Home after reload',installed);
 }catch(e){
   console.error(e,errors,await read(),await records());
   console.log(await page.evaluate(()=>document.body.innerText.slice(0,345)));
   await shot('walk-pixel-error');process.exitCode=1;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
