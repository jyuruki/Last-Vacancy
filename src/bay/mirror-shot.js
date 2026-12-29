import {Vector3} from 'three';
import {rgb} from './field-effects.js';
import {bearing,clamp,range} from './math.js';

// Fire a radial fan aligned with the incoming shot. A steep floor strike
// scatters upward and a ceiling strike scatters downward. Each piece stops
// at its first contact. One enemy can take at most one cut from the fan.
export function splitGlass(run,p,forward,direct,damage,ctx,tier){
  const key=ctx.weaponId,deep=key==='RealityFracture',d=run.director;
  const count=deep?9:7,reach=(deep?3.88:3.28)+tier*.22;
  const yaw=Math.atan2(forward.x,forward.z),slope=-forward.y*.384;
  const dir=new Vector3(),used=new Set([direct]),cuts=[];
  let hits=0;
  for(let i=0;i<count;i++){
    const angle=yaw+i*(Math.PI*2/count);
    dir.set(Math.sin(angle),slope+Math.sin(i*2.507)*.223,Math.cos(angle)).normalize();
    const wall=Math.min(reach,run.world.raycastDistance(p,dir,reach));
    if(wall<.075)continue;
    const hit=d.raycast(p,dir,wall,true,.058).find(h=>h.enemy!==direct);
    const n=hit?hit.distance:wall;
    if(hit){
      const e=hit.enemy;
      if(!used.has(e)&&!(e.convertedUntil>run.time)){
        used.add(e);
        const impact=d.damage(e,damage*(.54-.18*n/reach),{
          ...ctx,kind:'shard',chainDepth:1,point:hit.point,region:hit.region,headshot:false
        });
        if(impact.damage>0)hits++;
      }
    }
    // Local centimetres keep the one cosmetic packet small on four phones.
    cuts.push(Math.round(dir.x*n*100),Math.round(dir.y*n*100),Math.round(dir.z*n*100));
  }
  const event={kind:'shatter',p,key,cuts};
  scatterArt(run,event);
  if(run.g.net.host)run.signal(event);
  return hits;
}

// An observer draws the same stopped fragments and never casts damage rays.
export function scatterArt(run,{p,key,cuts}){
  const fx=run.fx,g=run.g,dist=range(g.p,p);
  if(dist>42)return;
  g.sound.play('glass',.49*clamp(5/Math.max(dist,1)),key==='Fracture'?1.18:.81,Math.sin(bearing(g.p,p)-g.p.yaw));
  const to=new Vector3(),color=rgb(key);
  for(let i=0;i<cuts.length;i+=3){
    if(fx.active.length>=45)break;
    to.set(cuts[i],cuts[i+1],cuts[i+2]).multiplyScalar(.01).add(p);
    if(g.opt.power||dist>18){
      fx.beam(p,to,color,.172,.029);
      continue;
    }
    const o=fx.borrow('beam',color,.218,.071);
    o.travel='chip';o.start=new Vector3().copy(p);o.end=to.clone();
    o.root.position.copy(p);o.root.lookAt(to);o.axis=o.root.quaternion.clone();
    o.length=o.start.distanceTo(o.end);o.twist=i*.665;o.root.scale.set(.05,.021,.001);
  }
}
