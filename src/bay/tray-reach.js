import {dist,range} from './math.js';

const present=a=>a&&a.space==='town'&&!a.away;
const chest=a=>({x:a.x,y:a.y+1.317,z:a.z});
const clear=(world,a,b)=>!world||world.sight(a,b,.016)>=.998;

export function passClear(w,a,b,r=2.616){
 return present(a)&&present(b)&&a.id!==b.id&&dist(a,b)<=r&&Math.abs(a.y-b.y)<.91&&clear(w,chest(a),chest(b));
}
export function pickupClear(w,a,d){
 if(!present(a)||!d||!(range({...a,y:a.y+1.139},d)<=2.556))return false;
 return clear(w,{x:a.x,y:a.y+1.56,z:a.z},{x:d.x,y:d.y+.094,z:d.z});
}

// A tap on an approaching pie opens the hands. The host must still see
// the actual moving tray reach them, even after a bounce or a sidestep.
export const sailing=(d,a)=>!!d&&d.y>a.y+.34&&d.vx*d.vx+d.vz*d.vz>2.56;
export function receiveZone(w,a,d){
 if(!present(a)||!sailing(d,a)||a.seat||a.down||a.held)return;
 const x=d.x-a.x,z=d.z-a.z,dist2=x*x+z*z,front=x*Math.sin(a.yaw)-z*Math.cos(a.yaw);
 if(dist2>23.04||front<-.405)return;
 const touch=d.y<a.y+2.097&&dist2<=1.328**2;
 if(!touch){
   const t=-(x*d.vx+z*d.vz)/(d.vx*d.vx+d.vz*d.vz);
   if(!(front>.36&&t>0&&t<.657))return;
   const until=Math.min(t,.494);
   const y=d.y+(d.vy-5.215*until)*until-a.y;
   if((x+d.vx*until)**2+(z+d.vz*until)**2>1.265**2||y<.28||y>2.279)return;
 }
 if(clear(w,chest(a),{x:d.x,y:d.y+.079,z:d.z}))return touch?'touch':'near';
}
