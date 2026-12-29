import {NativeZiplineRide,canBoardZipline,ziplinePrompt} from '../zipline.js';
import {TransitRide} from '../transit.js';
import {SkyLift} from './sky-lift.js';
import {canReadyFrag} from './frag-guide.js';
import {CrewRail} from './crew-rail.js';
import {RailGuide} from './rail-guide.js';
import {v3} from './kit.js';
import {bearing,dist,range,clamp,wrap} from './math.js';
import {success,fail} from './net.js';

const stopName=i=>i.label.replace(/\s*\/\s*/,' · ');
const number=i=>(i?.label||'').split('/')[0].trim();
const coord=p=>({x:p.x,y:p.y,z:p.z});
const point=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)?v3(...a):null;
const startAngle=ride=>bearing(ride.route[1],ride.route[ride.route.length-2]);
const compactTitle=s=>s?.replace(/Spur spur$/i,'Spur');
const aboard=m=>m.transit?.riding;

// A transit is a host-issued ticket on an existing, open route. Every screen
// moves its own trolley continuously. Only one simulation chooses the exit,
// checks threats at the landing and hands the avatar back to walking input.
export class FieldTravel{
  constructor(site){
    this.site=site;this.n=site.n;this.run=site.run;this.g=this.run.g;
    this.rides=new Map();this.serial=0;this.released=new Map();
    this.mirrors=this.n.venue==='Inbetween'?site.things.filter(i=>i.type==='transit'):[];
    if(this.n.gallery)this.lift=this.run.local.lift=new SkyLift(this);
    if(this.run.local.metro){this.rail=new CrewRail(this.run);this.guide=new RailGuide(this.run);}
  }
  handles(i){return i.type==='zipline'||i.type==='transit'&&(this.n.venue==='Inbetween'||!!this.lift);}
  prompt(i,m){
    if(i.type==='zipline')return compactTitle(ziplinePrompt(this.n,i));
    if(this.lift)return this.lift.prompt(i,m.power);
    if(!i.destination)return 'Mirror '+number(i)+' · Open a second wing';
    const remaining=Math.ceil((i.readyAt||0)-m.time);
    if(remaining>0)return 'Mirror '+number(i)+' · Reset in '+remaining+' s';
    return 'Mirror '+number(i)+' → '+stopName(i.destination);
  }
  board(i,m,cmd={}){
    const n=this.n;
    if(!this.run.host||aboard(m)||m.transit||m.health<=0)return fail('Already travelling');
    if(i.requiresPower&&!m.power)return fail('Restore power first');
    if(this.lift)return this.lift.request(i,m,cmd);
    const zip=i.type==='zipline';
    if(zip?!canBoardZipline(n,i,m):(!i.destination||(i.readyAt||0)>m.time))return fail(this.prompt(i,m));
    return this.issue({id:m.id,kind:zip?'zipline':'mirror',origin:i.id,to:i.destination?.id,
      at:m.position.toArray(),start:this.run.time});
  }
  issue(ticket){
    ticket.key=++this.serial;
    if(!this.start(ticket))return fail('Approach the stop and try again');
    this.run.signal({kind:'board',ticket});
    return success();
  }
  start(ticket){
    const {run,n,g}=this,{id,origin,kind,start}=ticket;
    if(this.rides.get(id)?.ticket.key===ticket.key)return true;
    const i=this.site.byId.get(origin),a=point(ticket.at);
    if(!i||!a)return false;
    this.cancel(id);
    const m=run.members.get(id)||{id,position:a,health:100,velocity:v3(),pitch:0,yaw:0};
    if(kind==='zipline'&&!canBoardZipline(n,i,{health:100,position:a}))return false;
    this.released.delete(id);
    m.position.copy(a);m.vertical=0;m.velocity.setScalar(0);
    let ride;
    // A mirror keeps the destination from the moment it was entered, even
    // across a third-wave bell or another teammate unlocking a new room.
    if(kind==='lift'){
      ride=this.lift.ride(ticket,m);
    }else if(kind==='mirror'){
      const destination=this.site.byId.get(ticket.to);
      if(!destination)return false;
      ride=new TransitRide(run.w.scene,n,{...i,destination,destinationLabel:n.rooms[destination.roomId].name},m,start);
      ride.riding=ride.locksMovement=i.active=true;i.readyAt=start+8;
      ride.label=stopName(destination);
    }else{
      ride=new NativeZiplineRide(run.w.scene,n,i,m,start);ride.label=compactTitle(ride.label);
      ride.angle=startAngle(ride);
    }
    m.transit=ride;ride.kind=kind;
    this.rides.set(id,{ride,ticket,m});
    if(m===run.local){
      if(kind==='zipline'){
        m.yaw=-(g.p.yaw=ride.angle);m.pitch=g.p.pitch=-.153;
      }
      run.ads=false;run.extra=false;g.p.duck=0;g.camReset=true;
      g.sound.play(ride.departureSound,.53);
      if(kind==='mirror')g.ui.flash('#ae9de1',.39,620);
    }
    return true;
  }
  step(dt){
    const run=this.run,time=run.time;
    this.rail?.step(dt);
    this.guide?.update();
    this.lift?.update(time);
    for(const entry of this.rides.values()){
      const {m,ticket,ride}=entry;
      // A guest may briefly run ahead of the next packet. Hold at the door
      // or the final pulley until the host confirms the endpoint.
      const clock=run.host?time:Math.min(time,ticket.start+ride.duration-.0001);
      const done=ride.update(dt,clock,m);
      if(m===run.local&&ride.kind==='zipline'&&!(time<this.spinAt)){
        const f=clamp((time-ticket.start)/ride.duration),speed=Math.min(1,f*10,(1-f)*10);
        this.g.sound.hum?.('trolley',59+146*speed,.024*speed);
        this.g.sound.hum?.('cable wind',475+1470*speed,.041*speed,true);
        this.spinAt=time+.062;
      }
      if(!run.host)continue;
      if(done){
        if(!ride.delivered)m.position.fromArray(ticket.at);
        this.release(entry);
      }else if(m!==run.local)this.putActor(m);
    }
    if(this.fold&&time>this.fold.until)this.fold=null;
    for(const [id,at] of this.released)if(at.until<time)this.released.delete(id);
  }
  putActor(m){
    const a=this.g.net.actors.get(m.id);
    if(a)Object.assign(a,coord(m.position),{vx:0,vz:0,walk:0});
  }
  release({m,ticket,ride}){
    const done={kind:'alight',id:m.id,key:ticket.key,exit:m.position.toArray(),ok:!!ride.delivered,
      yaw:ticket.kind==='lift'?ride.exitYaw:ticket.kind==='mirror'&&ride.delivered?-m.yaw:undefined,label:ride.label};
    if(m!==this.run.local){
      this.putActor(m);
      this.released.set(m.id,{until:this.run.time+1.28,exit:m.position.clone()});
    }
    this.finish(done);this.run.signal(done);
  }
  finish(data){
    const entry=this.rides.get(data.id);
    if(entry?.ticket.key!==data.key)return;
    const {m,ride,ticket}=entry,g=this.g,run=this.run;
    const exit=point(data.exit);
    if(exit)m.position.copy(exit);
    m.velocity.setScalar(0);m.vertical=0;m.grounded=ticket.kind!=='zipline';
    if(Number.isFinite(data.yaw)){
      m.yaw=-data.yaw;m.pitch=0;
      if(m===run.local){g.p.yaw=data.yaw;g.p.pitch=0;}
    }
    this.cancel(m.id);
    if(m===run.local){
      Object.assign(g.p,coord(m.position),{vx:0,vz:0,walk:0,air:!m.grounded});
      g.tell(data.ok?data.label:'Landing blocked · Returned to the start');
      g.sound.play(ride.arrivalSound||'Door',.64);g.camReset=true;
      if(ticket.kind==='mirror')g.ui.flash('#cebefa',.59,433);
      g.net.announce();
    }
  }
  cancel(id){
    const entry=this.rides.get(id);if(!entry)return;
    const {ride,m,ticket}=entry;
    if(ticket.kind==='mirror')this.site.byId.get(ticket.origin).active=false;
    if(m===this.run.local&&ticket.kind==='zipline'){
      this.g.sound.hum?.('trolley',73,0);this.g.sound.hum?.('cable wind',521,0,true);
    }
    ride.dispose();if(m.transit===ride)m.transit=null;
    this.rides.delete(id);
  }
  event(e){
    if(this.run.host)return;
    if(e.kind==='board')this.start(e.ticket);
    if(e.kind==='alight')this.finish(e);
    if(e.kind==='unboard')this.cancel(e.id);
  }
  snapshot(){
    const resets=this.mirrors.filter(i=>i.readyAt>this.run.time).map(i=>[i.id,i.readyAt]);
    if(!this.rides.size&&!resets.length&&!this.lift&&!this.rail)return;
    return {trips:[...this.rides.values()].map(r=>r.ticket),resets,lift:this.lift?.snapshot(),rail:this.rail?.snapshot()};
  }
  read(frame){
    if(!frame)return;
    this.lift?.read(frame.lift);
    this.rail?.read(frame.rail);
    for(const ticket of frame.trips)this.start(ticket);
    for(const [id,until] of frame.resets){
      const i=this.site.byId.get(id);if(i)i.readyAt=until;
    }
  }
  // Crossing a brass arch should feel immediate. Send both sides of the tiny
  // step across the plane. The host repeats that crossing in its own geometry.
  folded(a,b){
    if(!this.run.host)this.fold={a:a.toArray(),b:b.toArray(),until:this.run.time+.58};
  }
  intent(){
    const payload=this.fold?{fold:this.fold}:this.rail?.intent();
    return this.run.priming?{...payload,readyFrag:true}:payload;
  }
  checkFold(member,prev,next,fold){
    const n=this.n,t=this.run.time,f=n.folds;
    if(!f||member.health<=0||t-(f.lastUse.get(member)??-10)<.91)return false;
    const a=point(fold?.a),b=point(fold?.b);
    if(!a||!b||range(a,prev)>1.84||range(a,b)>.63)return false;
    const probe={position:b,velocity:v3(),yaw:0},was=f.recent;
    f.previous.set(probe,a.clone());
    if(!f.move(probe,probe,this.run.director.enemies,t))return false;
    const valid=range(probe.position,next)<1.64;
    if(valid)f.lastUse.set(member,t);
    else f.recent=was;
    return valid;
  }
  anchor(a,next,intent){
    if(next.space!=='survival'||a.away)return false;
    const m=this.run.members.get(a.id);
    if(!m)return false;
    // A held supply is a cosmetic pose. Only the throw command can use stock.
    m.readyFrag=intent?.readyFrag===true&&canReadyFrag(m,this.run.time);
    if(this.rides.has(a.id)){
      Object.assign(next,coord(m.position),{vx:0,vz:0,walk:0});return true;
    }
    const landing=this.released.get(a.id);
    if(landing){
      if(range(landing.exit,next)<1.75)this.released.delete(a.id);
      else Object.assign(next,coord(landing.exit),{vx:0,vz:0,walk:0});
      return true;
    }
    if(this.rail)return this.rail.anchor(a,next,intent);
    if(intent?.fold&&dist(next,a)>1.31)return this.checkFold(m,a,next,intent.fold);
    return false;
  }
  pose(id,rig){
    const entry=this.rides.get(id);
    if(!entry)return null;
    const {ride,m}=entry;
    if(rig?.prop)rig.prop.visible=false;
    if(ride.kind==='lift'){
      const yaw=id===this.run.myId?this.g.p.yaw:this.g.net.actor(id)?.yaw??0;
      const face=ride.rail?Math.PI:yaw;
      return {pos:m.position,yaw:face,headYaw:clamp(wrap(face-yaw),-1.11,1.11),walk:ride.stepSpeed||0,phase:this.run.time*10.28,
        hands:ride.rail?[[-.248,.958,.438],[.248,.958,.438]]:null,duck:0,noShadow:true};
    }
    if(ride.kind!=='zipline')return {walk:0,hands:null};
    const yaw=ride.angle,angle=id===this.run.myId?this.g.p.yaw:this.g.net.actor(id)?.yaw??yaw;
    const pos=coord(m.position);
    pos.x-=Math.sin(yaw)*.432;pos.z+=Math.cos(yaw)*.432;
    return {pos,yaw,headYaw:clamp(wrap(yaw-angle),-1.21,1.21),walk:0,airTime:.39,noShadow:true,duck:0,
      hands:[[-.151,1.775,.432],[.151,1.775,.432]]};
  }
  leave(id){
    this.rail?.leave(id);
    if(this.rides.has(id)){this.cancel(id);this.run.signal({kind:'unboard',id});}
    this.released.delete(id);
  }
  dispose(){this.guide?.stop();this.rail?.dispose();for(const id of this.rides.keys())this.cancel(id);this.released.clear();}
}
