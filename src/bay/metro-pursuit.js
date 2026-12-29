// A metro escalator is one sloping passage in the room graph. Two long
// handrails divide its surface into three separate walkable lanes. A route to
// the room centre would project a rider onto a flat floor above or below it.
function flight(n,position){
  const place=n.physics._passageAt(position),p=place?.passage;
  if(!p||p.navigationOnly||p.path.length!==4||n.rooms[p.a]?.metroKind!=='hall'||
    n.rooms[p.b]?.metroKind!=='platform'||!n.physics._open(p))return;
  const {x,z}=p.normal,start=p.path[0];
  const side=(position.z-start.z)*x-(position.x-start.x)*z;
  const lane=Math.abs(side)<p.width/3?0:Math.sign(side);
  return {p,lane,depth:place.depth,total:p.depths[3]};
}
function landing({p,lane},bottom,out=0){
  const end=p.path[bottom?3:0].clone(),side=lane*p.width*2/3,v=p.normal;
  end.x-=v.z*side;end.z+=v.x*side;
  return end.addScaledVector(v,bottom?out:-out);
}
function useBottom(n,p,room){
  if(room===p.a)return false;
  if(room===p.b)return true;
  const a=n.physics._roomChain(p.a,room),b=n.physics._roomChain(p.b,room);
  if(!a&&!b)return;
  return !!b&&(!a||b.length<a.length);
}

// MetroService supplies the player's footing inside a moving carriage.
// Residents and their entrance checks must keep using the fixed decks.
// Inherit the live room graph, service barriers and ray tests without
// changing the player's floor, copying the map or retaining a train pose.
export function residentWorld(world){
  if(!world.metroPlan||!world.physics?.groundY)return world;
  const stable=Object.create(world);
  stable.groundY=world.physics.groundY.bind(world.physics);
  return stable;
}

// A ceiling is a solid slab too. A height probe beside a long escalator
// can return the top of the tunnel at the player's height. roomAt() finds
// the nearest room even in that void. Require an authored floor or ramp.
export function metroFooting(n,room,point){
  const floor=n.physics.rooms?.[room?.id];
  if(!floor)return false;
  if(Math.abs(point.y-floor.center.y)<=.52&&
     Math.abs(point.x-floor.center.x)<=floor.half[0]+.04&&
     Math.abs(point.z-floor.center.z)<=floor.half[1]+.04)return true;
  const site=n.physics._passageAt(point);
  return !!site&&Math.abs(point.y-site.center.y)<=.45&&n.physics._open(site.passage);
}

// Use the mouths of the lanes when the crew is on a flight. Let the
// ordinary cover, spacing and warning checks choose between them.
export function stationEntries(n,position,add){
  const stair=flight(n,position);
  if(!stair)return;
  const {p,depth,total}=stair;
  for(const bottom of [false,true]){
    const distance=bottom?total-depth:depth;
    if(distance>44)continue;
    const mouth=landing({p,lane:0},bottom,1.32),gap=p.width*2/3;
    // At a long flight's end the opposite landing can be out of range
    // while the crew occupies all three lanes. Check the side aisles too.
    const offsets=distance<8?[-10.5,-5.9,-gap,0,gap,5.9,10.5]:[-gap,0,gap];
    for(const offset of offsets){
      const q=mouth.clone();
      q.x-=p.normal.z*offset;q.z+=p.normal.x*offset;
      const y=n.groundY(q.x,q.z,q.y);
      if(Math.abs(q.y-y)<.45){q.y=y;add(q,true);}
    }
  }
}

export function stationChase(n,from,to){
  if(!n.metroPlan||!n.physics?._passageAt)return;
  const start=flight(n,from),end=flight(n,to);
  if(!start&&!end)return;
  if(start&&start.p===end?.p){
    if(start.lane===end.lane)return [to];
    // Both on the slope but separated by a rail. Go around the nearer end
    // of that rail before entering the other lane. Choose by total distance.
    const bottom=start.depth+end.depth>start.total;
    return [landing(start,bottom),landing(end,bottom),to];
  }
  if(start&&Math.min(start.depth,start.total-start.depth)>.16){
    const target=n.roomAt(to);
    if(!target)return;
    const bottom=useBottom(n,start.p,target.id);
    if(bottom!=null)return [landing(start,bottom,.31)];
  }
  if(!end)return;
  const origin=n.roomAt(from);
  if(!origin||origin.opened===false)return;
  const bottom=useBottom(n,end.p,origin.id);
  if(bottom==null)return;
  const gate=landing(end,bottom);
  // Leave the ordinary interior and street navigation in charge of the
  // approach. The last waypoint is already aligned before the rail starts.
  const path=n.path(from,gate);
  if(!path?.length)return;
  if(path.at(-1).distanceToSquared(gate)>.01)path.push(gate);
  path.push(to);
  return path;
}
