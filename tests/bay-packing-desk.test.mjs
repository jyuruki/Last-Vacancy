import test from 'node:test';
import assert from 'node:assert/strict';
import {blank} from '../src/bay/save.js';
import {Space} from '../src/bay/space.js';
import {packingDesk} from '../src/bay/packing-desk.js';

function desk(t){
  const old=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};
  const g={s:blank(),store:{rev:1}},w=new Space(g,'motel');
  packingDesk(g,w);w.finish();
  t.after(()=>{w.free();if(old)globalThis.document=old;else delete globalThis.document;});
  return {w,g,s:g.s};
}
test('All nine loadout targets can be approached head on or from either side',t=>{
  const {w}=desk(t);assert.equal(w.objects.size,9);
  for(const o of w.objects.values()){
    for(const [x,d] of [[0,1.5],[.504,1.562],[-.41,1.372],[0,.874],[0,2.122]]){
      const p={x:o.x+x,y:0,z:o.z-d,yaw:Math.PI+Math.atan2(x,d),pitch:Math.atan2(o.y-1.59,Math.hypot(x,d))};
      assert.ok(w.safe(p),o.id);assert.equal(w.target(p)?.id,o.id);
      assert.equal(w.target({...p,z:o.z+d,yaw:0}),null);
    }
  }
  const p={x:-3.305,y:0,z:4};
  w.move(p,0,2);assert.ok(p.z<5.43);
});
test('An open drawer follows focus without changing storage and the rack tracks the equipped slots',t=>{
  const {w,g,s}=desk(t),o=id=>w.objects.get(id);
  const models=()=>{const guns=[];w.dynamic.traverse(a=>{if(a.userData.barrel)guns.push(a);});return guns;};
  assert.equal(o('caseGun1').title,'Gun II · Empty');assert.equal(models().length,1);
  const count=()=>{let n=0;w.dynamic.traverse(a=>{if(a.isMesh)n++;});return n;};
  const original=count();
  s.guns.push('SMG');s.loadout.push('SMG');s.supply.ammo.pistol=93;
  g.store.rev++;w.tick(1/60);
  const previous=models();
  assert.equal(o('caseGun1').sub(),'Iron · 46 rounds');assert.equal(o('caseGun0').sub(),'Iron · 83 rounds');
  assert.equal(o('crate-pistol').sub(),'93 ready');assert.equal(o('crate-heavy').sub(),'0 stored');
  assert.equal(count(),original+2);
  const unchanged=JSON.stringify(s);
  const z=()=>{let n=0;w.dynamic.traverse(a=>{if(a.isGroup)n+=a.position.z;});return n;};
  const rest=z();g.focus=o('crate-pistol');w.tick(1/60);
  assert.ok(z()>rest&&z()<rest+.081);
  g.focus=null;for(let i=0;i<33;i++)w.tick(1/60);
  assert.ok(Math.abs(z()-rest)<1e-6);assert.equal(JSON.stringify(s),unchanged);
  for(let i=0;i<100;i++){
    s.supply.ammo.pistol=300+i;g.store.rev++;w.peek(.04);
    assert.equal(o('crate-pistol').sub(),'288 ready · '+(12+i)+' boxed');
    assert.equal(count(),original+2);assert.equal(models()[1],previous[1]);
  }
  s.loadout.pop();s.supply.ammo.pistol=0;g.store.rev++;w.tick(1/60);
  assert.equal(count(),original);assert.equal(models()[0],previous[0]);assert.equal(previous[1].parent,null);
});
