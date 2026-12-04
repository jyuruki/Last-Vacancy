import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {ResidentRoster,localBody} from '../src/resident-roster.js';
import {chooseBody,prepareBestiary,authoredTemplate,clearBestiary} from '../src/bestiary.js';
import {MapSurvey} from '../src/map-survey.js';
import {savedLayout,standardSeed} from '../src/layout-book.js';
import {ProfileStore} from '../src/profile.js';
import {offerBuffs,takeBuff} from '../src/wave-draft.js';

test('all seven ordinary rosters use their own uniforms and all 15 local library bodies; specials remain shared',async t=>{
 const oldFetch=globalThis.fetch;
 globalThis.fetch=async url=>new Response(await readFile(new URL('../public/'+String(url).replace(/^\.\//,''),import.meta.url)));
 t.after(()=>{globalThis.fetch=oldFetch;clearBestiary();});
 let state=37;
 const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32);
 const bag=new ResidentRoster(random);
 for(const [vi,venue] of ['Motel','Ferry','Mall','Nature','Inbetween','Vertigo','TerminalZero'].entries()){
  clearBestiary();await prepareBestiary(venue);
  const count=[14,12,10,8,15,15,15][vi];
  const allowed=Array.from({length:15},(_,i)=>localBody(venue,i));
  const uniform=Array.from({length:count},(_,i)=>180+[0,14,26,36,0,0,0][vi]+i);
  const first=Array.from({length:count},()=>bag.draw(venue,false));
  assert.deepEqual(new Set(first),new Set(vi>=4?allowed:uniform));
  assert.notEqual(bag.draw(venue,false),first.at(-1));
  for(const id of [...(vi<4?uniform:[]),...allowed]){
   assert.ok(authoredTemplate('normal',2,{venue,residentId:id}),venue+' body '+id);
   assert.equal(chooseBody('stalker',2,{venue,residentId:id}).id,9);
   assert.equal(chooseBody('normal',2,{venue,residentId:id,mutations:['Volatile']}).id,14);
  }
 }
});
test('named layouts roundtrip through older saves, replaying the recorded version and facilities',()=>{
 const storage={getItem:()=>null,setItem(){}},p=new ProfileStore(storage);
 const layout=p.saveLayout({venue:'Mall',seed:'92',size:0,worldVersion:2,facilitySeed:0},'At the fountain');
 const restored=new ProfileStore(storage);restored.import(p.export());assert.deepEqual(restored.data.savedLayouts,[layout]);
 assert.equal(savedLayout({venue:'Motel',seed:'0'},'Original').worldVersion,1);
 assert.equal((Number(standardSeed('TerminalZero',2,124))>>>24),0x2c);
 assert.equal((Number(standardSeed('Mall',3,124))>>>22)&3,3);
});
test('draft offers three distinct powers and each round can grant only one',()=>{
 const choices=offerBuffs(()=>0);assert.equal(new Set(choices).size,3);
 const game={buffs:{},draftOffer:choices,weapons:[{reserve:4}],slot:0};
 assert.ok(takeBuff(game,'Reserves',12));assert.equal(game.weapons[0].reserve,31);
 assert.equal(takeBuff(game,'Fleet',12),false);
});
test('foot survey crosses parcel boundaries and remembers each station floor and the street separately',()=>{
 const survey=new MapSurvey({venue:'TerminalZero'}),hall={metroKind:'hall',level:1,zone:2};
 survey.observe({x:0,z:0},hall);assert.ok(survey.contains(hall,{x:4,z:0}));
 assert.ok(!survey.contains(hall,{x:60,z:20}));assert.ok(!survey.contains({...hall,level:2},{x:0,z:0}));
 survey.observe({x:0,z:0},{...hall,metroKind:'street'});assert.ok(!survey.contains(hall,{x:0,z:0}));
 survey.observe({x:0,z:0},hall);assert.ok(survey.contains(hall,{x:4,z:0}));
 survey.observe({x:500,z:0},hall,true);assert.ok(!survey.contains(hall,{x:500,z:0}));
});
