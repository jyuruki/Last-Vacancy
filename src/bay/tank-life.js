import {clamp,hash,TAU} from './math.js';
import {species,tankShape} from './fish-data.js';

const load=(fish,scale)=>fish.length*.01+.058*scale;
// Each shoal follows a pair of straights and two semicircular turns.
// Centres are separated by arc length including half of each neighbour.
// The longest fish determines the turning room that lane needs.
export function swimPlan(tank){
  const scale=tankShape(tank),list=tank.fish.filter(f=>species[f.kind]);
  const lanes=Array.from({length:list.length>1?2:1},()=>({extent:0,items:[],max:.1}));
  for(const f of [...list].sort((a,b)=>b.length-a.length)){
    const lane=lanes.length>1&&lanes[0].extent>lanes[1].extent?lanes[1]:lanes[0];
    lane.extent+=load(f,scale.x);
    lane.max=Math.max(lane.max,f.length*.01);
    lane.items.push(f);
  }
  const routes=new Map();
  for(const [index,lane] of lanes.entries()){
    if(!lane.items.length)continue;
    const max=lane.max;
    const radius=clamp(Math.sqrt(Math.max(.01,(.352*scale.z-.044*max)**2-(max*.514)**2))-.041*max,.117,.254*scale.z);
    const depth=.014*scale.z;
    const half=.865*scale.x-Math.hypot(radius+.069*max,.516*max);
    const circuit=4*half+TAU*radius;
    const speed=(.237+max*.254)*(index?.916:1);
    const reserve=Math.max(0,circuit-lane.extent)/lane.items.length;
    let start=index?.619*circuit:.101*circuit;
    for(const f of lane.items){
      const seed=hash(f.id),length=f.length*.01,body=length*species[f.kind].depth;
      const spacing=circuit*load(f,scale.x)/Math.max(lane.extent,circuit)+reserve;
      const base=lanes.length===1?1.114:index?1.259:.979;
      const low=.841*scale.y+.554*body+.019*length,high=1.394*scale.y-.847*body-.019*length;
      const height=clamp((f.kind==='flat'&&!index?.936:base)*scale.y,low,high);
      const sway=Math.max(0,Math.min(height-low,high-height,f.kind==='flat'?.019:.071));
      routes.set(f,{f,length,radius,half,circuit,speed,depth,height,sway,phase:seed%653*.01,
        sign:index?-1:1,start:start+spacing*.5,drift:clamp(reserve*.182,.006,.115)});
      start+=spacing;
    }
  }
  return list.map(f=>routes.get(f));
}
export function swimAt(a,t,out={}){
  const {speed,phase,half,radius,sign,circuit}=a;
  const stroke=t*speed+a.start+a.drift*Math.sin(phase+t*.714);
  let s=stroke%circuit;
  const back=s>=circuit*.5;
  if(back)s-=circuit*.5;
  const k=back?-1:1;
  let heading=0;
  if(s<half*2){
    out.x=k*(s-half);out.z=k*radius;
  }else{
    heading=(s-half*2)/radius;
    out.x=k*(half+radius*Math.sin(heading));out.z=k*radius*Math.cos(heading);
  }
  out.z=out.z*sign+a.depth;
  const wave=phase+t*(.656+speed*.965);
  out.y=a.height+Math.sin(wave)*a.sway;
  out.yaw=(heading+(back?Math.PI:0))*sign;
  out.pitch=.034*Math.cos(wave);
  out.tail=phase+t*(4.613+speed*4.388);
  out.strength=.487+.214*Math.sin(heading);
  return out;
}
