// With the local preview running, node scripts/bay-home-walk.cjs
// BAY_W, BAY_H and BAY_SHOTS optionally set the viewport and capture folder.
const assert=require('node:assert/strict');
const {touchPhone}=require('./bay-touch.cjs');
(async()=>{
  const {browser,page,errors,wait,delay,read,shot,use,walk,look,face,passage,boot}=await touchPhone('home-walk');
  const house=()=>page.evaluate(()=>({cash:bay.s.cash,shelves:bay.s.home.storage.map(o=>o.id),
    pieces:bay.s.home.items.map(o=>[o.id,o.kind,o.x,o.z,o.rot])}));
  try{
    const start=await house();
    assert.deepEqual(start,{cash:95,shelves:['gift0','gift1','gift2'],pieces:[]});
    console.log('New household',await read());
    await look(Math.PI/2);await walk(.03,-1.62);
    await look(Math.PI);await walk(.03,2.96);await shot('walk-hall');
    await look(Math.PI/2);await walk(5.81,2.96);await use('garageIn');await passage('garageIn');
    await walk(9.26,2.96);await face(7,2.9);await use('garageIn');await passage('garageIn',false);
    console.log('Garage',await read());
    await look(0);await walk(9.23,-1.786);await face(7.93,-1.786,1.538);await shot('walk-shelf');
    await use('parcel:19');await wait(()=>bay.activity?.source?.id==='gift0');
    await walk(9.18,2.94);await face(7,2.9,1.25);await walk(7.885,2.94);
    await wait(()=>bay.activity?.door?.id==='garageIn');await shot('walk-latch');
    await use();await passage('garageIn');
    assert.equal((await read()).carry,'gift0');
    await walk(4.43,2.98);await face(1.52,2.98,.22);await delay(279);
    const carrying=await read();console.log('In the living room',carrying);
    assert.equal(carrying.reason,'');await shot('walk-place');await use();
    await wait(()=>!bay.activity&&!bay.world.objects.get('item:gift0')?.disabled);
    const placed=await house();assert.equal(placed.pieces.length,1);
    assert.deepEqual(placed.shelves,['gift1','gift2']);
    const [id,kind,x,z]=placed.pieces[0];assert.equal(id,'gift0');assert.equal(kind,'chair');
    await walk(4,4.41);await walk(x,4.41);await face(x,z,.61);await use('item:gift0');
    await wait(()=>!!bay.seated);await delay(562);await shot('walk-sit');
    await use();await delay(408);await walk(.04,4.52);await face(0,6);
    await use('front');await passage('front');await walk(0,10.86);
    console.log('High Street',await read());await shot('walk-outside');
    await face(0,6);await walk(0,4.46);await face(x,z,.62);await wait(()=>bay.focus?.id==='item:gift0');
    const end=await read();assert.ok(end.walked>33);
    console.log('Home',end);
    await page.reload({waitUntil:'domcontentloaded'});await boot();
    assert.deepEqual(await house(),placed);assert.deepEqual(errors,[]);
    console.log('Passed touch-only route and reload',placed);
  }catch(e){
    console.error(await read());await shot('walk-block');throw e;
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});