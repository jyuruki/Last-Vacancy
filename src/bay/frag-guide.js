import {OctahedronGeometry,MeshBasicMaterial,InstancedMesh,DynamicDrawUsage,Matrix4,Color,Vector3} from 'three';
import {FragProjection} from './frag-flight.js';

const white=new Color('#fff6bf'),contact=new Color('#ff824d'),target=new Color('#74ffe1');
const right=new Vector3(),up=new Vector3(),halo=new Vector3(),matrix=new Matrix4();
export class FragGuide{
  constructor(run){
    const mesh=this.mesh=new InstancedMesh(new OctahedronGeometry(1),new MeshBasicMaterial({toneMapped:false}),64);
    mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.name='Throw guide';mesh.visible=false;
    run.w.dynamic.add(mesh);
    this.run=run;
  }
  hide(){
    this.mesh.visible=false;this.pending=this.last=this.line=null;
  }
  update(ray){
    const r=this.run,t=r.g.elapsed,low=r.g.opt.power||r.g.opt.render==='low';
    const moved=!this.last||this.last.origin.distanceToSquared(ray.origin)>.0012||
      this.last.direction.distanceToSquared(ray.direction)>.000012;
    if(!this.pending&&(!this.last||t-this.at>(moved?(low?.096:.056):.34))){
      this.pending=new FragProjection(r.world,ray);this.last=ray;this.at=t;
    }
    const guide=this.pending;
    if(!guide)return;
    const done=guide.advance(performance.now()+(low?1.21:1.81));
    if(done||!this.mesh.visible)this.draw(guide,this.last);
    if(!done)return;
    this.pending=null;this.line=guide;
    this.distance=Math.round(this.last.origin.distanceTo(guide.end));
    r.g.refresh=0;
  }
  draw(guide,ray){
    const mesh=this.mesh;
    let count=0;
    const dot=(p,scale,c)=>{
      const len=ray.origin.distanceTo(p);
      if(len<.64)return;
      const size=(.012+len*.0042)*scale;
      matrix.makeScale(size,size,size);matrix.setPosition(p);
      mesh.setMatrixAt(count,matrix);mesh.setColorAt(count,c);count++;
    };
    for(const p of guide.points)dot(p,.93,white);
    for(const p of guide.hits)dot(p,2.43,contact);
    if(guide.end){
      const p=guide.end,len=ray.origin.distanceTo(p);
      right.set(ray.direction.z,0,-ray.direction.x).normalize();
      up.crossVectors(ray.direction,right).normalize();
      const size=.067+len*.024;
      for(let i=0;i<13;i++){
        const a=i*Math.PI*2/13;
        halo.copy(p).addScaledVector(right,Math.cos(a)*size).addScaledVector(up,Math.sin(a)*size);
        dot(halo,1.03,target);
      }
      dot(p,1.93,target);
    }
    mesh.count=count;mesh.visible=count>0;
    mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
  dispose(){
    const a=this.mesh;
    a.removeFromParent();a.dispose();a.geometry.dispose();a.material.dispose();
  }
}

export function canReadyFrag(m,t){
  return m.health>0&&!m.transit?.riding&&m.swing<=t&&m.grenading<=t&&m.aidUntil<=t&&m.t.stock.grenade>0;
}
export function canThrow(r){
  return r.started&&!r.done&&!r.dying&&!r.remoteDefeat&&!r.draftWait&&!r.g.panel&&!r.g.net.waiting&&
    canReadyFrag(r.local,r.time);
}
export function holdFrag(r){
  const g=r.g,m=r.local;
  if(!m.t.stock.grenade){g.tell('No grenades left');return;}
  if(!canThrow(r))return;
  if(r.ads){r.ads=false;r.command('aim',{ads:false});}
  m.readyFrag=true;r.extra=true;r.priming={at:g.elapsed,over:false};
  g.sound.vibrate(7);
}
export function hoverCancel(r,p){
  if(!r.priming||p.action!=='grenade')return;
  const b=r.g.ui.buttons.get('tool');
  if(!b)return;
  const box=b.getBoundingClientRect(),pad=6;
  const over=p.max>8&&p.x>box.left-pad&&p.x<box.right+pad&&p.y>box.top-pad&&p.y<box.bottom+pad;
  if(r.priming.over===over)return;
  r.priming.over=over;r.g.refresh=0;r.g.sound.vibrate(over?14:5);
}
export function releaseFrag(r,accept){
  if(!r.priming)return;
  const fire=accept&&!r.priming.over&&canThrow(r);
  r.local.readyFrag=false;r.priming=null;r.guide?.hide();r.g.refresh=0;
  if(!fire)return;
  const pending=r.g.input.takeLook();
  if(pending.dx||pending.dy)r.look(pending);
  r.command('grenade');r.extra=false;
}
export function throwHint(r){
  if(r.priming.over)return 'Release to cancel';
  const line=r.guide?.line;
  const dist=line?(line.end.y<r.g.p.y-17?'Long drop':r.guide.distance+' m')+' · ':'';
  return dist+(r.g.input.touch?'Release to throw · Slide to Cancel':'Release G to throw · X to cancel');
}
