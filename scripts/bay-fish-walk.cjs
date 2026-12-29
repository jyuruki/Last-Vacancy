// Walk from a clean household, use the free cane and choose three different outcomes.
const assert=require('node:assert/strict');
const {touchPhone}=require('./bay-touch.cjs');
const {outing}=require('./bay-outing.cjs');
const {cast}=require('./bay-catch.cjs');
(async()=>{
 const h=await touchPhone('fish-walk'),{browser,page,errors,wait,delay,read,shot,use,walk,look,face,boot}=h;
 const {press,leaveHome,track,follow,door}=outing(h);
 const aquarium=!!process.env.BAY_TANK;
 const book=()=>page.evaluate(()=>({cash:bay.s.cash,xp:bay.s.xp,held:bay.s.fish.kept.map(f=>f.id),book:bay.s.fish.book,landing:bay.s.fish.landing}));
 try{
   const start=await book();assert.equal(start.cash,95);assert.equal(start.held.length,0);
   await leaveHome('Saltglass Wharf','Activities');
   await face(137.93,37);await shot('walk-wharf');await walk(137.93,37);
   await face(138.429,35.18);await walk(138.429,35.18);
   await look(Math.PI/2,-.302);await shot('walk-wharf-rod');await use('rodhead');
   await wait(()=>bay.fishing.localLine?.phase==='ready');await delay(651);
   let kept=null,released=0,sold=0,total=start.cash;
   for(let i=0;i<(aquarium?27:8);i++){
     const offshore=aquarium&&kept&&released;
     const fish=await cast(h,offshore?
       {ms:846,style:i%3===0?'twitch':i%3===1?'deep':'retrieve',label:sold<2?'walk-outer':''}:
       {ms:kept?515:333,style:kept?sold?'rest':'deep':'twitch',label:kept?'':'walk-fish'});
     if(!fish)continue;
     await wait(()=>!!bay.s.fish.landing);
     if(!kept&&fish.length<=36){await press(/^Keep$/);kept=fish.id;}
     else if(kept&&sold&&!released){
       await press(/^Release$/);released++;
       await wait(()=>bay.activity.s.phase==='swim'&&bay.activity.s.t>.94);
       await shot('walk-swim-away');
     }
     else{await press(/^Sell /);sold++;total+=fish.price;}
     await wait(()=>!bay.s.fish.landing&&bay.activity.s.phase==='ready');
     assert.equal((await book()).cash,total);
     if(kept&&sold&&released&&(!aquarium||total>=215))break;
   }
   assert.ok(kept&&sold&&released);
   await h.tap('book');await shot('walk-fish-journal');await press(/^Done$/);
   await h.tap('use');await wait(()=>!bay.activity);await delay(288);
   const end=await book();assert.deepEqual(end.held,[kept]);
   assert.equal(end.xp,start.xp+(sold+released+1)*3);
   if(aquarium){
     assert.ok(total>=215);console.log('Earned',total,'from',sold,'sales and starting cash');
     await face(135,37);await walk(135,37);await face(120,37);await walk(120,37);
     const route=await track('Your House','Activities');await follow(route);
     await face(0,4.52);await door('front');await walk(0,2.96);
     await require('./bay-stock-tank.cjs').stockTank(h,kept);
   }else{
     await page.reload({waitUntil:'domcontentloaded'});await boot();assert.deepEqual(await book(),end);
   }
   assert.deepEqual(errors,[]);console.log('Fishing route and reload',end);
 }catch(e){
   console.log(await read(),await book(),await page.evaluate(()=>document.body.innerText.slice(-315)));
   await shot('walk-fish-block');throw e;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
