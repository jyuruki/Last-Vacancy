import {clamp,dist} from './math.js';
import {swingAngle} from './hinge.js';

// These are cut-off frequencies for local filtered air, never an audio
// connection to another scene's effects, dialogue or music.
const air={foyer:[86,.129],town:[352,.084],motel:[198,.098],bell:[618,.061],survival:[122,.121]};
const western={x:-5.36,z:-2.27},eastern={x:5.36,z:-3.84};
function pan(right,p,point,len){
  return clamp(((point.x-p.x)*right.x+(point.z-p.z)*right.z)/Math.max(1.04,len),-.94,.94);
}
function axis(g){
  const e=g.camera?.matrixWorld?.elements,yaw=g.p.yaw||0;
  return e?{x:e[0],z:e[2]}:{x:Math.cos(yaw),z:Math.sin(yaw)};
}
export function openingAir(d,p,right,time){
  if(!d.preview||!d.ready||d.t<=.01||!air[d.portal])return;
  const normal=(p.z-d.z)*Math.cos(d.dir)-(p.x-d.x)*Math.sin(d.dir);
  if(normal<0)return;
  const len=dist(p,d);
  if(len>12)return;
  const angle=Math.abs(swingAngle(d)),swing=clamp(1-Math.cos(Math.min(angle,Math.PI*.5)));
  const width=Math.sqrt(swing),[tone,volume]=air[d.portal];
  const depth=.33+.67*clamp((normal+.4)/Math.max(.65,len));
  const draft=Math.sin(time*.721+d.x)*.129+Math.sin(time*1.494+d.z)*.06;
  const falloff=(1-len/12)**2/(1+.139*len);
  return {vol:volume*falloff*depth*width*(1+draft),hz:tone*(.48+.52*width+.21*draft),pan:pan(right,p,d,len)};
}
export function doorNoise(g,d,name='door',amount=1){
  if(!g.p||!g.sound)return;
  const p=g.p,len=dist(p,d);
  if(len>14)return;
  g.sound.play(name,amount/(1+.074*len*len),clamp(1.847/d.width,.81,1.21),pan(axis(g),p,d,len));
}
export function roomAir(g){
  const {world:w,p,elapsed:t,sound:s}=g;
  s.prune();
  const outside=w.id==='town'&&Math.abs(p.z)>6,foyer=w.id==='foyer';
  s.hum('wind',outside?426:foyer?82:157,foyer?.024:outside?.064:.015,true);
  if(!w.portals.length)return;
  const right=axis(g);
  if(foyer){
    for(const [i,vent] of [western,eastern].entries()){
      const len=dist(p,vent),drift=Math.sin(.391*t+4.76*i);
      s.hum('draft'+i,116+i*116+drift*32,(.054+.016*drift)/(1+.056*len*len),true,pan(right,p,vent,len));
    }
  }
  for(const d of w.portals){
    const key='through/'+d.id,o=openingAir(d,p,right,t);
    if(!o){s.hum(key,120,0,true);continue;}
    if(!foyer&&w.sight({x:p.x,y:p.y+p.eye,z:p.z},d.focus,0,d.id)<.922){o.vol*=.137;o.hz*=.53;}
    s.hum(key,o.hz,o.vol,true,o.pan);
  }
}
