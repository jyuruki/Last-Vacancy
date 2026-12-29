import {porch} from './porch.js';
import {clamp,dist,damp,offset,wrap,range} from './math.js';
import {models,loaners,car,garageBay,canPark,handlePos,seatPos,park,parked,surface,stepCar,stopInput,cleanInput} from './driving.js';
import {roadAt,X,Z} from './geography.js';
import {fail,success,inRange} from './net.js';
import {carArt,ridePose} from './car-art.js';
import {RaceDirector,raceArch} from './race-director.js';
import {showroom,shopCars} from './motor-rooms.js';
import {traffic,driveTraffic} from './road-life.js';
import {Ride} from './ride.js';
import {DriverLog,receiveDrive,hostPedals} from './drive-sync.js';
import {boardingRoom,doorBodies} from './door-space.js';

export function installMotors(g){
  g.fleet=new Fleet(g);
  g.motors=(rack,type)=>shopCars(g.fleet,rack,type);
  g.systems.push(g.fleet);
}
const round=x=>Math.round(1000*x)/1000;
const stepFor=(c,id)=>Object.values(c.steps||{}).find(t=>t.id===id);
const keyOf=c=>c.type+'-'+c.paint+'-'+c.rim;
const sideOf=(c,p)=>(p.x-c.x)*Math.cos(c.yaw)+(p.z-c.z)*Math.sin(c.yaw);
const wheelOps=['wheelOff','wheelDecline','race','horn','carReset','gateRemote'];
const rideKey=(c,index)=>'vehicle:'+c.id+':'+index;
const isBoarding=c=>Object.keys(c.steps||{}).length>0;
const poseKeys=['x','y','z','yaw','v','slip','steer','turn','gear','delta','lean','rev','lift','braking','spin','shift','slide','serial','roll','pitch','bump','ack','repeat'];
function pack(c){
  // Avoid sending geometry, input, inventory, lap tape or even idle animation
  // state for unmanned cars. Traffic and stationary keys use short records.
  const n=c.traffic||(!c.driver&&!c.rider&&parked(c))?9:poseKeys.length;
  return [c.id,c.type,c.paint,c.rim,c.driver,c.rider,c.traffic,c.steps,c.storage,...poseKeys.slice(0,n).map(k=>typeof c[k]==='number'?round(c[k]):c[k])];
}
function unpack(arr){
  const [id,type,paint,rim,driver,rider,traffic,steps,storage,...fields]=arr;
  const p={id,type,paint,rim,driver,rider,traffic,steps,storage};
  fields.forEach((f,i)=>p[poseKeys[i]]=f);
  return p;
}
export class Fleet{
  constructor(g){
    this.g=g;this.traffic=traffic();this.race=new RaceDirector(this);
    this.input=new Map();this.driverLog=new DriverLog();this.visual=new Map();this.targets=new Map();this.clock=0;
    this.reserve=new Map();this.ticket=0;this.pending=null;
    this.cooldown=new Map();this.reset();
    const net=g.net;
    net.channel('drive',{
      setup:()=>this.write(),write:()=>this.write(),read:o=>this.read(o),load:(o,initial)=>this.read(o,initial),
      leave:id=>{if(!net.guest)this.release(id);},
      sleep:()=>{this.pending=null;this.driverLog.reset();},
      closed:wasGuest=>{this.pending=null;this.reserve.clear();if(wasGuest){this.race.clear();this.race.read(null);this.reset();}},
      pose:(p,rig)=>{
        const c=this.occupied(p.id);
        if(!c||p.space!=='town')return;
        const step=stepFor(c,p.id);
        rig.name.visible=dist(g.p,c)>2.67&&dist(g.p,c)<15;
        rig.root.visible=dist(g.p,c)<57;
        return ridePose(c,c.rider===p.id?1:0,step,false,wrap(p.yaw-c.yaw));
      },
      intent:()=>g.activity?.id==='ride'&&g.activity.driver?this.driverLog.packet():undefined,
      anchor:(a,next,intent)=>{
        const c=this.occupied(a.id);
        if(!c)return false;
        if(next.held==='ride')this.reserve.delete(a.id);
        if(c.driver===a.id)this.control(c,a.id,intent);
        this.fixSeat(c,next,a.id);return true;
      },
      allows:(a,op)=>!this.occupied(a.id)||wheelOps.includes(op)
    });
    net.handle('wheelOn',(actor,o)=>this.mount(actor,o));
    net.handle('wheelOff',(actor,o)=>this.dismount(actor,o));
    net.handle('wheelDecline',(actor,o)=>{
      const r=this.reserve.get(actor.id);
      if(!r||r.ticket!==o.ticket||r.car!==o.car)return fail('');
      this.release(actor.id);
      return success();
    });
    net.handle('carReset',actor=>this.recover(actor));
    net.handle('gateRemote',actor=>{
      const c=this.occupied(actor.id);
      if(actor.id!==g.s.id)return fail('The owner controls the garage');
      if(!c||c.driver!==actor.id||dist(c,{x:10.9,z:6})>9.56)return fail('Too far from the garage');
      this.world.objects.get('garageGate')?.use();return success();
    });
    net.handle('horn',actor=>{
      const c=this.occupied(actor.id);
      if(!c||c.driver!==actor.id||g.elapsed<(this.cooldown.get(actor.id)||0))return fail('');
      this.cooldown.set(actor.id,g.elapsed+.315);net.event('honk',{car:c.id});
      return success();
    });
    net.on('honk',o=>{
      const c=this.byId(o.car);
      if(!c||g.world.id!=='town'||dist(c,g.p)>45)return;
      const vol=clamp(1-dist(c,g.p)/45);
      if(c.type==='finch'){g.sound.play('coin',vol,1.357);g.sound.play('button',vol*.7,1.798);}
      else {g.sound.play('horn',vol,c.type==='pippin'?1.34:.912);g.sound.play('horn',vol*.47,c.type==='pippin'?1.62:1.184);}
    });
  }
  reset(){
    this.cars=loaners.map(([type,x,z,yaw,paint,rim],i)=>car('loan'+i,type,{x,z,yaw},paint,rim));
    const s=this.g.s.garage,k=s.keys[s.active];
    if(k&&models[s.active])this.cars.push(car('personal',s.active,garageBay,k.paint,k.rim));
    this.cars.push(...this.traffic.map(l=>l.c));
    this.g.vehicles=this.cars;this.targets.clear();this.input.clear();this.driverLog.reset();
  }
  byId(id){return this.cars.find(c=>c.id===id);}
  occupied(id){return id&&this.cars.find(c=>c.driver===id||c.rider===id);}
  environment(){
    return {world:this.world,cars:this.cars.filter(c=>!c.storage),people:this.g.net.roster().filter(a=>!a.away&&a.space==='town')};
  }
  storeKey(type,summon){
    const g=this.g,garage=g.s.garage,key=garage.keys[type],old=this.byId('personal');
    if(g.net.guest||!key||!Object.hasOwn(models,type))return false;
    if(!summon){
      if(old?.type===type)Object.assign(old,key);
      return 'paint';
    }
    if(old&&(old.driver||old.rider||!parked(old)))return false;
    const c=car('personal',type,garageBay,key.paint,key.rim);
    if(!canPark(c,garageBay,this.environment()))return false;
    if(old){c.serial=old.serial+1;Object.assign(old,c,{steps:{}});}
    else this.cars.push(c);
    garage.active=type;this.syncViews();return true;
  }
  interior(w,l,p){return showroom(this,w,l,p);}
  town(w){
    this.world=w;this.visual.clear();raceArch(w);
    const personal=this.byId('personal');
    if(!this.g.net.guest&&personal&&!personal.driver&&!personal.rider&&dist(personal,garageBay)<.12&&!canPark(personal,garageBay,{world:w,cars:this.cars})){
      this.cars.splice(this.cars.indexOf(personal),1);
    }
    this.syncViews();
    w.cleanup.push(()=>{
      if(this.world===w){this.race.clear();this.race.markers.length=0;this.visual.clear();this.world=null;}
    });
  }
  syncViews(){
    if(!this.world)return;
    for(const [id,v] of this.visual)if(!this.cars.includes(v.c)||v.key!==keyOf(v.c)){
      v.remove();this.visual.delete(id);
    }
    for(const c of this.cars){
      if(!this.visual.has(c.id))this.visual.set(c.id,new RoadView(this,c));
      this.visual.get(c.id).sync();
    }
  }
  write(){
    return {cars:this.cars.map(pack),race:this.race.frame()};
  }
  read(data,initial=false){
    if(!data)return;
    const g=this.g;
    if(initial)this.targets.clear();
    const next=[];
    for(const packet of data.cars){
      const q=unpack(packet);let c=this.byId(q.id);
      if(!c||q.type!==c.type||initial)c=car(q.id,q.type,q,q.paint,q.rim);
      const local=!!q.driver&&q.driver===g.s.id;
      if(initial||!local&&dist(c,q)>3.65||q.driver!==c.driver||q.serial!=null&&q.serial!==c.serial){
        Object.assign(c,q);surface(c);this.targets.delete(c.id);
        if(local){this.driverLog.reset(c);this.input.delete(c.id);}
        if(local||q.rider===g.s.id)g.camReset=true;
      }else if(!q.driver&&!q.rider&&!q.traffic&&Math.abs(q.v)<.021){
        Object.assign(c,q,{lean:0,lift:0,delta:0,braking:false});surface(c);this.targets.delete(c.id);
      }else{
        this.targets.set(c.id,{q,age:0});
        Object.assign(c,{paint:q.paint,rim:q.rim,driver:q.driver,rider:q.rider,steps:q.steps,storage:q.storage});
      }
      next.push(c);
    }
    this.cars=next;g.vehicles=this.cars;this.race.read(data.race);this.syncViews();
    const here=this.occupied(g.s.id);
    if(g.activity?.id==='ride'&&!here){
      const where=g.activity.outside||this.exitPosition(g.activity.c,g.activity.index?1:-1);
      this.leaveLocal(where);
    }
  }
  reconcile(c,dt,env){
    const g=this.g,h=this.targets.get(c.id),local=c.driver===g.s.id;
    if(h){
      h.age+=dt;
      // Fill the visual intervals between host samples without completing
      // an exit or granting control before the host.
      if(h.age<.081)for(const step of Object.values(c.steps||{})){
        step.t=clamp(step.t+(step.out?-1:1)*dt/(c.type==='finch'?.794:1.073),0,step.cross?1.38:1);
      }
    }
    if(local){
      if(h&&!h.aligned){
        if(this.driverLog.align(c,h.q,env))g.camReset=true;
        h.aligned=true;
      }
      const held=isBoarding(c)||this.race.locked(c);
      const intent=g.activity?.id==='ride'&&g.activity.c===c&&!g.panel?g.activity.intent:stopInput;
      const input=this.driverLog.add(c,intent,held);
      if(!held)stepCar(c,g.net.waiting||h?.age>.49?stopInput:input,dt,env);
      else c.v=c.slip=0;
      return;
    }
    if(!h)return;
    const {q}=h,t=clamp(h.age,0,.104),ahead=q.v*t;
    const aim=offset(q,q.yaw,(q.slip||0)*t,ahead);
    c.x=damp(c.x,aim.x,21,dt);c.z=damp(c.z,aim.z,21,dt);
    c.yaw=wrap(c.yaw+wrap(q.yaw+q.turn*t-c.yaw)*clamp(21*dt));
    c.v=damp(c.v,q.v,18,dt);
    for(const k of ['steer','turn','lean','delta','rev','slip','lift'])if(q[k]!=null)c[k]=damp(c[k],q[k],17.76,dt);
    c.gear=q.gear;c.braking=q.braking;c.slide=q.slide;c.shift=q.shift;
    c.spin=(c.spin+c.v*dt/models[c.type].wheel)%6.283;
    surface(c);
  }
  control(c,id,data){
    if(c.driver!==id)return;
    const next=receiveDrive(c,this.input.get(c.id),data,this.g.elapsed);
    if(next)this.input.set(c.id,next);
  }
  pedals(c){
    const g=this.g;
    if(!c.driver)return stopInput;
    if(c.driver===g.s.id)return g.activity?.id==='ride'&&g.activity.c===c&&!g.panel?cleanInput(g.activity.intent):stopInput;
    return hostPedals(c,this.input.get(c.id),g.elapsed);
  }
  fixSeat(c,a,who){
    const p=seatPos(c,c.driver===who?0:1);
    Object.assign(a,p,{space:'town',held:'ride',seat:'',walk:0,vx:0,vz:0,down:false});
  }
  anchorSeats(c){
    const g=this.g;
    for(const id of [c.driver,c.rider]){
      if(!id)continue;
      const a=g.net.actors.get(id);
      if(a)this.fixSeat(c,a,id);
      else if(id===g.s.id&&g.activity?.id==='ride')g.activity.anchor(true);
    }
  }
  otherPeople(c,id){
    const people=this.environment().people.filter(p=>p.id!==id&&p.id!==c.driver&&p.id!==c.rider);
    for(const w of this.world.walkers||[])if(w.active&&dist(w,c)<4)people.push(w);
    return people;
  }
  canApproach(c,p,side){
    const h=handlePos(c,side);
    if(!inRange(p,'town',h,2.734)||Math.abs(p.y-c.y)>.788||sideOf(c,p)*side<models[c.type].width*.281)return false;
    if(this.world.sight({...p,y:p.y+1.415},h,.051,c.id)<.953)return false;
    return boardingRoom(this.world,c,models[c.type],side,this.otherPeople(c,p.id));
  }
  mount(actor,o){
    const g=this.g,c=this.byId(o.car),s=o.side===1?1:-1,index=c&&c.type!=='finch'&&s===1?1:0;
    if(!c||c.traffic||this.occupied(actor.id)||actor.seat||actor.down||actor.held||!parked(c))return fail('Wait for the vehicle to stop');
    if(!this.canApproach(c,actor,s))return fail('Stand by the handle with room to open the door');
    if(!index&&c.id==='personal'&&actor.id!==g.s.id)return fail('The owner has this key');
    if(c[index?'rider':'driver']||Object.values(c.steps||{}).some(v=>v.side===s))return fail('This seat is in use');
    if(this.race.racer(c))return fail('Wait for the race to finish');
    if(!g.net.ownership.take(rideKey(c,index),actor.id))return fail('Seat already taken');
    const pos={x:actor.x,y:actor.y,z:actor.z};
    if(!index){c.serial++;c.ack=-1;c.repeat=0;this.input.delete(c.id);}
    c[index?'rider':'driver']=actor.id;c.v=c.slip=0;
    (c.steps??={})[s]={id:actor.id,index,t:0,side:s,pos};
    if(actor.id!==g.s.id)this.reserve.set(actor.id,{ticket:o.ticket,car:c.id,until:g.elapsed+4.74});
    this.anchorSeats(c);
    return success(pack(c));
  }
  board(c,s){
    const g=this.g;
    if(g.activity||g.seated)return g.tell('Free your hands first');
    if(this.pending||g.net.sleeping)return;
    if(g.net.guest&&(!g.net.shared||g.net.waiting))return g.tell('Waiting for the host');
    const boarding=this.pending={car:c.id,side:s,ticket:++this.ticket};
    const where=g.world;
    g.net.request('wheelOn',boarding,packet=>{
      if(this.pending!==boarding)return;
      this.pending=null;
      const state=unpack(packet),now=this.byId(c.id);
      if(!now||g.world!==where||g.world.id!=='town'||g.activity||g.panel||g.seated||
        g.net.sleeping||g.net.guest&&dist(g.p,handlePos(state,s))>3.07){
        g.net.request('wheelDecline',boarding);
        return;
      }
      Object.assign(now,state);
      this.targets.delete(now.id);this.driverLog.reset(now);
      g.begin(new Ride(this,now,now.driver===g.s.id?0:1));
      g.net.announce();
    },reason=>{
      if(this.pending!==boarding)return;
      this.pending=null;
      if(reason)g.tell(reason,1.64,'warn');
    });
  }
  exitPosition(c,side){
    const w=this.world,m=models[c.type],others=this.otherPeople(c);
    for(const s of [side,-side]){
      if(c.steps?.[s]||s!==side&&m.seats===2&&c[s<0?'driver':'rider'])continue;
      if(!boardingRoom(w,c,m,s,others))continue;
      const landing=this.findLanding(c,m,s,others);
      if(landing)return {...landing,cross:m.seats===2&&s!==side};
    }
    return null;
  }
  findLanding(c,m,s,others){
    const w=this.world;
    for(const reach of [.704,1.12,1.59])for(const f of [-.344,0,-.846,.662]){
      const pos=offset(c,c.yaw,s*(m.width/2+reach),m.ahead+f);
      const floor=w.ground(pos.x,pos.z,c.y);
      if(Math.abs(floor-c.y)>.581)continue;
      pos.y=floor;pos.yaw=wrap(c.yaw+s*.131);pos.pitch=-.09;
      if(!w.safe(pos,.337)||others.some(p=>range(p,pos)<.782))continue;
      if(w.sight(offset(c,c.yaw,0,m.ahead,.656),{...pos,y:pos.y+.656},.184,c.id)<.988)continue;
      const shore=roadAt(pos);
      if((pos.x>124||pos.z>123)&&(!shore||shore.d>6.317))continue;
      return {side:s,pos};
    }
    return null;
  }
  dismount(actor){
    const c=this.occupied(actor.id);
    if(!c||stepFor(c,actor.id)||!parked(c))return fail('Come to a full stop');
    const index=c.driver===actor.id?0:1;
    if(!index&&this.race.racer(c))return fail('Withdraw from the race first');
    const dest=this.exitPosition(c,index?1:-1);
    if(!dest||c.steps?.[dest.side])return fail('No clear door · move or recover');
    c.v=c.slip=0;
    (c.steps??={})[dest.side]={...dest,id:actor.id,index,t:dest.cross?1.38:1,out:true};
    return success(dest);
  }
  leaveLocal(result){
    const g=this.g,ride=g.activity;
    if(ride?.id!=='ride')return;
    const p=result?.pos||result;
    g.endActivity();
    if(p&&Number.isFinite(p.x)&&this.world?.safe(p,.277))Object.assign(g.p,p);
    else Object.assign(g.p,this.world?.spawn||{x:0,y:.02,z:8.3,yaw:0});
    Object.assign(g.p,{air:false,walk:0,vx:0,vz:0,vy:0});g.camReset=true;
  }
  release(id,where){
    this.reserve.delete(id);
    const g=this.g,c=this.occupied(id);if(!c)return;
    const index=c.driver===id?0:1;
    g.net.ownership.release(rideKey(c,index),id);
    if(!index){this.race.withdraw(id);this.input.delete(c.id);}
    c[index?'rider':'driver']='';
    for(const [k,v] of Object.entries(c.steps||{}))if(v.id===id)delete c.steps[k];
    const actor=g.net.actors.get(id);
    if(actor){
      const dest=where||this.exitPosition(c,index?1:-1);
      Object.assign(actor,dest?.pos||porch(),{held:'',seat:'',walk:0});
    }
    if(id===g.s.id&&where)this.leaveLocal(where);
    this.cooldown.delete(id);
  }
  recover(actor){
    const c=this.occupied(actor.id);
    if(!c||isBoarding(c))return fail('Wait for the doors to shut');
    if(c.driver&&c.driver!==actor.id)return fail('The driver can recover the vehicle');
    if(this.race.racer(c))return this.race.recover(c);
    const env=this.environment(),q=roadAt(c),base=[];
    if(q&&q.d<9)base.push({...q,yaw:Math.atan2(q.seg.dx,-q.seg.dz)});
    if(c.x<124&&c.z<123){
      for(const x of X)base.push({x,y:0,z:clamp(c.z,-69,99),yaw:c.z>15?0:Math.PI});
      for(const z of Z)base.push({x:clamp(c.x,-105,105),y:0,z,yaw:c.x>0?-Math.PI/2:Math.PI/2});
    }
    base.push({x:49,y:0,z:15,yaw:Math.PI/2});
    for(const at of base.sort((a,b)=>dist(a,c)-dist(b,c)))for(const ahead of [0,-5.4,5.4,-11.7,11.7])for(const side of [1.623,-1.623,0]){
      const dest={...offset(at,at.yaw,side,ahead),yaw:at.yaw};
      if(!canPark(c,dest,env))continue;
      park(c,dest);this.anchorSeats(c);return success({});
    }
    return fail('Road blocked');
  }
  tick(dt){
    const g=this.g;
    if(!this.world)return;
    if(this.reserve.size)for(const [id,seat] of this.reserve)if(g.elapsed>seat.until)this.release(id);
    const driving=g.activity?.id==='ride',ours=driving?g.activity:null;
    if(g.world.id!=='town'&&!g.net.people('town').length&&!this.cars.some(c=>c.driver||c.rider))return;
    const env=this.environment();
    if(g.net.guest){
      for(const c of this.cars)if(!c.storage&&(c.driver||this.targets.has(c.id)))this.reconcile(c,dt,env);
    }else{
      this.race.before();
      this.clock+=dt;
      if(this.clock>=1/29){
        const street={...env,walkers:this.world.walkers?.filter(o=>o.active)||[]};
        for(const t of this.traffic)driveTraffic(t,this.clock,street,g.clock(),this.race.run?.course==='circuit'&&this.race.run?.state==='go');
        this.clock=0;
      }
      for(const c of this.cars){
        if(c.traffic)continue;
        for(const [side,step] of Object.entries(c.steps||{})){
          step.t=clamp(step.t+(step.out?-1:1)*dt/(c.type==='finch'?.794:1.073),0,step.cross?1.38:1);
          if(step.out&&step.t<=0)this.release(step.id,step);
          else if(!step.out&&step.t>=1)delete c.steps[side];
        }
        if(c.driver||!parked(c)){
          const input=this.pedals(c);
          if(!this.race.locked(c)&&!isBoarding(c))stepCar(c,input,dt,env);
          else c.v=c.slip=0;
          if(c.rider||c.driver)for(const id of [c.rider,c.driver]){
            const a=g.net.actors.get(id);if(a)this.fixSeat(c,a,id);
          }
        }else c.v=c.slip=0;
      }
    }
    this.race.tick(dt);
    if(ours===g.activity&&ours){
      ours.anchor();this.race.observe(ours.c,dt);
    }
    for(const v of this.visual.values())if(v.c.driver||v.c.rider||v.c.traffic||!parked(v.c)||v.active)v.sync();
    if(!driving&&g.world===this.world&&!g.seated&&!g.activity?.lockMove&&g.p.y<1.48){
      // A player standing still still needs to step clear of a moving door
      // or bumper. Never attach their body to the vehicle.
      for(const c of this.cars)if(!c.storage&&dist(g.p,c)<2.73&&Math.abs(g.p.y-c.y)<1.52){
        this.world.move(g.p,0,0);break;
      }
    }
  }
  draw(dt){
    const g=this.g;
    if(!this.world||g.world!==this.world)return;
    const eye=g.camera.position;
    for(const v of this.visual.values())v.render(eye);
    if(g.activity?.id==='ride')this.race.draw(g.activity.c);
  }
}
class RoadView{
  constructor(fleet,c){
    this.fleet=fleet;this.c=c;this.w=fleet.world;this.key=keyOf(c);
    const w=this.w,m=models[c.type];
    this.body=[];this.panels=[];this.hot=[];this.far=carArt(w.dynamic,c,false);
    const n=c.type==='finch'?4:5;
    for(let i=0;i<n;i++)this.body.push(w.solid(c.x,.55,c.z,1,1,1,{owner:c.id,dynamic:true,vehicle:true}));
    if(!c.traffic)for(const s of [-1,1]){
      const index=s===1&&m.seats===2?1:0;
      const h=w.focus('car-'+c.id+'-'+(s<0?'left':'right'),c.x,.981,c.z,
        ()=>c[index?'rider':'driver']?'Seat occupied':index?'Ride along':m.seats===1?'Mount '+m.name:'Drive '+m.name,
        ()=>fleet.board(c,s),{owner:c.id,size:.712,r:2.55,bias:-.096,
          sub:c.id==='personal'?'Garage key':index?m.name:'Loaner',
          front:p=>sideOf(c,p)*s>m.width*.259&&Math.abs(p.y-c.y)<.714});
      h.side=s;this.hot.push(h);
    }
    this.sync();
  }
  sync(){
    const c=this.c,m=models[c.type],w=this.w;
    this.active=!!c.driver||!!c.rider||!parked(c)||isBoarding(c);
    if(!c.traffic)doorBodies(w,c,m,this.panels);
    const n=this.body.length,s=Math.abs(Math.sin(c.yaw)),d=Math.abs(Math.cos(c.yaw)),sec=m.length/n;
    for(const [i,b] of this.body.entries()){
      const p=offset(c,c.yaw,0,-m.length*.5+(i+.5)*sec);
      b.x=p.x;b.y=c.y+m.height*.5;b.z=p.z;
      b.w=d*m.width*.941+s*sec;b.d=s*m.width*.941+d*sec;b.h=m.height;
      b.disabled=!!c.storage;
    }
    for(const h of this.hot){
      Object.assign(h,handlePos(c,h.side));w.hot.relocate(h,h.r);
      h.disabled=!parked(c)||!!this.fleet.race.racer(c);
    }
  }
  render(eye){
    const c=this.c,w=this.w,d=dist(eye,c);
    const visible=d<(this.fleet.g.opt.power?67:107)&&!c.storage;
    const high=visible&&!c.traffic&&(d<(this.wasHigh?28:23)||c.driver===this.fleet.g.s.id||c.rider===this.fleet.g.s.id);
    this.far.root.visible=visible&&!high;
    if(high){
      this.near??=carArt(w.dynamic,c,true);
      this.near.apply(c,c.steps,w.night);
    }else if(visible)this.far.apply(c);
    this.wasHigh=high;
    if(this.near)this.near.root.visible=high;
  }
  remove(){
    for(const b of [...this.body,...this.panels])b.removed=true;
    for(const h of this.hot)this.w.remove(h.id);
    this.w.moving=this.w.moving.filter(b=>!b.removed);this.w.hot.sweep();
    this.far.free();this.near?.free();
  }
}
