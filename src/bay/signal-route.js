import {group,box,lit,bake,v3} from './kit.js';

// Reverse flood from an explicitly tracked facility. Keep bearings on
// walkable exits without changing survey data or revealing room layouts.
export function wayTo(doors,destination){
  const links=new Map(),result=new Map([[destination,null]]);
  const connect=(a,b,d)=>{
    let from=links.get(a);
    if(!from){from=[];links.set(a,from);}
    from.push({door:d,to:b});
  };
  for(const d of doors){
    if(!d.opened&&(!d.interactable||d.interactable.retired))continue;
    connect(d.a,d.b,d);connect(d.b,d.a,d);
  }
  const queue=[destination];
  for(const source of queue){
    const edges=links.get(source);
    if(!edges)continue;
    for(const {door,to} of edges.sort((a,b)=>+!!b.door.opened-+!!a.door.opened)){
      if(result.has(to))continue;
      result.set(to,{door,to:source,forward:door.a===to});
      queue.push(to);
    }
  }
  return result;
}

function hazardPaint(root){
  const paint=group(root),dark=lit('#372a26'),amber=lit('#ffb73e'),light=lit('#ffe390');
  box(paint,0,0,0,1.77,.006,.278,dark);
  for(const s of [-1,1])box(paint,0,.003, s*.142,1.77,.005,.031,amber);
  for(const x of [-.54,0,.54])for(const s of [-1,1])
    box(paint,x+s*.077,.004,0,.247,.006,.074,light,s*.682);
  for(const s of [-1,1])box(paint,s*.846,.004,0,.074,.006,.278,amber);
  return bake(paint);
}

function aimAt(exit,position){
  const {door:d,forward}=exit;
  if(!d.opened)return {pos:d.pos,kind:'Door'};
  const near=forward?d.A:d.B,far=forward?d.B:d.A;
  const up=far.y-near.y;
  const kind=up>1.1?'Go up':up< -1.1?'Go down':'Passage';
  if(position.distanceToSquared(near)>1.58**2)return {pos:near,kind};
  // A short threshold can leave the next waypoint directly underfoot.
  // Carry the bearing a full step through to the other side.
  return {pos:far.clone().addScaledVector(far.clone().sub(near).normalize(),1.23),kind};
}

export class SignalRoute{
  constructor(site){
    this.site=site;
    // A forest trail has no gates. Rails and street exits use the station
    // chart. Do not turn artificial survey boundaries into waypoints.
    this.gates=!site.n.metroPlan&&site.n.doors?.some(d=>d.interactable);
  }
  update(item,m,room){
    const site=this.site;
    if(!this.gates)return;
    const id=item?.roomId;
    if(item!==this.item){
      this.item=item;
      this.route=item?wayTo(site.n.doors,id):null;
      this.exit=null;
    }
    const exit=m.health>0&&!m.transit?.riding?this.route?.get(room?.id):null;
    this.bearing=exit?aimAt(exit,m.position):null;
    if(!exit){if(this.paint)this.paint.visible=false;this.exit=null;return;}
    if(exit!==this.exit){
      this.exit=exit;this.floorMark(exit);
    }
  }
  floorMark({door:d,forward}){
    if(this.paint)this.paint.visible=false;
    if(!d.interactable||d.width<1.2||d.width>4.6)return;
    const n=this.site.n;
    const facing=v3(0,0,forward?1:-1).applyQuaternion(d.quaternion);
    const center=d.pos.clone().addScaledVector(facing,-.534);
    const width=Math.min(1.77,d.width-.212);
    const floor=n.groundY(center.x,center.z,center.y);
    if(!(Math.abs(floor-center.y)<.156))return;
    for(const x of [-width/2,width/2])for(const z of [-.17,.17]){
      const y=n.groundY(center.x+facing.z*x+facing.x*z,center.z-facing.x*x+facing.z*z,center.y);
      if(!(Math.abs(y-floor)<.014))return;
    }
    const paint=this.paint??=hazardPaint(this.site.root);
    paint.visible=true;paint.position.set(center.x,floor+.012,center.z);
    paint.rotation.y=Math.atan2(facing.x,facing.z);paint.scale.x=width/1.77;
  }
}
