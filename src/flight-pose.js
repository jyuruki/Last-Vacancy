import {MathUtils} from 'three';

// Blend from the regular gait into the lift. Bent knees and elbows follow
// the arc, then reach down during descent. Keep all hit and floor state in
// the director. Remote rigs only need vertical speed and the usual pose.
export function flightPose(e,dt){
  const v=e.launchVelocity?.y??e.remoteRise,air=Number.isFinite(v);
  if(!air&&!e.airPose)return;
  const {limbs={},elbows,knees,head,torso}=e.rig;
  const state=e.airPose??={w:0,left:limbs.leftArm?.rotation.z||0,right:limbs.rightArm?.rotation.z||0};
  const w=state.w=MathUtils.damp(state.w,air?1:0,air?17:12,dt);
  const blend=(o,x)=>{if(o)o.rotation.x+=w*(x-o.rotation.x);};
  const lift=MathUtils.clamp(.5+(v??-6)*.087,0,1);
  const tuck=Math.sin(lift*Math.PI),side=((e.remoteKey??e.id)%2?1:-1);
  const spread=.97-.43*lift+.56*tuck;
  if(limbs.leftArm)limbs.leftArm.rotation.z=state.left-spread*w;
  if(limbs.rightArm)limbs.rightArm.rotation.z=state.right+spread*w;
  blend(limbs.leftArm,-.71+lift*.91-side*.29);
  blend(limbs.rightArm,-.71+lift*.91+side*.29);
  blend(elbows?.left,-.61-.55*tuck);blend(elbows?.right,-.55-.37*tuck);
  blend(limbs.leftLeg,-.31-.63*tuck-.28*side);
  blend(limbs.rightLeg,-.31-.63*tuck+.28*side);
  blend(knees?.left,.57+.73*tuck+.23*side);
  blend(knees?.right,.57+.73*tuck-.23*side);
  blend(torso,.44-.81*lift);blend(head,-.26+.47*lift);
  e.group.rotation.z+=side*(.19+.26*tuck)*w;
  if(!air&&w<.012){
    if(limbs.leftArm)limbs.leftArm.rotation.z=state.left;
    if(limbs.rightArm)limbs.rightArm.rotation.z=state.right;
    e.airPose=null;
  }
}
