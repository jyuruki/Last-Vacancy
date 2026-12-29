import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {paths,places,place,segments,roadSection,shoulder,PathGraph,townGround} from '../src/bay/geography.js';
import {walkingDistances,routeFrom,startPath,arrowTemplate,arrowMatrix,routeTick,updateRoute} from '../src/bay/wayfinding.js';
import {range,dist,mix} from '../src/bay/math.js';
import {blank} from '../src/bay/save.js';
import {shellPlan} from '../src/bay/plan.js';

test('All public paths follow solid surfaces without a walking step, including both banks and forks',()=>{
  let samples=0;
  for(const [a,b] of paths.edges){
    const n=Math.ceil(dist(a,b)/.16);
    let y=a.y;
    for(let i=0;i<=n;i++){
      const u=i/n,x=mix(a.x,b.x,u),z=mix(a.z,b.z,u),at=mix(a.y,b.y,u);
      const actual=townGround(x,z,at);
      assert.ok(actual> -1&&Math.abs(actual-at)<.22&&Math.abs(actual-y)<.23,'invalid edge '+a.idx+' to '+b.idx);
      y=actual;samples++;
    }
  }
  assert.ok(samples>30000);
});

test('The same two road cross-sections define the miniature, sloped ground and each shoulder',()=>{
  for(const s of segments){
    for(const side of [-1,1])if(shoulder(s,side))for(const t of [0,1]){
      const [x,y,z]=roadSection(s,t)(side*5.928,0),v=paths.nearest({x,y,z});
      assert.ok(Math.abs(y-townGround(x,z,y))<.046,s.name+' segment '+s.i);
      if(s.name==='start'&&s.i<3||s.name==='end'&&s.b.z<113)continue;
      assert.ok(range({x,y,z},v)<.02);
    }
  }
});

test('Every pair of destinations is connected to the intended public entrance, with slope-aware nearest points',()=>{
  for(const a of places)for(const b of places){
    const r=routeFrom({},a.enter,b);assert.ok(r.points.length>0);
    assert.ok(range(r.points[0],a.enter)<.05);assert.ok(range(r.points.at(-1),b.enter)<.05);
    assert.ok(r.length+.044>=range(a.enter,b.enter));
  }
  const graph=new PathGraph();
  graph.connect({x:0,y:0,z:0},{x:10,y:10,z:0});graph.connect({x:0,y:20,z:0},{x:10,y:20,z:0});
  assert.equal(graph.nodes.length,4);
  const q=graph.nearest({x:4,y:8,z:1});assert.equal(q.x,6);assert.equal(q.y,6);
});

test('A full-sized house, shop and basketball court route from the correct door even at the back of the room',()=>{
  const h=blank().home;h.additions=['upper','garden','dining','workshop','research'];
  const world={homePlan:shellPlan(h),interiors:[place.west]};
  assert.equal(startPath(world,{x:10,z:-14,y:.05}),place.home.enter);
  assert.equal(startPath(world,{x:-4,z:-4,y:3.26}),place.home.enter);
  assert.equal(startPath(world,{x:-41,z:-9,y:0}),place.west.enter);
  assert.equal(startPath(world,{x:57,z:49,y:0}),place.court.enter);
});

test('The narrow tip of every ground chevron faces along the route, with all arrows in a single draw batch',()=>{
  const shape=arrowTemplate().geometry.attributes.position;
  let tip=0,tail=0;
  for(let i=0;i<shape.count;i++){
    if(shape.getZ(i)<-.114)tip=Math.max(tip,Math.abs(shape.getX(i)));
    if(shape.getZ(i)>.114)tail=Math.max(tail,Math.abs(shape.getX(i)));
  }
  assert.ok(tip<.117&&tail>.214);
  for(const yaw of [0,.78,Math.PI,-Math.PI/2]){
    const m=arrowMatrix({x:1,y:0,z:11,yaw}),f=new T.Vector3(0,0,-1).transformDirection(m);
    assert.ok(Math.abs(f.x-Math.sin(yaw))<.0001&&Math.abs(f.z+Math.cos(yaw))<.0001);
  }
  const g={world:{id:'town',dynamic:new T.Group()},p:{...place.home.enter}};
  updateRoute(g,place.fish);
  const root=g.guidance.root;
  let released=0;
  g.guidance.arrows.addEventListener('dispose',()=>released++);
  assert.equal(root.children.length,1);assert.ok(root.children[0].isInstancedMesh&&root.children[0].count>0);
  g.p={...place.west.enter};routeTick(g,.4);assert.equal(g.guidance.root,root);
  assert.ok(dist(g.guidance.points[0],g.p)<.04);
  assert.equal(released,0);
  g.p={...place.fish.enter};routeTick(g,.4);assert.equal(g.guidance,null);assert.equal(g.world.dynamic.children.length,0);
  assert.equal(released,1);
});

test('all map rows and tracked routes agree on walking length across streets, shops and raised paths',()=>{
  const world={homePlan:shellPlan(blank().home),interiors:[place.west,place.hearth]};
  const home={x:-2.29,y:.04,z:-1.61};
  assert.equal(Math.round(walkingDistances(world,home).lengths.get(place.hearth)),52);
  for(const p of [home,{x:-36,y:.04,z:34},...places.map(l=>l.enter)]){
    const {lengths}=walkingDistances(world,p);
    assert.equal(lengths.size,places.length);
    for(const l of places)assert.equal(lengths.get(l),routeFrom(world,p,l).length);
  }
});
test('shared street search preserves same-edge, disconnected and empty paths',()=>{
  const graph=new PathGraph(),a={x:0,z:0,y:0},b={x:0,z:12,y:0},c={x:2,z:5,y:0};
  assert.deepEqual(graph.route(a,b),[]);
  graph.connect(a,b);graph.connect(c,{x:5,z:10,y:0});
  assert.deepEqual(graph.projectedRoutes(a,[graph.nearest(b),graph.nearest(c),null]),[[a,b],[],[]]);
  assert.deepEqual(graph.projectedRoutes(a,[]),[]);
});
