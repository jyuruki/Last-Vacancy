import {atrium as A} from './atrium-plan.js';
import {buildCar,floorCode} from './atrium-art.js';
import {v3} from './kit.js';
import {dist,clamp,mix,wrap,range} from './math.js';
import {line} from './interface.js';
import {success,fail} from './net.js';

const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const carHeight=(stops,s,t)=>mix(stops[s.from].y,stops[s.to].y,ease((t-s.depart)/(s.arrive-s.depart)));
const arriveTime=(a,b)=>Math.max(2.28,1.26+Math.abs(b.y-a.y)/4.42);
const canJoin=(s,stop,t)=>!!s?.crew&&s.from===stop.floor&&t<s.close-.442;

// A single panorama car serves the whole crew. Calls, seats and the final
// landing are owned by the host. Other screens interpolate in trip seconds.
export class SkyLift{
  constructor(travel){
    this.travel=travel;this.shared=true;
    this.run=travel.run;this.g=travel.g;this.n=travel.n;
    this.stops=new Map();
    const list=this.n.interactables.filter(i=>i.type==='transit').sort((a,b)=>a.stationPosition.y-b.stationPosition.y);
    this.levels=list.map((item,floor)=>{
      const landing=this.n.gallery.floors[floor];
      const stop={floor,item,y:landing.y,code:floorCode(floor),destination:landing.sourceLabel||landing.source.name.split('/').at(-1).trim()};
      this.stops.set(item,stop);return stop;
    });
    this.docked=this.levels[0];this.motion=null;this.height=this.docked.y;
    this.art=typeof document==='undefined'?null:buildCar(this.run.w,this.levels);
    this.powered=false;this.litAt=0;this.bell=0;
  }
  label(){
    const s=this.motion;
    if(!this.powered)return 'OFF';
    return s?(s.from<s.to?'↑ ':'↓ ')+floorCode(s.to):this.docked.code;
  }
  prompt(i,power){
    if(!power)return 'Sky Court lift · Restore power';
    const stop=this.stops.get(i),s=this.motion,t=this.run.time;
    if(s){
      const target=this.levels[s.to];
      if(canJoin(s,stop,t))return 'Join lift to '+target.code+' · '+Math.ceil(s.close-.442-t)+' s';
      if(t>=s.arrive)return 'Doors opening · '+target.code;
      return (s.to>s.from?'Ascending to ':'Descending to ')+target.code;
    }
    if(this.docked!==stop)return 'Call lift from '+this.docked.code;
    return 'Board lift · Choose a floor';
  }
  accessible(stop){return !!this.n.rooms[stop.item.roomId]?.opened;}
  use(item,m){
    const g=this.g,stop=this.stops.get(item),run=this.run;
    if(!m.power)return g.tell(this.prompt(item,false));
    if(this.motion||this.docked!==stop){
      if(!this.motion||canJoin(this.motion,stop,run.time))
        return run.command('use',{id:item.id,floor:this.motion?.to,call:!this.motion});
      return g.tell(this.prompt(item,true));
    }
    const panel=g.open('Sky Court lift',{pause:true,label:'On '+stop.code});
    for(const q of this.levels)if(q!==stop&&this.accessible(q)){
      panel.body.append(line(q.code+' · '+q.destination,q.y>stop.y?'Upper balcony':'Lower balcony',()=>{
        g.close();run.command('use',{id:item.id,floor:q.floor});
      },'Ride'));
    }
  }
  plan(to,crew){
    const run=this.run,at=run.time,together=crew&&run.members.size>1;
    const close=at+(together?2.53:crew?.811:.073),depart=close+.634;
    const arrive=depart+arriveTime(this.docked,to);
    return {from:this.docked.floor,to:to.floor,at,close,depart,arrive,until:arrive+(crew?1.472:.67),crew};
  }
  request(i,m,cmd){
    const {run}=this,stop=this.stops.get(i);
    if(!m.power)return fail('Restore power first');
    if(!stop||!this.accessible(stop))return fail('Stop unavailable');
    if(this.motion){
      if(!canJoin(this.motion,stop,run.time)||cmd.floor!==this.motion.to||cmd.call)return fail(this.prompt(i,true));
    }else if(stop!==this.docked){
      if(!cmd.call)return fail('Call the car again');
      this.motion=this.plan(stop,false);run.message('Lift called to '+stop.code,m.id);
      return success();
    }else{
      const dest=Number.isInteger(cmd.floor)?this.levels[cmd.floor]:null;
      if(!dest||dest===stop||!this.accessible(dest))return fail('Select another open floor');
      this.motion=this.plan(dest,true);
    }
    const trip=this.motion;
    const taken=new Set([...this.travel.rides.values()].filter(r=>r.ticket.kind==='lift').map(r=>r.ticket.slot));
    const slot=[0,1,2,3].find(s=>!taken.has(s));if(slot==null)return fail('All four spaces taken');
    const target=this.levels[trip.to];
    return this.travel.issue({id:m.id,kind:'lift',origin:i.id,to:target.item.id,at:m.position.toArray(),slot,start:run.time,trip});
  }
  target(ticket,person){
    const {slot,trip}=ticket,side=slot%2?1:-1,y=this.levels[trip.to].y,deep=slot>=2;
    const check=(x,z)=>v3(x,y,A.far-z);
    const spots=[check(A.x+side*.69,deep?2.79:1.54),check(A.x+side*1.73,deep?3.24:1.98),
      check(A.x+side*2.35,deep?3.05:1.65),check(A.x+side*3.52,2.67)];
    const clear=p=>this.n.canMove(p.x,p.z,p.y,.348,1.78)&&Math.abs(this.n.groundY(p.x,p.z,p.y)-p.y)<.18;
    const safe=spots.filter(clear);
    const avoid=p=>!person.director?.enemies?.some(e=>e.alive&&range(e.position,p)<2.04);
    return safe.find(avoid)||safe[0]||check(A.x,1.83);
  }
  ride(ticket,m){
    const trip=ticket.trip,slot=ticket.slot,pos=m.position;
    const at=v3(...ticket.at),x=A.x+(slot%2?1:-1)*.582,z=A.far+(slot<2?2.166:.87);
    const enter=Math.min(.74,trip.close-ticket.start+.051);
    const seat=v3(x,at.y,z),run=this.run,local=m===run.local,g=this.g;
    if(!run.host)this.motion=trip;
    const pitchAt=g.p.pitch||0,exitYaw=this.n.gallery.floors[trip.to].x<A.x?-1.44:1.44;
    if(local)g.p.duck=0;
    const ride={riding:true,locksMovement:true,delivered:false,duration:trip.until-ticket.start,
      label:'Lift · '+floorCode(trip.to)+' · '+this.levels[trip.to].destination,departureSound:'button',arrivalSound:'Door',exitYaw,
      update:(_,time,actor)=>{
        const delta=time-ticket.start;
        const y=carHeight(this.levels,trip,time);
        const entry=ease(delta/enter);
        const out=ease((time-trip.arrive-(slot<2?.521:.342))/.908);
        if(local&&entry<1)g.p.pitch=mix(pitchAt,-.037,entry);
        ride.rail=slot<2&&entry>.79&&!out;
        seat.y=y+.018;
        actor.position.lerpVectors(at,seat,entry);
        actor.grounded=true;actor.velocity.setScalar(0);actor.vertical=0;
        ride.stepSpeed=entry<1||out>0?1:0;
        if(time>=trip.arrive+.36){
          ride.landing??=this.target(ticket,actor);
          pos.lerp(ride.landing,out);
          if(local){
            // Turn towards the exit during the walk out. Look remains live
            // on the climb and while the other members are boarding.
            ride.look??=[g.p.yaw,g.p.pitch];
            g.p.yaw=wrap(ride.look[0]+wrap(exitYaw-ride.look[0])*out);
            g.p.pitch=mix(ride.look[1],-.064,out);
            m.yaw=-g.p.yaw;m.pitch=g.p.pitch;
          }
        }
        if(time>=trip.until){ride.delivered=true;ride.riding=false;return true;}
        return false;
      },dispose(){ride.riding=false;}
    };
    return ride;
  }
  openness(stop,t){
    if(!this.powered)return 0;
    const s=this.motion;
    if(!s)return stop===this.docked?ease((t-this.litAt)/.624):0;
    if(s.from===stop.floor)return 1-ease((t-s.close)/.576);
    return stop.floor===s.to?ease((t-s.arrive)/.603):0;
  }
  update(t){
    const s=this.motion,me=this.run.local,by=dist(me.position,{x:A.x,z:A.far});
    if(!this.powered&&me.power){this.powered=true;this.litAt=t;}
    if(s){
      this.height=carHeight(this.levels,s,t);
      const close=Math.abs(this.height-me.position.y)<3.7&&by<14;
      if(t>=s.close&&s.close!==this.closeAt){
        this.closeAt=s.close;if(close)this.g.sound.play('Door',.544,.8);
      }
      if(t>=s.arrive&&s.arrive!==this.bell){
        this.bell=s.arrive;if(close)this.g.sound.play('RailChime',.56);
      }
      if(t>=s.until){this.docked=this.levels[s.to];this.motion=null;}
    }else this.height=this.docked.y;
    if(s||this.moving){
      this.moving=!!s;
      const rolling=s&&t>=s.depart&&t<s.arrive;
      this.g.sound.hum?.('cabin',88,rolling&&by<6?.014:0);
    }
    this.art?.update(this.height,q=>this.openness(q,t),this.powered,this.label(),me.position);
  }
  snapshot(){return [this.docked.floor,this.motion];}
  read(frame){
    if(!frame)return;
    this.docked=this.levels[frame[0]];this.motion=frame[1];
  }
  dispose(){this.g.sound.hum?.('cabin',70,0);this.art?.dispose();}
}
