// The printworks and similar layouts use thin room-height panels to close
// off irregular corners. Empty floor still exists behind them. Navigation
// can snap an isolated point to a nearby node on the opposite side of a
// panel, hiding the obstruction on the very first leg of a proposed entry.
const indices=new WeakMap();
function index(data){
  let walls=indices.get(data);
  if(walls)return walls;
  walls=new Map();
  for(const s of data.shapes){
    if(s[0]!==0||s[1]!==17||s[6]!==2||!s[11]||s[8]||s[10]||s[7]<175)continue;
    const room=data.rooms?.[s[12]];
    if(!room||s[7]<room.height-.01)continue;
    const a=s[9]*Math.PI/180;
    let list=walls.get(room.id);
    if(!list)walls.set(room.id,list=[]);
    list.push({x:s[2]/100,z:s[3]/100,y:s[4]/100,cos:Math.cos(a),sin:Math.sin(a),
      extent:s[5]/200,height:s[7]/200});
  }
  indices.set(data,walls);
  return walls;
}

export function behindWall(data,room,p,path){
  // Only the faceted motel rooms use these false corners. In particular,
  // avoid scanning the entire metro shape table on a first emergence.
  if(data?.rooms?.[room]?.module!==64||!data.shapes)return false;
  const walls=index(data).get(room);
  if(!walls)return false;
  let a=p;
  for(const b of path){
    for(const w of walls){
      const ax=a.x-w.x,az=a.z-w.z,dx=b.x-a.x,dz=b.z-a.z;
      const side=az*w.cos-ax*w.sin,cross=dz*w.cos-dx*w.sin;
      if(Math.abs(cross)<1e-6)continue;
      const t=-side/cross;
      if(t<0||t>1||Math.abs(a.y+(b.y-a.y)*t+.87-w.y)>w.height)continue;
      if(Math.abs((ax+dx*t)*w.cos+(az+dz*t)*w.sin)<=w.extent)return true;
    }
    a=b;
  }
  return false;
}
