// A fresh household walks to work, serves two walk-ins and closes the shop.
// Use with the local room server as in bay-home-walk.cjs. Touch input only.
const assert=require('node:assert/strict');
const {touchPhone}=require('./bay-touch.cjs');
(async()=>{
  const air=!!process.env.BAY_DRONE;
  const h=await touchPhone(air?'delivery-walk':'pizza-walk');
  const {browser,page,errors,wait,delay,read,shot,use,walk,look,face,passage,boot,tap}=h;
  const {press,ticket,active,take,prep,deliver}=require('./bay-cook.cjs').kitchen(h,air);
  try{
    await look(Math.PI/2);await walk(.03,-1.6);await look(Math.PI);await walk(0,4.39);
    await tap('menu');await press('Field guide');await press(/^Pier Pizza$/);await press(/^Track Pier Pizza/);
    const route=await page.evaluate(()=>bay.guidance?.points.map(({x,z})=>[x,z]));
    console.log('Route',route);assert.ok(route?.length>2);
    await use('front');await passage('front');
    for(const [x,z] of route){await face(x,z);await walk(x,z,.2);}
    await wait(()=>!bay.guidance);
    if(!air){
      await face(32.294,22.18);await walk(32.294,22.18);await face(32.294,23.646,1.629);
      await shot('walk-sign');await use('sign0');await wait(()=>bay.pizza.state.walk);
    }
    await face(34.8,22.11);await walk(34.8,22.11);await face(34.8,24,1.38);await shot('walk-restaurant');
    if(!await page.evaluate(()=>bay.world.doors.find(d=>d.id==='pizzaEntry').open))await use('pizzaEntry');
    await passage('pizzaEntry');await walk(34.84,30.41);await shot('walk-counter');
    await face(31.071,30.43);await walk(31.071,30.43);await face(31.071,31.659,1.27);
    await shot('walk-staff');await use('pizzaStaff');await passage('pizzaStaff');
    await walk(31.071,33.49,.18);await shot('walk-kitchen');
    await face(32.68,33.43);await walk(32.68,33.43);
    if(air){
      await require('./bay-delivery.cjs').delivery(h,{prep,deliver,press,active});
      assert.deepEqual(errors,[]);return;
    }
    await take('B');await take('A');
    const orders=(await active()).tickets;
    assert.deepEqual(orders.map(o=>o[1]),['pepperoni','odd']);
    await face(31.09,33.62);await walk(31.09,33.62);await face(31.09,38.49);await walk(31.09,38.49);
    await prep(1);await prep(0);
    await wait(()=>bay.pizza.state.orders.every(o=>o.stage==='rack'),null,42000);
    await deliver(orders[1][0]);await deliver(orders[0][0]);
    await face(31.071,33.33);await walk(31.071,33.33);await face(31.071,31.659,1.32);
    await use('pizzaStaff');await passage('pizzaStaff');await walk(31.071,30.44);
    await face(34.84,30.45);await walk(34.84,30.45);await face(34.84,25.87);await walk(34.84,25.87);
    await face(34.8,24,1.37);
    if(!await page.evaluate(()=>bay.world.doors.find(d=>d.id==='pizzaEntry').open))await use('pizzaEntry');
    await passage('pizzaEntry');await walk(34.8,22.42);
    await face(32.294,22.18);await walk(32.294,22.18);await face(32.294,23.646,1.629);
    await use('sign0');await wait(()=>!bay.pizza.state.walk);await delay(650);await shot('walk-closed');
    const finish=await active();
    assert.equal(finish.history.length,2);assert.equal(finish.cash,95+25+finish.history.reduce((t,o)=>t+o[1]*2,0));
    await page.reload({waitUntil:'domcontentloaded'});await boot();
    const after=await active();assert.equal(after.cash,finish.cash);assert.equal(after.open,false);assert.deepEqual(after.tickets,[]);
    assert.deepEqual(errors,[]);console.log('Walk, two orders, close and reload',after);
  }catch(e){
    console.error(await read(),await active(),await ticket());await shot('pizza-walk-block');throw e;
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
