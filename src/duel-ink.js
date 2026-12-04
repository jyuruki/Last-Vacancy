import * as THREE from 'three';

export const up=new THREE.Vector3(0,1,0), east=new THREE.Vector3(1,0,0), north=new THREE.Vector3(0,0,1);
export const tau=2*Math.PI, unit=n=>Math.max(0,Math.min(1,n));
export const radial=angle=>new THREE.Vector3(Math.sin(angle),0,Math.cos(angle));
export const sideOf=direction=>new THREE.Vector3(direction.z,0,-direction.x);
export const at=(p,axis,length,second,offset=0)=>{
  const result=p.clone().addScaledVector(axis,length);
  return second?result.addScaledVector(second,offset):result;
};
const down=new THREE.Vector3(0,-1,0);
const vertexShader=`
  attribute vec3 startPoint, endPoint;
  attribute vec4 stroke;
  attribute float lineWidth;
  varying vec4 ink;
  void main(){
    vec3 delta=endPoint-startPoint;
    vec3 normal=cross(delta,cameraPosition-.5*(startPoint+endPoint));
    vec3 side=normal*inversesqrt(max(.00000001,dot(normal,normal)));
    vec3 world=mix(startPoint,endPoint,position.x)+side*(position.y*lineWidth);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.); ink=stroke;
  }`;
const fragmentShader=`varying vec4 ink;void main(){gl_FragColor=ink;
  #include <colorspace_fragment>
}`;

// A single instanced mesh carries every stroke of a cast in both eyes. Buffers
// stay allocated until the cast ends. Each update uploads only its used range.
export class DuelInk {
  constructor(world){
    this.world=world; this.planes=new Map();this.nextFrame=-1;
    this.count=0;this.color=[1,1,1];this.alpha=1;
    const geometry=new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute([0,-1,0,1,-1,0,1,1,0,0,1,0],3));
    geometry.setIndex([0,1,2,0,2,3]);geometry.instanceCount=0;
    const attribute=(key,size)=>{
      const value=new THREE.InstancedBufferAttribute(new Float32Array(4096*size),size);
      value.setUsage(THREE.DynamicDrawUsage);geometry.setAttribute(key,value);return value;
    };
    this.start=attribute('startPoint',3);this.end=attribute('endPoint',3);
    this.stroke=attribute('stroke',4);this.width=attribute('lineWidth',1);
    this.mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({vertexShader,fragmentShader,transparent:true,side:THREE.DoubleSide,depthWrite:false,toneMapped:false}));
    this.mesh.name='Duel warning and impact strokes';this.mesh.frustumCulled=false;this.mesh.renderOrder=2;
  }
  line(a,b,width){
    if(this.count>=this.start.count)return;
    const n=this.count++;this.start.setXYZ(n,a.x,a.y,a.z);this.end.setXYZ(n,b.x,b.y,b.z);
    this.stroke.setXYZW(n,...this.color,this.alpha);this.width.setX(n,width);
  }
  finish(){
    this.mesh.geometry.instanceCount=this.count;
    for(const attr of [this.start,this.end,this.stroke,this.width]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,attr.itemSize*this.count);attr.needsUpdate=true;
    }
  }
  floor(p){
    const x=Math.round(p.x/.55),y=Math.round(p.y/.55),z=Math.round(p.z/.55),key=`${x},${y},${z}`;
    let plane=this.planes.get(key);
    if(plane===undefined){
      const origin=new THREE.Vector3(x*.55,y*.55+.78,z*.55),normal=new THREE.Vector3();
      const dist=this.world.raycastDistance?.(origin,down,1.93,null,normal)??1.93;
      plane=null;
      if(dist<1.93&&normal.y>.42){origin.y-=dist;plane=new THREE.Plane().setFromNormalAndCoplanarPoint(normal,origin);}
      this.planes.set(key,plane);
    }
    const q=p.clone();q.y+=plane ? .07-plane.distanceToPoint(q)/plane.normal.y : .06;return q;
  }
  track(a,b,width){
    const steps=Math.max(1,Math.min(40,Math.ceil(a.distanceTo(b)/.65)));let previous=this.floor(a);
    for(let j=1;j<=steps;j++){
      const next=this.floor(a.clone().lerp(b,j/steps));this.line(previous,next,width);previous=next;
    }
  }
  arc(p,u,v,width,n=26,span=1,ground=false){
    let previous=at(p,u,1);if(ground)previous=this.floor(previous);
    for(let j=1;j<=n;j++){
      const angle=tau*span*j/n;
      let next=at(p,u,Math.cos(angle),v,Math.sin(angle));if(ground)next=this.floor(next);
      this.line(previous,next,width);previous=next;
    }
  }
  circle(p,r,width){if(r>.01)this.arc(p,at(new THREE.Vector3(),east,r),at(new THREE.Vector3(),north,r),width,r>3?42:24,1,true);}
  boundary(z,width){
    const {a,b,radius:r}=z;
    if(a.distanceToSquared(b)<.000001){this.circle(a,r,width);this.circle(a,z.inner,width);return;}
    const d=b.clone().sub(a).setY(0).normalize().multiplyScalar(r),s=sideOf(d);
    this.track(at(a,s,1),at(b,s,1),width);this.track(at(a,s,-1),at(b,s,-1),width);
    this.arc(a,s,d.clone().negate(),width,12,.5,true);this.arc(b,s.clone().negate(),d,width,12,.5,true);
  }
  crystal(p,u,v,width){
    for(const s of [-1,1]){const mid=at(p,v,s);this.line(at(p,u,-1),mid,width);this.line(mid,at(p,u,1),width);}
  }
  bolt(a,b,time,width){
    const side=sideOf(b.clone().sub(a).setY(0).normalize()),clock=Math.floor(time*17);let prev=a;
    for(let j=1;j<=16;j++){
      const q=a.clone().lerp(b,j/16);
      if(j<16)q.addScaledVector(side,.19*Math.sin(clock+j*9.19)).y+=.14*Math.cos(clock*3+j*7.4);
      this.line(prev,q,width);if(j%4===2)this.line(q,at(q,side,j%8===2?.36:-.36),width*.4);prev=q;
    }
  }
  sparks(p,r,height,t,count){
    for(let j=0;j<count;j++){
      const f=(t+.069*j)%1,d=radial(j*2.39996).multiplyScalar(r*(.55+.45*Math.abs(Math.sin(j*7))));
      const fly=u=>at(p,d,u,up,4*height*u*(1-u));this.line(fly(Math.max(0,f-.1)),fly(f),.04-.03*f);
    }
  }
}
