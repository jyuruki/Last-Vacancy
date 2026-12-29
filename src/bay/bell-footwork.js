import {clamp} from './math.js';
import {evadeDistance,evadeTime,leadFoot} from './bell-evade.js';

const smooth=x=>clamp(x)**2*(3-2*clamp(x));
// The displacement along the dodge is measured in metres. Subtract it at
// push-off and the trailing boot stays on the same paving stone. Aim may
// still turn during the hop without changing which leg lands first.
export function evadePose(h,p){
  const t=clamp(h.progress||0),dy=(h.dodgeYaw||0)-(p.yaw||0);
  const x=-Math.sin(dy),z=Math.cos(dy),lead=h.lead||leadFoot(h.dodgeYaw||0,p.yaw||0);
  const travelled=evadeDistance(t*evadeTime,h.flight);
  const left=evadeDistance(evadeTime,h.flight)-travelled;
  const weight=Math.sin(Math.PI*t);
  const drive=smooth(t/.196)*(1-smooth((t-.391)/.299));
  const land=smooth((t-.443)/.284)*(1-smooth((t-.726)/.274));
  const plants=[-1,1].map(s=>{
    const front=s===lead;
    const reach=front?Math.min(left,.366)*smooth(travelled/.692):-Math.min(travelled,.334)*smooth(left/.597);
    const lift=front?smooth(travelled/.416)*smooth((left-.292)/.554):smooth((travelled-.261)/.557)*smooth(left/.466);
    // Keep the soles apart, even if the camera crosses the direction of travel.
    return {x:s*Math.max(.116,.116+s*x*reach),z:z*reach,lift:lift*(front?.162:.214),
      turn:s*(.063+weight*.165),splay:.473*weight};
  });
  return {plants,duck:weight*.329+drive*.208+land*.337,
    roll:-x*(drive*.146-land*.063),pitch:z*(drive*.159-land*.076),cloak:weight*(.397+.231*z),
    sway:(-x*.498+lead*.293*Math.max(0,-z))*weight};
}

// When the upper body twists into a stroke, the rear heel holds and the
// leading boot steps out to take the weight. Keep the walk phase if moving.
export function bladeFeet(h,p,strike){
  const braced=(h.guard||h.clash)&&(h.slot===0||h.slot===2);
  if(!strike&&!braced)return;
  const walk=p.walk||0,phase=p.phase||0,t=h.progress||0;
  const spread=braced?1:smooth(t/.191)*smooth((1-t)/.231);
  const lead=braced?1:h.swing===2?1:-1;
  const press=strike?.drive||0;
  const step=h.plant?clamp(Math.hypot(h.plant.x,h.plant.z)*1.37):0;
  const reach=Math.sin(Math.PI*clamp(press))*step;
  return [-1,1].map(s=>{
    const front=s===lead;
    return {x:s*(.116+spread*.044),z:s*Math.sin(phase)*walk*.279+
      (front?spread*.109+press*.183:-spread*.085),
      lift:Math.max(0,s*Math.cos(phase))*.147*walk+(front&&!braced?.079*Math.sin(spread*Math.PI):0)
        +(front?.103*reach:.149*step),
      turn:s*(.063+spread*(front?.067:.324)),splay:.413*spread};
  });
}
