import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptNativeMetroCapture, metroSeedFor, nativeMetroPlan } from '../src/metro-native.js';
import { nativeWasmFor, generateNativeCityBlockAsync, remapNativeCityChunk } from '../src/native-runtime.js';
import { createLine, sampleTrain } from '../src/metro-rail.js';

function capture() {
  const rooms=[];
  function room(stationId,center,railAxis,platform=false,ordinal=0) {
    const id=rooms.length;
    rooms.push({id,module:70,name:`B${platform?2:1} / ${stationId} / ${platform?'Island platforms':'Concourse'}`,
      stationName:['Kawase','Aoyagi','Asahibashi'][stationId],stationId,
      center,half:railAxis===0?[platform?6200:2800,platform?1400:1900]:[platform?1400:2800,platform?6200:1900],
      height:platform?620:950,slot:[ordinal,platform?0:1],metroMain:!platform,metroTheme:stationId,
      railAxis,railLine:railAxis,railLevel:platform?railAxis+1:0,railOrdinal:ordinal,
      railForm:1,railName:stationId,districtSeed:100+id,zone:stationId});
    return id;
  }
  room(0,[0,0,0],0);room(0,[0,-7247,-1030],0,true);room(0,[9544,0,-2060],1,true);
  room(1,[50000,0,0],0);room(1,[50000,-7247,-1030],0,true,1);
  room(2,[0,60000,0],1);room(2,[9544,60000,-2060],1,true,1);
  return {venue:'TerminalZero',nativeVersion:'0.39.0',seed:0x3b000123,nativeSeed:0x3b000123,size:0,
    rooms,startingRoom:0,spawn:{feet:[0,0,0],capsuleCenter:[0,0,93],yaw:90},
    passages:[{a:0,b:1,side:2,path:[[0,-1900,0],[0,-5847,-1030]],width:300,widths:[300,300],gateDepth:150}],
    shapes:[[0,7,0,0,-10,5600,3800,20,0,0,0,true,0,true]],meshes:[],texts:[],lights:[],
    interiors:[],entrances:[],stations:[],openEdges:[0],roomOpen:rooms.map(()=>true),
    city:{bridges:[{service:0,leg:1,start:14300,end:35700,track:-7107,floor:2350}]}};
}

test('v39 trains derive axes, track centres, stops and viaduct levels from captured rooms',()=>{
  const data=capture(),plan=nativeMetroPlan(data);
  assert.equal(plan.source,'native-cpp');assert.equal(plan.version,39);
  assert.equal(plan.stations.length,3);assert.equal(plan.lines.length,2);
  const horizontal=plan.lines[0],vertical=plan.lines[1];
  assert.deepEqual(horizontal.stops.map(s=>s.roomId),[1,4]);
  assert.deepEqual(vertical.stops.map(s=>s.roomId),[2,6]);
  assert.equal(horizontal.stops[0].z,(-7247+140)/100);
  assert.equal(vertical.stops[0].x,(9544-140)/100);
  assert.equal(vertical.stops[0].y,-20.6);
  assert.equal(horizontal.stops[0].halfAlong,62);
  assert.deepEqual(horizontal.bridges,[{leg:1,start:143,end:357,y:23.5}]);
  const service=createLine(horizontal,{x:0,y:0,z:0});
  service.offset=0;
  const dock=sampleTrain(service,0,2);
  assert.equal(dock.x,0);assert.equal(dock.z,horizontal.stops[0].z+1.72);
  assert.equal(dock.y,-10.3);assert.equal(dock.docked,true);
  const middle=sampleTrain(service,0,(service.arrivals[1]+10)/2);
  assert.equal(middle.y,23.5,'the train runs on the captured elevated span');
});

test('v5 adaptation retains every native layout and visual buffer without running another room generator',()=>{
  const data=capture(),fields=['rooms','passages','entrances','shapes','meshes','texts','lights','interiors','stations','spawn','openEdges','roomOpen'];
  const before=new Map(fields.map(key=>[key,data[key]]));
  const adapted=adaptNativeMetroCapture(data);
  for(const key of fields)assert.equal(adapted[key],before.get(key),key+' keeps the authoritative capture');
  assert.equal(adapted.nativeVersion,'0.39.0');assert.equal(adapted.worldVersion,5);
  assert.equal(adapted.rooms[0].metroKind,'hall');assert.equal(adapted.rooms[1].metroKind,'platform');
  assert.equal(adaptNativeMetroCapture(adapted),adapted);
});

test('invalid native station captures fail instead of silently substituting a reconstructed layout',()=>{
  const metadata=capture();delete metadata.rooms[0].railAxis;
  assert.throws(()=>adaptNativeMetroCapture(metadata),/missing its v39 station metadata/);
  const order=capture();order.rooms[4].railOrdinal=-1;
  assert.throws(()=>nativeMetroPlan(order),/platform order/);
  const bridge=capture();bridge.city.bridges[0].service=4;
  assert.throws(()=>nativeMetroPlan(bridge),/viaduct/);
});

test('new Terminal Zero runs use a separate native module and preserve the stored version namespace',()=>{
  assert.match(nativeWasmFor({venue:'TerminalZero',worldVersion:5}),/terminal-zero-v39\.wasm/);
  for(const version of [undefined,2,3,4])assert.match(nativeWasmFor({venue:'TerminalZero',worldVersion:version}),/motel-world\.wasm/);
  assert.match(nativeWasmFor({venue:'Motel',worldVersion:4}),/motel-world\.wasm/);
  for(let size=0;size<4;size++){
    const native=(0x3b000000|(size<<22)|12345)>>>0;
    assert.equal(metroSeedFor(size,native),native);
    assert.equal(metroSeedFor(size,(0x3a000000|(size<<22)|12345)>>>0)>>>24,0x3a);
    assert.equal(metroSeedFor(size,(0x2c000000|(size<<22)|12345)>>>0)>>>24,0x3a);
    assert.equal(metroSeedFor(size,'a fresh named map')>>>24,0x3b);
    assert.equal((metroSeedFor(size,'a fresh named map')>>>22)&3,size);
  }
});

test('city navigation appends source footprints and shafts without creating visual geometry',()=>{
  const raw=capture(),sourceRooms=raw.rooms.slice(),outline=[[-950,-950,1840],[-50,-950,1840],[-50,-50,1840],[-950,-50,1840]];
  const stair={foot:[-850,-850,1500],top:[-150,-150,1840],width:222,
    path:[[-850,-850,1500],[-750,-750,1500],[-250,-250,1840],[-150,-150,1840]]};
  const shaft=[[-750,-750],[-250,-250]];
  raw.city={...raw.city,streamed:true,exits:[],blocks:[
    {id:0,bounds:[[-1200,-1200],[0,0]],neighbors:[1,2,3],obstacles:[],navigationShafts:[shaft],lots:[
      {name:'Source loft',center:[-500,-500,1500],seed:41,navigation:{floorHeight:340,outline,stairs:[stair],floors:[
        {level:1,height:1840,label:'Reading room',outline,obstacles:[shaft],angledObstacles:[]}]}}]},
    {id:1,bounds:[[0,-1200],[1200,0]],neighbors:[0,2,3],lots:[]},
    {id:2,bounds:[[-1200,0],[0,1200]],neighbors:[0,1,3],lots:[]},
    {id:3,bounds:[[0,0],[1200,1200]],neighbors:[0,1,2],lots:[]},
  ]};
  const cityShape=[0,0,-600,-600,1490,1200,1200,20,0,0,0,true,-2,false,'city'];
  const buffer=new Float32Array([0,0,0]);
  raw.shapes.push(cityShape);raw.meshes.push({room:-2,positionArray:buffer});
  const data=adaptNativeMetroCapture(raw),native=sourceRooms.length;
  assert.equal(data.nativeRoomCount,native);
  assert.deepEqual(data.rooms.slice(0,native),sourceRooms,'native room ids and metadata retain their original prefix');
  assert.equal(data.rooms.length,native+5);
  assert.equal(data.passages.filter(p=>p.navigationKind==='city').length,4,'diagonal source neighbors do not create corner crossings');
  const stairs=data.passages.find(p=>p.navigationKind==='shop-stairs');
  assert.deepEqual(stairs.path,stair.path,'flat landings and the source flight are separate path segments');
  assert.equal(stairs.gateDepth,Math.hypot(700,700)/2);
  assert.deepEqual(data.rooms.at(-1).navigationFootprint,outline);
  assert.deepEqual(data.interiors.find(i=>i.room===native).obstacles,[shaft]);
  assert.deepEqual(data.interiors.at(-1).obstacles,[shaft]);
  assert.equal(data.interiors.at(-1).navigationMargin,.39);
  assert.equal(data.shapes.length,raw.shapes.length,'navigation records never emit walls, floors or ramps');
  assert.deepEqual(data.shapes.at(-1).slice(0,12),cityShape.slice(0,12));
  assert.equal(data.shapes.at(-1)[12],native);
  assert.equal(cityShape[12],-2,'source ownership record is not mutated');
  assert.equal(data.meshes[0].room,native);assert.equal(data.meshes[0].positionArray,buffer);
  assert.equal(data.city.streamed,true);
  const chunk={blockId:0,meshes:[{room:-2,positionArray:buffer}],texts:[{room:-2,text:'Source shop'}],shapes:[cityShape]};
  const detail=remapNativeCityChunk(data,chunk);
  assert.equal(detail.roomId,native);assert.equal(detail.meshes[0].room,native);
  assert.equal(detail.meshes[0].positionArray,buffer);assert.equal(detail.texts[0].room,native);
  assert.equal(detail.shapes[0][12],native);assert.equal(chunk.meshes[0].room,-2);
  assert.throws(()=>remapNativeCityChunk(data,{blockId:9}),/no matching navigation region/);
});

test('streamed detail requires the original run identity and a bounded source tier',async()=>{
  const options={size:0,seed:12345,facilitySeed:54};
  await assert.rejects(generateNativeCityBlockAsync(options,-1),/non-negative integer/);
  await assert.rejects(generateNativeCityBlockAsync(options,0,{tier:3}),/tier must be 1 or 2/);
  await assert.rejects(generateNativeCityBlockAsync({size:0,seed:12345},0),/original facility seed/);
  const controller=new AbortController();controller.abort();
  await assert.rejects(generateNativeCityBlockAsync(options,0,{signal:controller.signal}),{name:'AbortError'});
});
