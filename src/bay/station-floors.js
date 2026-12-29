// The metro generator places some neighbouring shop floors 8 cm apart,
// with 3 cm of overhang on each side. A short physics step can fall into
// the remaining 2 cm. Join only the matching edges of these level slabs
// before rendering and collision are built. All measurements here are cm.
export function joinShopFloors({rooms,passages,shapes}){
  const pairs=[],wanted=new Set();
  for(const {path,a,b} of passages){
    if(path.length!==2||path[0][2]!==path[1][2])continue;
    const dx=path[1][0]-path[0][0],dz=path[1][1]-path[0][1];
    if(Math.min(Math.abs(dx),Math.abs(dz))>.01||Math.abs(Math.hypot(dx,dz)-8)>.05)continue;
    pairs.push([a,b,Math.abs(dx)>4?0:1]);wanted.add(a);wanted.add(b);
  }
  if(!pairs.length)return 0;
  const floors=new Map();
  for(const s of shapes){
    if(s[0]||!s[11]||!wanted.has(s[12])||s[8]||s[9]||s[10])continue;
    const r=rooms[s[12]];
    if(s[2]!==r.center[0]||s[3]!==r.center[1]||s[4]+s[7]/2!==r.center[2])continue;
    if(s[5]<2*r.half[0]||s[6]<2*r.half[1])continue;
    floors.set(r.id,s);
    if(floors.size===wanted.size)break;
  }
  let joined=0;
  for(const [a,b,k] of pairs){
    const x=floors.get(a),y=floors.get(b);
    if(!x||!y||x[4]!==y[4]||x[7]!==y[7]||x[3-k]!==y[3-k]||x[6-k]!==y[6-k])continue;
    const dir=Math.sign(y[2+k]-x[2+k]);
    const gap=Math.abs(y[2+k]-x[2+k])-(x[5+k]+y[5+k])/2;
    if(Math.abs(gap-2)>.05)continue;
    x[2+k]+=dir*gap/4;y[2+k]-=dir*gap/4;
    x[5+k]+=gap/2;y[5+k]+=gap/2;joined++;
  }
  return joined;
}

// At the upper lip of an escalator the sloped box is centred below the
// walking surface. Rotating that box offsets the uphill edge of its top face
// downhill by half its thickness times sin(pitch). The native 1.5 cm margins
// are sometimes too short for a continuous floor ray, especially at low speed.
// Extend just the uphill slab edge to meet the ramp. Keep the outer edge,
// rails, ceiling, road, path coordinates and lower landing in place.
export function joinUpperLandings({rooms,passages,shapes,interiors=[]}){
  const byLevel=new Map();
  function add(high,low,width,shop,room){
    const x=low[0]-high[0],z=low[1]-high[1],rise=high[2]-low[2],span=Math.hypot(x,z);
    if(span<100||rise<100)return;
    const list=byLevel.get(high[2])||[];
    // An angled shop stair has its upper landing exactly at the slope.
    // Allow a 2 mm overlap there to absorb the exported float rounding.
    const lip=shop?.2:(12*rise-1.5*span)/Math.hypot(span,rise)+.2;
    list.push({high,x:x/span,z:z/span,lip,width,shop,room});
    byLevel.set(high[2],list);
  }
  for(const {path,a,b,navigationKind,width} of passages){
    const shop=navigationKind==='shop-stairs';
    if(path.length!==4||!shop&&(rooms[a]?.metroKind!=='hall'||rooms[b]?.metroKind!=='platform'))continue;
    const [,u,v]=path;
    if(u[2]>v[2])add(u,v,width,shop);else add(v,u,width,shop);
  }
  // The two stairs under an island platform are inside one room. They
  // never appear in the passage list. Their upper slab is the full deck.
  for(const i of interiors)if(i.islandUnderpass){
    for(const s of i.stairs)add(s.top,s.foot,s.width,false,i.room);
  }
  if(!byLevel.size)return 0;
  let joined=0;
  for(const s of shapes){
    if(s[0]||!s[11]||s[8]||s[10])continue;
    const shop=s[1]===0&&s[7]===22&&s[14]==='city';
    const deck=s[1]===6&&s[7]===40&&s[12]>=0;
    if(!shop&&!deck&&(s[1]!==6||s[7]!==24||s[12]!==-1))continue;
    const list=byLevel.get(s[4]+s[7]/2);
    if(!list)continue;
    for(const q of list){
      if(q.shop!==shop||deck!==(q.room!=null))continue;
      if(deck?q.room!==s[12]||s[6]<q.width:Math.abs(s[6]-q.width*2)>5)continue;
      const dx=q.high[0]-s[2],dz=q.high[1]-s[3];
      if(Math.abs(dx*q.z-dz*q.x)>.02)continue;
      const over=s[5]/2-dx*q.x-dz*q.z;
      if(over<-.01||over>=q.lip-.001)continue;
      const angle=s[9]*Math.PI/180;
      if(Math.abs(Math.cos(angle)*q.x+Math.sin(angle)*q.z)<.99999)continue;
      const extension=q.lip-over;
      s[5]+=extension;s[2]+=q.x*extension/2;s[3]+=q.z*extension/2;joined++;break;
    }
  }
  return joined;
}
