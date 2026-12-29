import {approach,clamp,damp,dist,hitCircleBox,mix,wrap} from './math.js';
import {seatPoint,shellPoint,doorPoint} from './car-fit.js';
import {bank,roadAt,townBounds} from './geography.js';

// Metres, seconds and radians. Each shell is swept as a capsule made of three
// overlapping discs. Keep the same wheelbase, seat and handle data for the rig.
export const models={
  finch:{name:'Finch',style:'Scooter',cost:210,top:34.5,accel:4.78,brake:7.8,axle:1.31,width:.598,length:1.862,height:1.23,
    wheel:.237,turn:.526,grip:9.4,seats:1,hip:0,ahead:-.188,lift:.316,gears:[1]},
  pippin:{name:'Pippin',style:'Town car',cost:590,top:56.5,accel:6.38,brake:10.45,axle:2.323,width:1.652,length:3.638,height:1.724,
    wheel:.309,turn:.585,grip:11.1,seats:2,hip:.369,ahead:-.146,lift:.137,gears:[.336,.613,.832,1]},
  breaker:{name:'Breaker',style:'Open roadster',cost:960,top:75.6,accel:8.28,brake:11.95,axle:2.592,width:1.798,length:4.262,height:1.394,
    wheel:.331,turn:.541,grip:9.95,seats:2,hip:.39,ahead:-.316,lift:.047,gears:[.284,.465,.65,.826,1]}
};
export const paints=[
  ['Clementine','#ec7829'],['Harbour blue','#377ac1'],['Cherry','#b83341'],['Sea glass','#5ec4ac'],['Butter','#f1cc6c'],
  ['Ink','#303946'],['Orchid','#9c6bc2'],['Dune','#dbba97'],['Petal','#ea9aa7'],['Pine','#296e60']
];
export const rims=['Moon disc','Sunburst','Wire'];
const east=Math.PI/2;
export const loaners=[
  ['finch',25.737,24.43,Math.PI+.939,0,0],['finch',25.737,27.36,Math.PI+.939,3,1],['finch',25.737,30.28,Math.PI+.939,4,2],
  ['pippin',4.13,11.82,east,4,0],['pippin',-45.35,11.82,east,9,1],
  ['breaker',-10.754,11.82,east,2,2],['breaker',37.762,11.82,east,1,1]
];
export const garageBay={x:10.9,y:0,z:-.23,yaw:Math.PI};
export function car(id,type,pose,paint=0,rim=0){
  if(!Object.hasOwn(models,type))throw Error('Unknown vehicle');
  const c={id,type,paint,rim,driver:'',rider:'',serial:0,traffic:false};
  return park(c,pose);
}
export function park(c,pose){
  Object.assign(c,{x:pose.x,y:pose.y||0,z:pose.z,yaw:pose.yaw,v:0,slip:0,steer:0,turn:0,gear:1,shift:0,braking:false,delta:0,
    roll:0,pitch:0,lean:0,rev:0,lift:0,section:'',ack:-1,repeat:0,bump:0,spin:0,slide:false,serial:c.serial+1});
  surface(c);
  return c;
}
export function seatPos(c,index=0){
  return shellPoint(c,seatPoint(models[c.type],index));
}
export function handlePos(c,side){
  const m=models[c.type];
  return shellPoint(c,m.seats===1?{x:side*.284,y:.856,z:.317}:doorPoint(m,side));
}
export const parked=c=>Math.abs(c.v)<.24&&Math.abs(c.slip)<.22;
export const inTown=(x,z,r=0)=>x>=townBounds[0]+r&&x<=townBounds[1]-r&&z>=townBounds[2]+r&&z<=townBounds[3]-r;
const outside=(x,z)=>x>122||z>121;

export function surface(c){
  if(!outside(c.x,c.z)){
    c.section='';c.pitch=0;c.roll=0;c.y=.026;
    return;
  }
  const q=roadAt(c,c.y,c.section);
  if(!q||q.d>7.15)return;
  c.section=q.seg.name;c.y=q.y+.031;
  const s=q.seg,forward=Math.sin(c.yaw)*s.dx-Math.cos(c.yaw)*s.dz;
  const side=Math.cos(c.yaw)*s.dx+Math.sin(c.yaw)*s.dz;
  const rise=(s.b.y-s.a.y)/s.length,k=bank(s);
  c.pitch=Math.atan(forward*rise+side*k);
  c.roll=Math.atan(side*rise-forward*k);
}
// Disc separation from the closest point along the other vehicle's centreline.
function pushCar(p,r,o,m){
  const dx=p.x-o.x,dz=p.z-o.z,x=Math.sin(o.yaw),z=-Math.cos(o.yaw);
  const reach=(m.length-m.width)/2,u=clamp(dx*x+dz*z,-reach,reach);
  const rx=dx-x*u,rz=dz-z*u,min=r+m.width*.5,l2=rx*rx+rz*rz;
  if(l2>=min*min)return;
  const l=Math.sqrt(l2);
  if(l<.00001){p.x-=min*z;p.z+=min*x;}
  else {p.x+=rx*(min/l-1);p.z+=rz*(min/l-1);}
}
function constrain(p,r,y,section){
  if(inTown(p.x,p.z,r))return;
  if(outside(p.x,p.z)){
    const q=roadAt(p,y,section);
    if(q&&q.d<12&&Math.abs(q.y-y)<1.73){
      const max=6.728-r;
      if(q.d>max){
        p.x=mix(q.x,p.x,max/q.d);p.z=mix(q.z,p.z,max/q.d);
      }
      return;
    }
  }
  p.x=clamp(p.x,townBounds[0]+r,townBounds[1]-r);p.z=clamp(p.z,townBounds[2]+r,townBounds[3]-r);
}
function obstacles(c,env,m){
  let list=null;
  if(env?.world&&c.x<128&&c.z<127){
    const headroom=c.driver&&m.seats===1?Math.max(m.height,1.862):m.height;
    list=env.world.nearby(c.x,c.z,m.length*.5+.58).filter(b=>
      !b.pass&&!b.disabled&&!b.vehicle&&(!b.carDoor||b.owner!==c.id)&&b.y-b.h*.5<c.y+headroom&&b.y+b.h*.5>c.y+.214);
    // A narrow scooter fits through a pedestrian door, but it belongs outside.
    for(const d of env.world.doors){
      if(Math.abs(d.x-c.x)>4.6||Math.abs(d.z-c.z)>4.6||d.y>c.y+1.6)continue;
      list.push({x:d.x,z:d.z,w:Math.abs(Math.cos(d.dir))*d.width+.18,d:Math.abs(Math.sin(d.dir))*d.width+.18});
    }
  }
  const cars=env?.cars?.filter(o=>!o.storage&&o!==c&&o.id!==c.id&&Math.abs(o.x-c.x)<5.98&&Math.abs(o.z-c.z)<5.98&&Math.abs(o.y-c.y)<1.7);
  if(!list&&env?.world?.moving&&cars?.some(o=>o.steps&&Object.keys(o.steps).length)){
    list=env.world.moving.filter(b=>b.carDoor&&b.owner!==c.id&&Math.abs(c.y-b.y)<1.92&&!b.removed);
  }
  return {list,cars};
}
function resolve(c,m,obs,pad=0){
  const sx=Math.sin(c.yaw),sz=-Math.cos(c.yaw),radius=m.width*.49+pad,reach=(m.length-m.width)*.5;
  let hit=0;
  for(let i=-1;i<=1;i++){
    const x=c.x+sx*reach*i,z=c.z+sz*reach*i,p={x,z};
    if(obs.list)for(const b of obs.list)hitCircleBox(p,radius,b);
    if(obs.cars)for(const o of obs.cars)pushCar(p,radius,o,models[o.type]);
    constrain(p,radius,c.y,c.section);
    const dx=p.x-x,dz=p.z-z;
    if(dx*dx+dz*dz<1e-12)continue;
    const l=Math.hypot(dx,dz),along=(dx*sx+dz*sz)/l,right=(dz*sx-dx*sz)/l;
    c.x+=dx;c.z+=dz;
    // Remove the inward component only. Preserve motion along a wall and
    // shed a little speed on scrape. No damage or fast pinball impulses.
    const approach=c.v*along+c.slip*right;
    if(approach<0){
      hit=Math.max(hit,-approach);
      c.v-=approach*along*1.026;c.slip-=approach*right*.95;
      c.slip=clamp(c.slip,-3.7,3.7);
      if(approach< -2.13)c.v*=.912;
    }
  }
  return hit;
}
export function canPark(c,pose,env,pad=.108){
  const t=park({...c},pose),m=models[c.type],obs=obstacles(t,env,m);
  resolve(t,m,obs,pad);
  if(dist(t,pose)>.006||Math.abs(t.y-(pose.y||0))>1)return false;
  if(env?.people)for(const p of env.people){
    if(Math.abs(t.y-p.y)>1.7||p.id&&[c.driver,c.rider].includes(p.id))continue;
    const q={x:p.x,z:p.z};pushCar(q,.437+pad,t,m);
    if(dist(p,q)>.001)return false;
  }
  return true;
}
export const stopInput=Object.freeze({gas:0,steer:0,brake:1,reverse:false,slide:false});
export function cleanInput(i){
  return {steer:clamp(Number(i?.steer)||0,-1,1),gas:clamp(Number(i?.gas)||0),brake:clamp(Number(i?.brake)||0),reverse:i?.reverse===true,slide:i?.slide===true};
}
// A fixed-step bicycle model with speed-sensitive steering. Heading and tyre
// velocity are separate so the rear can swing out, then find traction again.
export function stepCar(c,u,dt,env){
  const m=models[c.type],scooter=c.type==='finch',top=m.top/3.6,speed=Math.abs(c.v),ratio=clamp(speed/top);
  const direction=u.reverse?-1:1,limit=u.reverse?(scooter?2.65:4.8):top;
  const brake=direction*c.v<-.134&&u.gas>.03?1:u.brake;
  const pedal=brake>.13?0:u.gas;
  const slip=u.slide&&speed>3.25;
  const previous=c.v;
  c.braking=brake>.09||slip;c.slide=slip;c.shift=Math.max(0,c.shift-dt);
  const oldGear=c.gear;
  if(u.reverse&&c.v<.2)c.gear=-1;
  else if(c.v>=-.2){
    c.gear=Math.max(1,c.gear);
    if(c.gear<m.gears.length&&ratio>m.gears[c.gear-1])c.gear++;
    else if(c.gear>1&&ratio<m.gears[c.gear-2]-.056)c.gear--;
  }
  if(c.gear!==oldGear)c.shift=.131;
  c.rev=damp(c.rev,.153+.746*ratio/(m.gears[Math.max(0,c.gear-1)]||1)+pedal*.066,13,dt);
  if(pedal>0){
    const force=m.accel*(1-.415*ratio**1.8)*(c.shift>0?.315:1)*(u.reverse?.626:1);
    c.v=approach(c.v,limit*direction,force*pedal*dt);
  }
  const loss=(1-pedal)*(.79+ratio*1.188)+brake*m.brake+(slip?2.8:0);
  c.v=approach(c.v,0,loss*dt);
  if(speed>.32||pedal>.05)c.v-=Math.sin(c.pitch)*dt*3.76;
  c.v=clamp(c.v,-4.94,top*1.005);
  const steerTarget=u.steer*(.65+.35*Math.abs(u.steer));
  c.steer=damp(c.steer,steerTarget,scooter?14.6:11.71,dt);
  const wheelTurn=Math.tan(m.turn*c.steer)*c.v/m.axle;
  const grip=m.grip*(slip?1.58:brake>.3?1.09:1);
  const cap=Math.min(scooter?2.13:1.782,grip/Math.max(speed,1));
  // Avoid a large digital dead zone near centre at speed, especially on the
  // Breaker. A small tilt should let us follow a long bend without twitching.
  const yawRate=Math.sign(wheelTurn)*Math.min(Math.abs(wheelTurn),cap*Math.abs(c.steer)**.78);
  c.turn=damp(c.turn,yawRate,slip?6.8:12.2,dt);
  if(speed<.15)c.turn=0;
  c.slip=damp(c.slip,-c.turn*c.v*(slip?.397:scooter?.061:.099),slip?4.95:9.85,dt);
  c.lean=damp(c.lean,-clamp(c.turn*c.v*.052,-.492,.492)*(scooter?1:-.142),7.05,dt);
  c.delta=damp(c.delta,clamp((c.v-previous)/dt,-14,10),7.6,dt);
  c.lift=damp(c.lift,-.023*Math.abs(c.delta)/12+Math.sin(c.spin*.639)*ratio*.007,7,dt);
  c.spin=(c.spin+c.v*dt/m.wheel)%(Math.PI*2);
  const obs=obstacles(c,env,m);
  const steps=Math.max(1,Math.ceil((Math.hypot(c.v,c.slip)+Math.abs(c.turn)*m.length*.5)*dt/.116));
  c.bump=0;
  for(let i=0;i<steps;i++){
    const t=dt/steps;
    c.yaw=wrap(c.yaw+c.turn*t);
    const sx=Math.sin(c.yaw),cx=Math.cos(c.yaw);
    c.x+=(sx*c.v+cx*c.slip)*t;c.z+=(-cx*c.v+sx*c.slip)*t;
    c.bump=Math.max(c.bump,resolve(c,m,obs));
    if(c.bump>0)resolve(c,m,obs);
  }
  if(c.bump>2.1)c.delta=-11;
  surface(c);
  return c;
}
