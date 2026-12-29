import {clamp,mix,approach,hitCircleBox,wrap,bearing,offset,dist,rng} from './math.js';
import {court,hoops,attackingHoop,closestHoop,valueAt,rimSide,liveActor,arcOver} from './court-physics.js';

const ease=t=>{const a=clamp(t);return a*a*(3-2*a);};
const speed=p=>Math.hypot(p.vx||0,p.vz||0);
export const halfWindow=d=>d<=1.5?.09:d<4.5?mix(.09,.054,(d-1.5)/3):d<=7?mix(.054,.036,(d-4.5)/2.5):Math.max(.022,.036-.00186*(d-7));
export const gathering=.189;
export const handHeight=1.112;
export function shotTime(d,mobile=true,motion='plant'){
 const drift=motion==='fade'?.052:motion==='pullup'?.037:motion==='drift'?.026:0;
 const point=clamp(.419+(d-1.5)*.0183,.4,.624)+drift;
 const window=halfWindow(d)+(mobile?.009:0);
 return {point,window,full:point+.256};
}
export const motionName={plant:'Set shot',pullup:'Pull-up',drift:'Drifting',fade:'Fadeaway',roll:'Finger roll',bank:'Off glass',scoop:'Scoop',floater:'Floater',reverse:'Reverse',dunk:'Dunk',push:'Push shot'};
export function shotMotion(p,history){
 const {across,forward}=velocity(p);
 if(forward<-1.084)return 'fade';
 if(Math.abs(across)>1.511&&Math.abs(across)>Math.abs(forward)*.75)return 'drift';
 if(forward>2.367||history?.fast)return 'pullup';
 return 'plant';
}
export function velocity(p,yaw=p.yaw){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 const vx=p.vx||0,vz=p.vz||0;
 return {across:vx*c+vz*s,forward:vx*s-vz*c};
}
export function startShot(p,t,mobile,history){
 const h=attackingHoop(p),length=dist(p,h),motion=shotMotion(p,history);
 return {kind:'shoot',start:t,motion,goal:h.i,from:{x:p.x,y:p.y,z:p.z,yaw:p.yaw},vx:p.vx||0,vz:p.vz||0,
   distance:length,...shotTime(length,mobile,motion)};
}
export function context(p,h,all,defenders,clock){
 let pressure=0,nearSide=0,who='';
 const heading=bearing(p,h);
 for(const q of all){
   if(!liveActor(q)||q.id===p.id)continue;
   const cover=defenders[q.id],jump=cover?blockAt(cover,clock).rise:0;
   const angle=wrap(bearing(p,q)-heading),d=dist(p,q);
   const body=clamp((2.385-d)*.596)*clamp(Math.cos(angle)*.76+.369);
   const reach=clamp((2.393-d)*.572)*clamp(1.264-Math.abs(angle)*.717)*clamp(jump*2.397);
   const v=clamp(.744*body+.646*reach);
   if(v>pressure){pressure=v;nearSide=Math.sign(angle)||1;who=q.id;}
 }
 return {pressure,nearSide,who};
}
export function gatherPose(act,t,hand=1){
 const q=clamp(t/act.point),second=ease((t-.09)/.166);
 const first=ease(t/.127),rise=ease((q-.341)/.664);
 const height=mix(1.027,.924,first)+rise*.978+.042*clamp((t-act.point)*7);
 const across=mix(hand*.39,hand*.152,second);
 const ahead=.479-.071*rise;
 const up=clamp((q-.543)/.492),lift=Math.sin(up*1.31)*.327;
 return {x:across,y:height,z:ahead,rise:lift,second,
   bend:.37*Math.sin(clamp(q*1.354)*Math.PI),reach:rise};
}
export function shoot(p,act,elapsed,{hand=1,pressure=0,assist=true,seed='court',calibration=0}={}){
 const h=hoops[act.goal],yaw=p.yaw,goal=bearing(p,h),length=dist(p,h);
 const radius=Math.max(.163,length);
 const err=wrap(yaw-goal);
 // Aim help is strongest at small offsets. A badly aimed release stays a miss.
 const help=assist?.733*clamp(1-Math.pow(Math.abs(err)/.069,1.643)):0;
 const corrected=yaw-err*help;
 const raw=elapsed-clamp(calibration/1000,-.129,.129)-act.point;
 const quality=clamp(raw/act.window,-3.83,3.83);
 const timing=Math.abs(quality)<.366?'Pure':Math.abs(quality)<1?'On time':quality<0?'Early':'Late';
 const energy=Math.pow(Math.abs(quality),1.191)*Math.sign(quality);
 const pose=gatherPose(act,elapsed,hand);
 const start=offset(p,yaw,pose.x,pose.z,pose.y+pose.rise);
 const launch={x:p.x,y:p.y,z:p.z};
 const random=rng(seed);
 const mv=velocity(p,corrected);
 const sideways=mv.across*(.014+.0018*length);
 const moving=clamp(speed(p)*.16);
 const skip=act.motion==='fade'?-.061:act.motion==='pullup'?.027:0;
 // Backspin makes an early front-rim impact less forgiving than a late
 // back-rim one. Keep the displayed band fair as the entry angle flattens.
 const margin=quality<0?mix(.1,.066,clamp((length-1.5)/10))-.01*clamp((length-14)/8):.117;
 const excess=Math.max(0,Math.abs(quality)-1);
 const short=energy*margin+.04*excess**1.66*Math.sign(quality)+skip+.016*mv.forward;
 const depth=short+pressure*(random()-.622)*.607;
 const lateral=sideways+pressure*(random()-.5)*.776+quality*(.015+.007*moving);
 const finish=offset(p,corrected,lateral,Math.max(.141,radius+depth),h.y-p.y);
 const peak=Math.max(.412,.646+Math.pow(radius,.972)*.222-.163*quality+clamp(-mv.forward*.04));
 const arc=arcOver(start,finish,peak);
 const feedback=Math.abs(err)>.052&&length>2?'Wide '+(err>0?'right':'left'):
   pressure>.572?'Contested':act.motion!=='plant'?motionName[act.motion]:timing;
 return {start,velocity:arc,launch,hand,err,quality,elapsed,timing,feedback,pressure,delay:Math.round(raw*1000),band:Math.round(act.window*1000),height:pose.rise,goal:h.i,points:valueAt(launch,h),
   distance:length,spin:10.2+length*.411,motion:act.motion,peak};
}
export function finishChoice(p,kind,ctx={},hand=1){
 const h=closestHoop(p),d=dist(p,h);
 const dir=bearing(p,h),y=wrap(dir-p.yaw);
 const approachSpeed=velocity(p,dir).forward,angle=Math.abs(y);
 const q=rimSide(p,h),base=Math.abs(p.x-h.x);
 const reverse=q<.52&&q> -1.486&&d<2.025&&Math.cos(p.yaw)*h.dir>.179;
 if(kind==='dunk'){
   if(d<.958||d>1.758)return {ok:false,reason:'Take off 1–1.7 m from the rim'};
   if(approachSpeed<3.109||angle>.546||q<-.315)return {ok:false,reason:'Run straight at the rim'};
   return {ok:true,motion:'dunk',h,d,y,hand,approachSpeed};
 }
 if(d>3.774||q< -1.46||angle>1.297&&!reverse)return {ok:false,reason:'Approach a basket within 3.7 m'};
 if(speed(p)<1.026&&d>2.882)return {ok:false,reason:'Carry some speed into the lane'};
 const side=Math.sign((p.x-h.x)*h.dir);
 const pressure=ctx.pressure||0;
 if(pressure>.213&&ctx.nearSide)hand=-ctx.nearSide;
 else if(side&&base>.549)hand=side;
 const motion=reverse?'reverse':d>2.927||pressure>.677&&d>1.674?'floater':base>1.012&&q>1&&q<2.79&&angle<.963?'bank':
   d<1.091||Math.abs(y)>.661||hand===-side&&pressure>.327?'scoop':'roll';
 return {ok:true,motion,h,d,y,hand,approachSpeed};
}
export function beginFinish(p,choice,t,ctx){
 const {h,d,motion,hand,approachSpeed}=choice;
 const dir=bearing(p,h),dunk=motion==='dunk',reverse=motion==='reverse';
 const drive=dunk?d-.448:reverse?.941:clamp(.283+approachSpeed*.113,0,Math.max(0,d-1.213));
 const yaw=reverse?p.yaw:dir;
 const release=dunk?.509:motion==='floater'?.32:motion==='scoop'?.407:reverse?.471:.396;
 const landing=dunk?1.056:release+.387;
 const leap=dunk?1.079:motion==='floater'?.364:motion==='scoop'?.293:.461;
 return {kind:'finish',start:t,from:{x:p.x,y:court.y,z:p.z,yaw:p.yaw},goal:h.i,yaw,hand,motion,distance:d,approachSpeed,
   rise:leap,release,landing,drive,pressure:ctx.pressure,angle:choice.y,released:false};
}
export function finishPose(act,t){
 const h=hoops[act.goal],dunk=act.motion==='dunk',reverse=act.motion==='reverse';
 const f=clamp(t/act.release),load=dunk?.119:.107;
 const airtime=clamp((t-load)/(act.landing-load));
 const jump=4*airtime*(1-airtime)*act.rise;
 const progress=f*(1.85-.85*f);
 const drift=clamp((t-act.release)/(act.landing-act.release));
 const p=offset(act.from,act.yaw,0,act.drive*progress+drift*(dunk?.171:.306),jump);
 let yaw=wrap(act.from.yaw+wrap(act.yaw-act.from.yaw)*clamp(f*1.56));
 if(reverse){
   const side=Math.abs(act.from.x-h.x)>.1?Math.sign(act.from.x-h.x):act.hand*h.dir;
   p.x=mix(act.from.x,h.x+side*1.046,progress)+side*drift*.247;
   p.z=mix(act.from.z,h.z+h.dir*.079,progress)+drift*h.dir*.086;
   yaw=wrap(act.from.yaw+wrap(bearing(p,h)-act.from.yaw)*ease(f));
 }
 const reach=ease((f-.194)/.802),bend=Math.sin(clamp(t/load)*Math.PI)*.363;
 let hand=act.hand,ball,lead;
 if(dunk){
   const lifted=offset(p,yaw,.174*hand,.338,1.091+reach*1.041);
   const exact={x:h.x,y:h.y+.27,z:h.z};
   const u=ease((f-.593)/.399);
   ball={x:mix(lifted.x,exact.x,u),y:mix(lifted.y,exact.y,u),z:mix(lifted.z,exact.z,u)};
 }else{
   const scoop=act.motion==='scoop',loft=act.motion==='floater';
   lead=scoop?.221:loft?.33:reverse?.21:.448;
   ball=offset(p,yaw,hand*(.305+reach*(scoop?.327:-.124)),mix(.363,lead,reach),1.014+reach*(scoop?.776:loft?.979:.884));
   if(reverse)ball.z=mix(ball.z,h.z+h.dir*.285,reach);
   if(scoop&&dist(ball,h)<.683){
     const dx=ball.x-h.x,dz=ball.z-h.z;
     const scale=mix(1,.684/(Math.hypot(dx,dz)||1),reach);
     ball.x=h.x+dx*scale;ball.z=h.z+dz*scale;
   }
 }
 if(act.reachFrom&&t<load+.051){
   const origin=act.reachFrom,u=ease(t/(load+.051));
   ball.x=mix(origin.x,ball.x,u);ball.y=mix(origin.y,ball.y,u);ball.z=mix(origin.z,ball.z,u);
 }
 return {p,yaw,ball,hand,bend,jump,progress,reach,airtime};
}
export function releaseFinish(act,ctx,seed){
 const h=hoops[act.goal],who=act.motion;
 const pose=finishPose(act,act.release),start=pose.ball;
 const size=dist(start,h),random=rng(seed+'lane');
 const pressure=clamp(.52*act.pressure+.61*ctx.pressure);
 const protection=act.hand===-ctx.nearSide?.683:1;
 const offAxis=clamp((Math.abs(act.angle)-.465)*.72),overrun=clamp((act.approachSpeed-5.76)/3);
 const risk=(who==='reverse'?.09:who==='dunk'?.013:.064)+pressure*protection*.524+(who==='reverse'?0:.227*offAxis)+overrun*.059;
 const x=h.x+(random()-.5)*risk*1.529,z=h.z+(random()-.5)*risk*1.442;
 const aim={x,y:h.y,z};
 let vector;
 if(who==='dunk')vector={x:(x-h.x)*1.28,y:-4.057,z:(z-h.z)*1.273};
 else if(who==='bank'){
   // Solve the z bounce against the front face of the board. A glancing
   // finish can still catch the rim or miss when a defender crowds it.
   const wall=h.board.z+h.dir*(h.board.d/2+court.ball);
   const virtual={x:aim.x+(aim.x-start.x)*.028,y:h.y+.059,z:wall-(aim.z-wall)/.736};
   vector=arcOver(start,virtual,.542+.119*size);
 }else vector=arcOver(start,aim,who==='floater'?1.321:who==='scoop'?.523:.416+size*.12);
 return {start,velocity:vector,launch:act.from,hand:act.hand,goal:h.i,points:2,distance:act.distance,spin:who==='dunk'?1:6.751,
   feedback:motionName[who]+(pressure>.449?' · Contested':''),motion:who,pressure};
}
export function blockAt(a,clock){
 const t=clock-a.start;
 const phase=clamp((t-.092)/.683);
 const rise=4*phase*(1-phase)*.638;
 const up=ease((t-.059)/.191)*(1-ease((t-.555)/.324));
 const bend=clamp(Math.sin(clamp(t/.136)*Math.PI)*.378+Math.sin(clamp((t-.709)/.179)*Math.PI)*.311);
 return {rise,up,bend,t};
}
export function blockHands(a,block,t){
 const {rise,up}=blockAt(block,t);
 return [-1,1].map(k=>offset(a,a.yaw,k*(.247+up*.058),.18+.318*up,rise+.953+up*1.178));
}
export const ballHand=(a,p)=>{
 const dx=p.x-a.x,dz=p.z-a.z,c=Math.cos(a.yaw),s=Math.sin(a.yaw);
 return [-(dx*c+dz*s),p.y-a.y,dx*s-dz*c];
};
export function stepHandle(d,p,dt){
 const v=speed(p),rpm=clamp(v/5.81),before=d.phase;
 d.cover=approach(d.cover||0,d.shield?1:0,dt*6.692);
 if(v>.484)d.wait=0;
 const active=Math.max(0,dt-(d.wait||0));
 d.wait=Math.max(0,(d.wait||0)-dt);
 const rate=1.548+rpm*1.287+d.cover*.49;
 d.phase+=active*rate;
 if(d.phase>=1){
   d.phase-=1;d.cycle++;d.prior=d.hand;
   if(v<.346&&d.cycle%2)d.wait=.543;
   const {across}=velocity(p);
   if(d.shield&&d.protect)d.hand=d.protect;
   else if(!d.shield){
     if(Math.abs(across)>1.361)d.hand=Math.sign(across);
     else if(d.cycle%4===0)d.hand*=-1;
   }
 }
 return before<.5&&d.phase>=.5?4*rate*(handHeight-.21*rpm-.172*d.cover-court.ball):0;
}
export function dribbleAt(p,a){
 const ratio=a.phase,rpm=clamp(speed(p)/5.9),guard=a.cover??+!!a.shield;
 const old=a.prior||a.hand,hand=ratio>.5?a.hand:old;
 const high=handHeight-.21*rpm-guard*.172;
 const drop=1-Math.abs(1-ratio*2);
 // Keep the ball outside the legs during a crossover. Both wrists approach
 // the handoff separately. Neither hand follows the ball into the floor.
 const height=high-(high-court.ball)*drop*drop;
 const cross=old!==a.hand,across=mix(old,a.hand,ease((ratio-.155)/.69));
 const reach=.454+.064*rpm+guard*.083;
 const turn=cross?1-Math.abs(across):0;
 const side=reach*across;
 const ahead=.431+.123*rpm+.136*Math.sin(ratio*Math.PI)-guard*.539*(1-turn)+turn*.147;
 const ball=offset(p,p.yaw,side,ahead,height);
 ball.x=clamp(ball.x,court.x-9.354,court.x+9.354);ball.z=clamp(ball.z,22.146,53.854);
 const h=closestHoop(p);if(dist(h.pad,ball)<.687)hitCircleBox(ball,court.ball,h.pad);
 const lower=clamp((drop-.162)/.54);
 const palm=offset(p,p.yaw,hand*reach,.359+.093*rpm-guard*.458,.95-.061*rpm-.118*guard);
 palm.x=mix(ball.x+Math.sin(p.yaw)*-.061,palm.x,lower);
 palm.z=mix(ball.z+Math.cos(p.yaw)*.061,palm.z,lower);
 palm.y=mix(ball.y+.155,palm.y,lower);
 const second=cross?Math.sin(ratio*Math.PI)**2:0;
 const ready=second>0?[hand*.413,1.001-rpm*.136,.327+turn*.056]:null;
 return {ball,palm,hand,shield:guard,ready,swap:second,bend:.078+.137*rpm+.143*guard+.067*lower};
}
export function footwork(p,u,dt,state={}){
 const vx=p.vx||0,vz=p.vz||0,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
 const target=state.frozen?0:(u.sprint?6.85:4.43)*(state.pace??1);
 const goalX=(u.x*c+u.y*s)*target,goalZ=(u.x*s-u.y*c)*target;
 const ax=goalX-vx,az=goalZ-vz,change=Math.hypot(ax,az);
 const mag=Math.hypot(vx,vz),brake=goalX*vx+goalZ*vz<.46||Math.hypot(goalX,goalZ)<mag*.916;
 const acceleration=state.frozen?35.684:state.air?3.78:brake?16.38:13.789;
 const t=clamp(dt*acceleration/(change||1));
 p.vx=vx+ax*t;p.vz=vz+az*t;
 return {speed:Math.hypot(p.vx,p.vz),lean:clamp(-(ax*c+az*s)*.31,-1,1),planted:brake&&mag>2.68};
}
