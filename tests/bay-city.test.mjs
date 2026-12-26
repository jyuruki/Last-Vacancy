import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,BufferGeometry,BufferAttribute} from 'three';
import {prepareMetro} from './support/bay-site.mjs';
import {generateNativeCityBlock} from '../src/native-generator.js';
import {hash} from '../src/bay/math.js';
import {freshPlan} from '../src/bay/survival-data.js';
import {citySigns} from '../src/bay/city-signs.js';
import {DistrictView,selectCells} from '../src/bay/district-view.js';
import {packCity} from '../src/bay/city-pack.js';

const seed='6789123';
const spec={...freshPlan('TerminalZero',false,seed),facilitySeed:hash('facilities/TerminalZero/'+seed)};
await prepareMetro();
const shop=generateNativeCityBlock(spec,90,{tier:2});

test('The Neko Max surface preserves every quad and corner, leaving print and neon intact',()=>{
  const m=shop.meshes.find(m=>m.tag==='PC39/City/90'),before=m.indexArray;
  const v=m.positionArray,size=before.byteLength+v.byteLength+m.uvArray.byteLength+m.colorArray.byteLength;
  packCity(shop);
  const ordered=m.indexArray,cells=m.cityCells;
  assert.ok(cells.length>50);
  const seen=new Uint8Array(before.length/6);
  let total=0,escaped=false,changed=false;
  for(const c of cells){
    assert.equal(c.start,total);total+=c.length;
    for(let i=c.start;i<c.start+c.length;i+=6){
      const source=Math.floor(ordered[i]/4);
      seen[source]++;
      for(let j=0;j<6;j++){
        const k=ordered[i+j]*3;
        if(ordered[i+j]!==before[source*6+j])changed=true;
        const x=v[k]*.01,z=v[k+1]*.01,y=v[k+2]*.01;
        if(x<c.ax||x>c.bx||z<c.az||z>c.bz||y<c.ay||y>c.by)escaped=true;
      }
    }
  }
  assert.equal(escaped,false);assert.equal(changed,false);assert.ok(seen.every(v=>v===1));
  assert.equal(total,before.length);assert.equal(m.positionArray,v);
  assert.ok(ordered.byteLength+v.byteLength+m.colorArray.byteLength<=size*.5);
  assert.ok(shop.meshes.every(item=>item===m||(!item.cityCells&&item.uvArray)));
  packCity(shop);assert.equal(m.indexArray,ordered);
});

test('The view leaves the full source intact, keeps distance hysteresis across a turn and skips identical uploads',()=>{
  const geometry=new BufferGeometry();
  geometry.setIndex(new BufferAttribute(new Uint32Array(12),1));
  const a={ax:23,ay:0,az:0,bx:24,by:1,bz:1,tier:0,length:6,start:0};
  const b={...a,ax:-66,bx:-65,tier:2,start:6};
  const raw={cityCells:[a,b],indexArray:new Uint32Array([0,2,1,0,3,2,4,6,5,4,7,6])};
  const mesh={geometry,userData:{nativeSource:raw}};
  const look=(x,test=()=>true,low=false)=>selectCells(mesh,{x,y:.5,z:.5},{intersectsBox:test},low);
  assert.ok(look(1));assert.equal(geometry.drawRange.count,12);
  const version=geometry.index.version;
  assert.ok(look(1));assert.equal(geometry.index.version,version);
  assert.ok(look(-2,c=>c.max.x<0));
  assert.deepEqual(geometry.index.array.slice(0,6),raw.indexArray.slice(6));
  assert.ok(look(-2));assert.equal(geometry.drawRange.count,12);
  assert.ok(look(-4));assert.equal(geometry.drawRange.count,6);
  assert.ok(look(1,()=>true,true));assert.equal(geometry.drawRange.count,6);
  assert.equal(look(1,()=>false),false);assert.equal(geometry.drawRange.count,0);
  assert.ok(look(1));assert.deepEqual(geometry.index.array,raw.indexArray);
});

test('Detailed interiors stream before reaching a block, bypass elevated coaches and respect low-power mode',()=>{
  const v=new DistrictView({nativeData:{city:{exits:[]}},_occluders:[]});
  const block={bounds:[[0,0],[4000,4000]]},at=(x,tier=0,above=true)=>v.tier(block,{x,z:18},tier,above);
  assert.equal(at(20),2);assert.equal(at(20,2,false),0);
  assert.equal(at(-41),1);assert.equal(at(-41,2),2);
  assert.equal(at(-100),1);assert.equal(at(-133,2),0);
  v.opt.power=true;assert.equal(at(-100),0);assert.equal(at(-33),1);assert.equal(at(-24),2);
  v.coach=true;assert.equal(at(20),1);assert.equal(at(-120,1),0);
});

test('Aisle signs share painted words, stay inside their sheets and unload with the block',t=>{
  const old=globalThis.document;let painted=0;
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document;});
  globalThis.document={createElement:()=>({getContext:()=>({measureText:s=>({width:s.length*21.7}),fillText:()=>painted++})})};
  const parent=new Group();
  assert.ok(shop.texts.length>200);
  const meshes=citySigns(parent,shop.texts);
  assert.ok(meshes.length<=2&&painted<shop.texts.length*.3);
  let signs=0;
  for(const {geometry:g,material:m} of meshes){
    signs+=g.index.count/6;
    assert.ok(m.map.image.width<=2048&&m.map.image.height<=2048);
    assert.ok(g.attributes.uv.array.every(v=>v>0&&v<1));
    assert.ok(g.attributes.position.array.every(Number.isFinite)&&g.boundingSphere.radius>0);
    g.dispose();m.map.dispose();m.dispose();
  }
  assert.equal(signs,shop.texts.length);
});
