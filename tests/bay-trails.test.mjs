import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {packTrails,trimHorizon} from '../src/bay/trail-pack.js';
import {surveyGrid,TrailRidges} from '../src/bay/trail-grid.js';
import {drawTrail,fitPanorama} from '../src/bay/field-view.js';
import {NativeCollision} from '../src/native-collision.js';

function hill(w=49,h=33,raise=()=>0){
  const p=[],idx=[];
  for(let z=0;z<h;z++)for(let x=0;x<w;x++){
    p.push(x*100,z*100,raise(x,z));
    const i=z*w+x;
    if(x<w-1&&z<h-1)idx.push(i,i+w,i+1,i+1,i+w,i+w+1);
  }
  return {tag:'TimberlineWildSnow',solid:true,room:-1,visible:true,
    positionArray:Float32Array.from(p),indexArray:Uint32Array.from(idx),
    colorArray:new Float32Array(w*h*4).fill(.71),uvArray:new Float32Array(w*h*2)};
}
function unpack(mesh){
  const m=new T.Mesh(new T.BufferGeometry(),new T.MeshLambertMaterial());
  m.geometry.setIndex(new T.BufferAttribute(mesh.trailIndex.slice(),1));m.userData.nativeSource=mesh;
  return m;
}

test('Worker collision table keeps the complete ordered solid set independent of every visual index change',()=>{
  const h=hill(49,33,(x,z)=>2*x+9*z);
  const data={venue:'Nature',meshes:[h,{...hill(4,3),visible:false}],trailClosures:[{a:0,b:1,meshes:[1]}]};
  const w={rooms:[{opened:true},{opened:false}]};
  const old=new NativeCollision(data,w),v=h.positionArray,i=h.indexArray.slice();
  packTrails(data);packTrails(data);
  const next=new NativeCollision(data,w);
  assert.equal(next.triangleCount,old.triangleCount);
  assert.deepEqual(next.bounds,old.bounds);assert.deepEqual(next.meshBins,old.meshBins);
  assert.equal(next.meshes[1].reference.enabled,true);w.rooms[1].opened=true;
  assert.equal(next.meshes[1].reference.enabled,false);
  const m=unpack(h);
  drawTrail(m,[{position:new T.Vector3(120,17,84)}],box=>box.max.x<32,false);
  assert.equal(h.positionArray,v);assert.deepEqual(i,h.indexArray);
  assert.equal(h.uvArray,null);assert.equal(h.colorArray.length,v.length);
  assert.ok(h.colorArray.every(n=>n===181));
  assert.equal(h.normalArray.length,v.length);
  const n=new T.Vector3(.02,.09,-1).normalize();
  for(let k=0;k<v.length;k+=3)assert.ok(new T.Vector3().fromArray(h.normalArray,k).divideScalar(127).distanceTo(n)<.008);
  for(let j=0;j<71;j++){
    const x=(j*5.82)%45,z=(j*2.5)%32;
    assert.equal(next.groundY(x,z,4),old.groundY(x,z,4));
  }
});

test('Coarse slopes retain the exact footprint, winding and boundary vertices of every complete and partial snow cell',()=>{
  const w=63,v=hill(w,47,(x,z)=>x===8&&z===8?112:0);
  const ground={...v,tag:'TimberlineWildGround'};
  const faces=[[],[]];
  for(let i=0;i<v.indexArray.length;i+=6){
    const first=v.indexArray[i];
    faces[Number(first%w+Math.floor(first/w)*.35>41)].push(...v.indexArray.subarray(i,i+6));
  }
  v.indexArray=Uint32Array.from(faces[0]);ground.indexArray=Uint32Array.from(faces[1]);
  const data=packTrails({venue:'Nature',meshes:[v,ground]});
  assert.equal(data.trailGrid.w,w);
  function edges(list){
    const rim=new Set();
    let total=0;
    for(let i=0;i<list.length;i+=3){
      const a=list[i],b=list[i+1],c=list[i+2];
      const area=(c%w-a%w)*(Math.floor(b/w)-Math.floor(a/w))-(b%w-a%w)*(Math.floor(c/w)-Math.floor(a/w));
      assert.ok(area>0);total+=area;
      for(const [p,q] of [[a,b],[b,c],[c,a]]){
        if(!rim.delete(q+' '+p))rim.add(p+' '+q);
      }
    }
    return {rim,total};
  }
  for(const raw of data.meshes){
    assert.ok(raw.farIndex.length<raw.indexArray.length*.5);
    for(const c of raw.trailCells)if(c.farLength){
      const near=raw.trailIndex.subarray(c.start,c.start+c.length);
      const far=raw.farIndex.subarray(c.farStart,c.farStart+c.farLength);
      assert.deepEqual(edges(far),edges(near));
    }
  }
});

test('Hiding, emerging, stereo visibility and distance hysteresis only upload changed views',()=>{
  const h=hill(),m=unpack(packTrails({venue:'Nature',meshes:[h]}).meshes[0]);
  const near={position:new T.Vector3(10,1.4,10)},far={position:new T.Vector3(-152,8,80)};
  const show=(eye,visible=()=>true)=>drawTrail(m,eye,visible,false);
  const {index,drawRange}=m.geometry;
  assert.ok(show([far]));
  const n=drawRange.count;
  assert.ok(n<h.indexArray.length*.5);
  const old=index.version;show([far]);assert.equal(index.version,old);
  assert.ok(show([far,near]));assert.equal(drawRange.count,h.indexArray.length);
  assert.ok(!show([near],()=>false));assert.equal(drawRange.count,0);
  assert.ok(show([near],b=>b.min.x>0));assert.ok(drawRange.count>0&&drawRange.count<h.indexArray.length);
  assert.ok(show([far]));assert.equal(drawRange.count,n);
});

test('Ridges require a continuous, complete cross section above the sightline even as the camera moves',()=>{
  const v=hill(65,49,(x,z)=>x===16||z===32?600:0);
  const data=packTrails({venue:'Nature',meshes:[v]});
  const ridges=new TrailRidges(data);
  const tree={ax:30,bx:31,ay:0,by:3,az:20,bz:23};
  ridges.prepare(new T.Vector3(1,1.75,23));assert.ok(ridges.blocked(tree));
  assert.ok(!ridges.blocked({...tree,test:0,by:24}));
  ridges.prepare(new T.Vector3(1,18,23));assert.ok(!ridges.blocked(tree));
  ridges.prepare(new T.Vector3(29,1.75,12));assert.ok(!ridges.blocked(tree));
  ridges.prepare(new T.Vector3(29,1.75,43));assert.ok(ridges.blocked(tree));
  v.indexArray=v.indexArray.slice(6);
  assert.equal(surveyGrid([v]),undefined);
  v.indexArray=Uint32Array.from([...v.indexArray.slice(0,6),...v.indexArray]);
  assert.equal(surveyGrid([v]),undefined);
});

test('A distant ring closes over the original inner seam and preserves the last row and every corner',()=>{
  const width=160,rows=13,p=[],idx=[];
  for(let r=0;r<rows;r++)for(let i=0;i<width;i++){
    let x=i<40?i:i<80?40:i<120?120-i:0,z=i<40?0:i<80?i-40:i<120?40:160-i;
    p.push((x-20)*(r+4),(z-20)*(r+4),r*50);
    const a=r*width+i,b=r*width+(i+1)%width;
    if(r<rows-1)idx.push(a,b,a+width,b,b+width,a+width);
  }
  const m={positionArray:Float32Array.from(p),indexArray:Uint32Array.from(idx),colorArray:new Float32Array(rows*width*4),tag:'TimberlineWildHorizon'};
  trimHorizon(m);
  assert.ok(m.indexArray.length<idx.length*.3);
  assert.deepEqual(Array.from(m.positionArray.slice(0,3*width)),p.slice(0,3*width));
  assert.ok(m.indexArray.every(v=>v<m.positionArray.length/3));
  assert.equal(m.positionArray.at(-1),(rows-1)*50);
  const rim=[];
  for(let i=0;i<m.indexArray.length;i+=3){
    const [a,b]=m.indexArray.subarray(i,i+2);
    if(a<width&&b<width){rim.push(a);assert.equal(b,(a+1)%width);}
  }
  assert.equal(rim.length,width);
});

test('Only a background sky uses far-depth projection, including the portal camera',()=>{
  const sky=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({fog:false,depthWrite:false}));
  fitPanorama(sky);assert.ok(sky.frustumCulled);
  sky.renderOrder=100000;fitPanorama(sky);assert.ok(!sky.frustumCulled);
  const shader={vertexShader:'#include <project_vertex>'};sky.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/gl_Position.z = gl_Position.w/);
  assert.equal(sky.material.depthWrite,false);
});
