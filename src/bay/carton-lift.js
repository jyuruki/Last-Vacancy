import {clamp,mix,wrap} from './math.js';
import {shelfCell} from './shelf-grid.js';
import {cartonScale} from './catalogue.js';

export const gripTime=.308,liftTime=.45;
const side=.341*cartonScale+.035,height=.306*cartonScale;
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};

export function startLift(p,source,slot){
  const rack=Number.isInteger(slot)&&slot>=0&&slot<48;
  const origin=rack?{...shelfCell(slot),rot:-Math.PI/2}:source;
  if(!origin)return;
  const dx=origin.x-p.x,dz=origin.z-p.z;
  const forward=Math.sin(p.yaw)*dx-Math.cos(p.yaw)*dz;
  // A box chosen from the list at the far end of the wall shouldn't
  // fly through another piece of furniture or arrive from behind.
  const direct=forward>.22&&dx*dx+dz*dz<7.45&&Math.abs(Math.cos(p.yaw)*dx+Math.sin(p.yaw)*dz)<1.43;
  return {rack,origin:direct?origin:null,time:0,low:clamp((.94-origin.y+p.y)/.83)};
}

export function advanceLift(lift,dt){
  if(!lift)return false;
  const last=lift.time;
  lift.time=Math.min(liftTime,last+dt);
  return last<gripTime&&lift.time>=gripTime;
}

export function liftPose(lift){
  if(!lift||lift.time>=liftTime||!lift.origin)return;
  const dip=smooth(lift.time/.16)*(1-smooth((lift.time-.16)/.29))*lift.low;
  return {kneeDip:.139*dip,bendForward:.354*dip};
}

// Keep a single solid carton. Slide horizontally through the shelf opening
// before raising or lowering it, then catch it between two closing palms.
// Only the parcel traverses the gap outside the arms' natural reach.
export function liftMotion(box,hands,base,p,lift){
  const {origin:o,rack,time}=lift,grip=smooth(time/gripTime);
  const settle=clamp((time-gripTime)/(liftTime-gripTime));
  const curl=smooth(settle),drop=.042*Math.sin(settle*Math.PI)**2;
  const x=base.x*(.42+.58*curl),y=mix(.978,base.y,curl)-drop,z=mix(.546,base.z,curl);
  const at=box.position;
  if(o&&time<gripTime){
    const slide=rack?.097:0;
    const dx=o.x-p.x+(rack?.412*smooth(time/slide):0),dz=o.z-p.z;
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
    const t=smooth((time-slide)/(gripTime-slide));
    const front=dx*s-dz*c;
    const a=t+(1-t)*smooth((.393-front)/.327);
    at.set(mix(-dx*c-dz*s,x,a),mix(o.y-p.y,y,a)+(rack?.033:.092)*Math.sin(a*Math.PI),mix(front,z,a));
    // Cartons have opposite, matching handles. Use the nearer grip.
    box.rotation.y=.5*wrap(2*((o.rot||0)+p.yaw))*(1-a);
  }else{
    at.set(x,y-(o?0:.22*(1-grip)),z+(o?0:.125*(1-grip)));
    box.rotation.y=0;
  }
  for(let i=0;i<2;i++){
    const sign=i?1:-1,palm=hands[i];
    palm[0]=mix(sign*.305,x+sign*side,grip)+sign*.072*Math.sin(grip*Math.PI);
    palm[1]=mix(.853,y+height,grip);
    palm[2]=mix(.071,z-.027,grip);
  }
}

// The host sends elapsed milliseconds only during pickup. Between 15 Hz
// poses keep the catch moving at display rate, including after a late join.
export function receiveLift(rig,actor,world,dt){
  const stamp=actor.liftMs;
  if(!Number.isFinite(stamp)||stamp<0||stamp>=liftTime*1000){rig.lift=null;return;}
  let lift=rig.lift;
  if(!lift||lift.last>stamp||lift.slot!==actor.rackSlot||lift.key!==actor.held){
    const id=actor.held?.startsWith('box:')?actor.held.slice(4):'';
    const source=id?world.objects.get('item:'+id)?.edit:null;
    lift=startLift(actor,source,actor.rackSlot);
    if(!lift)return;
    Object.assign(lift,{slot:actor.rackSlot,key:actor.held,time:stamp/1000});
    rig.lift=lift;
  }else lift.time=Math.min(liftTime,Math.max(lift.time+dt,stamp/1000));
  lift.last=stamp;
  return lift;
}
