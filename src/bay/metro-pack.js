// Terminal Zero's non-solid station views and distant shells are generated
// once for the full line. Use the worker to reduce both transfer size and
// GPU upload. The separate boxes, walk surfaces and signs stay unchanged.
function compactTint(colors,unlit){
  // Preserve the finer gradients of the emissive rails and signs. These have
  // a stronger gain than the diffuse walls in the distance.
  const result=unlit?new Uint16Array(colors.length):new Uint8Array(colors.length);
  const scale=unlit?65535:255;
  for(let i=0;i<colors.length;i++){
    const c=colors[i];if(!(c>=0&&c<=1))return;
    result[i]=Math.round(c*scale);
  }
  return result;
}

function compactPositions(mesh,v){
  // A common 2.5 mm lattice keeps corners shared by separate blocks aligned.
  // Give each mesh a local origin. Wider stretches of track retain floats.
  let ax=Infinity,ay=Infinity,az=Infinity,bx=-Infinity,by=-Infinity,bz=-Infinity;
  for(let i=0;i<v.length;i+=3){
    ax=Math.min(ax,v[i]);ay=Math.min(ay,v[i+1]);az=Math.min(az,v[i+2]);
    bx=Math.max(bx,v[i]);by=Math.max(by,v[i+1]);bz=Math.max(bz,v[i+2]);
  }
  if(!(Math.max(bx-ax,by-ay,bz-az)<=16382))return;
  const x=Math.round((ax+bx)*2),y=Math.round((ay+by)*2),z=Math.round((az+bz)*2);
  const local=new Int16Array(v.length);
  for(let i=0;i<v.length;i+=3){
    local[i]=Math.round(v[i]*4)-x;
    local[i+1]=Math.round(v[i+1]*4)-y;
    local[i+2]=Math.round(v[i+2]*4)-z;
  }
  // Native axes are east, south, height. The scene uses east, height, south.
  mesh.renderOrigin={x:x*.0025,y:z*.0025,z:y*.0025,step:.0025};
  mesh.positionArray=local;
}

function normals(v,indices){
  // Same area weighting as BufferGeometry.computeVertexNormals. Accumulate
  // on the unrounded positions and transfer only the unit directions.
  const sum=new Float32Array(v.length),out=new Int8Array(v.length);
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
    const x=v[c]-v[b],y=v[c+1]-v[b+1],z=v[c+2]-v[b+2];
    const u=v[a]-v[b],p=v[a+1]-v[b+1],q=v[a+2]-v[b+2];
    const nx=y*q-z*p,ny=z*u-x*q,nz=x*p-y*u;
    for(let j=i;j<i+3;j++){
      const k=indices[j]*3;
      sum[k]+=nx;sum[k+1]+=ny;sum[k+2]+=nz;
    }
  }
  for(let i=0;i<v.length;i+=3){
    const x=sum[i],y=sum[i+1],z=sum[i+2],s=127/(Math.sqrt(x*x+y*y+z*z)||1);
    out[i]=Math.round(x*s);out[i+1]=Math.round(y*s);out[i+2]=Math.round(z*s);
  }
  return out;
}

export function packMetroView(mesh){
  if(mesh.bayStreet||mesh.solid!==false||mesh.texture||mesh.normalArray||mesh.cityCells)return;
  const name=mesh.material?.split('/').pop()?.split('.')[0];
  const unlit=name==='M_MetroWayside'||name==='M_CityNeon';
  if(name!=='M_MetroWayside'&&(!(name==='M_CityStreet'||name==='M_CityNeon')||
    !/^PC39\/City\/\d+\/Distant(?:\/Neon)?$/.test(mesh.tag)))return;
  const {positionArray:v,indexArray:idx,colorArray}=mesh;
  if(!v?.length||v.length%3||!idx?.length||idx.length%3||colorArray?.length!==v.length/3*4)return;
  const n=v.length/3;
  for(let i=0;i<idx.length;i++)if(idx[i]>=n)return;
  const colors=compactTint(colorArray,unlit);if(!colors)return;
  if(!unlit)mesh.normalArray=normals(v,idx);
  if(n<=65535)mesh.indexArray=new Uint16Array(idx);
  if(name!=='M_MetroWayside')compactPositions(mesh,v);
  mesh.colorArray=colors;
  mesh.bayStreet=unlit?'emissive':'surface';
}
