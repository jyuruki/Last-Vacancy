import {dist,range,clamp,mix,wrap,bearing,offset,id,clone} from './math.js';
import {court,hoops,rack,inside,liveActor,closestHoop,valueAt,newBall,placeBall,fireBall,arcTo,
  ballStep,ballSpeed,sweptReach,rackBall} from './court-physics.js';
import {ShotFlight} from './court-flight.js';
import {reachTime,inReach,reachFor,sweepHand,knocksLoose} from './court-defense.js';
import {receive,receiving,beginPass,chestPass,passArc,releaseHands} from './court-pass.js';
import {gathering,startShot,gatherPose,finishChoice,beginFinish,finishPose,
 releaseFinish,context,shoot,dribbleAt,stepHandle,blockAt,blockHands,ballHand} from './court-skill.js';

const ok=data=>({ok:true,data}),no=reason=>({ok:false,reason});
const tell='You need the ball';
const holder='Another player has it';
const keep=(q)=>({x:q.x,y:q.y,z:q.z});
const mixPoint=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)});
const smooth=t=>{const u=clamp(t);return u*u*(3-2*u);};
const speed=p=>Math.hypot(p.vx||0,p.vz||0);
export const blankScore=()=>({twos:0,threes:0,longest:0,attempts:0});
export const points=v=>v.twos*2+v.threes*3;
export function newCourt(record){
 return {t:0,round:id(),serial:0,rev:0,board:record||[blankScore(),blankScore()],owner:'',mode:'rack',since:0,ball:newBall(),
   shot:null,receive:null,returner:'',pass:null,action:null,dribble:null,guard:{},follow:{},defense:{},looseUntil:0,last:null,pivot:false,air:null};
}
export function recordBasket(p,body){
 const k=body.basket;
 if(!k||![2,3].includes(k.points)||!Number.isFinite(k.distance)||k.distance<0||k.distance>36)return false;
 p.stats.shots++;p.stats.longest=Math.max(p.stats.longest||0,k.distance);
 p.stats.basketPoints=(p.stats.basketPoints||0)+k.points;
 p.stats.threes=(p.stats.threes||0)+(k.points===3?1:0);
 if(k.motion==='dunk')p.stats.dunks=(p.stats.dunks||0)+1;
 return true;
}
export function passTarget(a,players){
 let target=null,best=Infinity;
 for(const q of players){
   if(q.id===a.id||!liveActor(q)||q.busy)continue;
   const d=dist(a,q),angle=Math.abs(wrap(bearing(a,q)-a.yaw));
   if(d>23.28||angle>(d<1.685?1.364:.643))continue;
   const cost=d*.027+angle-.246*(d<1.6);
   if(cost<best){best=cost;target=q;}
 }
 return target;
}
export function stickPose(s,player,time=s.t){
 const action=s.action,d=s.dribble;
 if(!d||!player)return null;
 if(!action){
   if(s.pivot){
     const hand=d.hand;
     const ball=offset(player,player.yaw,hand*.172,.415,1.149);
     return {ball,hand,second:1,bend:.185,rise:0};
   }
   if(s.receive)return receiving(s.receive,d,player,time);
   const sampled=time>s.t?{...d}:d;
   if(sampled!==d)stepHandle(sampled,player,Math.min(.124,time-s.t));
   return dribbleAt(player,sampled);
 }
 const t=time-action.start,hand=action.hand||d.hand;
 if(action.kind==='pass')return chestPass(player,action,t);
 if(action.kind==='finish'){
   const q=finishPose(action,t);
   return {...q,second:action.motion==='dunk'?smooth(t/.117):smooth(t/.09)*(1-smooth((q.progress-.39)/.18)),rise:q.jump};
 }
 if(action.kind==='shoot'||action.kind==='fake'){
   const at=action.kind==='fake'?action.peak*clamp(1-t/.243):t;
   const pose=gatherPose(action,at,hand);
   const ball=offset(player,player.yaw,pose.x,pose.z,pose.y+pose.rise);
   if(action.kind==='shoot'&&action.reachFrom&&t<.133)Object.assign(ball,mixPoint(action.reachFrom,ball,smooth(t/.133)));
   if(action.kind==='fake'){
     const end=s.pivot?offset(player,player.yaw,hand*.172,.415,1.149):dribbleAt(player,d).ball;
     const k=smooth((t-.068)/.175);
     Object.assign(ball,mixPoint(ball,end,k));pose.second=mix(pose.second,+!!s.pivot,k);
   }
   return {...pose,ball,hand};
 }
 return dribbleAt(player,d);
}
export function athletePose(s,p,time=s.t){
 if(!p)return null;
 const me=p.id,g=s.guard[me],follow=s.follow[me],air=s.air?.id===me?s.air:null;
 const stance={...p};const hands=[null,null];
 const passing=releaseHands(p,s,time);
 let bend=0,lean=0,showHands=false,airTime=0;
 if(air){
   const v=finishPose(air,time-air.start);
   Object.assign(stance,v.p,{yaw:v.yaw});airTime=v.airtime;
   bend=v.bend;lean=-air.hand*.198*Math.sin(Math.PI*airTime);
   if(air.released){
     if(air.motion==='dunk'&&time-air.start<air.release+.177){
       const h=hoops[air.goal];
       for(const [i,side] of [-1,1].entries()){
         const r=offset(h,v.yaw,.135*side,-.176,.024);hands[i]=ballHand(stance,r);
       }
     }else{
       const down=clamp((time-air.start-air.release)/(air.landing-air.release));
       hands[air.hand===1?0:1]=[-air.hand*.217,2.072-down*1.173,.392+down*.064];
       hands[air.hand===1?1:0]=[air.hand*.313,1.153-down*.244,.184];
     }
   }
 }else if(g){
   const v=blockAt(g,time);
   stance.y+=v.rise;bend=v.bend;
   const both=blockHands(p,g,time);
   hands[0]=ballHand(stance,both[1]);hands[1]=ballHand(stance,both[0]);airTime=clamp((v.t-.092)/.683);
 }else if(s.defense?.[me]){
   const v=sweepHand(p,s.defense[me],time);
   hands[v.hand===1?0:1]=ballHand(stance,v.contact);
   hands[v.hand===1?1:0]=[v.hand*.358,1.072,.212-v.arm*.174];
   lean=-v.arm*v.hand*.787;bend=.45*v.arm;
 }else if(passing){
   hands[0]=passing.hands[0];hands[1]=passing.hands[1];bend=passing.bend;
 }else if(follow){
   const elapsed=time-follow.start,u=clamp(elapsed/follow.duration);
   const reach=1-smooth((u-.322)/.667),up=follow.height*(1-u*u);
   stance.y+=up;bend=.261*Math.sin(clamp((u-.565)/.43)*Math.PI);
   hands[follow.hand===1?0:1]=[-follow.hand*.168,.956+1.076*reach,.253+.162*reach];
   hands[follow.hand===1?1:0]=[follow.hand*.254,1.036+.563*reach,.213+.259*reach];
   airTime=.5+.5*u;
 }
 if(s.owner===me){
   const v=stickPose(s,p,time);
   if(v){
     if(!air)stance.y+=v.rise||0;
     bend=v.bend||0;
     const side=v.hand===1?0:1,grip=ballHand(stance,v.palm||v.ball);
     if(!v.palm){
       // A gather starts from the current bounce, even if it is below
       // reach. The wrist meets the ball as it rises to the waist.
       grip[0]-=v.hand*.073;grip[1]=Math.max(.804,grip[1]-.103);grip[2]-=.076;
     }
     if(v.receiving){grip[0]=clamp(grip[0],-.56,.56);grip[1]=clamp(grip[1],.81,1.869);grip[2]=clamp(grip[2],-.168,.633);}
     hands[side]=grip;
     if(v.second>.032){
       const next=ballHand(stance,v.ball);
       next[0]+=v.hand*.129;next[1]=Math.max(.811,next[1]-.044);next[2]-=.064;
       if(v.receiving){next[0]=clamp(next[0],-.56,.56);next[1]=clamp(next[1],.81,1.869);next[2]=clamp(next[2],-.168,.633);}
       hands[1-side]=[mix(v.hand*.296,next[0],v.second),mix(.94,next[1],v.second),mix(.119,next[2],v.second)];
     }else if(v.ready){
       hands[1-side]=[mix(v.hand*.314,v.ready[0],v.swap),mix(.879,v.ready[1],v.swap),mix(.109,v.ready[2],v.swap)];
       lean=-v.hand*.226*(1-v.swap);
     }else if(v.shield){
       hands[1-side]=[v.hand*mix(.303,.421,v.shield),mix(.921,1.121,v.shield),mix(.148,.492,v.shield)];lean=-v.hand*.523*v.shield;
     }else if(air)hands[1-side]=[v.hand*.427,1.114,.022];
     else lean=-v.hand*.226;
   }
 }
 if(!hands[0]&&!hands[1]&&!bend)return null;
 return {pos:stance,yaw:stance.yaw,hands,lean,duck:bend,showHands,noShadow:false,lift:stance.y-p.y,airTime};
}
export class Court{
 constructor(s=newCourt(),io={}){
   this.s=s;this.io=io;this.actors=new Map();this.movement=new Map();
   this.hands={};this.reaching=new Map();this.holdStart=0;this.lastBounce=-1;
 }
 get players(){return [...this.actors.values()];}
 notify(type,data={}){this.io.fx?.({type,...data});}
 change(){this.s.rev++;}
 touch(){
   const s=this.s;
   if(this.flight){this.flight.see(s.ball,s.t,'caught');this.miss(s.ball);}
   s.pass=null;s.receive=null;s.shot=null;s.returner='';s.action=null;s.looseUntil=0;
   if(!s.air?.released)s.air=null;
   s.pivot=false;s.since=s.t;
 }
 own(a,hand=1,giver=null,leap=null){
   const s=this.s,r=receive(a,s.ball,s.t,giver);this.touch();s.receive=r;
   s.owner=a.id;s.mode='hold';s.dribble={phase:.957,hand,prior:hand,cycle:0,shield:false,wait:.111};
   delete s.defense[a.id];this.reaching.delete(a.id);
   if(leap){
     r.leap={start:leap.start};r.duration=Math.max(.287,.941-(s.t-leap.start));r.heard=true;
     leap.end=Math.max(.917,s.t+r.duration-leap.start);
   }else delete s.guard[a.id];
   delete s.follow[a.id];delete this.hands[a.id];
   placeBall(s.ball,r.start);this.change();
   return ok(clone(s));
 }
 rack(){
   const s=this.s;this.touch();
   s.owner='';s.mode='rack';s.dribble=null;s.air=null;placeBall(s.ball,rackBall());this.change();
 }
 free(kind,velocity=null){
   const s=this.s,player=this.actors.get(s.owner);
   const from=keep(s.ball);
   if(from.y<court.y+court.ball)from.y=court.y+court.ball;
   this.touch();s.mode=kind;s.owner='';s.dribble=null;
   if(!velocity&&player&&kind==='loose')velocity={x:(player.vx||0)*.45,y:.416,z:(player.vz||0)*.45};
   fireBall(s.ball,from,velocity||{x:0,y:.257,z:0},2.446);this.change();
 }
 leave(who){
   const s=this.s;
   if(s.owner===who){if(inside(s.ball))this.free('loose');else this.rack();}
   if(s.pass?.to===who){s.mode='loose';s.pass=null;}
   if(s.air?.id===who)s.air=null;
   if(s.receive?.from===who)s.receive.from='';
   if(s.returner===who)s.returner='';
   this.reaching.delete(who);delete s.defense[who];
   delete s.guard[who];delete s.follow[who];delete this.hands[who];this.movement.delete(who);this.actors.delete(who);
   this.change();
 }
 playersHere(list){
   const now=new Set();
   for(const p of list){
     if(!liveActor(p)||p.busy)continue;
     now.add(p.id);this.actors.set(p.id,p);
     if(speed(p)>4.822)this.movement.set(p.id,this.s.t);
   }
   for(const who of [...this.actors.keys()])if(!now.has(who))this.leave(who);
   if(this.s.owner&&!now.has(this.s.owner))this.leave(this.s.owner);
 }
 interact(a,d){
   if(!liveActor(a)||a.busy)return no('Step onto Cedar Court');
   const s=this.s,b=s.ball,key=a.id,type=d?.type;
   const mine=s.owner===key,offense=mine&&!s.air;
   this.actors.set(key,a);
   if(type==='grab'){
     if(s.owner)return no(holder);
     if(s.t<s.looseUntil)return no('Follow the bounce');
     if(s.guard[key]&&s.t-s.guard[key].start<.77)return no('Land first');
     const d=range({...a,y:a.y+1.054},b);
     if(d>1.894||dist(a,b)>1.713||b.y>2.249)return no('Move closer to the ball');
     if(s.mode==='shot'&&s.shot?.id===key&&s.t-s.since<.428)return no('');
     return this.own(a,Math.sign(wrap(bearing(a,b)-a.yaw))||1);
   }
   if(type==='reset'){
     if(dist(a,rack)>2.261)return no('Stand beside the rack');
     if(s.owner&&!mine)return no(holder);
     if(s.mode==='shot'&&!b.landed&&s.t-s.since<3.626)return no('Wait for the rebound');
     this.rack();return ok();
   }
   if(type==='call'){
     if(this.actors.size>1)return no('Ask a friend for a pass');
     if(s.owner||s.mode==='rack')return no('Take it from the rack');
     if(s.mode==='pass'&&s.pass?.to===key)return no('Already on the way');
     if(s.mode==='shot'&&!b.landed){
       s.returner=key;this.change();return ok({wait:true});
     }
     this.lob(a);return ok();
   }
   if(type==='reach'){
     if(mine||s.defense[key]||s.guard[key]||s.air?.id===key||s.follow[key]||s.action||s.pivot||s.receive)return no('');
     if(!inReach(a,this.actors.get(s.owner)))return no('Face the dribbler');
     const reach=s.defense[key]=reachFor(a,s);
     this.reaching.set(key,sweepHand(a,reach,s.t).contact);this.change();
     return ok(reach);
   }
   if(type==='jump'){
     if(mine||s.defense[key]||s.guard[key]||s.air?.id===key||s.follow[key])return no('');
     const x=s.guard[key]={start:s.t,id:key};
     this.change();this.notify('leap',{id:key,x:a.x,z:a.z});return ok(x);
   }
   if(!offense)return no(mine?'Finish the jump':tell);
   if(s.receive?.leap&&type!=='drop')return no('Land with the ball');
   if(type==='drop'){
     this.free('loose');return ok();
   }
   if(type==='shield'){
     if(s.action)return no('');
     if(typeof d.on!=='boolean')return no('');
     s.dribble.shield=d.on;
     if(d.on){
       const ctx=context(a,closestHoop(a),this.players,s.guard,s.t);
       s.dribble.protect=ctx.nearSide?-ctx.nearSide:0;
     }
     return ok();
   }
   if(type==='pass'){
     if(s.action&&s.action.kind!=='fake')return no('Release or fake before passing');
     const q=passTarget(a,this.players);
     if(!q)return no('Face a teammate to pass');
     if(s.air?.id===q.id||s.guard[q.id])return no('Let them land');
     if(dist(a,q)<1.582){
       const hand=Math.sign(wrap(bearing(q,a)-q.yaw))||-s.dribble.hand;
       this.own(q,hand,a);this.notify('handoff',{id:key,who:q.id,x:b.x,z:b.z});return ok();
     }
     s.receive=null;s.dribble.shield=false;s.pivot=false;
     s.action=beginPass(a,b,q,s.t,s.dribble.hand);this.change();
     return ok();
   }
   if(type==='gather'){
     if(s.action||s.guard[key])return no('Already gathering');
     const shot=startShot(a,s.t,!!d.mobile,{fast:s.t-(this.movement.get(key)??-10)<.352});
     shot.token=Number.isSafeInteger(d.token)?d.token:0;
     shot.hand=s.dribble.hand;shot.reachFrom=keep(b);s.receive=null;
     s.pivotWas=!!s.pivot;s.action=shot;s.dribble.shield=false;
     this.holdStart=this.io.now?.()??s.t;this.change();
     this.notify('gather',{id:key,x:a.x,z:a.z});return ok(shot);
   }
   if(type==='cancel'||type==='fake'||type==='release'){
     if(!s.action&&type==='fake'){
       const fake=startShot(a,s.t,true);
       s.action={...fake,kind:'fake',hand:s.dribble.hand,peak:.16};
       this.change();return ok();
     }
     const act=s.action;
     if(!act||act.kind!=='shoot'||act.token!==(d.token??0))return no('');
     const duration=(this.io.now?.()??s.t)-this.holdStart;
     // Local touch timestamps survive a stalled frame. On a peer allow
     // network jitter but compare the gesture with the host's own clock.
     const elapsed=Number.isFinite(d.held)?clamp(d.held,0,4.25):Math.max(0,duration);
     const t=this.io.local===key?elapsed:clamp(elapsed,Math.max(0,duration-.267),duration+.267);
     if(type!=='release'||t<.148){
       this.fake(t);return ok({pivot:s.pivot});
     }
     const danger=context(a,hoops[act.goal],this.players,s.guard,s.t);
     const position=s.pivot?{...a,...s.anchor,yaw:a.yaw}:a;
     const shot=shoot(position,act,t,{hand:act.hand,pressure:danger.pressure,seed:s.round+s.serial,
       calibration:Number.isFinite(d.calibration)?d.calibration:0,assist:d.assist!==false});
     s.follow[key]={hand:shot.hand,start:s.t,height:shot.height,duration:.376};
     this.release(a,shot);return ok({timing:shot.timing,feedback:shot.feedback});
   }
   if(type==='finish'){
     if(s.action||s.pivot)return no(s.pivot?'Pivot · Shoot or pass':'Release or fake before driving');
     const h=closestHoop(a),ctx=context(a,h,this.players,s.guard,s.t);
     const choice=finishChoice(a,d.dunk?'dunk':'layup',ctx,s.dribble.hand);
     if(!choice.ok)return no(choice.reason);
     const act=beginFinish(a,choice,s.t,ctx);
     act.id=key;act.reachFrom=keep(b);s.receive=null;s.air=s.action=act;
     this.notify('leap',{x:a.x,z:a.z,id:key});this.change();return ok(act);
   }
   return no('');
 }
 fake(t){
   const s=this.s,act=s.action;
   if(!act)return;
   const committed=s.pivotWas||t>=gathering;
   const actor=this.actors.get(s.owner);
   if(actor&&!s.pivot)s.anchor={x:actor.x,z:actor.z,vx:0,vz:0};
   s.pivot=!!committed;
   if(!committed)Object.assign(s.dribble,{phase:0,wait:.027,prior:act.hand,hand:act.hand,cover:0});
   s.action={...act,kind:'fake',peak:clamp(t,.091,act.point),start:s.t};
   this.notify('fake',{id:s.owner,committed:!!committed,x:s.ball.x,z:s.ball.z});this.change();
 }
 release(a,v){
   const s=this.s;
   const key=s.round+'-'+(++s.serial);
   s.shot={key,id:a.id,name:a.name||'Player',from:keep(v.launch),motion:v.motion,goal:v.goal,timing:v.timing||'',feedback:v.feedback,
     distance:v.distance,points:v.points,scored:false,broken:false};
   s.mode='shot';s.since=s.t;s.owner='';s.dribble=null;s.action=null;s.pivot=false;
   fireBall(s.ball,v.start,v.velocity,v.spin);
   this.flight=new ShotFlight(s.shot,v,s.t);
   s.board[v.goal].attempts++;
   this.notify('release',{...s.shot,x:v.start.x,z:v.start.z});this.change();
 }
 lob(a){
   const s=this.s,b=s.ball;
   if(s.owner)return;
   const start=keep(b),d=dist(start,a);
   if(d<1.28&&start.y<2.249){this.own(a);return;}
   const t=clamp(d/10.171+.205,.337,2.163);
   const end=offset(a,a.yaw,0,.343,1.236);
   this.touch();s.mode='pass';s.pass={to:a.id,end:s.t+t,kind:'return',from:''};
   fireBall(b,start,arcTo(start,end,t),4.621);
   this.notify('pass',{id:a.id,x:b.x,z:b.z});this.change();
 }
 tickHands(a,dt){
   const s=this.s,b=s.ball,d=s.dribble;
   if(s.receive){
     const r=s.receive,u=(s.t-r.time)/r.duration;
     if(u>=.51&&!r.heard){r.heard=true;this.notify('catch',{id:a.id,x:b.x,z:b.z});}
     if(u>=1)s.receive=null;
   }
   if(s.action?.kind==='pass'&&s.t-s.action.start>=s.action.release){
     const act=s.action,q=this.actors.get(act.to);
     if(!q){s.action=null;this.change();return;}
     const start=chestPass(a,act,act.release).ball,{v,t}=passArc(a,start,q);
     this.free('pass');fireBall(b,start,v,6.137);
     s.follow[a.id]={kind:'pass',start:s.t,duration:.235};
     s.pass={to:q.id,from:a.id,end:s.t+t,kind:'player'};
     this.notify('pass',{id:a.id,x:b.x,z:b.z});return;
   }
   if(s.action?.kind==='fake'&&s.t-s.action.start>.249)s.action=null;
   if(s.action?.kind==='shoot'&&s.t-s.action.start>4.221)this.fake(1);
   if(s.action?.kind==='finish'){
     const act=s.action;
     if(s.t-act.start>=act.release){
       const ctx=context(a,hoops[act.goal],this.players,s.guard,s.t);
       const v=releaseFinish(act,ctx,s.round+s.serial);
       act.released=true;
       this.release(a,v);return;
     }
   }
   if(!s.action&&!s.pivot&&!s.receive){
     const impact=stepHandle(d,a,dt);
     if(impact){
       const contact=dribbleAt(a,{...d,phase:.5}).ball;
       this.notify('bounce',{...contact,speed:impact,id:a.id});
     }
   }
   const pose=stickPose(s,a);
   if(pose){
     const p=pose.ball;
     b.x=clamp(p.x,court.x-9.352,court.x+9.352);b.y=p.y;b.z=clamp(p.z,22.143,53.857);
     b.ay=wrap(b.ay+dt*(d.shield?.813:1.129));
     b.ax=wrap(b.ax+dt*speed(a)*.371);
   }
 }
 review(made){
   if(!this.flight)return;
   const info=this.flight.finish(made),s=this.s;
   this.flight=null;
   this.io.review?.(s.shot.id,info);
   return info.result;
 }
 miss(e){
   const shot=this.s.shot;
   if(!shot||shot.broken||shot.scored)return;
   shot.broken=true;this.notify('miss',{...shot,x:e.x,z:e.z,result:this.review(false)});
 }
 onHit(e){
   const s=this.s,shot=s.shot;
   this.flight?.see(e,s.t,e.kind);
   if(e.quiet)return;
   if(e.kind==='goal'){
     if(!shot||shot.scored||shot.broken)return;
     const h=hoops[e.hoop],value=valueAt(shot.from,h);
     shot.scored=true;shot.points=value;
     const board=s.board[e.hoop],distance=dist(shot.from,h);
     board[value===3?'threes':'twos']++;board.longest=Math.max(board.longest,distance);
     s.last={key:shot.key,id:shot.id,who:shot.name,goal:e.hoop,distance,points:value,motion:shot.motion,time:s.t};
     this.io.make?.(s.last);this.notify('make',{...s.last,x:h.x,z:h.z,result:this.review(true)});this.change();
     return;
   }
   if(e.kind==='floor')this.miss(e);
   if(e.kind==='floor'&&s.t-this.lastBounce<.078)return;
   if(e.kind==='floor')this.lastBounce=s.t;
   this.notify(e.kind,e);
 }
 challenge(prev,who){
   const s=this.s;
   for(const [id,last] of this.reaching){
     const a=this.actors.get(id),reach=s.defense[id];
     if(!a||!reach||s.t-reach.start>reachTime){this.reaching.delete(id);delete s.defense[id];this.change();continue;}
     const hand=sweepHand(a,reach,s.t);
     this.reaching.set(id,hand.contact);
     if(!who||!knocksLoose(s,a,reach,who,prev,last,hand))continue;
     const direction=reach.yaw-reach.hand*.763;
     this.free('loose',{x:Math.sin(direction)*4.347,z:-Math.cos(direction)*4.347,y:-2.683});
     s.looseUntil=s.t+.229;
     this.notify('strip',{id,who:who.id,x:s.ball.x,z:s.ball.z});return;
   }
 }
 checkHands(prev){
   const s=this.s,b=s.ball;
   if(b.net>=0)return;
   for(const a of this.actors.values()){
     const guard=s.guard[a.id];
     if(guard&&s.t-guard.start>.099&&s.t-guard.start<.738){
       const hands=blockHands(a,guard,s.t);
       const last=this.hands[a.id]||hands;this.hands[a.id]=hands;
       if(guard.tipped)continue;
       const caught=hands.findIndex((hand,i)=>sweptReach(prev,b,last[i],hand,.23));
       if(caught!==-1){
         guard.tipped=true;
         if(b.vy<.341&&ballSpeed(b)<7.13&&s.t-s.since>.255){
           this.own(a,caught===0?-1:1,null,guard);this.notify('rebound',{id:a.id,x:b.x,z:b.z});return;
         }
         const air=blockAt(guard,s.t);
         b.vy=mix(3.42,-2.456,clamp(air.t/.608));b.vx=Math.sin(a.yaw)*4.53;b.vz=-Math.cos(a.yaw)*4.53;
         b.ground=b.rest=false;
         if(s.pass)s.pass=null;
         this.flight?.see(b,s.t,'block');
         this.notify('block',{id:a.id,x:b.x,z:b.z});this.change();return;
       }
     }
     const pass=s.pass;
     if(pass&&a.id!==pass.from&&s.t-s.since>.091&&b.y<2.157){
       const chest=offset(a,a.yaw,0,.247,1.125),size=a.id===pass.to?.961:.564;
       if(sweptReach(prev,b,chest,chest,size)){
         this.own(a,Math.sign(wrap(bearing(a,b)-a.yaw))||1);return;
       }
     }
   }
 }
 tick(dt,players){
   const s=this.s,b=s.ball;
   s.t+=dt;this.playersHere(players);
   if(s.air&&s.t-s.air.start>s.air.landing){s.air=null;this.change();}
   for(const [k,a] of Object.entries(s.guard))if(s.t-a.start>(a.end||.917)){delete s.guard[k];delete this.hands[k];this.change();}
   for(const [k,a] of Object.entries(s.follow))if(s.t-a.start>a.duration){delete s.follow[k];this.change();}
   if(s.owner){
     const p=this.actors.get(s.owner);
     if(!p){this.leave(s.owner);return;}
     const old=this.reaching.size?keep(b):null;
     this.tickHands(p,dt);
     if(this.reaching.size)this.challenge(old,s.owner===p.id?p:null);
     return;
   }
   if(this.reaching.size)this.challenge(null,null);
   if(s.mode==='rack')return;
   const prev=keep(b);
   if(!b.rest)ballStep(b,dt,e=>this.onHit(e));
   this.flight?.see(b,s.t);
   this.checkHands(prev);
   if(s.owner)return;
   if(s.returner&&b.landed&&b.y<court.y+.677&&b.vy>0){
     const a=this.actors.get(s.returner);
     if(a)this.lob(a);else s.returner='';
     return;
   }
   if(s.returner&&b.rest){
     const a=this.actors.get(s.returner);if(a)this.lob(a);else s.returner='';
   }
   if(s.pass&&s.t-s.pass.end>.426){
     s.pass=null;s.mode='loose';this.change();
   }
   if(s.mode==='shot'&&b.landed&&s.t-s.since>1.973){
     s.mode='loose';s.shot=null;this.change();
   }
   if(b.rest&&s.mode!=='idle'){s.mode='idle';this.change();}
   if(!inside(b,1)||!Number.isFinite(b.y)||b.y<court.y-1)this.rack();
 }
}
