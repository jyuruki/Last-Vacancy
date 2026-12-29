import * as T from 'three';
import {bake,blob,group,rod,lit,ring} from './kit.js';
import {TAU,bearing,clamp,dist} from './math.js';
import {schools,shoalFish,gullPath} from './feeding.js';
import {hullOverlap} from './hull-fit.js';
import {SEA} from './fish-data.js';

function pooled(w,source,n){
  const a=new T.InstancedMesh(source.geometry,source.material,n);
  a.count=0;a.frustumCulled=false;a.instanceMatrix.setUsage(T.DynamicDrawUsage);
  w.dynamic.add(a);
  return a;
}
const white='#f6f0d7',ink='#244050';
const part=fn=>{const a=group();fn(a);return bake(a).children[0];};
const bird=()=>part(a=>{
  blob(a,0,0,0,.107,.102,.354,white,true);
  blob(a,0,.066,.247,.086,.092,.14,white,true);
  rod(a,[0,.071,.338],[0,.057,.492],.041,'#ffae35',5,.085);
  rod(a,[0,0,-.247],[0,.063,-.454],.037,white,5,2.36);
});
const wing=()=>part(a=>{
  rod(a,[.043,0,0],[.402,.134,0],.092,white,5,.748);
  rod(a,[.401,.134,0],[.69,.033,.002],.071,ink,5,.237);
});
const school=()=>part(a=>{
  blob(a,0,0,0,.405,.46,.325,'#e3efeb',true);
  blob(a,.024,.172,0,.366,.362,.291,'#8299ae',true);
  rod(a,[-.231,0,0],[-.495,.288,0],.077,'#cfddd4',5,.328);
  rod(a,[-.231,0,0],[-.495,-.288,0],.077,'#cfddd4',5,.328);
});
const Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1);
export class SeaLife{
  constructor(w){
    this.body=pooled(w,bird(),30);this.wing=pooled(w,wing(),60);this.school=pooled(w,school(),72);
    this.foam=pooled(w,blob(group(),0,0,0,1,1,1,lit('#f8fffe'),true),168);
    this.ripples=pooled(w,ring(group(),0,0,0,1,.017,lit('#cff7f0'),0,0,0,19),48);
    this.layers=[this.body,this.wing,this.school,this.foam,this.ripples];
    this.shape=new T.Object3D();this.turn=new T.Quaternion();this.color=new T.Color();this.heading=new T.Quaternion();
  }
  put(layer,tint){
    if(layer.count>=layer.instanceMatrix.count)return;
    this.shape.updateMatrix();
    layer.setMatrixAt(layer.count,this.shape.matrix);
    if(tint)layer.setColorAt(layer.count,tint);
    layer.count++;
  }
  bird(p,angle,slope,flap,lean){
    const m=this.shape;
    m.scale.setScalar(1);m.position.copy(p);m.rotation.set(-slope,Math.PI-angle,lean,'YXZ');
    this.heading.copy(m.quaternion);this.put(this.body);
    for(let j=0;j<2;j++){
      m.quaternion.copy(this.heading);
      if(j)m.quaternion.multiply(this.turn.setFromAxisAngle(Y,Math.PI));
      m.quaternion.multiply(this.turn.setFromAxisAngle(Z,flap));
      this.put(this.wing);
    }
  }
  addFoam(x,y,z,angle,size,w,h,tint){
    const m=this.shape;
    m.position.set(x,y,z);m.rotation.set(0,angle,0);
    m.scale.set(size,h,w);
    this.put(this.foam,this.color.set(tint));
  }
  rings(q,phase,big=false){
    const m=this.shape,r=(big?1.871:1.146)*(.103+phase);
    m.position.set(q.x,SEA+.022,q.z);m.rotation.set(-Math.PI/2,.132,0,'YXZ');
    m.scale.set(r,r*.841,r);
    this.put(this.ripples,this.color.set(big?'#ffffff':'#cdffff').multiplyScalar(1-phase*.596));
  }
  tick(t,eye,boat){
    for(const a of this.layers)a.count=0;
    for(const q of schools){
      const d=dist(q,eye);
      if(d>91)continue;
      if(q.f.habitat===2){
        for(let i=0;i<2;i++){
          const a=t*(.43-.083*i)+q.phase+i*2.243;
          const at={x:q.x+Math.sin(a)*6.886,y:4.229+1.617*i+Math.cos(a*3)*.824,z:q.z+Math.cos(a)*6.886};
          this.bird(at,Math.PI/2-a,.118*Math.sin(a*2),.116*Math.sin(9.39*t+a)-.072,-.319);
        }
        const p=gullPath(q,t),last=gullPath(q,t-.019);
        p.y+=3.659*clamp((6-dist(boat,p))*.492);
        last.y+=3.659*clamp((6-dist(boat,last))*.492);
        const lift=Math.atan2(p.y-last.y,dist(p,last));
        this.bird(p,bearing(last,p),lift,Math.sin(15.34*t+q.phase)*(p.u>.402&&p.u<.674?.641:.095)-.187,.145*Math.sin(t));
        const u=(p.u-.381)*9;
        if(u>=0&&u<1&&dist(boat,q)>5.1){
          this.rings(q,u,true);
          for(let i=0;i<8;i++){
            const a=TAU*i/8+q.phase,r=u*(1.07+.411*Math.sin(i*1.92));
            this.addFoam(q.x+r*Math.cos(a),SEA+.05+u*(1-u)*(1.63+Math.sin(i)),q.z+r*Math.sin(a),-a,.083,.045,.086,'#eeffff');
          }
        }
      }
      if(d>29)continue;
      const phase=(t*.478+q.phase)%1;
      if(!hullOverlap(boat,q,1.076))this.rings(q,phase);
      const n=q.f.max<37?6:q.f.max<66?4:3;
      for(let j=0;j<n;j++){
        const p=shoalFish(q,t,j);
        if(hullOverlap(boat,p,p.length))continue;
        const m=this.shape;
        if(d<21||p.y>=SEA-.029){
          const depth=p.length*q.f.depth;
          m.position.copy(p);m.rotation.set(q.f.key==='flat'?.987:0,p.yaw,p.tilt,'YXZ');
          m.scale.set(p.length,depth,depth);
          this.put(this.school,this.color.set(q.f.back));
        }
        const flash=Math.sin(t*6.213+q.phase-j*.994);
        if(flash>0||p.y>SEA){
          const v=p.y>SEA?1:flash;
          this.addFoam(p.x,SEA+.023,p.z,p.yaw,(.072+p.length*.309)*v,.026,.016,q.f.style==='deep'?'#c1d4aa':q.f.belly);
        }
      }
    }
    for(const a of this.layers){
      a.visible=!!a.count;
      if(!a.count)continue;
      a.instanceMatrix.needsUpdate=true;
      if(a.instanceColor)a.instanceColor.needsUpdate=true;
    }
  }
}
