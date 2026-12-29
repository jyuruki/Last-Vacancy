import {fixture,prepareMetro} from '../tests/support/bay-site.mjs';
import {venues} from '../tests/support/bay-horde.mjs';
import {entryPose,entryMove,clearDepth} from '../src/bay/field-entry.js';
import {inFrame} from '../src/bay/space.js';
import {wrap} from '../src/bay/math.js';

const count=Number(process.argv[2]||12),start=Number(process.argv[3]||6789123);
let failures=0;
await prepareMetro();
for(const venue of venues){
  let rotated=0,moved=0,ok=0;
  for(let i=0;i<count;i++){
    const seed=String(start+i),dispose=[];
    const {n}=fixture({after:fn=>dispose.push(fn)},venue,true,seed);
    try{
      const pose=entryPose(n);
      if(!pose)throw Error('No approach');
      if(Math.abs(wrap(pose.yaw+n.spawnYaw))>.01)rotated++;
      if(n.spawn.distanceTo(pose)>.05)moved++;
      const door={...pose,dir:pose.yaw+Math.PI,width:2.146};
      for(const step of [.046,.103]){
        const dx=step*Math.sin(pose.yaw),dz=-step*Math.cos(pose.yaw);
        let p=pose;
        for(let j=0;j<60&&inFrame(door,p).z<clearDepth;j++)p=entryMove(n,door,p,dx,dz);
        if(inFrame(door,p).z<clearDepth)throw Error('Forward blocked at '+inFrame(door,p).z);
        for(let j=0;j<60&&inFrame(door,p).z>=0;j++)p=entryMove(n,door,p,-dx,-dz);
        if(inFrame(door,p).z>=0)throw Error('Step back blocked at '+inFrame(door,p).z);
      }
      ok++;
    }catch(e){failures++;console.log('Failed',venue,seed,e.message);}
    finally{dispose.forEach(fn=>fn());}
  }
  console.log(venue,{count,ok,rotated,moved});
}
if(failures)process.exitCode=1;
