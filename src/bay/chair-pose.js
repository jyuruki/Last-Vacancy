import {clamp,dist,mix,wrap} from './math.js';

function blend(t){
  t=clamp(t);
  return t*t*(3-2*t);
}
const point=p=>({x:p.x,y:p.y,z:p.z});

// The claim itself is immediate. Only visuals follow this short approach,
// turn and sit. They never change the saved anchor or delay standing up.
export function sitMotion(from,seat,now){
  const yaw=from.yaw??seat.yaw,pitch=from.pitch??seat.pitch??0;
  return {from:point(from),yaw,pitch,start:now,
    duration:.347+Math.min(2.38,dist(from,seat))*.066+Math.abs(wrap(yaw-seat.yaw))*.048};
}
export function riseMotion(frame,now){
  return {from:point(frame.pos),yaw:frame.yaw,view:frame.lookYaw,pitch:frame.lookPitch,
    up:true,fraction:frame.sitFraction,start:now,duration:.167+.212*frame.sitFraction};
}
export function cushionPose(anchor,view,move,now){
  const t=move?clamp((now-move.start)/move.duration):1,up=!!move?.up;
  if(up&&t>=1)return;
  const s=move?.from||anchor,to=up?view:anchor;
  const spin=up?blend(t):blend(t/.757);
  const u=up?blend((t-.076)/.924):blend(t/.888);
  const fraction=up?move.fraction*(1-blend(t/.842)):blend((t-.312)/.688);
  const pos={x:mix(s.x,to.x,u),y:mix(s.y,to.y,u),z:mix(s.z,to.z,u)};
  const desired=up?view.yaw:anchor.yaw;
  const yaw=desired+wrap((move?.yaw??desired)-desired)*(1-spin);
  const lookYaw=up?view.yaw+wrap(move.view-view.yaw)*(1-spin):
    yaw+clamp(wrap(view.yaw-anchor.yaw),-1.24,1.24)*spin;
  const lookPitch=mix(move?.pitch??view.pitch,view.pitch,spin);
  const weight=Math.sin(fraction*Math.PI);
  const down=blend((-lookPitch-.381)/.913)*fraction;
  const bend=.218*weight+.132*down;
  return {pos,yaw,lookYaw,lookPitch,resting:true,seat:true,sitFraction:fraction,
    pitch:lookPitch,headYaw:wrap(yaw-lookYaw),action:0,showHands:fraction>.062,
    walk:up?(view.walk||0)*u:0,bendForward:bend,
    eye:1.59-.346*fraction-.054*weight-.017*down,forward:.714*Math.sin(bend)+.028*down};
}
export function localCushion(g){
  const q=g.seated;
  if(q){
    const pose=cushionPose(q.anchor,g.p,q.motion,g.elapsed);
    if(pose.sitFraction>=1)q.motion=null;
    return pose;
  }
  if(g.rising){
    const pose=cushionPose(null,g.p,g.rising,g.elapsed);
    if(!pose)g.rising=null;
    return pose;
  }
}
export function remoteCushion(rig,a,w,now){
  const anchor=a.seat&&w.objects.get(a.seat)?.seat;
  if(anchor){
    if(rig.seatKey!==a.seat){
      rig.chairMove=rig.arrived||dist(rig.loc,anchor)>3.2?null:sitMotion({...rig.loc,pitch:rig.lastPitch},anchor,now);
      rig.seatKey=a.seat;
    }
    const pose=cushionPose(anchor,a,rig.chairMove,now);
    if(pose.sitFraction>=1)rig.chairMove=null;
    rig.cushion=pose;return pose;
  }
  if(rig.seatKey){
    rig.seatKey=null;
    rig.chairMove=riseMotion(rig.cushion,now);rig.cushion=null;
  }
  if(rig.chairMove){
    if(a.held||dist(rig.chairMove.from,a)>3.92){rig.chairMove=null;return;}
    const pose=cushionPose(null,a,rig.chairMove,now);
    if(!pose)rig.chairMove=null;
    return pose;
  }
}
