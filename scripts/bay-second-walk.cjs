// Check the physical finds against Ada’s own counter from a fresh save.
const assert=require('node:assert/strict');
const {touchPhone}=require('./bay-touch.cjs');
const {outing}=require('./bay-outing.cjs');
(async()=>{
 const h=await touchPhone('second-walk');
 const {browser,page,errors,shot,read,walk,face,use,wait}=h;
 const {leaveHome,door,press}=outing(h);
 const funds=()=>page.evaluate(()=>({cash:bay.s.cash,stored:bay.s.home.storage.length,finds:bay.s.finds}));
 try{
   const before=await funds(),titles=[];
   await leaveHome('Second Tide','Shops');await face(93,6,1.297);await door('secondEntry');await walk(93,4.417);
   await shot('walk-second-entry');
   for(const [i,side] of [-1,1,-1,1].entries()){
     const z=i<2?1.483:-2.694;
     if(i===2){await face(93,z);await walk(93,z);}
     await face(93+1.574*side,z);await walk(93+1.574*side,z);
     await face(93+side*2.807,z,1.008);
     const id='secondFind'+i;
     await wait(k=>bay.focus?.id===k,id);await shot('walk-second-'+i);await use(id);
     const title=await page.evaluate(()=>bay.panel?.name);titles.push(title);
     assert.ok(await page.getByRole('button',{name:'Make',exact:true}).isDisabled());
     await shot('walk-second-preview-'+i);await press('Cancel');
   }
   await face(93,-3.84);await walk(93,-3.84);
   await face(93,-5.77,1.43);await shot('walk-ada');await use('secondDesk');
   const text=await page.locator('.sheet').innerText();console.log('Stands',titles,'Counter',text);
   assert.equal(new Set(titles).size,4);
   for(const title of titles)assert.ok(text.includes(title));
   await press('Close');assert.deepEqual(await funds(),before);assert.deepEqual(errors,[]);
 }catch(e){console.log(await read(),await page.evaluate(()=>document.body.innerText.slice(-391)));await shot('walk-second-block');throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
