import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DriverLog,receiveDrive,hostPedals} from '../src/bay/drive-sync.js';
import {car,park,stepCar,stopInput} from '../src/bay/driving.js';
import {dist,wrap} from '../src/bay/math.js';

const driver=(type='breaker')=>Object.assign(car('west',type,{x:-72,z:42,yaw:1.48}),{driver:'jo',v:13});
const tick=1/60;
function simulation(type,delay,shuffle=false){
 const host=driver(type),guest={...host};
 const expected={...host},log=new DriverLog(),controls=[],states=[],sent=[],pending=[];
 let current,error=0,max=0,turn=0,brake=0,disagreed=0,stall=0;
 for(let frame=0;frame<440;frame++){
   while(sent[0]?.at<=frame){
     const p=sent.shift().data;
     current=receiveDrive(host,current,p,frame*tick)??current;
   }
   while(pending[0]?.at<=frame){
     const before={...guest};
     log.align(guest,pending.shift().data);
     max=Math.max(max,dist(before,guest));
   }
   const gas=frame<235,braking=frame>=235&&frame<365;
   const raw={gas:gas||frame>=376?1:0,brake:braking?1:0,steer:frame<65?.232:frame<142?-.497:frame<210?.901:0,slide:frame>153&&frame<195,reverse:frame>=376};
   const local=log.add(guest,raw),input=hostPedals(host,current,frame*tick);
   if(frame===235)brake=guest.v;
   controls.push(local);
   stepCar(guest,local,tick);
   stepCar(expected,local,tick);
   if(frame===235)brake-=guest.v;
   if(current){
     stepCar(host,input,tick);
     if(host.repeat)stall++;
     if(input!==stopInput&&JSON.stringify(input)!==JSON.stringify(controls[host.ack-1]))disagreed++;
   }
   states.push({...expected});
   if(frame%4===3)sent.push({at:frame+delay+(shuffle?((frame*5)%3):0),data:log.packet()});
   if(frame%4===1)pending.push({at:frame+delay+(shuffle?((frame+3)%5):0),data:Object.fromEntries(Object.entries(host).map(([k,v])=>[k,typeof v==='number'?Math.round(v*1e3)/1e3:v]))});
   error=Math.max(error,dist(expected,guest));
   turn=Math.max(turn,Math.abs(wrap(expected.yaw-guest.yaw)));
 }
 return {error,max,turn,brake,disagreed,stall,drift:dist(host,states[host.ack-1]),reverse:host.v};
}

for(const type of ['finch','pippin','breaker']){
 test(type+' • full travel, brake, slide and reverse align through 100–600 ms round trips',()=>{
   for(const delay of [3,10,18]){
     const run=simulation(type,delay);
     assert.equal(run.disagreed,0);assert.equal(run.stall,0);assert.ok(run.drift<1e-6);
     assert.ok(run.turn<.002&&run.max<.009&&run.error<.013);
     assert.ok(run.brake>.143&&run.reverse<0);
   }
 });
 test(type+' • uneven delivery preserves order and bounds corrections',()=>{
   const r=simulation(type,10,true);
   assert.equal(r.disagreed,0);assert.ok(r.stall>0);
   assert.ok(r.turn<.013&&r.error<.9&&r.max<.171);
 });
}

test('between-packet brake tap, bound on a catch-up burst, stale signal and old seat',()=>{
 const c=driver(),d=new DriverLog();
 for(let i=0;i<4;i++)d.add(c,{gas:1,brake:i===1?1:0});
 const p=d.packet();
 const a=receiveDrive(c,null,p,4);
 assert.equal(hostPedals(c,a,4).gas,1);assert.equal(c.ack,1);
 assert.equal(hostPedals(c,a,4+tick).brake,1);
 assert.equal(hostPedals(c,a,4+2*tick).brake,0);
 assert.equal(receiveDrive(c,a,p,4.1),undefined);
 assert.equal(hostPedals(c,a,4.39),stopInput);
 for(let i=0;i<100;i++)d.add(c,{steer:-1,slide:true,gas:.622});
 assert.equal(d.items.length,48);assert.equal(d.packet().tail.length,6);
 const next=receiveDrive(c,a,d.packet(),4.56);
 const before={...c};
 assert.equal(hostPedals(c,next,4.571).steer,-1);
 assert.equal(c.ack,99);assert.equal(c.x,before.x);assert.equal(c.v,before.v);
 c.driver='another';assert.equal(hostPedals(c,next,4.6),stopInput);
 c.driver='jo';park(c,{x:0,z:0,yaw:0});
 assert.equal(hostPedals(c,next,4.62),stopInput);
 assert.equal(receiveDrive(c,next,d.packet(),4.65),undefined);
 d.add(c,{gas:1});assert.equal(d.seq,1);
 assert.ok(receiveDrive(c,next,d.packet(),4.69));
});
test('another car, impossible axes, malformed flags and oversized input are ignored',()=>{
 const c=driver(),d=new DriverLog();d.add(c,{gas:1});
 for(const fields of [{car:'north'},{serial:4},{seq:0},{seq:1.5},{seq:Infinity},{tail:[]},
   {tail:[[1,1,1,4]]},{tail:[[1,9999,0,0]]},{tail:[[Infinity,0,0,0]]},{tail:Array(11).fill([0,0,0,1])},{tail:[null]}])
   assert.equal(receiveDrive(c,null,{...d.packet(),...fields},0),undefined);
});
test('hard correction restores the host position and a new parked car forgets past pedals',()=>{
 const c=driver(),d=new DriverLog();
 d.add(c,{gas:1});
 const q={...c,ack:1,x:10,z:5};assert.ok(d.align(c,q));
 assert.equal(c.x,10);assert.equal(c.z,5);
 park(c,{x:1,z:1,yaw:1});assert.equal(d.align(c,q),false);
 assert.equal(c.x,1);assert.equal(c.z,1);
});
