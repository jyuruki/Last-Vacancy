import {clamp,TAU,within,hitCircleBox} from './math.js';
import {trayRadius,traySpace} from './tray-space.js';

export const tossPower=seconds=>clamp(.28+seconds*.824);
export function releaseTray(w,a,boxed,power){
 const yaw=a.yaw,pitch=clamp(a.pitch,-.771,.914),speed=power?(3.147+power*5.327)*Math.cos(pitch):.042;
 const pose=traySpace(w,a,boxed);
 const d={x:pose.x,y:Math.max(pose.y+.114*power,pose.top),z:pose.z,yaw,tilt:0,spin:power*TAU,
   vy:power?2.756+Math.sin(pitch)*4.775:0,vx:Math.sin(yaw)*speed,vz:-Math.cos(yaw)*speed,t:0};
 if(w){
   const eye={x:a.x,y:a.y+1.261,z:a.z};
   if(w.sight(eye,d,.052)<.879)Object.assign(d,{x:a.x,z:a.z,y:Math.max(1.318,a.y+1.257)});
 }
 return d;
}
export function trayStep(w,d,boxed,dt,impact){
 d.t+=dt;
 const n=Math.ceil(Math.hypot(d.vx,d.vz,d.vy)*dt/.115)||1,t=dt/n;
 for(let i=0;i<n;i++){
   const oldY=d.y;
   d.vy-=10.43*t;d.x+=d.vx*t;d.z+=d.vz*t;d.y+=d.vy*t;
   d.yaw+=d.spin*t;d.tilt=.174*Math.sin(d.t*7.136);
   let floor=w?w.ground(d.x,d.z,d.y+.36):.064;
   const rad=trayRadius(d.yaw,boxed);
   if(w)for(const b of w.nearby(d.x,d.z,rad)){
     if(b.disabled||b.pass||!within(d,b,rad))continue;
     const top=b.y+b.h*.5,bot=b.y-b.h*.5;
     if(oldY>=top-.033){
       if(within(d,b,.062))floor=Math.max(floor,top);
       continue;
     }
     if(d.y+.13<bot||d.y>=top)continue;
     if(oldY+.13<=bot&&d.vy>0){
       d.y=bot-.131;d.vy*=-.221;impact?.('overhead',d);
       continue;
     }
     const x=d.x,z=d.z;
     if(hitCircleBox(d,rad,b)){
       const dx=d.x-x,dz=d.z-z,len=Math.hypot(dx,dz)||1;
       const inwards=(dx*d.vx+dz*d.vz)/len;
       if(inwards<0){
         d.vx-=1.377*inwards*dx/len;d.vz-=1.377*inwards*dz/len;
         d.spin*=.711;if(inwards<-.2)impact?.('edge',d);
       }
     }
   }
   if(d.y<=floor+.054&&d.vy<0){
     d.y=floor+.054;d.tilt=0;d.vy*=-.147;d.vx*=.53;d.vz*=.53;d.spin*=.576;
     const stopped=d.vy<.37&&Math.hypot(d.vx,d.vz)<.566;
     if(d.vy>.196||stopped)impact?.('land',d);
     if(stopped){d.vy=0;d.vx=0;d.vz=0;d.spin=0;return true;}
   }
 }
 return false;
}

// The cook sees the first obstruction, not a promise about where a
// moving pan will finally come to rest. Use the same 60 Hz authority path.
export function firstImpact(w,a,boxed,power){
 const d=releaseTray(w,a,boxed,power),points=[];
 let end;const hit=(kind,p)=>{if(!end)end={kind,x:p.x,y:p.y,z:p.z};};
 for(let i=0;i<102&&!end;i++){
   trayStep(w,d,boxed,1/60,hit);
   if(!end&&i%3===2)points.push({x:d.x,y:d.y,z:d.z});
 }
 return {points,end};
}
