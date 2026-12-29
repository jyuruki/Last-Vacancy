import test from 'node:test';
import assert from 'node:assert/strict';
import {pages,atPlace,guideContext} from '../src/bay/guide-pages.js';
import {place} from '../src/bay/geography.js';

const game=(id='town',p=place.home,activity,focus)=>({world:{id},p,activity,focus});
test('Each field guide page has a unique title, short tips and routes to real entrances',()=>{
 assert.equal(new Set(pages.map(p=>p[0])).size,pages.length);
 assert.equal(new Set(pages.map(p=>p[1])).size,pages.length);
 for(const [key,label,ids,...tips] of pages){
   assert.ok(key&&label);assert.ok(tips.length>=2&&tips.length<=3,label);
   for(const id of ids){
     const p=place[id];assert.ok(p?.enter,id);assert.ok(atPlace(p.enter,id));
   }
   for(const [title,copy] of tips){
     assert.ok(title);
     for(const opt of [{southpaw:false,sprint:true},{southpaw:true,sprint:false}]){
       const text=typeof copy==='function'?copy(opt):copy;
       assert.ok(text.length<246&&text.length>18,key+' '+text.length);
     }
   }
 }
});
test('Choose the actual street entrance and the right side of the two doors',()=>{
 for(const [id,key] of Object.entries({home:'home',pizza:'pizza',arcade:'arcade',auto:'drive',hearth:'shop',court:'court',second:'craft',west:'shop',lamp:'craft',foundry:'craft',tide:'field',dock:'fish',fish:'fish'})){
   assert.equal(guideContext(game('town',place[id].enter)),key,id);
   assert.equal(guideContext(game('town',place[id])),key,id);
 }
 for(const [world,key] of [['foyer','foyer'],['survival','field'],['motel','field'],['practice','field'],['bell','bell'],['route:abbey','bell']]){
   assert.equal(guideContext(game(world)),key);
 }
 assert.equal(guideContext(game('town',place.regent)),'move');
});
test('Carrying a parcel, boarding the launch, cooking, racing or wearing goggles takes precedence over the shop',()=>{
 const here=(activity,focus)=>guideContext(game('town',place.home,activity,focus));
 for(const [activity,key] of [[{id:'place'},'parcel'],[{id:'pilot2',pier:true},'drone'],[{id:'42',pier:true},'pizza'],[{id:'architect'},'build'],
   [{id:'ride'},'drive'],[{id:'ride',race:{racer:()=>true}},'race'],[{id:'angler',onBoat:true},'boat'],[{id:'angler',onBoat:true,s:{phase:'cast'}},'fish'],
   [{id:'cedar'},'court'],[{id:'pixel'},'arcade'],[{id:'knight'},'bell']])assert.equal(here(activity),key);
 for(const [id,key] of Object.entries({radio:'friends',impossible:'foyer','parcel:17':'parcel',desk:'build',keyRack:'drive'}))assert.equal(here(null,{id}),key);
 assert.equal(here(null,{id:'item:7',edit:{kind:'tank'}}),'tank');
});

test('Terminal Zero has riding directions before a train arrives and throughout the trip',()=>{
  const plan={venue:'TerminalZero'};
  assert.equal(guideContext(game('survival',place.home,{plan})),'metro');
  assert.equal(guideContext(game('survival',place.home,{plan:{venue:'Motel'}})),'field');
  assert.equal(guideContext(game('motel',place.home,{plan})),'field');
});
