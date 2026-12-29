// Fresh household, mirror and saved clothing, then the shop floor and Plate Sprint.
// All navigation, editing, purchases and shots use browser touch input.
const assert=require('node:assert/strict');
const {touchPhone}=require('./bay-touch.cjs');
const {outing}=require('./bay-outing.cjs');
const profile=h=>h.page.evaluate(()=>{
  const {body,clothes,outfits,closet,cash,receipts,supply,guns}=bay.s;
  return {body,clothes,outfits,closet,cash,sprints:bay.s.stats.sprints,receipts:Object.keys(receipts).filter(k=>k.startsWith('plate/')),supply,guns};
});
async function dress(h){
  const {walk,look,face,use,wait,delay,shot,swipe}=h,{press}=outing(h);
  const initial=await profile(h);
  await walk(-4.47,-1.761);
  await face(-4.47,-.294,1.21);await wait(()=>bay.world.reflection?.owner==='mirror'&&!!bay.world.mirrorTarget);
  await shot('walk-first-mirror');await use('mirror');
  await press(/^June$/);await press(/^Hair$/);await press(/^Braids$/);
  await shot('walk-face');await press(/^Cancel$/);
  assert.deepEqual(await profile(h),initial);
  await use('mirror');await press(/^Wren$/);await press(/^Tapered$/);
  await press(/^Clothes$/);await press(/^Outerwear$/);await press(/^Deck jacket/);
  await swipe([92,135],[171,130]);await press(/^Before$/);await shot('walk-before');
  await press(/^Show preview$/);await delay(208);await shot('walk-jacket');
  await press(/^Outfits$/);await press(/^Save this look$/);await press(/^Apply$/);
  const changed=await profile(h);
  assert.equal(changed.body.preset,4);assert.equal(changed.body.build,1);assert.equal(changed.body.hair,7);
  assert.equal(changed.clothes.outer,'jacket');assert.deepEqual(changed.outfits[0],changed.clothes);
  assert.equal(changed.cash,95);assert.deepEqual(changed.closet,initial.closet);
  await delay(739);await shot('walk-applied');await look(Math.PI/2);
}
async function clothesShop(h){
  const {face,walk,use,wait,delay,shot}=h,{press,door}=outing(h);
  await face(-41,7,1.273);await door('westEntry');await walk(-41,4.225);
  await face(-43.88,4.21);await walk(-43.88,4.21);
  await face(-47.91,2.816,1.36);await shot('walk-rail');
  await walk(-47.91,4.213);await face(-47.908,2.816,1.376);
  await shot('walk-hanger');await use('tryover');await wait(()=>bay.panel?.name==='Fitting room');
  await delay(500);await shot('walk-overshirt');
  const front=await h.page.locator('.studio .entry').first().innerText();assert.match(front,/Harvest overshirt/);
  assert.ok(Math.abs((await h.read()).y-.053)<.003);
  await press(/^Daylight$/);await press(/^Evening$/);await press(/^Before$/);await press(/^After$/);
  const before=await profile(h);assert.equal(before.cash,95);assert.equal(before.clothes.outer,'jacket');
  await press(/^Buy \$59 · Harvest overshirt/);
  await wait(()=>bay.s.cash===36);
  const bought=await profile(h);
  assert.equal(bought.closet.filter(x=>x==='over').length,1);assert.equal(bought.clothes.outer,'jacket');
  await press(/^Outfits$/);await press(/^Save this look$/);await press(/^Apply$/);
  const worn=await profile(h);assert.equal(worn.clothes.outer,'over');assert.deepEqual(worn.body,before.body);
  assert.equal(worn.outfits[1].outer,'over');
  await face(-43.84,4.21);await walk(-43.84,4.21);
  await face(-43.82,.78);await walk(-43.82,.78);
  await face(-48.34,1.34);await walk(-48.34,1.34);
  await face(-49.88,1.4,1.21);
  await wait(()=>bay.world.reflection?.owner==='fit'&&!!bay.world.mirrorTarget);
  await delay(509);await shot('walk-fit-glass');await use('fit');await press(/^Outfits$/);
  await press(/^Deck jacket/);await press(/^Apply$/);await delay(487);await shot('walk-fit-jacket');
  const restored=await profile(h);
  assert.equal(restored.clothes.outer,'jacket');assert.deepEqual(restored.body,worn.body);
  await use('fit');await press(/^Outfits$/);await press(/^Harvest overshirt/);await press(/^Apply$/);
  assert.deepEqual(await profile(h),worn);
  await face(-43.91,.78);await walk(-43.91,.78);
}
async function sprint(h){
  const {face,walk,use,shot}=h,{press}=outing(h);
  await face(-43.91,-3.354);await walk(-43.91,-3.354);
  await face(-41,-3.354);await walk(-41,-3.354);await face(-41,-4.693,1.155);
  await shot('walk-plate-entry');await use('plater');await press(/^Desk Clerk/);
  await sweeps(h);
}
async function sweeps(h,watch){
  const {page,wait,face,tap,use,shot}=h;
  await wait(()=>bay.activity?.id==='range');
  const centers=await page.evaluate(()=>bay.activity.r.centers.map(p=>[p.center.x,p.center.z,p.center.y]));
  const before=await profile(h);
  let best=Infinity;
  for(let n=0;n<2;n++){
    if(n)await use();
    await wait(()=>bay.activity?.hits===0);
    assert.equal(await page.evaluate(()=>bay.activity.startAt),null);
    for(const [i,coords] of centers.entries()){
      await face(...coords);
      if(!n&&i===4){await shot('walk-plate-mid');if(watch)await watch(i);}
      await tap('main');await wait(num=>bay.activity.hits===num,i+1,1400);
    }
    await wait(()=>bay.activity?.done);await shot('walk-plate-win-'+n);
    const result=await page.evaluate(()=>({shots:bay.activity.shots,remaining:bay.activity.remaining,centers:bay.activity.inner}));
    console.log('Sweep',n,result);assert.equal(result.shots,12);assert.ok(result.remaining>0);
    if(watch)await wait(cash=>bay.s.cash===cash,before.cash+25);
    best=Math.min(best,Math.round((30-result.remaining)*1000));
    await wait(ms=>bay.s.stats.sprints?.Pistol?.ms===ms,best);
    const after=await profile(h);assert.equal(after.cash,before.cash+25);assert.equal(after.receipts.length,1);
    assert.deepEqual(after.supply,before.supply);assert.deepEqual(after.guns,before.guns);
  }
  await tap('alt');await wait(()=>!bay.activity);
}
async function checkRecord(h,end){
  const {press}=outing(h);
  await h.tap('menu');await press(/^Journal$/);await press(/^Career$/);await press(/^Plate Sprint/);
  const text=await h.page.locator('.entry').filter({hasText:'Desk Clerk'}).last().innerText();
  assert.ok(text.includes((end.sprints.Pistol.ms*.001).toFixed(2)+' s'));
  assert.equal(end.sprints.Pistol.space,'town');assert.equal(end.sprints.Pistol.shots,12);
  await h.shot('walk-sprint-record');
}

module.exports={dress,clothesShop,sweeps,profile,checkRecord};
if(require.main===module)(async()=>{
 const h=await touchPhone('west-walk');
 try{
   await dress(h);console.log('Dressed',await h.read());
   await outing(h).leaveHome('West End Outfitters');
   await clothesShop(h);console.log('West End',await h.read());await sprint(h);
   const end=await profile(h);assert.equal(end.cash,61);
   await h.page.reload({waitUntil:'domcontentloaded'});await h.boot();assert.deepEqual(await profile(h),end);
   await checkRecord(h,end);
   assert.deepEqual(h.errors,[]);console.log('Saved',end.cash,end.outfits.map(o=>o?.outer),end.receipts);
 }catch(e){
   console.error(e);console.log(h.errors,await h.read(),await h.page.evaluate(()=>document.body.innerText.slice(0,480)));
   await h.shot('walk-west-fail');process.exitCode=1;
 }finally{await h.browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
