import * as T from 'three';
import {aperture} from './portal-crop.js';

// Reflect the eye through a vertical pane and use its four edges as an
// asymmetric frustum. The bedroom faces -Z and the fitting room faces +X.
export function mirrorCamera(view,a,eye){
  const {nx=0,nz=-1}=a;
  const depth=(eye.x-a.x)*nx+(eye.z-a.z)*nz;
  if(depth<=.017)return false;
  const near=depth+.002,far=depth+23,scale=near/depth;
  view.position.set(eye.x-2*depth*nx,eye.y,eye.z-2*depth*nz);
  view.rotation.y=Math.atan2(-nx,-nz);
  view.near=near;view.far=far;view.aspect=a.width/a.height;
  const dx=-nz*(a.x-eye.x)+nx*(a.z-eye.z),dy=a.y-eye.y,x=a.width*.5,y=a.height*.5;
  view.projectionMatrix.makePerspective((dx-x)*scale,(dx+x)*scale,(dy+y)*scale,(dy-y)*scale,near,far,view.coordinateSystem);
  view.projectionMatrixInverse.copy(view.projectionMatrix).invert();
  view.updateMatrixWorld(true);return true;
}

function glass(world,m){
  const loc=m.localToWorld(new T.Vector3(0,0,.5)),normal=m.getWorldDirection(new T.Vector3());
  const a={x:loc.x,y:loc.y,z:loc.z,nx:normal.x,nz:normal.z,width:m.scale.x,height:m.scale.y};
  const state={sill:m,a,owner:m===world.mirror?'mirror':'fit',camera:new T.PerspectiveCamera(),eye:new T.Vector3(),
    last:-Infinity,dirty:true,changes:[],points:[a],restore:m.material.color.clone()};
  for(const x of [-.473,.473])for(const y of [-.455,.455]){
    state.points.push({x:a.x-a.nz*x*a.width,y:a.y+y*a.height,z:a.z+a.nx*x*a.width});
  }
  state.release=()=>{
    if(!world.mirrorTarget)return;
    m.material.map=null;m.material.color.copy(state.restore);m.material.needsUpdate=true;
    world.mirrorTarget.dispose();world.mirrorTarget=null;
    state.dirty=true;state.last=-Infinity;
  };
  return state;
}
function allocate(world,power){
  const state=world.reflection,m=state.sill;
  // Choose aspect from the glass with one fixed pixel budget for either pane.
  const base=power?168:320;
  const aspect=state.owner==='fit'?state.a.width/state.a.height:.5;
  const width=Math.floor(Math.sqrt(2*aspect)*base),height=Math.floor(width/aspect);
  if(world.mirrorTarget&&world.mirrorTarget.width!==width)state.release();
  if(!world.mirrorTarget){
    const rt=world.mirrorTarget=new T.WebGLRenderTarget(width,height);
    rt.texture.colorSpace=T.SRGBColorSpace;rt.texture.userData.shared=true;
    // The reflected eye looks out from the back of the local +Z face.
    rt.texture.repeat.x=-1;rt.texture.offset.x=1;
    m.material.color.set(0xffffff);m.material.map=rt.texture;m.material.needsUpdate=true;
  }
  return world.mirrorTarget;
}
function show(changes,object,value){
  if(!object||object.visible===value)return;
  changes.push(object,object.visible);object.visible=value;
}
export function reflect(g,w,state,hidden=false){
  const {renderer:r,avatar:rig}=g;
  const old=r.getRenderTarget(),pending=r.shadowMap.needsUpdate;
  const {camera,changes,sill}=state;
  try{
    // The player camera hides parts that would fill the first-person
    // view. Show them in the reflection without changing any joint pose.
    show(changes,sill,false);
    if(!hidden){
      show(changes,rig.root,true);show(changes,rig.head,true);show(changes,rig.neck,true);
      for(const arm of rig.arms){
        show(changes,arm.top,true);show(changes,arm.low,true);show(changes,arm.hand,true);
      }
    }
    for(const other of g.net?.rigs?.values()||[])show(changes,other.name,false);
    r.shadowMap.needsUpdate=false;
    r.setRenderTarget(w.mirrorTarget);r.render(w.scene,camera);
  }finally{
    while(changes.length){const prev=changes.pop();changes.pop().visible=prev;}
    r.shadowMap.needsUpdate=pending;r.setRenderTarget(old);
  }
}

export function homeMirror(g,w,cam,hidden){
  const eye=cam.position,fit=w.fittingMirror;
  const pane=fit&&Math.abs(eye.x-fit.x)<6.45&&Math.abs(eye.z-fit.z)<4.2?fit.pane:w.mirror;
  if(!pane)return;
  if(!w.reflection)w.cleanup.push(()=>w.reflection?.release());
  if(w.reflection?.sill!==pane){
    w.reflection?.release();w.reflection=glass(w,pane);
  }
  const s=w.reflection,a=s.a,power=g.opt.power,off=g.elapsed-s.last;
  const dx=eye.x-a.x,dz=eye.z-a.z,depth=dx*a.nx+dz*a.nz;
  if(depth<.018||Math.abs(dx*a.nz-dz*a.nx)>3.58||Math.abs(a.y-eye.y)>1.82||
    depth>5.98||!aperture(s,cam,g.viewWidth,g.viewHeight)){
    s.dirty=true;
    if(off>(power?1.33:2.84))s.release();
    return;
  }
  const moving=s.eye.distanceToSquared(eye)>.000022;
  if(!s.dirty&&off<(moving?(power?.046:.023):(power?.104:.061))-.0001)return;
  if(!s.points.some(b=>w.sight(eye,b,0,s.owner)>.998)){
    if(off>1.33)s.release();
    s.dirty=true;return;
  }
  if(!mirrorCamera(s.camera,a,eye))return;
  allocate(w,power);
  reflect(g,w,s,hidden);
  s.eye.copy(eye);s.last=g.elapsed;s.dirty=false;
}
