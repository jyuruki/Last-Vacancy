import {prepareTriangleBins} from '../native-triangle-grid.js';
import {surveyGrid,slopeIndex} from './trail-grid.js';
import {separateTrees,crownIndex,branchPositions} from './trail-woods.js';

// The unwalkable mountain backdrop is a curtain of concentric rings. Keep
// the complete shared rim and all its corners. Each short span of that rim
// fans out to one interval of the coarser rings behind it.
export function trimHorizon(m){
  if(m.tag!=='TimberlineWildHorizon'||m.solid)return;
  const {positionArray:v,indexArray:idx,colorArray:rgba}=m;
  const width=idx[2],rows=v.length/(3*width);
  if(width<128||rows<8||!Number.isInteger(rows)||idx.length!==(rows-1)*width*6)return;
  for(let i=0;i<width*(rows-1);i++){
    const next=(i+1)%width?i+1:i+1-width,o=i*6;
    if(idx[o]!==i||idx[o+1]!==next||idx[o+2]!==i+width||
      idx[o+3]!==next||idx[o+4]!==next+width||idx[o+5]!==i+width)return;
  }
  const columns=[0],levels=[1];
  for(let i=1;i<width;i++){
    const a=(i-1)*3,b=i*3,c=(i+1)%width*3;
    if(i-columns.at(-1)>=4||Math.abs((v[b]-v[a])*(v[c+1]-v[b+1])-(v[b+1]-v[a+1])*(v[c]-v[b]))>1)columns.push(i);
  }
  for(let i=2;i<rows-1;i+=2)levels.push(i);
  levels.push(rows-1);
  const n=columns.length,count=width+levels.length*n;
  if(count>=v.length/3)return;
  const positions=new Float32Array(count*3),colors=new Float32Array(count*4);
  const triangles=new Uint32Array((width+n+(levels.length-1)*2*n)*3);
  positions.set(v.subarray(0,width*3));colors.set(rgba.subarray(0,width*4));
  let cursor=0;
  for(let k=0;k<levels.length;k++){
    const at=width+k*n;
    for(let j=0;j<n;j++){
      const src=levels[k]*width+columns[j],a=at+j,b=at+(j+1)%n;
      for(let l=0;l<3;l++)positions[a*3+l]=v[src*3+l];
      for(let l=0;l<4;l++)colors[a*4+l]=rgba[src*4+l];
      if(k===0){
        const end=columns[j+1]??width;
        for(let i=columns[j];i<end;i++){
          triangles[cursor++]=i;triangles[cursor++]=(i+1)%width;triangles[cursor++]=a;
        }
        triangles[cursor++]=end%width;
      }else{
        triangles[cursor++]=a-n;triangles[cursor++]=b-n;triangles[cursor++]=a;
        triangles[cursor++]=b-n;
      }
      triangles[cursor++]=b;triangles[cursor++]=a;
    }
  }
  m.positionArray=positions;m.colorArray=colors;m.indexArray=triangles;
  m.vertexCount=count;m.indexCount=triangles.length;
}

// Vertex colour is already linear. All eligible surfaces are opaque and
// untextured. Averaging before partitioning keeps lighting continuous at
// the edges of cells, including edges outside the current field of view.
export function packTrailMesh(m,grid){
  if(m.trailCells||m.visible===false||m.texture||!/^Timberline/.test(m.tag)||/Water|Creek/i.test(m.material))return;
  if(!m.positionArray?.length||!m.indexArray?.length||m.indexArray.length%3||m.positionArray.length*4!==m.colorArray?.length*3)return;
  trimHorizon(m);
  const {positionArray:v,indexArray:idx,colorArray:rgba}=m;
  const colors=new Uint8ClampedArray(v.length),norm=new Int8Array(v.length),sum=new Float32Array(v.length);
  for(let i=0,j=0;i<v.length;i+=3,j+=4){
    colors[i]=rgba[j]*255;colors[i+1]=rgba[j+1]*255;colors[i+2]=rgba[j+2]*255;
  }
  const unit=m.tag==='TimberlineWildHorizon'?5600:1450;
  const trees=separateTrees(m);
  const slope=grid&&/^TimberlineWild(Ground|Snow)$/.test(m.tag);
  const groups=new Map(),bucket=trees?null:new Uint32Array(idx.length/3),cells=trees||[];
  for(let i=0,q=0;i<idx.length;i+=3,q++){
    const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
    const x1=v[c]-v[b],y1=v[c+1]-v[b+1],z1=v[c+2]-v[b+2];
    const x2=v[a]-v[b],y2=v[a+1]-v[b+1],z2=v[a+2]-v[b+2];
    const nx=y1*z2-z1*y2,ny=z1*x2-x1*z2,nz=x1*y2-y1*x2;
    sum[a]+=nx;sum[a+1]+=ny;sum[a+2]+=nz;
    sum[b]+=nx;sum[b+1]+=ny;sum[b+2]+=nz;
    sum[c]+=nx;sum[c+1]+=ny;sum[c+2]+=nz;
    if(trees)continue;
    const ax=Math.min(v[a],v[b],v[c]),bx=Math.max(v[a],v[b],v[c]);
    const az=Math.min(v[a+1],v[b+1],v[c+1]),bz=Math.max(v[a+1],v[b+1],v[c+1]);
    const ay=Math.min(v[a+2],v[b+2],v[c+2]),by=Math.max(v[a+2],v[b+2],v[c+2]);
    const vertex=slope?idx[i-i%6]:0;
    const key=slope?Math.floor((vertex%grid.w)/16)*65536+Math.floor(vertex/(grid.w*16)):
      Math.floor((ax+bx)*.5/unit)*65536+Math.floor((az+bz)*.5/unit);
    let index=groups.get(key);
    if(index===undefined){
      groups.set(key,index=cells.length);
      cells.push({ax,ay,az,bx,by,bz,length:0});
    }
    bucket[q]=index;
    const cell=cells[index];
    cell.ax=Math.min(ax,cell.ax);cell.ay=Math.min(ay,cell.ay);cell.az=Math.min(az,cell.az);
    cell.bx=Math.max(bx,cell.bx);cell.by=Math.max(by,cell.by);cell.bz=Math.max(bz,cell.bz);
    cell.length+=3;
  }
  for(let i=0;i<sum.length;i+=3){
    const x=sum[i],y=sum[i+1],z=sum[i+2],f=127/(Math.sqrt(x*x+y*y+z*z)||1);
    norm[i]=Math.round(x*f);norm[i+1]=Math.round(y*f);norm[i+2]=Math.round(z*f);
  }
  const Order=v.length/3<65536?Uint16Array:Uint32Array;
  const order=trees?new Order(idx):new Order(idx.length),at=new Uint32Array(cells.length);
  let start=0;
  for(const [j,cell] of cells.entries()){
    cell.start=at[j]=start;start+=cell.length;
    cell.ax=cell.ax*.01-.01;cell.ay=cell.ay*.01-.01;cell.az=cell.az*.01-.01;
    cell.bx=cell.bx*.01+.01;cell.by=cell.by*.01+.01;cell.bz=cell.bz*.01+.01;
  }
  for(let i=0,q=0;!trees&&i<idx.length;i+=3,q++){
    const b=bucket[q],j=at[b];at[b]+=3;
    order[j]=idx[i];order[j+1]=idx[i+1];order[j+2]=idx[i+2];
  }
  m.normalArray=norm;m.colorArray=new Uint8Array(colors.buffer);m.uvArray=null;m.trailCells=cells;
  if(m.solid)m.trailIndex=order;else m.indexArray=order;
  if(trees){m.farDistance=46;crownIndex(m,trees);}
  if(slope)slopeIndex(m,grid);
  branchPositions(m);
}

// Individual stands can discard their float colours and UVs immediately
// after decoding. The reserve's dressing pass still needs the native creek
// and ground, so wait until that pass has finished to pack the rest.
export function packStand(mesh){
  if(!mesh.solid&&/^Timberline(Foliage|WildOuterWoods|Undergrowth)$/.test(mesh.tag))packTrailMesh(mesh);
}

export function packTrails(data){
  if(data.venue!=='Nature'||!data.meshes)return data;
  data.trailGrid??=surveyGrid(data.meshes);
  for(const m of data.meshes)packTrailMesh(m,data.trailGrid);
  data.trailBins??=prepareTriangleBins(data.meshes);
  return data;
}
