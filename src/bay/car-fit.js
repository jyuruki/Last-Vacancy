import {clamp,mix} from './math.js';

// Coordinates are in the car shell's frame (+X right, -Z forward). Use
// the exact same pivot and grip data for the solid, the rig and the camera.
export const ramp=(a,b,t)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q);};
export const doorAngle=t=>t==null?0:1.126*ramp(.161,.382,t)*(1-ramp(.736,.973,t));
export const bar={y:1.113,z:-.285,reach:.296};
export const column={up:.777,ahead:.438,pitch:-.27,radius:.182};
export const shiftAngle=steer=>-steer*1.074;
export const barAngle=(steer,turn)=>-steer*turn*.659;
export const gearReach=shift=>Math.sin(Math.PI*clamp(shift/.131))**.563;
export function doorShape(m){
 const top=m.height>1.6?1.023:.899;
 return {x:m.width/2-.046,z:-m.ahead-.693,height:top,length:1.30,
   latch:{x:.061,y:top-.107,z:1.073},pull:{x:-.153,y:.733,z:.301}};
}
export function doorPoint(m,side,t=0,inside=false){
 const d=doorShape(m),local=inside?d.pull:d.latch,a=doorAngle(t);
 return {x:side*(d.x+local.x*Math.cos(a)+local.z*Math.sin(a)),y:local.y,z:d.z+local.z*Math.cos(a)-local.x*Math.sin(a)};
}
export const seatPoint=(m,index=0)=>({x:(index?1:-1)*m.hip,y:m.lift,z:-m.ahead});
export function shellPoint(c,p){
 // Render hierarchy: yaw, road pitch and bank, suspension translation,
 // then acceleration tilt and cornering lean.
 const cl=Math.cos(c.lean),sl=Math.sin(c.lean),cb=Math.cos(c.roll),sb=Math.sin(c.roll);
 const cs=Math.cos(c.delta*.0046),ss=Math.sin(c.delta*.0046),ct=Math.cos(c.pitch),st=Math.sin(c.pitch);
 const cy=Math.cos(c.yaw),sy=Math.sin(c.yaw);
 const x=cl*p.x-sl*p.y,h=sl*p.x+cl*p.y;
 const y=cs*h-ss*p.z+c.lift,z=ss*h+cs*p.z;
 const a=cb*x-sb*y,b=sb*x+cb*y,d=ct*z+st*b;
 return {x:c.x+cy*a-sy*d,y:c.y+ct*b-st*z,z:c.z+sy*a+cy*d};
}
export function gripPoint(c,m,side){
 if(m.seats===1){
   const a=barAngle(c.steer,m.turn);
   return {x:-side*bar.reach*Math.cos(a),y:bar.y,z:bar.z+side*bar.reach*Math.sin(a)};
 }
 const a=shiftAngle(c.steer),top=.046,dx=-side*Math.sqrt(column.radius**2-top**2);
 const x=dx*Math.cos(a)-top*Math.sin(a),h=dx*Math.sin(a)+top*Math.cos(a);
 const shift=side<0?gearReach(c.shift):0;
 return {x:mix(-m.hip+x,0,shift),y:m.lift+mix(column.up+h*Math.cos(column.pitch),.566,shift),
   z:mix(-m.ahead-column.ahead+h*Math.sin(column.pitch),.048,shift)};
}