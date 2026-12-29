// Two players from clean saves. Join through the hall radio, walk to Pier
// Pizza, share work, change pilots and take both full receipts home.
// No starting inventory, teleport, state changes or accelerated clocks.
const assert=require('node:assert/strict');
const {touchPhone}=require('./bay-touch.cjs');
const {openRoom,join,closeRoom}=require('./bay-radio-walk.cjs');
const {outing}=require('./bay-outing.cjs');
const {kitchen}=require('./bay-cook.cjs');
const {flight}=require('./bay-delivery.cjs');
const step=async (h,x,z)=>{await h.face(x,z);await h.walk(x,z,.233);};
const route=async h=>{
  const {press}=outing(h);
  await h.tap('menu');await press('Field guide');await press(/^Pier Pizza$/);await press(/^Track Pier Pizza/);
  return h.page.evaluate(()=>bay.guidance.points.map(q=>[q.x,q.z]));
};
const walkInside=async h=>{
  await step(h,34.8,22.11);await h.face(34.8,24,1.38);await outing(h).door('pizzaEntry');
  await h.walk(34.84,30.41);
  await step(h,31.071,30.43);await h.face(31.071,31.659,1.27);await outing(h).door('pizzaStaff');
  await h.walk(31.071,33.49,.187);await step(h,32.68,33.43);
};
const flip=async (h,open)=>{
  await step(h,32.294,22.18);await h.face(32.294,23.646,1.629);await h.use('sign0');
  await h.wait(v=>bay.pizza.state.walk===v,open);await h.delay(651);await h.shot(open?'shared-open':'shared-shut');
};
const check=async h=>h.page.evaluate(()=>({money:bay.s.cash,pies:bay.s.stats.pies,air:bay.s.stats.deliveries,
 recipes:bay.s.stats.recipes,
 // Guest receipts include the recipient id. Compare order ids across players.
 paid:Object.keys(bay.s.receipts).filter(k=>k.startsWith('pier/'))
   .map(k=>k.endsWith('/'+bay.s.id)?k.slice(0,-1-bay.s.id.length):k).sort()}));
const serve=async (a,b)=>{
  const host=kitchen(a,true,'shared-june'),guest=kitchen(b,true,'shared-wren');
  const pilot=flight(b,guest),relay=flight(a,host);
  const code=await openRoom(a),status=await join(b,'Wren',code,true);assert.ok(status.strict);
  await host.press(/^Continue$/);
  await step(a,0,4.17);await a.face(0,5.99,1.28);await a.use('front');
  await b.face(0,4.17,1.36);await a.tap('wave');await b.tap('wave');await a.shot('shared-porch');
  await b.shot('shared-wave');
  const paths=await Promise.all([route(a),route(b)]);console.log('Outside',paths);
  await a.passage('front');
  await Promise.all([outing(a).follow(paths[0]),outing(b).follow(paths[1])]);
  console.log('At Pier Pizza');
  await walkInside(a);
  await step(a,39.32,33.44);
  const switchPower=async on=>{
    await step(a,39.372,34.626);await a.face(41.076,34.614,1.248);await a.use('switch0');
    await a.wait(v=>bay.pizza.state.online===v,on);
  };
  await switchPower(true);
  await a.wait(()=>bay.pizza.state.offer?.recipe==='pepperoni');
  await flip(b,true);
  await a.wait(()=>bay.pizza.state.people.some(p=>p.recipe==='odd'),null,12600);
  await Promise.all([walkInside(b),(async()=>{
    await a.walk(39.098,33.527,.183);await a.face(41.058,33.67,1.44);await a.use('online0');
    await host.press('Take on board B');await a.wait(()=>!bay.panel);
    await switchPower(false);await step(a,38.71,38.56);
  })()]);
  await guest.take('A');
  const tickets=(await guest.active()).tickets;
  console.log('Accepted',tickets);
  assert.deepEqual(tickets.map(t=>t[1]),['pepperoni','odd']);
  await step(b,31.09,33.62);await step(b,31.09,38.49);
  const load=async()=>{
    await a.wait(()=>bay.pizza.state.orders[0].stage==='oven',null,27000);
    await a.wait(()=>!bay.activity);await step(a,33.32,37.847);await a.face(39.096,40.809,1.236);
    await a.shot('shared-coworker');
  };
  await Promise.all([host.prep(1).then(load),guest.prep(0,async()=>a.wait(()=>bay.pizza.state.orders[0].stage==='oven',null,24000))]);
  const plan=await a.page.evaluate(()=>bay.pizza.state.orders.map(o=>({n:o.number,kind:o.kind,stage:o.stage,pad:o.pad,start:o.start})));
  console.log('Kitchen',plan);
  await a.shot('shared-oven');
  await b.wait(()=>bay.pizza.state.orders.find(o=>o.number===101)?.stage==='rack',null,42100);
  await guest.rack(101);await guest.box();await pilot.load(0);
  await b.tap('book');await pilot.stick();
  try{await b.wait(()=>bay.activity.drone.dist>8.16);}finally{await b.up(1);}
  await b.tap('extra');await b.wait(()=>!bay.activity);
  await a.wait(()=>bay.pizza.state.pads[0].state==='hover');
  const hover=await relay.pad(0);console.log('Hover',hover);
  await b.shot('shared-raised');await a.shot('shared-pilot');
  await step(b,38.731,33.707);await step(b,31.092,33.717);await guest.rack(102);
  await step(b,30.92,37.66);await step(b,31.556,37.696);
  await b.face(33.32,37.847,1.237);await a.face(31.556,37.696,1.254);
  assert.deepEqual(await relay.pad(0),hover);
  await b.tap('second');await guest.press(/^June/);
  await a.wait(()=>document.querySelector('[data-action=second]')?.innerText.includes('Take #102'));
  await a.shot('shared-receive');await a.tap('second');
  await a.wait(()=>bay.activity?.order?.number===102);await b.wait(()=>!bay.activity);
  await b.shot('shared-tray');await host.box(false);await b.shot('shared-packed');
  assert.deepEqual(await relay.pad(0),hover);
  await host.serve(102);
  assert.deepEqual(await relay.pad(0),hover);
  await relay.fly();
  await b.wait(()=>!!bay.pizza.state.pads[0].pilot);
  assert.equal(await b.page.locator('[data-action=extra]:visible').count(),0);
  await a.shot('shared-relay');
  await a.tap('extra');await a.wait(()=>!bay.activity);
  await b.wait(()=>bay.pizza.state.pads[0].state==='hover');
  await pilot.fly();await pilot.arrival(0);
  await a.wait(()=>bay.pizza.state.pads.every(p=>p.state==='rest'),null,28200);
  await a.wait(()=>!Object.keys(bay.s.outbox).length);
  const result=await host.active();console.log('Meals',result);
  assert.deepEqual(result.history,[[101,3],[102,3]]);assert.deepEqual(result.tickets,[]);
  await step(a,31.071,33.33);await a.face(31.071,31.659,1.32);await outing(a).door('pizzaStaff');
  await a.walk(31.071,30.44);await step(a,34.84,30.45);await step(a,34.84,25.87);
  await a.face(34.8,24,1.37);await outing(a).door('pizzaEntry');await a.walk(34.8,22.42);
  await flip(a,false);await b.wait(()=>!bay.pizza.state.walk);
  const payer=await check(a),friend=await check(b);
  assert.ok([139,141].includes(payer.money));assert.equal(payer.pies,2);assert.equal(payer.air,1);
  assert.equal(payer.paid.length,2);assert.deepEqual(friend,payer);
  console.log('Both paid',payer);
  await closeRoom(a);await b.wait(()=>!bay.net.active);
  await Promise.all([a,b].map(async h=>{
    await h.page.reload({waitUntil:'domcontentloaded'});await h.boot();await h.delay(264);
    assert.deepEqual(await check(h),payer);assert.deepEqual(h.errors,[]);
  }));
  console.log('Reloaded both profiles');
};
(async()=>{
 const a=await touchPhone('line-june'),b=await touchPhone('line-wren',{browser:a.browser,w:667,h:375});
 try{await serve(a,b);}
 catch(e){
  console.error(e);
  for(const [i,h] of [a,b].entries()){
   await h.cancel().catch(()=>{});await h.shot('shared-issue-'+i);
   console.log(i,await h.read(),await kitchen(h).active(),await h.page.evaluate(()=>document.body.innerText.slice(0,268)));
  }
  process.exitCode=1;
 }finally{await a.browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
