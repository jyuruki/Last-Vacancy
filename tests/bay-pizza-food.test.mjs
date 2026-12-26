import test from 'node:test';
import assert from 'node:assert/strict';
import {allRecipes,ingredients,menu,LEFT,RIGHT,BOTH,reverse,brushMask,emptyPie,evaluate,stretch,sweep,radii,shapeAt,tossDough,payment,discovery,food,nextStep,nextTicket} from '../src/bay/pizza-food.js';
function base(){
 const pie=emptyPie();pie.placed=true;
 for(let i=0;i<5;i++){
   const a=i*Math.PI*.4;
   stretch(pie,{x:0,z:0},{x:Math.cos(a),z:Math.sin(a)});
 }
 return pie;
}
test('Bread stretches locally, rejects a missed drag, and takes optional tosses before sauce only',()=>{
 const pie=emptyPie();assert.ok(!stretch(pie,{x:0,z:0},{x:1,z:0}));pie.placed=true;
 assert.ok(!stretch(pie,{x:1.1,z:0},{x:1.31,z:0}));assert.ok(!sweep(pie,'sauce',{x:0,z:0}));
 stretch(pie,{x:0,z:0},{x:.92,z:0});
 assert.ok(shapeAt(pie,0)>shapeAt(pie,Math.PI)+.48);assert.ok(!radii(pie).stretched);
 assert.ok(tossDough(pie,true));assert.equal(pie.catches,1);assert.equal(pie.tosses,1);
 const done=base();assert.ok(radii(done).round);assert.ok(sweep(done,'sauce',{x:-.74,z:0},{x:.74,z:0}));assert.ok(!tossDough(done));
});
test('The brush covers adjacent samples easily without crossing an unpainted half',()=>{
 for(const side of [-1,1]){
  const a={x:side*.33,z:-.704},b={x:side*.364,z:.713};
  const bits=brushMask(a,b,.391);
  assert.equal(bits,side<0?LEFT:RIGHT);
 }
 const p=base();sweep(p,'tomato',{x:-.463,z:-.768},{x:-.462,z:.755});assert.equal(p.layers[4],LEFT);
 sweep(p,'tomato',{x:-.432,z:0},{x:-.432,z:.345},true);assert.notEqual(p.layers[4],LEFT);
});
test('Every named pie accepts exactly two global rotations. Moving a single ingredient does not rotate other ingredients',()=>{
 assert.equal(allRecipes.filter(a=>a.split).length,9);assert.equal(allRecipes.filter(a=>!a.split&&!a.chef).length,12);
 for(const r of allRecipes.filter(a=>!a.chef))for(const direction of [false,true]){
  const p=base();p.layers=r.required.map(k=>direction?reverse(k):k);
  const score=payment(p,r.key,true);assert.equal(score.correct,true,r.key);assert.equal(score.amount,r.split?21:16);
  assert.equal(evaluate(p,r.key).rotated,direction&&r.split);
  assert.equal(discovery(p,'chef'),r.key);
  for(const d of ingredients){
    const copy=structuredClone(p);
    if(r.split&&d.n>1&&copy.layers[d.n]){
     copy.layers[d.n]=reverse(copy.layers[d.n]);
     assert.ok(!payment(copy,r.key,true).correct,r.key+' '+d.name);
    }else{
     copy.layers[d.n]=copy.layers[d.n]?0:BOTH;assert.ok(!payment(copy,r.key,true).correct,r.key+' '+d.name);
    }
  }
 }
});
test('Use the global orientation during partial preparation and give actionable cleanup advice',()=>{
 const p=base();p.layers[0]=p.layers[1]=BOTH;p.layers[2]=RIGHT;
 assert.ok(evaluate(p,'odd').rotated);assert.match(nextStep(p,'odd'),/mushroom on the left/);
 p.layers[food.mush.n]=RIGHT;assert.ok(!evaluate(p,'odd').correct);assert.match(nextStep(p,'odd'),/^Remove/);
 const chef=payment(p,'chef');assert.equal(chef.base,15);assert.equal(chef.amount,19);
});
test('Deck avoids immediate repeats and cycles the whole menu',()=>{
 for(let i=0;i<20;i++){
  const deck={seed:'shift'+i};
  const list=Array.from({length:80},()=>nextTicket(deck));
  assert.deepEqual(list.slice(0,2),['pepperoni','odd']);assert.equal(new Set(list).size,22);
  assert.ok(list.every((k,i)=>list[i-1]!==k));
 }
});
