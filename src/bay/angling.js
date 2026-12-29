import {clamp,dist,range,offset,bearing,mix,damp,wrap,rng} from './math.js';
import {SEA,rods,species,habitat,rollCatch} from './fish-data.js';
import {fishWater,hullOverlap} from './boating.js';
import {feeding} from './feeding.js';
import {swimmer,awayTime,wetAt} from './swim-away.js';
import {liftCatch} from './landing-net.js';
import {linePath} from './fishing-line.js';

export function newLine(id,angler,place,rod,spot){
  const s={id,angler,place,rod,spot:{...spot},yaw:spot.yaw,aim:0,elevation:0,phase:'ready',t:0,life:0,
    paid:.633,crank:0,spool:0,slip:0,
    tension:0,slack:0,strain:0,rest:0,speed:0,side:0,lift:0,energy:1,serial:0,cue:'',mode:'',wound:0,
    twitch:0,twitches:0,lastTwitch:-9,pullAt:-9,nibbles:0,biteAt:0,showFish:false,hooked:false,nonce:0};
  hangFloat(s);return s;
}
const stroke=.218,release=.124;
const soft=x=>{const a=clamp(x);return a*a*(3-2*a);};
function hangFloat(s){
  s.tip=rodState(s).tip;s.lure={...s.tip,y:s.tip.y-.633};s.paid=.633;
}
function turnReel(s,wound,slip=0){
  s.crank+=wound*5.931;
  s.spool+=(wound-slip)*13.763;
}
const cue=(s,name)=>{s.cue=name;s.serial++;};
const change=(s,phase,name)=>{s.phase=phase;s.t=0;if(name)cue(s,name);};
const isAfloat=s=>['soak','nibble','bite'].includes(s.phase);
export const powerAt=seconds=>clamp(.135+seconds*.846,.159,1);
export function rodState(s){
  const m=rods[s.rod],fight=s.phase==='fight'||s.phase==='reach';
  const at=s.spot,cast=s.phase==='air'?soft(s.t/stroke):0;
  const wind=s.phase==='draw'?soft(s.t*3.278):s.phase==='air'?s.draw*(1-cast):0;
  const low=at.boat?.289:0;
  let pitch=.479+s.elevation+wind*1.279;
  if(s.phase==='air')pitch-=cast*(.305+s.elevation);
  else if(isAfloat(s))pitch=.174+s.twitch*.414+s.lift*.166;
  else if(fight)pitch=.673+s.lift*.47+(s.t<.465&&s.phase==='fight'?.386*(1-s.t/.465):0);
  else if(s.phase==='land'||s.phase==='swim')pitch=.963;
  const bend=clamp(fight?s.tension*.59+Math.max(0,SEA-s.lure.y)*.011:wind*.18+Math.sin(cast*Math.PI)*.402,.019,.813);
  const yaw=wrap(s.yaw+s.side*(fight?.795:.271));
  const handle=offset(at,s.yaw,.171+.043*wind,.456-.087*wind+.067*Math.sin(cast*Math.PI),
    1.176-low+.039*Math.sin(pitch)+wind*.172);
  const mid=offset(handle,yaw,0,m.length*.495*Math.cos(pitch),m.length*.495*Math.sin(pitch));
  const tip=offset(mid,yaw,0,m.length*.505*Math.cos(pitch-bend),m.length*.505*Math.sin(pitch-bend));
  return {yaw,pitch,bend,handle,mid,tip};
}
export function drawCast(s){
  if(s.phase==='swim'){
    const yaw=s.yaw;resetLine(s);aimLine(s,yaw);
  }
  if(s.phase!=='ready')return false;
  change(s,'draw','draw');return true;
}
export function aimLine(s,yaw){
  if(!Number.isFinite(yaw)||(s.phase!=='ready'&&s.phase!=='draw'))return;
  const max=s.spot.boat?.836:1.164;
  s.aim=clamp(wrap(yaw-s.spot.yaw),-max,max);s.yaw=wrap(s.spot.yaw+s.aim);
}
export function inSwing(s,p){
  if(!p||p.away||p.id===s.angler||Math.abs(p.y-s.spot.y)>1.51)return false;
  const dx=p.x-s.spot.x,dz=p.z-s.spot.z;
  const a=Math.sin(s.yaw),b=Math.cos(s.yaw),forward=a*dx-b*dz;
  if(forward<.278||forward>rods[s.rod].length+.864)return false;
  const side=b*dx+a*dz;
  return Math.abs(side-.171)<.434;
}
export function targetWater(s,power,boat){
  const m=rods[s.rod],len=m.range*clamp(power,.16,1);
  // The first couple of metres can include the angler's own platform.
  // Never skip the bow of another vessel or cast from Puffin across a pier.
  const deck=!!s.spot.boat;
  if(deck||boat&&dist(boat,s.spot)<6.22){
    for(let d=.24;d<2.46;d+=.201){
      const p=offset(s.spot,s.yaw,0,d);
      if(deck?!fishWater(p,.189):hullOverlap(boat,p,.239))return null;
    }
  }
  let target=null;
  for(let r=2.457;r<=len+.286;r+=.286){
    const p=offset(s.spot,s.yaw,0,Math.min(r,len));p.y=SEA;
    if(!fishWater(p,.41)||boat&&hullOverlap(boat,p,.511)){
      if(target||r>3.55||boat&&!deck&&hullOverlap(boat,p,.511)||deck&&!fishWater(p,.186))break;
      continue;
    }
    target=p;if(r>=len)break;
  }
  return target;
}
export function releaseCast(s,seconds=0,flick=0,boat=null){
  if(s.phase!=='draw')return false;
  const strength=clamp(Math.max(powerAt(clamp(seconds,0,s.t+.27)),clamp(flick)),.168,1);
  const b=targetWater(s,strength,boat);
  if(!b){change(s,'ready','land');return false;}
  const distance=dist(s.spot,b);
  const velocity=Math.sqrt(Math.max(1,distance)*9.81);
  const draw=soft(s.t*3.278);
  const swing=rodState({...s,t:release,phase:'air',draw});
  const launch=offset(swing.tip,s.yaw,0,.374,-.378);
  Object.assign(s,{origin:{...s.lure},launch,draw,destination:b,zone:habitat(b),throwDistance:distance,
    duration:clamp(.35+velocity*.046,.538,1.475),paid:.633,power:strength,nonce:s.nonce+1,
    rest:0,wound:0,twitch:0,twitches:0,lastTwitch:-9,nibbles:0,showFish:false,hooked:false,slack:0,strain:0,energy:1,
    tension:0,side:0,lift:0,slip:0,speed:0,helper:'',fish:null,mode:'',jump:0,velocity:{x:0,z:0},reason:''});
  change(s,'air','cast');return true;
}
export function twitch(s){
  if(!isAfloat(s)||s.phase==='bite'||s.life-s.lastTwitch<.391)return false;
  s.twitch=1;s.twitches++;s.lastTwitch=s.life;
  if(s.rest>2.025)s.deep=true;
  s.rest=0;cue(s,'twitch');return true;
}
export function resetLine(s){
  s.tension=s.strain=s.slack=s.paid=0;s.aim=0;s.yaw=s.spot.yaw;s.showFish=s.hooked=false;s.fish=null;s.mode='';
  s.contact='';s.slideFor=0;s.runout=0;s.helper='';s.netStart=s.netter=null;s.turn=s.side=s.lift=s.twitch=s.speed=s.slip=s.jump=0;
  change(s,'ready');hangFloat(s);
}
function miss(s,reason){
  s.reason=reason;s.showFish=false;s.hooked=false;s.mode='';s.tension=s.speed=s.slip=0;
  change(s,'miss',reason==='Line snapped'?'snap':'loose');
  return false;
}
function contact(s){
  const zone=habitat(s.lure),style=s.deep?3:s.twitches>0?2:s.wound>.882?1:0;
  const school=feeding(s.lure);
  s.fish=rollCatch(s.id+'-'+s.nonce,zone,style,school?.f.presentation===style?6:0);
  s.biteLife=.943+(s.fish.mark%6)*.064+(s.zone===0?.127:0);
  s.zone=zone;s.lure.y=SEA-.16;
  change(s,'bite','bite');
}
export function hook(s,boat=null){
  if(s.phase==='soak'||s.phase==='nibble')return miss(s,'Too soon · wait for the dip');
  if(s.phase!=='bite')return false;
  s.hooked=true;s.showFish=true;s.velocity={x:0,z:0};s.lure.y=SEA-.223;
  s.tension=.29;s.energy=1;s.slack=s.strain=s.side=s.lift=0;
  s.turn=0;s.jump=0;s.mode='';s.phase='fight';s.t=0;
  s.tip=rodState(s).tip;s.paid=Math.max(1,(linePath(s.tip,s.lure,boat)?.length??range(s.tip,s.lure))-.384);
  s.depth=.32;s.struggle=0;s.pulse=0;s.tail=0;
  change(s,'fight','hook');return true;
}
export function nettable(s,who){
  if(!s.hooked||s.phase!=='reach'||!who)return false;
  return dist(who,s.lure)<3.559&&Math.abs(who.y-s.lure.y)<2.95&&s.energy<=.173;
}
export function scoop(s,p,id){
  if(!nettable(s,p))return false;
  s.netter={x:p.x,y:p.y,z:p.z,boat:!!p.boat,yaw:bearing(p,s.lure)};
  s.helper=id;s.netStart={...s.lure};s.hooked=false;s.showFish=true;s.tension=.09;s.speed=s.slip=0;
  change(s,'land','scoop');return true;
}
export function forcePattern(s){
  const f=species[s.fish.kind],style=f.style;
  const k=s.fish.mark/65535;
  const period=3.158+k*.966+(style==='deep'?1.337:style==='dart'?-.631:0);
  const a=(s.t+.071)%period/period,cycle=Math.floor((s.t+.071)/period);
  const sign=(cycle+s.fish.mark)%2?1:-1;
  const left=.265+.735*s.energy;
  let mode='turn',push=.187,side=.793,deep=.29,jump=0;
  if(style==='dart'){
    if(a<.243){mode='dart';push=1.576;side=1.843;}
    else if(a<.486){mode='rush';push=-1.404;side=.536;}
    else if(a<.72){side=-1.295;push=.463;}
    else{mode='rest';push=.033;side=.1;}
  }else if(style==='run'){
    if(a<.402){mode='run';push=2.49;side=.996;}
    else if(a<.602){push=.42;side=2.071;}
    else if(a<.71){mode='rush';push=-1.28;side=1.461;}
    else{mode='rest';push=.129;side=.337;}
  }else if(style==='deep'||style==='dive'){
    if(a<.41){mode='dive';push=style==='deep'?1.293:1.094;side=.712;deep=style==='deep'?2.779:1.735;}
    else if(a<.626){mode='turn';push=.683;side=1.319;deep=1;}
    else{mode='rest';push=.049;side=-.294;}
  }else if(style==='jump'){
    if(a<.202){mode='run';push=2.296;side=1.374;}
    else if(a<.408){
      mode='jump';push=-.343;side=1.646;
      jump=Math.sin((a-.202)/.206*Math.PI)*(1.07+k*.571);
    }else if(a<.689){mode='rush';push=-1.41;side=-.716;}
    else{mode='turn';push=.455;side=1.243;}
  }else{
    if(a<.34){push=1.185;side=1.891;}
    else if(a<.576){mode='rush';push=-1.514;side=-.677;}
    else if(a<.717){mode='dart';push=.943;side=-2.063;}
    else{mode='rest';push=.128;side=.183;}
  }
  if(s.energy<.157){mode='tired';push=side=.112;deep=.132;jump=0;}
  return {mode,push:push*f.power*left,side:side*sign*f.power*left,depth:deep*left,jump:jump*left};
}
const deflections=[.428,.899,1.337,1.598,1.939,2.231].map(a=>[Math.cos(a),Math.sin(a)]);
const swims=(p,b)=>fishWater(p,.131)&&(!b||!hullOverlap(b,p,.127));
// A blocked radial pull slides along the edge. Preserve the budget for this
// step even when the rock is far enough offshore to subtend a tiny angle.
function moveLure(s,goal,boat,dt){
  const p=s.lure,dx=goal.x-p.x,dz=goal.z-p.z;
  const length=Math.hypot(dx,dz);
  if(length<1e-8)return;
  const k=Math.min(1,dt*6.84/length),x=k*dx,z=k*dz;
  const next={x:p.x+x,z:p.z+z};
  if(swims(next,boat)){
    p.x=next.x;p.z=next.z;
    s.slideFor=Math.max(0,(s.slideFor||0)-dt);
    return;
  }
  const home=offset(s.spot,s.spot.yaw+s.aim,0,dist(s.spot,p));
  const sign=s.slideFor>0?s.slideDir:Math.sign(x*(home.z-p.z)-z*(home.x-p.x))||1;
  for(const [a,b] of deflections)for(const side of [sign,-sign]){
    next.x=p.x+a*x-b*z*side;next.z=p.z+a*z+b*x*side;
    if(!swims(next,boat))continue;
    p.x=next.x;p.z=next.z;s.slideDir=side;s.slideFor=.316;
    return;
  }
}
function fight(s,u,dt,boat){
  const spec=species[s.fish.kind],r=rods[s.rod],v=forcePattern(s),p=s.lure;
  const target=bearing(s.spot,p);
  s.yaw=wrap(s.yaw+wrap(target-s.yaw)*clamp(dt*7.7));
  const pull=clamp(u.x||0,-1,1),lift=clamp(u.y||0,-1,1);
  s.side=damp(s.side,pull,r.sweep*7.6,dt);
  s.lift=damp(s.lift,lift,9,dt);
  const counter=clamp(-s.side*Math.sign(v.side),-1,1);
  const running=v.mode==='run'||v.mode==='dive'||v.mode==='dart';
  const reel=!!u.reel&&s.phase!=='reach';
  s.tip=rodState(s).tip;
  // A physical line can go slack even with the spool stopped. Reeling takes
  // in paid-out metres. Automatic drag feeds line back out under a run.
  const guide=linePath(s.tip,p,boat);
  s.contact=guide?.edge||'';
  const span=guide?.length??range(p,s.tip),stretch=span-s.paid;
  const waveLoad=clamp((Math.abs(v.side)-.79)*.173+(running&&reel?Math.max(0,v.push-1.25)*.182:0),0,.617);
  const load=clamp(stretch*r.spring/r.strength+waveLoad*(1-.815*counter),0,2.07);
  s.tension=damp(s.tension,load,14.4,dt);
  const speed=reel?r.wind*(1-.267*clamp(s.tension)):0;
  const clutch=clamp((load-r.drag)*(reel?3.42:11),0,(reel?2.451:4.181)*r.strength);
  s.paid=clamp(s.paid+(clutch-speed)*dt,.659,52);
  if(s.phase==='reach')s.paid=damp(s.paid,Math.max(.753,span-.395),9,dt);
  turnReel(s,speed*dt,clutch*dt);
  s.slip=clutch;s.speed=speed;s.tail+=dt*(3.754+Math.abs(v.side)*4.13+s.energy*7);
  if(s.mode!==v.mode){
    if(v.mode==='jump')cue(s,'jump');
    if(v.mode==='run'||v.mode==='dive')cue(s,'run');
    s.mode=v.mode;
  }
  s.turn=v.side;
  const weight=r.strength*(.784+.272*Math.max(0,counter)+.116*Math.max(0,s.lift));
  const pullSpeed=Math.min(4.17,s.tension*(3.251+.83*(1-s.energy))*weight);
  const radial=v.push-pullSpeed,lateral=v.side*(1-.418*counter)+s.side*.296;
  const sn=Math.sin(target),cs=Math.cos(target);
  s.velocity.x=damp(s.velocity.x,sn*radial+cs*lateral,6.964,dt);
  s.velocity.z=damp(s.velocity.z,-cs*radial+sn*lateral,6.964,dt);
  const next={x:p.x+s.velocity.x*dt,z:p.z+s.velocity.z*dt};
  const focus=s.spot.yaw,reach=clamp(dist(next,s.spot),1.629,50);
  const spread=s.spot.boat?1.165:1.275;
  const angle=clamp(wrap(bearing(s.spot,next)-focus),-spread,spread);
  const water=offset(s.spot,focus+angle,0,reach);
  const x=p.x,z=p.z;
  moveLure(s,water,boat,dt);
  s.velocity.x=(p.x-x)/dt;s.velocity.z=(p.z-z)/dt;
  s.depth=damp(s.depth,Math.max(.089,v.depth*(1-.478*s.lift)-.242*s.tension),4.66,dt);
  s.jump=v.jump;p.y=SEA-s.depth+s.jump;
  const tooMuch=Math.max(0,s.tension-.984);
  s.strain=clamp(s.strain+dt*(tooMuch>.007?tooMuch*5.284+(running&&reel?.326:0):reel?-.563:-.982),0,1.12);
  const loose=stretch<-.814||load<.021&&s.t>.878;
  s.slack=clamp(s.slack+dt*(loose&&s.phase!=='reach'?(stretch<-1.23?.843:.34):-.86),0,1.134);
  if(s.strain>=1)return miss(s,'Line snapped');
  if(s.slack>=1)return miss(s,'Hook slipped · reel in slack');
  const connected=clamp(load*2.65),fatigue=(.027+connected*.124+Math.max(0,counter)*.048+(running&&!reel?.036:0))/(spec.power*(1+s.fish.length/208));
  s.energy=clamp(s.energy-dt*fatigue);
  if(s.phase==='reach')s.strain=Math.max(0,s.strain-dt*.632);
  const near=dist(s.spot,p)<3.487&&s.depth<.98&&s.energy<=.173;
  if(near&&s.phase!=='reach'){s.phase='reach';s.readyAt=s.life;cue(s,'near');}
  else if(s.phase==='reach'&&s.life-s.readyAt>12.8)return miss(s,'The fish slipped free');
  else if(!near&&s.phase==='reach')s.phase='fight';
}
export function stepLine(s,dt,u={},boat=null){
  s.life+=dt;s.t+=dt;
  if(s.phase==='fight'||s.phase==='reach'){fight(s,u,dt,boat);return;}
  if(s.phase==='ready'||s.phase==='draw'){
    hangFloat(s);return;
  }
  if(s.phase==='miss'){if(s.t>1.4)resetLine(s);return;}
  if(s.phase==='swim'){
    if(s.t>=awayTime){resetLine(s);return;}
    if(s.t>=wetAt&&s.t-dt<wetAt)cue(s,'splash');
    s.lure=swimmer(s);s.tip=rodState(s).tip;return;
  }
  if(s.phase==='land'){
    liftCatch(s);
    s.tip=rodState(s).tip;return;
  }
  s.twitch=damp(s.twitch,0,4.865,dt);
  s.tip=rodState(s).tip;
  if(s.phase==='air'){
    const t=clamp((s.t-release)/s.duration);
    if(s.t<release){
      // During the forward stroke the lure is still on a short drop.
      // Release at the tip, matching velocity with the ballistic arc.
      const f=s.t/release,a=f*f*(3-2*f),b=f*f*(f-1)*release;
      for(const k of ['x','y','z']){
        const v=(s.destination[k]-s.launch[k])/s.duration+(k==='y'?4.905*s.duration:0);
        s.lure[k]=mix(s.origin[k],s.launch[k],a)+v*b;
      }
    }else{
      for(const k of ['x','y','z'])s.lure[k]=mix(s.launch[k],s.destination[k],t);
      s.lure.y+=t*(1-t)*4.905*s.duration*s.duration;
    }
    const span=range(s.tip,s.lure)+.078;
    turnReel(s,0,Math.max(0,span-s.paid));
    s.paid=span;
    if(t>=1){
      const r=rng(s.id+'-/'+s.nonce);
      s.deep=false;s.biteAt=(3.587+r()*2.737)*(feeding(s.lure)?.794:1);s.soak=0;s.wait=0;s.nibbles=0;
      s.dips=[s.biteAt*.415,s.biteAt*.768];change(s,'soak','splash');
    }
    return;
  }
  if(!isAfloat(s))return;
  if(s.phase==='bite'){
    s.lure.y=SEA-.17-.047*Math.sin(s.t*18.4);
    moveLure(s,offset(s.lure,s.yaw,.43*dt,.28*dt),boat,dt);
    if(s.t>s.biteLife)miss(s,'Missed the bite');
    return;
  }
  s.soak+=dt;s.wait+=dt*(1+.624*s.twitch+(u.reel?.116:0));
  if(!u.reel)s.rest+=dt;
  const take=dt*((u.reel?.921:0)+s.twitch*2.043),len=dist(s.spot,s.lure);
  if(u.reel){s.wound+=take;s.rest=0;turnReel(s,take);}
  const moved=offset(s.spot,s.yaw,0,Math.max(.3,len-take));
  if(len-take<1.804||take>0&&(!fishWater(moved,.129)||boat&&hullOverlap(boat,moved,.157))){
    resetLine(s);cue(s,'wind');return;
  }
  s.lure.x=moved.x;s.lure.z=moved.z;
  if(s.nibbles<2&&s.wait>s.dips[s.nibbles]){s.nibbles++;change(s,'nibble','nibble');}
  if(s.phase==='nibble'&&s.t>.354)change(s,'soak');
  const rise=s.phase==='nibble'?Math.sin(s.t*9.043)*.113:0;
  s.lure.y=SEA+.023+Math.sin(s.life*4.251)*.027-rise;
  s.paid=(linePath(s.tip,s.lure,boat)?.length??range(s.tip,s.lure))+.093;
  if(s.wait>=s.biteAt)contact(s);
}
