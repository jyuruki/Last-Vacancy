import test from 'node:test';
import assert from 'node:assert/strict';
import {FieldSurvey} from '../src/bay/field-survey.js';
import {surveyedFind,pinTarget,trackedHint} from '../src/bay/dispatch.js';

function stage(){
 const rooms=[0,1,2].map(id=>({id,x:0,y:id===2?4:0,z:0,level:id===2?1:0,opened:true}));
 const world={venue:'Mall',rooms,physics:{interiors:new Map()}};
 const survey=new FieldSurvey(world),p={x:0,y:0,z:0};survey.observe(p,rooms[0]);
 const o={type:'case',id:'cache/9',part:'quartz',pos:{x:0,y:0,z:-4},roomId:1};
 const b={type:'hunt',id:'cache/2',pos:{x:1,y:4,z:-2},roomId:2};
 const power={type:'power',id:'power',pos:{x:0,y:0,z:-7},roomId:0};
 const perk={type:'perk',id:'health',label:'Health',perkId:'Jug',pos:{x:1,y:0,z:2},roomId:0};
 const site={byId:new Map([o,power,perk].map(i=>[i.id,i])),spots:[o,b]};
 const local={position:p,yaw:0,survey,perks:new Set(),t:{}};
 return {r:{site,world,local},o,b,power,perk,survey,rooms,p};
}

test('a survey radius crossing a partition reveals no salvage in unvisited rooms',()=>{
 const {r,o,survey,rooms,p}=stage();
 const deck=survey.deck;
 assert.ok(survey.onDeck(deck,rooms[1],o.pos));assert.equal(surveyedFind(r,o),false);
 assert.equal(pinTarget(r,o.id,deck),undefined);
 survey.observe(p,rooms[1]);assert.equal(pinTarget(r,o.id,deck),o);
 rooms[1].opened=false;assert.equal(surveyedFind(r,o),false);
 rooms[1].opened=true;o.pos.x=92;assert.equal(surveyedFind(r,o),false);
});

test('on the correct deck a pin follows the material, suppresses duplicate interaction hints and expires on collection',()=>{
 const {r,o,b,survey,rooms,p}=stage();survey.observe(p,rooms[1]);
 const street=survey.deck;survey.observe({...p,y:4},rooms[2]);
 assert.equal(pinTarget(r,o.id,survey.deck),undefined);assert.equal(pinTarget(r,b.id,survey.deck),b);
 r.tracked=pinTarget(r,o.id,street);assert.match(trackedHint(r),/Quartz · Ahead · 4 m/);
 r.local.yaw=Math.PI;assert.match(trackedHint(r),/Behind/);
 r.site.facing=o;assert.equal(trackedHint(r),'');assert.equal(r.tracked,o);
 o.done=true;assert.equal(trackedHint(r),'');assert.equal(r.tracked,null);assert.equal(pinTarget(r,o.id,street),undefined);
});

test('switching on power or taking a perk resolves the same pin in the chart and during combat',()=>{
 const {r,power,perk,survey}=stage();
 for(const i of [power,perk]){
   r.tracked=pinTarget(r,i.id,survey.deck);assert.equal(r.tracked,i);assert.ok(trackedHint(r));
   if(i===power)r.local.power=true;else r.local.perks.add('Jug');
   assert.equal(trackedHint(r),'');assert.equal(pinTarget(r,i.id,survey.deck),undefined);
 }
 assert.equal(pinTarget(r,'missing',survey.deck),undefined);
});
