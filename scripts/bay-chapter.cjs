// Optional extension of bay-world-walk.cjs. The only inputs are touchscreen
// contacts. No developer actions, state changes or virtual time.
const assert=require('node:assert/strict');
async function chapter(phone,{hold,button}){
 const {page,wait,tap,use,walk,look,face,shot,read,delay,swipe}=phone;
 const red=process.env.BAY_CHAPTER==='ward';
 const key=red?'ward':'quay',s=red?1:-1;
 const panel=async pattern=>{await page.getByRole('button',{name:pattern}).first().tap({timeout:3500});await delay(184);};
 const live=()=>page.evaluate(()=>{
  const a=bay.activity,h=bay.bell.me();
  return {focus:a.focus||'',hp:h.hp,ready:!h.stun&&!h.action,draw:h.draw,heroes:h.slot,
   foes:bay.bell.live().foes.filter(e=>e.hp>0).map(e=>[e.kind,e.hp,Math.hypot(e.x-bay.p.x,e.z-bay.p.z)])};
 });
 const skills=async()=>{
  await tap('book');await shot('chapter-gear');
  await panel(/^Skills$/);await panel(/^Flock$/);await shot('chapter-skill');
  await panel(/^Learn$/);await shot('chapter-trained');
  await panel(/^Refund$/);await panel(/^Learn$/);
  await panel(/^Reprisal$/);await panel(/^Replace…$/);await shot('chapter-trade');
  await panel(/^Flock$/);await panel(/^Flock$/);await panel(/^Replace…$/);await panel(/^Reprisal$/);
  await panel(/^Journey$/);await shot('chapter-journey');
  await panel(/^Close$/);
  assert.deepEqual(await page.evaluate(()=>bay.s.bell.skills),['flock']);
  await tap('alt');await tap('slot4');await wait(()=>bay.bell.me().slot===3);
 };
 const captain=async()=>{
  await face(18*s,0);await walk(18*s,0,.377);
  await look(0);await shot('chapter-street');
  await walk(18*s,-14.72,.287);await look(s*Math.PI/2,-.07);
  await walk(29.46*s,-14.72,.231);
  await wait(()=>bay.bell.live().foes.some(e=>e.kind==='captain'&&e.hp>0));
  await tap('lock');
  for(let i=0;i<15;i++){
   let state=await live();console.log('Turn',i,JSON.stringify(state));
   if(!state.foes.length)break;
   assert.ok(state.hp>0);
   if(!state.focus)await tap('lock');
   await wait(()=>{const h=bay.bell.me();return !h.action&&!h.stun&&h.stamina>=22;},null,2700);
   if(i&&i%2===1)await tap('second');
   await hold('main',async()=>{
    await wait(()=>{const h=bay.bell.me();return h.draw>=.998||h.stun||h.down||!bay.bell.live().foes.some(e=>e.hp>0);},null,2500);
    if(!i)await shot('chapter-captain');
   });
   await delay(261);
   if((await live()).foes.some(e=>e[2]<3.45))await tap('jump');
  }
  await wait(k=>bay.s.bell.districts[k]?.captain&&bay.bell.me().safe,key,5000);
  await shot('chapter-cleared');
  await face(42.22*s,-14.72);await walk(42.22*s,-14.72,.313);
  await look(Math.PI);await walk(42.22*s,0,.262);
  await look(s*Math.PI/2,-.08);await walk(49.53*s,0,.19);
  await shot('chapter-gate');await use('route'+key);
  await button(/^Enter$/);await wait(k=>bay.world.id==='route:'+k&&bay.bell.me(),key,15000);
  await delay(515);await shot('chapter-landing');
 };
 await skills();await captain();
 const r=await page.evaluate(k=>bay.s.bell.routes[k],key);
 const chest=r.layout.rooms.find(o=>o.kind==='treasury'&&o.z===0);
 const entry=r.layout.rooms.find(o=>o.kind==='entry');
 console.log('New route',key,r.id,r.checkpoint,await read(),JSON.stringify([entry.id,chest.id,chest.x,chest.z]));
 await wait(()=>bay.bell.me().safe);
 await walk(0,0,.317);
 await look(Math.sign(chest.x)*Math.PI/2,-.084);
 await walk(chest.x,0,.303);
 await look(0,-.21);await shot('chapter-chest');
 await use(chest.id+'-cache-0');
 await wait(([k,id])=>bay.s.bell.routes[k].cleared.includes(id),[key,chest.id]);
 await wait(()=>bay.bell.me().safe&&!bay.bell.me().action);
 await shot('chapter-open');
 const {blueprint,category}=await import('../src/bay/bell-data.js');
 const item=await page.evaluate(()=>bay.s.bell.items.at(-1));
 await wait(name=>bay.world.scene.getObjectByName('Found '+name)?.scale.x>.93,blueprint[item.design].name,2400);
 await shot('chapter-find');
 const banked=await page.evaluate(([k,id])=>{
  const c=bay.s.bell,r=c.routes[k];
  return {paid:r.claimed[id]?.[bay.s.id],opened:r.chests.includes(id),xp:c.xp,gear:c.items.length};
 },[key,chest.id]);
 assert.deepEqual(banked,{paid:true,opened:true,xp:173,gear:11});
 const slot=item.design.split('-')[0];
 await tap('book');await panel(new RegExp('^'+category[slot]));
 await panel(/^Rating$/);await panel(/^Newest$/);
 await page.locator('.bell-gear .entry').first().tap({timeout:2500});await delay(580);
 await shot('chapter-compare');
 const rect=await page.locator('.preview-drag').boundingBox({timeout:3000});
 const mid=rect.y+rect.height*.534;
 await swipe([rect.x+rect.width*.29,mid],[rect.x+rect.width*.69,mid],12);
 await panel(/^Detail$/);await delay(392);await shot('chapter-detail');
 await panel(/^Equip$/);
 assert.equal(await page.evaluate(k=>bay.s.bell.equipped[k],slot),item.id);
 await panel(/^Skills$/);await panel(/^First Light$/);await panel(/^Learn$/);await shot('chapter-build');
 assert.deepEqual(await page.evaluate(()=>bay.s.bell.skills),['flock','first']);
 await panel(/^Journey$/);await shot('chapter-stats');
 await panel(/^Light path$/);
 await wait(k=>bay.s.bell.lights?.[k]?.route===bay.s.bell.routes[k]?.id,key);
 await delay(350);await shot('chapter-lit');
 await tap('book');await panel(/^Journey$/);await shot('chapter-guidance');
 await panel(red?/Iron Abbey/:/Tidevault/);await shot('chapter-map');
 await panel(/^Back to city$/);await wait(()=>bay.world.id==='bell'&&bay.bell.me()?.safe);
 await delay(398);await tap('book');await panel(/^Journey$/);await panel(/^Foyer$/);
 await wait(()=>bay.world.id==='foyer');await delay(318);
 console.log('Banked',await page.evaluate(k=>[bay.s.bell.routes[k].cleared,bay.s.bell.xp,bay.s.bell.skills],key));
}
module.exports={chapter};
