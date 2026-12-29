import * as T from 'three';
import {forward} from './math.js';
import {swingAngle} from './hinge.js';
import {inFrame,transformFrame} from './space.js';

// The hardware and panels use the exact geometry of the source door.
// Only the transform is different. This group lives in the other scene
// for the duration of a preview pass and is clipped by its doorway.
function farPanel(d){
  if(!d.far){
    const frame=new T.Group(),pin=new T.Group(),panel=d.leaf.clone();
    panel.visible=true;pin.position.x=-d.width*.5;
    pin.add(panel);frame.add(pin);
    d.far={frame,pin};
  }
  const {frame,pin}=d.far;
  frame.position.set(d.exit.x,d.exit.y,d.exit.z);frame.rotation.y=-d.exit.dir;
  pin.rotation.y=swingAngle(d);return frame;
}

export function viewSide(d,cam){
  const back=inFrame(d,cam).z<0;
  const wait=!d.rendered||!d.ready;
  // While the destination loads a normal closed door occludes the opening.
  // The back is a stationary twin of the original panel even at full swing.
  d.back.visible=back||wait;
  d.sill.visible=!back&&!wait;
  d.leaf.visible=!back&&!wait&&d.t<.33;
  return !back;
}
export function previewCamera(d,cam){
  const view=d.camera??=new T.PerspectiveCamera();
  view.copy(cam,false);
  const p=transformFrame(d,d.exit,cam.position);
  view.position.set(p.x,p.y,p.z);
  const rotation=d.viewRotation??=new T.Quaternion();
  rotation.setFromAxisAngle(up,d.dir-d.exit.dir);view.quaternion.premultiply(rotation);
  view.near=.019;view.updateProjectionMatrix();view.updateMatrixWorld(true);
  return view;
}
const up=new T.Vector3(0,1,0);
export function drawPassage(g,d,view){
  const r=g.renderer,dest=d.dest,reciprocal=dest.portals.find(a=>a.portal===g.world.id);
  const backup=reciprocal?.root.visible,old=r.getRenderTarget(),prev=r.clippingPlanes;
  const panel=farPanel(d),shadow=r.shadowMap?.needsUpdate;
  const f=forward(d.exit.dir),plane=d.cut??=new T.Plane();
  plane.normal.set(f.x,0,f.z);
  // Keep the frame clear of geometry behind the far wall, including the
  // reciprocal handle. Source geometry fills the thin edge of the cut.
  plane.constant=-(f.x*d.exit.x+f.z*d.exit.z)-.009;
  const clips=d.clips??=[plane];
  const elapsed=g.elapsed-(d.lastRender??(g.elapsed-1/30));
  try{
    if(reciprocal)reciprocal.root.visible=false;
    if(r.shadowMap)r.shadowMap.needsUpdate=false;
    dest.scene.add(panel);
    dest.lighting(view.position,false);
    dest.peek?.(Math.min(.115,elapsed),view);
    r.clippingPlanes=clips;r.setRenderTarget(d.target);r.clear();
    r.render(dest.scene,view);
    d.rendered=true;d.lastRender=g.elapsed;
  }finally{
    panel.removeFromParent();
    if(r.shadowMap)r.shadowMap.needsUpdate=shadow;
    if(reciprocal)reciprocal.root.visible=backup;
    r.setRenderTarget(old);r.clippingPlanes=prev;
  }
}
