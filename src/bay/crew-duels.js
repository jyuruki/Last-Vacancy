import {Group,Vector3} from 'three';
import {duelHint,duelZones,activeFootprint,insideFootprint,castTime,DUEL_ATTACKS} from '../boss-duels.js';
import {paintDuel} from '../duel-art.js';
import {clamp,esc} from './math.js';
import {bar} from './interface.js';

const point=v=>[v.x,v.y,v.z].map(n=>Math.round(n*10000)/10000);
const vector=v=>new Vector3(...v);
const pressureNeed=(e,a)=>a.threshold??e.maxHealth*(a.fierce?.16:.1);
export function installCrewDuels(run,d){
  // The campaign opts in. Previous saves and the original two-part
  // proving hall stay on their existing sequence and timing.
  d.crewDuel={
    chaos:!!run.plan?.chaos,
    targets:()=>[...run.members.values()],
    pull(m){
      if(m!==run.local)run.signal({kind:'pull',vx:m.velocity.x,vz:m.velocity.z,vertical:m.vertical},m.id);
    }
  };
}
export function writeCast(e){
  const a=e?.alive&&e.bossAction;
  if(!a)return null;
  const b=a.widow;
  return [a.kind,a.started,+a.fierce,a.rate||1,point(a.from),point(a.to),point(a.forward),a.marks.map(point),
    Math.round(a.pressure||0),b?[b.mode,b.size,b.startSize,point(b.perch),point(b.top),b.normal&&point(b.normal)]:null,a.threshold];
}
export function readCast(d,e,data){
  let a=e.bossAction;
  if(a&&(!data||data[0]!==a.kind||a.started!==data[1])){
    if(a.marker)d._destroyMarker(a.marker);
    e.bossAction=a=null;
  }
  if(!data||!e.alive)return;
  const [kind,started,fierce,rate,from,to,forward,marks,pressure,b,threshold]=data;
  if(!a){
    const marker=new Group();d.scene.add(marker);
    e.bossAction=a={kind,started,fierce:!!fierce,rate,marker,threshold,from:vector(from),to:vector(to),
      forward:vector(forward).normalize(),marks:[],phase:'windup'};
    if(b)a.widow={mode:b[0],size:b[1],startSize:b[2],perch:vector(b[3]),top:vector(b[4]),normal:b[5]&&vector(b[5])};
  }
  // An attack commits each aim point once. A co-op guest joining mid-cast
  // receives the points already committed including later retargets.
  for(let i=a.marks.length;i<marks.length;i++)a.marks.push(vector(marks[i]));
  a.pressure=pressure;
  return a;
}
export function paintCrewCast(d,e){
  const a=e.bossAction;if(!a)return;
  const t=castTime(a,d.time),move=DUEL_ATTACKS[a.kind];
  a.phase=t<move.windup?'windup':'active';
  if(t>=move.windup+move.release){a.marker.visible=false;return;}
  a.marker.visible=true;
  if(a.ink&&t<a.ink.nextFrame)return;
  paintDuel(a,duelZones(a,t),t,d.world,e.position);
}
// Looking forward in first person hides most of the ground under the
// player's boots. Indicate imminent contact without moving the reticle.
export function inPath(a,time,foot){
  const t=castTime(a,time),move=DUEL_ATTACKS[a.kind];
  const finish=Math.min(t+.73*(a.rate||1),move.windup+move.release);
  for(let k=Math.max(move.windup,t);k<=finish;k+=.073){
    for(const z of duelZones(a,k)){
      if(k<z.start||k>z.end)continue;
      if(insideFootprint(activeFootprint(z,k),foot))return true;
    }
  }
  return false;
}
const pct=n=>Math.round(clamp(n)*100);
export function bossPlate(e,time,m){
  const a=e.bossAction,open=time<e.exposedUntil;
  const hint=duelHint(e,time);
  let extra='',className=open?' open':'';
  if(a){
    const t=castTime(a,time),move=DUEL_ATTACKS[a.kind];
    const warning=t<move.windup;
    const remaining=warning?1-t/move.windup:1-(t-move.windup)/move.release;
    const danger=inPath(a,time,m.position);
    className=danger?' dodge':warning?' warning':' live';
    const charge=warning?pct(a.pressure/pressureNeed(e,a)):0;
    extra='<div class="cast-clock"><i style="width:'+pct(remaining)+'%"></i><b style="width:'+charge+'%"></b></div>';
  }else if(open){
    extra='<div class="cast-clock"><i style="width:'+pct((e.exposedUntil-time)/2.5)+'%"></i></div>';
  }
  return '<div class="bossplate'+className+'">'+bar(e.name+(e.health<=e.maxHealth*.5?'  ◆':''),e.health/e.maxHealth,'health')+
    (hint?'<small>'+esc(hint)+'</small>':'')+extra+'</div>';
}
