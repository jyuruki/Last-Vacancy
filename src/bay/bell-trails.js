import * as T from 'three';
import {clamp} from './math.js';
import {attackTiming,haftExtension,strikePose} from './bell-blades.js';

const n=20,half=n/2;
const axis=new T.Vector3(0,1,0);
const turn=new T.Euler(0,0,0,'YXZ');
const hand=new T.Vector3();
const entry=new T.Vector3();

// Reconstruct the two edges from the same grip and rotations the knight
// uses. The thrust draws a narrow trace along the point, not a side sweep.
export function trailPair(hit,progress,width,a,b){
  const {slot,action,swing,yaw}=hit,axe=slot===2,stab=action==='riposte';
  const p=strikePose({slot,action,swing,progress});
  const edge=axe?haftExtension+.839-p.span:hit.long?1.265:1.188;
  if(stab){
    a.set(-.053*width,edge,0);b.set(.053*width,edge,0);
  }else{
    a.set(0,edge,0);b.set(0,edge-width*(axe?.261:.149),0);
  }
  hand.fromArray(p.grip);
  turn.set(p.rx,p.ry,p.rz,'YXZ');
  for(const v of [a,b]){
    v.applyEuler(turn).add(hand).applyAxisAngle(axis,p.twist);v.z+=p.press;
    v.applyAxisAngle(axis,Math.PI-yaw);
    v.x+=hit.x;v.y+=hit.y;v.z+=hit.z;
  }
  // The combat position is the point of maximum extension.
  if(hit.plant){
    const [,at]=attackTiming(slot,action,swing),t=clamp(progress/at);
    const back=clamp((progress-at-.078)/(1-at-.078));
    const k=t*t*(3-2*t)*(1-back*back*(3-2*back))-1;
    a.addScaledVector(hit.plant,k);b.addScaledVector(hit.plant,k);
  }
}

function strip(root){
  const geometry=new T.BufferGeometry(),indices=[];
  const position=new T.BufferAttribute(new Float32Array((n+1)*6),3).setUsage(T.DynamicDrawUsage);
  const color=new T.BufferAttribute(new Float32Array((n+1)*8),4).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<n;i++){
    const v=i*2;indices.push(v,v+1,v+2,v+1,v+3,v+2);
  }
  geometry.setAttribute('position',position);geometry.setAttribute('color',color);geometry.setIndex(indices);
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false});
  material.forceSinglePass=true;
  const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.visible=false;root.add(mesh);
  return {mesh,geometry,material,position,color,age:0};
}

export class BladeTrails{
  constructor(root,w){this.root=root;this.w=w;this.pool=[];}
  play(hit){
    let s=this.pool.find(s=>!s.mesh.visible);
    if(!s){
      if(this.pool.length===4)s=this.pool.reduce((a,b)=>a.age>b.age?a:b);
      else{ s=strip(this.root);this.pool.push(s); }
    }
    const {mesh,position,color}=s;
    const strong=hit.action!=='attack',tint=new T.Color(strong?'#ffdc7f':'#dff3ff');
    const [duration,at]=attackTiming(hit.slot,hit.action,hit.swing);
    s.length=strong?.218:.182;s.age=0;mesh.visible=true;
    const a=new T.Vector3(),b=new T.Vector3();
    entry.set(hit.x,hit.y+1.164,hit.z);
    for(let j=0;j<=n;j++){
      const strength=Math.sin(Math.PI*j/n),progress=at+(j-half)*.017/duration;
      trailPair(hit,progress,strength,a,b);
      const show=this.w.sight(entry,a,.009)>.995&&this.w.sight(entry,b,.009)>.995;
      let k=j*2;
      for(const p of [a,b]){
        position.setXYZ(k,p.x,p.y,p.z);
        const alpha=hit.action==='riposte'?.916:p===a?.98:.076;
        color.setXYZW(k,tint.r,tint.g,tint.b,show?strength*alpha:0);k++;
      }
    }
    position.needsUpdate=color.needsUpdate=true;
    this.update(s);
  }
  update(s){
    const t=clamp(s.age/s.length);
    const from=Math.floor(half*t),to=half+Math.round(half*clamp(t*1.279));
    s.geometry.setDrawRange(from*6,(to-from)*6);
    s.material.opacity=clamp((1-t)*1.473);
    if(t>=1)s.mesh.visible=false;
  }
  draw(dt){
    for(const s of this.pool)if(s.mesh.visible){this.update(s);s.age+=dt;}
  }
}
