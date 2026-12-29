import {enemyDef} from './bell-foes.js';
import {knightId} from './bell-data.js';

const common=['entry','combat','ambush','rest','hunt','lock','treasury','guardian'];
const index=n=>Number.isSafeInteger(n)&&n>=0;
const scalar=n=>Number.isFinite(n)&&Math.abs(n)<1000;
const unit=k=>typeof k==='string'&&Object.hasOwn(enemyDef,k);

function landing(room,count,shape,rituals){
  return room&&knightId(room.id)&&typeof room.name==='string'&&room.name.length>0&&room.name.length<=156&&
    index(room.number)&&room.number>0&&room.number<=count&&index(room.row)&&index(room.col)&&index(room.style)&&
    index(room.seed)&&typeof room.primary==='boolean'&&(common.includes(room.kind)||rituals.includes(room.kind))&&
    typeof room.shape==='string'&&Object.hasOwn(shape,room.shape)&&[room.x,room.y,room.z].every(scalar)&&
    [room.w,room.d].every(n=>Number.isFinite(n)&&n>=10&&n<=36)&&Array.isArray(room.mobs)&&
    room.mobs.length<=12&&room.mobs.every(unit)&&Array.isArray(room.neighbors)&&room.neighbors.length<=4;
}
function connected(a,b){
  const x=Math.abs(a.x-b.x),z=Math.abs(a.z-b.z);
  if((x===0)===(z===0))return false;
  const run=x?x-(a.w+b.w)/2:z-(a.d+b.d)/2;
  return run>Math.max(.4,Math.abs(a.y-b.y)*1.5)&&run<=60;
}

// Check the stored graph in place. Never generate today's graph from a
// saved seed to decide which room a past victory belonged to.
export function completeLayout(r,routes,shapes){
  const l=r?.layout;
  if(!l||!knightId(r.id)||typeof r.key!=='string'||!Object.hasOwn(routes,r.key)||l.key!==r.key||
    !index(r.version)||!r.version||l.version!==r.version||l.seed!==r.seed||
    !(typeof r.seed==='string'&&r.seed.length<=150||Number.isSafeInteger(r.seed)))return false;
  const {rooms,links}=l,n=r.key==='spire'?7:21,rituals=routes[r.key].rituals;
  if(!Array.isArray(rooms)||rooms.length!==n||!Array.isArray(links)||links.length<n-1||links.length>n*2)return false;
  const nodes=new Map(),numbers=new Set(),edges=new Set(),adjacent=new Map();
  for(const q of rooms){
    if(!landing(q,n,shapes,rituals)||nodes.has(q.id)||numbers.has(q.number))return false;
    for(const p of nodes.values())if(Math.abs(q.x-p.x)<=(q.w+p.w)/2&&Math.abs(q.z-p.z)<=(q.d+p.d)/2)return false;
    nodes.set(q.id,q);numbers.add(q.number);adjacent.set(q.id,new Set());
  }
  if(!nodes.has(r.checkpoint)||!['entry','guardian',...rituals].every(k=>rooms.filter(q=>q.kind===k).length===1))return false;
  const boss=rooms.find(q=>q.kind==='guardian');
  const expected={quay:'leviathan',ward:'executioner',spire:'bellkeeper'}[r.key];
  if(!boss.mobs.includes(expected))return false;
  for(const e of links){
    if(!e||!knightId(e.id)||edges.has(e.id)||!nodes.has(e.a)||!nodes.has(e.b)||adjacent.get(e.a).has(e.b)||
      !connected(nodes.get(e.a),nodes.get(e.b))||
      !(e.gate===''||e.gate==='all'||rituals.includes(e.gate)||nodes.has(e.gate)))return false;
    adjacent.get(e.a).add(e.b);adjacent.get(e.b).add(e.a);edges.add(e.id);
  }
  for(const q of rooms){
    const linked=adjacent.get(q.id);
    if(linked.size!==q.neighbors.length||new Set(q.neighbors).size!==linked.size||!q.neighbors.every(k=>linked.has(k)))return false;
  }
  // A gate may rely only on a room or ritual reachable without that gate.
  const seen=new Set(),seals=new Set();
  function visit(id){
    seen.add(id);seals.add(nodes.get(id).kind);
  }
  visit(rooms.find(q=>q.kind==='entry').id);
  let size;
  do{
    size=seen.size;
    for(const e of links){
      if(seen.has(e.a)===seen.has(e.b))continue;
      if(e.gate&&!seen.has(e.gate)&&!seals.has(e.gate)&&!(e.gate==='all'&&rituals.every(k=>seals.has(k))))continue;
      visit(seen.has(e.a)?e.b:e.a);
    }
  }while(seen.size!==size);
  return seen.size===n;
}
