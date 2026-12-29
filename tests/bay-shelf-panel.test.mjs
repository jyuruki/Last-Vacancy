import test from 'node:test';
import assert from 'node:assert/strict';
import {cartonNote,shelfRowsFor} from '../src/bay/shelf-panel.js';
import {shelfSlots,takeShelfItem} from '../src/bay/shelf-grid.js';
import {blank} from '../src/bay/save.js';

test('the shelf list keeps the aimed carton and address on top without rearranging stock',()=>{
  const h=blank().home;
  const list=(category='All',pointed)=>shelfRowsFor(h,category,pointed);
  assert.deepEqual(list().map(o=>o.item.kind),['chair','table','fern']);
  while(h.storage.length<48)h.storage.push({kind:h.storage.length%3?'chair':'lamp',id:'more'+h.storage.length});
  const slots=shelfSlots(h),lamp=h.storage[6];
  takeShelfItem(h,h.storage[0]);
  const before=structuredClone(h);
  assert.equal(list()[0].item,h.storage.at(-1));
  for(const category of ['All','Lighting']){
    const first=list(category,slots[6])[0];
    assert.equal(first.item,lamp);
    assert.equal(first.slot,slots[6]);
  }
  assert.equal(list('Décor',slots[6])[0].item.kind,'fern');
  assert.equal(list('Furniture',slots[6]).length,31);
  assert.deepEqual(h,before);
});
test('a stored aquarium can be identified by its size, scenery and population',()=>{
  assert.equal(cartonNote({kind:'lamp',sealed:false}),'Reboxed · Lighting');
  assert.equal(cartonNote({kind:'bear',source:'Pixel Tide'}),'Sealed · Pixel Tide');
  assert.equal(cartonNote({kind:'tank'}),'Sealed · Furniture');
  assert.equal(cartonNote({kind:'tank',aquarium:{size:3,theme:2,fish:[{},{}]}}),'Panorama · Moon cove · 2 fish');
});
import {turntableRange,displayHeight} from '../src/bay/furniture-preview.js';
import {PRODUCTS,boxSize} from '../src/bay/catalogue.js';
test('furniture preview keeps the full turning footprint above the lighting controls on a small phone',()=>{
  const all=PRODUCTS.map(a=>({kind:a.id})).concat({kind:'tank',aquarium:{size:3}});
  for(const item of all){
    const {w,h,d}=boxSize(item);
    for(const [width,height,screen] of [[248,320,320],[480,390,390],[393,391,852]]){
      const f=screen*.5/Math.tan(17*Math.PI/180);
      for(const pitch of [-.159,.165,.28,.89,1.09]){
        const r=turntableRange(w,h,d,width,height,screen,pitch),c=Math.cos(pitch),s=Math.sin(pitch);
        // Every corner on both faces sweeps the same radius over a full turn.
        const radial=Math.hypot(w,d)*.5;
        for(let i=0;i<120;i++){
          const x=radial*Math.cos(i*Math.PI/60),z=radial*Math.sin(i*Math.PI/60);
          for(const y of [-h*.5,h*.5]){
            const depth=r-s*y-c*z;
            assert.ok(depth>0);
            assert.ok(Math.abs(x)*f/depth<=width*.5-12.99,item.kind+' width');
            assert.ok(Math.abs(y*c-z*s)*f/depth<=height*.5-54.99,item.kind+' height');
          }
        }
      }
    }
  }
});
test('wall fittings share the initial placement height and ornaments sit on the actual starter table',()=>{
  const table=PRODUCTS.find(({id})=>id==='table');
  for(const item of PRODUCTS){
    const base=displayHeight(item);
    if(item.type==='wall')assert.ok(Math.abs(base+item.h*.5-1.575)<1e-8);
    else assert.equal(base,item.type==='small'?table.h:0);
  }
});