// Run node scripts/bay-armory-lod.mjs to rebuild the low detail mobile models.
// Keep the original grip frame and independently moving pieces so switching
// quality never moves the slide, muzzle, scope or the player's hands.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {MeshoptSimplifier as reducer} from 'meshoptimizer';
import {PNG} from 'pngjs';
import * as T from 'three';
import {WEAPONS} from '../src/data.js';
import {splitRigidParts,reloadKind} from '../src/bay/weapon-parts.js';
import {sourceMesh} from './bay-armory.mjs';

const pigments=new Map();
function texture({name,bytes}){
  if(!pigments.has(name)){
    const data=name==='ArsenalSurface'?readFileSync(new URL('../public/assets/textures/ArsenalFinish.png',import.meta.url)):bytes;
    pigments.set(name,PNG.sync.read(data));
  }
  return pigments.get(name);
}
function sample(tex,u,v){
  return 4*(Math.floor((u-Math.floor(u))*tex.width)+tex.width*Math.floor((v-Math.floor(v))*tex.height));
}
function reducePart({positions,uv,images},index,target){
  const atlas=texture(images.at(-1)),glow=images.find(o=>o.name==='WonderGlow'),light=glow&&texture(glow);
  const weld=new Map(),vertices=[],triangles=[],colors=[],faces=new Set();
  // Weld hard edges inside this piece only. Unreferenced vertices and
  // overlapping copies otherwise pin seams that should simplify together.
  function weldIndex(i){
    const x=positions[3*i],y=positions[3*i+1],z=positions[3*i+2];
    const k=[x,y,z].map(a=>Math.round(a*1e4)).join();
    if(!weld.has(k)){
      weld.set(k,colors.length);colors.push([0,0,0,0]);vertices.push(x,y,z);
    }
    return weld.get(k);
  }
  const p=new T.Vector3(),q=new T.Vector3(),r=new T.Vector3();
  for(let i=0;i<index.length;i+=3){
    const original=[index[i],index[i+1],index[i+2]];
    const [a,b,c]=original.map(weldIndex);
    if(a===b||a===c||b===c)continue;
    const k=[a,b,c].sort((x,y)=>x-y).join();
    if(faces.has(k))continue;
    faces.add(k);triangles.push(a,b,c);
    p.fromArray(vertices,3*a);q.fromArray(vertices,3*b);r.fromArray(vertices,3*c);
    const weight=Math.max(.0001,Math.sqrt(q.sub(p).cross(r.sub(p)).length()));
    const u0=original.reduce((x,j)=>x+uv[2*j],0)/3,v0=original.reduce((x,j)=>x+uv[2*j+1],0)/3;
    original.forEach((j,h)=>{
      const u=uv[j*2]*.56+.44*u0,v=uv[j*2+1]*.56+.44*v0;
      const o=sample(atlas,u,v),e=light&&sample(light,u,v);
      const sum=colors[triangles[triangles.length-3+h]];
      for(let channel=0;channel<3;channel++){
        const c=atlas.data[o+channel]+(light?.data[e+channel]||0)*.67;
        sum[channel]+=Math.min(255,c)*weight;
      }
      sum[3]+=weight;
    });
  }
  const [ix]=reducer.simplify(Uint32Array.from(triangles),Float32Array.from(vertices),3,
    Math.min(triangles.length,target*3),.017,['Prune']);
  if(!ix.length)throw Error('Missing mechanism');
  const map=new Map(),pixels=[],stream=[];
  let previous=0;
  for(const i of ix){
    if(!map.has(i)){
      const [r,g,b,total]=colors[i],pt=Buffer.alloc(8);
      for(let j=0;j<3;j++)pt.writeInt16LE(Math.round(vertices[i*3+j]*1e4),j*2);
      pt.writeUInt16LE(Math.round(r/total*31/255)<<11|Math.round(g/total*63/255)<<5|Math.round(b/total*31/255),6);
      pixels.push(pt);map.set(i,map.size);
    }
    const current=map.get(i),delta=current-previous;
    const d=delta<0?-delta*2-1:delta*2;
    if(d>=16384)throw Error('Oversize geometry');
    if(d>127)stream.push(128|(d&127),d>>7);else stream.push(d);
    previous=current;
  }
  const data=Buffer.concat([...pixels,Buffer.from(stream)]).toString('base64');
  return [map.size,ix.length/3,data];
}
export async function simpleModel(id){
  await reducer.ready;
  const parts={};
  for(const piece of sourceMesh(id,true)){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(piece.positions,3));
    geo.setIndex(new T.BufferAttribute(piece.indices,1));
    const separated=piece.name==='Body'&&splitRigidParts(geo,id);
    const key=piece.name==='Body'?'body':reloadKind(id)==='magazine'?'magazine':'action';
    for(const [name,part] of Object.entries(separated||{[key]:geo})){
      if(parts[name])throw Error('Duplicate part on '+id);
      parts[name]=reducePart(piece,part.index.array,name==='body'?800:name==='slide'?310:name==='scope'?155:168);
    }
  }
  return parts;
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const lines=[];
  let faces=0;
  for(const {id} of WEAPONS){
    const parts=await simpleModel(id);
    lines.push('  '+id+':'+JSON.stringify(parts));
    faces+=Object.values(parts).reduce((s,[,n])=>s+n,0);
    console.log(id,...Object.entries(parts).map(([k,v])=>k+' '+v[1]));
  }
  const asset='// Generated from the mobile GLBs by scripts/bay-armory-lod.mjs\nexport const lowModels={\n'+lines.join(',\n')+'\n};\n';
  writeFileSync(new URL('../src/bay/armory-models.js',import.meta.url),asset);
  console.log(WEAPONS.length,'models',faces,'triangles',asset.length,'bytes');
}
