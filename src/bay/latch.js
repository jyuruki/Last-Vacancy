import {clamp,dist,mix} from './math.js';
import {downward} from './body-view.js';
import {box,adjustable} from './kit.js';
import {doorNoise} from './door-audio.js';
import {leafAt,leafPoint} from './hinge.js';

// Both sides share a spindle. Baked levers only update their vertex ranges
// during a press and cost no extra calls on a street full of shop fronts.
export function fitLevers(leaf,w,metal){
  const bars=[];
  for(const side of [-1,1]){
    const bar=box(leaf,w*.5-.25,1.03,side*.139,.225,.04,.045,metal);
    bars.push({bar,move:adjustable(bar,.117)});
  }
  let before=0;
  return a=>{
    if(a===before)return;
    for(const {bar,move} of bars){
      bar.rotation.z=a;bar.position.x=w*.5-.17-.08*Math.cos(a);bar.position.y=1.03-.08*Math.sin(a);move();
    }
    before=a;
  };
}
function ramp(t){
  const f=clamp(t);return f*f*(3-2*f);
}
export function pressAngle(age){
  return .467*ramp((age-.048)/.073)*(1-ramp((age-.136)/.116));
}
export function graspPoint(d,side,age,index=0){
  const l=leafAt(d);
  if(d.pulls){
    const [edge,h,depth]=d.pulls[index];
    return leafPoint(l,edge===null?d.width*.5:d.width-edge,h,side*depth);
  }
  const a=pressAngle(age);
  return leafPoint(l,d.width-.17-.08*Math.cos(a),1.03-.08*Math.sin(a),.139*side);
}
function project(p,grip){
  const x=grip.x-p.x,z=grip.z-p.z,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  return {x:-x*c-z*s,y:grip.y-p.y,z:x*s-z*c};
}
export function beginGrasp(d,p,start){
  const l=leafAt(d),side=(p.z-l.z)*l.c-(p.x-l.x)*l.s>=0?1:-1;
  let grip=graspPoint(d,side,0),index=0;
  for(let i=1;i<(d.pulls?.length||0);i++){
    const other=graspPoint(d,side,0,i);
    if(dist(p,other)<dist(p,grip)){grip=other;index=i;}
  }
  return {d,start,index,side,arm:project(p,grip).x>0?1:0};
}
export function reachPose(reach,p,width,now,duck=false,box=null){
  const {d,start,index,side,arm}=reach,age=now-start;
  if(age<0||age>=.397)return;
  const grip=graspPoint(d,side,age,index);
  const hand=project(p,grip);
  if(hand.z<-.15||dist(d,p)>(d.focus.search||d.focus.r)+.56)return {action:0};
  const s=arm?1:-1,shoulder=s*width*.236,y=1.349-(duck?.38:0);
  // A long-range interaction is a gesture. Only a handle within arm's
  // length moves the palm all the way to the physical contact point.
  const x=hand.x-shoulder,h=hand.y-y,z=hand.z;
  const scale=Math.min(1,.585/Math.max(.001,Math.hypot(x,h,z)));
  const f=ramp(age/.079)*(1-ramp((age-.191)/.206))*ramp((hand.z+.15)/.262);
  const hands=[],handTilt=[];
  const down=downward(p.pitch||0),walk=p.walk||0;
  let restX=s*(.305+.013*down),restY=y-.496+walk*.075+.036*down;
  let restZ=.071+.121*down-s*Math.sin(p.phase||0)*.26*walk;
  const carton=box?.userData.cartonHands;
  if(carton){
    const base=box.userData.cradle;
    [restX,restY,restZ]=carton[arm];
    // Cradle the load against the opposite forearm while the near hand
    // takes the lever. Rebuild from the grip every frame, never accumulate.
    const brace=ramp(age/.077)*(1-ramp((age-.192)/.197));
    box.position.set(mix(base.x,-s*.173,brace),mix(base.y,.899,brace),mix(base.z,.331,brace));
    const support=carton[1-arm],at=box.position;
    hands[1-arm]=[mix(support[0],at.x-s*.071,brace),
      mix(support[1],at.y-.047,brace),mix(support[2],at.z+.012,brace)];
    handTilt[1-arm]=-1.634;
  }
  hands[arm]=[mix(restX,shoulder+x*scale,f),mix(restY,y+h*scale,f),mix(restZ,z*scale,f)];
  handTilt[arm]=mix(carton?-Math.PI*.52:0,d.pulls?-1.043:-1.282,f);
  return {hands,handTilt,action:0,wave:0};
}
const furnishing=tag=>tag==='place'||tag==='arrange'||tag?.startsWith('box:');
export function installLatches(g){
  const motions=new Map();
  const clear=()=>{for(const q of motions.values())q.d.press?.(0);motions.clear();};
  const release=id=>{
    const q=motions.get(id);if(!q)return;
    if(!Array.from(motions.values()).some(r=>r!==q&&r.d===q.d&&r.start>=q.start))q.d.press?.(0);
    motions.delete(id);
  };
  g.latch=(d,who)=>{
    const a=g.net.actor(who);if(!a||a.space!==g.world.id||a.seat||a.held&&!furnishing(a.held))return;
    release(who);
    motions.set(who,beginGrasp(d,a,g.elapsed));
  };
  g.carryLatch=box=>{
    const q=motions.get(g.s.id);
    if(q)return reachPose(q,g.p,g.avatar.width,g.elapsed,false,box);
  };
  g.net.on('latch',({space,key,who,open,sign})=>{
    if(space!==g.world?.id)return;
    const d=g.world.doors.find(o=>o.id===key);if(!d||d.locked?.())return;
    d.set(open,sign,dist(d,g.p)>12,true);
    if(dist(d,g.p)<21)g.latch(d,who);
  });
  g.net.channel('latch',{
    pose(a,rig){
      const q=motions.get(a.id);
      if(q&&(!a.held||furnishing(a.held))&&!a.seat&&!rig.lift)
        return reachPose(q,{...rig.loc,pitch:a.pitch,phase:a.phase,walk:a.walk},rig.width,g.elapsed,a.duck,rig.prop);
    },leave:release,closed:clear,sleep:clear
  });
  g.systems.push({
    enter:clear,
    tick(){
      for(const [id,q] of motions){
        const age=g.elapsed-q.start;
        if(age>=.397||q.d.focus.removed){release(id);continue;}
        if(!q.clicked&&age>=.087){q.clicked=true;doorNoise(g,q.d,'latch',q.d.press?.95:.57);}
        q.d.press?.(pressAngle(age));
      }
    },
    idlePose(p,rig){
      const q=motions.get(g.s.id);
      if(q&&!g.seated&&!g.rising)return reachPose(q,p,rig.width,g.elapsed,p.duck);
    }
  });
}
