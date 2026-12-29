import {packMetroView} from './metro-pack.js';

// Runs in the generator worker. These drawings have separate resident city
// collision boxes. Keep every position and face, group pairs of triangles by
// location and scale, and bake the tint into three bytes per vertex.
export function packCityMesh(m){
  if(m.cityCells||!/^PC39\/City\/(\d+|Backdrop)$/.test(m.tag||''))return;
  const v=m.positionArray,idx=m.indexArray,col=m.colorArray;
  if(!v?.length||!idx?.length||!col||v.length*4!==col.length*3||idx.length%6)return;
  const skyline=m.tag.endsWith('Backdrop');
  const unit=skyline?4800:700;
  const tint=new Uint8Array(v.length);
  function paint(vertex,r,g,b){
    const i=vertex*4,j=vertex*3;
    tint[j]=Math.min(255,Math.round(col[i]*r));
    tint[j+1]=Math.min(255,Math.round(col[i+1]*g));
    tint[j+2]=Math.min(255,Math.round(col[i+2]*b));
  }
  const groups=new Map(),buckets=new Uint32Array(idx.length/6),cells=[];
  for(let i=0,q=0;i<idx.length;i+=6,q++){
    let ax=Infinity,az=Infinity,ay=Infinity,bx=-Infinity,bz=-Infinity,by=-Infinity;
    for(let j=i;j<i+6;j++){
      const k=idx[j]*3,x=v[k],y=v[k+2],z=v[k+1];
      ax=Math.min(x,ax);ay=Math.min(y,ay);az=Math.min(z,az);
      bx=Math.max(x,bx);by=Math.max(y,by);bz=Math.max(z,bz);
    }
    const size=Math.max(bx-ax,by-ay,bz-az);
    // Cool skylight on the pavement and one side of a building gives
    // corners some depth. Facades retain their authored paint.
    const top=by-ay<.2,shade=!top&&bx-ax<bz-az;
    const r=top?305:shade?242:276,g=top?327:shade?252:274,blue=top?369:shade?280:271;
    if(idx[i+3]===idx[i]&&idx[i+5]===idx[i+1]){
      paint(idx[i],r,g,blue);paint(idx[i+1],r,g,blue);paint(idx[i+2],r,g,blue);paint(idx[i+4],r,g,blue);
    }else for(let k=i;k<i+6;k++)paint(idx[k],r,g,blue);
    const tier=skyline?3:size<=42?0:size<=168?1:2;
    const x=Math.floor(.5*(bx+ax)/unit),z=Math.floor(.5*(bz+az)/unit);
    const y=skyline?0:Math.floor(((by+ay)*.5-1502)/340);
    const key=((x*16384+z)*1024+y)*4+tier;
    let b=groups.get(key);
    if(b===undefined){
      groups.set(key,b=cells.length);
      cells.push({ax,ay,az,bx,by,bz,tier,length:0});
    }
    const o=cells[b];buckets[q]=b;
    o.ax=Math.min(o.ax,ax);o.ay=Math.min(o.ay,ay);o.az=Math.min(o.az,az);
    o.bx=Math.max(o.bx,bx);o.by=Math.max(o.by,by);o.bz=Math.max(o.bz,bz);o.length+=6;
  }
  const ordered=new Uint32Array(idx.length),at=new Uint32Array(cells.length);
  let start=0;
  for(let j=0;j<cells.length;j++){
    const o=cells[j];o.start=at[j]=start;start+=o.length;
    o.ax*=.01;o.ay*=.01;o.az*=.01;o.bx*=.01;o.by*=.01;o.bz*=.01;
  }
  for(let i=0,q=0;i<idx.length;i+=6,q++){
    const b=buckets[q],dest=at[b];at[b]+=6;
    for(let k=0;k<6;k++)ordered[dest+k]=idx[i+k];
  }
  m.uvArray=null;m.colorArray=tint;m.indexArray=ordered;m.cityCells=cells;
}

export function packCity(data){
  for(const m of data.meshes||[]){packCityMesh(m);packMetroView(m);}
  return data;
}
