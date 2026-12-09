// These records only connect the browser's pursuit/map systems to the C++
// city's captured footprints. Floors, walls, stairs and shop furnishings are
// rendered and collided from the native geometry, never rebuilt here.
const STREET_FLOOR=1500;
const boundsOf=points=>[
  [Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1]))],
  [Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))]
];
const inside=(bounds,p,margin=0)=>p[0]>=bounds[0][0]-margin&&p[0]<=bounds[1][0]+margin&&p[1]>=bounds[0][1]-margin&&p[1]<=bounds[1][1]+margin;

function blocked(block,p,margin=48) {
  if((block.obstacles||[]).some(b=>inside(b,p,margin)))return true;
  for(const box of block.angledObstacles||[]){
    const yaw=box.yaw*Math.PI/180,c=Math.cos(yaw),s=Math.sin(yaw),x=p[0]-box.center[0],y=p[1]-box.center[1];
    if(Math.abs(x*c+y*s)<box.size[0]/2+margin&&Math.abs(-x*s+y*c)<box.size[1]/2+margin)return true;
  }
  return false;
}

function seam(a,b) {
  const ca=[(a.bounds[0][0]+a.bounds[1][0])/2,(a.bounds[0][1]+a.bounds[1][1])/2];
  const cb=[(b.bounds[0][0]+b.bounds[1][0])/2,(b.bounds[0][1]+b.bounds[1][1])/2];
  let axis;
  if(Math.abs(a.bounds[1][0]-b.bounds[0][0])<1||Math.abs(b.bounds[1][0]-a.bounds[0][0])<1)axis=0;
  else if(Math.abs(a.bounds[1][1]-b.bounds[0][1])<1||Math.abs(b.bounds[1][1]-a.bounds[0][1])<1)axis=1;
  else return null;
  const across=1-axis,sign=Math.sign(cb[axis]-ca[axis]);
  const boundary=sign>0?a.bounds[1][axis]:a.bounds[0][axis];
  const low=Math.max(a.bounds[0][across],b.bounds[0][across])+100;
  const high=Math.min(a.bounds[1][across],b.bounds[1][across])-100;
  // Source Neighbors includes diagonal blocks. Only a shared edge supplies a
  // pedestrian connection; touching corners have no capsule-width opening.
  if(high<=low)return null;
  const candidates=[];
  for(const block of [a,b])for(const path of [block.lane||[],...(block.branches||[])])for(const p of [path[0],path[path.length-1]])
    if(p&&Math.abs(p[axis]-boundary)<1&&p[across]>=low&&p[across]<=high)candidates.push(p[across]);
  candidates.push((low+high)/2);
  for(let p=low;p<=high;p+=100)candidates.push(p);
  for(const coordinate of candidates){
    const p=[0,0,STREET_FLOOR],q=[0,0,STREET_FLOOR];
    p[axis]=boundary-sign*90;q[axis]=boundary+sign*90;
    p[across]=q[across]=coordinate;
    if(!blocked(a,p)&&!blocked(b,q))return [p,q];
  }
  return null;
}

const footprint=box=>{
  const yaw=box.yaw*Math.PI/180,c=Math.cos(yaw),s=Math.sin(yaw);
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>{
    x*=box.size[0]/2;y*=box.size[1]/2;
    return [box.center[0]+x*c-y*s,box.center[1]+x*s+y*c];
  });
};

export function addNativeCityNavigation(data,plan) {
  if(!data.city?.blocks?.length)return data;
  const originalCount=data.rooms.length,rooms=data.rooms.slice(),passages=data.passages.slice(),interiors=data.interiors.slice();
  const roomOpen=data.roomOpen?.slice()||rooms.map(()=>true),openEdges=data.openEdges?.slice()||[];
  const city=data.city,blocks=new Map(),stationMap=new Map(plan.stations.map(s=>[s.id,s]));
  const navRoom=(name,bounds,floor,height,zone,kind,extra={})=>{
    const id=rooms.length,center=[(bounds[0][0]+bounds[1][0])/2,(bounds[0][1]+bounds[1][1])/2,floor];
    rooms.push({id,module:70,name,center,half:[(bounds[1][0]-bounds[0][0])/2,(bounds[1][1]-bounds[0][1])/2],height,
      district:0,districtSeed:0,zone,role:0,bay:[-1,0,0,0],metroKind:kind,navigationOnly:true,...extra});
    roomOpen.push(true);
    // Empty node arrays deliberately request the existing collision-derived
    // route search. A source wall or cupboard remains authoritative there.
    interiors.push({room:id,origin:center,nodes:[],next:[],distances:[],
      obstacles:extra.navigationObstacles||[],masses:(extra.navigationAngledObstacles||[]).map(footprint),
      platforms:[],stairs:[],nativeCity:true,navigationMargin:.39});
    return id;
  };
  const link=(a,b,path,half=120,kind='city')=>{
    const first=path[0],last=path[path.length-1],dx=last[0]-first[0],dy=last[1]-first[1];
    const side=Math.abs(dx)>Math.abs(dy)?(dx>0?1:0):(dy>0?3:2);
    const id=passages.length;
    passages.push({a,b,side,path,width:half,widths:path.map(()=>half),style:0,
      gateDepth:Math.hypot(dx,dy)/2,navigationOnly:true,navigationKind:kind});
    openEdges.push(id);
    return id;
  };
  for(const [index,block] of city.blocks.entries()){
    const exit=city.exits[block.station],source=data.rooms[exit?.room],station=stationMap.get(source?.stationId);
    const roomId=navRoom((station?.name||'Terminal Zero')+(block.plaza?' station plaza':' district'),block.bounds,STREET_FLOOR,340,
      station?.id??-1,block.plaza?'plaza':'street',{cityBlock:block.id??index,districtSeed:block.seed,cityDistrict:block.district,
        navigationObstacles:[...(block.obstacles||[]),...(block.navigationShafts||[])],navigationAngledObstacles:block.angledObstacles||[]});
    blocks.set(block.id??index,{...block,roomId});
    if(station&&station.plazaRoom===undefined)station.plazaRoom=roomId;
  }
  for(const [id,block] of blocks)for(const next of block.neighbors||[]){
    if(next<=id)continue;
    const neighbor=blocks.get(next);
    if(!neighbor)throw new Error('Terminal Zero native city references a missing neighbour.');
    const path=seam(block,neighbor);
    if(path)link(block.roomId,neighbor.roomId,path);
  }
  const atBlock=p=>[...blocks.values()].find(b=>inside(b.bounds,p));
  for(const exit of city.exits||[]){
    const source=data.rooms[exit.room],station=stationMap.get(source?.stationId),block=atBlock(exit.landing);
    if(!source||!block)throw new Error('Terminal Zero native street exit is disconnected from its city.');
    const wall=exit.wall,base=[wall[0]-300,wall[1],wall[2]],top=[exit.hole[0][0],wall[1],exit.landing[2]];
    const path=[exit.door.slice(),wall.slice(),base,top,exit.landing.slice()];
    link(exit.room,block.roomId,path,245,'exit');
    if(station){station.exit={roomId:exit.room,cityRoomId:block.roomId,wall,landing:exit.landing};station.plazaRoom=block.roomId;}
  }
  for(const block of blocks.values())for(const lot of block.lots||[]){
    const navigation=lot.navigation;
    if(!navigation?.floors?.length)continue;
    const levels=new Map([[0,block.roomId]]);
    const station=stationMap.get(rooms[block.roomId].zone);
    const store={name:lot.name,trade:lot.trade||lot.name,floors:[block.roomId],source:lot};
    for(const floor of navigation.floors){
      if(floor.level===0)continue;
      const outline=floor.outline||navigation.outline;
      const elevation=floor.height??lot.center[2]+floor.level*(navigation.floorHeight||340);
      const id=navRoom(floor.label||lot.name,boundsOf(outline),elevation,navigation.floorHeight||340,rooms[block.roomId].zone,'shop',
        {cityBlock:block.id,cityLot:lot.name,navigationFootprint:outline,sourceFloor:floor.level,districtSeed:lot.seed,
          navigationObstacles:floor.obstacles||[],navigationAngledObstacles:floor.angledObstacles||[]});
      levels.set(floor.level,id);store.floors.push(id);
    }
    for(const stair of navigation.stairs||[]){
      const low=stair.level??Math.round((stair.foot[2]-lot.center[2])/(navigation.floorHeight||340));
      const a=levels.get(low),b=levels.get(low+1);
      if(a===undefined||b===undefined)throw new Error('Terminal Zero native shop stairs have no matching floor.');
      link(a,b,stair.path||[stair.foot,stair.top],(stair.width||218)/2,'shop-stairs');
    }
    station?.shops.push(store);
  }
  // The capture assigns static city drawings -(blockIndex+2), reserving -1
  // for the skyline. Transfer only ownership; all captured transforms, vertex
  // arrays and collision flags remain untouched.
  const owner=id=>id<=-2?(blocks.get(-id-2)?.roomId??id):id;
  const records=list=>(list||[]).map(record=>record.room<=-2?{...record,room:owner(record.room)}:record);
  const shapes=data.shapes.map(shape=>{
    if(shape[12]>-2)return shape;
    const result=shape.slice();result[12]=owner(shape[12]);return result;
  });
  return {...data,rooms,passages,interiors,roomOpen,openEdges,shapes,meshes:records(data.meshes),texts:records(data.texts),
    lights:records(data.lights),externalMeshes:records(data.externalMeshes),nativeRoomCount:originalCount};
}

/** A streamed block keeps exactly the same source transforms and buffers. Only
 * renderer ownership changes from the C++ sentinel to its existing city room.
 */
export function remapNativeCityChunk(data,chunk){
  const room=data.rooms.find(room=>room.navigationOnly&&room.cityBlock===chunk.blockId&&
    (room.metroKind==='street'||room.metroKind==='plaza'));
  if(!room)throw new Error('The native city detail block has no matching navigation region.');
  const sentinel=-(chunk.blockId+2);
  const records=list=>(list||[]).map(record=>record.room===sentinel?{...record,room:room.id}:record);
  const shapes=(chunk.shapes||[]).map(shape=>{
    if(shape[12]!==sentinel)return shape;
    const result=shape.slice();result[12]=room.id;return result;
  });
  return {...chunk,roomId:room.id,shapes,meshes:records(chunk.meshes),texts:records(chunk.texts),
    lights:records(chunk.lights),externalMeshes:records(chunk.externalMeshes)};
}
