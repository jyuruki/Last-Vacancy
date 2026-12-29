import test from 'node:test';
import assert from 'node:assert/strict';
import {saveSweep,sprintResult,sprintTime,sprintList,validSprints} from '../src/bay/plate-best.js';
import {plateReadout} from '../src/bay/plate-board.js';

test('a career keeps one fastest verified sweep per weapon and breaks ties on precision',()=>{
  const stats={};
  const run=(t,n=14,k=8)=>sprintResult('Pistol','town',t,n,k);
  assert.equal(saveSweep(stats,run(12.3542)),true);
  assert.equal(sprintTime(stats.sprints.Pistol),'12.35 s');
  assert.equal(saveSweep(stats,run(13,12,12)),false);
  assert.equal(saveSweep(stats,run(12.354,13,8)),true);
  assert.equal(saveSweep(stats,run(12.354,15,10)),true);
  assert.equal(saveSweep(stats,run(12.354,12,8)),false);
  assert.equal(saveSweep(stats,run(9.263,12,10)),true);
  assert.equal(saveSweep(stats,run(9.263,12,10)),false);
  assert.ok(saveSweep(stats,sprintResult('Burst','motel',8.633,24,5)));
  assert.deepEqual(sprintList(stats).map(o=>o.key),['Burst','Pistol']);
  assert.equal(stats.sprints.Pistol.ms,9263);
  assert.ok(validSprints(stats.sprints));
});

test('previous households without records remain valid while corrupt result tables fail validation',()=>{
  const r=sprintResult('Pistol','town',5,12,12);
  assert.ok(validSprints(undefined));assert.ok(validSprints({}));
  for(const bad of [[],null,{Burst:r},{Pistol:null},{Pistol:[r]}])assert.ok(!validSprints(bad));
  for(const bad of [{key:'constructor'},{ms:Infinity},{ms:0},{ms:30001},{ms:-4},{space:'bell'},{shots:11},{inner:13},{inner:.5}]){
    assert.ok(!validSprints({Pistol:{...r,...bad}}));assert.ok(!saveSweep({},{...r,...bad}));
  }
});

test('readout counts down from first contact, then freezes the finish or shows timeout',()=>{
  assert.equal(plateReadout(),null);
  const row={name:'Wren',hits:0,elapsed:null};
  assert.equal(plateReadout(row).time,'Ready');
  row.hits=1;row.elapsed=.34;assert.equal(plateReadout(row).time,'30 s');
  row.elapsed=30.7;assert.equal(plateReadout(row).time,'0 s');
  row.hits=12;row.elapsed=16.841;
  assert.deepEqual(plateReadout(row),{time:'16.84 s',name:'Wren',score:'12 / 12',clean:true});
});
