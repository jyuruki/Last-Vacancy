import test from 'node:test';
import assert from 'node:assert/strict';
import {addLightPools,updateLightPools,localLamp,lampReachable,placedLight} from '../src/bay/home-light.js';
import {shellPlan} from '../src/bay/plan.js';
import {survey} from '../src/bay/survey.js';
import {blank} from '../src/bay/save.js';
import {group,dispose} from '../src/bay/kit.js';
import {Space} from '../src/bay/space.js';
import {product} from '../src/bay/catalogue.js';

const lamp={id:'floor',kind:'lamp',x:-4.54,y:.04,z:.72,rot:0};
function room(){
  const h=blank().home;
  h.additions=['yard','upper'];
  const homePlan=shellPlan(h),rooms=survey(homePlan);
  return {homePlan,rooms};
}
test('floor, restored lamps and wall lights share one clipped floor layer, with lower brightness by day',()=>{
  const w=room(),stuff={root:group(null),things:{}};
  const pieces=Object.values(product).filter(a=>a.category==='Lighting').map(p=>({...lamp,id:p.id,kind:p.id}));
  const off={...lamp,on:false};
  addLightPools(w,stuff,[...pieces,off,{...lamp,kind:'table'}]);
  assert.equal(stuff.root.children.length,1);assert.equal(stuff.lamps.length,pieces.length);
  const glow=stuff.lightPools,day=glow.material.opacity;
  const pos=glow.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    assert.ok(pos.getZ(i)>.073);assert.ok(pos.getY(i)>.04&&pos.getY(i)<.08);
  }
  updateLightPools(stuff,true,true);assert.ok(glow.material.opacity>day);
  updateLightPools(stuff,true,false);assert.equal(glow.visible,false);dispose(stuff.root);
});
test('room selection follows active lamps, skips hidden previews and honors a dark loft above the garden',()=>{
  const {homePlan,rooms}=room(),l=placedLight(lamp,rooms,homePlan);
  const garden=placedLight({...lamp,x:-8,z:-12,id:'path'},rooms,homePlan);
  const stuff={lamps:[l,garden],things:{floor:{visible:true}}};
  assert.equal(localLamp(stuff,l.a,l,null,4),l);
  assert.equal(localLamp(stuff,null,garden,null,4),garden);
  assert.equal(localLamp(stuff,l.a,garden,null,4),null);
  assert.equal(localLamp(stuff,rooms.at(l.x,l.z,3.26),{...l,y:3.26},null,4),null);
  stuff.things.floor.visible=false;
  assert.equal(localLamp(stuff,l.a,l,null,4),null);
});
test('visitor light operation needs the right space, distance, vertical reach and sight to the bulb',()=>{
  const w=new Space({},'town'),p={space:'town',x:lamp.x,y:.04,z:2.62};
  w.solid(lamp.x,1,lamp.z,.56,1.61,.56,{owner:'item:floor'});
  w.solid(lamp.x,1,0,3,2.8,.16);
  assert.ok(lampReachable(w,p,lamp));
  for(const patch of [{space:'foyer'},{x:2},{z:-1},{away:true},{y:3.26}])
    assert.equal(lampReachable(w,{...p,...patch},lamp),false);
  assert.equal(lampReachable(w,p,{...lamp,kind:'chair'}),false);
  w.free();
});
test('a switch or a held preview updates only its own color range without rebuilding the layer',()=>{
  const w=room(),dark={...lamp,id:'off',x:-5.64,on:false};
  const stuff={root:group(null),things:{floor:{visible:true},off:{visible:true}}};
  addLightPools(w,stuff,[lamp,dark]);
  const mesh=stuff.lightPools,colors=mesh.geometry.attributes.color;
  const range=stuff.emitters[1].begin,lit=colors.array.slice(0,range);
  assert.ok(lit.some(v=>v>0));assert.ok(colors.array.slice(range).every(v=>v===0));
  dark.on=true;updateLightPools(stuff,true,true);
  assert.equal(mesh,stuff.lightPools);assert.deepEqual(colors.array.slice(0,range),lit);
  assert.ok(colors.array.slice(range).some(v=>v>0));
  stuff.things.floor.visible=false;updateLightPools(stuff,true,true);
  assert.ok(colors.array.slice(0,range).every(v=>v===0));
  stuff.things.floor.visible=true;updateLightPools(stuff,true,true);
  assert.deepEqual(colors.array.slice(0,range),lit);dispose(stuff.root);
});
