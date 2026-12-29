import {dist} from './math.js';
import {canOperate} from './hinge.js';

// Prefer a legal placement on this side. When the route instead hits a
// closed house door, Interact works its latch without putting the box down.
// An open leaf, shop door or the Impossible Door cannot leave edit mode.
export function carryDoor(world,p,mode){
  const doors=world.houseLayer?.doorList;
  if(!doors||mode.drag||mode.grip||p.air||p.pitch>1.04)return;
  const ax=Math.sin(p.yaw),az=-Math.cos(p.yaw);
  let nearest,depth=2.48;
  for(const d of doors){
    if(d.portal||d.open&&d.t>.936||d.focus.removed||Math.abs(p.y-d.y)>.49||
      Math.abs(p.x-d.x)>2.6||Math.abs(p.z-d.z)>2.6)continue;
    const c=Math.cos(d.dir),s=Math.sin(d.dir),normal=az*c-ax*s;
    if(Math.abs(normal)<.235)continue;
    const dx=d.x-p.x,dz=d.z-p.z;
    const t=(dz*c-dx*s)/normal;
    if(t<.04||t>depth||Math.abs((dx-t*ax)*c+(dz-t*az)*s)>d.width*.5+.036)continue;
    if(!mode.reason&&mode.next&&dist(p,mode.next)<t-.12)continue;
    if(!canOperate(world,d,{...p,space:world.id,held:'place'}))continue;
    nearest=d;depth=t;
  }
  return nearest;
}
