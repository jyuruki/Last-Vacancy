import test from 'node:test';
import assert from 'node:assert/strict';
import {makeMetroPlan} from '../src/metro-plan.js';
import {upgradeMetroCapture} from '../src/metro-layout.js';

const seeds=[989863237,994057541,0x3b800321,0x3bffffff];
const options=seed=>({venue:'TerminalZero',requestedSeed:String(seed),nativeSeed:seed,size:(seed>>>22)&3,stations:[]});

test('source metro themes and underground offsets follow pinned PC v39 formulas',()=>{
  for(const seed of seeds){
    const p=makeMetroPlan(options(seed));
    for(const station of p.stations){
      assert.equal(station.landmark,['Suspended kitefish','Clock hall','Timber parasols','Lantern arcade','Folded peaks','Orbital court'][station.theme]);
      for(const deck of station.platforms){
        const level=p.lines.find(line=>line.id===deck.lineId).level;
        const shift=49.5+level*10.3*2.23;
        assert.equal(deck.y,-level*10.3);
        if(deck.axis==='x')assert.ok(Math.abs(deck.z-(station.z-shift))<.0001);
        else assert.ok(Math.abs(deck.x-(station.x+shift))<.0001);
      }
    }
  }
});
test('source metro wayside creates visible non-colliding PC v39 curved tunnels, ducts and viaduct color meshes',()=>{
  for(const seed of seeds){
    const data=upgradeMetroCapture(options(seed),4);
    const expected=data.metroPlan.lines.reduce((n,line)=>n+line.stops.filter((_,i)=>i>0).length,0);
    const surface=data.meshes.filter(mesh=>mesh.tag?.startsWith('MetroWayside/PC39/'));
    assert.equal(surface.length,expected,'one independently cullable source mesh per rail leg');
    for(const mesh of surface){
      assert.equal(mesh.solid,false,'original rail scenery never blocks player traversal');
      assert.ok(mesh.visible);
      assert.ok(mesh.vertexCount>800,'source faceted arch, supports, wayfinding and cable ducts');
      assert.ok(mesh.indexCount>1500,'properly triangulated tunnel surface');
      assert.equal(mesh.positionArray.length,mesh.vertexCount*3);
      assert.equal(mesh.colorArray.length,mesh.vertexCount*4);
      assert.equal(mesh.indexArray.length,mesh.indexCount);
      assert.equal(mesh.uvArray.length,0);
      assert.ok(mesh.positionArray.every(Number.isFinite),'finite world coordinates');
      assert.ok(mesh.colorArray.every(Number.isFinite),'finite original source color');
      assert.ok(mesh.indexArray.every(value=>value<mesh.vertexCount),'valid indexed triangles');
      assert.ok(mesh.colorArray.some(value=>value>0&&value<1),'nonzero vertex colors');
    }
    assert.ok(surface.length>1,'more than one independently rendered route');
    const decorated=surface.reduce((n,mesh)=>n+mesh.vertexCount,0);
    assert.ok(decorated<1_800_000,'bounded mobile geometry density for all track legs');
  }
});
