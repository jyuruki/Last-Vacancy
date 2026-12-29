import * as T from 'three';
import {segmentBox} from './math.js';

// Drag the projected footprint by the finger's displacement. A hit high
// on a cabinet still has a stable ground anchor, even above the horizon.
export function pickFootprint(camera,p,rect,width,height){
  const far=new T.Vector3(2*p.x/width-1,1-2*p.y/height,.8).unproject(camera);
  far.sub(camera.position).setLength(12).add(camera.position);
  const body={...rect,y:rect.y+rect.h/2};
  if(segmentBox(camera.position,far,body,.15)>1)return null;
  const foot=new T.Vector3(rect.x,rect.y,rect.z).project(camera);
  if(foot.z>1||foot.z< -1)return null;
  return {dx:(foot.x+1)*width/2-p.x,dy:(1-foot.y)*height/2-p.y};
}

export function dropPoint(g,p,offset,level){
  const x=p.x+offset.dx,y=p.y+offset.dy;
  const at=g.floorPoint(x,y,level);
  if(!at)return null;
  at.sx=x;at.sy=y;return at;
}

export function projectWall(camera,p,face,width,height){
  const dir=new T.Vector3(p.x/width*2-1,1-2*p.y/height,.5).unproject(camera).sub(camera.position);
  const axis=Math.abs(Math.sin(face.rot))>.7?'x':'z';
  if(Math.abs(dir[axis])<.00001)return null;
  const k=(face[axis]-camera.position[axis])/dir[axis];
  return k>0?camera.position.clone().addScaledVector(dir,k):null;
}
