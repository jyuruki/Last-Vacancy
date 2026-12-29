import {Euler,Quaternion,Vector3} from 'three';

export const helm={x:-.529,y:1.487,z:-.973,r:.179};
export const wheelTurn=steer=>-steer*1.172;
export const deckLevel=.657;
export const handrails=[[-.529,.536],[.619,1.334],[-.824,-1.421],[.824,-1.421]];
export const wheelHands=steer=>{
  const theta=wheelTurn(steer),s=Math.sin(theta),c=Math.cos(theta);
  const [x,z]=handrails[0];
  return [1,-1].map(sign=>{
    const h=.043,r=sign*Math.sqrt(helm.r**2-h*h);
    return [x-helm.x-r*c+h*s,helm.y-deckLevel+r*s+h*c,-helm.z-z];
  });
};
export function deckFrame(b,t){
  return {x:b.x,y:b.y+(t==null?0:.028*Math.sin(t*1.816)),z:b.z,yaw:b.yaw,
    pitch:(b.pitch||0)+(t==null?0:.0087*Math.sin(t*1.846)),
    roll:(b.roll||0)+(t==null?0:.0173*Math.sin(t*2.439))};
}
export function onDeck(frame,x,y,z){
  // Puffin is modelled facing -Z and the avatar faces +Z. Apply the same
  // ordered Euler rotations as BoatArt, including the roll of a turn.
  const c=Math.cos(frame.roll),s=Math.sin(frame.roll),u=x*c-y*s,v=x*s+y*c;
  const p=Math.cos(frame.pitch),q=Math.sin(frame.pitch),a=z*p+v*q;
  const k=Math.sin(frame.yaw),m=Math.cos(frame.yaw);
  return {x:frame.x+m*u-k*a,y:frame.y+v*p-z*q,z:frame.z+k*u+m*a};
}
const yAxis=new Vector3(0,1,0);
export function seatTilt(frame,yaw){
  const angle=yaw-Math.PI;
  const rot=new Quaternion().setFromAxisAngle(yAxis,angle)
    .multiply(new Quaternion().setFromEuler(new Euler(frame.pitch,-frame.yaw,frame.roll,'YXZ')))
    .multiply(new Quaternion().setFromAxisAngle(yAxis,frame.yaw-angle));
  const e=new Euler().setFromQuaternion(rot);
  return [e.x,e.y,e.z];
}
