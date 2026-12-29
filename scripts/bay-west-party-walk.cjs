// Two actual touch profiles. Follow the path from home, try on an outfit,
// borrow the Desk Clerk at its display, play, then return to the counter.
const assert=require('node:assert/strict');
const {touchPhone}=require('./bay-touch.cjs');
const {outing}=require('./bay-outing.cjs');
const {openRoom,join,closeRoom}=require('./bay-radio-walk.cjs');
const {dress,clothesShop,sweeps,profile,checkRecord}=require('./bay-west-walk.cjs');

async function west(a,b){
  const host=outing(a),guest=outing(b);
  await host.press(/^Continue$/);
  await a.face(0,4.17);await a.walk(.01,4.17);await a.face(0,5.99,1.26);
  const [path,visitor]=await Promise.all([host.track('West End Outfitters'),guest.track('West End Outfitters')]);
  await host.door('front');
  await Promise.all([host.follow(path),guest.follow(visitor)]);
  await a.face(-41,7,1.273);await host.door('westEntry');await a.walk(-41,4.29);
  await a.face(-43.83,4.23);await a.walk(-43.83,4.23);await a.face(-47.91,4.213,1.36);
  await a.shot('walk-west-desk');
  const shop=clothesShop(b);
  await Promise.all([shop,(async()=>{
    await a.wait(()=>[...bay.net.actors.values()].some(o=>o.x<-47.45&&o.z>3.65),null,30000);
    await a.delay(497);await a.shot('walk-guest-dressed');
    await a.wait(()=>[...bay.net.actors.values()].some(o=>o.look.clothes.outer==='over'),null,24000);
    await a.delay(203);await a.shot('walk-guest-changed');
  })()]);
  const look=await a.page.evaluate(()=>[...bay.net.actors.values()][0].look);
  assert.deepEqual(Object.keys(look).sort(),['body','clothes']);
  assert.equal(look.body.preset,4);assert.equal(look.clothes.outer,'over');
  assert.deepEqual(look.clothes,(await profile(b)).clothes);
  await a.face(-43.46,-2.843);await a.walk(-43.46,-2.843);
  await a.face(-41,-4.62,1.37);
  await b.face(-43.87,4.656);await b.walk(-43.87,4.656);
  await b.face(-36.602,4.656);await b.walk(-36.602,4.656);
  await b.face(-36.602,3.299,1.241);await b.shot('walk-borrow');await b.use('inspect10');
  const old=await b.read();await guest.press(/^Try free$/);
  await sweeps(b,async hits=>{
    await a.wait(hits=>bay.world.range.centers.filter(c=>c.hit).length===hits,hits);
    assert.ok(await a.page.evaluate(()=>[...bay.net.rigs.values()].some(r=>r.lvGear?.key==='Pistol')));
    await a.shot('walk-plate-visitor');
  });
  await a.wait(()=>!bay.plates.watch('town')&&!Object.keys(bay.s.outbox).length);
  const back=await b.read();assert.ok(Math.hypot(old.x-back.x,old.z-back.z)<.073);
  await a.wait(p=>[...bay.net.actors.values()].some(o=>Math.hypot(o.x-p.x,o.z-p.z)<.13&&!o.held),back);
  await b.shot('walk-gun-return');
  assert.equal((await profile(a)).cash,95);assert.equal((await profile(b)).cash,61);
  const later=await profile(b);
  assert.deepEqual(later.receipts,['plate/1']);assert.deepEqual(later.outfits.map(o=>o.outer),['jacket','over']);
  console.log('Return',back,'plate receipts',later.receipts);
  return later;
}

(async()=>{
  const a=await touchPhone('pair-west-host'),b=await touchPhone('pair-west-guest',{browser:a.browser,w:667,h:375});
  try{
    const [room]=await Promise.all([openRoom(a),dress(b)]);
    const status=await join(b,'Wren',room,false);assert.ok(status.strict);
    await a.wait(()=>bay.net.members.size===2&&bay.allowTestWarps===false);
    const later=await west(a,b);
    await closeRoom(a);await b.wait(()=>!bay.net.active);
    await b.page.reload({waitUntil:'domcontentloaded'});await b.boot();
    assert.deepEqual(await profile(b),later);await checkRecord(b,later);
    assert.deepEqual(a.errors,[]);assert.deepEqual(b.errors,[]);
    console.log('Party wear, loan and prize saved',later.cash);
  }catch(e){
    console.error(e);
    for(const [i,h] of [a,b].entries()){
      console.log(h.errors,await h.read(),await h.page.evaluate(()=>document.body.innerText.slice(0,360)));
      await h.shot('walk-pair-west-fail-'+i);
    }
    process.exitCode=1;
  }finally{await a.browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
