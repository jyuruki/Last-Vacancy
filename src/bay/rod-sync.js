import {clamp,damp,dist} from './math.js';
import {rods} from './fish-data.js';
import {aimLine,drawCast,hook,releaseCast,resetLine,stepLine} from './angling.js';

const round=x=>Math.round(x*10000)/10000;
const point=p=>({x:round(p.x),y:round(p.y),z:round(p.z)});
const station=p=>({...point(p),yaw:round(p.yaw),...(p.boat?{boat:true,index:p.index}:{})});

// Include only the current animation and what a player can actually see.
// In particular guests cannot read an upcoming bite, a hidden fish, price,
// simulated forces or the private catch decision in a room snapshot.
export function publicLine(s){
  const fish=s.showFish&&s.fish;
  const data={
    id:s.id,angler:s.angler,place:s.place,rod:s.rod,spot:station(s.spot),
    nonce:s.nonce,serial:s.serial,cue:s.cue,phase:s.phase,t:round(s.t),yaw:round(s.yaw),
    lure:point(s.lure),paid:round(s.paid),crank:round(s.crank),spool:round(s.spool),
    fish:fish?{id:fish.id,kind:fish.kind,length:fish.length,mark:fish.mark}:null
  };
  if(s.phase==='air')Object.assign(data,{origin:point(s.origin),launch:point(s.launch),destination:point(s.destination),draw:round(s.draw),duration:round(s.duration)});
  if(s.phase==='land')Object.assign(data,{netter:station(s.netter),netStart:point(s.netStart),helper:s.helper});
  if(s.phase==='swim')Object.assign(data,{slipway:round(s.slipway),runout:round(s.runout)});
  if(s.phase==='miss')data.reason=s.reason;
  if(s.zone!=null)data.zone=s.zone;
  if(s.twitch>.001)data.twitch=round(s.twitch);
  if(s.twitches)data.twitches=s.twitches;
  if(s.hooked){
    for(const k of ['tension','slack','strain','side','lift','slip','jump','tail','turn','energy'])data[k]=round(s[k]||0);
    data.mode=s.mode;data.velocity={x:round(s.velocity.x),z:round(s.velocity.z)};
    if(s.contact)data.contact=s.contact;
  }
  return data;
}
export function restoreLine(o){
  return {elevation:0,life:0,tension:0,strain:0,slack:0,side:0,lift:0,slip:0,mode:'',turn:0,contact:'',energy:1,twitch:0,twitches:0,jump:0,tail:0,reason:'',
    helper:'',netStart:null,netter:null,hooked:o.phase==='fight'||o.phase==='reach',showFish:!!o.fish,...o};
}

// A lift sent while the committed bite was visible may reach the host
// just after the float surfaces. Only accept that exact preceding signal.
export function liftGuest(s,o,boat){
  if(s.phase==='miss'&&s.reason==='Missed the bite'&&s.fish&&s.t<.333&&o.nonce===s.nonce&&o.bite===s.serial-1){
    s.phase='bite';s.reason='';
  }
  return hook(s,boat);
}

export class RodPreview{
  start(s,act,data,boat){
    if(act==='draw'&&(s.phase==='ready'||s.phase==='swim')){
      aimLine(s,data.yaw);drawCast(s);
    }else if(act==='cancel'&&s.phase==='draw')resetLine(s);
    else if(act==='cast'&&s.phase==='draw'){
      aimLine(s,data.yaw);releaseCast(s,data.seconds,data.flick,boat);
    }else if(act==='twitch'&&(s.phase==='soak'||s.phase==='nibble')){
      s.twitch=1;
    }else if(act==='lift'&&s.phase==='bite'){
      s.lift=1;s.twitch=1;
    }else return;
    s.smooth=null;
    const ticket=this.pending={id:s.id,act};
    return ()=>{if(this.pending===ticket)this.pending=null;};
  }
  reset(){this.pending=null;}
  merge(old,o,mine){
    if(mine&&this.pending?.id===o.id)return;
    const next=restoreLine(o);
    const same=old.phase===next.phase&&old.nonce===o.nonce;
    // Never replay a backswing, rewind the airborne float or splash twice
    // as authority catches up with the guest's preview of this cast.
    if(mine&&old.nonce===o.nonce&&next.phase==='air'&&old.phase==='soak')return;
    if(old.phase==='ready'&&next.phase==='swim'&&old.nonce===next.nonce&&old.serial>=next.serial)return;
    const prev=old.lure;
    if(same){
      if(next.phase==='draw'||next.phase==='land'||next.phase==='swim')next.t=Math.max(next.t,old.t);
      if(next.phase==='air'&&old.t>next.t)stepLine(next,old.t-next.t);
      if(mine&&next.hooked){next.side=old.side;next.lift=old.lift;}
      if(!['ready','air','land','draw','swim'].includes(next.phase)&&dist(prev,next.lure)<3){
        next.smooth=next.lure;next.lure=prev;
      }
    }
    Object.assign(old,{smooth:null},next);
  }
  step(s,dt,input){
    if(input)aimLine(s,input.yaw);
    if(s.phase==='air'||s.phase==='draw'||s.phase==='land'||s.phase==='swim'||s.phase==='ready'){
      stepLine(s,dt);return;
    }
    if(s.smooth)for(const k of ['x','y','z'])s.lure[k]=damp(s.lure[k],s.smooth[k],28,dt);
    s.twitch=damp(s.twitch,0,4.865,dt);
    if(input&&s.hooked){
      s.side=damp(s.side,clamp(input.x||0,-1,1),rods[s.rod].sweep*7.6,dt);
      s.lift=damp(s.lift,clamp(input.y||0,-1,1),9,dt);
    }
  }
}
