import {clamp,dist,wrap,bearing,mix} from './math.js';

// Court markings, collision and the scoring referee all use these same metres.
export const court={x:53,z:38,y:.074,w:19,d:32,playW:15,playD:28,gate:46,gateWidth:2.018,front:22,
 basket:3.04,rim:.238,tube:.0115,corner:6.6,arc:6.75,ball:.12,g:9.81,fence:4.117};
export const hoops=[1,-1].map((dir,i)=>{
 const h={x:court.x,y:court.y+court.basket,z:court.z-dir*(14-1.575),dir,i,name:i?'South':'North'};
 h.board={x:h.x,y:court.y+3.428,z:h.z-dir*.428,w:1.837,h:1.074,d:.068};
 h.post={x:h.x,y:court.y+1.727,z:h.z-dir*2.179,w:.311,h:3.454,d:.321};
 h.pad={x:h.x,y:court.y+.832,z:h.post.z,w:.479,h:1.662,d:.486};
 h.brace={x:h.x,y:h.y-.044,z:h.z-dir*.346,w:.131,h:.071,d:.192};
 return h;
});
export const rack={x:44.457,z:25.191,y:court.y+.921,w:.697,d:1.891};
export const inside=(p,pad=0)=>Math.abs(p.x-court.x)<=court.w*.5+pad&&Math.abs(p.z-court.z)<=court.d*.5+pad;
export const liveActor=(a,pad=.061)=>!!a&&a.space==='town'&&!a.away&&!a.seat&&inside(a,pad)&&Math.abs(a.y-court.y)<1.735;
export const rackBall=()=>({x:rack.x,y:rack.y,z:rack.z});
export const closestHoop=a=>a.z<court.z?hoops[0]:hoops[1];
export const rimSide=(a,h)=>(a.z-h.z)*h.dir;
export const valueAt=(p,h)=>Math.abs(p.x-h.x)>court.corner+.018||(rimSide(p,h)>0&&dist(p,h)>court.arc+.018)?3:2;
export const attackingHoop=(p,yaw=p.yaw)=>{
 const rank=h=>Math.abs(wrap(bearing(p,h)-yaw))+.0153*dist(p,h);
 return rank(hoops[0])<rank(hoops[1])?hoops[0]:hoops[1];
};
export const newBall=(p=rackBall())=>({...p,vx:0,vy:0,vz:0,wx:0,wy:0,wz:0,ax:0,ay:0,az:0,ground:false,rest:false,
 net:-1,bounced:0,last:'',scored:false,landed:false});
export const placeBall=(b,p)=>Object.assign(b,p,{vx:0,vy:0,vz:0,wx:0,wy:0,wz:0,ground:false,rest:false,net:-1,scored:false,bounced:0,landed:false,last:''});
export const ballSpeed=b=>Math.hypot(b.vx,b.vy,b.vz);
export function fireBall(b,p,v,spin=0){
 placeBall(b,p);
 const r=Math.hypot(v.x,v.z)||1;
 b.vx=v.x;b.vy=v.y;b.vz=v.z;
 b.wx=-v.z/r*spin;b.wz=v.x/r*spin;b.wy=spin*.115;
 return b;
}
const R=court.ball,low=court.y+R,north=court.z-court.d/2+R+.013,south=court.z+court.d/2-R-.013,
 west=court.x-court.w/2+R+.013,east=court.x+court.w/2-R-.013;
const impact={floor:.793,rim:.687,glass:.736,fence:.542,pad:.37,post:.532,bracket:.364,rack:.51};
const losses={floor:.184,rim:.193,glass:.079,fence:.208,pad:.181,post:.154,bracket:.231,rack:.151};
const stand={x:rack.x,y:court.y+.411,z:rack.z,w:rack.w,h:.813,d:rack.d};
const square=(n)=>n*n;
// Distance to a rim centerline, or to the surface of a finite board, including
// corners. In both cases the query object is the moving ball's center.
function normalAt(p,s,ring,out){
 if(ring){
   const dx=p.x-s.x,dz=p.z-s.z,m=Math.hypot(dx,dz);
   const k=1-court.rim/(m||1);
   out.x=m>1e-9?dx*k:court.rim;out.y=p.y-s.y;out.z=m>1e-9?dz*k:0;
 }else{
   const dx=p.x-s.x,dy=p.y-s.y,dz=p.z-s.z;
   out.x=dx-clamp(dx,-s.w*.5,s.w*.5);
   out.y=dy-clamp(dy,-s.h*.5,s.h*.5);
   out.z=dz-clamp(dz,-s.d*.5,s.d*.5);
 }
 const r=Math.hypot(out.x,out.y,out.z);
 if(r>1e-9){out.x/=r;out.y/=r;out.z/=r;}
 else{out.x=0;out.y=1;out.z=0;}
 return r-R-(ring?court.tube:0);
}
function accept(best,t,n,kind,object,overlap=0){
 if(t<-.000001||t>best.t+.00000001)return;
 best.t=Math.max(0,t);best.x=n.x;best.y=n.y;best.z=n.z;best.kind=kind;best.object=object;best.overlap=overlap;
}
// Conservative advancement along one linear substep. The closest-distance
// bound does not depend on frame rate, speed, or ring tessellation.
function sweep(b,s,kind,best,v){
 const ring=kind==='rim';
 const n={x:0,y:0,z:0},p={x:b.x,y:b.y,z:b.z};
 const m=R+v*best.t+.002;
 if(Math.abs(p.x-s.x)>m+(ring?court.rim+court.tube:s.w/2)||
    Math.abs(p.z-s.z)>m+(ring?court.rim+court.tube:s.d/2)||
    Math.abs(p.y-s.y)>m+(ring?court.tube:s.h/2))return;
 let time=0;
 for(let i=0;i<22;i++){
   const d=normalAt(p,s,ring,n);
   if(d<.00006){
     if(b.vx*n.x+b.vy*n.y+b.vz*n.z<-.00002)accept(best,time,n,kind,s,Math.max(0,-d));
     return;
   }
   if(v<.00001)return;
   time+=d/v;
   if(time>best.t)return;
   p.x=b.x+b.vx*time;p.y=b.y+b.vy*time;p.z=b.z+b.vz*time;
 }
}
function earliest(b,dt){
 const best={t:dt,kind:''};
 if(b.vy<0&&b.y+b.vy*dt<=low)accept(best,Math.max(0,(low-b.y)/b.vy),{x:0,y:1,z:0},'floor',null,Math.max(0,low-b.y));
 if(b.vx<0&&b.x+b.vx*dt<=west)accept(best,Math.max(0,(west-b.x)/b.vx),{x:1,y:0,z:0},'fence',null,Math.max(0,west-b.x));
 if(b.vx>0&&b.x+b.vx*dt>=east)accept(best,Math.max(0,(east-b.x)/b.vx),{x:-1,y:0,z:0},'fence',null,Math.max(0,b.x-east));
 if(b.vz<0&&b.z+b.vz*dt<=north)accept(best,Math.max(0,(north-b.z)/b.vz),{x:0,y:0,z:1},'fence',null,Math.max(0,north-b.z));
 if(b.vz>0&&b.z+b.vz*dt>=south)accept(best,Math.max(0,(south-b.z)/b.vz),{x:0,y:0,z:-1},'fence',null,Math.max(0,b.z-south));
 const v=ballSpeed(b);
 for(const h of hoops){
   if(Math.abs(b.z-h.z)>2.75+v*best.t||Math.abs(b.x-h.x)>1.395+v*best.t)continue;
   sweep(b,h,'rim',best,v);sweep(b,h.board,'glass',best,v);
   sweep(b,h.post,'post',best,v);sweep(b,h.pad,'pad',best,v);sweep(b,h.brace,'bracket',best,v);
 }
 if(b.x<rack.x+1.3&&b.z<rack.z+1.6)sweep(b,stand,'rack',best,v);
 return best;
}
export function sweptMake(a,b,h){
 if(a.y<=h.y||b.y>h.y||a.y<=b.y)return false;
 const u=(h.y-a.y)/(b.y-a.y);
 return square(mix(a.x,b.x,u)-h.x)+square(mix(a.z,b.z,u)-h.z)<square(court.rim-.008);
}
function advance(b,t,events){
 if(t<=0)return;
 const oldY=b.y;
 b.x+=b.vx*t;b.y+=b.vy*t;b.z+=b.vz*t;
 b.ax=wrap(b.ax+b.wx*t);b.ay=wrap(b.ay+b.wy*t);b.az=wrap(b.az+b.wz*t);
 if(!b.scored&&b.vy<0&&oldY>hoops[0].y&&b.y<=hoops[0].y){
   const a={x:b.x-b.vx*t,y:oldY,z:b.z-b.vz*t};
   for(const h of hoops)if(sweptMake(a,b,h)){
     b.net=h.i;b.scored=true;
     events?.({kind:'goal',hoop:h.i,speed:Math.abs(b.vy),x:b.x,y:b.y,z:b.z});
     break;
   }
 }
}
function contact(b,h,events){
 const dn=-(b.vx*h.x+b.vy*h.y+b.vz*h.z);
 const depth=Math.max(.000016,h.overlap+.000016);
 b.x+=h.x*depth;b.y+=h.y*depth;b.z+=h.z*depth;
 if(dn<=0)return;
 const speed=dn*(1+impact[h.kind]);
 const tX=b.vx+h.x*dn+R*(b.wz*h.y-b.wy*h.z);
 const tY=b.vy+h.y*dn+R*(b.wx*h.z-b.wz*h.x);
 const tZ=b.vz+h.z*dn+R*(b.wy*h.x-b.wx*h.y);
 const length=Math.hypot(tX,tY,tZ);
 const friction=Math.min(.319,losses[h.kind]*speed/(length||1));
 const gx=-friction*tX,gy=-friction*tY,gz=-friction*tZ;
 b.vx+=h.x*speed+gx;b.vy+=h.y*speed+gy;b.vz+=h.z*speed+gz;
 const inertia=1.62/R;
 b.wx=clamp(b.wx-inertia*(h.y*gz-h.z*gy),-63,63);
 b.wy=clamp(b.wy-inertia*(h.z*gx-h.x*gz),-63,63);
 b.wz=clamp(b.wz-inertia*(h.x*gy-h.y*gx),-63,63);
 if(h.kind==='floor'){
   b.y=low;
   if(b.vy<.584){b.vy=0;b.ground=true;}
   if(!b.ground)b.bounced++;
   b.landed=true;
 }
 if(dn>.336){
   b.last=h.kind;
   events?.({kind:h.kind,speed:dn,x:b.x,y:b.y,z:b.z});
 }else if(h.kind==='rim'||h.kind==='glass'){
   events?.({kind:h.kind,speed:dn,x:b.x,y:b.y,z:b.z,quiet:true});
 }
}
function netDrag(b,t){
 if(b.net<0)return;
 const h=hoops[b.net],depth=h.y-b.y;
 if(depth>.48||depth<-.066){b.net=-1;return;}
 const d=dist(b,h)||.001;
 const radius=.112-clamp(depth/.33)*.074;
 const pull=Math.max(0,d-radius);
 const decay=Math.exp(-t*(4.047+pull*240));
 b.vx=(b.vx+(h.x-b.x)/d*pull*503*t)*decay;
 b.vz=(b.vz+(h.z-b.z)/d*pull*503*t)*decay;
 b.vy*=Math.exp(-t*2.939);
}
function roll(b,dt){
 const m=Math.hypot(b.vx,b.vz),f=clamp(1-dt*(.454+.483/Math.max(.001,m)));
 b.vx*=f;b.vz*=f;b.y=low;b.vy=0;
 b.wx=b.vz/R;b.wz=-b.vx/R;b.wy*=Math.exp(-2.31*dt);
 if(m<.089){
   b.vx=0;b.vz=0;b.wx=b.wy=b.wz=0;b.rest=true;
 }
}
function step(b,t,events){
 if(b.ground)roll(b,t);else b.vy-=court.g*t*.5;
 netDrag(b,t);
 let left=t;
 for(let i=0;i<7&&left>.0000001;i++){
   const hit=earliest(b,left);
   advance(b,hit.t,events);
   if(!hit.kind)break;
   contact(b,hit,events);
   left-=Math.max(.000001,hit.t);
 }
 if(!b.ground)b.vy-=court.g*t*.5;
 else b.y=low;
 b.x=clamp(b.x,west,east);b.z=clamp(b.z,north,south);
}
export function ballStep(b,dt,events){
 if(b.rest||dt<=0)return;
 const count=Math.max(1,Math.ceil(dt*120-.0000001));
 for(let j=0;j<count&&!b.rest;j++)step(b,dt/count,events);
}
// Relative-motion sphere test for hands meeting a fast pass or jump shot.
export function sweptReach(a,b,c,d,r){
 const x=a.x-c.x,y=a.y-c.y,z=a.z-c.z,dx=b.x-d.x-x,dy=b.y-d.y-y,dz=b.z-d.z-z;
 const t=clamp(-(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz||1));
 return square(x+dx*t)+square(y+dy*t)+square(z+dz*t)<=r*r;
}
export function arcTo(start,end,t){
 return {x:(end.x-start.x)/t,y:(end.y-start.y)/t+court.g*t*.5,z:(end.z-start.z)/t};
}
export function arcOver(start,end,peak){
 const y=Math.max(start.y,end.y)+peak;
 const rise=Math.sqrt(2*(y-start.y)/court.g),fall=Math.sqrt(2*(y-end.y)/court.g);
 const duration=rise+fall;
 return {...arcTo(start,end,duration),duration,rise,fall};
}
