// The native forest bakes many individual needles into each stand. Split
// only known stands into trees. A different export falls back to ordinary
// spatial cells and retains its complete drawing.
const sectors=6;
function stems(m){
  const {positionArray:p,indexArray:a,colorArray:col}=m,roots=[];
  for(let i=0;i+32<a.length;i+=3){
    const y=p[a[i]*3+2],dy=p[a[i+1]*3+2]-y;
    if(dy<175||Math.abs(col[a[i]*4+3]-.91)>.01||Math.abs(p[a[i+2]*3+2]-y)>14||Math.abs(p[a[i+4]*3+2]-y)<160)continue;
    // Seven capped sides, seven open sides, or a five-sided trunk.
    const count=p[a[i+7]*3+2]-p[a[i+6]*3+2]<125?21:p[a[i+31]*3+2]-p[a[i+30]*3+2]>125?14:10;
    roots.push({start:i,trunk:count*3});i+=(count-1)*3;
  }
  return roots;
}

export function separateTrees(m){
  if(m.solid||!/^Timberline(Foliage|WildOuterWoods)$/.test(m.tag))return;
  const cells=stems(m),p=m.positionArray,a=m.indexArray;
  if(cells[0]?.start!==0)return;
  for(let i=0;i<cells.length;i++){
    const c=cells[i],end=cells[i+1]?.start??a.length;
    c.end=end;c.length=end-c.start;
    if(c.length<90*3||c.length>1650*3)return;
    const x=p[a[c.start]*3],z=p[a[c.start]*3+1];
    c.ax=c.ay=c.az=Infinity;c.bx=c.by=c.bz=-Infinity;
    for(let k=c.start;k<end;k++){
      const j=a[k]*3;
      if(Math.abs(p[j]-x)>640||Math.abs(p[j+1]-z)>640)return;
      c.ax=Math.min(c.ax,p[j]);c.ay=Math.min(c.ay,p[j+2]);c.az=Math.min(c.az,p[j+1]);
      c.bx=Math.max(c.bx,p[j]);c.by=Math.max(c.by,p[j+2]);c.bz=Math.max(c.bz,p[j+1]);
    }
  }
  return cells;
}

// Reuse authored vertices, colour and lighting for each tree. Three bands
// follow the lean of the trunk. Their widest branch tips hold the outline.
// Both versions use the very same trunk, including its base on a slope.
export function crownIndex(m,cells){
  const {positionArray:p,indexArray:a}=m;
  const out=new a.constructor(cells.length*(63+6*sectors*3));
  const tips=new Uint32Array(3*sectors),radii=new Float32Array(tips.length);
  let cursor=0;
  for(const c of cells){
    const {start,end,trunk}=c;
    const bottom=a[start]*3,top=a[start+1]*3;
    const h=p[top+2]-p[bottom+2],dx=p[top]-p[bottom],dz=p[top+1]-p[bottom+1];
    let highest=-Infinity,peak=a[start+1];
    tips.fill(peak);radii.fill(-Infinity);
    for(let k=start+trunk;k<end;k++){
      const id=a[k],i=id*3,t=(p[i+2]-p[bottom+2])/h;
      const x=p[i]-p[bottom]-dx*t,z=p[i+1]-p[bottom+1]-dz*t;
      const sector=Math.floor((Math.atan2(z,x)+Math.PI)*sectors/(2*Math.PI))%sectors;
      const radius=Math.sqrt(x*x+z*z);
      if(p[i+2]>highest){highest=p[i+2];peak=id;}
      for(let j=0;j<3;j++){
        const score=radius-h*1.14*Math.abs(t-(.31+j*.238)),b=sector+j*sectors;
        if(score>radii[b]){radii[b]=score;tips[b]=id;}
      }
    }
    for(let j=0;j<tips.length;j++)if(radii[j]===-Infinity)tips[j]=tips[j-(j%sectors)+(j+1)%sectors];
    c.farStart=cursor;
    out.set(a.subarray(start,start+trunk),cursor);cursor+=trunk;
    for(let j=0;j<sectors;j++){
      const k=(j+1)%sectors;
      out[cursor++]=tips[k];out[cursor++]=tips[j];out[cursor++]=a[start];
      for(let i=0;i<2*sectors;i+=sectors){
        out[cursor++]=tips[i+j];out[cursor++]=tips[i+k];out[cursor++]=tips[i+j+sectors];
        out[cursor++]=tips[i+j+sectors];out[cursor++]=tips[i+k];out[cursor++]=tips[i+k+sectors];
      }
      out[cursor++]=tips[2*sectors+j];out[cursor++]=tips[2*sectors+k];out[cursor++]=peak;
    }
    c.farLength=cursor-c.farStart;
  }
  m.farIndex=out.slice(0,cursor);
}

// Only decorative vegetation is eligible. Use a local uniform grid so
// normals keep their directions. No changes to trunk or terrain collision.
export function branchPositions(m){
  if(m.solid||!/^Timberline(Foliage|WildOuterWoods|Undergrowth)$/.test(m.tag))return;
  const v=m.positionArray;
  let ax=Infinity,ay=Infinity,az=Infinity,bx=-Infinity,by=-Infinity,bz=-Infinity;
  for(let i=0;i<v.length;i+=3){
    ax=Math.min(ax,v[i]);bx=Math.max(bx,v[i]);
    az=Math.min(az,v[i+1]);bz=Math.max(bz,v[i+1]);
    ay=Math.min(ay,v[i+2]);by=Math.max(by,v[i+2]);
  }
  const step=Math.max(bx-ax,by-ay,bz-az)/65532;
  if(!(step>0&&step<1.9))return;
  const dest=new Int16Array(v.length);
  const x=(ax+bx)/2,y=(ay+by)/2,z=(az+bz)/2;
  for(let i=0;i<v.length;i+=3){
    dest[i]=Math.round((v[i]-x)/step);
    dest[i+1]=Math.round((v[i+1]-z)/step);
    dest[i+2]=Math.round((v[i+2]-y)/step);
  }
  m.positionArray=dest;
  m.trailOrigin={x:x*.01,y:y*.01,z:z*.01,step:step*.01};
}
