// From the starter room to the house computer, using only two thumbs.
// Run directly to test insufficient funds, or set BAY_STUDY=1 in bay-race-walk.
const assert=require('node:assert/strict');
const {touchPhone}=require('./bay-touch.cjs');
const {outing}=require('./bay-outing.cjs');
async function study(h){
 const {page,errors,wait,delay,read,shot,tap,use,walk,look,face,swipe,boot}=h;
 const {press,door}=outing(h),tool=name=>tap('arch-'+name);
 const house=()=>page.evaluate(()=>({cash:bay.s.cash,walls:bay.s.home.walls,rooms:bay.world.rooms.areas.length}));
 const draft=()=>page.evaluate(()=>{
   const a=bay.activity,v=a?.stage;
   return {item:a?.pending,problem:a?.issue,cost:a?.pendingPrice,quote:a?.q?.cost,error:a?.q?.error,
    n:a?.draft?.data.walls.length,rooms:v?.w.rooms.areas.map(x=>x.name),inside:a?.walk,
    panel:bay.panel?.name,help:bay.ui.toast.innerText};
 });
 const plan=(x,z)=>page.evaluate(([x,z])=>{
   const v=bay.activity.stage;
   return [innerWidth*.5+(x-v.cx)*v.scale,innerHeight*.5-17+(z-v.cz)*v.scale];
 },[x,z]);
 try{
   const before=await house();assert.equal(before.walls.length,0);
   await look(Math.PI/2);await walk(.03,-1.62);await look(Math.PI);await walk(0,2.99);
   await face(-3.318,2.95);await walk(-3.318,2.95);
   await face(-2.41,.914,1.25);await shot('walk-study-before');
   await use('desk');await press(/Plan rooms/);
   await wait(()=>bay.activity?.id==='architect');await delay(347);
   await shot('walk-study-plan');await tool('door');
   await swipe(await plan(-1.15,0),await plan(-1.15,6),8,19);
   const pick=await draft();console.log('Hinged segment',pick);await shot('walk-study-line');
   assert.equal(pick.problem,'');assert.equal(pick.cost,97);
   await tool('walk');assert.ok((await draft()).inside);await shot('walk-study-preview');
   const grip=await page.locator('[data-action="main"]').boundingBox();
   await h.press('main');await delay(105);assert.deepEqual((await draft()).item,pick.item);
   await h.drag(grip.x-15,grip.y+4,2);await delay(164);
   assert.notDeepEqual((await draft()).item,pick.item);await shot('walk-study-grip');
   await h.cancel();await delay(213);assert.deepEqual((await draft()).item,pick.item);
   await tool('walk');await tool('apply');await wait(()=>bay.activity.draft.data.walls.length===1);
   await tool('undo');assert.equal((await draft()).n,0);
   await tool('redo');assert.equal((await draft()).n,1);
   assert.equal((await draft()).rooms.length,before.rooms+1);
   await tool('compare');await shot('walk-study-original');await tool('compare');
   await shot('walk-study-after');await tool('review');await wait(()=>bay.panel?.name==='Review the work');
   const buy=page.getByRole('button',{name:/Build \$97/});
   assert.equal(await buy.isDisabled(),before.cash<97);
   if(before.cash<97){
     await shot('walk-study-short');
     assert.ok((await page.locator('.sheet').innerText()).includes('Not enough cash'));
     assert.deepEqual(await house(),before);console.log('Review blocked at',before.cash);
   }else{
     await shot('walk-study-receipt');await buy.tap();await wait(()=>!bay.activity&&!bay.panel);
     await delay(501);const after=await house(),id=after.walls[0]?.id;
     assert.equal(after.cash,before.cash-97);assert.equal(after.walls.length,1);assert.equal(after.rooms,before.rooms+1);
     assert.equal(after.walls[0].kind,'door');
     await face(-1.15,3,1.16);await shot('walk-study-shut');await door(id);await shot('walk-study-open');
     await walk(.11,3);await face(-1.15,3,1.21);await shot('walk-study-outside');
     await page.reload({waitUntil:'domcontentloaded'});await boot();assert.deepEqual(await house(),after);
     await look(Math.PI/2);await walk(.03,-1.62);await look(Math.PI);await walk(0,3);
     await face(-1.15,3,1.17);await door(id);await walk(-3.31,3);await face(-2.41,.914,1.25);
     await shot('walk-study-reloaded');await use('desk');await wait(()=>bay.panel);
     assert.deepEqual(await house(),after);console.log('Study built and reopened from the hall',after);
   }
   assert.deepEqual(errors,[]);
 }catch(e){
   console.log(await read(),await draft(),await page.evaluate(()=>document.body.innerText.slice(-283)));
   await shot('walk-study-block');throw e;
 }
}
module.exports={study};
if(require.main===module)(async()=>{
 const h=await touchPhone('study-walk');
 try{await study(h);}finally{await h.browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
