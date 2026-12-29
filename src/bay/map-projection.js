import {clamp,wrap} from './math.js';
import {castDeck,mapHeight} from './geography.js';

export const tiltAngle=.954,vertical=Math.PI/2;
export function mapPoint(view,p,w,h){
  const {turn,k}=view,angle=view.pitch??vertical,s=Math.sin(turn),c=Math.cos(turn);
  const dx=p.x-view.x,dz=p.z-view.z,dy=(p.y||0)-(view.y||0);
  return {x:w/2+(dx*c-dz*s)*k,z:h/2+((dx*s+dz*c)*Math.sin(angle)-dy*Math.cos(angle))*k};
}
export function mapPlane(view,p,w,h,y=0){
  const angle=view.pitch??vertical,c=Math.cos(view.turn),s=Math.sin(view.turn);
  const x=(p.x-w/2)/view.k,z=((p.z-h/2)/view.k+(y-(view.y||0))*Math.cos(angle))/Math.sin(angle);
  return {x:view.x+x*c+z*s,z:view.z-x*s+z*c,y};
}
export function mapWorld(view,p,w,h){
  const at=mapPlane(view,p,w,h),slope=1/Math.tan(view.pitch??vertical);
  if(at.x>95||at.z>90){
    const road=castDeck(at.x,at.z,Math.sin(view.turn)*slope,Math.cos(view.turn)*slope);
    if(road)return road;
  }
  const height=mapHeight(at.x,at.z);
  return mapPlane(view,p,w,h,height<0?-.724:height);
}
export function mapGesture(view,a,b,w,h,level){
  const before=mapPlane(view,a,w,h,level);
  if(a.len&&b.len){
    view.k=clamp(view.k*b.len/a.len,.19,16);
    view.turn=wrap(view.turn+b.ang-a.ang);
  }
  const after=mapPlane(view,b,w,h,level);
  view.x=clamp(view.x+before.x-after.x,-207,551);
  view.z=clamp(view.z+before.z-after.z,-178,537);
}
export function framePath(view,path,w,h){
  if(!path.length)return;
  const s=Math.sin(view.pitch),c=Math.cos(view.pitch);
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
  for(const p of path){
    const z=p.z*s-(p.y||0)*c;
    x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,z);z1=Math.max(z1,z);
  }
  view.turn=0;view.y=0;
  view.k=clamp(Math.min(Math.max(100,w-111)/(x1-x0+21),Math.max(104,h-123)/(z1-z0+21)),.18,11.5);
  view.x=(x0+x1)/2+12/view.k;view.z=((z0+z1)/2-4/view.k)/s;
}
export function alignCamera(camera,view,x,y,width,height){
  const k=view.k,a=view.pitch??vertical,c=Math.cos(view.turn),s=Math.sin(view.turn),sin=Math.sin(a),cos=Math.cos(a);
  camera.left=-x/k;camera.top=y/k;camera.bottom=-(height-y)/k;camera.right=(width-x)/k;
  camera.up.set(-s*sin,cos,-c*sin);
  camera.position.set(view.x+890*s*cos,(view.y||0)+890*sin,view.z+890*c*cos);
  camera.lookAt(view.x,view.y||0,view.z);
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
}
