import {NativeCollision} from '../native-collision.js';
import {decodeNativeMeshes} from '../native-runtime.js';

// The captured tower alternates two banks of rooms on opposite sides of a
// gulf. Its four or five old lift facades are not vertically aligned. Extend
// each actual floor out of a clear exterior bay and connect them to one car.
// Keep centimetres / Z-up at the boundary with the native geometry only.
export const atrium=Object.freeze({
  x:44.45,west:25.1,east:63.8,left:33.7,right:55.2,
  north:-27.65,south:-7.06,near:-11.48,far:-22.6,
  shaft:3.16,flight:2.56
});
const A=atrium,tau=Math.PI*2;
const cm=x=>Math.round(x*1e5)/1e3;
const point=(x,y,z)=>[cm(x),cm(z),cm(y)];
const clampBox=(v,a,b)=>Math.max(a,Math.min(b,v));
const levelName=n=>'L'+String(n+1).padStart(2,'0');
const paint={deck:'#475860',rail:'#c89954',ink:'#1f333e',stripe:'#f2c675',steel:'#41606c',edge:'#182f3b'};
const {deck,rail,ink,stripe,steel,edge}=paint;
const shaftLeft=A.x-A.shaft/2,shaftRight=A.x+A.shaft/2;
const climb=idx=>idx%2?-17.34:-13.71;

function selectOpening(data,room,probe,touched){
  const y=room.center[2]/100;
  const options=[];
  // Keep the door clear on both the wall and the turning area just inside it.
  for(let i=0;i<=28;i++){
    const x=room.center[0]/100+(i%2?-1:1)*Math.ceil(i/2)*.386;
    let margin=4.5;
    for(const p of touched){
      if(Math.abs(p[2]/100-y)>1.7)continue;
      const d=Math.hypot(x-p[0]/100,clampBox(p[1]/100,A.south,A.south+1.86)-p[1]/100);
      margin=Math.min(margin,d);
    }
    let clear=0,wide=0;
    for(const dz of [.68,1.23,1.9,2.47]){
      if(probe._blocked(x,A.south+dz,y,.43,1.81,false))break;
      clear++;
      for(const dx of [-.56,.56])if(!probe._blocked(x+dx,A.south+dz,y,.36,1.81,false))wide++;
    }
    const score=clear*30+wide*1.4+Math.min(3.3,margin)*3-Math.max(0,1.84-margin)*80-i*.053;
    options.push({x,clear,wide,score,margin});
  }
  return options.sort((a,b)=>b.score-a.score)[0];
}

function cutOpening(data,room,x){
  const min=cm(x-1.28),max=cm(x+1.28),wall=cm(A.south),base=room.center[2];
  const n=data.shapes.length;
  for(let i=0;i<n;i++){
    const s=data.shapes[i];
    if(s[12]!==room.id||s[0]!==0&&s[0]!==3||Math.abs(s[3]-wall)>35)continue;
    if(s[4]+s[7]/2<=base+1||s[4]-s[7]/2>base+305)continue;
    const sideways=Math.abs(Math.sin(s[9]*tau/360))>.9,across=sideways?6:5;
    if(s[sideways?5:6]>74)continue;
    const lo=s[2]-s[across]/2,hi=s[2]+s[across]/2;
    if(lo>=max||hi<=min)continue;
    // Split in place, retaining exterior corner and window trim outside the
    // opening. Do not renumber any of the generator's referenced records.
    const solid=s[11],visible=s[13];s[11]=false;s[13]=false;
    for(const [a,b] of [[lo,min],[max,hi]]){
      if(b-a<=.5)continue;
      const part=s.slice();part[2]=(a+b)/2;part[across]=b-a;
      part[11]=solid;part[13]=visible;
      data.shapes.push(part);
    }
  }
}
function navigation(data,room,y){
  const x0=A.left-1.65,x1=A.right+1.65,z0=A.far-1.65,z1=A.near+1.65;
  const loop=[[x0,z0],[A.x,z0],[x1,z0],[x1,-17.22],[x1,z1],[A.x,z1],[x0,z1],[x0,-17.22]];
  const nodes=loop.map(([x,z])=>point(x,y,z)),N=nodes.length;
  let sum=0;
  const steps=loop.map(([x,z],i)=>{
    const d=sum,[xx,zz]=loop[(i+1)%N];sum+=Math.hypot(xx-x,zz-z);return d;
  });
  const next=[],distances=[];
  for(let a=0;a<N;a++)for(let b=0;b<N;b++){
    const forward=(steps[b]-steps[a]+sum)%sum;
    next.push(a===b?a:(a+(forward<=sum*.5?1:-1)+N)%N);
    distances.push(cm(Math.min(forward,sum-forward)));
  }
  data.interiors.push({room:room.id,type:0,origin:room.center,nodes,next,distances,platforms:[],masses:[],stairs:[],
    obstacles:[[[cm(A.left-.03),cm(A.far-.03)],[cm(A.right+.03),cm(A.near+.03)]]]});
}
function stage(data,f){
  // Collision and art both consume these dimensions. Slopes give continuous
  // support across every tread, including when a phone drops a frame.
  const solid=(x,y,z,w,h,d,tilt=0,pawn=false)=>{
    data.shapes.push([pawn?3:0,0,...point(x,y,z),cm(w),cm(d),cm(h),tilt*360/tau,0,0,true,f.id,false,'Sky court']);
  };
  const part=(x,y,z,w,h,d,c,tilt=0,light=false)=>f.art.push([x,y,z,w,h,d,c,tilt,light]);
  const floor=(l,r,n,s,y,c=deck)=>{
    solid((l+r)/2,y-.127,(n+s)/2,r-l,.254,s-n);
    part((l+r)/2,y-.127,(n+s)/2,r-l,.254,s-n,c);
    part((l+r)/2,y-.283,(n+s)/2,r-l-.072,.084,s-n-.071,ink);
  };
  const railRun=(x0,z0,x1,z1,from=f.y,to=from,c=rail)=>{
    const dx=x1-x0,dz=z1-z0,dy=to-from,l=Math.hypot(dx,dz,dy);
    if(l<.06)return;
    const x=(x0+x1)/2,y=(from+to)/2,z=(z0+z1)/2,tilt=dx?Math.atan(dy/dx):0;
    const w=dx?l:.1,d=dz?l:.1;
    solid(x,y+.861,z,w,1.77,d,tilt,true);
    part(x,y+.114,z,w,.224,d,edge,tilt);
    part(x,y+.572,z,w,.059,d,steel,tilt);
    part(x,y+1.044,z,w,.082,d,c,tilt);
    const n=Math.ceil(l/2.8);
    for(let i=0;i<=n;i++){
      const t=i/n;part(x0+t*dx,from+dy*t+.541,z0+t*dz,.084,1.054,.084,steel);
    }
  };
  return {solid,part,floor,railRun};
}

function landing(data,f,flights){
  const y=f.y,{west:W,east:E,left:L,right:R,north:N,south:S,near:B,far:F}=A;
  const {solid,part,floor,railRun}=stage(data,f);
  floor(W,E,B,S,y);floor(W,E,N,F,y);
  floor(W,L,F,B,y);floor(R,E,F,B,y);
  // A waist-high parapet faces the city. Its invisible pawn wall is taller
  // than a jump, leaving lines of fire above the brass handrail.
  for(const x of [W,E])railRun(x,N,x,S);
  railRun(W,N,E,N);
  railRun(L,B,R,B);railRun(L,F,shaftLeft,F);railRun(shaftRight,F,R,F);
  for(const x of [L,R]){
    const gaps=flights.filter(a=>a.from===f||a.to===f).filter(a=>Math.abs((a.from===f?a.left:a.right)-x)<.01)
      .map(a=>a.z).sort((a,b)=>a-b);
    let start=F;
    for(const z of gaps){railRun(x,start,x,z-A.flight/2);start=z+A.flight/2;}
    railRun(x,start,x,B);
  }
  for(const [a,b] of [[W,f.x-1.25],[f.x+1.25,E]]){
    const x=(a+b)/2;
    solid(x,y+.87,S-.018,b-a,1.78,.068,0,true);
    part(x,y+.344,S-.063,b-a,.687,.105,ink);
    part(x,y+.719,S-.079,b-a,.072,.133,rail);
    part(x,y+1.059,S-.08,b-a,.054,.12,steel);
  }
  // Raised frame around the new through-door on both sides of the cut.
  for(const side of [-1,1]){
    const x=f.x+side*1.244;
    solid(x,y+1.48,S,.13,2.96,.386);part(x,y+1.48,S,.13,2.96,.386,steel);
    for(const z of [S+.204,S-.204])part(x,y+1.631,z,.073,1.77,.026,f.color,0,true);
  }
  part(f.x,y+2.996,S,2.66,.331,.42,ink);
  for(const x of [W+1.65,E-1.65]){
    // The two louvered service bays here are real, distant wave entrances.
    const right=x>A.x,z=-15.83;
    data.entrances.push({room:f.id,side:right?1:0,offset:0,depth:96,hand:1,window:false,
      threshold:point(right?E:W,y+.9,z),exit:point(x,y+.9,z),hidden:point(right?E+.62:W-.62,y+.9,z)});
  }
  for(const x of [shaftLeft,shaftRight])solid(x,y+1.91,F+1.46,.113,3.84,2.91,0,true);
  solid(A.x,y+1.91,F+.032,A.shaft,3.84,.109,0,true);
  // Reserve this space for the car and its four occupants.
  solid(A.x,y+1.5,F+1.48,A.shaft-.12,3,2.76,0,true);
}

function bridge(data,b){
  const {from,to,z,left,right}=b,y=from.y,rise=to.y-from.y,side=Math.sign(right-left);
  const {solid,part,railRun}=stage(data,from);
  const path=[[left-side*.63,y],[left,y],[left+side*8,y+rise*.5],[right-side*8,y+rise*.5],[right,to.y],[right+side*.63,to.y]];
  const w=A.flight;
  for(let j=1;j<4;j++){
    const [ax,ay]=path[j],[bx,by]=path[j+1];
    const tilt=Math.atan((by-ay)/(bx-ax)),x=(ax+bx)/2,h=(ay+by)/2,length=Math.hypot(bx-ax,by-ay);
    // Inset along the face normal. A vertical-only offset leaves a narrow
    // crack at each upper lip. Slow residents must never lose floor contact.
    solid(x+.105*Math.sin(tilt),h-.105*Math.cos(tilt),z,length+.046,.21,w,tilt);
    part(x,h-.137/Math.cos(tilt),z,length,.174,w,ink,tilt);
    if(j===2)part(x,h-.055,z,length,.11,w,steel);
    else for(let i=0;i<16;i++){
      const t=(i+.5)/16,x=ax+(bx-ax)*t,y=ay+(by-ay)*t;
      part(x,y-.087,z,.506,.181,w,deck);
      part(x-side*.202,y+.012,z,.074,.018,w-.06,i%4?rail:stripe,0,i%4===0);
    }
    for(const s of [-1,1]){
      const zz=z+s*w/2;
      railRun(ax,zz,bx,zz,ay,by,stripe);
      part(x,h-.179,zz,length,.052,.071,from.color,tilt,true);
    }
  }
  const route=path.map(([x,y])=>point(x,y,z)),half=cm(w/2-.102);
  data.passages.push({a:from.id,b:to.id,path:route,side:side<0?0:1,width:half,widths:route.map(()=>half),style:1,
    navigationOnly:true,atriumFlight:true,gateDepth:cm((Math.abs(right-left)+1.26)*.5)});
}
function door(data,f){
  const side=f.source,edgeIndex=data.passages.length,y=f.y,x=f.x,z=A.south;
  const gate=point(x,y,z);
  data.passages.push({a:side.id,b:f.id,path:[point(x,y,z+.83),point(x,y,z-.83)],side:2,width:117,widths:[117,117],style:0,gateDepth:83});
  data.stations.push({kind:1,id:'GalleryDoor'+f.index,item:'Shutter',room:side.id,edge:edgeIndex,position:gate,forward:[0,1,0],
    approach:point(x,y+1,z+1.43),use:point(x,y+1.14,z),yaw:90,label:'Sky court',price:0,stock:0});
  const lift=data.stations.find(i=>i.kind===8&&data.rooms[i.room]?.center[2]===side.center[2]);
  if(lift){
    Object.assign(lift,{room:f.id,position:point(A.x,y,A.far),approach:point(A.x,y+1,A.far-1.63),use:point(A.x,y+1.18,A.far-.146),
      forward:[0,-1,0],yaw:-90,label:f.name,art:null});
  }
}

export function extendAtrium(data){
  if(data.venue!=='Vertigo')return;
  const levels=[...new Set(data.rooms.map(r=>r.center[2]))].sort((a,b)=>a-b);
  const entrances=levels.map(h=>data.rooms.filter(r=>r.center[2]===h&&Math.abs(r.center[1])<1)
    .sort((a,b)=>Math.abs(a.center[0]-4445)-Math.abs(b.center[0]-4445))[0]);
  // Avoid touching incompatible custom or future floor plans.
  if(!levels.length||entrances.some(r=>!r||r.half[1]!==706||Math.abs(r.center[0]-4445)>1300))return;
  const probe=new NativeCollision(decodeNativeMeshes(data),{});
  const touched=[data.spawn.feet,...data.stations.filter(i=>i.kind!==8).map(i=>i.position),
    ...data.entrances.map(i=>i.threshold),...data.passages.flatMap(p=>[p.path[0],p.path.at(-1)])];
  const floors=entrances.map((r,i)=>{
    const aim=selectOpening(data,r,probe,touched);
    const y=r.center[2]/100,id=data.rooms.length+i;
    return {id,index:i,y,source:r,x:aim.x,aim,art:[],name:levelName(i)+'  /  Sky court',
      color:['#67d7c5','#ffaf61','#87c8f3','#e89fc5','#bfcf87'][i%5]};
  });
  const flights=floors.slice(1).map((f,i)=>({from:floors[i],to:f,z:climb(i),left:i%2?A.right:A.left,right:i%2?A.left:A.right}));
  for(const f of floors){
    cutOpening(data,f.source,f.x);
    const r={id:f.id,module:f.source.module,name:f.name,district:f.source.district,zone:f.source.zone,
      districtSeed:f.source.districtSeed,role:0,height:480,center:point(A.x,f.y,(A.south+A.north)/2),
      half:[cm((A.east-A.west)/2),cm((A.south-A.north)/2)],atrium:true};
    data.rooms.push(r);if(data.roomOpen)data.roomOpen.push(false);
    navigation(data,r,f.y);door(data,f);landing(data,f,flights);
  }
  for(const flight of flights)bridge(data,flight);
  return {floors,flights};
}
