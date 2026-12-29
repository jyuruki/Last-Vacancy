// BAY_DRONE=1 node scripts/bay-pizza-walk.cjs
// Uses the real oven clock, a clean profile and normal touch controls.
const assert=require('node:assert/strict');
function flight(h,{active,deliver}){
 const {page,read,face,walk,use,tap,delay,wait,up,drag,down,shot}=h;
 const {width:w,height}=page.viewportSize();
 const current=()=>page.evaluate(()=>{
   const p=bay.activity.drone,t=bay.activity.goal;
   return {range:Math.hypot(p.x-t.x,p.z-t.z),x:p.x,y:p.y,z:p.z,vx:p.vx,vy:p.vy,vz:p.vz,state:p.state,to:t.name,tip:p.edge};
 });
 const pad=i=>page.evaluate(i=>{const p=bay.pizza.state.pads[i];return [p.state,p.x,p.y,p.z,p.yaw,p.order,p.home,p.pilot];},i);
 const fly=async()=>{
   await tap('extra');await wait(()=>bay.activity?.drone?.state==='fly');
   await delay(601);
 };
 const stick=async()=>{
   const x=w*.132,y=height*.69;
   await down(x,y,1);await drag(x,y-Math.min(56,height*.134),1);
 };
 const arrival=async (i,number=i+1)=>{
   await tap('book');
   for(let j=0;j<4;j++){
     const d=await current();console.log('Approaching',i,d);
     if(d.range<1.96)break;
     await tap('book');await stick();
     try{
       if(d.range>25){
         await h.press('toggle',3);
         try{await wait(()=>{const d=bay.activity.drone,t=bay.activity.goal;return Math.hypot(d.x-t.x,d.z-t.z)<17;},null,12200);}
         finally{await up(3);}
       }
       await wait(()=>{const d=bay.activity.drone,t=bay.activity.goal;return Math.hypot(d.x-t.x,d.z-t.z)<1.988;},null,15200);
     }finally{await up(1);}
     await h.press('alt',4);await delay(582);await up(4);
   }
   assert.ok((await current()).range<2.404);
   await tap('book');await shot('walk-over-'+i);await h.press('second');
   try{await wait(()=>bay.activity.drone.y<3.051,null,7119);}finally{await up(2);}
   await delay(779);await shot('walk-customer-'+i);console.log('Landing',i,await current());
   await wait(()=>document.querySelector('[data-action=use]')?.innerText.includes('Hand over'));
   await tap('use');await delay(481);await shot('walk-give-'+i);
   await wait(n=>bay.s.stats.deliveries===n,number);await wait(()=>!bay.activity);
   console.log('Paid',await active());
 };
 const launch=async i=>{
   await wait(n=>bay.pizza.state.orders.find(o=>o.number===n)?.stage==='rack',101+i,40900);
   await deliver(101+i);
   await load(i);
 };
 const load=async i=>{
   const z=36.123+i*1.439;
   await face(38.813,37.548);await walk(38.813,37.548);
   await face(38.799,z);await walk(38.799,z);await face(40.721,z,1.274);
   await shot('walk-flightbox-'+i);await use('pad'+i);await wait(i=>bay.pizza.state.pads[i].state==='armed',i);
   const from=await read();await fly();await h.press('main');
   try{await wait(()=>bay.activity.drone.y>=19.6,null,6250);}finally{await up(2);}
   await delay(569);const air=await current();console.log('Sky',air);
   await shot('walk-sky-'+i);
   const body=await read();assert.ok(Math.hypot(body.x-from.x,body.z-from.z)<.108);
 };
 return {current,pad,fly,stick,arrival,load,launch};
}
async function delivery(h,{prep,deliver,press,active}){
 const {page,face,walk,use,tap,wait,up,boot,shot}=h;
 const {fly,pad,current,stick,arrival,launch}=flight(h,{active,deliver});
 const bake=async i=>{
   const number=101+i;
   await prep(i?0:1);
   assert.equal((await active()).tickets.find(t=>t[0]===number)[2],'oven');
 };
 try{
   await face(39.32,33.44);await walk(39.32,33.44,.198);
   await face(39.372,34.626);await walk(39.372,34.626);await face(41.076,34.614,1.248);
   await use('switch0');await wait(()=>bay.pizza.state.online);
   await walk(39.098,33.527,.183);await face(41.058,33.67,1.44);
   for(const b of ['B','A']){
     await use('online0');await press('Take on board '+b);await wait(()=>!bay.panel);
   }
   const start=await active();assert.equal(start.open,false);
   assert.deepEqual(start.tickets.map(t=>t[1]),['pepperoni','odd']);
   await face(38.71,38.56);await walk(38.71,38.56);
   await bake(0);await launch(0);await tap('book');await stick();
   try{
     await h.press('toggle',3);
     try{await wait(()=>bay.activity.drone.dist>8.16);}
     finally{await up(3);}
     await shot('walk-boost');
   }finally{await up(1);}
   await tap('extra');await wait(()=>!bay.activity);
   const hover=await pad(0);console.log('Hover',hover);assert.equal(hover[0],'hover');assert.equal(hover.at(-1),'');
   await shot('walk-goggles-up');await bake(1);assert.deepEqual(await pad(0),hover);
   await fly();await arrival(0);await launch(1);await arrival(1);
   await wait(()=>bay.pizza.state.pads.every(p=>p.state==='rest'),null,21200);
   const end=await active();assert.deepEqual(end.tickets,[]);assert.equal(end.history.length,2);
   for(const [,s] of end.history)assert.equal(s,3);
   assert.ok([146,148,150].includes(end.cash));
   await page.reload({waitUntil:'domcontentloaded'});await boot();
   assert.equal((await active()).cash,end.cash);assert.equal(await page.evaluate(()=>bay.s.stats.deliveries),2);
   console.log('Passed hover, switching recipes and two deliveries',end);
 }catch(e){
   if(await page.evaluate(()=>!!bay.activity?.drone))console.log(await current());
   console.log(await pad(0),await pad(1));throw e;
 }
}
module.exports={delivery,flight};
