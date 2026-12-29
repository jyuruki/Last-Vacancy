import {residences} from '../../src/bay/geography.js';
import {dist,bearing,range,clamp} from '../../src/bay/math.js';
import {kitchen,patronSpot} from '../../src/bay/pizza-plan.js';
import {droneAt,startDelivery,takePilot,dropReady,deliver,flightStep,returnHome,hover,cleanStick,speed} from '../../src/bay/drone-flight.js';

// Use the same path in a pure node test and against the live town's colliders.
export function airways(world=null){
 const result={count:0,failed:[],maxFlight:0,maxReturn:0,bumps:0};
 for(const hz of [30,60])for(const pad of kitchen.pads)for(const [home] of residences.entries()){
   const dt=1/hz,goal=patronSpot(home),p=droneAt(pad.index),order={id:'test',home},actor={...pad,id:'chef',space:'town'};
   const fail=why=>result.failed.push({home,hz,pad:pad.index,why,x:p.x,y:p.y,z:p.z,d:dist(p,goal),state:p.state});
   startDelivery(p,order);
   if(!takePilot(p,actor).ok){fail('claim');continue;}
   const approach={...goal,z:goal.z+goal.front*1.062};
   let airborne=0,returning=0,paused=false,bump=false;
   for(;airborne<28&&!dropReady(p);airborne+=dt){
     const d=dist(p,approach),lift=clamp(((d>3.2?18.76:1.9)-p.y)*.67,-1,1);
     const u=cleanStick({yaw:bearing(p,approach),y:clamp(d*.91),rise:lift,boost:d>20.5});
     flightStep(p,u,dt,world);
     if(p.bumped&&!bump){result.bumps++;bump=true;}
     if(!paused&&p.dist>23){
       paused=true;hover(p);const location={...p};
       for(let t=0;t<hz;t++)flightStep(p,u,dt,world);
       if(range(location,p)!==0||speed(p)!==0||p.order!==order.id||!takePilot(p,actor).ok){fail('pause');break;}
     }
   }
   if(!deliver(p,actor.id).ok){fail('delivery');continue;}
   while(p.t<1.297)flightStep(p,null,dt,world);
   if(dist(p,goal)>1.13||Math.abs(p.y-1.59)>.03)fail('handover');
   returnHome(p);
   for(;returning<18&&p.state!=='rest';returning+=dt)flightStep(p,null,dt,world);
   if(range(p,pad)>.006||p.state!=='rest'||p.order||p.pilot){fail('return');continue;}
   result.maxFlight=Math.max(airborne,result.maxFlight);result.maxReturn=Math.max(returning,result.maxReturn);result.count++;
 }
 return result;
}