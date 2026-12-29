import test from 'node:test';
import assert from 'node:assert/strict';
import {Space} from '../src/bay/space.js';
import {hostArrival,holdPassage} from '../src/bay/passage.js';
import {hinges,receiveHinges} from '../src/bay/hinge.js';

function prepare(){
  const players=[];
  const g={elapsed:74,p:{x:0,y:0,z:4},sound:{play(){}},people:k=>players.filter(p=>p.space===k)};
  const front=g.world=new Space(g,'town'),far=new Space(g,'foyer');
  g.travel={spaces:new Map([['town',front],['foyer',far]])};
  g.prepareDoor=d=>{d.dest=g.travel.spaces.get(d.portal);d.ready=true;};
  const a=front.door('exit',0,.04,-6,0,{portal:'foyer',exit:{x:0,y:0,z:5.75,dir:0}});
  const b=far.door('entry',0,0,5.75,Math.PI,{portal:'town',exit:{x:0,y:.04,z:-6,dir:Math.PI}});
  a.set(true,1);
  const run=t=>{for(let i=0;i<t;i++){a.tick(1/60);b.tick(1/60);}};
  run(42);
  const before={x:.12,y:.04,z:-5.85,space:'town'},after={x:.12,y:0,z:5.724,space:'foyer'};
  return {g,players,a,b,front,far,before,after,run,free:()=>{front.free();far.free();}};
}
test('a visitor crossing first holds both doorways, with either side keeping the route open for the next person',()=>{
  const {g,players,a,b,before,after,run,free}=prepare();
  assert.equal(hostArrival(g,before,after),b);
  assert.ok(b.ready&&b.open&&b.t===1&&b.preview);
  players.push(before,after);run(330);assert.ok(a.open&&b.open);
  players.shift();run(385);assert.ok(a.open&&b.open);
  players.pop();run(269);assert.ok(a.open&&b.open);
  run(79);assert.ok(!a.open&&!b.open&&!a.preview&&!b.preview);free();
});
test('changing rooms elsewhere, going away and a locked threshold cannot open a return remotely',()=>{
  const {g,a,b,before,after,free}=prepare();
  for(const [from,to] of [[{z:-2},{}],[{away:true},{}],[{z:-7},{}],[{x:3},{}],[{},{y:2.9}],[{},{x:3}],[{},{z:7}],[{},{space:'motel'}]]){
    assert.equal(hostArrival(g,{...before,...from},{...after,...to}),undefined);
    assert.equal(b.open,false);
  }
  b.locked=()=>true;assert.equal(hostArrival(g,before,after),undefined);
  b.locked=null;a.set(false);assert.equal(hostArrival(g,before,after),undefined);free();
});
test('a stale pre-arrival sample cannot slam the door, then authority resumes on acknowledgement or timeout',()=>{
  const {g,front,a,b,far,free}=prepare();
  g.net={guest:true};g.world=far;
  const early=hinges(g.travel.spaces);
  holdPassage(g,front,a,true);
  receiveHinges(g,early);assert.equal(b.t,1);assert.equal(b.open,true);
  receiveHinges(g,hinges(g.travel.spaces));assert.equal(b.arriving,0);
  receiveHinges(g,early);assert.ok(!b.open&&!b.preview);
  holdPassage(g,front,a,true);g.elapsed+=.86;receiveHinges(g,early);
  assert.ok(!b.open&&!b.preview&&!b.wall.disabled);
  holdPassage(g,front,a,true);b.locked=()=>true;receiveHinges(g,early);assert.ok(!b.open);
  free();
});

test('only a visible adjacent world can present a guest, from the front of the open frame',async()=>{
  const {actorWindow}=await import('../src/bay/passage.js');
  const {g,a,after,far,before,free}=prepare();
  g.p=before;
  const friend={...after,look:{hair:3,top:'polo'}};
  assert.equal(actorWindow(g,friend),a);
  for(const extra of [{space:'practice'},{z:6.4},{x:24},{y:-9},{look:null},{away:true}]){
    assert.equal(actorWindow(g,{...friend,...extra}),undefined);
  }
  far.private=true;assert.equal(actorWindow(g,friend),undefined);far.private=false;
  g.p={...before,z:-6.3};assert.equal(actorWindow(g,friend),undefined);g.p=before;
  a.hide();assert.equal(actorWindow(g,friend),undefined);free();
});
test('a Foyer observer sees the knight and weapon but receives no loadout stats, health, rewards or route information',async()=>{
  const {visibleKnights}=await import('../src/bay/bell.js');
  const h={id:'p',look:[[1,3],[2,0],[17,4],[26,5],[31,2]],slot:2,action:'attack',swing:1,progress:.648,hp:88,max:210,carry:true,
    coins:7,panes:4,stamina:32,flasks:3,unseen:{blade:'mine'},p:{space:'bell'}};
  const projected=visibleKnights({time:174,heroes:[h],foes:[{}],shots:[{}],hazards:[{}],states:{watch:1}});
  const copy=JSON.parse(JSON.stringify(projected));
  assert.deepEqual(copy.heroes,[{id:'p',look:[[],[],[17,4],[],[31,2]],slot:2,action:'attack',swing:1,progress:.648}]);
  assert.deepEqual(copy.foes,[]);assert.deepEqual(copy.states,{});
  assert.equal(h.hp,88);
});
