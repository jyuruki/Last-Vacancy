import {Quaternion} from 'three';
import {PERKS} from '../data.js';
import {group,box,cyl,blob,bake,dispose,paint,v3} from './kit.js';
import {smooth,timed,handsBusy} from './weapon-hands.js';
import {clamp,mix} from './math.js';

export const sipDuration=1.167;
const turnAround=new Quaternion(0,1,0,0);
const cream='#fff2cb',silver='#ccd8d2';

// This cue is cosmetic. The perk takes effect at the machine and the
// trigger, reload, aim and quick knife can interrupt the gesture.
export function takeTonic(m,key){
  m.tonic=key;
  m.sipUntil=m.aim||m.readyFrag||handsBusy(m)||m.health<=0?0:m.time+sipDuration;
}
export function sipPhase(m,t=m.time){
  if(!m.tonic||!(m.sipUntil>t)||m.health<=0||m.aim||m.readyFrag||m.transit?.riding||handsBusy(m,t))return 0;
  return clamp(1-(m.sipUntil-t)/sipDuration);
}
export function tonicBottle(parent,key){
  const tint=PERKS.find(o=>o.id===key)?.color||'#69b2be';
  const bottle=group(parent),dark=paint(tint,.47);
  bottle.name='Perk · '+key;
  cyl(bottle,0,.019,0,.031,.138,tint,14);
  cyl(bottle,0,-.05,0,.029,.007,dark,14,1.07);
  cyl(bottle,0,.1,0,.031,.024,tint,14,.57);
  cyl(bottle,0,.127,0,.0176,.031,dark,12,.912);
  cyl(bottle,0,.144,0,.019,.007,silver,12);
  cyl(bottle,0,.148,0,.013,.002,'#402f25',12);
  for(const h of [-.042,.038,.084])cyl(bottle,0,h,0,.0318,.004,cream,14);
  cyl(bottle,0,.119,0,.0184,.007,cream,14);
  // A raised badge faces the player's eyes above the curled fingers.
  const badge=group(bottle,0,.061,0,.31);
  cyl(badge,0,0,.029,.021,.006,dark,12,1,Math.PI/2);
  if(key==='Jug'){
    box(badge,0,0,.033,.008,.027,.002,cream);
    box(badge,0,0,.033,.027,.008,.002,cream);
  }else if(key==='Revive'){
    for(const x of [-.0068,.0068])blob(badge,x,.005,.033,.008,.008,.002,cream);
    box(badge,0,-.003,.033,.017,.017,.002,cream,0,Math.PI/4);
  }else if(key==='Speed'){
    for(const x of [-.007,.003])for(const s of [-1,1])
      box(badge,x,s*.006,.033,.005,.015,.002,cream,0,s*.67);
  }else{
    for(const x of [-.006,.006]){
      box(badge,x,-.003,.033,.007,.017,.002,cream);
      blob(badge,x,.005,.033,.0036,.007,.002,cream);
    }
  }
  return bake(bottle);
}

// The gun stays in the firing hand. Place the support wrist in camera
// coordinates then transform it back into the live weapon frame. Crew
// views use the same grip in the character's own forward frame.
export function poseTonic(kit,key,t,view){
  let bottle=kit.bottle;
  if(bottle)bottle.visible=false;
  if(!(t>0&&t<1))return;
  const reach=timed(t,0,.116,.892,1),lift=timed(t,.106,.318,.784,.913);
  const sip=timed(t,.361,.591,.674,.82);
  const rig=kit.root,hand=kit.left.root;
  if(t>=.106&&t<.913){
    if(kit.tonic!==key){
      if(bottle)dispose(bottle);
      kit.tonic=key;kit.bottle=bottle=tonicBottle(hand,key);
    }
    bottle.visible=true;
  }
  const inverse=rig.quaternion.clone().invert();
  const relative=inverse.clone().multiply(view.camera||turnAround);
  const target=v3(-.215+.039*lift+.068*sip,-.392+.291*lift+.029*sip,-.327-.064*lift+.193*sip);
  if(view.camera){
    target.x-=view.x;target.y-=view.y;target.z-=view.z;
  }else{
    target.x+=rig.position.x;target.y+=view.eye-rig.position.y;
    target.z+=rig.position.z-.093;
  }
  target.applyQuaternion(relative);
  hand.position.lerp(target,reach);
  const rest=hand.quaternion.clone();
  hand.quaternion.copy(relative);
  hand.rotateX(mix(-.112,1.765,sip));
  hand.rotateY(-.334+.155*smooth(.2,.51,t));
  hand.rotateZ(-.089-.378*sip);
  if(reach<1)hand.quaternion.slerp(rest,1-reach);
  if(sip&&view.head){
    // Hold the bottle rim against the lips through head turns and ducking.
    const lips=v3(0,-.088,.164).applyQuaternion(view.head.quaternion).add(view.head.position);
    lips.sub(rig.position).applyQuaternion(inverse);
    hand.position.lerp(lips.sub(v3(0,.146,0).applyQuaternion(hand.quaternion)),sip);
  }
  kit.left.index.rotation.y*=1-reach;
}
