import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,BoxGeometry,Mesh,MeshBasicMaterial} from 'three';
import {blocksAim,protectSightline,Party} from '../src/bay/net.js';
import {Person} from '../src/bay/people.js';
import {cancelWaiting,tripForPeer} from '../src/bay/motel.js';

test('a close teammate fades only if the ray passes through the body at this stance',()=>{
  const p={x:1,y:5,z:-3,yaw:Math.PI/2,eye:1.706,pitch:0},o={x:3,y:5,z:-3};
  assert.ok(blocksAim(p,o));
  assert.ok(!blocksAim(p,o,true));
  assert.ok(blocksAim({...p,pitch:-.18},o,true));
  for(const off of [{x:.5},{x:5},{z:-4},{y:1.5}])assert.ok(!blocksAim(p,{...o,...off}));
  assert.ok(!blocksAim({...p,pitch:.38},o));
});
test('co-op equipment stays visible for a greeting and fades to reveal a hostile approach',()=>{
  const p={x:1,y:0,z:1,yaw:0,eye:1.5,pitch:0},mate={x:1,y:0,z:-1};
  const r={local:{shotAt:-5},time:5,director:{enemies:[]}};
  const faded=()=>protectSightline(r,p,mate);
  assert.equal(faded(),false);
  for(const state of ['ads','triggered','priming']){r[state]=true;assert.equal(faded(),true);r[state]=false;}
  r.local.shotAt=4.95;assert.equal(faded(),true);r.time+=1;
  const e={position:{x:1,y:0,z:-5},alive:true,convertedUntil:9};
  r.director.enemies.push(e);assert.equal(faded(),false);
  r.time=11;assert.equal(faded(),true);
  e.position.y=5;assert.equal(faded(),false);
  e.position.y=0;e.position.x=-5;assert.equal(faded(),false);
  mate.z=.27;assert.equal(faded(),true);
  r.local.transit={riding:true};assert.equal(faded(),false);
});
test('restoring the rig after a pass through the sights keeps other players’ fabrics intact',()=>{
  const actor=Object.assign(Object.create(Person.prototype),{rig:new Group()});
  const mat=new MeshBasicMaterial(),a=new Mesh(new BoxGeometry(),mat),b=a.clone(),c=a.clone();
  actor.rig.add(a,b);actor.silhouette(true,.016);
  assert.notEqual(a.material,mat);
  assert.equal(b.material,a.material);
  assert.equal(c.material.opacity,1);
  let freed=0;a.material.addEventListener('dispose',()=>freed++);
  actor.silhouette(false,.05);assert.ok(actor.fade);
  actor.silhouette(false,.09);assert.equal(a.material,mat);assert.equal(b.material,mat);
  assert.equal(freed,1);
  actor.silhouette(true);actor.silhouette(false);assert.equal(a.material,mat);
});
test('each survivor gets public crew health and their own trip only, with one snapshot computation',()=>{
  const ids=['host','guestA','guestB','town'];
  const roster=ids.slice(0,3).map((id,i)=>({id,t:{cash:97+i},draft:{choices:[id]},status:{health:i,maxHealth:100,armor:37,cardDue:-1,revive:i*.44,respawn:false}}));
  const results=[],d={roster,cleared:3};
  let steps=0;
  const party=Object.assign(Object.create(Party.prototype),{
    g:{s:{id:'host'}},members:new Map(ids.map(id=>[id,{}])),channels:new Map([['lv',{forPeer:tripForPeer}]]),
    frame:()=>{steps++;return {channels:{lv:d,basket:{clock:11}}};},send:p=>results.push(JSON.parse(JSON.stringify(p)))
  });
  party.sendFrame();assert.equal(steps,1);assert.equal(results.length,3);
  for(const {data,to} of results){
    assert.equal(data.channels.basket.clock,11);
    if(to==='town')assert.equal(data.channels.lv,undefined);
    else{
      const {roster:sent}=data.channels.lv;
      assert.equal(data.channels.lv.cleared,3);
      assert.equal(sent.length,3);
      for(const [i,a] of sent.entries()){
        if(a.id===to){assert.deepEqual(a,roster[i]);continue;}
        assert.deepEqual(a,{id:ids[i],status:{health:i,maxHealth:100,cardDue:-1,revive:i*.44,respawn:false}});
      }
    }
  }
  assert.equal(d.roster[0].t.cash,97);assert.equal(d.roster[1].draft.choices[0],'guestA');
});

test('a waiting guest can repack whether the host has crossed or is still at the sill',()=>{
  const guest={id:'friend',space:'survival'};
  for(const crossed of [false,true]){
    const members=new Map([['host',{}],['friend',{}]]);
    const trip=crossed?{members,myId:'host',depart:id=>members.delete(id)}:null;
    const desk={session:'corridor',trip,queued:new Map(crossed?[]:[['friend',{}]])};
    for(let i=0;i<2;i++)assert.deepEqual(cancelWaiting(desk,guest,desk.session),{ok:true,data:{office:true}});
    assert.equal(desk.queued.size,0);
    if(crossed)assert.deepEqual([...members.keys()],['host']);
  }
});
test('a stale return request cannot dismiss a player on a different trip or abandon a live round',()=>{
  const guest={id:'friend',space:'survival'},members=new Map([['host',{}],['friend',{}]]);
  const desk={session:'here',trip:{members,myId:'host',depart:id=>members.delete(id)},queued:new Map()};
  assert.equal(cancelWaiting(desk,guest,'then').ok,false);
  assert.equal(cancelWaiting(desk,{...guest,id:'host'},'here').ok,false);
  assert.equal(cancelWaiting(desk,{...guest,space:'motel'},'here').ok,false);
  desk.trip.started=true;
  assert.equal(cancelWaiting(desk,guest,'here').ok,false);
  assert.equal(members.size,2);
});
