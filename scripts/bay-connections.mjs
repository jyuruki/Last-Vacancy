// Geometry and timetable checks without rendering or a save. A real generated
// station is used for every departure. The rider is sampled directly on the
// path for this sweep. Full movement and live train doors are browser checks.
import process from 'node:process';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {fixture,prepareMetro} from '../tests/support/bay-site.mjs';
import {createLine} from '../src/metro-rail.js';
import {RailGuide,route} from '../src/bay/rail-guide.js';
import {gatePoint,boarding} from '../src/bay/rail-walk.js';
import {trackSignal} from '../src/bay/dispatch.js';

await prepareMetro();
const seeds=process.argv.slice(2);
if(!seeds.length)seeds.push('6789123','283376046');
let pairs=0,transfers=0,doors=0,paths=0,finds=0,marks=0,under=0,steps=0;
const problems=[];
for(const seed of seeds){
  const clean=[],find=(reason,...context)=>problems.push([seed,reason,...context]);
  const {n,site,run,local:m}=fixture({after:f=>clean.push(f)},'TerminalZero',true,seed);
  const {stations}=n.metroPlan;
  const lines=n.metroPlan.lines.map(l=>createLine(l,n.spawn));
  const svc=m.metro={lines,clock:0,near:[],dispose(){}};
  site.root=new Group();
  const g=new RailGuide(run),p=m.position;
  site.travel={guide:g,dispose(){}};
  const at=(position)=>{
    p.copy(position);svc.clock+=.1;
    site.room=n.roomAt(p)||site.room;
    g.walkStep();
  };
  try{
    for(const station of stations)for(const to of stations){
      if(station===to)continue;
      pairs++;
      const legs=route(lines,station.id,to.id);
      if(!legs?.length){find('no service',station.id,to.id);continue;}
      let previous=n.rooms[station.hallRoom].center;
      const dest=legs.at(-1).stop;
      g.pin(dest);
      for(const [idx,leg] of legs.entries()){
        if(idx)transfers++;
        at(previous);
        if(g.leg?.platform!==leg.platform){
          find('platform',station.id,to.id,idx,g.leg?.platform,leg.platform);break;
        }
        const step=g.step,walk=g.walk;
        if(!step||!walk.path||!walk.paint?.visible){
          find('no walking leg',station.id,to.id,idx,site.room?.name);break;
        }
        const minY=walk.path.reduce((a,b)=>Math.min(a,b.y),Infinity);
        if(minY<Math.min(p.y,walk.goal.y)-3)under++;
        const path=walk.path,goal=walk.goal;
        paths++;
        let early=0;
        for(let j=1;j<path.length;j++){
          const a=path[j-1],b=path[j],d=a.distanceTo(b),frames=Math.ceil(d/.63);
          for(let k=1;k<=frames;k++){
            at(a.clone().lerp(b,k/frames));steps++;
            if(walk.paint.visible){
              marks++;
              assert.ok(walk.paint.geometry.drawRange.count<=144);
            }
            if(g.board?.beside)early++;
          }
        }
        if(!g.board?.beside||p.distanceTo(goal)>.05||!early)find('arrival',station.id,to.id,idx,g.onFoot());
        previous=gatePoint(leg.line,leg.stop,leg.face,3,-1);
      }
    }
    for(const l of lines)for(const [i,s] of l.stops.entries()){
      const station=stations.find(a=>a.id===s.stationId);
      const from=n.rooms[station.hallRoom].center;
      for(const face of [1,-1])for(let k=0;k<8;k++)for(const side of [-1,1]){
        const goal=gatePoint(l,s,face,k,side);
        const path=n.physics.path(from,goal);
        if(path.at(-1)?.distanceTo(goal)>.06||!path.length||!n.physics.canMove(goal.x,goal.z,goal.y,.32,1.76)){
          find('screen',s.name,l.name,face,k,side);continue;
        }
        assert.ok(boarding(svc,{line:l,from:i,face},goal).beside);
        doors++;
      }
    }
    for(const item of n.interactables.filter(i=>['power','quest','perk'].includes(i.type))){
      for(const line of lines){
        const stop=line.stops.find(s=>s.stationId===n.rooms[item.roomId].stationId);if(!stop)continue;
        for(const face of [-1,1]){
          trackSignal(run,item);
          at(gatePoint(line,stop,face,1,1));
          if(g.leg||!g.walk.path||g.walk.path.at(-1).distanceTo(item.approach||item.pos)>.05)
            find('item',item.id,line.name,face,site.room?.name);
          else finds++;
        }
      }
    }
    console.log({seed,pairs,transfers,doors,paths,finds,marks,under,steps,errors:problems.length});
  }finally{for(const fn of clean)fn();}
}
if(problems.length){console.error(JSON.stringify(problems.slice(0,20)));process.exitCode=1;}
