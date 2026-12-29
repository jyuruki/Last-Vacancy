import {fixture,prepareMetro} from '../tests/support/bay-site.mjs';
import {venues} from '../tests/support/bay-horde.mjs';
import {projectFrag,launchFrag,advanceFrag} from '../src/bay/frag-flight.js';
import {rayFor} from '../src/bay/arsenal.js';

const count=Number(process.argv[2]||2),start=Number(process.argv[3]||6789123);
await prepareMetro();
let failed=0;
for(const venue of venues){
  const stats={throws:0,wall:0,drop:0,floor:0,errors:0,rest:0};
  const times=[],fast=[],miss=[];
  for(let i=0;i<count;i++){
    const remove=[];
    const {n}=fixture({after:f=>remove.push(f)},venue,true,String(start+i));
    try{
      const angle=-n.spawnYaw;
      for(let k=0;k<10;k++)for(const pitch of [-1.05,-.4,-.027,.425,1.018]){
        const ray=rayFor({...n.spawn,yaw:angle+k*Math.PI/5,pitch,eye:1.54});
        const at=performance.now(),guide=projectFrag(n,ray),mid=performance.now(),light=projectFrag(n,ray,1/20);
        times.push(mid-at);fast.push(performance.now()-mid);miss.push(light.end.distanceTo(guide.end));
        const o=launchFrag(n,ray);
        let wall=false,floor=false;
        for(let j=0;j<146;j++)advanceFrag(n,o,1/60,(p,s,normal)=>{if(normal.y>.71)floor=true;else wall=true;});
        stats.throws++;
        if(!o.p.toArray().every(Number.isFinite)||o.p.distanceTo(guide.end)>.00001||o.ttl>0){failed++;stats.errors++;}
        if(wall)stats.wall++;if(floor)stats.floor++;if(o.rest)stats.rest++;
        if(o.p.y<n.spawn.y-18)stats.drop++;
      }
    }finally{remove.forEach(f=>f());}
  }
  const p95=ar=>ar.sort((a,b)=>a-b)[Math.floor(ar.length*.95)].toFixed(2);
  console.log(venue,JSON.stringify(stats),'p95',p95(times),'ms','coarse',p95(fast),'ms','drift',p95(miss),'m, max',miss.at(-1).toFixed(2));
}
if(failed)process.exitCode=1;