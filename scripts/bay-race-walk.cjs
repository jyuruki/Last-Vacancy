// Walk to a loaner, race with two real touch points and reload the result.
// BAY_CAR=breaker|pippin|finch BAY_ROUTE=ridge|narrows BAY_COURSE=sprint|circuit
const assert=require('node:assert/strict');
const {touchPhone}=require('./bay-touch.cjs');
const {outing}=require('./bay-outing.cjs');
(async()=>{
 const type=process.env.BAY_CAR||'breaker',branch=process.env.BAY_ROUTE||'ridge',course=process.env.BAY_COURSE||'sprint';
 const {driver}=await import('../tests/support/bay-wheel.mjs');
 const {loaners,car,handlePos}=await import('../src/bay/driving.js');
 const index=loaners.findIndex(a=>a[0]===type),id='loan'+index;
 const [,x,z,yaw]=loaners[index],handle=handlePos(car(id,type,{x,z,yaw}),-1);
 const h=await touchPhone('race-walk'),{leaveHome,door,press}=outing(h);
 const {browser,page,errors,wait,delay,read,shot,tap,use,walk,look,face,boot,down,drag,up}=h;
 const saved=()=>page.evaluate(key=>{
   const {cash,stats,garage}=bay.s,ghost=garage.ghosts[key];
   return {cash,races:stats.races||0,best:garage.bests[key],ghost:ghost?.time,size:ghost?.data.length};
 },course+'-'+type);
 const state=()=>page.evaluate(()=>{
   const c=bay.activity?.c,r=bay.fleet.race.run,e=r?.entries[0],g=bay.fleet.race.local?.ghost;
   return {n:e?.n,note:bay.ui.focusbar.textContent,t:r?.time,s:r?.state,b:e?.branch,paid:e?.settled,penalty:e?.penalty,finish:e?.finish,echo:g?.root.visible,
     c:c&&{type:c.type,x:c.x,z:c.z,v:c.v,yaw:c.yaw,turn:c.turn,bump:c.bump}};
 });
 const name='walk-'+type+'-'+course;
 try{
   const before=await saved();
   if(type==='finch'){
     await leaveHome('Pier Pizza','Activities');await face(27,24.84);await walk(27,24.84);
   }else{
     await look(Math.PI/2);await walk(.03,-1.62);await look(Math.PI);await walk(0,4.39);
     await door('front');await walk(0,9.06);await face(handle.x,9.13);await walk(handle.x,9.13);
   }
   await face(handle.x,handle.z,handle.y);await shot(name+'-loan');
   await use('car-'+id+'-left');await wait(()=>bay.activity?.driver&&bay.activity?.settled);
   await tap('toggle');await shot(name+'-choose');
   const trials=page.getByRole('button',{name:'Time trial'});
   assert.equal(await trials.count(),2);
   assert.ok(await trials.evaluateAll(bs=>bs.every(b=>{
     const r=b.getBoundingClientRect();
     return b.contains(document.elementFromPoint(r.x+r.width/2,r.bottom-3));
   })),'both time trials fit on the first screen');
   await trials.nth(course==='sprint'?0:1).tap();
   await wait(()=>bay.fleet.race.run?.state==='lights');await delay(246);
   const {width,height}=page.viewportSize(),r=Math.min(53,height*.125),u=width*.172,v=height*.721;
   const drive=driver(course,branch),gates=course==='sprint'?46:102;
   await down(u,v);await h.press('main',2);await delay(443);await shot(name+'-lights');
   const grid=await state();assert.ok(grid.t<0);assert.equal(grid.c.v,0);
   const notes=new Set();
   let gas=true,last=Date.now(),n=-1,peak=0,bumps=0,brakes=0,frames=0;
   while(true){
     const a=await state(),c=a.c;
     if(a.n>n){
       n=a.n;last=Date.now();
       if(n%10===0)console.log(n,a.t.toFixed(2),a.b,(c.v*3.6).toFixed(1),peak.toFixed(1));
       if([8,24,40,63,86,96].includes(n))await shot(name+'-'+n);
     }else if(Date.now()-last>13068)throw Error('No progress after marker '+n);
     if(a.note.includes('km/h')&&!notes.has(a.note)){
       if(!notes.size)await shot(name+'-bend');
       notes.add(a.note);
     }
     if(c.bump>1.8)bumps++;peak=Math.max(peak,c.bump);
     if(a.finish&&Math.abs(c.v)<.074&&a.paid)break;
     const p=a.finish?{steer:0,brake:1,gas:0}:drive(c);
     if(!!p.gas!==gas){
       gas=!!p.gas;
       if(gas)await h.press('main',2);else await up(2);
     }
     const pull=p.brake?.242+p.brake/1.367:0,len=Math.hypot(p.steer,pull);
     const k=r*(.09+.91*Math.min(len,1))/(len||1);
     await drag(u+k*p.steer,v+k*pull);await delay(23);
     if(!a.finish&&pull)brakes++;
     frames++;
   }
   await up(2);await up();await delay(338);
   const after=await saved(),finish=await state();
   console.log(type,course,branch,finish.n,after,{bumps,peak,brakes,frames,notes});
   assert.equal(finish.n,gates);assert.equal(finish.penalty,0);assert.equal(finish.b,branch);
   assert.equal(after.cash,before.cash+(gates===46?28:53));assert.equal(after.races,1);
   assert.equal(after.best.time,after.ghost);assert.equal(after.best.splits.length,gates===46?3:6);assert.ok(after.size>1000);
   await tap('toggle');await shot(name+'-results');
   await press(/View sectors/);await shot(name+'-sectors');
   const times=page.locator('.race-table tbody tr');
   assert.equal(await times.count(),after.best.splits.length);
   const total=await times.last().locator('td').last().textContent();
   const {watchTime}=await import('../src/bay/rally.js');
   assert.equal(total,watchTime(after.best.time));
   await press(/^Back$/);await press('Rematch');await wait(()=>bay.fleet.race.run?.time>1.1,null,7600);
   await wait(()=>bay.fleet.race.local?.ghost?.root.visible);await shot(name+'-echo');
   await page.reload({waitUntil:'domcontentloaded'});await boot();
   assert.deepEqual(await saved(),after);assert.deepEqual(errors,[]);console.log('Saved after rematch and reload');
   if(process.env.BAY_STUDY)await require('./bay-study.cjs').study(h);
 }catch(e){
   console.log(await read(),await state(),await page.evaluate(()=>document.body.innerText.slice(-228)));
   await shot(name+'-block');throw e;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
