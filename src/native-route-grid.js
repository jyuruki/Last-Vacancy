import {Vector3,MathUtils} from 'three';

// The fallback graph only covers areas without a usable authored path.
// Discover cells as the search reaches them. Baking a whole street when
// the first resident saw a crate could hold a phone up for several frames.
const STEP=.58;
const moves=[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
const better=(a,b)=>a.f<b.f||a.f===b.f&&a.g>b.g;
const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);

function enqueue(heap,next){
  let i=heap.length;
  while(i>0){
    const parent=(i-1)>>1;
    if(!better(next,heap[parent]))break;
    heap[i]=heap[parent];i=parent;
  }
  heap[i]=next;
}
function pop(heap){
  const first=heap[0],last=heap.pop();
  if(!heap.length)return first;
  let i=0;
  for(let child=1;child<heap.length;child=2*i+1){
    if(child+1<heap.length&&better(heap[child+1],heap[child]))child++;
    if(!better(heap[child],last))break;
    heap[i]=heap[child];i=child;
  }
  heap[i]=last;return first;
}
export class RouteGrid{
  constructor(room,probe,clear){
    this.minX=room.center.x-room.half[0]+.42;
    this.minZ=room.center.z-room.half[1]+.42;
    this.columns=MathUtils.clamp(Math.floor((room.half[0]*2-.84)/STEP)+1,1,180);
    this.rows=MathUtils.clamp(Math.floor((room.half[1]*2-.84)/STEP)+1,1,180);
    this.y=room.center.y;
    this.probe=probe;this.clear=clear;this.cells=new Map();
  }
  cell(x,z){
    if(x<0||z<0||x>=this.columns||z>=this.rows)return null;
    const id=z*this.columns+x;
    const prev=this.cells.get(id);
    if(prev!==undefined)return prev;
    const p=new Vector3(this.minX+x*STEP,this.y,this.minZ+z*STEP);
    const cell=this.probe(p)?{x,z,p,id,valid:0,tried:0}:null;
    this.cells.set(id,cell);
    return cell;
  }
  nearest(p){
    const u=(p.x-this.minX)/STEP,v=(p.z-this.minZ)/STEP;
    const i=MathUtils.clamp(Math.round(u),0,this.columns-1),j=MathUtils.clamp(Math.round(v),0,this.rows-1);
    let best=null,bestDistance=Infinity,tries=0;
    // A body flush with a wall may have less than the 34 cm route padding.
    // Use the actual resident radius on its short approach to the grid.
    for(let r=0;r<=6;r++){
      for(let x=i-r;x<=i+r;x++)for(let z=j-r;z<=j+r;z++){
        if(Math.max(Math.abs(x-i),Math.abs(z-j))<r)continue;
        const d=(x-u)**2+(z-v)**2;
        if(d>=bestDistance)continue;
        const c=this.cell(x,z);
        if(!c)continue;
        if(this.clear(p,c.p,.30)){best=c;bestDistance=d;}
        if(++tries>=20)return best;
      }
      if(best&&(r+.5)**2>=bestDistance)break;
    }
    return best;
  }
  neighbor(c,k){
    const bit=1<<k;
    if((c.tried&bit)&&!(c.valid&bit))return null;
    const [dx,dz]=moves[k],next=this.cell(c.x+dx,c.z+dz);
    if(!(c.tried&bit)){
      c.tried|=bit;
      if(!next)return null;
      const legal=this.clear(c.p,next.p,.36,true);
      if(legal)c.valid|=bit;
      if(Math.abs(c.p.y-next.p.y)<.001){
        const reverse=1<<(7-k);
        next.tried|=reverse;
        if(legal)next.valid|=reverse;
      }
      if(!legal)return null;
    }
    return next;
  }
  path(from,to){
    const start=this.nearest(from);
    if(!start)return null;
    const end=this.nearest(to);
    if(!end)return null;
    const open=[{c:start,g:0,f:0}],visited=new Set(),cost=new Map([[start.id,0]]),previous=new Map();
    while(open.length){
      const {c,g}=pop(open);
      if(visited.has(c.id))continue;
      if(c===end){
        const rev=[to];
        for(let q=end;q;q=previous.get(q.id))rev.push(q.p);
        const result=[];let cursor=from;
        for(let i=rev.length-1;i>=0;){
          // Try one long shortcut, then narrow the interval. Scanning back
          // from the end for each bend was quadratic in a winding room.
          let j=i,far=Math.max(0,i-14);
          if(far<i&&this.clear(cursor,rev[far],.34))j=far;
          else while(j-far>1){
            const mid=(j+far)>>1;
            if(this.clear(cursor,rev[mid],.34))j=mid;else far=mid;
          }
          cursor=rev[j];i=j-1;
          if(!result.length||distance(result.at(-1),cursor)>.02)result.push(cursor.clone());
        }
        return result;
      }
      visited.add(c.id);
      for(let k=0;k<8;k++){
        const q=this.neighbor(c,k);
        if(!q||visited.has(q.id))continue;
        const score=g+(k===0||k===2||k===5||k===7?Math.SQRT2:1);
        if(score>=(cost.get(q.id)??Infinity)-1e-8)continue;
        const dx=Math.abs(q.x-end.x),dz=Math.abs(q.z-end.z);
        const remaining=Math.max(dx,dz)+Math.min(dx,dz)*(Math.SQRT2-1);
        previous.set(q.id,c);cost.set(q.id,score);
        enqueue(open,{c:q,g:score,f:score+remaining});
      }
    }
    return null;
  }
}
