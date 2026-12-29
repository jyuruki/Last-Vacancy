import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {fixture} from './support/bay-site.mjs';
import {wayTo,SignalRoute} from '../src/bay/signal-route.js';
import {FieldSurvey} from '../src/bay/field-survey.js';
import {trackedHint} from '../src/bay/dispatch.js';
import {dispose} from '../src/bay/kit.js';

test('route to mains progresses one gate at a time without opening it or mapping the destination',t=>{
  const {n,site,run,local:m}=fixture(t,'Motel',true,'283376046');
  site.root=new Group();site.n=n;run.site=site;
  const breaker=run.tracked=n.interactables.find(i=>i.type==='power');
  const route=site.route=new SignalRoute(site);
  const surveyed=n.rooms.filter(o=>o.opened).map(o=>o.id);
  m.survey=new FieldSurvey(n);m.survey.observe(m.position,n.roomAt(m.position));
  const rooms=()=>Array.from(m.survey.decks,([key,deck])=>[key,[...deck.rooms]]);
  const keys=rooms();assert.ok(keys.length);
  try{
    for(const [room,gate] of [[10,12],[5,10],[4,3]]){
      const here=n.rooms[room];m.position.copy(here.center);
      route.update(breaker,m,here);
      assert.equal(route.exit.door.id,gate);
      assert.match(trackedHint(run),/Mains power · Door/);
      site.facing=route.exit.door.interactable;
      assert.match(trackedHint(run),/This door$/);
      site.facing=null;
      assert.equal(n.doors[gate].opened,false);
      assert.ok(route.paint?.visible);
      assert.ok(Math.abs(n.groundY(route.paint.position.x,route.paint.position.z,route.paint.position.y)-route.paint.position.y)<.021);
      assert.equal(site.root.children.length,1);
    }
    route.update(breaker,m,n.rooms[breaker.roomId]);
    assert.equal(route.bearing,null);
    assert.equal(route.paint.visible,false);
    assert.doesNotMatch(trackedHint(run),/Door/);
    m.power=true;assert.equal(trackedHint(run),'');assert.equal(run.tracked,null);
    assert.deepEqual(n.rooms.filter(o=>o.opened).map(o=>o.id),surveyed);
    assert.deepEqual(rooms(),keys);
  }finally{dispose(site.root);}
});

test('retired or missing controls cannot provide a shortcut through a closed gate',()=>{
  const links=[
    {a:0,b:1,opened:true},{a:1,b:2,interactable:{}},
    {a:2,b:3,opened:true},{a:0,b:3,interactable:{retired:true}},
    {a:1,b:3},{a:4,b:5,opened:true}
  ];
  const path=wayTo(links,3);
  assert.deepEqual([0,1,2].map(id=>path.get(id).to),[1,2,3]);
  assert.ok(!path.has(4));assert.equal(path.get(3),null);
  assert.equal(wayTo(links,0).get(3).forward,false);
  links[4].opened=true;
  assert.equal(wayTo(links,3).get(1).to,3);
});
