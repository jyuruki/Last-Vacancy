import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSourceMetroArchitecture } from '../src/metro-source-architecture.js';
import { upgradeMetroCapture } from '../src/metro-layout.js';

// Reference: PC v0.39.0 MotelMetroArchitecture.cpp. The previous browser
// silhouettes never produced these six roof families and platform canopies.
test('PC v39 hall roof profiles and themes render actual geometry in both orientations',()=>{
  const profiles=[];
  for(let theme=0;theme<6;theme++)for(const axis of ['x','z']){
    const halls=[{id:0,x:0,y:0,z:0,hx:axis==='x'?28:19,hz:axis==='x'?19:28,height:9}];
    const platforms=[
      {id:1,x:0,y:-10.3,z:-72,hx:axis==='x'?65:6,hz:axis==='x'?6:65,height:6},
      {id:2,x:0,y:-10.3,z:-80,hx:axis==='x'?65:6,hz:axis==='x'?6:65,height:6}
    ];
    const shapes=[],lights=[],labels=[];
    const g={rooms:[...halls,...platforms],
      box:(r,...values)=>shapes.push([r.id,...values]),
      lamp:(r,...values)=>lights.push([r.id,...values]),
      label:(r,...values)=>labels.push([r.id,...values])};
    const p={axis,lineId:0,halfAlong:65,roomId:1,returnRoomId:2};
    buildSourceMetroArchitecture(g,{stations:[{name:'Kawase',theme,halls:[{roomId:0}],platforms:[p]}]});
    const primary=shapes.filter(s=>s[0]===0),platformsDrawn=shapes.filter(s=>s[0]!==0);
    assert.ok(primary.length>250,'source station ribs, suspended signature and lighting rig');
    assert.ok(platformsDrawn.length>30,'both platform overhead trusses');
    assert.ok(lights.length>=10,'source hall light positions');
    assert.equal(labels.length,4,'native station names on both signed ends');
    assert.ok(shapes.every(s=>s.slice(2,8).every(Number.isFinite)),'finite shape positions and dimensions');
    assert.ok(shapes.every(s=>s.slice(5,8).every(d=>d>0)),'positive dimensions');
    assert.ok(shapes.every(s=>s[8]===false),'ornamental geometry remains non-colliding');
    profiles.push(primary.length);
  }
  assert.ok(new Set(profiles).size>=6,'distinct PC station signatures, not a repeated placeholder');
});
test('Metro architecture is integrated into all four map sizes',()=>{
  for(const seed of [989863237,994057541,0x3b800321,0x3bffffff]){
    const data=upgradeMetroCapture({venue:'TerminalZero',size:(seed>>>22)&3,requestedSeed:String(seed),nativeSeed:seed,stations:[]},4);
    const rooms=new Map();
    for(const shape of data.shapes)rooms.set(shape[12],(rooms.get(shape[12])||0)+1);
    for(const station of data.metroPlan.stations){
      for(const hall of station.halls)assert.ok((rooms.get(hall.roomId)||0)>200,'rich source hall '+station.name);
      for(const p of station.platforms)
        for(const id of [p.roomId,p.returnRoomId])
          assert.ok((rooms.get(id)||0)>45,'source canopy '+station.name);
    }
    assert.equal(data.rooms.length,data.interiors.length,'all authored rooms retain their navigation');
  }
});
