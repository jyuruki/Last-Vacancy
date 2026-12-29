// Test the front hall and the real room form using independent touch profiles.
// The browser contexts share only the local game server, never saved data.
// BAY_FOUR=1 brings two more guests. BAY_SHOTS names the output directory.
const assert=require('node:assert/strict');
const {touchPhone}=require('./bay-touch.cjs');
const {outing}=require('./bay-outing.cjs');
const active=h=>h.page.evaluate(()=>({
 me:bay.s.id,name:bay.s.name,strict:bay.allowTestWarps===false,
 roster:Array.from(bay.net.members.values(),m=>m.name),code:bay.net.code,
 home:bay.s.home.storage.map(o=>o.id),cash:bay.s.cash,live:!!bay.net.active
}));
const radio=async h=>{
 const {look,walk,face,use,shot,wait}=h;
 await look(Math.PI/2);await walk(0,-1.62);await look(Math.PI);await walk(0,3.258);
 await face(1.949,4.054);await walk(1.949,4.054);
 await face(1.98,5.438,1.06);await shot('walk-party-radio');await use('radio');
 await wait(()=>bay.panel?.name==='Party radio');
};
const type=async (h,label,value)=>{
 const input=h.page.getByLabel(label,{exact:true});await input.tap();await input.fill(value);
};
async function openRoom(host){
 await radio(host);await type(host,'Display name','June');await outing(host).press(/^Host a private room/);
 await host.wait(()=>bay.net.host&&bay.net.active);
 const code=await host.page.locator('.roomcode').innerText();
 assert.match(code,/^[A-Z0-9]{5}$/);return code;
}
async function join(h,name,code,first){
 if(first)await radio(h);
 else{await h.tap('menu');await outing(h).press(/^Party$/);}
 await type(h,'Display name',name);
 await type(h,'Room code',code.toLowerCase());await h.shot('walk-party-join');
 await outing(h).press(/^Join$/);
 await h.wait(()=>bay.net.guest&&!!bay.net.shared,null,13000);
 if(await h.page.evaluate(()=>!!bay.panel))await outing(h).press(/^Continue$/);
 const p=await h.read();assert.ok(Math.abs(p.x)<2.5&&p.z>8.15&&p.z<8.41);
 await h.shot('walk-porch-'+name);
 return active(h);
}
const nearDoor=async h=>{
 await h.face(0,5.93,1.34);
 await h.passage('front');await h.walk(0,3.373);
};
const radioFromMenu=async h=>{await h.tap('menu');await outing(h).press(/^Party$/);};
async function crewMap(host,guest){
 const {press}=outing(host);
 await guest.face(0,5.93,1.26);await outing(guest).door('front');
 await guest.walk(0,8.95);await guest.face(14,8.95);await guest.walk(14,8.95);
 await host.tap('map');await press('Find friends');await press(/Wren/);
 await press(/^Track Wren/);await host.wait(()=>bay.guidance?.target.friend);
 const initial=await host.page.evaluate(()=>bay.guidance.target.x);
 assert.ok(Math.abs(initial-14)<.7);
 await host.shot('walk-crew-map');
 await guest.face(29,8.95);await guest.walk(29,8.95);
 await host.wait(x=>bay.guidance?.target.x>x+10,initial);
 await host.shot('walk-crew-move');
 await press('Close map');await host.tap('map');await host.wait(()=>!!bay.panel?.mapMarkers?.().find(m=>m.place?.friend));
 const pin=await host.page.evaluate(()=>{
   const m=bay.panel.mapMarkers().find(m=>m.place.name==='Wren');
   const r=document.querySelector('.map-draw canvas').getBoundingClientRect();
   return m?{x:r.x+m.x,y:r.y+m.z}:null;
 });
 assert.ok(pin);await host.page.touchscreen.tap(pin.x,pin.y);await host.wait(()=>!bay.guidance);
 await press('Close map');
 await guest.tap('map');await outing(guest).press('Find friends');await guest.shot('walk-crew-small');
 await outing(guest).press(/June/);await outing(guest).press(/^Track June/);
 await guest.wait(()=>bay.guidance?.target.inside);
 await guest.shot('walk-crew-home');
 await outing(guest).press('Close map');
}
async function closeRoom(host){
 await radioFromMenu(host);
 const {press}=outing(host);
 await press(/^End room/);await press(/^Leave$/);await host.wait(()=>!bay.net.active);
}

module.exports={openRoom,join,closeRoom};
if(require.main===module)(async()=>{
 const host=await touchPhone('radio-host'),{browser}=host;
 const people=[host],names=process.env.BAY_FOUR?['June','Wren','Cove','Ellis']:['June','Wren'];
 try{
   const room=await openRoom(host);
   for(const [i,name] of names.slice(1).entries()){
     const friend=await touchPhone('radio-'+i,{browser,w:i?667:568,h:i?375:320});
     people.push(friend);const info=await join(friend,name,room,!i);
     assert.equal(info.strict,true);assert.equal(info.name,name);
     console.log('Arrived',name,await friend.read());
   }
   for(const h of people)await h.wait(n=>bay.net.members.size===n,names.length);
   const roster=await active(host);assert.equal(roster.strict,true);
   assert.deepEqual(roster.roster.slice().sort(),names.slice().sort());
   await host.shot('walk-radio-roster');const {press}=outing(host);await press(/^Lock room$/);
   await host.wait(()=>bay.net.locked);await press(/^Continue$/);
   await host.face(.43,4.027);await host.walk(.43,4.027);await host.face(0,5.977,1.158);
   await host.use('front');await host.passage('front');
   const guest=people[1];await guest.tap('wave');await host.delay(402);
   await host.shot('walk-porch-wave');await host.tap('wave');await guest.delay(339);await guest.shot('walk-porch-host');
   await host.face(1.776,3.279);await host.walk(1.776,3.279);await nearDoor(guest);
   await host.face(.012,3.331,1.391);await guest.face(1.767,3.214,1.469);
   await host.shot('walk-in-guest');await guest.shot('walk-in-host');
   await host.tap('map');await host.delay(462);await host.shot('walk-party-map');await press('Close map');
   const positions=await host.page.evaluate(()=>[...bay.net.actors.values()].map(p=>[p.name,p.x,p.z,p.away]));
   assert.ok(positions.some(([name,x,z,away])=>name==='Wren'&&!away&&Math.hypot(x,z-3.373)<.335));
   console.log('Actual profiles',positions);
   if(process.env.BAY_CREW_MAP)await crewMap(host,guest);
   await closeRoom(host);
   const ids=new Set();
   for(let i=0;i<people.length;i++){
     const h=people[i];await h.wait(()=>!bay.net.active&&bay.world.id==='town');
     await h.page.reload({waitUntil:'domcontentloaded'});await h.boot();
     const info=await active(h);
     assert.deepEqual(h.errors,[]);assert.equal(info.live,false);assert.equal(info.name,names[i]);
     assert.equal(info.cash,95);assert.deepEqual(info.home,['gift0','gift1','gift2']);ids.add(info.me);
   }
   assert.equal(ids.size,names.length);console.log('Round trip passed for',names.length,'households');
 }catch(e){
   console.error(e);
   for(const [i,h] of people.entries())if(!h.page.isClosed()){
     console.log(h.errors,await h.read(),await h.page.evaluate(()=>document.body.innerText.slice(0,299)));
     await h.shot('walk-radio-fail-'+i);
   }
   process.exitCode=1;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
