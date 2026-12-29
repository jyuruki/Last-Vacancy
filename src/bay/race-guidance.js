import {bearing,clamp,dist,project,range,wrap} from './math.js';
import {models,surface} from './driving.js';
import {returnRoad,targets,valueAt} from './rally.js';
import {coast} from './geography.js';

// Measure changes of heading on the same spaced mesh points used for the
// road. A pair of timing gates can miss a whole bend or span both sides of
// an S. Calculate the crests of signed curvature once, away from the HUD.
function measure(path){
  const samples=[];
  let metres=0;
  for(let i=1;i<path.length-2;i++){
    metres+=dist(path[i-1],path[i]);
    if(i<2)continue;
    const a=path[i-2],b=path[i],c=path[i+2];
    const curve=2*wrap(bearing(b,c)-bearing(a,b))/(dist(a,b)+dist(b,c));
    samples.push({metres,curve});
  }
  return samples.filter(({curve},i)=>Math.abs(curve)>.0215&&
    samples.slice(Math.max(0,i-3),i+4).every(b=>b.curve*curve<=curve*curve));
}
const bends=Object.fromEntries(Object.entries(coast).map(([key,path])=>[key,measure(path)]));

// Use the next authorised gate to stay on the right deck at the overpass.
// Allow time to read the call, move a thumb and slow before turning in.
export function bendAdvice(gate,c){
  const line=bends[gate.section],m=models[c.type];
  if(!line||!m||!Number.isFinite(gate.metres)||c.v<1.2)return;
  const progress=gate.metres+clamp(valueAt(gate,c),-34,0),top=m.top/3.6;
  for(const {metres,curve} of line){
    const remaining=metres-progress;
    if(remaining<1.6)continue;
    const target=Math.sqrt(.9*m.grip/Math.abs(curve));
    if(target>.91*top)continue;
    const notice=8.5+top*.92+(top*top-target*target)/(2*m.brake*.82);
    if(remaining>notice)continue;
    const speed=5*Math.round(target*.72);
    return {right:curve>0,speed,remaining,notice,brake:c.v*3.6>speed+3};
  }
}

// Derive the town advice from the actual 90 degree turn. Reserve reaction
// time before braking and carry the target through the apex until straight.
// This is a hint only. The driver always owns the pedals.
const start=returnRoad[1],end=returnRoad.at(-2),radius=end.x-start.x;
export function highStreet(c){
  if(Math.abs(c.x-start.x)>radius+.4||c.x>end.x+.39||c.z<end.z-5.66||c.z>start.z+48)return;
  const distance=Math.max(0,c.z-start.z-.5),m=models[c.type];
  const target=Math.sqrt(m.grip*radius*.874);
  const limit=Math.sqrt(target*target+2*m.brake*.78*distance);
  const notice=Math.max(18,c.v*.91+Math.max(0,(c.v*c.v-target*target)/(2*m.brake*.78)));
  return {target,limit,distance,notice};
}
export function paceNote(course,e,c){
  if(!e||e.finish||e.quit)return '';
  const list=targets(course,e);
  if(!list.length)return '';
  if(list.every(q=>Math.abs(wrap(q.yaw-c.yaw))>1.791||c.v<-.4))return 'Wrong way';
  if(list.every(q=>dist(c,q)>34))return 'Missed gate · Recover +2 s';
  if(list.length===2||e.n===course.split)return '← Narrows　 ·　 Kite Ridge →';
  if(e.n===course.gates.length-1)return 'Finish';
  if(course.id==='circuit'&&e.n>course.sectors[4]){
    const turn=highStreet(c);
    if(turn&&turn.distance<turn.notice){
      const pace=Math.round(turn.target*3.6);
      return (c.v>turn.target+1.3?'Brake · ':'')+'Right '+pace+' km/h ›';
    }
  }
  const bend=bendAdvice(list[0],c);
  if(!bend)return '';
  return (bend.brake?'Brake · ':'')+(bend.right?'Right ':'‹ Left ')+bend.speed+' km/h'+(bend.right?' ›':'');
}
// Face both approaches to the fork. The driving direction reverses at
// the south approach, but the same branch is on the driver's left.
export function junctionSigns(){
  return [[coast.start.at(-5),coast.start.at(-1)],[coast.end[4],coast.end[0]]]
    .map(([p,q])=>({...p,yaw:bearing(p,q)}));
}
export function markerPose(gate){
  const road={...gate,roll:0,pitch:0};
  surface(road);
  return {pitch:road.pitch,roll:road.roll};
}

// Suppress a best line when it would be between the player and their own
// chase camera. Otherwise its transparent roof can fill the entire screen.
export function ghostOpacity(car,p,eye){
  const distance=range(car,p),clear=clamp((distance-1.426)/2.71);
  if(!clear)return 0;
  const foot=project(p,car,eye);
  const angleGap=foot.t<.04?1:clamp((foot.d-1.28)/1.45);
  const behind=clamp((dist(eye,p)-1.65)/2.19);
  return .359*clear*Math.max(angleGap,foot.t>=1?behind:0);
}
