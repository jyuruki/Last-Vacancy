import * as T from 'three';
import {clamp} from './math.js';

const projection=new T.Matrix4(),point=new T.Vector4();

// Project all eight corners of the thin display surface. Homogeneous
// rejection works when the opening is far to the side or behind the eye.
// If a corner crosses the near plane, a full view is safe during passage.
export function aperture(d,cam,width,height){
  const panel=d.sill;
  panel.updateWorldMatrix(true,false);
  projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(panel.matrixWorld);
  let left=1,right=-1,bottom=1,top=-1,behind=0,outside=63;
  for(let i=0;i<8;i++){
    point.set(i&1?.501:-.501,i&2?.501:-.501,i&4?.501:-.501,1).applyMatrix4(projection);
    const {x,y,z,w}=point;
    const mask=(x< -w?1:0)|(x>w?2:0)|(y< -w?4:0)|(y>w?8:0)|(z< -w?16:0)|(z>w?32:0);
    outside&=mask;
    if(w<=cam.near){behind++;continue;}
    left=Math.min(left,x/w);right=Math.max(right,x/w);bottom=Math.min(bottom,y/w);top=Math.max(top,y/w);
  }
  if(outside||behind===8)return;
  const area=d.bounds??={};
  if(behind){
    area.x=area.y=0;area.w=width;area.h=height;return area;
  }
  // Keep a border for the depth of the frame and linear edge sampling.
  area.x=clamp(Math.floor((left+1)*.5*width)-4,0,width);
  area.y=clamp(Math.floor((bottom+1)*.5*height)-4,0,height);
  area.w=clamp(Math.ceil((right+1)*.5*width)+4,0,width)-area.x;
  area.h=clamp(Math.ceil((top+1)*.5*height)+4,0,height)-area.y;
  if(area.w>1&&area.h>1)return area;
}

// Reuse one target across changes in perspective. The scissor rect, camera
// sub-frustum and shader sample transform share the same pixel boundaries.
// A small opening gets more detail, without spending full screen fill-rate.
export function cropPreview(d,view,width,height,box,power,far=false){
  const t=d.target,scale=power?.39:.73;
  const max=Math.max(96,Math.round(Math.max(width,height)*scale));
  const tw=Math.min(max,width),th=Math.min(max,height);
  if(t.width!==tw||t.height!==th)t.setSize(tw,th);
  const budget=width*height*(far?Math.min(.36,scale):scale)**2;
  const {x,y,w,h}=box;
  const factor=Math.min(1,tw/w,th/h,Math.sqrt(budget/(w*h)));
  const px=Math.max(1,Math.floor(w*factor)),py=Math.max(1,Math.floor(h*factor));
  t.viewport.set(0,0,px,py);t.scissor.copy(t.viewport);t.scissorTest=true;
  d.sill.material.uniforms.windowMap.value.set(x,y,px/(tw*w),py/(th*h));
  const aspect=view.aspect;
  view.setViewOffset(width,height,x,height-y-h,w,h);
  if(aspect!==view.aspect){view.aspect=aspect;view.updateProjectionMatrix();}
}
export function needsPreview(d,g,len){
  if(!d.rendered||d.moving||!d.seen)return true;
  const a=d.seen,c=g.camera;
  if(a.width!==g.viewWidth||a.height!==g.viewHeight||a.power!==g.opt.power||a.fov!==c.fov)return true;
  // Reproject immediately while the observer moves. Only throttle the
  // animation behind a still frame, with a smaller distant/power budget.
  if(a.eye.distanceToSquared(c.position)>.000001||a.aim.angleTo(c.quaternion)>.00068)return true;
  return g.elapsed-d.lastRender>=(len>5?.19:g.opt.power?.08:.047)-.0001;
}
export function markPreview(d,g){
  const a=d.seen??={eye:new T.Vector3(),aim:new T.Quaternion()};
  a.eye.copy(g.camera.position);a.aim.copy(g.camera.quaternion);
  a.width=g.viewWidth;a.height=g.viewHeight;a.fov=g.camera.fov;a.power=g.opt.power;
}
