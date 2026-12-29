import {group,box,beam,cyl,lit,bake} from './kit.js';
import {dist} from './math.js';
import {roomAt} from './bell-routes.js';
import {destination,markPath,nextGuide} from './bell-trail.js';
import {bronze,iron,pearl} from './bell-stone.js';

// Optional and local to the reader. The same room may contain four different
// routes through the graph, without creating four sets of signs for anyone.
export function pathLights(w,route){
  const g=w.g,marker=group(w.dynamic),gold=lit('#ffd886');
  const inlay=group(marker);
  for(const t of [-1,1]){
    for(const z of [.14,.671,1.202]){
      beam(inlay,[0,.093,z-.25],[t*.384,.093,z+.061],.116,.032,gold);
      beam(inlay,[0,.059,z-.26],[t*.414,.059,z+.081],.158,.032,iron);
    }
    const m=group(marker,t*1.791,0,0);
    cyl(m,0,.137,0,.187,.274,iron,6,.747);
    cyl(m,0,.4,0,.114,.384,gold,6,.773);
    cyl(m,0,.606,0,.183,.125,bronze,6,.593);
    box(m,0,.849,0,.121,.121,.121,lit(pearl),0,Math.PI/4);
  }
  bake(inlay);inlay.userData.mobile=true;
  bake(marker);marker.visible=false;
  let delay=0,prev='',last={x:Infinity,z:0};
  w.update.push((dt,p)=>{
    const r=g.bell.route(route.key),hero=g.s.bell,dest=r&&destination(r,hero);
    if(!dest||g.world!==w||r.id!==w.routeId){marker.visible=false;prev='';return;}
    delay-=dt;
    const key=dest.id+'#'+r.cleared.length;
    if(key===prev&&delay>0&&dist(last,p)<.833)return;
    prev=key;last.x=p.x;last.z=p.z;delay=.253;
    const current=roomAt(r,p,-.19);
    if(current?.id===dest.id){
      marker.visible=false;markPath(r,hero,'');g.save();return;
    }
    const guide=nextGuide(r,p,dest.id);
    const point=guide?.point;
    marker.visible=!!point;
    if(!point)return;
    const {x,y,z,yaw}=point;
    marker.position.set(x,y,z);marker.rotation.y=-yaw;
    const behind=w.ground(x-1.234*Math.sin(yaw),z+1.234*Math.cos(yaw),y,1.366);
    inlay.rotation.x=Math.abs(behind-y)>.982?0:Math.atan((y-behind)/1.234);
  });
}
