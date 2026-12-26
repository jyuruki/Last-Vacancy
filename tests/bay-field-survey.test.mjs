import test from 'node:test';
import assert from 'node:assert/strict';
import {deckAt,FieldSurvey,deckList,mapFit,surveyed,zoomAt} from '../src/bay/field-survey.js';

const world=venue=>({venue,rooms:[],physics:{interiors:new Map()}});
const room=(w,y,metroKind=null)=>{
  const r={id:w.rooms.length,x:0,y,z:0,level:w.rooms.length,metroKind};w.rooms.push(r);return r;
};
test('Timberline heights record actual trail elevation on one chart',()=>{
  const w=world('Nature'),s=new FieldSurvey(w);
  for(let i=0;i<21;i++){
    const p={x:20*i,y:2.5*i,z:1};
    s.observe(p,room(w,p.y));
  }
  assert.equal(s.decks.size,1);
  assert.equal(s.deck?.key,'reserve');assert.equal(s.deck?.last.y,50);
  assert.ok(surveyed(s.current,{x:0,z:0}));assert.ok(!surveyed(s.current,{x:15,z:310}));
  assert.equal(s.deck.track.length,21);
  const before=s.deck.revision;
  s.observe({x:360,y:118,z:344},w.rooms[20],true);assert.equal(s.deck.revision,before);
});
test('the loft and lower floor of one room have independent footprints, marker visibility and trail histories',()=>{
  const w=world('Motel'),r=room(w,0),s=new FieldSurvey(w);
  w.physics.interiors.set(r.id,{platforms:[{min:{y:2.95}}]});
  const lower={x:0,y:0,z:0},upper={x:0,y:2.95,z:0};
  s.observe(lower,r);const ground=s.deck;
  s.observe(upper,r);const loft=s.deck;
  assert.notEqual(ground,loft);
  assert.equal(deckList(s)[1],loft);
  assert.equal(s.onDeck(ground,r,lower),true);assert.equal(s.onDeck(ground,r,upper),false);
  assert.equal(s.onDeck(loft,r,upper),true);assert.equal(s.onDeck(loft,r,lower),false);
  assert.ok(!s.onDeck(ground,r,{...lower,z:27}));
  s.observe(lower,r);assert.equal(s.deck,ground);assert.equal(ground.track.length,1);
});
test('terminal underpass, platform, hall, street and upstairs rooms are isolated across transit',()=>{
 const w=world('TerminalZero'),platform=room(w,-20.6,'platform'),hall=room(w,0,'hall'),street=room(w,15,'street'),shop=room(w,18.8,'shop');
 w.physics.interiors.set(0,{islandUnderpass:true});const s=new FieldSurvey(w);
 for(const r of [platform,hall,street,shop])s.observe({...r},r);
 s.observe({x:0,y:-25.32,z:0},platform);
 const labels=deckList(s).map(q=>q.name);
 assert.deepEqual(labels,['Underpass','Lower platform','Concourse','Street','Shop floor 2']);
 const prev=s.current;
 s.observe({x:224,y:-20,z:-59},platform,true);
 assert.equal(s.current,prev);assert.ok(!surveyed(prev,{x:224,z:-59}));
 s.observe({x:254,y:-20.6,z:0},platform);
 assert.equal(s.deck.name,'Lower platform');assert.ok(!surveyed(s.current,{x:224,z:-59}));
 assert.equal(deckAt(w,shop,shop).name,'Shop floor 2');
});
test('map fit includes both edges of a large city and pinch zoom holds the point under the fingers',()=>{
 const chart={minX:-1200,minZ:-1050,maxX:639,maxZ:986};
 const v=mapFit(chart,632,192);
 assert.ok((chart.maxX-chart.minX)*v.k<=632&&(chart.maxZ-chart.minZ)*v.k<=192);
 const p={x:v.x+81/v.k,z:v.z-22/v.k};
 zoomAt(v,1.6,81,-22);
 assert.ok(Math.abs(p.x-v.x-81/v.k)<1e-6);assert.ok(Math.abs(p.z-v.z+22/v.k)<1e-6);
});
