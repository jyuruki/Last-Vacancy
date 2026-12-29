import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,migrate,recover,pack} from '../src/bay/save.js';
import {models,paints,rims} from '../src/bay/driving.js';
import {Trace,courses,raceKey,saveTime} from '../src/bay/rally.js';

function garage(){
  const p=blank(),g=p.garage;g.active='pippin';
  for(const type of Object.keys(models)){
    g.keys[type]={paint:6,rim:2};
    for(const course of Object.keys(courses)){
      const key=raceKey(course,type),line=new Trace();
      line.add({x:1,y:.03,z:2,yaw:.31},0);line.add({x:3,y:.03,z:4,yaw:.38},43.41);
      saveTime(p,{type,course,time:43.41,splits:[8.65,22.3,43.41],branch:'narrows'});
      g.ghosts[key]={time:43.41,data:line.encode(43.41)};
    }
  }
  return p;
}
test('three bought vehicles and their two best runs each survive a household round trip',()=>{
  const p=garage(),g=migrate(p).garage;
  assert.deepEqual(g,p.garage);
  assert.equal(Object.keys(g.ghosts).length,6);
  for(const replay of Object.values(g.ghosts))assert.equal(new Trace(replay.data).at(43.4).x,3);
});
test('bad optional replay data never clears the key, race time, other courses or wallet',()=>{
  const p=garage(),key='sprint-pippin';
  for(const bad of [null,{}, {time:44,data:p.garage.ghosts[key].data},{time:43.41,data:'Q+A#'},
    {time:43.41,data:'AQ=='},{time:43.41,data:btoa('12345678')},{time:43.41,data:'Z'.repeat(65000)}]){
    const altered=structuredClone(p);altered.garage.ghosts[key]=bad;
    const next=migrate(altered);
    assert.equal(next.cash,p.cash);assert.equal(next.garage.active,'pippin');
    assert.deepEqual(next.garage.keys,p.garage.keys);assert.deepEqual(next.garage.bests,p.garage.bests);
    assert.equal(next.garage.ghosts[key],undefined);assert.equal(Object.keys(next.garage.ghosts).length,5);
    assert.deepEqual(next,migrate(next));
  }
});
test('legacy paint, wheel, split and time formats stay drivable without inventing any keys',()=>{
  const p=garage();delete p.garage.keys.pippin;
  p.garage.keys.finch={paint:400,rim:-1,driver:'old',x:-7};
  p.garage.keys.breaker=true;
  p.garage.bests['sprint-finch'].splits=[12,8,NaN];p.garage.bests['circuit-breaker']=64.13;
  const g=migrate(p).garage;assert.equal(g.active,'');assert.equal(g.keys.pippin,undefined);
  for(const v of Object.values(g.keys)){
    assert.ok(paints[v.paint]&&rims[v.rim]);assert.deepEqual(Object.keys(v).sort(),['paint','rim']);
  }
  assert.deepEqual(g.bests['sprint-finch'].splits,[]);assert.equal(g.bests['circuit-breaker'].time,64.13);
  assert.equal(g.ghosts['circuit-breaker'],undefined);
});
test('a broken ownership record selects the other bank instead of starting without paid vehicles',()=>{
  const p=garage(),safe=pack(p,12);
  for(const value of [null,[],{keys:null},{keys:{pippin:null}},{keys:{unknown:{}}},{bests:[]} ]){
    const damaged=pack({...p,garage:value},13);
    const q=recover([damaged,safe]);assert.equal(q.rev,12);
    assert.ok(q.recovered);assert.deepEqual(q.data.garage,p.garage);
  }
});