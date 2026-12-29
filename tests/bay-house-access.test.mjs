import test from 'node:test';
import assert from 'node:assert/strict';
import {blank} from '../src/bay/save.js';
import {additions} from '../src/bay/catalogue.js';
import {revision,design,settlePlan,refitHome,wallPrice} from '../src/bay/construction.js';
import {homeSpawn,shellPlan,validateLayout} from '../src/bay/plan.js';
import {circulation} from '../src/bay/survey.js';
import {fixture,fixtures} from '../src/bay/house-access.js';
import {Space,EYE} from '../src/bay/space.js';

test('every upgrade combination keeps sight lines to the reticle targets from the connected walking area',()=>{
  const home=blank().home;
  let total=0;
  for(let k=0;k<2**additions.length;k++){
    const h={...home,additions:additions.flatMap(([key],i)=>k&(1<<i)?[key]:[])};
    const plan=shellPlan(h),stops=new Map();
    assert.equal(circulation(plan,[],[],stops),'');
    const w=new Space({},'town');
    for(const b of [...plan.fixtures,...plan.walls])w.solid(b.x,b.y,b.z,b.w,b.h,b.d,{owner:b.id});
    for(const key of stops.keys())fixture(w,key,key,()=>{});
    for(const [key,p] of stops){
      const q=fixtures[key],x=q.x-p.x,z=q.z-p.z,d=Math.hypot(x,z);
      const pitch=Math.atan2((q.y-p.y-EYE)*Math.min(1,Math.max(.36,d/.95)),d);
      const target=w.target({...p,yaw:Math.atan2(x,-z),pitch},null);
      assert.equal(target?.id,q.id||key,key+' in '+h.additions);
      total++;
    }
  }
  assert.equal(total,672);
});
test('a short wall can leave a walkable approach while hiding the bedside report',()=>{
  const p=blank(),h=p.home,base=revision(h),proposed=design(h);
  const wall={id:'stud-hidden',kind:'wall',vertical:false,x:-6.31,z:-2.98,y:0,len:1.139,offset:0};
  proposed.walls=[wall];
  const plan=shellPlan({...h,walls:[wall]});
  assert.equal(circulation({...plan,access:plan.access.map(({name,x,y,z,radius})=>({name,x,y,z,radius}))},[]),'');
  for(const guest of [false,true]){
    const q=settlePlan(p,base,proposed,[homeSpawn],guest);
    assert.match(q.error,/bedside report/);assert.equal(p.cash,95);assert.equal(revision(h),base);
  }
  h.walls.push(wall);
  assert.equal(refitHome(p).credit,wallPrice(wall));
  assert.equal(refitHome(p),null);assert.equal(p.cash,95+wallPrice(wall));assert.equal(validateLayout(p.home),'');
});

test('a home arcade requires a playable front and a small storage pocket cannot swallow an empty chair',()=>{
  const h=blank().home;
  const cabinet={kind:'cabinet',id:'coin',x:-3.1,z:5.22,y:.04,rot:0};
  h.items=[cabinet];
  assert.match(validateLayout(h),/play in front/);
  cabinet.rot=Math.PI;assert.equal(validateLayout(h),'');
  const chair={kind:'chair',id:'chair',x:-4,z:3.5,rot:0,y:.04};
  h.items=[chair];
  h.walls=Array.from({length:4},(_,i)=>({id:'stud-'+i,kind:'wall',x:chair.x+(i%2===1?(i<2?.83:-.83):0),
    z:chair.z+(i%2===0?(i<2?.83:-.83):0),y:0,len:1.66,offset:0,vertical:i%2===1}));
  assert.match(validateLayout(h),/Reading chair · No clear approach/);
  h.walls.pop();assert.equal(validateLayout(h),'');
});
