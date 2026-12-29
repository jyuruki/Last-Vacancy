// Touch route on seed 283376046. No writes to the game or enemy state.
// Run BAY_MAINS=1 with bay-world-walk.cjs to walk in from a new household.
const assert=require('node:assert/strict');
async function restore(phone){
 const {page:p,wait,tap,look,face,walk,shot,delay}=phone;
 const read=()=>p.evaluate(()=>{
   const r=bay.activity;if(!r?.local)return {area:bay.world.id};
   const m=r.local,s=r.site;
   return {hp:m.health,pos:m.position.toArray(),here:s.room?.name,gate:s.route?.exit?.door?.id,
     focus:s.facing?.id,perk:s.facing?.perkId,tracked:r.tracked?.id,
     power:m.power,cash:m.t.cash,perks:m.t.perks,step:r.time};
 });
 const btn=async name=>{await p.getByRole('button',{name}).first().tap({timeout:2600});await delay(110);};
 const check=async name=>{
   const hidden=await p.evaluate(()=>{
     const body=bay.panel.body,b=body.getBoundingClientRect();
     const list=[...body.querySelectorAll('.kit-lines:first-child button.entry, .perk-list button.entry')];
     if(!list.length)return ['No visible controls'];
     return list.filter(el=>{
       const a=el.getBoundingClientRect();
       return a.top<b.top-1||a.bottom>b.bottom+1||a.height<44||el.scrollWidth>el.clientWidth+1;
     }).map(el=>el.innerText);
   });
   await shot(name);assert.deepEqual(hidden,[]);
 };
 const door=async(id,x,z,after)=>{
    const state=await read();console.log('Entry',id,state);
    assert.equal(state.gate,id);
    await face(x,z,1.12);
    await wait(d=>bay.activity.site.facing?.id==='Door'+d,id,2050);
    await shot('walk-mains-'+id);
    await tap('use');await wait(d=>!bay.activity.world.doors[d].collider.enabled,id,2200);
    await walk(x,after,.36);
 };
 try{
   await tap('list');await check('walk-mains-kit');await btn(/Trace power/);
   await look(-2.43,-.155);await delay(166);await shot('walk-mains-route');
   await walk(-14.85,-48.95,.33);await door(12,-14.85,-47.5,-46.08);
   await look(-2.57,-.217);await walk(-19.64,-41.2,.31);
   await walk(-21.51,-35.13,.31);await door(10,-21.51,-33.68,-32.26);
   await walk(-19.77,-32.71,.26);await look(3.14,-.182);
   await walk(-18.85,-21.9,.33);await walk(-18.85,-13.32,.33);
   await walk(-21.51,-6.97,.35);await door(3,-21.51,-5.52,-4.1);
   await walk(-17.36,-3.26,.27);await face(-17.36,-4.92,1.12);
   await wait(()=>bay.activity.site.facing?.type==='power',null,2300);await shot('walk-mains-switch');
   await tap('use');await wait(()=>bay.activity.power&&!bay.activity.tracked);
   const breaker=await read();console.log('Online',breaker);assert.ok(breaker.power);
   await tap('list');await btn(/Perks.*Locate/);await check('walk-drink-list');await btn(/^Firepower/);
   await look(-1.2,-.19);await walk(-21.51,-4.58,.252);await look(0,-.215);
   await walk(-21.51,-6.95,.292);await walk(-18.85,-13.32,.32);await walk(-17.89,-21.95,.35);
   await walk(-13.79,-31.25,.3);await face(-13.79,-32.91,1.12);
   await wait(()=>bay.activity.site.facing?.perkId==='DoubleTap',null,2200);
   await tap('use');await delay(235);await shot('walk-drink-first');
   const state=await read();console.log('Upgraded',state);
   assert.ok(state.perks.includes('DoubleTap'));assert.equal(state.tracked,undefined);
   await tap('menu');await btn(/Return home|^Leave$/);await btn(/^Return$/);
   await wait(()=>bay.world.id==='town'&&bay.panel,null,21000);
   await delay(219);await shot('walk-mains-home');await btn(/^Stay home/);
   assert.equal(await p.evaluate(()=>bay.s.cash),95+state.cash);
 }catch(e){console.log('Nearby',await read());throw e;}
}
module.exports={restore};
