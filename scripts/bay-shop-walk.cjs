// A complete cash purchase using map controls, public paths, doors,
// the real store, bag and garage. See bay-home-walk.cjs for invocation.
const assert=require('node:assert/strict');
const {touchPhone}=require('./bay-touch.cjs');
(async()=>{
  const {browser,page,errors,wait,delay,read,shot,use,walk,look,face,passage,boot,tap}=await touchPhone('shop-walk');
  const press=async name=>{await page.getByRole('button',{name}).first().tap({timeout:5200});await delay(148);};
  const assets=()=>page.evaluate(()=>({
    unpaid:bay.cart.map(x=>x.sku),cash:bay.s.cash,bag:bay.s.parcels.map(x=>x.sku),
    garage:bay.s.home.storage.map(x=>x.kind),pieces:bay.s.home.items.map(o=>[o.kind,o.x,o.y,o.z,o.rot])
  }));
  const track=async(name,tab)=>{
    await tap('map');if(tab)await press(tab);
    await press(new RegExp('^'+name));
    const listed=await page.locator('.map-list .selected b').innerText();
    await press(new RegExp('^Track '+name));
    assert.equal(await page.locator('.map-list .selected b').innerText(),listed);
    assert.equal(await page.locator('.map-key').innerText(),name+' · '+listed);
    const route=await page.evaluate(()=>bay.guidance?.points.map(({x,z})=>[x,z]));
    assert.ok(route?.length>4);console.log(name,'via',route);
    await shot(tab?'walk-back-map':'walk-shop-map');await press('Close map');
    return route;
  };
  const follow=async route=>{
    for(const [i,[x,z]] of route.entries()){
      await face(x,z);await walk(x,z,.2);
      if(i===2)await shot(x< -20?'walk-east':'walk-crossing');
    }
    await wait(()=>!bay.guidance);
  };
  try{
    await look(Math.PI/2);await walk(.03,-1.6);await look(Math.PI);await walk(0,4.39);
    const out=await track('Hearth & Hem');
    await use('front');await passage('front');await follow(out);
    console.log('Shop entrance',await read());
    await face(-36,24);await use('hearthEntry');await passage('hearthEntry');
    await walk(-36,30.29);await look(-Math.PI/2);await walk(-39.61,30.29);
    await face(-41.05,30.29,1.07);await shot('walk-print');await use('sample9');
    await press('Evening');await shot('walk-product');await press('Bag item');
    const bag=await assets();console.log('Bag',bag);assert.equal(bag.cash,95);assert.deepEqual(bag.unpaid,['print']);
    await tap('bag');await press('Return last item');await press('Close');
    assert.equal((await assets()).unpaid.length,0);await use('sample9');await press('Bag item');
    await face(-36,32.8);await walk(-36,32.8);await face(-36,36.22);await walk(-36,34.82);
    await use('hearthDesk');await shot('walk-checkout');await press('Pay $47');
    const paid=await assets();console.log('Paid',paid);assert.equal(paid.cash,48);assert.deepEqual(paid.bag,['print']);
    const home=await track('Your House','Activities');
    await face(-36,24);await walk(-36,25.63);
    if(!await page.evaluate(()=>bay.world.doors.find(o=>o.id==='hearthEntry').open))await use('hearthEntry');
    await passage('hearthEntry');await follow(home);
    assert.deepEqual(await assets(),paid);
    await tap('bag');await press(/^Stow$/);await press('Close');
    await face(0,4.52);await walk(0,2.96);await look(Math.PI/2);
    await walk(5.9,2.96);await use('garageIn');await passage('garageIn');await walk(9.32,2.98);
    await look(0);await walk(9.22,-3.282);await face(7.93,-3.282,1.538);
    await use('parcel:21');await wait(()=>bay.activity?.source?.kind==='print');
    await walk(9.22,2.97);await face(5.62,2.97);await walk(4.06,2.97);
    await walk(-3.9,3.2);await walk(-4,4.98);await face(-6.86,4.98,1.54);await delay(292);
    const at=await read();console.log('Mount',at);assert.equal(at.reason,'');await shot('walk-mount');await use();
    await wait(()=>!bay.activity);await delay(900);await shot('walk-installed');
    const homeAgain=await assets();assert.equal(homeAgain.cash,48);assert.deepEqual(homeAgain.bag,[]);
    assert.deepEqual(homeAgain.garage,['chair','table','fern']);assert.equal(homeAgain.pieces.length,1);
    assert.equal(homeAgain.pieces[0][0],'print');
    await page.reload({waitUntil:'domcontentloaded'});await boot();
    assert.deepEqual(await assets(),homeAgain);assert.deepEqual(errors,[]);
    console.log('Passed purchase, walk and reload',homeAgain);
  }catch(e){
    console.error(await read(),await assets());await shot('shop-block');throw e;
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});