import {CatmullRomCurve3,Vector3} from 'three';
import {approach,bearing,clamp,dist,wrap} from './math.js';
import {car,models,canPark} from './driving.js';

// Clockwise routes keep through traffic on the inside of each block. Cars
// look ahead for the real players and other road users before advancing.
const loops=[
  [-105,-63,-69,-27],[-63,-21,-69,15],[21,69,-69,-27],[69,105,-27,61],[-21,21,61,99],[21,69,15,61],[-105,-63,15,99]
];
function lane([a,b,c,d]){
  const x=a+1.69,X=b-1.69,z=c+1.69,Z=d-1.69,r=6,D=.243*r;
  const pts=[[x+r,z],[X-r,z],[X-D,z+D],[X,z+r],[X,Z-r],[X-D,Z-D],[X-r,Z],[x+r,Z],[x+D,Z-D],[x,Z-r],[x,z+r],[x+D,z+D]];
  const path=new CatmullRomCurve3(pts.map(([h,v])=>new Vector3(h,0,v)),true,'catmullrom',.223);
  return path.getSpacedPoints(Math.ceil(path.getLength()/.65));
}
export function traffic(){
  return loops.map((rect,i)=>{
    const path=lane(rect),start=Math.floor(path.length*(i*.249+.09)%path.length);
    const at=path[start],b=path[(start+1)%path.length],p={x:at.x,z:at.z,yaw:bearing(at,b)};
    const c=car('localCar'+i,i%4===2?'breaker':'pippin',p,[5,0,9,2,6,7,1][i],i%3);
    c.traffic=true;
    return {c,at:start,path,pace:5.04+i%3*.771,wait:0,delay:0,index:i};
  });
}
function testPoint(loop,r){
  const a=loop.path,n=a.length-1,f=(loop.at+r/.65)%n,i=Math.floor(f),t=f-i,p=a[i],q=a[i+1];
  return {x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t,yaw:bearing(p,q),y:.026};
}
// Follow the lane through a turn. A stationary person on the pavement
// shouldn't stall a whole street, but a running player can enter the lane
// before this car comes to a stop. Include their velocity in the sweep.
export function crossing(loop,p){
  const {c}=loop;
  if(p.away||p.y>2.4||dist(c,p)>17)return false;
  const m=models[c.type],margin=p.held?.startsWith('ride')?1.721:.872;
  const ahead=m.length*.5+1.32+c.v*.263+c.v*c.v/15.6;
  for(const t of [0,.27,.55,.82,1]){
    const v=testPoint(loop,ahead*t),sec=Math.max(0,(ahead*t-m.length*.45)/Math.max(c.v,2.41));
    const dx=p.x-v.x+(p.vx||0)*Math.min(sec,.85),dz=p.z-v.z+(p.vz||0)*Math.min(sec,.85);
    const radius=m.width*.5+margin;
    if(dx*dx+dz*dz<radius*radius)return true;
  }
  return false;
}
export function driveTraffic(loop,dt,env,clock,course){
  const {c,pace,index}=loop;
  const hour=clock%2160/90,night=hour<6||hour>=20.75;
  if(index>1&&night&&!env.people.some(p=>dist(c,p)<53)){c.storage=true;c.v=0;return;}
  if(c.storage){
    if(env.people.some(p=>dist(c,p)<43)||!canPark(c,c,env))return;
    c.storage=false;
  }
  loop.delay-=dt;
  if(loop.delay<=0){
    loop.delay=.124;
    let target=pace*(night?.827:1);
    const ahead=testPoint(loop,6.21),angle=wrap(ahead.yaw-c.yaw);
    if(Math.abs(angle)>.483)target*=.712;
    c.steer=clamp(angle*.983,-1,1);
    if(env.people.some(p=>crossing(loop,p))||env.walkers?.some(p=>crossing(loop,p)))target=0;
    if(course){
      const lane=p=>Math.abs(p.z-15)<5.7&&p.x>-27||Math.abs(p.x+21)<5.74&&p.z>9;
      if(!lane(c)&&lane(ahead))target=0;
    }
    for(const o of env.cars){
      if(c===o||o.storage||dist(o,c)>16.54||o.y>2)continue;
      if(dist(o,ahead)<3.43||dist(o,testPoint(loop,3.48))<3.185)target=0;
    }
    loop.speed=target;
  }
  c.braking=c.v>loop.speed+.12;c.v=approach(c.v,loop.speed,dt*(c.braking?8.66:2.65));
  if(c.v<.1){
    loop.wait+=dt;
    if(loop.wait>9.6&&!env.people.some(p=>dist(c,p)<50)){
      const dest=testPoint(loop,23);
      if(canPark(c,dest,env)&&!env.people.some(p=>dist(p,dest)<37)){
        loop.at=(loop.at+23/.65)%(loop.path.length-1);Object.assign(c,dest);loop.wait=0;
      }
    }
    return;
  }
  loop.wait=0;
  const p=testPoint(loop,dt*c.v);
  if(!canPark(c,p,env,.057)||env.walkers?.some(w=>dist(w,c)<4&&crossing(loop,w))){c.v=0;loop.speed=0;return;}
  loop.at=(loop.at+dt*c.v/.65)%(loop.path.length-1);
  c.spin=(c.spin+dt*c.v/models[c.type].wheel)%6.283;
  Object.assign(c,p);
}
