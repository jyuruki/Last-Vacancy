// Regenerate the office wall profiles with node scripts/bay-armory.mjs.
// Read only the phone game's existing GLBs. This is an offline build step.
import {readFileSync,writeFileSync} from 'node:fs';
import {WEAPONS} from '../src/data.js';
import {pathToFileURL} from 'node:url';

export function sourceMesh(id,withUV=false){
  const bytes=readFileSync(new URL('../public/assets/models/'+id+'.glb',import.meta.url));
  const length=bytes.readUInt32LE(12),gltf=JSON.parse(bytes.toString('utf8',20,20+length));
  if(gltf.nodes.some(n=>n.rotation||n.translation||n.matrix||n.scale))throw Error('Local transform on '+id);
  const bin=bytes.byteOffset+28+length;
  function values(i,n){
    const a=gltf.accessors[i],b=gltf.bufferViews[a.bufferView];
    const Type=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array})[a.componentType];
    if(!Type||b.byteStride&&b.byteStride!==n*Type.BYTES_PER_ELEMENT)throw Error('Unexpected accessors on '+id);
    return new Type(bytes.buffer,bin+(b.byteOffset||0)+(a.byteOffset||0),a.count*n);
  }
  const images=withUV?gltf.images.map(o=>{
    const view=gltf.bufferViews[o.bufferView],offset=bin-bytes.byteOffset+(view.byteOffset||0);
    return {name:o.name,bytes:bytes.subarray(offset,offset+view.byteLength)};
  }):null;
  return gltf.meshes.flatMap((m,k)=>m.primitives.map(p=>({
    positions:values(p.attributes.POSITION,3),indices:values(p.indices,1),
    ...(withUV?{uv:values(p.attributes.TEXCOORD_0,2),name:gltf.nodes.find(n=>n.mesh===k).name,images}:{}),
  })));
}

const width=240,height=108,key=(x,y)=>y*width+x;
function projection(id){
  const parts=sourceMesh(id);
  let l=Infinity,r=-Infinity,t=-Infinity,b=Infinity;
  for(const {positions:p} of parts)for(let i=0;i<p.length;i+=3){
    l=Math.min(l,p[i+2]);r=Math.max(r,p[i+2]);t=Math.max(t,p[i+1]);b=Math.min(b,p[i+1]);
  }
  const scale=Math.min(1.072/(r-l),.426/(t-b),1.973)*200;
  const mask=new Uint8Array(width*height);
  for(const {positions:p,indices:ix} of parts){
    const pts=[];
    for(let i=0;i<p.length;i+=3)pts.push([(p[i+2]-(l+r)*.5)*scale+width*.5,(p[i+1]-(t+b)*.5)*scale+height*.5]);
    for(let i=0;i<ix.length;i+=3){
      const [x0,y0]=pts[ix[i]],[x1,y1]=pts[ix[i+1]],[x2,y2]=pts[ix[i+2]];
      const xA=Math.floor(Math.min(x0,x1,x2)),xB=Math.ceil(Math.max(x0,x1,x2));
      const yA=Math.floor(Math.min(y0,y1,y2)),yB=Math.ceil(Math.max(y0,y1,y2));
      const ax=x1-x0,ay=y1-y0,bx=x2-x0,by=y2-y0,cross=ax*by-ay*bx;
      if(Math.abs(cross)<1e-7)continue;
      for(let j=yA;j<yB;j++)for(let k=xA;k<xB;k++){
        const x=k+.5-x0,y=j+.5-y0;
        const u=(x*by-y*bx)/cross,v=(y*ax-x*ay)/cross;
        if(u>=0&&v>=0&&u+v<=1)mask[key(k,j)]=1;
      }
    }
  }
  // Close isolated cracks between submeshes without closing trigger guards.
  function filter(src,fill){
    const dest=src.slice();
    for(let j=width*2;j<src.length-width*2;j++){
      for(const n of [1,-1,width,-width])if(src[j+n]===fill)dest[j]=fill;
    }
    return dest;
  }
  return filter(filter(mask,1),0);
}
function simplify(points){
  const first=points[0],end=points.at(-1),dx=end[0]-first[0],dy=end[1]-first[1],den=dx*dx+dy*dy||1;
  let split=-1,best=.76**2;
  for(let i=1;i<points.length-1;i++){
    const x=points[i][0]-first[0],y=points[i][1]-first[1];
    const t=Math.max(0,Math.min(1,(x*dx+y*dy)/den)),d=(x-t*dx)**2+(y-t*dy)**2;
    if(d>best){best=d;split=i;}
  }
  if(split<0)return [first,end];
  return [...simplify(points.slice(0,split+1)).slice(0,-1),...simplify(points.slice(split))];
}
export function profile(id){
  const mask=projection(id),edges=new Map();
  const add=(a,b)=>{if(!edges.has(a))edges.set(a,[]);edges.get(a).push(b);};
  for(let i=0;i<mask.length;i++)if(mask[i]){
    const q=i+width;
    if(!mask[i-width])add(i,i+1);
    if(!mask[i+1])add(i+1,q+1);
    if(!mask[i+width])add(q+1,q);
    if(!mask[i-1])add(q,i);
  }
  const paths=[];
  while(edges.size){
    const start=edges.keys().next().value,path=[];
    let p=start,step;
    do{
      const list=edges.get(p);
      path.push([p%width-width/2,Math.floor(p/width)-height/2]);
      let index=0;
      if(list.length>1){
        const turn=({1:width,[-1]:-width,[width]:-1,[-width]:1})[step];
        index=Math.max(0,list.indexOf(p+turn));
      }
      const [to]=list.splice(index,1);
      if(!list.length)edges.delete(p);
      step=to-p;p=to;
    }while(p!==start);
    const points=simplify([...path,path[0]]).slice(0,-1);
    const area=points.reduce((a,[x,y],i)=>{
      const [u,v]=points[(i+1)%points.length];return a+x*v-y*u;
    },0)*.5;
    if(points.length>=3&&Math.abs(area)>=6)paths.push({area,points:points.flat()});
  }
  if(!paths.length)throw Error('No outline for '+id);
  return paths.sort((a,b)=>b.area-a.area).map(p=>p.points);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const data=WEAPONS.map(({id})=>'  '+id+':'+JSON.stringify(profile(id))).join(',\n');
  writeFileSync(new URL('../src/bay/hook-profiles.js',import.meta.url),
    '// Generated from the mobile models by scripts/bay-armory.mjs\nexport const profiles={\n'+data+'\n};\n');
  console.log(WEAPONS.length,'profiles in',data.length,'characters');
}
