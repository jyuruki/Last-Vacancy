import {clamp} from './math.js';

// Looking down brings the eyes toward the front of the player's cylinder.
// Keep the near plane inside the same radius for every build and jacket.
export function downward(pitch){
  const u=clamp((-pitch-.34)/.835);
  return u*u*(3-2*u);
}
export function walkingEye(p,out={}){
  const weight=downward(p.pitch||0),lead=.093+.177*weight;
  out.x=p.x+Math.sin(p.yaw)*lead;
  out.y=p.y+(p.eye??1.59)-.017*weight;
  out.z=p.z-Math.cos(p.yaw)*lead;
  return out;
}
// A damped camera dragging behind a sprint can pass through the collar.
// Limit lag relative to the moving head, preserving the vertical bob.
export function followHead(cam,target,weight){
  const slack=.011+.068*(1-weight);
  cam.x=clamp(cam.x,target.x-slack,target.x+slack);
  cam.z=clamp(cam.z,target.z-slack,target.z+slack);
  cam.y=clamp(cam.y,target.y-.062,target.y+.075);
}
