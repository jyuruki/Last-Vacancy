import {bearing,dist,mix,offset,wrap} from './math.js';
import {along,coast,lengths} from './geography.js';

const turn=8.16,homeward=[{x:-21,z:99,y:0}];
for(let i=0;i<=9;i++){
  const a=i/9*Math.PI*.5;
  homeward.push({x:-21+turn*(1-Math.cos(a)),z:15+turn*(1-Math.sin(a)),y:0});
}
// The home straight meets the same line from the west as the launch grid.
const launch=10.2;
homeward.push(along(coast.start,launch/lengths(coast.start)));
export const returnRoad=homeward;
function frame(path,f,section){
  const p=along(path,f),q=along(path,f-.0005),r=along(path,f+.0005),yaw=bearing(q,r);
  return {...p,yaw,dx:Math.sin(yaw),dz:-Math.cos(yaw),section,metres:f*lengths(path),half:section==='town'?5.67:6.91};
}
function course(id,sprint){
  const gates=[],split=sprint?12:13,join=sprint?33:36,end=sprint?45:89;
  for(let i=0;i<=split;i++)gates.push([frame(coast.start,mix(launch/lengths(coast.start),1,i/split),'start')]);
  for(let i=split+1;i<join;i++)gates.push(['ridge','narrows'].map(k=>frame(coast[k],(i-split)/(join-split),k)));
  const endDist=sprint?216:lengths(coast.end);
  for(let i=join;i<=end;i++)gates.push([frame(coast.end,(i-join)/(end-join)*endDist/lengths(coast.end),'end')]);
  if(!sprint)for(let i=1;i<=12;i++)gates.push([frame(homeward,i/12,'town')]);
  const base=lengths(coast.start)-launch+endDist+(sprint?0:lengths(homeward));
  return {
    id,name:sprint?'Bellwater Sprint':'Bay Circuit',distance:sprint?'0.79 km':'1.63 km',cash:sprint?28:53,
    gates,split,join,sectors:sprint?[12,33,45]:[13,36,53,72,89,101],
    ridge:base+lengths(coast.ridge),narrows:base+lengths(coast.narrows)
  };
}
export const courses={sprint:course('sprint',true),circuit:course('circuit',false)};
export const startLine=courses.sprint.gates[0][0];
export const gridSlot=(slot,count=2)=>({...offset(startLine,startLine.yaw,count===1?0:slot%2?1.86:-1.86,-2.725-5.6*Math.floor(slot/2)),yaw:startLine.yaw});
export const raceKey=(track,type)=>track+'-'+type;
export const valueAt=(q,p)=>(p.x-q.x)*q.dx+(p.z-q.z)*q.dz;
export function crossing(q,a,b){
  const start=valueAt(q,a),end=valueAt(q,b);
  if(start>0||end<=0)return null;
  const f=-start/(end-start),side=(mix(a.z,b.z,f)-q.z)*q.dx-(mix(a.x,b.x,f)-q.x)*q.dz;
  if(Math.abs(side)>q.half||Math.abs(mix(a.y,b.y,f)-q.y)>1.52)return null;
  return f;
}
export function entrant(id,name,c){
  return {id,name,car:c.id,type:c.type,n:0,branch:'',penalty:0,splits:[],finish:0,rank:0,time:0,quit:false};
}
export function targets(course,e){
  const next=course.gates[e.n]||[];
  return next.length>1&&e.branch?[next[e.branch==='ridge'?0:1]]:next;
}
export function advance(course,e,a,b,time,dt){
  if(time<0||e.quit||e.finish||e.n>=course.gates.length||dist(a,b)>Math.max(.59,dt*26))return false;
  let q=null,f=2;
  for(const gate of targets(course,e)){
    const v=crossing(gate,a,b);
    if(v!==null&&v<f){q=gate;f=v;}
  }
  if(!q)return false;
  // Both openings can overlap on the apron. Commit once the paths really
  // separate, before the vertical crossing. A reset never changes branches.
  if(e.n===course.split+2)e.branch=q.section;
  const t=Math.round((time+e.penalty+f*dt)*1000)*.001;
  if(course.sectors.includes(e.n))e.splits.push(t);
  if(++e.n===course.gates.length)e.finish=t;
  return true;
}
export function lastValid(course,e,slot=0){
  if(!e.n)return gridSlot(slot);
  const list=course.gates[e.n-1],index=list.length>1&&e.branch==='narrows'?1:0;
  return list[index];
}
export function standing(course,e,c){
  if(e.finish)return course.gates.length+1/(1+e.finish);
  if(e.quit||!c)return -1;
  const d=Math.min(...targets(course,e).map(q=>dist(c,q)));
  return e.n+Math.min(.998,1/(1+d));
}
export function prize(course,rank,size){
  return course.cash+(size>1?[16,10,6,0][rank-1]||0:0);
}
export function saveTime(p,result){
  const key=raceKey(result.course,result.type),garage=p.garage,prev=garage.bests[key];
  if(!prev||result.time<prev.time){
    garage.bests[key]={time:result.time,splits:[...result.splits],branch:result.branch};
    if(garage.ghosts[key]?.time!==result.time)delete garage.ghosts[key];
    return true;
  }
  return false;
}
export const watchTime=t=>{
  const ticks=Math.max(0,Math.round(t*100));
  return Math.floor(ticks/6000)+':'+(Math.floor(ticks/100)%60+'').padStart(2,'0')+'.'+(ticks%100+'').padStart(2,'0');
};
// One private personal line per vehicle/course. Each sample contains four
// little-endian signed 16-bit components, at 2 cm / 0.0002 rad precision.
export class Trace{
  constructor(encoded){
    if(encoded){
      const s=atob(encoded);
      if(s.length%8||s.length>8*6001)throw Error('Invalid replay');
      this.bytes=Uint8Array.from(s,c=>c.charCodeAt(0));this.n=s.length/8;
    }else{this.bytes=new Uint8Array(8*6001);this.n=0;}
    this.view=new DataView(this.bytes.buffer);
  }
  add(c,time){
    while(this.n*.1<=time+.0001&&this.n<6001){
      const i=this.n++*8;
      this.view.setInt16(i,Math.round(c.x*50),true);this.view.setInt16(i+2,Math.round(c.y*50),true);
      this.view.setInt16(i+4,Math.round(c.z*50),true);this.view.setInt16(i+6,Math.round(c.yaw*5000),true);
    }
  }
  encode(until=Infinity){
    let s='';
    const length=Math.min(this.n,Math.floor(until*10+.001)+1)*8;
    for(let i=0;i<length;i+=8192)s+=String.fromCharCode(...this.bytes.subarray(i,Math.min(i+8192,length)));
    return btoa(s);
  }
  get(i){
    const a=i*8;
    return {x:this.view.getInt16(a,true)*.02,y:this.view.getInt16(a+2,true)*.02,z:this.view.getInt16(a+4,true)*.02,yaw:this.view.getInt16(a+6,true)*.0002};
  }
  at(t){
    if(t<0||t>this.n*.1||!this.n)return null;
    const u=t*10,i=Math.min(this.n-1,Math.floor(u)),f=u-i,a=this.get(i),b=this.get(Math.min(i+1,this.n-1));
    if(dist(a,b)>4)return f<.5?a:b;
    return {x:mix(a.x,b.x,f),y:mix(a.y,b.y,f),z:mix(a.z,b.z,f),yaw:wrap(a.yaw+wrap(b.yaw-a.yaw)*f)};
  }
}
