import test from 'node:test';
import assert from 'node:assert/strict';
import {checkKitchen} from '../src/bay/pizza-save.js';
import {blank,migrate,recover,pack} from '../src/bay/save.js';
import {newKitchen,Kitchen,saveKitchen,publicKitchen,copyTicket} from '../src/bay/pizza-kitchen.js';
import {kitchen as K,holding,firstBoard,patronSpot,ovenPosition,byOrder,boardOrder,beltTime,standAt,outputRack,rackSpot,rackAddress,outputPosition,transferTime} from '../src/bay/pizza-plan.js';
import {food,ingredients,allRecipes,menu,reverse,evaluate} from '../src/bay/pizza-food.js';
import {flightStep,dropReady,droneAt,hover,takePilot,cleanStick,speed,startDelivery,flyMove,flightCommand} from '../src/bay/drone-flight.js';
import {dist,bearing,wrap} from '../src/bay/math.js';
function apparatus(s=newKitchen()){
 const paid=[],a={id:'A',name:'A',x:31,y:.064,z:32.78,space:'town',yaw:Math.PI,pitch:-.2},b={...a,id:'B',name:'B'},c={...a,id:'C',name:'C'};
 const k=new Kitchen(s,{pay:(to,id,body)=>paid.push({to,id,body})});
 const players=[a,b,c],tick=seconds=>{for(let i=0;i<Math.round(seconds*60);i++)k.tick(1/60,players);};
 const at=(a,q,dx=0,dz=0)=>Object.assign(a,{x:q.x+dx,z:q.z+dz});
 const act=(a,type,o,extra={})=>k.interact(a,['pilot','fly','pause','deliver','recall'].includes(type)?
   flightCommand(s.pads[extra.pad??o.pad],type,extra):{type,id:o?.id,...extra});
 const doIt=(a,type,o,x)=>{const outcome=act(a,type,o,x);assert.ok(outcome.ok,type+' '+outcome.reason);checkKitchen(s);return outcome.data;};
 const open=()=>{at(a,K.sign,0,-1);doIt(a,'sign',null,{open:true});tick(7.167);};
 const online=()=>{at(a,K.switch,-1);doIt(a,'online',null,{open:true});};
 const order=(u,source='counter')=>{
  const spot=source==='online'?K.online:K.till;
  if(source==='counter')for(let i=0;i<100&&!s.people.some(p=>p.step==='order');i++)tick(.1);
  at(u,spot,source==='online'?-1:0,.934);
  const ticket=source==='online'?s.offer?.id:s.people.find(p=>p.step==='order')?.id;
  const data=doIt(u,'accept',null,{source,ticket});
  return byOrder(s,data.id);
 };
 const begin=(u,o)=>{
  at(u,standAt('prep',o.board));
  doIt(u,'station',o);doIt(u,'drawer',o);doIt(u,'ball',o);doIt(u,'place',o);
 };
 const stretch=(u,o)=>{
  for(let j=0;j<5;j++)doIt(u,'draw',o,{tool:'stretch',pts:[[0,0],[Math.cos(j*2*Math.PI/5),Math.sin(j*2*Math.PI/5)]]});
 };
 function top(u,o,reversed=false,only=[]){
   for(const i of ingredients){
     if(only.length&&!only.includes(i.id))continue;
     const bits=menu[o.recipe].required[i.n];
     if(!bits)continue;
     doIt(u,'select',o,{tool:i.id});
     for(const side of [0,1]){
       if(!((reversed?reverse(bits):bits)&(side?4032:63)))continue;
       const x=side?.416:-.416;
       doIt(u,'draw',o,{tool:i.id,pts:[[x,-.773],[x,.79]],end:true});
     }
   }
 }
 const load=(u,o)=>{doIt(u,'lift',o);assert.ok(o.board>=0);at(u,K.load,1.562);doIt(u,'load',o);assert.equal(o.board,-1);};
 const prep=(u,o,rev=false)=>{begin(u,o);stretch(u,o);top(u,o,rev);load(u,o);};
 const box=(u,o,n=0)=>{
   at(u,K.ready,1.41);doIt(u,'take',o);
   at(u,standAt('box',n));doIt(u,'box',o,{box:n});
   assert.ok(!act(u,'crease',o,{side:3,fold:1}).ok);
   for(let j=1;j<=3;j++)doIt(u,'crease',o,{side:j,fold:1});
   assert.equal(o.form,'boxed');
 };
 const serve=(u,o)=>{at(u,K.pickup,0,1.14);doIt(u,'serve',o,{customer:o.customer});tick(3.667);};
 tick(.046);
 return {s,k,a,b,c,at,tick,players,paid,act,doIt,open,online,order,begin,stretch,top,load,prep,box,serve};
}
test('Two cooks, out-of-order boxed pickups, global split orientation, cleared board, duplicate and incorrect number rejection',()=>{
 const {s,k,a,b,c,at,tick,paid,act,doIt,open,order,begin,stretch,top,load,prep,box,serve}=apparatus();
 open();const first=order(a);assert.equal(first.board,1);assert.equal(first.recipe,'pepperoni');
 begin(a,first);stretch(a,first);
 tick(7.33);const second=order(b);assert.equal(second.board,0);assert.equal(second.recipe,'odd');
 begin(b,second);stretch(b,second);
 at(c,standAt('prep',1));assert.ok(!act(c,'station',first).ok);assert.ok(!act(c,'draw',first,{tool:'stretch',pts:[[0,0],[1,1]]}).ok);
 top(a,first);load(a,first);assert.equal(firstBoard(s.orders),1);
 top(b,second,true);assert.ok(evaluate(second.pie,second.recipe).rotated);load(b,second);
 assert.ok(second.start-first.start>=8);tick(10);
 assert.ok(dist(ovenPosition(first,s.t),ovenPosition(second,s.t))>1.6);
 at(c,K.sign,0,-1.198);doIt(c,'sign',null,{open:false});assert.ok(!s.walk);
 tick(14.384);assert.equal(first.stage,'rack');assert.equal(second.stage,'oven');
 tick(9.165);box(a,second);box(b,first,1);
 at(a,K.pickup,0,1.24);assert.ok(!act(a,'serve',second,{customer:first.customer}).ok);
 serve(a,second);assert.ok(!act(a,'serve',second,{customer:second.customer}).ok);serve(b,first);
 assert.equal(s.served,2);assert.equal(s.orders.length,0);assert.equal(paid.length,4);
 assert.deepEqual(paid.map(p=>p.body.cash).sort(),[16,16,21,21]);
 assert.equal(new Set(paid.map(p=>p.id+'/'+p.to)).size,4);assert.ok(!paid.some(p=>p.to==='C'));
});
test('Three boards plus three oven pans, independent toggles, saved jobs do not duplicate or bake offline',()=>{
 const {s,a,b,c,at,tick,open,online,order,doIt,prep,begin,act}=apparatus();
 online();assert.equal(s.walk,false);assert.ok(s.online);open();assert.ok(s.walk&&s.online);
 const pies=[order(a,'online'),order(b,'online'),order(c,'online')];
 assert.deepEqual(pies.map(p=>p.pad),[0,1,2]);assert.deepEqual(pies.map(p=>p.board),[1,0,2]);assert.equal(s.offer,null);
 for(const [i,p] of pies.entries())prep([a,b,c][i],p);
 const one=order(a);tick(7.768);const two=order(b);tick(7.768);const third=order(c);
 assert.equal(s.orders.length,6);assert.equal(firstBoard(s.orders),-1);assert.ok(pies.every(o=>o.stage==='oven'));
 begin(a,one);
 const before=migrate({...blank(),jobs:s}).jobs,newS=saveKitchen(before);
 assert.equal(newS.t,s.t);assert.equal(byOrder(newS,one.id).owner,'');assert.ok(byOrder(newS,one.id).pie.placed);
 const app=apparatus(newS);app.tick(30.613);assert.equal(newS.orders.filter(o=>o.stage==='rack').length,3);
 assert.equal(new Set(newS.orders.map(p=>p.number)).size,6);assert.equal(app.paid.length,0);
});
test('Dough, catch, throw, transfer, out-of-range recovery and personal meal of six slices',()=>{
 const {s,a,b,c,k,tick,doIt,at,order,begin,act,stretch,top,load,paid}=apparatus();
 const o=order(a,'table');begin(a,o);doIt(a,'toss',o);tick(.079);assert.ok(!act(a,'catch',o).ok);tick(.376);doIt(a,'catch',o);tick(.781);
 assert.equal(o.pie.catches,1);
 stretch(a,o);top(a,o);doIt(a,'lift',o);at(b,a,1);
 doIt(a,'offer',o,{player:b.id});doIt(b,'take',o);assert.ok(!act(a,'take',o).ok);doIt(b,'throw',o,{power:.86});
 assert.equal(o.stage,'throw');tick(19.59);assert.equal(o.stage,'board');assert.ok(evaluate(o.pie,o.recipe).correct);
 at(c,standAt('prep',o.board));doIt(c,'station',o);load(c,o);tick(24.36);
 at(b,K.ready,.851);doIt(b,'take',o);at(b,K.tables[0],.934);doIt(b,'table',o,{table:0});at(a,b,-1);
 for(let j=0;j<6;j++)doIt(j%2?b:a,'slice',o);
 assert.ok(!act(a,'slice',o).ok);assert.equal(s.orders.length,0);assert.ok(paid.length>0&&paid.every(r=>!r.body.cash&&r.body.own));
});
test('Online delivery works while closed. Exclusive flight, frozen cargo, takeover, recall, matching pad and one bonus per cook',()=>{
 const {s,a,b,c,at,tick,online,order,prep,box,doIt,act,paid,k}=apparatus();online();const o=order(a,'online');prep(a,o);tick(25.126);box(b,o);
 at(b,K.pads[o.pad],-1.123);assert.ok(!act(b,'pad',o,{pad:1}).ok);doIt(b,'pad',o,{pad:o.pad});
 const p=s.pads[o.pad],goal=patronSpot(o.home);at(a,K.online,-.981);
 const data={pad:o.pad};doIt(a,'pilot',o,data);assert.ok(!act(b,'pilot',o,data).ok);tick(1.721);
 assert.ok(!act(a,'deliver',o).ok);doIt(a,'fly',o,{seq:1,y:1,yaw:bearing(p,goal)});tick(.277);doIt(a,'pause',o);
 const coords=[p.x,p.y,p.z];tick(6.248);assert.deepEqual([p.x,p.y,p.z],coords);assert.equal(p.order,o.id);
 doIt(b,'pilot',o,data);assert.ok(!act(a,'recall',o,data).ok);
 k.release(b.id);assert.equal(p.pilot,'');assert.equal(p.state,'hover');doIt(a,'recall',o,data);tick(7.726);
 assert.equal(p.state,'armed');assert.equal(p.order,o.id);assert.ok(dist(p,K.pads[p.index])<.003);
 at(c,b,0,.338);doIt(c,'pilot',o,data);tick(1.82);let seq=0;
 for(let k=0;k<1200&&!dropReady(p);k++){
   const d=dist(p,goal);
   const yaw=bearing(p,goal);
   const lift=p.y<11&&d>7?1:p.y>2.198&&d<6.843?-1:0;
   doIt(c,'fly',o,{seq:++seq,y:d>1.209?1:0,yaw,boost:d>21,rise:lift});
   tick(.0666667);
 }
 assert.ok(dropReady(p),JSON.stringify({p,goal}));doIt(c,'deliver',o);
 assert.ok(!act(c,'deliver',o).ok);tick(1.32);
 assert.ok(!s.walk&&s.online);assert.equal(p.state,'return');assert.equal(s.served,1);assert.equal(paid.length,3);
 assert.ok(paid.every(e=>e.body.cash===16+(o.express?9:7)));
 tick(16);assert.equal(p.state,'rest');assert.equal(p.order,'');
 assert.ok(!JSON.stringify(publicKitchen(s)).includes('effort'));
});
test('A fast quad cannot tunnel through a home or continue accelerating while braking',()=>{
 const p=droneAt(0);Object.assign(p,{x:81,y:2,z:65,vx:0,vy:0,vz:27,state:'fly'});
 flyMove(p,null,.673);assert.ok(p.z<71&&p.bumped);
 p.y=14;p.vx=15;p.vz=0;const x=p.x;
 for(let j=0;j<60;j++)flightStep(p,cleanStick({brake:true,yaw:0}),1/60);
 assert.ok(speed(p)<.001);assert.ok(p.x-x>2.118&&p.x-x<3.8);
});

test('A rapid triple load queues vertically on the machine and descends only after a full pan clears',()=>{
 const {s,a,b,c,tick,open,online,order,prep}=apparatus();
 online();
 const pies=[order(a,'online'),order(b,'online'),order(c,'online')];
 for(const [i,o] of pies.entries())prep([a,b,c][i],o);
 const start=s.t;
 for(let j=0;j<60*24;j++){
   const spots=pies.map(o=>ovenPosition(o,start+j/60));
   for(const [i,o] of spots.entries()){
     assert.equal(o.x,K.load.x);
     assert.ok(o.y>=1&&o.y<=1.731);
     for(const earlier of spots.slice(0,i))assert.ok(dist(o,earlier)>.861||o.y-earlier.y>.208,'pan clearance');
   }
 }
});
test('An empty restaurant winds down unaccepted arrivals, preserving the paid work in progress',()=>{
 const {s,a,b,c,k,at,tick,open,order,prep}=apparatus();
 open();
 const o=order(a);prep(a,o);
 tick(10);
 assert.ok(s.people.length>=2);
 for(const actor of [a,b,c])at(actor,{x:0,z:4});
 tick(30);
 assert.equal(s.people.length,1);assert.equal(s.people[0].number,o.number);
 assert.equal(o.stage,'rack');assert.equal(s.orders.length,1);
 at(b,K.staff);tick(9.1);assert.ok(s.people.length>=2);
});

test('The whole counter, delivery fleet and table service can finish without piling up at Ready',()=>{
 const {s,k,a,b,at,tick,open,online,order,prep,box,act,doIt}=apparatus();
 open();online();
 const pies=[];
 for(const source of ['counter','counter','counter','counter','online','online','online','table','table']){
   if(pies.length&&pies.length%3===0)tick(41.2);
   const o=order(a,source);prep(a,o);pies.push(o);
 }
 tick(43);
 assert.equal(pies.length,9);
 assert.ok(pies.every(o=>o.stage==='rack'));
 const addresses=pies.map(o=>rackAddress(o.rack));
 assert.equal(new Set(addresses).size,pies.length);
 for(const o of pies){
   const pos=rackSpot(o.rack);
   assert.ok(Number.isFinite(pos.y)&&pos.y>.28&&pos.y<1.84);
   assert.ok(Math.abs(pos.x-outputRack.x)<.518);
   const poses=pies.filter(other=>other!==o).map(p=>rackSpot(p.rack));
   for(let f=0;f<=100;f++){
     const pt=outputPosition(o,o.since+transferTime*f/100);
     for(const q of poses){
       assert.ok(Math.abs(q.y-pt.y)>.215||Math.abs(q.x-pt.x)>.951||Math.abs(q.z-pt.z)>.951,'a tray hit another pie');
     }
   }
   assert.deepEqual(outputPosition(o,s.t),pos);
 }
 assert.ok(firstBoard(s.orders)>=0);
 // Recovered cartons and pans occupy their own shelf slots on save and load.
 box(a,pies[0]);box(b,pies[1]);k.release(a.id);k.release(b.id);
 assert.equal(pies[0].form,'boxed');
 const raw=structuredClone(s);raw.orders[2].rack=raw.orders[0].rack;raw.orders[3].rack=-1;
 const restored=saveKitchen(raw);
 assert.equal(new Set(restored.orders.map(o=>o.rack)).size,9);
 assert.equal(restored.orders.filter(o=>o.form==='boxed').length,2);
 at(a,K.ready,1.64);at(b,K.ready,1.77);
 doIt(a,'take',pies[6]);assert.ok(!act(b,'take',pies[6]).ok);
 assert.equal(holding(s,a.id).number,pies[6].number);
});
test('All three pans and the transfer fork stay apart at the end of a fast batch',()=>{
 const pies=[0,8.011,16.022].map((start,i)=>({start,since:start+beltTime,rack:i*4,fromOven:true,form:'baked'}));
 for(let f=0;f<60*42;f++){
  const t=f/60;
  const pts=pies.map(o=>t>=o.since?outputPosition(o,t):ovenPosition(o,t));
  for(const [i,a] of pts.entries())for(const b of pts.slice(i+1)){
    assert.ok(dist(a,b)>.861||Math.abs(a.y-b.y)>.208,'uncleared pan at '+t);
  }
 }
});

test('a broken ticket, contributor, queue or pan selects the prior kitchen without baking away time',()=>{
 const {s,a,b,c,tick,open,online,order,prep,begin}=apparatus();
 online();open();const one=order(a,'online'),two=order(b,'online');
 prep(a,one);prep(b,two,true);const third=order(c);begin(c,third);tick(.25);
 const original={...blank(),jobs:s},older=pack(original,43);
 for(const damage of [
   q=>q.orders.push(null),q=>q.orders[0].recipe='none',q=>q.orders[0].effort.A='bad',
   q=>q.orders[0].pie.layers[0]=0,q=>q.orders[1].number=q.orders[0].number,
   q=>q.orders[2].pie.shape.pop(),q=>q.orders[2].board=-1,q=>q.orders[1].start=q.orders[0].start+.1,
   q=>q.people.find(p=>p.id===third.customer).number=88,q=>q.people=[],
   q=>q.deck.stack.push('bogus'),q=>q.issued=0,q=>q.pads.pop(),q=>q.pads[0].order=q.orders[1].id
 ]){
   const jobs=structuredClone(s);damage(jobs);
   const newer=pack({...original,jobs},44),restored=recover([newer,older]);
   assert.equal(restored.rev,43,damage.toString());assert.ok(restored.recovered);
   assert.equal(recover([newer]).blocked,true);
   const loaded=saveKitchen(restored.data.jobs);checkKitchen(loaded);
   assert.equal(loaded.t,s.t);assert.equal(loaded.orders.length,3);
   assert.equal(loaded.orders[2].owner,'');assert.equal(loaded.orders[1].start,two.start);
   assert.deepEqual(loaded.orders[0].effort,one.effort);
 }
});
test('a pending pickup and half-folded box each resume with the correct ticket and one receipt',()=>{
 const {s,a,b,tick,open,order,prep,box,doIt,at}=apparatus();
 open();const first=order(a);tick(7.5);const second=order(b);
 prep(a,first);prep(b,second,true);tick(33.2);
 box(a,first);
 at(b,K.ready,1.4);doIt(b,'take',second);at(b,standAt('box',0));
 doIt(b,'box',second,{box:0});doIt(b,'crease',second,{side:2});
 at(a,K.pickup,0,1.14);doIt(a,'serve',first,{customer:first.customer});
 const saved=saveKitchen(migrate({...blank(),jobs:s}).jobs);checkKitchen(saved);
 const other=apparatus(saved),fold=byOrder(saved,second.id);
 assert.equal(fold.flaps,2);assert.equal(fold.owner,'');
 other.tick(4.4);assert.equal(other.paid.length,1);assert.equal(other.paid[0].id,'pier/'+first.id);
 other.at(other.b,standAt('box',0));other.doIt(other.b,'box',fold,{box:0});
 other.doIt(other.b,'crease',fold,{side:1});other.doIt(other.b,'crease',fold,{side:3,fold:1});
 other.serve(other.b,fold);
 assert.deepEqual(other.paid.map(q=>q.id),[first,second].map(q=>'pier/'+q.id));
 const again=apparatus(saveKitchen(migrate({...blank(),jobs:saved}).jobs));
 again.tick(6);assert.equal(again.paid.length,0);
});
test('an acknowledged catch survives a quick exit, disconnect or bank restore exactly once',()=>{
 for(const reason of ['leave','disconnect','reload']){
   const {s,a,k,tick,order,doIt,begin}=apparatus();
   const o=order(a,'table');begin(a,o);doIt(a,'toss',o);tick(.54);doIt(a,'catch',o);
   assert.equal(o.pie.catches,0);
   if(reason==='leave')doIt(a,'leave',o);
   if(reason==='disconnect')k.release(a.id);
   const saved=saveKitchen(migrate({...blank(),jobs:s}).jobs);
   const board=saved.orders[0];
   assert.equal(board.pie.catches,1);assert.equal(board.pie.tosses,1);
   assert.equal(board.owner,'');assert.equal(board.cursor,null);
   const reopened=apparatus(saveKitchen(saved));reopened.tick(3.8);
   assert.equal(board.pie.catches,1);
 }
});
test('a reloaded armed, flying or delivering aircraft keeps the correct box and pilot rights',()=>{
 const {s,a,b,tick,online,order,prep,box,doIt,at}=apparatus();online();
 const o=order(a,'online');prep(a,o);tick(26.12);box(b,o);at(b,K.pads[o.pad],-1.18);
 doIt(b,'pad',o,{pad:o.pad});const p=s.pads[o.pad];
 const copy=()=>saveKitchen(migrate({...blank(),jobs:s}).jobs);
 assert.equal(copy().pads[o.pad].state,'armed');
 at(a,K.online,-1);doIt(a,'pilot',o,{pad:o.pad});tick(1.93);
 doIt(a,'fly',o,{seq:1,y:1,yaw:bearing(p,patronSpot(o.home))});tick(.315);
 const resumed=copy(),q=resumed.pads[o.pad],f=apparatus(resumed);
 f.tick(3);
 assert.deepEqual([q.x,q.y,q.z,q.state,q.order,q.pilot],[p.x,p.y,p.z,'hover',o.id,'']);
 assert.ok(q.epoch>p.epoch);
 for(const change of [d=>d.index=2,d=>d.x=null,d=>d.order='missing',d=>d.state='rest',d=>d.home=-1]){
   const bad=structuredClone(s);change(bad.pads[o.pad]);assert.throws(()=>checkKitchen(bad));
 }
 const spot=patronSpot(o.home);Object.assign(p,{x:spot.x,y:1.84,z:spot.z,vx:0,vy:0,vz:0});
 doIt(a,'deliver',o);tick(.42);const waiting=copy();
 assert.equal(waiting.pads[o.pad].state,'deliver');assert.equal(waiting.pads[o.pad].pilot,'');
 const finish=apparatus(waiting);finish.tick(1.2);
 assert.equal(finish.paid.length,2);assert.equal(new Set(finish.paid.map(r=>r.to)).size,2);
 assert.equal(waiting.orders.length,0);assert.equal(waiting.pads[o.pad].state,'return');
 const empty=apparatus(saveKitchen(migrate({...blank(),jobs:waiting}).jobs));
 empty.tick(23);assert.equal(empty.paid.length,0);assert.equal(empty.s.pads[o.pad].state,'rest');
});