import test from 'node:test';
import assert from 'node:assert/strict';
import {LensPair,quartzAt,followLens} from '../src/bay/lens-pair.js';
import {benches} from '../src/bay/bench-plan.js';
import {BenchClaims} from '../src/bay/bench-motion.js';

const screen=p=>({x:380+288*p.x,y:590-314*p.y});
const at=(side,u)=>screen(quartzAt(side,u));
test('One lens can be left in the socket while the other reverses or loses pointer capture',()=>{
 for(const side of [-1,1])for(const hz of [30,60,120]){
   const glass=new LensPair(),a=at(side,0),b=at(-side,0);
   const pointer=(phase,p,u,s)=>glass.pointer(phase,Object.assign(p,at(s,u)),screen,61);
   const tick=()=>Array.from({length:hz},()=>glass.tick(1/hz)).filter(Boolean).length;
   pointer('down',a,0,side);pointer('down',b,0,-side);
   pointer('move',a,1,side);pointer('move',b,1,-side);
   pointer('cancel',b,1,-side);pointer('up',a,1,side);
   assert.equal(tick(),0);assert.equal(glass.seated,1);
   assert.equal(glass.slots[side<0?0:1].stage,'contact');
   pointer('down',b,0,-side);pointer('move',b,.85,-side);pointer('move',b,.1,-side);pointer('up',b,.1,-side);
   assert.equal(tick(),0);
   glass.act('down');glass.act('up',.8);
   assert.equal(tick(),1);assert.equal(glass.seated,2);
   glass.act('down');glass.act('up',.9);assert.equal(tick(),0);
 }
});
test('Two fingers crossing in the middle make one pair and a duplicate pointer cannot steal a lens',()=>{
 const jig=new LensPair(),a=at(-1,0),b=at(1,0),stray=at(-1,0);
 for(const p of [a,b,stray])jig.pointer('down',p,screen,56);
 assert.equal(stray.socket,undefined);
 for(const p of [a,b]){
   jig.pointer('move',Object.assign(p,at(p===a?1:-1,1)),screen,56);
   jig.pointer('up',p,screen,56);
 }
 const n=Array.from({length:80},()=>jig.tick(1/60)).filter(Boolean).length;
 assert.equal(n,1);
});
test('Overshooting or a swipe away from the socket does not count as seating a lens',()=>{
 const list=Array.from({length:24},(_,i)=>at(-1,i/23));
 assert.ok(followLens(list,20,80)<.9);assert.ok(followLens(list,780,360)<.9);
});
test('A host refuses the second stage of a build while only one socket is filled',()=>{
 const claims=new BenchClaims(),b=benches.jig,id='jig',actor={id:'learner',...b.stand,space:'town'};
 const take=claims.command(actor,{id,op:'take'},0);assert.ok(take.ok);
 const token=take.data;actor.held='workbench';
 const strike=()=>claims.command(actor,{op:'contact',id,token},1);
 claims.update(actor.id,{id,token,u:1,v:NaN,finish:1},1);
 assert.ok(!strike().ok);assert.equal(claims.snapshot()[0].finish,-1);
 claims.update(actor.id,{id,token,u:1,v:1},1);
 assert.ok(strike().ok);assert.ok(!strike().ok);
});
