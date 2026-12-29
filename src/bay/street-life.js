import {clearsPanel} from './hinge.js';
import {SIDE,paths} from './geography.js';
import {dist,bearing,wrap,mix,rng,clamp,damp} from './math.js';

export const names=['Eli','Cam','Rae','Bea','Finn','Sol','Joy','Kit','Mal','Rosa','Pip','Iris','Jean','Alex','Ash','Tess'];
const blocks=[[-105,-63,-69,15],[-63,-21,-27,15],[-21,21,-69,-27],[21,69,-27,15],[21,69,15,61],[69,105,15,61],[-21,21,15,61],[69,105,-27,15]];

export function townRunning(g){
  if(g.net?.guest||g.motel?.trip?.started)return false;
  if(g.world?.id==='town')return true;
  if(g.net?.active)for(const a of g.net.actors.values())if(!a.away&&a.space==='town')return true;
  return false;
}

function circuit([x0,x1,z0,z1]){
  const points=[{x:x0+SIDE,z:z0+SIDE},{x:x1-SIDE,z:z0+SIDE},{x:x1-SIDE,z:z1-SIDE},{x:x0+SIDE,z:z1-SIDE}];
  const go=[];
  for(let i=0;i<4;i++){
    const route=paths.route(points[i],points[(i+1)%4]);
    for(const p of route.slice(0,-1))if(!go.length||dist(p,go.at(-1))>.02)go.push(p);
  }
  return go;
}
let circuits;
export function residents(){
  circuits??=blocks.map(circuit);
  const rnd=rng('streets'),used=[];
  return names.map((name,i)=>{
    const loop=[...circuits[i%blocks.length]];
    if(i>=blocks.length)loop.reverse();
    let target=Math.floor(rnd()*loop.length);
    for(let j=0;j<loop.length&&used.some(p=>dist(p,loop[target])<2);j++)target=(target+1)%loop.length;
    const from=loop[target],goal=loop[(target+1)%loop.length];
    used.push(from);
    return {i,name,neighbor:true,loop,...from,y:.089,target:(target+1)%loop.length,
      yaw:bearing(from,goal),wait:rnd()*2.6,walk:0,phase:i,speed:.941+.135*(i%5),wave:0,active:false,vx:0,vz:0};
  });
}
export const outsideAt=(index,time)=>index%5===0||time%2160>=495&&time%2160<1875;
export function sayHello(o,actor){
  o.wait=4.975;o.wave=1.348;o.face=actor.id;
  o.yaw=bearing(o,actor);
}

function predict(o,a){
  // Walkers step aside early if a player is running towards them.
  const dx=a.x-o.x,dz=a.z-o.z;
  const vx=a.vx||0,vz=a.vz||0,vel=vx*vx+vz*vz;
  const dt=vel>.0625?clamp(-(dx*vx+dz*vz)/vel,0,.646):0;
  return {x:a.x+vx*dt,z:a.z+vz*dt};
}

// Front steps are sometimes on the pavement centre line. A shop door
// that opens into this lane must also displace its walking waypoint.
// Otherwise a resident can keep trying to occupy a point behind the leaf.
export function routeByDoor(o,goal,doors){
 if(!doors)return goal;
 for(const door of doors){
   if(!door.open||door.portal||Math.abs(o.x-door.x)>4.71||Math.abs(o.z-door.z)>4.71)continue;
   const c=Math.cos(door.dir),s=Math.sin(door.dir),side=-door.sign;
   const x=o.x-door.x,z=o.z-door.z;
   const u=x*c+z*s,v=(z*c-x*s)*side;
   const span=door.width*.5+1.626,rim=door.width+.598;
   if(Math.abs(u)>span+.977||v<.087||v>rim+.874)continue;
   const du=(goal.x-door.x)*c+(goal.z-door.z)*s;
   if(Math.abs(u)>span&&u*(du-u)>0)continue;
   const escaping=v<rim-.194&&Math.abs(u)<span;
   const across=escaping?u:clamp(du,-span-.358,span+.358);
   return {x:door.x+across*c-rim*s*side,z:door.z+across*s+rim*c*side,escaping,door};
 }
 return goal;
}
export function stepResident(o,dt,people,safe,doors){
  let close=null,d=Infinity,point=null;
  o.wave=Math.max(0,o.wave-dt);o.wait=Math.max(0,o.wait-dt);
  if(!o.wait)o.face=null;
  for(const p of people){
    if(p===o||p.away||p.y>2||Math.abs(p.x-o.x)>7||Math.abs(p.z-o.z)>7)continue;
    const q=predict(o,p),n=dist(o,q);
    if(n<d){d=n;close=p;point=q;}
  }
  let goal=routeByDoor(o,o.loop[o.target],doors),len=dist(o,goal);
  if(len<.196&&!goal.escaping){
    o.target=(o.target+1)%o.loop.length;goal=routeByDoor(o,o.loop[o.target],doors);len=dist(o,goal);
    if(o.target%6===0)o.wait=Math.max(o.wait,.727);
  }
  const away=d<(close?.neighbor?.721:1.054),stopped=o.wait>0||close&&!close.neighbor&&dist(close,o)<1.817&&Math.hypot(close.vx||0,close.vz||0)<.15;
  let angle=bearing(o,goal),pace=goal.escaping?1.994:stopped?0:o.speed;
  if(away&&!goal.escaping){
    const ref=dist(o,point)<.514?close:point;
    const a=bearing(ref,o),tangent=angle+Math.PI*.5;
    const sign=Math.cos(a-tangent)>=0?1:-1;
    // A head-on walker must leave the lane, not retreat along it.
    angle=tangent+(sign<0?Math.PI:0)+clamp(wrap(a-tangent-(sign<0?Math.PI:0)),-.595,.595);
    pace=2.774;
  }
  const x=o.x,z=o.z;
  if(pace){
    const lenStep=away?pace*dt:Math.min(pace*dt,len);
    // Obstacles can be parked cars, door leaves, props or an approaching
    // player. Test the next foothold rather than moving through them.
    const options=away?[0,.683,-.683,Math.PI]:[0,.682,-.682,1.336,-1.336];
    for(const turn of options){
      const yaw=angle+turn,next={x:x+Math.sin(yaw)*lenStep,z:z-Math.cos(yaw)*lenStep,y:o.y};
      if(!safe(next,goal.door?.id)||goal.door&&!clearsPanel(goal.door,o,next,.273))continue;
      if(close&&dist(next,close)<.746&&dist(o,close)>dist(next,close))continue;
      o.x=next.x;o.z=next.z;angle=yaw;break;
    }
  }
  o.vx=(o.x-x)/dt;o.vz=(o.z-z)/dt;
  const inc=Math.hypot(o.x-x,o.z-z);
  o.walk=damp(o.walk,clamp(inc/dt*.613),19,dt);o.phase=(o.phase+inc*4.633)%(2*Math.PI);
  const watching=o.face&&people.find(p=>p.id===o.face)||stopped&&close;
  o.yaw=wrap(o.yaw+wrap((watching?bearing(o,watching):angle)-o.yaw)*clamp(dt*8.733));
}

export const packResident=o=>[o.i,Math.round(o.x*100),Math.round(o.z*100),Math.round(o.yaw*100),Math.round(o.phase*100),Math.round(o.walk*100),Math.round(o.wave*100)];
export function followResident(o,data,dt){
  const weight=!o.active||Math.abs(o.x-data[1]/100)+Math.abs(o.z-data[2]/100)>2?1:1-Math.exp(-19*dt);
  o.x=mix(o.x,data[1]/100,weight);o.z=mix(o.z,data[2]/100,weight);
  o.yaw=wrap(o.yaw+wrap(data[3]/100-o.yaw)*weight);
  o.phase+=wrap(data[4]/100-o.phase)*weight;
  o.walk=mix(o.walk,data[5]/100,weight);o.wave=data[6]/100;
  o.active=true;
}
