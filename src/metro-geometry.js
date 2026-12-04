// Write the centimetre-based primitives consumed by both drawing and collision.
export const point = (x,y,z) => ({x,y,z});
export const cm = p => [p.x*100,p.z*100,p.y*100];
export function geometry(data) {
  const rooms=[];
  function room(station,name,x,y,z,hx,hz,height,kind) {
    const id=data.rooms.length;
    const r={id,x,y,z,hx,hz,height,name,kind,stationId:station.id,openings:[[],[],[],[]],obstacles:[]};
    rooms.push(r);
    data.rooms.push({id,module:70,name,district:0,zone:station.id,role:id,districtSeed:station.id,center:cm(r),half:[100*hx,100*hz],height:height*100,bay:[-1,0,0,0],metroKind:kind});
    return r;
  }
  function box(r,finish,x,y,z,w,h,d,solid=false,type=0,pitch=0,yaw=0,roll=0) {
    if (Math.min(w,h,d)<=0) return;
    data.shapes.push([type,finish,x*100,z*100,y*100,w*100,d*100,h*100,pitch,yaw,roll,solid,r?.id??-1,true]);
  }
  function label(r,text,x,y,z,yaw=0,height=.38,color=[242,233,208]) {
    data.texts.push({room:r.id,text,position:cm(point(x,y,z)),height:height*100,yaw,rotation:[0,yaw,0],color});
  }
  function lamp(r,x,y,z,color=[241,221,179],reach=20) {
    data.lights.push({room:r.id,position:cm(point(x,y,z)),color,intensity:245,reach:reach*100,shadow:false});
  }
  function entrance(r,x,y,z) {
    const exit=cm(point(x,y+.9,z));
    data.entrances.push({room:r.id,side:0,offset:0,hand:1,window:false,depth:100,exit,threshold:exit,hidden:exit});
  }
  function block(r,x,z,w,d) { r.obstacles.push([[x-w/2,z-d/2],[x+w/2,z+d/2]]); }
  function cut(r,side,at,half) { r.openings[side].push([at-half,at+half]); }
  function wall(r,side,finish=7,trim=12) {
    const xWall=side<2, along=xWall?'z':'x', half=xWall?r.hz:r.hx;
    let start=r[along]-half;
    const end=r[along]+half;
    const across=(xWall?r.x:r.z)+(side%2?1:-1)*(xWall?r.hx:r.hz);
    const segment=(lo,hi)=>{
      if (hi-lo<.04) return;
      const mid=(lo+hi)/2, x=xWall?across:mid,z=xWall?mid:across;
      box(r,finish,x,r.y+r.height/2,z,xWall?.20:hi-lo,r.height,xWall?hi-lo:.20,true);
      box(r,trim,x,r.y+Math.min(1.48,r.height*.58),z,xWall?.226:hi-lo,.18,xWall?hi-lo:.226);
    };
    for (const [lo,hi] of r.openings[side].sort((a,b)=>a[0]-b[0])) {
      segment(start,Math.min(end,lo)); start=Math.max(start,hi);
    }
    segment(start,end);
  }
  function floor(r,finish=6,hole=null) {
    const x0=r.x-r.hx,x1=r.x+r.hx,z0=r.z-r.hz,z1=r.z+r.hz;
    const slab=(a,b,c,d)=>box(r,finish,(a+b)/2,r.y-.11,(c+d)/2,b-a,.22,d-c,true);
    if (!hole) { slab(x0,x1,z0,z1); return; }
    const [a,b,c,d]=hole;
    slab(x0,a,z0,z1); slab(b,x1,z0,z1); slab(a,b,z0,c); slab(a,b,d,z1);
    block(r,(a+b)/2,(c+d)/2,b-a,d-c);
  }
  function floorWithStairwells(r, finish, holes) {
    const sorted = [...holes].sort((a,b)=>a[0]-b[0]);
    let edge = r.x-r.hx;
    const slab = (left,right,back,front) => box(r,finish,(left+right)/2,r.y-.11,(back+front)/2,right-left,.22,front-back,true);
    for (const [a,b,c,d] of sorted) {
      slab(edge,a,r.z-r.hz,r.z+r.hz);
      slab(a,b,r.z-r.hz,c);
      slab(a,b,d,r.z+r.hz);
      block(r,(a+b)/2,(c+d)/2,b-a,d-c);
      edge = b;
    }
    slab(edge,r.x+r.hx,r.z-r.hz,r.z+r.hz);
  }
  function link(a,b,path,half,owner,{steps=true,rails=false,finish=6,solid=true}={}) {
    const start=path[0],end=path[path.length-1], dx=end.x-start.x,dz=end.z-start.z;
    const side=Math.abs(dx)>Math.abs(dz)?(dx>0?1:0):(dz>0?3:2);
    data.passages.push({a:a.id,b:b.id,side,style:0,width:half*100,widths:path.map(()=>half*100),gateDepth:Math.max(Math.abs(dx),Math.abs(dz))*50,path:path.map(cm)});
    for(let i=1;i<path.length;i++) {
      const p=path[i-1],q=path[i],dx=q.x-p.x,dz=q.z-p.z,dy=q.y-p.y,span=Math.hypot(dx,dz),len=Math.hypot(span,dy);
      if(span<.001)continue;
      const yaw=Math.atan2(dz,dx)*180/Math.PI, pitch=Math.atan2(dy,span)*180/Math.PI;
      const x=(p.x+q.x)/2,z=(p.z+q.z)/2,y=(p.y+q.y)/2;
      box(owner,finish,x,y-.10*len/span,z,len+.025,.20,half*2,solid,0,pitch,yaw);
      if(Math.abs(dy)>.15 && steps) {
        const count=Math.ceil(Math.abs(dy)/.175);
        for(let k=0;k<count;k++) {
          const t=(k+.5)/count;
          box(owner,k%8===0?4:8,p.x+dx*t,p.y+dy*t+.012,p.z+dz*t,span/count,Math.abs(dy)/count,half*2,false,0,0,yaw);
        }
      }
      if(rails) for(const sign of [-1,1]) {
        const rx=x-sign*dz/span*(half-.08),rz=z+sign*dx/span*(half-.08);
        box(owner,4,rx,y+1.02,rz,len,.09,.085,false,0,pitch,yaw);
        box(owner,17,rx,y+.44,rz,len,.88,.10,true,0,pitch,yaw);
      }
    }
  }
  function around(r,side,cross) {
    return side<2?point(r.x+(side?1:-1)*r.hx,r.y,cross):point(cross,r.y,r.z+(side===3?1:-1)*r.hz);
  }
  function join(a,b,side,cross,half,options={}) {
    const p=around(a,side,cross), q=around(b,side^1,cross), path=[p];
    cut(a,side,cross,half+.14);cut(b,side^1,cross,half+.14);
    if(Math.abs(p.y-q.y)>.2) {
      const span=Math.hypot(q.x-p.x,q.z-p.z), dx=(q.x-p.x)/span,dz=(q.z-p.z)/span, apron=Math.min(1.45,span*.12);
      path.push(point(p.x+dx*apron,p.y,p.z+dz*apron),point(q.x-dx*apron,q.y,q.z-dz*apron));
    }
    path.push(q);link(a,b,path,half,options.owner||a,options);
    return path;
  }
  return {rooms,room,box,floor,floorWithStairwells,block,wall,cut,link,join,around,label,lamp,entrance};
}
