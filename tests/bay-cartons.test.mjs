import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {heldCarton,gripCarton,parcelGuide} from '../src/bay/cartons.js';
import {inCarton,unpacked,boxSize,product,placedRecord,garageRecord,cartonScale,PRODUCTS} from '../src/bay/catalogue.js';
import {dispose} from '../src/bay/kit.js';
import {blank,pack,unpack} from '../src/bay/save.js';
import {refitHome} from '../src/bay/construction.js';
import {validateLayout} from '../src/bay/plan.js';
import {buy} from '../src/bay/economy.js';

test('Both palm centres stay outside the side faces of the same box across pitches, stairs and running',()=>{
  const rig=new T.Group(),box=heldCarton(rig);
  for(const pitch of [1.22,.1,-.45,-.72,-1.3])for(const walk of [0,.77,1])for(let i=0;i<20;i++){
    const hands=gripCarton(box,{pitch,walk,phase:i*.28},1/30);
    const extent=new T.Box3().setFromObject(box);
    const [a,b]=hands;
    assert.ok(Math.abs(a[0]-extent.min.x+.031)<.009);
    assert.ok(Math.abs(b[0]-extent.max.x-.031)<.009);
    for(const palm of hands){
      assert.ok(Math.abs(palm[1]-box.position.y-.31*cartonScale)<.004);
      assert.ok(Math.abs(palm[2]-box.position.z)<.03);
    }
    assert.ok(extent.min.z>.132);
  }
  dispose(box);assert.equal(rig.children.length,0);
});

test('The drop preview contains lines only and clearly follows placement validity',()=>{
  const parent=new T.Group(),tint={color:new T.Color('green')};
  const v=parcelGuide(parent,{id:'1',kind:'carton',contents:'vase'},null,tint);
  assert.equal(v.children.length,1);assert.ok(v.children[0].isLineSegments);
  assert.ok(v.children[0].geometry.attributes.position.count>12);
  tint.color.set('red');assert.equal(v.children[0].material.color.getHexString(),'ff0000');
  dispose(v);assert.equal(parent.children.length,0);
});

test('Every piece can wait unopened through a reload, including a saved aquarium or a wall restoration',()=>{
  for(const {id} of PRODUCTS){
    const p=blank(),original={kind:id,id:'purchase',sealed:true,source:'shop'};
    if(id==='tank')original.aquarium={theme:2,size:1,fish:[]};
    const carton={...inCarton(original),x:-4,y:.04,z:3.5,rot:Math.PI/2};
    p.home.items.push(carton);
    assert.equal(validateLayout(p.home),'');
    const {w,d,h}=boxSize(carton);assert.equal(w,product.carton.d);assert.equal(d,product.carton.w);assert.equal(h,product.carton.h);
    const restored=unpack(pack(p,15));
    assert.equal(refitHome(restored),null);
    const placed=restored.home.items[0];
    assert.deepEqual(placed,carton);assert.deepEqual(garageRecord(placed),original);
    const out=unpacked(placed);
    assert.equal(out.kind,id);assert.equal(out.id,original.id);assert.ok(!('contents' in out));
    assert.equal(garageRecord(out).sealed,false);
  }
});

test('A carton cannot be bought empty or placed in a doorway. Save repairs retain the actual sealed item',()=>{
  const p=blank();
  assert.equal(buy(p,[{kind:'home',sku:'carton',price:1}]),'Invalid item');
  const original={kind:'table',id:'test-table',sealed:true};
  p.home.items=[{...inCarton(original),x:0,y:.04,z:5.94,rot:0}];
  assert.match(validateLayout(p.home),/Carton/);
  const repair=refitHome(p);assert.equal(repair.packed,1);
  assert.deepEqual(p.home.storage.at(-1),original);assert.equal(p.home.items.length,0);
});

test('Only unpacking breaks a purchase seal, immediately and in an older placed save',()=>{
 for(const {id} of PRODUCTS){
   const s=blank(),gift={id:'boxed',kind:id,sealed:true},preview={...gift,x:-3,z:3,y:.04,rot:0};
   const carton=placedRecord(inCarton(preview)),piece=placedRecord(preview);
   assert.equal(piece.sealed,false);
   assert.equal(placedRecord(unpacked(carton)).sealed,false);
   assert.equal(carton.sealed,true);assert.equal(garageRecord(carton).sealed,true);
   assert.equal(preview.sealed,true);assert.equal(gift.sealed,true);
   s.home.storage.push({...gift,id:'pending'});
   s.home.items.push(preview,{...carton,id:'waiting'});
   const next=unpack(pack(s,16)).home;
   assert.equal(next.items[0].sealed,false);assert.equal(next.items[1].sealed,true);
   assert.equal(next.storage.at(-1).sealed,true);
 }
});
