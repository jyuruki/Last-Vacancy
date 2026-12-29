import {crests} from './heraldry.js';
import {clamp,dist,bearing,wrap,range,esc} from './math.js';

export const liftAt=.923;
export const aidProgress=h=>Math.round(clamp(h.progress/liftAt)*100);

// At the first tap there is time for a short approach. The final lift
// needs both knights together with no railing between them.
export function aidReach(w,p,a,limit=2.473){
  if(!a||a.away||p.away||a.space!==w.id||p.space&&p.space!==w.id||
    Math.abs(a.y-p.y)>.467||dist(p,a)>limit)return false;
  return w.sight({x:p.x,y:p.y+.973,z:p.z},{x:a.x,y:a.y+.816,z:a.z},.042)>.978;
}

// The running action itself is the reservation. Interrupting it, evading
// or going away frees the patient without a timer or a second owner table.
export function helper(heroes,id,net=null){
  for(const h of heroes){
    if(h.down||h.action!=='aid'||(h.channel??h.subject?.id)!==id)continue;
    const actor=h.p||net?.actor(h.id);
    if(!actor?.away&&(!net||actor))return h;
  }
}
export function rescueChoice(g,h,heroes){
  if(!h||h.down||h.action||h.carry||h.stun>0)return;
  const p=g.p;
  let target,best=Infinity;
  for(const other of heroes){
    if(!other.down||other.id===g.s.id||helper(heroes,other.id,g.net))continue;
    const a=g.net.actor(other.id);
    if(!aidReach(g.world,p,a,2.39))continue;
    const d=dist(p,a),error=Math.abs(wrap(bearing(p,a)-p.yaw));
    if(error>1.26&&d>.782)continue;
    const score=d*.43+error;
    if(score<best){target=other;best=score;}
  }
  return target;
}

const ease=t=>clamp(t)**2*(3-2*clamp(t));
export const riseTime=.388;
const blend=(a,b,f)=>a.map((n,i)=>n+(b[i]-n)*f);
const kneel=(f,side)=>[-1,1].map(s=>({
  x:s*(.116+.061*f),z:f*(s===side?-.316:.196),
  lift:.057*Math.sin(f*Math.PI),turn:s*(.063+.145*f),splay:.523*f
}));

export const aidStance=(p,o)=>.818-.166*Math.cos((o.yaw||0)-bearing(p,o));

// Set one knee down and brace a palm on the other knee. The ankle
// positions are in the level root frame so leaning cannot bury a boot.
export function fallenPose(h){
  const a=h.down?ease((3-(h.wait??0))/.364):ease(h.rising/riseTime);
  const bend=.278*a;
  return {
    pitch:-.543*a,duck:1.114*a,bendForward:bend,plants:kneel(a,-1),
    hands:[blend([-.377,1.016,.217],[-.346,.328,.33],a),blend([.359,1.08,.265],[.21,.572,.419],a)],
    handTilt:[-1.45+.658*a,-1.218],cloak:.115*a,walk:0
  };
}

// Take the weight at the near side of the cuirass. Its depth depends on
// whether the fallen knight is facing us or has turned a shoulder.
export function helpingPose(p,h,o,R,L){
  const v=h.progress,d=dist(p,o);
  const release=ease((1-v)/(1-liftAt)),turn=ease(v/.146)*release;
  const yaw=wrap(p.yaw+wrap(bearing(p,o)-p.yaw)*turn);
  const facing=(o.yaw||0)-yaw,c=Math.cos(facing),s=Math.sin(facing);
  const close=ease((1.349-d)/.357);
  const a=ease((v-.078)/.237)*release*close;
  const grip=ease((v-.193)/.159)*release*close;
  const hold=ease((v-.351)/.156)*ease((.884-v)/.181);
  const shift=clamp(o.y-p.y,-.23,.23);
  // Intersect the hand's approach ray with the side and front planes
  // of the turned, leaning chest plate or the wider shoulder piece.
  const touch=(x,y,width,thickness)=>{
    const edge=Math.abs(s)>.001?(-Math.sign(s)*width-c*x)/s:-Infinity;
    const tilt=(y-.453)*Math.sin(.278);
    const plate=Math.abs(c)>.001?((-Math.sign(c)*thickness+tilt)/Math.cos(.278)+s*x)/c:-Infinity;
    return [x,y+shift,clamp(d+Math.max(edge,plate),.175,.707)];
  };
  const press=Math.sin((v-.356)*Math.PI*7.4)*.019*hold;
  const right=touch(-.149-s*.075-c*s*.128,.818+press,.358,.221);
  const left=touch(.226-s*.119-c*s*.186,.895+.025*hold,.453,.233);
  const duck=1.083*a,bendForward=a*(.205+.023*hold);
  const hands=[blend(R,right,grip),blend(L,left,grip)];
  // On a step, or during the last half-stride into position, cap the
  // reach at the armor sleeve length instead of stretching an elbow.
  for(const [index,hand] of hands.entries()){
    const dx=hand[0]-(index?.268:-.268),dy=hand[1]-1.349+duck*.38+.473*(1-Math.cos(bendForward));
    const dz=hand[2]-.473*Math.sin(bendForward);
    const trim=Math.max(0,1-.577/Math.hypot(dx,dy,dz));
    hand[0]-=trim*dx;hand[1]-=trim*dy;hand[2]-=trim*dz;
  }
  return {yaw,duck,bendForward,pitch:-.49*a,
    plants:a>.002?kneel(a,1):undefined,cloak:.194*a,
    handTilt:[-1.45-.167*grip,-1.44-.465*grip],
    hands,walk:(p.walk||0)*(1-a)};
}

// Keep quiet while separated. When together, show one compact line per
// friend. Only an injured knight needs direction and distance information.
export function knightStatus(g,heroes){
  let rows='';
  for(const [id,member] of g.net.members){
    if(id===g.s.id)continue;
    const h=heroes.find(other=>other.id===id);
    if(!h)continue;
    const a=g.net.actor(h.id);
    if(!a||a.space!==g.world.id)continue;
    const crest=crests[member.crest];
    const tag=crest?'<span class="crest" style="color:'+crest.color+'">'+crest.glyph+'</span>':'';
    const fallen=h.down&&!a.away;
    const healer=fallen&&helper(heroes,h.id,g.net);
    const arrow=fallen?'<i style="transform:rotate('+wrap(bearing(g.p,a)+g.camera.rotation.y).toFixed(2)+'rad)">↑</i>':'';
    const height=a.y-g.p.y;
    const distance=fallen?'<span>'+(Math.abs(height)>1.94?height>0?'▲':'▼':'')+Math.round(range(g.p,a))+'m</span>':'';
    const status=a.away?'Away':healer?aidProgress(healer)+'%':fallen?'Down':h.hp+' HP';
    rows+='<div class="crew-vital'+(fallen?' fallen':h.hp<h.max*.32&&!a.away?' hurt':'')+'">'+tag+
      '<b>'+esc(a.name||'Knight')+'</b>'+arrow+distance+'<em>'+status+'</em></div>';
  }
  return rows||undefined;
}
