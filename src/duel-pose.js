import * as THREE from 'three';
import { DUEL_ATTACKS } from './boss-duels.js';

const degrees=Math.PI/180, zero=[0,0,0];
const target=new THREE.Quaternion(),angles=new THREE.Euler(0,0,0,'YXZ');

// The gait writes only the axes it animates. Restore the preceding base before
// sampling the next cast frame, including an interrupt or death mid-cast.
export function restoreDuelPose(enemy) {
  const frame=enemy.duelRig;
  if (!frame?.posed) return;
  for (const {bone,rotation,position,scale} of frame.parts) {
    bone.quaternion.copy(rotation); bone.position.copy(position); bone.scale.copy(scale);
  }
  frame.posed=false;
}

function poseRig(rig) {
  const find=name=>rig.group.getObjectByName(name);
  const arms=[],legs=[];
  for(const side of ['left','right']) {
    arms.push(['Arm','Elbow','Hand'].map(joint=>find(side+joint)));
    legs.push(['Leg','Knee','Foot'].map(joint=>find(side+joint)));
  }
  const extras=rig.sprites.map(([name,motion])=>[find(name),motion]);
  const bones=new Set([rig.torso,rig.hips,rig.head,...arms.flat(),...legs.flat(),...extras.map(([bone])=>bone)].filter(Boolean));
  return {arms,legs,extras,parts:[...bones].map(bone=>({bone,rotation:new THREE.Quaternion(),position:new THREE.Vector3(),scale:new THREE.Vector3()}))};
}

// MotelDuelPose.cpp. The coordinates below are the source's pitch, yaw, roll
// in degrees, and pelvis depth in centimetres. The coordinate change is made
// once at the bone, preserving the handedness of each slam, turn and signal.
export function poseDuel(enemy, T) {
  const action=enemy.bossAction,rig=enemy.rig;
  if(!action || !rig.hips) return;
  const kind=action.kind,move=DUEL_ATTACKS[kind],end=move.windup+move.release;
  const Rise=(a,b)=>THREE.MathUtils.smoothstep(T,a,b);
  const Hold=(a,b,c,d)=>Rise(a,b)*(1-Rise(c,d));
  const Beat=(at,lead=.16,decay=.32)=>Hold(at-lead,at,at,at+decay);
  const blend=Hold(0,.18,end-.34,end);
  if(!blend) return;
  const frame=enemy.duelRig??=poseRig(rig);
  for(const {bone,rotation,position,scale} of frame.parts){rotation.copy(bone.quaternion);position.copy(bone.position);scale.copy(bone.scale);}
  frame.posed=true;
  const Turn=(bone,[pitch,yaw,roll])=>{
    if(!bone || !bone.visible)return;
    angles.set(-pitch*degrees,yaw*degrees,-roll*degrees,'YXZ');
    bone.quaternion.slerp(target.setFromEuler(angles),blend);
  };
  const Set=Turn;
  const threeJoints=(parts,s,a,b,c)=>{const row=parts[s<0?0:1];Turn(row[0],a);Turn(row[1],b);Turn(row[2],c);};
  const Arm=(s,a,b,c=zero)=>threeJoints(frame.arms,s,a,b,c);
  const Leg=(s,a,b,c)=>threeJoints(frame.legs,s,a,b,c);
  const Extras=fn=>frame.extras.forEach(([bone,motion],i)=>fn(bone,motion,bone.position.x<0?-1:1,i));
  const Pulse=(bone,size)=>bone.scale.setScalar(THREE.MathUtils.lerp(bone.scale.x,size,blend));
  let pelvisOffset=0;
  const Brace=(depth,spread=0)=>{
    pelvisOffset-=depth;
    const thigh=(frame.legs[0][1]?.position.length()||0)*100,shin=(frame.legs[0][2]?.position.length()||0)*100;
    if(thigh<1||shin<1)return;
    for(const s of [-1,1]){
      const x=s*spread,h=Math.max(10,thigh+shin-depth-1);
      const d=THREE.MathUtils.clamp(Math.hypot(h,x),Math.abs(thigh-shin)+.01,thigh+shin);
      const acos=value=>Math.acos(THREE.MathUtils.clamp(value,-1,1));
      const a=(Math.atan2(x,h)+acos((thigh*thigh+d*d-shin*shin)/(2*thigh*d)))/degrees;
      const b=-acos((d*d-thigh*thigh-shin*shin)/(2*thigh*shin))/degrees;
      Leg(s,[a,0,0],[b,0,0],[-a-b,0,0]);
    }
  };
  const Alt=kind>8,W=Math.sin(T*8);
    switch(kind)
    {
    case 17: {
        const wind=Hold(.03,1.12,1.27,1.57),turn=Hold(1.19,1.38,3.92,4.17);
        const angle=-64*wind+(-64+219*THREE.MathUtils.clamp((T-1.32)/2.64,0,1))*turn;
        Brace(10*wind+7*turn,8);
        Turn(rig.hips,[0,-angle,0]);
        Turn(rig.torso,[18*wind,11*turn,6*turn]);
        for(const s of [-1,1])Arm(s,[0,-s*15,-s*(66*turn+39*wind)],[27*wind,0,0]);
        break;
    }
    case 18: {
        const note=Beat(1.31,.18,.5)+Beat(2.51,.18,.53)+(action.fierce?Beat(3.66,.15,.3):0);
        const breathe=Hold(.01,.95,3.07,3.62);
        Turn(rig.head,[-24*note,3*W,0]);Turn(rig.torso,[7*breathe-21*note,0,0]);
        for(const s of [-1,1])Arm(s,[92*breathe,0,-s*(18+55*note)],[19*breathe,s*45*(1-note),0],[6,0,s*38]);
        Extras((p,m,s,i)=>{if(m===4||m===5)Pulse(p,1+.24*note+.078*Math.sin(i+T*6));});
        break;
    }
    case 19: {
        const a=Beat(1.31),b=Beat(2.17),c=Beat(3.03),thump=a+b+c,lean=b-a-c*.5;
        Brace(thump*8,4);
        Turn(rig.torso,[12*thump,27*lean,11*lean]);Turn(rig.head,[-9*thump,13*lean,0]);
        for(const s of [-1,1]){
          const drop=s<0?a+c:b;
          Arm(s,[128-116*drop,9*s,-24*s],[36*(1-drop),0,0],[-21*drop,0,0]);
        }
        break;
    }
    case 20: {
        const home=Hold(3.11,3.48,3.57,3.91),a=Beat(1.24,.12,.37)+Beat(2.478,.12,.37),b=Beat(1.859,.12,.37);
        Turn(rig.torso,[16*(a+b-home),34*(a-b),0]);Turn(rig.head,[-11*(a+b),-18*(a-b),0]);
        for(const s of [-1,1]){
          const flick=s===1?a:b;
          Arm(s,[35+49*(flick+home),s*34*(1-flick),-s*(15+22*home)],[72*(1-flick-home),0,0],[-51*flick,0,19*s*home]);
        }
        break;
    }
    case 21: {
        const clutch=Hold(.05,1.13,1.24,1.45),pop=Beat(1.45)+Beat(1.83)+Beat(2.2);
        Turn(rig.torso,[21*clutch-26*pop,0,5*W]);Turn(rig.head,[8*clutch-19*pop,0,0]);
        Brace(12*clutch,6);
        Extras((p,m,s,i)=>{
          const wave=Math.sin(i*1.62-T*11);
          if(m===1||m===4||m===5)Set(p,[8*wave+18*pop,s*(11*clutch+5*wave),-s*(15*clutch-24*pop+7*wave)]);
          if(m===8)Pulse(p,1+.18*clutch-.1*pop);
        });
        for(const s of [-1,1])Arm(s,[49+41*pop,s*34*clutch,-s*(16+33*pop)],[38*clutch,0,0]);
        break;
    }
    case 22: {
        const spread=Hold(.05,1,1.36,2.47)+Hold(3.32,3.94,3.98,4.08),slide=Hold(2.48,3.32,3.44,3.94);
        Turn(rig.torso,[-9*spread,-22*slide,14*slide]);Turn(rig.head,[13*spread,19*slide,-9*slide]);
        for(const s of [-1,1])Arm(s,[84,-s*(74*spread+8),-s*12],[4,0,0],[18,54*s,-s*12]);
        Extras((p,m,s,i)=>{if(m===4||m===5)Set(p,[13*Math.cos(T*7+i),8*slide,-s*35*spread]);});
        break;
    }
    case 23: {
        const wind=Hold(.05,1.14,2.13,2.38),slam=Beat(2.38,.21,.68),reel=Beat(1.4)+Beat(1.775);
        Brace(17*slam+3*reel,9);
        Turn(rig.torso,[-22*wind+47*slam,0,0]);Turn(rig.head,[23*wind-18*slam,0,0]);
        for(const s of [-1,1]){
          const snap=Beat(s<0?1.4:1.775);
          Arm(s,[148*wind-88*snap+36*slam,s*7,-s*(27*wind+9*slam)],[17*wind,0,0]);
        }
        break;
    }
    case 24: {
        let hit=0,side=0;
        for(let i=0;i<(action.fierce?4:3);i++){
          const n=Beat(1.56+.648*i,.127,.395);hit+=n;side+=i%2?n:-n;
        }
        Turn(rig.torso,[-9+18*hit,22*side,9*side]);Turn(rig.head,[-13*hit,-24*side,0]);
        for(const s of [-1,1])Arm(s,[133-66*hit,23*side,-s*(31-62*hit)],[12*hit,0,0],[-22*hit,0,0]);
        Extras((p,m,s,i)=>{
          if(m===1)Set(p,[-4*hit,12*Math.sin(9*T-i*1.15)+6*side,5*Math.cos(i+T*9)]);
          if(m===8)Set(p,[-17-32*hit,0,0]);
        });
        break;
    }
    case 1:case 9: // Brakeman. Lock the left buffer forward, or wrench the boiler open twice.
    {
        const Run=Hold(1.07,1.25,1.92,2.13);
        const Coil=Hold(0,1,1.07,1.25);
        const Brake=Beat(2,.1,.42);
        const Steam=Beat(1.1)+Beat(1.85);
        const Pressure=Hold(.04,.96,1.92,2.32);
        const Force=Alt?Steam:Run;
        if(!Alt){
            if(Run<.01 && T>1.95)Brace(13*Brake);
            if(T<1.25)Brace(15*Coil,12*Coil);
            // The running legs keep the travel cycle from Animate.
            Turn(rig.torso,[-13-34*Run+19*Brake,29*Coil+13*Run-25*Brake,9*Coil]);
            Turn(rig.head,[13+28*Run-24*Brake,-23*Coil-10*Run,6*Brake]);
            Arm(-1,[26+15*Coil+112*Run+57*Brake,12*Coil-9*Run,11*Coil],[72*Coil+10*Brake,0,0]);
            Arm(1,[55+44*Coil-102*Run,21*Coil,-21-30*Brake],[33+52*Run,0,0]);
        }else{
            Brace(14*Pressure-10*Steam);
            Turn(rig.torso,[-18*Pressure+41*Steam,4*W*Pressure,0]);
            Turn(rig.head,[15*Pressure-52*Steam,0,0]);
            for(const S of [-1,1])Arm(S,[49*Pressure+33*Steam,S*(22+38*Steam),-S*(9+48*Steam)],[54*Pressure-44*Steam,0,0]);
        }
        Extras((P,M,S,I)=>{
            if(M==7)Set(P,[0,0,72*T+390*Rise(.5,2.3)]);
            if(M==8)Set(P,[-8-35*Force-5*Pressure*W,0,0]);
        });
        break;
    }
    case 2:case 10: // Cantor. Two breaths through the sternum, or a left/right antiphon.
    {
        const A=Alt?1.25:1.2,B=Alt?2.3:2.45;
        const First=Beat(A,.12,.62),Second=Beat(B,.12,.62),Sing=First+Second;
        const Inhale=Hold(0,A-.18,A-.12,A)+Hold(A+.4,B-.18,B-.12,B);
        const Lead=Alt?(Second-First):0;
        pelvisOffset+=13*Inhale-9*Sing;
        Turn(rig.torso,[17*Inhale-24*Sing,21*Lead,12*Lead]);
        Turn(rig.head,[24*Inhale+38*Sing,-7*Lead,6*W*Sing]);
        for(const S of [-1,1]){
            const VoiceBeat=Alt?(S<0?First:Second):Sing;
            Arm(S,[43+76*Inhale+48*VoiceBeat,S*(20+34*VoiceBeat),-S*(22+37*VoiceBeat)],
                [33*Inhale-16*VoiceBeat,0,0],[-32*VoiceBeat,0,S*38*VoiceBeat]);
            Leg(S,[-18*Inhale+22*Sing,0,-S*13*Sing],[-19*Sing,0,0],[10*W,0,0]);
        }
        Extras((P,M,S,I)=>{
            if(M==2)Pulse(P,1-.18*Inhale+.58*Sing+.07*Sing*Math.sin(61*T));
            if(M==1)Set(P,[26*Inhale-33*Sing+4*W,S*(37*Inhale-23*Sing),S*13*Sing]);
            if(M==6)Set(P,[-38*Sing+17*Math.sin(9*T+I),0,-S*31*Sing]);
        });
        break;
    }
    case 3:case 11: // Tollkeeper. The thin hand reels in the debt. The bronze fist pays it out.
    {
        const Pull=Alt?Hold(.96,1.18,1.59,2.14):0;
        const Reach=Alt?Hold(0,.93,.98,1.19):0;
        const Impact=Alt?2.35:1.45;
        const Lift=Hold(Alt?1.02:.06,Impact-.28,Impact-.23,Impact);
        const Slam=Hold(Impact-.23,Impact,Impact+.14,Impact+.58);
        const Echo=Alt?0:Beat(2.35,.14,.4);
        Brace(24*Slam+11*Echo+7*Pull,9*Lift);
        Turn(rig.torso,[9*Lift-53*Slam-26*Echo+12*Pull,23*Lift-18*Slam+34*Pull,-12*Lift+10*Slam]);
        Turn(rig.head,[-18*Lift+32*Slam-9*Echo,-22*Lift+16*Slam-22*Pull,0]);
        Arm(1,[12+145*Lift+48*Slam+24*Echo,12*Lift+10*Slam,-12-8*Lift],[16*Lift,0,0]);
        Arm(-1,[39+62*Reach-67*Pull-51*Slam,-17-26*Lift,18+22*Slam],[12+114*Pull,0,0],[0,0,69*Pull]);
        const Swing=Beat(Impact,.08,.63)*Math.sin(21*(T-Impact))+Echo-Pull;
        Extras((P,M,S,I)=>{
            if(M==1)Set(P,[51*Swing+25*Lift,17*Swing,0]);
            if(M==6)Set(P,[18*W+42*Swing,S*11*Math.sin(T*12+I),-S*17*Pull]);
        });
        break;
    }
    case 4:case 12: // Night Auditor. Stamp alternating receipts, or become the hand of the clock.
    {
        const A=Beat(1.25,.1,.32),B=Beat(1.85,.1,.32),C=Beat(2.45,.1,.32);
        const Stamp=Alt?0:A+B+C,Side=Alt?0:B-A-C;
        const Spin=Alt?THREE.MathUtils.clamp((T-1.35)/3,0,1):0;
        const Point=Alt?Hold(0,1.29,4.35,4.71):0;
        // Pivot the mesh so the actor's original heading still defines zero on the dial.
        if(Alt){
            Turn(rig.hips,[0,360*Spin,0]);
            for(const S of [-1,1]){
                const Step=Math.sin(Spin*Math.PI*18)*S;
                Leg(S,[16*Step,11*Step,0],[-27*Math.max(0,Step),0,0],[-9*Step,0,0]);
            }
        }else Brace(11*Stamp);
        Turn(rig.torso,[-9-35*Stamp,19*Side,9*Side]);
        Turn(rig.head,[9+18*Stamp,-23*Side,Alt?0:-30*Math.floor(T*5)]);
        for(const S of [-1,1]){
            const Press=S<0?A+C:B;
            if(Alt)Arm(S,S>0?[37+62*Point,0,0]:[-22,-36,58*Point],[0,0,0],[0,0,S*24*Point]);
            else Arm(S,[118-65*Press,S*(22-19*Press),-S*13],[16-12*Press,0,0],[-31*Press,0,0]);
        }
        Extras((P,M,S,I)=>{
            if(M==7)Set(P,[0,0,Alt?-40+360*Spin:90*(Rise(1.16,1.25)+Rise(1.76,1.85)+Rise(2.36,2.45))]);
            if(M==6)Set(P,[26*Math.sin(14*T+I)-42*Stamp,S*45*Point,-S*(29*Stamp+18*Point)]);
        });
        break;
    }
    case 5:case 13: // Kiln Widow. Alternate diagonal groups against the attached surface.
    {
        const Climbing=!Alt && (action.widow?.mode>=2);
        const Travel=Climbing?Hold(0,.16,3.14,3.35):0;
        const Crouch=Alt?Hold(.05,.92,.99,1.15):
            Hold(Climbing?3.13:.22,3.47,3.49,3.62);
        const Air=Alt?0:Hold(3.49,3.68,3.98,4.1);
        const Land=Alt?0:Beat(4.1,.09,.48);
        const Spit=Alt?Beat(1.15,.15,.42):0;
        const Weave=Alt?Hold(1.25,1.65,3.28,3.72):0;
        const BeatAngle=T*15;
        pelvisOffset-=10*Crouch+15*Land+2*Travel*Math.cos(BeatAngle*2);
        Turn(rig.torso,[16*Crouch-17*Land+23*Air-18*Spit,8*W*Weave,3*W*Travel]);
        Turn(rig.head,[12*Crouch-13*Air+22*Spit,-12*W*Weave,6*W*Crouch]);
        const Scuttle=(S,Phase)=>{
            const Lift=Travel*Math.max(0,Math.sin(Phase));
            return [0,S*(21*Travel*Math.cos(Phase)+12*Air),
                -S*(20*Lift+11*Crouch+33*Air+16*Land)];
        };
        for(const S of [-1,1]){
            const Phase=BeatAngle+(S>0?Math.PI:0);
            Leg(S,Scuttle(S,Phase),[-14*Air,0,S*12*Air],[19*Air,0,0]);
            Arm(S,[29*Crouch+50*Air+47*Spit+20*(1+S*W)*Weave,S*(9+24*Air),-S*(11+31*Crouch)],
                [23*Crouch-17*Air+19*Spit,0,0],[-22*Spit,0,S*36*Weave*W]);
        }
        Extras((P,M,S,I)=>{
            if(M==4 || M==5)Set(P,Scuttle(S,BeatAngle+(M==5?Math.PI:0)+(P.position.z*100)*.012));
            if(M==8)Set(P,[-9-18*Crouch-34*Air-40*Spit-7*W*Weave,0,0]);
        });
        break;
    }
    case 6:case 14: // The Other. Fold behind the glass, then split along two diagonals.
    {
        const Fold=Alt?0:Beat(1.44,.42,.16);
        const A=Alt?0:Beat(1.55,.11,.52),B=Alt?0:Beat(2.25,.13,.5);
        const Spread=Alt?Hold(0,1.26,1.3,2.7):0;
        const Close=Alt?Hold(1.3,2.7,2.76,3.14):0;
        const Cut=A-B;
        pelvisOffset+=17*Spread-22*Fold-12*Close;
        Turn(rig.hips,[0,0,18*Cut]);
        Turn(rig.torso,[17*Spread-19*Close,87*Fold,-49*Cut]);
        Turn(rig.head,[-13*Spread,0,180*Fold+31*Cut]);
        for(const S of [-1,1]){
            const Slice=S<0?A:B;
            Arm(S,[55+38*Slice+39*Close+52*Fold,S*(45*Spread-32*Close-44*Fold),-S*(26+42*Spread-24*Slice)],
                [11+13*Fold,0,0],[0,0,S*(42*Slice+64*Close)]);
            Leg(S,[-18*Spread+21*Fold,0,-S*23*Spread],[-32*Fold,0,0],[0,0,0]);
        }
        Extras((P,M,S,I)=>{
            if(M==1)Set(P,[14*Cut,S*(54*Spread+39*(A+B)-12*Close),S*24*Fold]);
            if(M==2)Pulse(P,1+.42*Close+.34*(A+B)-.5*Fold);
            if(M==7)Set(P,[0,0,Alt?360*Rise(.05,2.71):165*Rise(.95,1.55)-231*Rise(1.92,2.25)]);
        });
        break;
    }
    case 7:case 15: // The Fallen. Open the cable fans, tuck the legs, slam the lift shut.
    {
        const Impact=Alt?2.95:2.05;
        const Wind=Alt?Hold(2.19,2.69,2.75,Impact):Hold(0,.67,.69,.83);
        const Air=Alt?0:Hold(.67,.87,1.78,Impact);
        const Smash=Hold(Impact-.23,Impact,Impact+.14,Impact+.58);
        const Left=Alt?Beat(1.3,.2,.43):0,Right=Alt?Beat(2,.2,.43):0;
        const Reel=Alt?Beat(1.55,.2,.3)+Beat(2.25,.2,.32):0;
        Brace(16*Wind+26*Smash,7*Wind);
        Turn(rig.torso,[-23*Wind+19*Air-51*Smash+13*Reel,21*(Left-Right),0]);
        Turn(rig.head,[17*Wind-34*Air+29*Smash,-13*(Left-Right),0]);
        for(const S of [-1,1]){
            const Cable=S<0?Left:Right;
            Arm(S,[19+127*Air+74*Cable-40*Reel+42*Smash+(Alt?132:16)*Wind,
                S*(12+20*Air),-S*(16+30*Air-12*Smash)],[15+71*Reel-13*Smash,0,0]);
            if(Air>.01)Leg(S,[(64+S*19)*Air,0,-S*12*Air],[-101*Air,0,0],[22*Air,0,0]);
        }
        Extras((P,M,S,I)=>{
            const Cable=S<0?Left:Right;
            if(M==6)Set(P,[13*W*Air,S*(23*Wind-86*Cable+31*Reel),S*(29*Wind-37*Air+46*Smash-22*Cable)]);
            if(M==8)Set(P,[-8-36*Air-32*(Left+Right)-37*Smash,0,0]);
        });
        break;
    }
    case 8:case 16: // The Conductor. Signal each lane or pass a current down the articulated tail.
    {
        let Hit=0,Side=0;
        const Count=Alt?8:3;
        for(let I=0;I<Count;++I){
            const At=Alt?1.2+.24*I:1.4+.8*I;
            const Snap=Beat(At,Alt?.085:.16,Alt?.15:.42);
            Hit+=Snap;
            Side+=Snap*(Alt?(I%2?1:-1):(I==0?0:I==1?-1:1));
        }
        const Coil=Hold(.04,1,3,3.51);
        Turn(rig.torso,[18*Coil-38*Hit,25*Side,9*Side]);
        Turn(rig.head,[-11*Coil+26*Hit,5*Side,11*W*Coil]);
        for(const S of [-1,1]){
            const Signal=Math.max(0,Hit+S*Side)*.5;
            Arm(S,[119*Coil-27*Signal,S*(19+17*Signal),-S*(24*Coil-13*Hit)],
                [13*Coil,0,0],[-37*Signal,0,0]);
            Leg(S,[0,0,0],[0,0,0],[0,0,0]);
        }
        let Segment=0;
        Extras((P,M,S,I)=>{
            if(M==8)Set(P,[-11-32*Hit,0,0]);
            if(M==1 && P.parent===rig.head)
                Set(P,[17*Hit,23*Side,-S*(21*Coil-36*Hit)]);
            else if(M==1){
                // Successive rotations accumulate down the chain. Keep local
                // pitch small so the far tip stays above the floor.
                const Phase=T*(Alt?18:7)-Segment*1.21;
                Set(P,[-3*Hit,Coil*(Alt?18:11)*Math.sin(Phase)+3*Side,5*Math.cos(Phase)]);
                ++Segment;
            }else if(M==4 || M==5){
                const Wave=Math.sin(13*T-I+(M==4?Math.PI:0));
                Set(P,[0,S*12*Wave*Coil,-S*14*Math.max(0,Wave)*Coil]);
            }
        });
        break;
    }
    }
  rig.hips.position.y+=pelvisOffset*.01*blend;
}
