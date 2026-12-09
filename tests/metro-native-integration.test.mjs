import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadNativeRuntime,generateNativeWorld,generateNativeCityBlock,remapNativeCityChunk} from '../src/native-runtime.js';
import {NativeCollision,nativePosition,nativeQuaternion} from '../src/native-collision.js';
import {MetroService} from '../src/metro-service.js';
import {carCenter,RAIL} from '../src/metro-rail.js';

test('the shipped v39 capture keeps real city floors, source stairs and streamed detail connected',async()=>{
  const options={venue:'TerminalZero',worldVersion:5,size:0,seed:989863237,facilitySeed:54};
  await loadNativeRuntime(readFileSync(new URL('../public/assets/native/terminal-zero-v39.wasm',import.meta.url)),options);
  const data=generateNativeWorld(options);
  assert.equal(data.nativeVersion,'0.39.0');assert.equal(data.worldVersion,5);
  assert.equal(data.signature,'11-06-d91f8c24');assert.equal(data.nativeRoomCount,11);
  assert.equal(data.startingRoom,7);assert.equal(data.facilitySeed,54);
  assert.equal(data.metroPlan.source,'native-cpp');assert.equal(data.metroPlan.stations.length,5);
  assert.equal(data.metroPlan.lines.length,2);assert.equal(data.city.blocks.length,170);
  assert.equal(data.city.streamed,true);
  const upperFloors=data.city.blocks.reduce((n,b)=>n+b.lots.reduce((n,l)=>n+(l.navigation?.floors.filter(f=>f.level>0).length||0),0),0);
  assert.equal(data.rooms.length,data.nativeRoomCount+data.city.blocks.length+upperFloors,
    'city blocks and exact upper shop footprints append to the native room prefix');
  const seen=new Set([data.startingRoom]),queue=[data.startingRoom],links=data.rooms.map(()=>[]);
  for(const edge of data.passages){links[edge.a].push(edge.b);links[edge.b].push(edge.a);}
  for(let i=0;i<queue.length;i++)for(const next of links[queue[i]])if(!seen.has(next)){seen.add(next);queue.push(next);}
  assert.equal(seen.size,data.rooms.length,'all underground rooms, city blocks and upper shop floors connect');
  assert.ok(data.shapes.some(s=>s[14]==='city'));
  assert.ok(data.shapes.filter(s=>s[14]==='city').every(s=>s[0]===0&&s[11]&&s[13]===false),
    'source City collision boxes support floor rays while visible geometry streams separately');

  const world={rooms:data.rooms.map(r=>({...r,center:nativePosition(r.center),opened:true})),
    doors:data.passages.map((p,id)=>({...p,id,opened:true})),colliders:[]};
  const collision=new NativeCollision(data,world),spawn=nativePosition(data.spawn.feet);
  assert.ok(collision.canMove(spawn.x,spawn.z,spawn.y));
  assert.ok(Math.abs(collision.groundY(spawn.x,spawn.z,spawn.y)-spawn.y)<.01);
  const board=data.externalMeshes.find(m=>m.path.includes('StationNetworkBoard'));
  assert.ok(board,'the source platform has an imported network board');
  const hull=data.shapes.find(s=>s[11]&&s[12]===board.room&&Math.abs(s[2]-board.position[0])<1&&
    Math.abs(s[3]-board.position[1])<1&&Math.abs(s[4]-s[7]/2-board.position[2])<1);
  assert.ok(hull);assert.equal(hull[0],0,'an ordinary source BlockAll furnishing supports feet and weapon rays');
  assert.equal(hull[13],false,'the imported model supplies the visible furnishing');
  const top=nativePosition([hull[2],hull[3],hull[4]+hull[7]/2]);
  assert.ok(Math.abs(collision.groundY(top.x,top.z,top.y,.05)-top.y)<.01);
  const furnishing=new NativeCollision({rooms:data.rooms,shapes:[hull],meshes:[],passages:[],interiors:[]},world);
  const center=nativePosition(hull.slice(2,5)),normal=center.clone().set(1,0,0).applyQuaternion(nativeQuaternion(...hull.slice(8,11)));
  const origin=center.clone().addScaledVector(normal,hull[5]/200+.5);
  assert.ok(Math.abs(furnishing.raycastDistance(origin,normal.negate(),2)-.5)<.001);
  let samples=0;
  const checkFlight=(rawPath,label)=>{
    const path=rawPath.map(p=>nativePosition(p));
    for(let k=1;k<path.length;k++)for(let i=1;i<=10;i++){
      const p=path[k-1].clone().lerp(path[k],i/11),floor=collision.groundY(p.x,p.z,p.y,.5);
      assert.ok(Number.isFinite(floor)&&Math.abs(floor-p.y)<.24,label+' has a source floor beneath its path');
      assert.ok(collision.canMove(p.x,p.z,floor,.28,1.74),label+' has resident capsule clearance');samples++;
    }
  };
  for(const p of data.passages)if(p.navigationOnly)checkFlight(p.path,p.navigationKind+' '+p.a+'/'+p.b);
  for(const interior of data.interiors)if(interior.islandUnderpass)for(const stair of interior.stairs)checkFlight(stair.path,'platform '+interior.room);
  assert.ok(samples>5000,'all captured city seams, exits and stair flights receive floor and clearance probes');
  for(const interior of collision.interiors.values())if(interior.islandUnderpass){
    const route=collision._interiorRoute(interior.room,interior.stairs[0].access,interior.stairs[1].access);
    assert.ok(route?.length);assert.ok(Math.abs(Math.min(...route.map(p=>p.y))-(interior.origin.y-4.72))<.01,
      'both boarding faces connect through the captured lower gallery');
  }
  const stairs=collision.passages.filter(p=>p.navigationKind==='shop-stairs');
  const angled=stairs.find(p=>Math.abs(p.normal.x)>.1&&Math.abs(p.normal.z)>.1);
  assert.ok(angled,'the reference city includes a rotated shop stair');
  for(const p of [...stairs.slice(0,6),angled]){
    const start=p.path[0].clone().addScaledVector(p.normal,-.65),end=p.path.at(-1).clone().addScaledVector(p.normal,.65);
    const middle=p.path[1].clone().lerp(p.path[2],.5);
    for(const [a,b] of [[start,end],[start,middle],[middle,end],[middle,start]]){
      const route=collision.path(a,b);assert.ok(route.length,'pursuit follows a source shop stair');
      assert.ok(route.at(-1).distanceTo(b)<.01,'a target halfway up a stair retains its height');
    }
  }

  world.canMove=collision.canMove.bind(collision);world.groundY=collision.groundY.bind(collision);
  world.metroPlan=data.metroPlan;world.spawn=spawn;
  for(const sourceLine of data.metroPlan.lines)for(const face of [1,-1]){
    const stop=sourceLine.stops[0],game={position:nativePosition([stop.x*100,stop.z*100,stop.y*100]),time:0};
    const service=new MetroService(world,null,game),train=service.trains.find(t=>t.line.id===sourceLine.id&&t.ordinal===0);train.line.offset=0;
    const time=train.line.arrivals[face>0?0:train.line.calls.length-1]+2;
    if(train.line.axis==='z')game.position.x-=face*3.67;else game.position.z+=face*3.67;
    service.update(time);assert.ok(train.pose.docked&&train.pose.open>.9);
    const u=carCenter(3)+RAIL.doorCenter,atAcross=v=>{
      const p=game.position.clone().set(train.pose.x,train.pose.y,train.pose.z);
      if(train.line.axis==='z'){p.z+=u;p.x-=face*v;}else{p.x+=u;p.z+=face*v;}
      return p;
    };
    const platform=atAcross(RAIL.halfWidth+RAIL.gap+.4);
    assert.ok(collision.canMove(platform.x,platform.z,platform.y));
    assert.ok(Math.abs(collision.groundY(platform.x,platform.z,platform.y)-platform.y)<.05,
      'the boarding threshold has an underlying captured platform, independent of the train floor');
    for(let v=RAIL.halfWidth+RAIL.gap+.4;v>.3;v-=.08){
      const p=atAcross(v);
      assert.ok(world.canMove(p.x,p.z,p.y),'both captured boarding faces align with open coach doors');
      assert.ok(Math.abs(world.groundY(p.x,p.z,p.y)-p.y)<.05,'the native platform, gap and coach deck share a floor');
      game.position.copy(p);
    }
    service.update(time+.01);assert.equal(service.rider,train.id);
    const aboard=game.position.clone();
    for(let v=.35;v<RAIL.halfWidth+RAIL.gap+.5;v+=.08){
      const p=atAcross(v);
      assert.ok(world.canMove(p.x,p.z,p.y),'a player can alight through the captured native doorway');
      assert.ok(Math.abs(world.groundY(p.x,p.z,p.y)-p.y)<.05);
      game.position.copy(p);
    }
    service.update(time+.02);assert.equal(service.rider,null);
    game.position.copy(aboard);service.update(time+.03);
    const before=game.position.clone();service.update(time+13);
    assert.equal(service.rider,train.id);assert.ok(before.distanceTo(game.position)>20,'a boarded player moves with the source rail service');
    service.dispose();
  }

  const full=generateNativeCityBlock(options,0,{tier:2}),mid=generateNativeCityBlock(options,0,{tier:1});
  assert.equal(full.tier,2);assert.equal(mid.tier,1);
  assert.equal(full.shapes.length,0,'chunks do not duplicate permanent collision');
  assert.equal(full.lights.length,0,'permanent source lights are captured with the base city');
  assert.ok(full.meshes.reduce((n,m)=>n+m.vertexCount,0)>mid.meshes.reduce((n,m)=>n+m.vertexCount,0),
    'near and middle tiers are distinct original C++ drawing passes');
  const mapped=remapNativeCityChunk(data,full);
  assert.equal(mapped.roomId,data.nativeRoomCount);
  assert.ok(mapped.meshes.every(m=>m.room===mapped.roomId));
  assert.equal(mapped.meshes[0].positionArray,full.meshes[0].positionArray,'stream ownership changes keep exact vertex buffers');
});
