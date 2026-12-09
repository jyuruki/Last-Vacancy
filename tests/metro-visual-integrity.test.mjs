import test from 'node:test';
import assert from 'node:assert/strict';
import { upgradeMetroCapture } from '../src/metro-layout.js';
import { addSurvivalScenery } from '../src/survival-layout.js';

// The route/collision tests cannot catch a structurally empty render. Exercise
// the actual native shape stream that Three.js instantiates before any models
// are streamed from the optional scenery catalog.
const seeds=[989863237,994057541,0x3b800321,0x3bffffff];
const capture=seed=>upgradeMetroCapture({
  venue:'TerminalZero',requestedSeed:String(seed),nativeSeed:seed,
  size:(seed>>>22)&3,stations:[],palette:Array.from({length:36},()=>[170,170,170])
},4);
test('Terminal Zero builds permanent textured architectural detail for all sizes',()=>{
  for(const seed of seeds){
    const data=capture(seed),perRoom=new Map();
    for(const shape of data.shapes){
      assert.equal(shape.length,14,'native primitive record');
      assert.ok(shape.slice(2,11).every(Number.isFinite),'finite native position, dimensions and rotation');
      assert.ok(shape[5]>0&&shape[6]>0&&shape[7]>0,'nonzero primitive dimensions');
      assert.ok(shape[12]===-1||shape[12]>=0&&shape[12]<data.rooms.length,'valid mesh owner');
      perRoom.set(shape[12],(perRoom.get(shape[12])||0)+1);
    }
    for(const station of data.metroPlan.stations){
      for(const hall of station.halls)
        assert.ok((perRoom.get(hall.roomId)||0)>=50,'rendered architecture in '+station.name+' hall');
      for(const platform of station.platforms)
        for(const id of [platform.roomId,platform.returnRoomId])
          assert.ok((perRoom.get(id)||0)>=40,'rendered platform at '+station.name);
      for(const store of station.shops)
        for(const id of store.floors)
          assert.ok((perRoom.get(id)||0)>=65,'fixed interior shelving in '+store.name);
      assert.ok((perRoom.get(station.plazaRoom)||0)>=30,'rendered pedestrian district');
    }
    const start=data.metroPlan.stations[data.metroPlan.startingStation].halls[data.metroPlan.startGallery];
    const visible=data.shapes.filter(s=>s[12]===start.roomId);
    assert.ok(visible.some(s=>s[1]===21),'startup hall has permanent lights');
    assert.ok(visible.some(s=>s[1]===8),'startup hall has permanent tiled detail');
    assert.ok(data.shapes.length<150000,'mobile geometry budget');
  }
});

test('every streamed Terminal Zero asset has an immediately rendered proxy',()=>{
  const data=addSurvivalScenery(capture(994057541));
  assert.ok(data.scenery.length>50,'station, platform and shop prop placements exist');
  const proxies=data.shapes.filter(shape=>Number.isInteger(shape[15]));
  assert.equal(proxies.length,data.scenery.length,'no scenery disappears before an asset arrives');
  for(const proxy of proxies){
    const lot=data.scenery[proxy[15]];
    assert.equal(proxy[12],lot.room,'proxy follows source prop room');
    assert.equal(proxy[11],false,'proxy remains visual only, never blocks walking');
    assert.ok(proxy[5]>0&&proxy[6]>0&&proxy[7]>0,'proxy has visible dimensions');
  }
});
