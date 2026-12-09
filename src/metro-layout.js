import { makeMetroPlan } from './metro-plan.js';
import { geometry, point, cm } from './metro-geometry.js';
import { stationHalls, railTunnels } from './metro-stations.js';
import { city } from './metro-city.js';
import { detailMetroArchitecture } from './metro-detail.js';
import { buildSourceMetroArchitecture } from './metro-source-architecture.js';
import { buildSourceMetroWayside } from './metro-source-wayside.js';
import { addSourceMetroMurals } from './metro-source-murals.js';

function placeFacilities(g,data,legacy,plan) {
  // The original WASM supplies the prices, interactions and station-local art.
  // Physical shuttles replace the previous Terminal Zero teleportation consoles.
  const halls=plan.stations.flatMap(s=>s.halls.map(h=>g.rooms[h.roomId]));
  const fixtures=legacy.stations.filter(s=>s.kind!==1 && !(s.kind===8&&/Transit|Train|RapidService/.test(s.item)));
  const pads=new Map(),start=plan.stations[plan.startingStation].halls[plan.startGallery].roomId;
  function mount(room,index) {
    if(!pads.has(room.id)) {
      const spots=[];
      for(const side of [2,1,3,0]) {
        const xWall=side<2,along=xWall?room.z:room.x,half=xWall?room.hz:room.hx;
        for(let k=along-half+3.2;k<along+half-2.65;k+=4.55) {
          if(room.openings[side].some(([lo,hi])=>k>=lo-1.45&&k<=hi+1.45))continue;
          const x=xWall?room.x+(side===0?-1:1)*(room.hx-.38):k;
          const z=xWall?k:room.z+(side===2?-1:1)*(room.hz-.38);
          const fx=xWall?(side===0?1:-1):0,fz=xWall?0:(side===2?1:-1);
          spots.push({x,z,fx,fz});
        }
      }
      pads.set(room.id,spots);
    }
    return pads.get(room.id)[index];
  }
  const counts=new Map();
  for(let i=0;i<fixtures.length;i++) {
    const source=fixtures[i];
    let rank=source.kind===3 && !data.stations.some(st=>st.kind===3)?halls.findIndex(r=>r.id===start):(source.room+i)%halls.length;
    let room=halls[rank],pad=mount(room,counts.get(room.id)||0);
    for(let j=0;!pad&&j<halls.length;j++) {
      rank=(rank+1)%halls.length;room=halls[rank];pad=mount(room,counts.get(room.id)||0);
    }
    if(!pad)throw new Error('No accessible station fixture mount remains.');
    counts.set(room.id,1+(counts.get(room.id)||0));
    const {x,z,fx,fz}=pad;
    const distance=Math.max(1.55,Math.hypot(source.approach[0]-source.position[0],source.approach[1]-source.position[1])/100);
    data.stations.push({...source,room:room.id,position:cm(point(x,0,z)),forward:[fx,fz,0],yaw:Math.atan2(fz,fx)*180/Math.PI,
      use:cm(point(x,1.12,z)),approach:cm(point(x+fx*distance,1,z+fz*distance))});
    g.block(room,x+.29*fx,z+.29*fz,fx?1:1.8,fx?1.8:1);
  }
}
// Create small per-room visibility graphs. The room chain supplies all stairs,
// shop doors and road junctions. A node next to each rectangular obstacle
// lets the native pursuit code get around it without a dense per-floor grid.
function addInterior(data,r) {
  const obstacles=r.obstacles,margin=.53;
  const loX=r.x-r.hx+.48,hiX=r.x+r.hx-.48,loZ=r.z-r.hz+.48,hiZ=r.z+r.hz-.48;
  const points=[[r.x,r.z],[loX,loZ],[loX,hiZ],[hiX,loZ],[hiX,hiZ]];
  for(const [[lo,low],[hi,high]] of obstacles)for(const x of [lo-margin,hi+margin])for(const z of [low-margin,high+margin])points.push([x,z]);
  const nodes=points.filter(([x,z])=>x>=loX&&x<=hiX&&z>=loZ&&z<=hiZ&&!obstacles.some(([[a,b],[c,d]])=>x>=a-.43&&x<=c+.43&&z>=b-.43&&z<=d+.43));
  const n=nodes.length,next=new Array(n*n).fill(-1),distances=new Array(n*n).fill(1e30);
  function clear(a,b) {
    return !obstacles.some(([lo,hi])=>{
      let entry=0,exit=1;
      for(let i=0;i<2;i++) {
        const d=b[i]-a[i],l=lo[i]-.43,h=hi[i]+.43;
        if(Math.abs(d)<1e-8) { if(a[i]<l||a[i]>h)return false;continue; }
        const t=(l-a[i])/d,u=(h-a[i])/d;
        entry=Math.max(entry,Math.min(t,u));exit=Math.min(exit,Math.max(t,u));
        if(entry>exit)return false;
      }
      return true;
    });
  }
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(clear(nodes[i],nodes[j])) {
    next[i*n+j]=j;distances[i*n+j]=100*Math.hypot(nodes[i][0]-nodes[j][0],nodes[i][1]-nodes[j][1]);
  }
  for(let k=0;k<n;k++)for(let i=0;i<n;i++)for(let j=0;j<n;j++) {
    const d=distances[i*n+k]+distances[k*n+j];
    if(d<distances[i*n+j]) {distances[i*n+j]=d;next[i*n+j]=next[i*n+k];}
  }
  data.interiors.push({room:r.id,origin:cm(r),nodes:nodes.map(([x,z])=>cm(point(x,r.y,z))),distances,next,
    obstacles:obstacles.map(q=>q.map(p=>p.map(v=>v*100))),platforms:[],masses:[],stairs:[],unobstructed:r.kind==='street'&&!obstacles.length});
}
export function upgradeMetroCapture(legacy,worldVersion=3) {
  if(legacy.venue!=='TerminalZero'||legacy.metroPlan)return legacy;
  const plan=makeMetroPlan(legacy);
  const data={...legacy,nativeVersion:'PC 0.38.0 metro',nativeSeed:plan.seed,metroPlan:plan,
    signature:'metro38-'+plan.seed,rooms:[],passages:[],entrances:[],shapes:[],texts:[],lights:[],externalMeshes:[],
    meshes:[],interiors:[],stations:[],openEdges:[],roomOpen:[],trailClosures:[],ziplines:[],facilityPads:[]};
  const g=geometry(data),halls=plan.stations.map(s=>stationHalls(g,s));
  city(g,plan,halls,worldVersion);railTunnels(g,plan);
  // The v39 PC wayside is an 8-facet curved bore with colored rails,
  // cable ducts, tunnel ribs and viaduct framing. Use the original profile
  // as draw-only geometry alongside the established collision graph.
  buildSourceMetroWayside(data,plan);
  addSourceMetroMurals(data,plan);
  // Permanent rendered architecture is generated alongside the walkable room
  // network; unlike streamed props, these details are never absent on load.
  detailMetroArchitecture(g,plan);
  // Recreate the six native PC v39 hall roof profiles, signature installations,
  // and platform canopy structures rather than relying on generic silhouettes.
  buildSourceMetroArchitecture(g,plan);
  for(const group of halls)for(const r of group)for(let side=0;side<4;side++)g.wall(r,side,8,12);
  placeFacilities(g,data,legacy,plan);
  for(const r of g.rooms)addInterior(data,r);
  const start=halls[plan.startingStation][plan.startGallery],position=point(start.x,0,start.z);
  data.startingRoom=start.id;
  data.spawn={feet:cm(position),capsuleCenter:cm(point(start.x,.93,start.z)),yaw:90};
  data.roomOpen=data.rooms.map(()=>true);data.openEdges=data.passages.map((_,i)=>i);
  return data;
}
