// Spatial cells are made in the same order as the captured solid triangles.
// That order matters for coincident floors, hits, and live trail closures.
export const TRIANGLE_CELL=5.12;

export function addTriangleBins(grid,{positions:p,indices:i,start}){
  const {cell,bounds:{min,max},meshBins}=grid;
  for(let k=0;k+2<i.length;k+=3){
    const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3;
    if(Math.max(a,b,c)+2>=p.length)continue;
    const ax=Math.min(p[a],p[b],p[c])/100,bx=Math.max(p[a],p[b],p[c])/100;
    const az=Math.min(p[a+1],p[b+1],p[c+1])/100,bz=Math.max(p[a+1],p[b+1],p[c+1])/100;
    const ay=Math.min(p[a+2],p[b+2],p[c+2])/100,by=Math.max(p[a+2],p[b+2],p[c+2])/100;
    min.x=Math.min(min.x,ax);min.y=Math.min(min.y,ay);min.z=Math.min(min.z,az);
    max.x=Math.max(max.x,bx);max.y=Math.max(max.y,by);max.z=Math.max(max.z,bz);
    for(let x=Math.floor(ax/cell);x<=Math.floor(bx/cell);x++)for(let z=Math.floor(az/cell);z<=Math.floor(bz/cell);z++){
      const key=x+','+z;
      let list=meshBins.get(key);
      if(!list)meshBins.set(key,list=[]);
      list.push(start+k/3);
    }
  }
}

export function prepareTriangleBins(meshes){
  const meshBins=new Map(),bounds={min:{x:Infinity,y:Infinity,z:Infinity},max:{x:-Infinity,y:-Infinity,z:-Infinity}};
  const grid={cell:TRIANGLE_CELL,bounds,meshBins};
  let start=0;
  for(const raw of meshes)if(raw.solid){
    const {positionArray:positions,indexArray:indices}=raw;
    if(!positions||!indices)return null;
    if(!positions.length||!indices.length)continue;
    addTriangleBins(grid,{positions,indices,start});
    start+=Math.floor(indices.length/3);
  }
  if(!meshBins.size)return null;
  let length=0;
  for(const list of meshBins.values())length+=list.length;
  const cells=new Int32Array(4*meshBins.size),ids=new Uint32Array(length);
  let cell=0,cursor=0;
  for(const [key,list] of meshBins){
    const sep=key.indexOf(',');
    cells[cell++]=Number(key.slice(0,sep));cells[cell++]=Number(key.slice(sep+1));
    cells[cell++]=cursor;cells[cell++]=list.length;
    ids.set(list,cursor);cursor+=list.length;
  }
  return {cell:TRIANGLE_CELL,count:start,bounds,cells,ids};
}

export function restoreTriangleBins(grid,pack){
  const {cells,ids,bounds}=pack;
  grid.bounds.expandByPoint(bounds.min);grid.bounds.expandByPoint(bounds.max);
  for(let i=0;i<cells.length;i+=4){
    const start=cells[i+2];
    grid.meshBins.set(cells[i]+','+cells[i+1],ids.subarray(start,start+cells[i+3]));
  }
}
