import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publicHome} from '../src/bay/net.js';
import {blank} from '../src/bay/save.js';
import {rollCatch,measurement,tankFor} from '../src/bay/fish-data.js';

test('only visible aquarium measurements and markings are shared, not catch keys or sell values',()=>{
  const {home}=blank(),fish=rollCatch('private-key',2,3),other=rollCatch('other-key',1,0);
  home.items.push({kind:'tank',id:'a',aquarium:{size:3,theme:1,layout:1,unlocked:3,light:true,fish:[fish]}});
  home.storage.push({kind:'tank',id:'b',aquarium:{size:1,theme:2,fish:[other]}});
  const first=publicHome(home),display=first.items[0].aquarium,c=display.fish[0];
  assert.equal(measurement(c),measurement(fish));assert.equal(c.mark,fish.mark);assert.equal(c.kind,fish.kind);
  assert.equal(c.price,undefined);assert.equal(display.unlocked,undefined);
  assert.ok(!JSON.stringify(first).includes('private-key'));assert.ok(!JSON.stringify(first).includes('other-key'));
  assert.equal(first.storage.length,0);
  home.items[0].aquarium.fish.unshift(other);
  assert.equal(publicHome(home).items[0].aquarium.fish[1].id,c.id);
  assert.equal(first.items[0].aquarium.fish.length,1);
});
test('a legacy cabinet remains viewable and private when packed',()=>{
  const {home}=blank(),fish=rollCatch('initial',0,0);
  home.tank.fish.push(fish);home.items.push({id:'legacy',kind:'tank'});
  const visible=publicHome(home);assert.ok(!JSON.stringify(visible).includes('initial'));
  assert.equal(tankFor(visible,visible.items[0]).fish[0].kind,fish.kind);
  home.items[0].kind='carton';home.items[0].contents='tank';assert.equal(publicHome(home).tank,undefined);
});

import {previewControls} from '../src/bay/studio.js';
test('a preview control activates once on release even after a drag suppresses native clicks',()=>{
  class Surface extends EventTarget{
    isConnected=true;
    closest(){return this;}
    clicks=0;
    click(){this.clicks++;}
    send(type,props={}){
      return this.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),
        {pointerType:'touch',isPrimary:true,pointerId:18,clientX:7,clientY:31},props));
    }
  }
  const s=new Surface();previewControls(s);
  s.send('pointerdown');assert.equal(s.send('touchstart'),false);
  s.send('pointerup',{clientX:11});assert.equal(s.clicks,1);
  assert.equal(s.send('click',{detail:1}),false);
  assert.ok(s.send('click',{detail:1,pointerType:'mouse'}));assert.ok(s.send('click',{detail:0}));
  for(const type of ['pointermove','lostpointercapture','pointercancel']){
    s.send('pointerdown');s.send(type,{clientY:51});s.send('pointerup');
  }
  s.send('pointerdown');s.send('pointerup',{clientX:51});
  s.send('pointerdown');s.isConnected=false;s.send('pointerup');
  assert.equal(s.clicks,1);
});