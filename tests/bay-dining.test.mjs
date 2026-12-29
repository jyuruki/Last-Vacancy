import assert from 'node:assert/strict';
import test from 'node:test';
import {counterNext,newKitchen,Kitchen} from '../src/bay/pizza-kitchen.js';
import {DiningRoom,diningAisle} from '../src/bay/pizza-visitors.js';
import {kitchen as K} from '../src/bay/pizza-plan.js';
import {menu} from '../src/bay/pizza-food.js';
import {dist} from '../src/bay/math.js';

const visitor=(id,x,z)=>({id,name:id,space:'town',x,z,y:.064,yaw:0,pitch:0});
const layouts=[
 [], [[34.8,26.37],[33.64,28.84],[34.5,23.89]],
 [[32.55,30.603],[36.477,30.701],[36.05,28.345]],
 [[31.93,22.27],[32.471,29.48],[34.846,24.12]]
];
for(const hz of [30,60])test('Four out-of-order customers share lanes with the queue, cooks and friends at '+hz+' Hz',()=>{
 for(const layout of layouts){
   const s=newKitchen(),a=visitor('Cook',32.294,22.116);
   const crew=[a,...layout.map(([x,z],i)=>visitor('Guest '+i,x,z))];
   const paid=[],k=new Kitchen(s,{pay:(who,id,body)=>paid.push(body.order)});
   const call=(type,data={})=>{
     const result=k.interact(a,{type,...data});assert.equal(result.ok,true,result.reason);return result.data;
   };
   call('sign',{open:true});Object.assign(a,{x:32.644,z:32.91});
   const pies=[],order=[2,0,3,1];let served=0,max=0,closest=Infinity;
   for(let f=0;f<hz*71;f++){
     k.tick(1/hz,crew);
     const next=counterNext(s);
     if(next&&pies.length<4){
       const t=call('accept',{source:'counter',ticket:next.id});
       const o=s.orders.find(o=>o.id===t.id);
       // Hold four already-cooked boxes while a second queue forms.
       Object.assign(o,{stage:'rack',form:'boxed',rack:pies.length,board:-1});
       o.pie.shape.fill(.985);o.pie.placed=true;o.pie.layers=menu[o.recipe].required.slice();
       pies.push(o);
     }
     if(s.t>49&&s.walk){
       Object.assign(a,{x:32.294,z:22.12});call('sign',{open:false});Object.assign(a,{x:36.304,z:32.91});
     }
     if(s.t>=51&&pies.length===4&&served<4&&!s.orders.some(o=>o.stage==='take')){
       const o=pies[order[served++]];o.owner=a.id;o.stage='held';call('serve',{id:o.id,customer:o.customer});
     }
     max=Math.max(max,s.people.length);
     for(const p of s.people){
       assert.ok(diningAisle(p.x,p.z),'walked into a booth');
       for(const q of s.people)if(q!==p)closest=Math.min(closest,dist(p,q));
       for(const q of crew)closest=Math.min(closest,dist(p,q));
     }
   }
   assert.equal(max,7);assert.ok(closest>.57,'closest separation '+closest);
   assert.deepEqual(paid,[103,101,104,102]);assert.equal(s.people.length,0);assert.equal(s.orders.length,0);
 }
});
test('A closed door holds up a guest and opens before the walk to the till',()=>{
 const s=newKitchen(),a=visitor('Mon',32.3,22.12),k=new Kitchen(s),world={pierEntry:{t:0}};
 assert.ok(k.interact(a,{type:'sign',open:true}).ok);
 a.z=31;
 for(let i=0;i<360;i++)k.tick(1/60,[a],world);
 assert.equal(s.people[0].step,'enter');assert.ok(s.people[0].z<23.72);
 world.pierEntry.t=1;
 for(let i=0;i<380;i++)k.tick(1/60,[a],world);
 assert.ok(counterNext(s));
});
test('Overlapping a guest at the till makes them step aside, then return',()=>{
 const room=new DiningRoom(),p={...K.line[0],walk:0,phase:0,step:'order'};
 room.begin([p],[visitor('Red',p.x,p.z)]);
 for(let i=0;i<100;i++)room.move(p,K.line[0],1/60);
 assert.ok(dist(p,K.line[0])>.574);
 room.begin([p],[]);
 for(let i=0;i<100;i++)room.move(p,K.line[0],1/60);
 assert.ok(dist(p,K.line[0])<.05);
});
