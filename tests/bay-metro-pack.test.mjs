import assert from 'node:assert/strict';
import test from 'node:test';
import {BufferAttribute,BufferGeometry} from 'three';
import {packMetroView} from '../src/bay/metro-pack.js';

const floats=values=>new Float32Array(values);
function facade(){
  const positionArray=floats([14573.116,35500.48,100,14591.35,35500.43,200,14601.33,35497.6,220,14652.9,35560.87,171]);
  const indexArray=new Uint32Array([0,1,2,0,2,3]);
  const colorArray=floats([.148,.43,.12,1,.01,.499,.334,.43,.44,.344,.465,1,1,.474,.421,.36]);
  const uvArray=floats([-24,0,7,2,3.498,-5.15,-2.23,5.3]);
  return {solid:false,positionArray,uvArray,colorArray,indexArray,material:'M_CityStreet',tag:'PC39/City/21/Distant'};
}

test('the mobile shell retains topology, UVs, normals, transparency and submillimetre-to-1.25 mm coordinate precision',()=>{
  const m=facade(),{positionArray:pos,indexArray:indices,uvArray:uv,colorArray:colors}=m;
  const geo=new BufferGeometry();
  geo.setAttribute('position',new BufferAttribute(pos,3));geo.setIndex(new BufferAttribute(indices,1));
  geo.computeVertexNormals();
  packMetroView(m);
  assert.equal(m.uvArray,uv);
  assert.deepEqual([...m.indexArray],[...indices]);
  assert.equal(m.indexArray.BYTES_PER_ELEMENT,2);
  const norm=new BufferAttribute(m.normalArray,3,true);
  const {x,y,z,step}=m.renderOrigin;
  const offsets=[x,z,y];
  for(let i=0;i<pos.length;i++){
    const world=m.positionArray[i]*step+offsets[i%3];
    assert.ok(Math.abs(world-pos[i]*.01)<=.001251);
    assert.ok(Math.abs(geo.attributes.normal.array[i]-norm.getComponent(Math.floor(i/3),i%3))<.004);
  }
  const normalized=new BufferAttribute(m.colorArray,4,true);
  for(let i=0;i<colors.length;i++)assert.ok(Math.abs(colors[i]-normalized.getComponent(Math.floor(i/4),i%4))<.00197);
  const old=m.positionArray;packMetroView(m);assert.equal(m.positionArray,old);
});

test('rail views keep floating coordinates and high precision brightness without allocating unlit normals',()=>{
  const m=facade(),old=m.positionArray;
  m.material='/Atlas/M_MetroWayside.M_MetroWayside';m.tag='';
  packMetroView(m);
  assert.equal(m.bayStreet,'emissive');assert.equal(m.positionArray,old);assert.equal(m.normalArray,undefined);
  assert.equal(m.colorArray.BYTES_PER_ELEMENT,2);
});
test('collision, murals, unusual tints and non-distant meshes remain untouched',()=>{
  for(const change of [{solid:true},{tag:'PC39/City/21'},{texture:'Poster'},{material:'Standard'},{cityCells:[]},{colorArray:floats([2])}]){
    const m={...facade(),...change},old={...m};packMetroView(m);assert.deepEqual(m,old);
  }
  const m=facade(),col=m.colorArray;col[1]=2;
  packMetroView(m);assert.equal(m.colorArray,col);assert.equal(m.bayStreet,undefined);
  const wide=facade(),p=wide.positionArray;p[2]=150000;
  packMetroView(wide);assert.equal(wide.positionArray,p);assert.equal(wide.renderOrigin,undefined);
});
