import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clamp, TAU } from './math.js';

export const v3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export function group(parent,x=0,y=0,z=0,yaw=0){
  const a=new T.Group();a.position.set(x,y,z);a.rotation.y=yaw;parent?.add(a);return a;
}
const materials=new Map(),geometries=new Map();
function shared(res){res.userData.shared=true;return res;}
export function mat(color,style='solid'){
  if(color?.isMaterial)return color;
  const key=style+color;
  if(!materials.has(key)){
    let m;
    if(style==='light')m=new T.MeshBasicMaterial({color});
    else if(style==='glass')m=new T.MeshBasicMaterial({color,transparent:true,opacity:.25,depthWrite:false,side:T.DoubleSide});
    else m=new T.MeshLambertMaterial({color,flatShading:true});
    m.userData.style=style;
    materials.set(key,shared(m));
  }
  return materials.get(key);
}
export const lit=c=>mat(c,'light'),glass=c=>mat(c,'glass');
const geometry=(key,make)=>{
  if(!geometries.has(key))geometries.set(key,shared(make()));
  return geometries.get(key);
};
const cube=geometry('cube',()=>new T.BoxGeometry()),plane=geometry('quad',()=>new T.PlaneGeometry());
const gem=geometry('gem',()=>new T.IcosahedronGeometry(1,0)),oval=geometry('orb',()=>new T.IcosahedronGeometry(1,1));
const bevel=geometry('edge',()=>new RoundedBoxGeometry(1,1,1,1,.11));
export function mesh(p,geo,c,x,y,z,w=1,h=1,d=1,ry=0,rz=0,rx=0){
  const a=new T.Mesh(geo,mat(c));
  a.position.set(x,y,z);a.scale.set(w,h,d);a.rotation.set(rx,ry,rz,'YXZ');
  a.castShadow=!a.material.transparent&&!a.material.isMeshBasicMaterial;
  a.receiveShadow=true;p.add(a);return a;
}
export const box=(p,x,y,z,w,h,d,c,ry=0,rz=0,rx=0)=>mesh(p,cube,c,x,y,z,w,h,d,ry,rz,rx);
export const soft=(p,x,y,z,w,h,d,c,ry=0,rz=0,rx=0)=>mesh(p,bevel,c,x,y,z,w,h,d,ry,rz,rx);
export const blob=(p,x,y,z,w,h,d,c,low=false)=>mesh(p,low?gem:oval,c,x,y,z,w,h,d);
export function cyl(p,x,y,z,r,h,c,n=12,top=1,rx=0,rz=0){
  const geo=geometry('c'+n+'/'+top,()=>new T.CylinderGeometry(top,1,1,n));
  return mesh(p,geo,c,x,y,z,r,h,r,0,rz,rx);
}
export function ring(p,x,y,z,r,thick,c,rx=Math.PI/2,ry=0,rz=0,n=24){
  const q=+(thick/r).toFixed(3);
  return mesh(p,geometry('ring'+n+'/'+q,()=>new T.TorusGeometry(1,q,6,n)),c,x,y,z,r,r,r,ry,rz,rx);
}
const up=v3(0,1,0),delta=v3();
export function join(a,from,to,r){
  delta.subVectors(to,from);
  a.position.lerpVectors(from,to,.5);a.scale.set(r,delta.length()||.0001,r);
  a.quaternion.setFromUnitVectors(up,delta.normalize());return a;
}
export const rod=(p,a,b,r,c,n=7,top=1)=>join(cyl(p,0,0,0,r,1,c,n,top),Array.isArray(a)?v3(...a):a,Array.isArray(b)?v3(...b):b,r);
export function beam(p,a,b,w,d,c){
  const s=v3(...a),e=v3(...b);const o=box(p,0,0,0,w,1,d,c);join(o,s,e,1);o.scale.x=w;o.scale.z=d;return o;
}
export function face(p,pts,c,indices=[0,1,2,0,2,3]){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));g.setIndex(indices);g.computeVertexNormals();
  g.computeBoundingBox();
  const center=g.boundingBox.getCenter(v3());
  g.translate(-center.x,-center.y,-center.z);
  return mesh(p,g,c,center.x,center.y,center.z);
}
export function canvasMat(width,height,draw,params={}){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  draw(canvas.getContext('2d'),width,height);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;
  const m=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,...params});
  return m;
}
export function label(p,text,x,y,z,w,h,c='#fff4d3',bg=null,ry=0,font='Bay',rx=0){
  const width=clamp(Math.round(130*w/h),128,1024);
  const material=canvasMat(width,128,(ctx,W,H)=>{
    if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);}
    ctx.font='800 93px '+font+', sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=c;
    ctx.fillText(text,W/2,H*.53,W*.92);
  },{transparent:!bg,depthWrite:!!bg});
  const plate=mesh(p,plane,material,x,y,z,w,h,1,ry,0,rx);
  plate.castShadow=false;return plate;
}
export function print(p,m,x,y,z,w,h,ry=0,rx=0){return mesh(p,plane,m,x,y,z,w,h,1,ry,0,rx);}
let shade;
export function shadow(p,x,z,w,d,y=.012){
  if(!shade)shade=shared(canvasMat(64,64,(ctx)=>{
    const grad=ctx.createRadialGradient(32,32,0,32,32,32);
    grad.addColorStop(0,'rgba(36,19,23,.48)');grad.addColorStop(.48,'rgba(36,19,23,.32)');grad.addColorStop(1,'rgba(21,11,29,0)');
    ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
  }));
  const s=print(p,shade,x,y,z,w,d,0,-Math.PI/2);s.castShadow=false;s.renderOrder=1;return s;
}
const bakedSolid=shared(new T.MeshLambertMaterial({vertexColors:true}));
const bakedLight=shared(new T.MeshBasicMaterial({vertexColors:true}));
const inverse=new T.Matrix4(),localMatrix=new T.Matrix4(),normal=new T.Matrix3(),pos=v3(),norm=v3();
// Small moving details can stay in a merged cell. Keep the original
// primitive as a local transform and upload only its changed vertices.
const details=new WeakMap();
export function adjustable(mesh,travel=.16){
  const span={travel};
  details.set(mesh,span);
  function upload(a,offset,count){
    if(!a.updateRanges.some(q=>q.start===offset*3))a.addUpdateRange(offset*3,count*3);
    a.needsUpdate=true;
  }
  return ()=>{
    const {basis,offset,geo}=span;
    if(!geo)return;
    mesh.updateMatrix();
    localMatrix.multiplyMatrices(basis,mesh.matrix);
    normal.getNormalMatrix(localMatrix);
    const {position:v,normal:n}=mesh.geometry.attributes,{position:t,normal:b}=geo.attributes;
    for(let i=0;i<v.count;i++){
      pos.fromBufferAttribute(v,i).applyMatrix4(localMatrix).toArray(t.array,(i+offset)*3);
      norm.fromBufferAttribute(n,i).applyNormalMatrix(normal).toArray(b.array,(i+offset)*3);
    }
    upload(t,offset,v.count);upload(b,offset,v.count);
  };
}
function combine(group,list,material){
  let vc=0,ic=0;
  for(const m of list){const g=m.geometry;vc+=g.attributes.position.count;ic+=g.index?.count??g.attributes.position.count;}
  const positions=new Float32Array(vc*3),normals=new Float32Array(vc*3),colors=new Uint8Array(vc*3),uv=material.map?new Float32Array(vc*2):null;
  const indices=vc>65535?new Uint32Array(ic):new Uint16Array(ic);
  let offset=0,k=0,spans;
  for(const m of list){
    const span=details.get(m);
    if(span){
      span.offset=offset;
      span.basis=new T.Matrix4().multiplyMatrices(inverse,m.parent.matrixWorld);
      (spans??=[]).push(span);
    }
    localMatrix.multiplyMatrices(inverse,m.matrixWorld);normal.getNormalMatrix(localMatrix);
    const g=m.geometry,att=g.attributes,c=m.material.color;
    for(let i=0;i<att.position.count;i++){
      const j=(i+offset)*3;
      pos.fromBufferAttribute(att.position,i).applyMatrix4(localMatrix).toArray(positions,j);
      norm.fromBufferAttribute(att.normal,i).applyNormalMatrix(normal).toArray(normals,j);
      if(uv){uv[(i+offset)*2]=att.uv.getX(i);uv[(i+offset)*2+1]=att.uv.getY(i);}
      colors[j]=Math.round(c.r*255);colors[j+1]=Math.round(c.g*255);colors[j+2]=Math.round(c.b*255);
    }
    if(g.index)for(let i=0;i<g.index.count;i++)indices[k++]=g.index.array[i]+offset;
    else for(let i=0;i<att.position.count;i++)indices[k++]=i+offset;
    offset+=att.position.count;
    m.removeFromParent();if(!g.userData.shared)g.dispose();
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(positions,3));
  geo.setAttribute('normal',new T.BufferAttribute(normals,3));
  geo.setAttribute('color',new T.BufferAttribute(colors,3,true));
  if(uv)geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  geo.setIndex(new T.BufferAttribute(indices,1));geo.computeBoundingSphere();
  if(spans){
    geo.boundingSphere.radius+=Math.max(...spans.map(s=>s.travel));
    for(const span of spans)span.geo=geo;
  }
  const batch=new T.Mesh(geo,material);batch.receiveShadow=true;batch.castShadow=material===bakedSolid;
  batch.matrixAutoUpdate=false;group.add(batch);batch.userData.batched=true;
  if(material===shade)batch.renderOrder=1;
  return batch;
}
// Merge opaque geometry per spatial cell. Preserve movable subtrees, signs and glass.
export function bake(parent,cell=0){
  parent.updateWorldMatrix(true,true);inverse.copy(parent.matrixWorld).invert();
  const sets=new Map(),empty=[];
  function read(a){
    if(a.userData.mobile||a.userData.batched||!a.visible)return;
    if(a.isMesh){
      const m=a.material;
      if(!m?.userData?.shared||m.transparent&&m!==shade||m.vertexColors)return;
      const target=m===shade?shade:m.isMeshBasicMaterial?bakedLight:bakedSolid;
      const at=a.matrixWorld.elements;
      const key=target.id+(cell?'_'+Math.floor(at[12]/cell)+'_'+Math.floor(at[14]/cell)+'_'+Math.floor(at[13]/10):'');
      if(!sets.has(key))sets.set(key,[[],target]);
      sets.get(key)[0].push(a);
    }
    for(const child of a.children)read(child);
    if(a!==parent&&a.isGroup)empty.push(a);
  }
  read(parent);
  for(const [all,m] of sets.values())combine(parent,all,m);
  for(const obj of empty)if(!obj.children.length)obj.removeFromParent();
  return parent;
}
export function dispose(parent){
  if(!parent)return;
  parent.traverse(obj=>{
    if(obj.geometry&&!obj.geometry.userData.shared)obj.geometry.dispose();
    for(const m of (Array.isArray(obj.material)?obj.material:[obj.material])){
      if(m&&!m.userData.shared){if(m.map&&!m.map.userData.shared)m.map.dispose();m.dispose();}
    }
    if(obj.isInstancedMesh)obj.dispose();
    if(obj.shadow)obj.shadow.dispose();
  });
  parent.removeFromParent();parent.clear();
}
export function clearGroup(p){while(p.children.length)dispose(p.children[0]);}
export function motile(p,...args){const m=group(p,...args);m.userData.mobile=true;return m;}
export function paint(color,mult){return '#'+new T.Color(color).multiplyScalar(mult).getHexString();}
export function glow(p,x,y,z,r,color){
  const c=new T.Color(color).getStyle();
  const m=canvasMat(64,64,(ctx)=>{
    const grad=ctx.createRadialGradient(32,32,0,32,32,32);
    grad.addColorStop(0,c);grad.addColorStop(.23,c.replace('rgb(','rgba(').replace(')',',0.28)'));grad.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
  });
  const s=new T.Sprite(new T.SpriteMaterial({map:m.map,depthWrite:false,blending:T.AdditiveBlending,transparent:true,opacity:.55}));
  s.position.set(x,y,z);s.scale.setScalar(r*2);p.add(s);m.dispose();return s;
}
export function makeLights(scene,kind){
  const outside=kind==='town',eerie=kind==='foyer';
  const sun=new T.DirectionalLight(0xffe1ae,outside?2.25:1.45),hemi=new T.HemisphereLight(0xfff0d6,0xe7b393,1.86);
  scene.add(sun,sun.target,hemi);sun.position.set(17,28,12);
  sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-20,right:20,bottom:-20,top:20,near:.6,far:90});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.025;sun.shadow.bias=-.00025;sun.shadow.radius=2.5;
  if(!outside){
    scene.background=new T.Color(eerie?0x030509:kind==='motel'?0x2a1d2b:0x485471);
    scene.fog=new T.FogExp2(scene.background,eerie?.072:.023);
    hemi.color.set(eerie?0x9696c3:kind==='motel'?0xffd4ad:0xa9bee9);
    hemi.groundColor.set(eerie?0x342439:0x72556a);sun.color.set(eerie?0xc7daed:kind==='motel'?0xffba7e:0xffe8cf);
  }
  return {sun,hemi};
}
export function sky(scene){
  const g=new T.SphereGeometry(330,32,18);
  const uniforms={zenith:{value:new T.Color(0x58b1d8)},rim:{value:new T.Color(0xffdfba)},sunDir:{value:v3(.5,.5,.5)},day:{value:1}};
  const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:'varying vec3 v; void main(){v=position; gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.);}',
    fragmentShader:`varying vec3 v;uniform vec3 zenith,rim,sunDir;uniform float day;
      float hash(vec2 p){return fract(sin(dot(p,vec2(19.31,77.2)))*31942.4);}
      void main(){
        vec3 d=normalize(v); float h=max(0.,d.y);float s=max(0.,dot(d,sunDir));
        vec3 c=mix(rim,zenith,smoothstep(-.06,.7,h));
        c+=day*vec3(1.,.76,.42)*(.34*pow(s,12.)+.43*pow(s,110.)+1.4*smoothstep(.998,.9987,s));
        vec2 q=vec2(atan(d.z,d.x),asin(d.y))*110.;
        float star=step(.992,hash(floor(q)))*(1.-smoothstep(.01,.14,length(fract(q)-.5)));
        c+=vec3(star*(1.-day)*smoothstep(0.,.22,h));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
  const o=new T.Mesh(g,m);o.frustumCulled=false;o.renderOrder=-10;scene.add(o);
  scene.fog=new T.FogExp2(0xffe6c8,.008);
  return o;
}
const color=new T.Color(),low=new T.Color();
export function daylight(space,sec,eye,shadows){
  const phase=(sec/2160-.25)*TAU,alt=Math.sin(phase),light=clamp((alt+.19)*3),dusk=1-clamp(Math.abs(alt)*2.4);
  const {sun,hemi}=space.lights,sk=space.dome,u=sk.material.uniforms;
  sk.position.copy(eye);u.day.value=light;
  u.zenith.value.set(0x111c41).lerp(color.set(0x489cd3),light).lerp(low.set(0xa7709a),dusk*.44);
  u.rim.value.set(0x333e63).lerp(color.set(0xfff2d7),light).lerp(low.set(0xff9969),dusk*.69);
  u.sunDir.value.set(Math.cos(phase),alt,.37).normalize();
  sceneFog(space.scene,u.rim.value);
  sun.intensity=.18+light*2.25;hemi.intensity=.86+light*1.12;
  hemi.color.set(0x91b5f4).lerp(color.set(0xfff8f1),light);hemi.groundColor.set(0x84648e).lerp(color.set(0xe1b697),light);
  sun.color.set(0x87aeff).lerp(color.set(0xfff1d6),light).lerp(low.set(0xff9868),dusk*.63);
  sun.target.position.set(Math.round(eye.x/4)*4,eye.y,Math.round(eye.z/4)*4);
  sun.position.copy(sun.target.position).addScaledVector(u.sunDir.value,38);
  sun.position.y=Math.max(20+eye.y,sun.position.y);
  sun.castShadow=!!shadows&&light>.18;
  space.night=light<.5;
}
function sceneFog(scene,color){scene.fog.color.copy(color);}
