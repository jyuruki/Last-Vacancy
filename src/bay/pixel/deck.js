import {clamp,damp,dist} from '../math.js';
import {collectPose} from './tickets.js';
import {adjustable,blob,cyl,v3} from '../kit.js';

export const arcadeFit={
  base:[-.439,1.075,.571],radius:.081,grip:.081,shaft:.206,throw:.096,
  key:[.247,1.094,.612],spacing:.146,depth:-.024,cap:.038,stroke:.021,d:1.127
};
export const homeFit={
  base:[-.251,.977,.517],radius:.056,grip:.074,shaft:.126,throw:.054,
  key:[.081,.981,.507],spacing:.119,depth:-.009,cap:.04,stroke:.022,d:.919
};
const rest={x:0,y:0,finger:0,keys:[0,0,0]},up=v3(0,1,0);
function approach(source,target,k,dt){
  return Math.abs(source-target)<.001?target:damp(source,target,k,dt);
}
export function cabinetDeck(parent,fit,stick,stem,caps){
  const {base:[x,y,z],radius,shaft,key:[kx,ky,kz],spacing,depth,cap,stroke,d}=fit;
  const arm=cyl(parent,x,y+shaft*.5,z,radius*.322,shaft,stem,8);
  const knob=blob(parent,x,y+shaft,z,radius,radius,radius,stick);
  const stickMove=adjustable(arm),topMove=adjustable(knob);
  const pads=caps.map((color,i)=>{
    const button=cyl(parent,kx+spacing*i,ky,kz+depth*i,fit===homeFit?.043:.059,cap,color,12);
    return {button,press:adjustable(button,.032),amount:0};
  });
  const dir=v3();
  let last=-1,sx=0,sz=0,slot=0,down=0;
  const hands=[[0,0,0],[0,0,0]];
  function sample(s,time){
    if(last===time)return hands;
    const dt=last<0?.2:clamp(time-last,0,.2);last=time;
    const u=s&&!s.end&&s.controls||rest;
    const nx=approach(sx,u.x,25,dt),nz=approach(sz,u.y,25,dt);
    if(sx!==nx||sz!==nz){
      sx=nx;sz=nz;
      const a=fit.throw*sx,b=fit.throw*sz,h=Math.sqrt(Math.max(0,shaft*shaft-a*a-b*b));
      knob.position.set(x+a,y+h,z+b);
      arm.position.set(x+a*.5,y+h*.5,z+b*.5);
      arm.quaternion.setFromUnitVectors(up,dir.set(a,h,b).normalize());
      topMove();stickMove();
    }
    const left=hands[1],right=hands[0];
    // A person faces the screen, so their positive local X is on the
    // negative side of the cabinet. Fingertips extend beyond the palms.
    left[0]=-knob.position.x;left[1]=knob.position.y+.107;
    left[2]=d-knob.position.z-radius-fit.grip;
    for(let i=0;i<3;i++){
      const pad=pads[i],amount=approach(pad.amount,Math.min(u.keys[i]*.5,1),46,dt);
      if(amount!==pad.amount){
        pad.amount=amount;
        pad.button.position.y=ky-amount*stroke;
        pad.press();
      }
    }
    slot=approach(slot,u.finger,29,dt);
    const contact=pads[u.finger].amount*clamp(1-Math.abs(slot-u.finger)*1.45);
    down=approach(down,contact,51,dt);
    right[0]=-kx-slot*spacing;
    right[1]=ky+cap*.5+.147-(stroke+.066)*down;
    right[2]=d-kz-depth*slot-.058;
    return hands;
  }
  return {sample,arm,knob,pads,fit};
}

export const panelTime=(m,eye,time)=>dist(eye,m)>12?Math.floor(time*8)/8:time;
export function cabinetPose(m,r,w,time){
  if(!m?.deck)return;
  const {d}=m.deck.fit,yaw=-m.rot;
  const pos={x:m.x+Math.sin(m.rot)*d,z:m.z+Math.cos(m.rot)*d,y:m.y};
  if(!w.safe(pos))return {yaw,walk:0,pitch:-.16,wave:0};
  const hands=collectPose(m.deck.sample(r,time),m.strip,time,d);
  return {pos,yaw,pitch:m.practice?-.237:-.091,walk:0,wave:0,bendForward:m.practice?.142:.108,
    handTilt:[-1.162,-1.329],hands};
}
