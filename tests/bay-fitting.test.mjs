import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {blank} from '../src/bay/save.js';
import {outfitCopy,clothes,garment,longSleeves,displayGarment,slots} from '../src/bay/people.js';
import {publicLook} from '../src/bay/net.js';
import {homePreview} from '../src/bay/studio.js';
import {finishes} from '../src/bay/catalogue.js';
import {lampStyles} from '../src/bay/survey.js';
import {dispose} from '../src/bay/kit.js';

function sizeOf(id){
  const g=displayGarment(null,garment[id]);
  const size=new T.Box3().setFromObject(g,true).getSize(new T.Vector3());
  dispose(g);return size;
}

test('Every garment appears in the correct slot and only that clothing reaches another player',()=>{
  const p=blank();
  assert.equal(clothes.length,21);
  for(const item of clothes){
    const local={...p.clothes,[item.slot]:item.id,closet:['watch','cargo'],body:{skin:5},cash:85};
    const copy=outfitCopy(local);
    assert.deepEqual(Object.keys(copy),Object.keys(slots));
    assert.equal(copy[item.slot],item.id);
    const shared=publicLook(p.body,local);
    assert.deepEqual(shared.clothes,copy);assert.equal(shared.closet,undefined);
    assert.equal(shared.body.skin,p.body.skin);
    assert.ok(sizeOf(item.id).length()>.09);
  }
  assert.deepEqual(outfitCopy({top:'jeans',shoes:'hoodie',bottom:'round',outer:'deck',face:'watch',wrist:'cargo'}),p.clothes);
});

test('Sleeves, shorts, cargo pockets, boots and watch retain distinct geometry on the rack',()=>{
  for(const top of ['knit','sage']){
    assert.ok(longSleeves({top}));assert.ok(sizeOf(top).y>sizeOf('salt').y+.018);
  }
  assert.equal(longSleeves({top:'stripe'}),false);
  assert.ok(longSleeves({top:'stripe',outer:'hoodie'}));
  assert.ok(sizeOf('cargo').x>sizeOf('jeans').x);
  assert.ok(sizeOf('jeans').y>sizeOf('shorts').y+.28);
  assert.ok(sizeOf('boots').y>sizeOf('deck').y);
  assert.ok(sizeOf('watch').y>sizeOf('cord').y);
});

test('My home mode samples the living area, including lamp power and room finish overrides',()=>{
  const {home}=blank();
  assert.deepEqual(homePreview(home),{wall:finishes.paint.linen[1],floor:finishes.floor.honey[1],lamp:lampStyles.warm});
  home.styles=[{x:-3.5,y:.04,z:3.4,paint:'rose',floor:'walnut',light:'off'},{x:-4.4,y:.04,z:-2.15,light:'cool'}];
  const copy=structuredClone(home);
  assert.deepEqual(homePreview(home),{wall:finishes.paint.rose[1],floor:finishes.floor.walnut[1],lamp:lampStyles.off});
  assert.deepEqual(home,copy);
});
