import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,migrate,recover,pack,unpack,startClothes} from '../src/bay/save.js';
import {clothes,publicLook,facePreset,starterCloset} from '../src/bay/wardrobe.js';
import {poseData} from '../src/bay/net.js';

test('every cut, accessory, build and starting point can reopen with four clothing-only slots',()=>{
  for(let preset=0;preset<6;preset++){
    const p=blank();Object.assign(p.body,facePreset(preset),{build:preset%3});
    p.closet=clothes.map(i=>i.id);
    for(const item of clothes){
      p.clothes[item.slot]=item.id;
      p.outfits.push({...p.clothes,closet:p.closet,body:p.body});
      if(p.outfits.length>4)p.outfits.shift();
      const copy=unpack(pack(p,7));
      assert.deepEqual(copy.body,p.body);assert.deepEqual(copy.clothes,p.clothes);
      assert.equal(copy.outfits.length,p.outfits.length);
      assert.equal(copy.outfits.at(-1)[item.slot],item.id);
      assert.ok(copy.outfits.every(o=>o.closet===undefined&&o.body===undefined));
      const data=poseData({s:copy,p:{phase:0},world:{id:'town'}});
      assert.deepEqual(data.look,{body:copy.body,clothes:copy.clothes});
      assert.ok(!JSON.stringify(data).includes('closet'));
    }
  }
});
test('a legacy wardrobe can recover clothing evidenced by an old outfit, including sparse slots',()=>{
  const p=blank();p.schema=2;delete p.closet;p.clothes.wrist='watch';
  p.outfits=[null,{shoes:'boots'},null,{top:'knit'}];
  const restored=migrate(p);
  assert.deepEqual(restored.closet,[...starterCloset,'watch','boots','knit']);
  assert.equal(restored.outfits[0],null);assert.equal(restored.outfits[1].shoes,'boots');
  assert.equal(restored.outfits[3].top,'knit');
  assert.equal(p.closet,undefined);
});
test('bad local appearance selects the preceding validated bank and invalid visitor values stay out of the rig',()=>{
  const p=blank(),old=pack(p,49);
  for(const bad of [{name:null},{body:{jaw:'1'}},{body:{hair:14}},{body:{dye:1.2}},
    {closet:false},{closet:[['knit']]},{outfits:[0]},{outfits:[{shoes:'jacket'}]},
    {clothes:{top:'storm'}},{clothes:{wrist:'watch'}},{outfits:{}}]){
    const newer=pack({...p,...bad,cash:600},50);
    const recovered=recover([newer,old]);assert.ok(recovered.recovered,JSON.stringify(bad));
    assert.equal(recovered.data.cash,95);assert.deepEqual(recovered.data.body,p.body);
  }
  const look=publicLook({hair:700,nose:'2',freckles:false,eyes:Infinity,closet:[]},
    {top:['knit'],face:'watch',wrist:'round',shoes:{shoes:'boots'},bottom:'over',other:{wardrobe:1}});
  assert.equal(look.body.hair,8);assert.equal(look.body.nose,1);assert.equal(look.body.freckles,false);
  assert.equal(look.body.closet,undefined);assert.deepEqual(look.clothes,startClothes);
});
