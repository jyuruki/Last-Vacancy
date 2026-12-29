import {StalkerCrawl} from '../stalker-crawl.js';
import {clamp} from './math.js';

// Only the host accumulates damage. The mask and start time are sufficient
// for the same pose on a late join, even when one update covers many pellets.
const LEFT=1,RIGHT=2,LIMP=4,DRAG_RIGHT=8,DOWN=16;
const sideOf=flags=>flags&DRAG_RIGHT?1:-1;
const fallSeconds=.52;

class DragCrawl extends StalkerCrawl {
  constructor(d,e){
    super(e.rig);
    this.director=d;
    this.side=sideOf(e.injury);
    const {hips,torso,head}=this.rig;
    e.group.scale.copy(e.nativeScale);
    e.group.rotation.z=0;
    this.from=hips.position.clone();
    this.before=[hips,torso,head,...this.contacts.flatMap(c=>[c.upper,c.lower,c.end])].map(bone=>[bone,bone.quaternion.clone()]);
  }
  pose(e,dt,world,breath,attack,windup,flinch,fold=0){
    // Pull with the sound arm, dragging the injured foot across the surface.
    this.groundWorld=world;
    super.pose(e,dt,world,breath,attack,windup,flinch,fold);
    if(!this.before)return;
    const p=clamp((this.director.time-e.fallAt)/fallSeconds);
    const u=p*p*(3-2*p);
    this.rig.hips.position.lerp(this.from,1-u);
    for(const [bone,q] of this.before)bone.quaternion.slerp(q,1-u);
    if(p===1)this.before=null;
  }
  solve(c,lift,yaw){
    if(!c.front&&c.side===this.side){
      const {position}=this.rig.group;
      this.point.copy(position).addScaledVector(this.forward,-.96)
        .addScaledVector(this.right,c.side*.18);
      this.point.y+=.045;
      this.ground(this.point,position.y,.045,this.groundWorld);
      lift=0;
    }
    super.solve(c,lift,yaw);
  }
}

// Apply a snapshot without replaying the stagger, damage or speed loss.
export function readInjury(d,e,flags,at){
  if(!flags||flags===e.injury)return;
  e.injury=flags;
  if(flags&DOWN&&!e.crawl){
    e.fallAt=at??d.time;
    e.crawl=new DragCrawl(d,e);
  }
}

function strike(d,e,ctx,amount){
  if(e.type==='boss'||!e.alive||!e.health||ctx.chainDepth>0||!amount)return;
  const region=ctx.region;
  if(!['leftArm','rightArm','leftLeg','rightLeg'].includes(region))return;
  const arm=region.endsWith('Arm'),side=region.startsWith('left')?LEFT:RIGHT;
  const old=e.injury||0;
  if(arm?old&side:old&DOWN)return;
  const tally=e.wounds??={};
  const hurt=tally[region]=(tally[region]||0)+amount;
  let flags=old,interrupt=0,cue;
  if(arm){
    if(hurt<Math.min(37,e.maxHealth*.15))return;
    flags|=side;
    e.attackDamage*=.74;
    interrupt=.32;
    cue='arm';
  }else{
    if(!(old&LIMP)&&hurt>=Math.min(34,e.maxHealth*.14)){
      flags|=LIMP|(side===RIGHT?DRAG_RIGHT:0);
      e.speed*=.68;
      interrupt=.13;
      cue='leg';
    }
    if(!e.crawl&&hurt>=Math.min(88,e.maxHealth*.32)){
      flags=(flags&~DRAG_RIGHT)|DOWN|(side===RIGHT?DRAG_RIGHT:0);
      e.speed=Math.min(e.speed*.69,1.42);
      e.attackDamage*=.78;
      e.tempo*=.91;
      interrupt=fallSeconds;
      cue='fall';
    }
  }
  if(!cue)return;
  readInjury(d,e,flags,d.time);
  d.stun(e,interrupt);
  if(cue==='fall')e.stunUntil=Math.max(e.stunUntil,d.time+fallSeconds);
  e.nextAttack=Math.max(e.nextAttack,e.stunUntil+.11);
  return cue;
}

function pose(e,moving,stride,slash){
  const flags=e.injury;
  const {limbs,knees,torso,elbows}=e.rig;
  // Ground the good leg. The other takes a shorter step and carries less weight.
  if(flags&LIMP){
    const s=sideOf(flags),side=s<0?'left':'right';
    const weight=.5+.5*s*Math.sin(stride);
    limbs[side+'Leg'].rotation.x=limbs[side+'Leg'].rotation.x*.52+.19;
    knees[side].rotation.x=.31+.4*weight*moving;
    torso.rotation.z-=s*(.062+.128*weight*moving);
  }
  if(flags&LEFT){
    limbs.leftArm.rotation.x=-.15-.28*slash;
    limbs.leftArm.rotation.z=.17;
    elbows.left.rotation.x=-1.14;
  }
  if(flags&RIGHT){
    limbs.rightArm.rotation.x=-.15-.28*slash;
    limbs.rightArm.rotation.z=-.17;
    elbows.right.rotation.x=-1.14;
  }
}
function attack(e){
  // Odd strikes use the right hand, even strikes the left one.
  if((e.injury&3)===LEFT)e.attackCount|=1;
  else if((e.injury&3)===RIGHT)e.attackCount+=e.attackCount%2;
}
export const limbHits={strike,pose,attack};
export const injuryText={arm:'Arm stagger',leg:'Slowed',fall:'Crawler'};
