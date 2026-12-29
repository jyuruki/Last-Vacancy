import {test} from 'node:test';
import assert from 'node:assert/strict';
import {car} from '../src/bay/driving.js';
import {RaceDirector} from '../src/bay/race-director.js';
import {Trace,courses,entrant} from '../src/bay/rally.js';

function grid(size=2){
  const receipts=[],grant={};
  const net={handle(){},on(){},grant(k,f){grant[k]=f;},pay(id,key,result){receipts.push({id,key,...result});}};
  const g={s:{id:'a',garage:{bests:{},ghosts:{}},stats:{}},elapsed:1,sound:{play(){},vibrate(){}},net};
  const cars=new Map(),entries=[];
  for(const id of 'abcd'.slice(0,size)){
    const c=car('car'+id,'pippin',{x:0,z:0,yaw:0});cars.set(c.id,c);
    c.driver=id;entries.push(entrant(id,id,c));
  }
  const race=new RaceDirector({g,byId:id=>cars.get(id)});
  const r=race.run={id:'bay',owner:'a',shared:true,entries,course:'sprint',state:'go',time:59,size};
  const finish=(index,at,penalty=0)=>{
    r.time=at+.005;
    Object.assign(entries[index],{n:courses.sprint.gates.length,splits:[12,31,at+penalty],finish:at+penalty,penalty});
    race.settle();
  };
  return {race,r,g,cars,entries,grant,receipts,finish};
}
test('adjusted sprint places cannot pay first twice, even with four drivers and repeated settlement',()=>{
  const {race,r,entries,receipts,finish}=grid(4);
  finish(0,60,4);finish(1,60.5,2);
  assert.equal(receipts.length,0);
  finish(2,60.8);
  assert.equal(receipts.length,1);
  assert.equal(receipts[0].id,'c');
  finish(3,61.033,2);
  assert.equal(r.state,'done');
  for(let i=0;i<50;i++)race.settle();
  assert.deepEqual(entries.map(e=>e.rank),[4,2,1,3]);
  assert.deepEqual(entries.map(e=>e.cash),[28,38,44,34]);
  assert.deepEqual(receipts.map(e=>e.id),['c','b','d','a']);
  assert.equal(new Set(receipts.map(e=>e.key)).size,4);
});
test('clock ends a provisional place even with a second driver still on course',()=>{
  const {race,r,entries,receipts,finish}=grid();
  finish(0,61,2);assert.equal(receipts.length,0);
  r.time=62.99;race.tick(1/60);
  assert.equal(receipts.length,1);assert.equal(r.state,'go');
  finish(1,64);
  assert.deepEqual(entries.map(e=>e.rank),[1,2]);assert.equal(receipts.length,2);
});
test('tied corrected times prefer earlier physical arrival, then original grid slot',()=>{
  // Model two simultaneous line crossings within the same tick.
  const b=grid(3);b.entries[2].penalty=2;
  for(const e of b.entries)e.finish=60;
  b.race.settle();
  assert.deepEqual(b.receipts.map(r=>r.id),['c','a','b']);
});
test('last rival leaving settles the remaining prize and a mirrored run can never dispatch a payment',()=>{
  const {race,r,receipts,finish}=grid();
  finish(0,61,2);
  race.withdraw('b');race.withdraw('b');
  assert.equal(r.state,'done');assert.equal(receipts.length,1);assert.equal(receipts[0].cash,44);
  const other=grid();other.race.read(structuredClone(r));
  other.race.run.entries[0].settled=false;
  other.race.settle();other.race.withdraw('b');
  assert.deepEqual(other.receipts,[]);
});
test('a finisher can leave the car while the best lap waits for a receipt, without putting a trace on the wire',()=>{
  const {race,grant,receipts,finish,g,cars,r}=grid();
  const c=cars.get('cara');r.time=0;race.observe(c);
  for(let t=1;t<=65;t++){
    r.time=t;c.x=t;race.observe(c);
  }
  finish(0,60,2);
  race.observe(c);
  assert.ok(race.finishes.size===1);
  race.clear();
  assert.doesNotMatch(JSON.stringify(race.frame()),/tape|ghost|bytes/);
  finish(1,61);
  const record=receipts.find(v=>v.id==='a');
  assert.equal(record.cash,38);
  grant.race(g.s,record);
  assert.equal(g.s.garage.bests['sprint-pippin'].time,62);
  assert.equal(new Trace(g.s.garage.ghosts['sprint-pippin'].data).n,621);
  assert.equal(race.finishes.size,0);
});

test('returning to a paid car keeps the original splits and never fabricates another replay',()=>{
  const {race,r,g,cars,entries,finish,receipts,grant}=grid(2);
  const c=cars.get('cara'),prev={time:66,branch:'ridge',splits:[14,35,66]};
  g.s.garage.bests['sprint-pippin']=prev;
  r.time=0;race.observe(c);r.time=30;race.observe(c);
  finish(0,62);race.observe(c);
  grant.race(g.s,receipts[0]);race.clear();
  assert.equal(g.s.garage.bests['sprint-pippin'].time,62);
  assert.equal(race.finishes.size,0);
  race.observe(c);
  assert.equal(race.local,null);assert.equal(race.finishes.size,0);
  assert.deepEqual(race.personalResult(entries[0]).prev,prev);
  const passenger=cars.get('carb');
  race.observe(passenger);
  assert.equal(race.local.record,false);assert.equal(race.local.tape,null);
  assert.equal(race.personalResult(entries[1]),null);
  assert.equal(race.personalResult(entries[0]).prev.time,66);
  assert.doesNotMatch(JSON.stringify(race.frame()),/ghost|attempt|prev|tape/);
  r.id='next';assert.equal(race.personalResult(entries[0]),null);
});
