import {fixture,prepareMetro} from '../tests/support/bay-site.mjs';
import {venues} from '../tests/support/bay-horde.mjs';
import {meetCrew} from '../src/bay/field-arrival.js';
import {dist} from '../src/bay/math.js';

await prepareMetro();
const count=Number(process.argv[2]||3),start=Number(process.argv[3]||6789123);
let failures=0;
for(const venue of venues){
  const stats={calls:0,beside:0,shared:0,danger:0,failed:0};
  const times=[];
  for(let i=0;i<count;i++){
    const seed=String(start+i),dispose=[];
    const {n,local,open}=fixture({after:f=>dispose.push(f)},venue,true,seed);
    try{
      open();
      const w={
        ground:(x,z,y)=>n.groundY(x,z,y,.45),
        safe:p=>n.canMove(p.x,p.z,p.y,.32,1.76)&&Number.isFinite(n.groundY(p.x,p.z,p.y)),
        sight:(a,b)=>{const v=b.clone().sub(a),r=v.length();return r<.001?1:n.raycastDistance(a,v.normalize(),r)/r;}
      };
      const d={alive:[],fields:[]},run={director:d,world:n,w,time:1,site:{travel:{}}};
      const origins=[n.spawn,...n.rooms.filter(r=>r.opened).map(r=>r.center),...n.interactables.filter(r=>r.forward&&r.stationPosition).map(r=>r.stationPosition.clone().addScaledVector(r.forward,1.35))];
      const stride=Math.max(1,Math.floor(origins.length/54));
      for(let j=0;j<origins.length;j+=stride){
        const p=origins[j].clone();
        p.y=w.ground(p.x,p.z,p.y);
        if(!Number.isFinite(p.y)||!w.safe(p))continue;
        local.position.copy(p);
        d.fields=[];d.alive=[];
        for(let k=0;k<2;k++){
          const t=performance.now(),q=meetCrew(run,[local],'newcomer');times.push(performance.now()-t);
          stats.calls++;
          if(!w.safe(q)||dist(q,p)>3.51||Math.abs(q.y-p.y)>1.27){
            if(stats.failed<2)console.log('isolated',venue,seed,p.toArray(),q);
            stats.failed++;failures++;
          }else if(dist(q,p)<.83)stats.shared++;else stats.beside++;
          if(k&&dist(d.fields[0].position,q)<1.03)stats.danger++;
          d.fields=[{position:q,radius:1,kind:'infected'}];d.alive=[{type:'walker',position:q}];
        }
      }
    }finally{dispose.forEach(f=>f());}
  }
  times.sort((a,b)=>a-b);
  console.log(venue,JSON.stringify(stats),'p95 on this computer',times[Math.floor(times.length*.95)]?.toFixed(3),'ms');
}
if(failures)process.exitCode=1;
