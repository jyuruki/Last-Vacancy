import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CabinetLeads,socket,clip,jack,Lead,readPanel,pinAt} from '../src/bay/cabinet-leads.js';
import {BenchClaims} from '../src/bay/bench-motion.js';
import {benches,cabinetOffer} from '../src/bay/bench-plan.js';
import {blank} from '../src/bay/save.js';
import {craft} from '../src/bay/economy.js';

const project=p=>({x:425+350*p.x,y:614-308*p.y});
const down=(d,i)=>{
 const p=project(jack(i));d.pointer('down',p,project,53);return p;
};
const drag=(d,p,i,phase='up')=>{
 Object.assign(p,project(socket(i)));
 d.pointer(phase,p,project,53);
};
const auto=(d,k=3)=>{
 for(let i=0;i<k;i++){d.act('down');d.act('up',.76);}
};
test('All three leads can be dragged at the same time and are independent of fingers, marks and cancellation',()=>{
 const d=new CabinetLeads(),old=d.state;
 const a=down(d,1),b=down(d,2),c=down(d,0),repeat=down(d,1);
 drag(d,repeat,1);
 assert.equal(d.mask,0);
 drag(d,b,2,'move');drag(d,c,1);drag(d,a,1);
 drag(d,b,2,'cancel');
 assert.equal(d.bad,1);
 assert.equal(d.mask,2);
 assert.strictEqual(readPanel(d.state),d.state);
 assert.deepEqual(old,[0,-391,1074,0,1074,391,1074]);
 for(let i=0;i<81;i++)d.tick(1/60);
 for(const i of [0,2]){
   assert.deepEqual(pinAt(d.state,i),jack(i));
   const q=down(d,i);drag(d,q,i);drag(d,q,i);
 }
 assert.equal(d.mask,7);assert.equal(d.count,3);assert.equal(d.ready,false);
 const p=project(clip(1)),s=project(clip(0));
 d.pointer('down',p,project,52);d.pointer('down',s,project,52);
 d.pointer('cancel',p,project,52);d.pointer('up',s,project,52);
 assert.equal(d.mask,15);d.pointer('down',p,project,52);
 Object.assign(p,project(clip(0)));d.pointer('up',p,project,52);assert.equal(d.mask,15);
 d.act('down');d.act('up');assert.equal(d.ready,true);assert.ok(readPanel(d.state));
});
test('A hold guide needs a complete press, never steals a dragged lead and cannot bypass the clips',()=>{
 for(const hz of [30,60,120]){
   const d=new CabinetLeads(),held=down(d,0);
   d.act('down');d.act('up',.21);assert.equal(d.mask,0);
   d.act('down');d.act('cancel',.97);assert.equal(d.mask,0);
   for(let i=0;i<2;i++){
     d.act('down');
     for(let j=0;j<hz*.71;j++){d.tick(1/hz);assert.ok(readPanel(d.state));}
     d.act('up');
   }
   assert.equal(d.mask,6);auto(d,2);assert.equal(d.mask,6);drag(d,held,0);
   assert.equal(d.mask,7);auto(d,2);assert.equal(d.mask,31);
 }
});
test('The room pins down each seated lead and rejects stale, forged, reversed and duplicate repairs',()=>{
 const claims=new BenchClaims(),b=benches.deck,id=b.id;
 const actor={id:'crew',space:'town',...b.stand};
 const result=claims.command(actor,{op:'take',id},.17);assert.ok(result.ok);
 const token=result.data,d=new CabinetLeads();
 actor.held='workbench';
 const send=(panel,who='crew',n=token)=>claims.update(who,{id,token:n,panel,u:1},.49);
 const finish=()=>claims.command(actor,{op:'contact',token,id},1.2);
 const rest=d.state;send(rest);auto(d,1);const first=d.state;send(first);send(rest);
 assert.deepEqual(claims.snapshot()[0].panel,first);
 auto(d,4);
 for(const invalid of [null,{},[],Array(7),[31,...rest.slice(1)],[0,0,0,0,0,0,0],
   [9,...first.slice(1)],[32,...d.state.slice(1)],[31.1,...d.state.slice(1)],[0,0,NaN,0,941,0,941]]){
   assert.equal(readPanel(invalid),null);send(invalid);
 }
 send(d.state,'other');send(d.state,'crew',token+1);
 assert.equal(finish().ok,false);
 send(d.state);assert.equal(finish().ok,true);assert.equal(finish().ok,false);
 assert.equal(claims.snapshot()[0].panel[0],31);
});
test('The cabinet is a daily lot with one personal charge, practice until funded, after pickup or when absent',()=>{
 const s=blank();
 assert.equal(cabinetOffer(s,1).practice,true);
 Object.assign(s.parts,{copper:6,steel:4});const {recipe,practice}=cabinetOffer(s,1);
 assert.equal(practice,false);assert.equal(recipe.cost,78);
 assert.ok(craft(s,recipe,2));assert.equal(s.cash,95);
 assert.equal(craft(s,recipe,1),'');
 assert.equal(cabinetOffer(s,1).practice,true);
 assert.equal(craft(s,recipe,1),'Sold');assert.equal(s.cash,17);
 assert.equal(s.home.storage.filter(a=>a.kind==='cabinet').length,1);
 const absent=Array.from({length:54},(_,n)=>cabinetOffer(s,n+1)).find(o=>!o.recipe);
 assert.equal(absent.practice,true);assert.match(absent.why,/No cabinet/);
});
test('Leads hang from a fixed base, follow the plug at all refresh rates and stop swinging',()=>{
 for(let i=0;i<3;i++)for(const hz of [30,60,90,120]){
   const l=new Lead(i),start={...l.points[0]},end=socket(i);
   for(let j=0;j<hz*2;j++)l.tick(end,1/hz);
   assert.deepEqual(l.points[0],start);
   assert.equal(l.points[8].x,end.x);assert.equal(l.points[8].y,end.y);
   for(const p of l.points){
     assert.ok(p.y>=.896&&p.y<1.7&&Math.abs(p.x)<.675);
   }
   const y=l.points[4].y;
   assert.ok(y<(start.y+end.y)*.5);
   l.tick(end,.177);assert.ok(Math.abs(l.points[4].y-y)<.008);
 }
});
