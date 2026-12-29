import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Meals,mealDuration,sixSlices,sliceToppings} from '../src/bay/pizza-slice.js';
import {newKitchen,Kitchen} from '../src/bay/pizza-kitchen.js';
import {kitchen as K,seatKeys} from '../src/bay/pizza-plan.js';
import {emptyPie,menu,reverse} from '../src/bay/pizza-food.js';
import {dispose} from '../src/bay/kit.js';

const pie=emptyPie();
pie.placed=true;pie.shape.fill(.97);pie.layers=menu.odd.required.map(reverse);
test('A reversed Odd Couple comes back from the oven with three mushroom and three pepperoni slices',()=>{
  for(let j=0;j<6;j++){
    assert.deepEqual(sliceToppings(pie.layers,j),[j===0||j===1||j===5?'pep':'mush']);
    assert.deepEqual(sliceToppings(menu.chef.required,j),[]);
  }
  const table=new T.Group();
  for(let n=6;n>=0;n--){
    const food=sixSlices(table,pie,n);
    food.traverse(q=>{if(q.isMesh)assert.ok(q.geometry.attributes.position.array.every(Number.isFinite));});
    dispose(food);
  }
});
test('Two seated friends get one shared meal and six distinct bites, with no duplicate last slice',()=>{
  const s=newKitchen(),paid=[],visuals=[];
  const k=new Kitchen(s,{pay:(who,key,item)=>paid.push({who,key,item}),fx:fx=>visuals.push(fx)});
  const o={id:'five',kind:'table',number:104,stage:'meal',table:0,pie,recipe:'chef',effort:{},slices:6,form:'slices'};
  s.orders.push(o);
  for(let i=0;i<7;i++){
    const id=i%2?'Eve':'Jae',seat=seatKeys(0,i%2?1:-1);
    const a={...K.tables[0],id,seat,space:'town'};
    assert.equal(k.interact(a,{type:'slice',id:o.id}).ok,i<6);
  }
  assert.equal(s.orders.length,0);assert.equal(s.history.length,1);
  assert.deepEqual(visuals.map(e=>e.slice),[5,4,3,2,1,0]);
  assert.deepEqual(paid.map(p=>p.who).sort(),['Eve','Jae']);
  assert.ok(paid.every(p=>p.item.cash===0&&p.item.recipe==='odd'&&p.item.own));
  assert.ok(visuals.every(e=>e.layers!==pie.layers&&e.kind==='eat'));
});
test('A bite respects booth orientation and arm reach, with two sound cues and no prop left behind',()=>{
  const table=K.tables[0],id='me',rig={rig:new T.Group()},sound=[];
  const g={world:{id:'town'},s:{id},elapsed:0,sound:{play:key=>sound.push(key),vibrate(){}}};
  const meals=new Meals(g);
  for(let i=0;i<6;i++){
    const s=i%2?-1:1;
    const actor=g.p={x:table.x+.346,y:.064,z:table.z+s*.837,yaw:.54,seat:seatKeys(0,s)};
    meals.start({who:id,slice:i,table:0,layers:pie.layers});
    for(let j=0;j<66;j++){
      const pose=meals.pose(actor,rig,id,i%3===0);
      assert.equal(pose.yaw,s>0?0:Math.PI);
      const hand=pose.hands.find(Boolean),side=pose.hands[0]?-1:1;
      const reach=Math.hypot(hand[0]-side*.226,hand[1]-.99,hand[2]);
      assert.ok(reach<.746&&Number.isFinite(reach));
      assert.equal(rig.rig.children.length,1);
      g.elapsed+=mealDuration/66;meals.tick();
    }
    g.elapsed+=.02;meals.tick();
    assert.equal(rig.rig.children.length,0);assert.ok(!meals.has(id));
  }
  assert.deepEqual(sound,Array(12).fill('bite'));
});
