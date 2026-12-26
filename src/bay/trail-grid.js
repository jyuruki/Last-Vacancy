// Verify a complete, unbroken height field before using it as an occluder.
// Snow and bare ground use the same vertices with different sets of faces.
const tag=/^TimberlineWild(Ground|Snow)$/;
export function surveyGrid(meshes){
  const source=meshes.findIndex(m=>tag.test(m.tag));
  if(source<0)return;
  const v=meshes[source].positionArray;
  if(!v||v.length<12)return;
  const ox=v[0],oz=v[1],step=v[3]-ox;
  let w=1;
  while(w*3<v.length&&v[w*3+1]===oz)w++;
  const h=v.length/(w*3);
  if(w<2||h<2||step<=0||!Number.isInteger(h))return;
  const covered=new Uint8Array(w*h);
  let total=0;
  for(const m of meshes)if(tag.test(m.tag)){
    if(!m.solid||m.visible===false||m.room>=0||m.positionArray?.length!==v.length||!m.indexArray||m.indexArray.length%6)return;
    const p=m.positionArray,idx=m.indexArray;
    for(let j=0;j<w*h;j++){
      const i=3*j;
      if(p[i]!==ox+(j%w)*step||p[i+1]!==oz+Math.floor(j/w)*step||p[i+2]!==v[i+2])return;
    }
    for(let j=0;j<idx.length;j+=6){
      const a=idx[j];
      if(covered[a]||a>=w*(h-1)||(a+1)%w===0||idx[j+1]!==a+w||idx[j+2]!==a+1||
        idx[j+3]!==a+1||idx[j+4]!==a+w||idx[j+5]!==a+w+1)return;
      covered[a]=1;total++;
    }
  }
  if(total===(w-1)*(h-1))return {w,h,source,ox:ox/100,oz:oz/100,step:step/100};
}

// A view to a whole box is blocked only if the terrain rises above its
// highest sightline along a continuous cross-section. Test actual grid
// edges. No sampled triangle centres or assumed opaque vegetation.
export class TrailRidges{
  constructor(data){
    this.grid=data.trailGrid;
    this.v=data.meshes[this.grid.source].positionArray;
    this.version=0;
  }
  prepare(p){
    if(this.version&&Math.max(Math.abs(this.x-p.x),Math.abs(this.z-p.z),Math.abs(this.y-p.y))<.34)return;
    this.x=p.x;this.y=p.y;this.z=p.z;this.version++;
  }
  blocked(c){
    if(c.test===this.version)return c.blocked;
    c.test=this.version;
    const {x,y,z,grid:g}=this;
    const dx=Math.max(x-c.bx,c.ax-x),dz=Math.max(z-c.bz,c.az-z);
    if(Math.max(dx,dz)<12)return c.blocked=false;
    const top=c.by-y-.36;
    if(dx>dz)return c.blocked=this.section(x,z,dx,c.ax,c.bx,c.az,c.bz,top,g.ox,g.oz,1,g.w,g.w,g.h);
    return c.blocked=this.section(z,x,dz,c.az,c.bz,c.ax,c.bx,top,g.oz,g.ox,g.w,1,g.h,g.w);
  }
  section(x,z,near,lo,hi,left,right,top,ox,oz,stride,cross,limit,width){
    const {step}=this.grid;
    const dir=lo>x?1:-1,far=near+(hi-lo),start=(x-ox)/step;
    // Bound the entire 68 cm eye box between updates. Choose complete
    // cross-sections on cell boundaries, also retained at reduced detail.
    const mid=z-oz,leftSpan=left-z+.36,rightSpan=right-z-.36;
    const first=dir>0?Math.ceil((start+1)/16)*16:Math.floor((start-1)/16)*16;
    const inc=16*dir;
    for(let i=first;i>=0&&i<limit;i+=inc){
      const d=(i-start)*dir*step;
      if(d>=near-.1)break;
      const t0=(d-.36)/(far-.36),t1=(d+.36)/(near+.36);
      const a=Math.floor((mid-.36+leftSpan*(leftSpan<0?t1:t0))/step);
      const b=Math.ceil((mid+.36+rightSpan*(rightSpan>0?t1:t0))/step);
      if(a<0||b>=width)continue;
      const y=(this.y+.41+top*(top>0?t1:t0))*100;
      const end=3*(stride*i+cross*b)+2;
      let k=3*(stride*i+cross*a)+2;
      if(this.v[k]<=y||this.v[end]<=y)continue;
      for(;k<=end;k+=cross*3)if(this.v[k]<=y)break;
      if(k>end)return true;
    }
    return false;
  }
}

// Keep full vertex chains along material boundaries, the edges of 16×16
// cells, and ridges with abrupt height changes. Long-distance rendering may
// simplify gentle, uninterrupted 4×4 patches between those edges.
export function slopeIndex(m,{w,h}){
  const {positionArray:v,trailIndex:idx,trailCells:cells}=m;
  const complete=new Uint8Array(w*h);
  const out=new idx.constructor(idx.length);
  function origin(i){return i-(i%w)%4-(Math.floor(i/w)%4)*w;}
  for(let i=0;i<idx.length;i+=6)complete[origin(idx[i])]++;
  for(let i=0;i<complete.length;i++){
    if(complete[i]!==16)continue;
    const height=v[i*3+2],dx=(v[(i+4)*3+2]-height)/4,dz=(v[(i+w*4)*3+2]-height)/4;
    for(let z=0;z<=4;z++)for(let x=0;x<=4;x++){
      if(Math.abs(v[(i+w*z+x)*3+2]-(height+x*dx+z*dz))>51)complete[i]=0;
    }
  }
  let n=0;
  for(const cell of cells){
    const start=n;
    for(let j=cell.start;j<cell.start+cell.length;j+=6){
      const a=idx[j],i=origin(a);
      if(complete[i]!==16){
        for(let k=0;k<6;k++)out[n++]=idx[j+k];
        continue;
      }
      if(a!==i)continue;
      const x=a%w,z=Math.floor(a/w),centre=a+2*w+2;
      const edge=(corner,step,dense)=>{
        const span=dense?1:4;
        for(let k=0;k<4;k+=span){
          out[n++]=centre;
          out[n++]=corner+k*step;
          out[n++]=corner+(k+span)*step;
        }
      };
      edge(a,w,!(x%16)||complete[a-4]!==16);
      edge(a+4*w,1,z%16===12||complete[a+4*w]!==16);
      edge(a+4*w+4,-w,x%16===12||x+4>=w||complete[a+4]!==16);
      edge(a+4,-1,!(z%16)||complete[a-4*w]!==16);
    }
    if(n-start<=cell.length*.85){
      cell.farStart=start;cell.farLength=n-start;
    }else n=start;
  }
  if(n){m.farIndex=out.slice(0,n);m.farDistance=92;}
}
