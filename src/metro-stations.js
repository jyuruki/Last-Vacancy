import {point} from './metro-geometry.js';
const BANDS=[10,14,16,35,4];
const offset=(p,u,v,up=0)=>p.axis==='x'?point(p.x+u,p.y+up,p.z+v):point(p.x-v,p.y+up,p.z+u);
function platform(g,s,p,hall) {
  const horizontal=p.axis==='x',L=p.halfAlong,band=BANDS[p.lineId],side=horizontal?2:1;
  const box=(owner,finish,u,v,h,wu,wv,wh,solid=false)=>{
    const a=offset(p,u,v,h);
    g.box(owner,finish,a.x,a.y,a.z,horizontal?wu:wv,wh,horizontal?wv:wu,solid);
  };
  const name=s.name+' / '+['Nami','Akane','Kiku','Sora','Hikari'][p.lineId];
  const deck=(face)=>{
    const edge=3.27,outer=face>0?12.60:15.40,v=face*(outer+edge)/2,width=(outer-edge)/2,center=offset(p,0,v);
    const r=g.room(s,name+(face>0?' platform':' return platform'),center.x,center.y,center.z,horizontal?L:width,horizontal?width:L,p.height,'platform');
    const stairV=face*8.4,top=-L+20.0,bottom=-L+9.2,low=offset(p,bottom,stairV),high=offset(p,top,stairV);
    const hole=horizontal?[low.x,high.x,low.z-1.5,low.z+1.5]:[low.x-1.5,low.x+1.5,low.z,high.z];
    g.floor(r,6,hole);
    box(r,4,0,face*(edge+.19),.015,L*2,.35,.024);
    box(r,band,0,face*(edge+.44),.018,L*2,.08,.022);
    const outside=horizontal?(face>0?3:2):(face>0?0:1);
    if(face>0)g.join(hall,r,side,horizontal?s.x:s.z,p.stairHalf,{rails:true});
    g.wall(r,outside,8,band);
    for(const u of [-L+5,-L*.44,0,L*.44,L-5]) {
      box(r,18,u,face*(outer-.14),2.65,5.5,.08,1.1);
      const sign=offset(p,u,face*(outer-.21),2.72);
      g.label(r,s.name,sign.x,sign.y,sign.z,horizontal?(face>0?-90:90):(face>0?0:180),.54);
      box(r,21,u,face*(edge+1.85),p.height-.25,5,.5,.10);
      const light=offset(p,u,face*(edge+1.85),p.height-.6);
      g.lamp(r,light.x,light.y,light.z,[206,224,219],21);
    }
    const e=offset(p,L*.64,face*(edge+2.6));
    g.entrance(r,e.x,e.y,e.z);
    return {r,top,stairV,bottom};
  };
  const near=deck(1),far=deck(-1);
  p.roomId=near.r.id;p.returnRoomId=far.r.id;
  // Both stair flights drop below the rails. A lower transverse hall connects
  // them without ever allowing a pedestrian route along a service tunnel.
  const y=-3.95,base=offset(p,near.bottom-2.5,0,y);
  const under=g.room(s,name+' underpass',base.x,base.y,base.z,horizontal?2.5:10.05,horizontal?10.05:2.5,2.35,'underpass');
  g.floor(under,8);
  for(const {r,top,bottom,stairV} of [near,far]) {
    const path=[offset(p,top,stairV),offset(p,bottom,stairV,y)];
    g.link(r,under,path,1.5,under,{rails:true});
    g.cut(under,horizontal?1:3,horizontal?path[1].z:path[1].x,1.55);
  }
  for(let side=0;side<4;side++)g.wall(under,side,7,band);
  g.lamp(under,base.x,base.y+2.1,base.z);
  box(near.r,18,0,0,-1.02,L*2,6.54,.24,true);
  for(const track of [-1.72,1.72])for(const gauge of [-.72,.72])box(near.r,23,0,track+gauge,-.85,L*2,.085,.12);
  box(near.r,23,0,0,p.height+.12,L*2,28,.24,true);
}
function landmark(g,s,r) {
  const x=r.x,z=r.z,y=r.height-2.6,band=BANDS[s.lines[0]];
  const piece=(finish,dx,dy,dz,w,h,d,type=0,roll=0)=>g.box(r,finish,x+dx,y+dy,z+dz,w,h,d,false,type,0,0,roll);
  // Suspended landmarks clear both the central fighting area and all entries.
  switch(s.theme) {
    case 0:
      piece(4,0,0,0,3.9,3.9,.32,2);piece(9,0,0,-.18,3.5,3.5,.08,2);
      piece(0,0,.46,-.245,.12,1.04,.05);piece(0,.57,0,-.25,1.2,.12,.05);break;
    case 1:
      for(const sign of [-1,1]){piece(35,sign*1.5,.2,0,3.9,.6,2,2);piece(14,sign*3.1,.19,0,1.3,.65,1.7,2);}break;
    case 2:
      for(const dx of [-3.1,3.1]){piece(2,dx,.5,0,.22,2.6,.22);piece(3,dx,-.2,0,5.2,.46,5.2,1);}break;
    case 3:
      for(const dx of [-4.4,-2.2,0,2.2,4.4])for(const dz of [-1.6,1.6]){piece(4,dx,1.1,dz,.06,1.9,.06);piece(20,dx,.04,dz,.77,1.15,.77,2);}break;
    case 4:
      for(const dx of [-2,0,2]){piece(8,dx,0,0,1.5,.34,4,0,32);piece(9,dx,.1,1.2,1.5,.34,3.5,0,-32);}break;
    case 5:
      for(let i=0;i<12;i++){const a=i*Math.PI/6;piece(4,3.9*Math.cos(a),.62*Math.sin(a),2.8*Math.sin(a),.46,.46,.46,2);}
      piece(19,0,0,0,2.0,2.0,2.0,2);break;
  }
  g.box(r,band,x,y+1.56,z,.07,2.1,.07);
}
export function stationHalls(g,s) {
  const halls=s.halls.map((h,i)=>{
    const r=g.room(s,s.name+' / '+(i?'Public gallery '+i:s.landmark),h.x,0,h.z,h.hx,h.hz,h.height,'hall');
    h.roomId=r.id;g.floor(r,9);g.box(r,7,r.x,r.height+.1,r.z,r.hx*2,.20,r.hz*2,true);
    g.entrance(r,r.x-r.hx*.67,0,r.z-r.hz*.51);
    g.lamp(r,r.x,Math.max(3,r.height-2.65),r.z);
    for(const dx of [-.62,.62])for(const dz of [-.68,.68]){
      g.box(r,21,r.x+dx*r.hx,r.height-.2,r.z+dz*r.hz,3.4,.11,.50);
      g.lamp(r,r.x+dx*r.hx,r.height-.44,r.z+dz*r.hz);
    }
    if(!i)landmark(g,s,r);
    return r;
  });
  for(let i=0;i<halls.length;i++)for(let j=i+1;j<halls.length;j++) {
    const a=s.halls[i],b=s.halls[j],dx=b.gx-a.gx,dz=b.gz-a.gz;
    if(Math.abs(dx)+Math.abs(dz)!==1)continue;
    const side=dx?(dx>0?1:0):(dz>0?3:2);
    g.join(halls[i],halls[j],side,dx?a.z:a.x,Math.min(4.5,(dx?a.hz:a.hx)-1.06));
  }
  s.hallRoom=halls[0].id;
  for(const p of s.platforms)platform(g,s,p,halls[0]);
  return halls;
}
export function railTunnels(g,plan) {
  for(const line of plan.lines)for(let i=1;i<line.stops.length;i++) {
    const a=line.stops[i-1],b=line.stops[i],axis=line.axis,lo=a[axis]+a.halfAlong,hi=b[axis]-b.halfAlong;
    const bridge=line.bridges.find(span=>span.leg===i);
    if(bridge) {
      // The whole eight-car formation changes level together. Carry the deck
      // past the clock boundary so the end cars always have rails beneath them.
      const left=bridge.start-56.5,right=bridge.end+56.5;
      const bays=Math.ceil((right-left)/18.3);
      for(let k=0;k<bays;k++) {
        const u=left+(right-left)*(k+.5)/bays-a[axis],span=(right-left)/bays+.02;
        const elevated=(v,h,w,t,finish,len=span,solid=false)=>{
          const c=offset(a,u,v);g.box(null,finish,c.x,h,c.z,axis==='x'?len:w,t,axis==='x'?w:len,solid);
        };
        elevated(0,bridge.y-.83,8.8,.87,17,span,true);
        for(const v of [-2.44,-1,1,2.44])elevated(v,bridge.y-.38,.08,.12,23);
        for(const v of [-4.2,4.2])elevated(v,bridge.y+.22,.20,1.34,23,span,true);
        elevated(0,(bridge.y+13.6)/2,1.75,bridge.y-16,17,1.8,true);
        elevated(0,14.75,38,.25,11);
      }
    }
    const count=Math.ceil((hi-lo)/42);
    for(let j=0;j<count;j++) {
      const u=lo+(hi-lo)*(j+.5)/count-a[axis],length=(hi-lo)/count+.015;
      const slab=(v,height,w,t,finish,solid)=>{
        const c=offset(a,u,v,height);
        g.box(null,finish,c.x,c.y,c.z,axis==='x'?length:w,t,axis==='x'?w:length,solid);
      };
      slab(0,-1.02,8,.24,25,true);slab(0,4.8,8,.22,25,true);
      for(const side of [-1,1])slab(side*4,1.9,.28,5.8,17,true);
      for(const rail of [-2.44,-1,.99,2.44])slab(rail,-.85,.085,.12,23,false);
    }
  }
}
