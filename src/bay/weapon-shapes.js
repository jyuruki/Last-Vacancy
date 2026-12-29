import * as T from 'three';
import {group,box,cyl,lit,bake} from './kit.js';
import {brass,wood} from './props.js';
import {paintFor} from './career.js';
import {lowModels} from './armory-models.js';
import {railDepth} from './weapon-parts.js';

// Geometry is generated offline from the same local models that the detailed
// view uses. Only decode visible pieces. Factory meshes are immutable and
// shared across the office, field, shops, prototype cases and visiting crews.
const decoded=new WeakMap(),factory=new Map();
const metal=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide});
metal.userData.shared=true;
function unpack(data){
  if(decoded.has(data))return decoded.get(data);
  const [n,faces,text]=data,raw=atob(text);
  const bytes=Uint8Array.from(raw,ch=>ch.charCodeAt(0)),view=new DataView(bytes.buffer);
  const pos=new Float32Array(n*3),colors=new Uint8Array(n*3),ix=new Uint16Array(faces*3);
  const c=new T.Color();
  for(let i=0;i<n;i++){
    const k=i*8;
    for(let j=0;j<3;j++)pos[i*3+j]=view.getInt16(k+2*j,true)*.0001;
    const rgb=view.getUint16(k+6,true);
    c.setRGB((rgb>>11)/31,((rgb>>5)&63)/63,(rgb&31)/31,T.SRGBColorSpace);
    colors[3*i]=Math.min(255,Math.round(c.r*306+4));
    colors[3*i+1]=Math.min(255,Math.round(c.g*306+4));
    colors[3*i+2]=Math.min(255,Math.round(c.b*306+4));
  }
  let j=8*n,last=0;
  for(let i=0;i<ix.length;i++){
    let d=bytes[j++];if(d>=128)d=(d&127)|(bytes[j++]<<7);
    ix[i]=last+=(d&1)?-(d+1)/2:d/2;
  }
  const result={pos,colors,ix,n};decoded.set(data,result);
  return result;
}
function geometry(id,keys,coat){
  const stock=coat.key==='default',cacheKey=id+'/'+keys.join();
  if(stock&&factory.has(cacheKey))return factory.get(cacheKey);
  const parts=keys.map(k=>unpack(lowModels[id][k]));
  const n=parts.reduce((s,p)=>s+p.n,0),total=parts.reduce((s,p)=>s+p.ix.length,0);
  const points=new Float32Array(n*3),tints=new Uint8Array(n*3),indices=new Uint16Array(total);
  let v=0,f=0;
  for(const p of parts){
    points.set(p.pos,3*v);tints.set(p.colors,3*v);
    for(let k=0;k<p.ix.length;k++)indices[f++]=p.ix[k]+v;
    v+=p.n;
  }
  if(!stock){
    const base=new T.Color(coat.stock),trim=new T.Color(coat.metal),mix=new T.Color();
    for(let i=0;i<n*3;i+=3){
      const light=(tints[i]*.26+tints[i+1]*.58+tints[i+2]*.16)/255;
      const stripe=Math.cos(points[i+2]*114+points[i+1]*38+Math.sin(points[i+1]*28));
      mix.copy(base).lerp(trim,Math.min(1,light*1.2+Math.max(0,stripe-.54)*1.38));
      mix.multiplyScalar(.52+light*1.28);
      tints[i]=Math.min(255,mix.r*255);tints[i+1]=Math.min(255,mix.g*255);tints[i+2]=Math.min(255,mix.b*255);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(points,3));
  geo.setAttribute('color',new T.BufferAttribute(tints,3,true));
  geo.setIndex(new T.BufferAttribute(indices,1));geo.computeVertexNormals();
  geo.computeBoundingBox();geo.computeBoundingSphere();
  if(stock){geo.userData.shared=true;factory.set(cacheKey,geo);}
  return geo;
}
function mountedSight(a,sight,rail,z,id){
  const glass=lit('#549bab'),dark='#26303b';
  const drop=railDepth(id);
  box(a,0,rail+.002-drop*.5,z,.032,drop,.046,dark);
  const y=rail+.023;
  if(sight==='Magnified'){
    cyl(a,0,y,z,.025,.139,dark,10,1,Math.PI/2);
    for(const side of [-1,1]){
      cyl(a,0,y,z+side*.062,.032,.033,'#1b2330',10,1,Math.PI/2);
      cyl(a,0,y,z+side*.08,.026,.006,glass,10,1,Math.PI/2);
    }
  }else{
    const w=sight==='Holographic'?.027:.021,d=sight==='Holographic'?.034:.015;
    box(a,0,y+.021,z,w*2,.006,d,dark);
    for(const x of [-w,w])box(a,x,y,z,.006,.048,d,dark);
    box(a,0,y,z,.004,.004,.004,lit('#ff7253'));
  }
}
export function gunArt(id='Pistol',sight='Iron',mechanism=false,finish='default',camera=false){
  const a=group(null),coat=paintFor(finish),parts=lowModels[id];
  const builtIn=id==='Marksman'&&sight==='Magnified';
  a.name=id;a.userData.finish=coat.key;
  const keys=Object.keys(parts).filter(k=>k!=='scope'||builtIn);
  let muzzle=0,rail=0;
  const add=names=>{
    const geo=geometry(id,names,coat);
    const m=new T.Mesh(geo,metal);
    m.userData.batched=true;m.name='Mobile '+names[0];
    m.castShadow=m.receiveShadow=true;
    muzzle=Math.max(muzzle,-geo.boundingBox.min.z);rail=Math.max(rail,geo.boundingBox.max.y);
    a.add(m);return m;
  };
  if(mechanism){
    add(keys.filter(k=>k==='body'||k==='scope'));
    if(parts.magazine)a.userData.magazine=add(['magazine']);
    if(parts.slide||parts.action)a.userData.action=add([parts.slide?'slide':'action']);
  }else add(keys);
  a.userData.barrel=muzzle;
  a.userData.muzzlePosition=new T.Vector3(0,Math.max(.045,rail*.75),-muzzle-.008);
  if(!camera&&!builtIn&&sight!=='Iron'){
    mountedSight(a,sight,rail,id==='Pistol'?-.04:-.1,id);bake(a);
  }
  return a;
}
export function knifeArt(finish='default'){
  const o=group(null);
  const coat=paintFor(finish),custom=coat.key!=='default';
  o.userData.finish=coat.key;
  cyl(o,0,0,0,.022,.171,wood,9);
  box(o,0,.081,0,.082,.019,.038,custom?coat.metal:brass);
  box(o,0,.187,0,.048,.193,.016,custom?coat.stock:'#aabac5');
  cyl(o,0,.311,0,.029,.084,custom?coat.metal:'#dadee7',4,0);
  if(custom)box(o,-.013,.187,0,.006,.192,.018,coat.metal);
  return bake(o);
}
