import {clamp,hitCircleBox} from './math.js';

// Include the gripped corners and a small walking sway. A circular envelope
// turns smoothly even on a frame where the player whips the camera around.
export const carryRadius=.288;
export function carryCentre(p,catching=false){
  const low=clamp((-(p.pitch||0)-.047)/.688),right=.143*low*(catching?.42:1);
  const ahead=catching?.546:.443-.123*low;
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw);
  return {x:p.x+c*right+s*ahead,z:p.z+s*right-c*ahead,y:p.y+(catching?1.13:1.03-.145*low)};
}

export function carriedBy(p,g){
  if(p.away||!Number.isFinite(p.yaw))return;
  const local=g&&p===g.p;
  if(local?g.activity?.id!=='place'||!g.activity.boxed:p.held!=='place'&&!p.held?.startsWith?.('box:'))return;
  return carryCentre(p);
}

// Sweep from the chest out in short increments. Testing only the final
// point can put it behind a thin panel and push the carrier through it.
// Work on a copy so that the actual body still goes through Space.move.
export function carryPush(w,p,catching){
  const goal=carryCentre(p,catching),r=carryRadius;
  const blocks=w.nearby(p.x,p.z,.89);
  let n=0;
  for(const b of blocks){
    if(b.pass||b.disabled||b.removed||goal.y+.179<=b.y-b.h*.5||goal.y-.164>=b.y+b.h*.5||
       Math.abs(p.x-b.x)>.89+b.w*.5||Math.abs(p.z-b.z)>.89+b.d*.5)continue;
    blocks[n++]=b;
  }
  if(!n)return;
  const q={x:p.x,z:p.z},dx=(goal.x-p.x)/5,dz=(goal.z-p.z)/5;
  let contact=false;
  for(let j=0;j<5;j++){
    q.x+=dx;q.z+=dz;
    for(let i=0;i<n;i++)if(hitCircleBox(q,r,blocks[i]))contact=true;
  }
  if(!contact)return;
  const x=q.x-goal.x,z=q.z-goal.z,d=Math.hypot(x,z);
  if(d>.00001)return {x,z,d};
}

export function carrySpace(w,p,oldX,oldZ,dt,catching){
  const push=carryPush(w,p,catching);
  if(!push)return;
  // Cancel only the obstructed part of a step. When standing against the
  // rack or turning into a wall, allow a short step back.
  const into=Math.max(0,((oldX-p.x)*push.x+(oldZ-p.z)*push.z)/push.d);
  const k=Math.min(1,(into+dt*(catching?2.74:1.84))/push.d);
  w.move(p,push.x*k,push.z*k,.306,p.duck?1.193:1.747);
}
