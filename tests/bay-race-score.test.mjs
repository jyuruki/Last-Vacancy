import {test} from 'node:test';
import assert from 'node:assert/strict';
import {courses} from '../src/bay/rally.js';
import {difference,routeName,sectorRows,splitTime} from '../src/bay/race-score.js';

test('the time through a sector and the difference at its gate compare independently',()=>{
  const now={splits:[23,37,65]},last={splits:[21,36,66]};
  const rows=sectorRows(courses.sprint,now,last);
  assert.deepEqual(rows.map(r=>r.end),[13,34,46]);
  assert.deepEqual(rows.map(r=>[r.duration,r.delta,r.cumulative]),[[23,2,2],[14,-1,1],[28,-2,-1]]);
  assert.equal(splitTime(14,15),'−1.00');
  assert.equal(splitTime(37,36),'+1.00');
  assert.equal(splitTime(65),'1:05.00');
  assert.equal(splitTime(.210000001,.21),'±0.00');
  assert.equal(difference(.001),'+0.001');
  assert.equal(difference(-.008),'−0.008');
});
test('older records keep their time while missing sectors and routes stay absent',()=>{
  assert.deepEqual(sectorRows(courses.sprint,{time:65},null),[]);
  assert.equal(routeName(''),'');assert.equal(routeName('old road'),'');
  assert.equal(routeName('ridge'),'Kite Ridge');assert.equal(routeName('narrows'),'Narrows');
  const run={time:100,splits:[15,34,57,76,89,100]};
  const partial={time:110,splits:[16,38]};
  const rows=sectorRows(courses.circuit,run,partial);
  assert.deepEqual(rows.map(r=>r.end),[14,37,54,73,90,102]);
  assert.deepEqual(rows.map(r=>r.delta),[-1,-3,null,null,null,null]);
  assert.equal(rows.reduce((n,r)=>n+r.duration,0),100);
  assert.equal(sectorRows(courses.circuit,partial,run).length,2);
});
