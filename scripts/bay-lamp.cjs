// Continuation of the survival route in bay-world-walk.cjs. The player has
// just brought copper and quartz home and reloaded their household.
const assert=require('node:assert/strict');
// Set BAY_MANUAL=1 to pull the lever and install the lenses with two thumbs.
async function makeBeacon(phone){
 const manual=!!process.env.BAY_MANUAL;
 const {page,wait,delay,read,shot,tap,use,walk,look,face,passage,boot}=phone;
 const press=async name=>{await page.getByRole('button',{name}).first().tap({timeout:3600});await delay(192);};
 const goods=()=>page.evaluate(()=>({
   cash:bay.s.cash,parts:bay.s.parts,shelf:bay.s.home.storage.map(o=>[o.id,o.kind]),
   house:bay.s.home.items.map(o=>[o.id,o.kind,o.x,o.z,o.on]),xp:bay.s.bell.xp,
   best:bay.s.lv.best.Motel,report:bay.s.reports[0]?.detail
 }));
 const start=await goods();assert.equal(start.parts.copper,4);assert.equal(start.parts.quartz,2);
 const track=async(name,tab)=>{
   await tap('map');if(tab)await press(tab);await press(new RegExp('^'+name));
   await press(new RegExp('^Track '+name));
   const route=await page.evaluate(()=>bay.guidance?.points.map(({x,z})=>[x,z]));
   console.log(name,'via',route);assert.ok(route?.length>2);await press('Close map');return route;
 };
 const follow=async route=>{
   for(const [x,z] of route){await face(x,z);await walk(x,z,.223);}
   await wait(()=>!bay.guidance);
 };
 const door=async id=>{
   const open=await page.evaluate(id=>bay.world.doors.find(o=>o.id===id).open,id);
   if(!open)await use(id);
   await passage(id);
 };
 const leave=async (id,x,z,name,tab)=>{
   await face(x,z,1.52);await walk(x,z+1.599);await face(x,z,1.326);
   const route=await track(name,tab);await door(id+'Entry');await follow(route);
 };
 const visit=async(id,x,z,counter)=>{
   await face(x,z,1.3);await door(id+'Entry');await look(Math.PI,-.093);await walk(x,counter-1.923);
   await face(x,counter-.625,1.15);await shot('walk-shop-'+id);await use(id+'Desk');
 };
 const bench=async(id,x,z,u,v,name)=>{
   await face(x,z,1.3);await door(id+'Entry');await look(Math.PI,-.093);
   await walk(x,v-1.847);await face(u,v-1.847);await walk(u,v-1.847);await face(u,v-.472,1.233);
   await shot('walk-to-'+name);await use(name);await wait(()=>bay.activity?.ready);await delay(436);
   await shot('walk-at-'+name);
   const target=(x,y,z)=>phone.point(u-x,y+.052,v-z);
   if(name==='press'){
     await phone.swipe(await target(.319,1.54,.493),await target(.319,.976,.533),18,24);
   }else{
     const left=await target(-.485,1.093,.253),right=await target(.485,1.093,.253);
     const slot=await target(0,1.43,.162);
     await phone.down(...left,1);await phone.down(...right,2);
     try{
       for(let i=1;i<=15;i++){
         for(const [k,at] of [left,right].entries()){
           await phone.drag(at[0]+(slot[0]-at[0])*i/15,at[1]+(slot[1]-at[1])*i/15,k+1);
         }
         if(i===7)await shot('walk-lenses');
         await delay(22);
       }
     }finally{await phone.up(1);await phone.up(2);}
   }
   await wait(()=>bay.activity?.made);await delay(name==='press'?654:703);
   await shot('walk-made-'+name);await wait(()=>!bay.activity);
 };
 await look(Math.PI/2);await walk(.03,-1.62);await look(Math.PI);await walk(0,4.39);
 const route=await track('The Foundry');await door('front');await follow(route);
 if(manual)await bench('foundry',-41,69,-44.64,77.82,'press');
 else{
   await visit('foundry',-41,69,84.3);await shot('walk-smelt');await press(/^Smelt two copper bars/);
   await press(/^Make$/);await press(/^Close$/);
 }
 await wait(()=>bay.s.parts.bars===2);
 const refined=await goods();assert.equal(refined.parts.copper,0);assert.equal(refined.cash,start.cash);
 await leave('foundry',-41,69,'Lamplight');
 if(manual)await bench('lamp',-51,24,-53.59,29.359,'jig');
 else{
   await visit('lamp',-51,24,33.18);await press(/^Beacon lamp/);await delay(436);await shot('walk-beacon-preview');
   await press(/^Make$/);await press(/^Close$/);
 }
 await wait(()=>bay.s.home.storage.some(o=>o.kind==='beacon'));
 const made=await goods();assert.equal(made.parts.bars,0);assert.equal(made.parts.quartz,0);assert.equal(made.cash,start.cash);
 assert.equal(made.shelf.length,4);const id=made.shelf[3][0];console.log('Made',made);
 await leave('lamp',-51,24,'Your House','Activities');
 await face(0,4.52);await walk(0,2.96);await look(Math.PI/2);
 await walk(5.9,2.96);await door('garageIn');await walk(9.32,2.98);
 await look(0);await walk(9.22,-3.282);await face(7.93,-3.282,1.538);await shot('walk-beacon-box');
 await use('parcel:21');await wait(()=>bay.activity?.source?.kind==='beacon');
 await walk(9.22,2.97);await face(5.62,2.97);await walk(4.47,2.97);await face(1.63,2.97,.252);
 await delay(277);const pos=await read();console.log('Placing',pos);assert.equal(pos.reason,'');
 await shot('walk-beacon-place');await use();
 await wait(id=>!bay.activity&&bay.s.home.items.some(o=>o.id===id),id);
 await delay(912);const built=await goods();assert.deepEqual(built.shelf,start.shelf);
 const lamp=built.house.find(q=>q[0]===id);assert.equal(lamp[1],'beacon');
 await walk(lamp[2]+1.42,lamp[3]);await face(lamp[2],lamp[3],1.11);await shot('walk-beacon-lit');
 await use('item:'+id);await wait(id=>bay.s.home.items.find(o=>o.id===id).on===false,id);
 await delay(384);await shot('walk-beacon-off');await use('item:'+id);
 await wait(id=>bay.s.home.items.find(o=>o.id===id).on===true,id);await delay(389);
 const end=await goods();assert.equal(end.cash,start.cash);assert.equal(end.xp,start.xp);assert.equal(end.best,start.best);
 assert.equal(end.report,start.report);console.log('Beacon finished',end);
 await page.reload({waitUntil:'domcontentloaded'});await boot();await delay(311);
 assert.deepEqual(await goods(),end);
}
module.exports={makeBeacon};
