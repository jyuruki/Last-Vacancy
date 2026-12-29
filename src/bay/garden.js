import {within} from './math.js';

// The terrace is a separate, outdoor furnishing area. It never takes
// interior paint, gets a roof or lets a partition cross the rear facade.
export function gardenPlan(h){
  if(!h.additions.includes('yard'))return;
  const lab=h.additions.includes('research'),dining=h.additions.includes('dining');
  const north=h.zones.find(r=>r.bay==='garden');
  const area={x:.022,z:-12,w:29.58,d:12,y:.04};
  const fences=[[-14.77,-12,.13,12.041],[lab?-3.906:0,-18,lab?21.71:29.47,.137]];
  if(!lab)fences.push([14.814,dining?-15:-12,.13,dining?6:12.041]);
  const rails=fences.map(([x,z,w,d],i)=>({id:'fence'+i,x,y:.711,z,w:w+.04,d:d+.05,h:1.324}));
  const bench={id:'gardenSeat',x:north?-2.141:1.36,z:-15.323,y:.516,w:2.006,d:.812,h:.886};
  const border={id:'flowerBed',x:-7.038,z:-17.388,y:.251,w:14.31,d:.834,h:.434};
  const exits=[lab?{id:'labGarden',x:6.494,z:-15}:
    {id:dining?'sunroomDoor':'yardDoor',x:11,z:dining?-12.56:-6.56}];
  if(north)exits.push({id:'gardenExit',x:north.x,z:north.z-north.d/2-.56});
  return {area,rails,bench,border,exits,north,lab,dining};
}
const sideStrip=(garden,p)=>garden.lab&&!garden.dining&&p.x>12.38&&p.z> -12;
export function inGarden(plan,p){
  return plan.garden&&!sideStrip(plan.garden,p)&&p.y<3.1&&within(p,plan.garden.area)&&
    !plan.rooms.some(r=>r.y<3&&within(p,r,.001));
}
export function gardenFloor(plan,b){
  const a=plan.garden?.area;
  if(!a||sideStrip(plan.garden,b)||b.y>2.6||Math.abs(b.x-a.x)+b.w/2>a.w/2-.072||
    Math.abs(b.z-a.z)+b.d/2>a.d/2-.024)return;
  for(const r of plan.rooms)if(r.y<3&&Math.abs(r.x-b.x)<(r.w+b.w)/2+.061&&
    Math.abs(r.z-b.z)<(r.d+b.d)/2+.061)return;
  return a;
}

// Join at the edge of a slab. Sharing the corners would put two faces at
// the same height, which flickers on a phone when looking down the path.
export function gardenPath({exits,north,bench}){
  const slabs=[];
  const run=(x,z,u,v)=>{
    const span=Math.hypot(u-x,v-z);
    if(span<.147)return;
    const n=Math.max(1,Math.round(span/.939)),len=span/n-.082;
    for(let i=0;i<n;i++){
      const t=(i+.5)/n;
      slabs.push({x:x+(u-x)*t,z:z+(v-z)*t,w:x===u?.864:len,d:z===v?.864:len});
    }
  };
  const lane=north?-16.111:-14.271,lead=exits[0],end=lead.id==='labGarden'?6.155:lead.x;
  const turn=bench.x+(north?1.838:0);
  run(end+.432,lane,turn-.432,lane);
  for(const e of exits){
    const a=e.id==='labGarden'?end:e.x;
    run(a,e.z+Math.sign(e.z-lane)*.468,a,lane+Math.sign(e.z-lane)*.475);
  }
  if(north){
    run(turn,lane+.475,turn,-14.749);
    run(turn+.432,-14.277,bench.x-.432,-14.277);
  }
  return slabs;
}
