import test from 'node:test';
import assert from 'node:assert/strict';
import {blank} from '../src/bay/save.js';
import {shellPlan,extension,validateLayout,itemRect,moveSet,overlap} from '../src/bay/plan.js';
import {design,quote,revision,settlePlan,refitHome} from '../src/bay/construction.js';
import {survey,circulation} from '../src/bay/survey.js';
import {gardenFloor,inGarden,gardenPath} from '../src/bay/garden.js';
import {Space} from '../src/bay/space.js';
import {seatTarget,reachableSeat} from '../src/bay/seating.js';
const yard=()=>({...blank().home,additions:['yard']});
const table={kind:'table',id:'outside',x:-4.8,z:-12.1,rot:0,y:.04};
const plant={kind:'fern',id:'green',x:-4.7,z:-12.1,rot:0,y:.52,parent:'outside'};
test('a garden does not create an indoor room or a shortcut to a blocked house fixture',()=>{
  const h=yard(),plan=shellPlan(h);
  assert.equal(survey(plan).at(table.x,table.z,.04),null);
  assert.equal(validateLayout({...h,items:[table,plant]}),'');
  assert.match(validateLayout({...h,items:[table],additions:[]}),/inside a room/);
  assert.ok(gardenFloor(plan,itemRect(table)));
  assert.equal(gardenFloor(plan,itemRect({...table,x:14.3})),undefined);
  assert.equal(gardenFloor(plan,itemRect({...table,z:-5.9})),undefined);
  assert.equal(circulation({...plan,access:[...plan.access,{name:'a false exit',x:table.x,z:table.z,y:.04}]},[]),'No clear route to a false exit');
});
test('all allowed garden room sizes and adjacent upgrades preserve a walkable rear doorway and the bench',()=>{
  let pass=0,blocked=0;
  for(let w=3.5;w<=6;w+=.5)for(let d=3.5;d<=9;d+=.5)for(let flags=0;flags<8;flags++){
    const h=yard();
    h.zones=[extension('garden',w,d)];
    if(flags&1)h.additions.push('dining');
    if(flags&2)h.additions.push('research');
    if(flags&4)h.additions.push('upper');
    const why=validateLayout(h);
    if((flags&2)&&w>3.75&&d>7.5){assert.match(why,/lab garden/);blocked++;}
    else{
      assert.equal(why,'',[w,d,flags,why].join(' '));pass++;
      const plan=shellPlan(h),slabs=gardenPath(plan.garden);
      for(const [i,b] of slabs.entries()){
        assert.ok(!slabs.slice(i+1).some(o=>overlap(o,b)));
        assert.ok(!plan.fixtures.some(o=>overlap(o,b)));
        assert.ok(!plan.walls.some(o=>o.y<2&&overlap(o,b)));
      }
    }
  }
  assert.deepEqual([pass,blocked],[516,60]);
});
test('the fence, flowers, bench and their standing room participate in purchase validation',()=>{
  for(const v of [{x:-14.69,z:-14},{x:1.36,z:-15.1},{x:-8,z:-17.42},{x:2,z:-17.9}]){
    const p=blank();p.cash=960;
    const q=settlePlan(p,revision(p.home),design(yard()),[{...v,y:.04}]);
    assert.match(q.error,/clear|cut off/);assert.equal(p.cash,960);assert.deepEqual(p.home.additions,[]);
  }
  const h=yard();h.items=[{...table,kind:'sofa',x:1.36,z:-14.102}];
  assert.match(validateLayout(h),/garden bench/);
  h.items=[{...table,x:-8,z:-17.6}];assert.match(validateLayout(h),/clear/);
});
test('a guest on the bench keeps the anchor and an exit until they stand',()=>{
  const h=yard(),plan=shellPlan(h),seat=plan.garden.bench;
  const w=new Space({},'town');
  for(const b of plan.fixtures)w.solid(b.x,b.y,b.z,b.w,b.h,b.d,{owner:b.id});
  const home={x:seat.x,z:seat.z+1.787,y:.04};
  seatTarget({},w,seat.id,seat.x,.642,seat.z+.157,'Garden bench',[seat.x,.04,seat.z+.173,Math.PI]);
  const anchor=reachableSeat(w,home,seat.id);assert.ok(anchor);
  const p={...anchor,seat:seat.id,returnTo:home};
  assert.equal(validateLayout(h,[p]),'');
  const draft={...design(h),zones:[extension('garden',5,6)]};
  assert.match(quote(h,draft,[p]).error,/bench is in use/);
  assert.equal(quote(h,draft,[home]).error,'');w.free();
});
test('an outdoor table can turn with its contents and survive expansion, revalidation and reloading',()=>{
  const p=blank();p.home=yard();p.home.items=moveSet([table,plant],table,{...table,rot:Math.PI/2});
  const draft={...design(p.home),zones:[extension('garden',5,5)]};
  p.cash=900;
  const q=settlePlan(p,revision(p.home),draft);
  assert.equal(q.error,'');assert.ok(inGarden(shellPlan(p.home),p.home.items[0]));
  const again=JSON.parse(JSON.stringify(p));
  assert.equal(refitHome(again),null);assert.deepEqual(again.home,p.home);assert.equal(again.cash,p.cash);
});
