// Space shared by the small overhead cabinets. The board deliberately
// leaves both edges clear of a resting thumb at 16:9 and wider.
import {clamp} from '../math.js';
export const L=135,T=116,S=46,COLS=15,ROWS=8,RIGHT=L+COLS*S,BOTTOM=T+ROWS*S;
export const cell=(x,y)=>({x:L+(x+.5)*S,y:T+(y+.5)*S});
export const square=n=>cell(n%COLS,Math.floor(n/COLS));
export const tile=a=>Math.floor((a.x-L)/S)+COLS*Math.floor((a.y-T)/S);
export const gap=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
export const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
export const away=(a,dir,n)=>({x:a.x+Math.cos(dir)*n,y:a.y+Math.sin(dir)*n});
export const unit=(x,y)=>{const len=Math.hypot(x,y)||1;return {x:x/len,y:y/len};};
export function index(r,cells){
  const field=r.field={walls:[],solid:Array(COLS*ROWS).fill(0),target:-1};
  for(const n of cells){
    const k=typeof n==='number'?n:n.n;
    field.walls.push({...square(k),n:k,kind:n.kind||0});field.solid[k]=1;
  }
  return field;
}
export function nudge(r,a,dx,dy){
  const m=a.radius,h=m+S/2;
  let x=clamp(a.x+dx,L+m,RIGHT-m),y=clamp(a.y+dy,T+m,BOTTOM-m);
  for(const wall of r.field.walls)if(Math.abs(a.y-wall.y)<h&&Math.abs(x-wall.x)<h){
    x=wall.x+(a.x<wall.x?-h:h);
  }
  for(const wall of r.field.walls)if(Math.abs(y-wall.y)<h&&Math.abs(x-wall.x)<h){
    y=wall.y+(a.y<wall.y?-h:h);
  }
  a.x=x;a.y=y;
}
export function separate(r,bodies){
  for(let i=0;i<bodies.length;i++){
    const a=bodies[i];
    if(!a.hp||a.delay)continue;
    for(let j=i+1;j<bodies.length;j++){
      const b=bodies[j];
      if(!b.hp||b.delay)continue;
      const d=gap(a,b),h=(((a.yield||b.yield) ? .068 : 1)*(a.radius+b.radius)-d)*.38;
      if(h<=0)continue;
      const {x,y}=unit(b.x-a.x||.001,b.y-a.y);
      nudge(r,a,-x*h,-y*h);nudge(r,b,x*h,y*h);
    }
  }
}
// Earliest wall entry along a finite segment, expanded by projectile or body radius.
export function trace(r,a,b,m=0){
  let u=1;
  const dx=b.x-a.x,dy=b.y-a.y,h=S*.5+m;
  if(b.x<L+m)u=(L+m-a.x)/dx;
  if(b.x>RIGHT-m)u=(RIGHT-m-a.x)/dx;
  if(b.y<T+m)u=Math.min(u,(T+m-a.y)/dy);
  if(b.y>BOTTOM-m)u=Math.min(u,(BOTTOM-m-a.y)/dy);
  for(const wall of r.field.walls){
    const x=wall.x-a.x,y=wall.y-a.y;
    if((!dx&&Math.abs(x)>=h)||(!dy&&Math.abs(y)>=h))continue;
    const x0=dx?(x-h)/dx:-Infinity,x1=dx?(x+h)/dx:Infinity,
      y0=dy?(y-h)/dy:-Infinity,y1=dy?(y+h)/dy:Infinity;
    const start=Math.max(Math.min(x0,x1),Math.min(y0,y1)),end=Math.min(Math.max(x0,x1),Math.max(y0,y1));
    if(start<=end&&end>.00001&&start<u)u=Math.max(0,start);
  }
  return u;
}
export function strike(a,b,t,radius=t.radius){
  const x=b.x-a.x,y=b.y-a.y,l=x*x+y*y;
  const dx=a.x-t.x,dy=a.y-t.y,near=dx*dx+dy*dy-radius*radius;
  if(near<=0)return 0;
  const off=dx*x+dy*y,disc=off*off-near*l;
  if(!l||off>=0||disc<0)return 2;
  return (-off-Math.sqrt(disc))/l;
}
export function route(r,target){
  const f=r.field,start=tile(target);
  if(f.target===start)return f.next;
  f.target=start;
  // An inverse breadth-first tree serves every hostile on this floor.
  const next=f.next=Array(COLS*ROWS).fill(-1),queue=[start];
  next[start]=start;
  for(let j=0;j<queue.length;j++){
    const k=queue[j];
    for(const offset of [-COLS,1,COLS,-1]){
      const n=k+offset;
      if(next[n]!==-1||f.solid[n]||Math.abs(k%COLS-n%COLS)>1)continue;
      queue.push(n);next[n]=k;
    }
  }
  return next;
}
export function seek(r,a,b,speed){
  let x=b.x,y=b.y;
  // Stop two bodies from holding each other perpendicular to a doorway.
  // Yield only personal space, never collision with the architecture.
  if(a.yield)a.yield--;
  if(!a.pace||++a.pace.t>=27){
    if(a.pace&&gap(a.pace,a)<speed*8)a.yield=49;
    a.pace={x:a.x,y:a.y,t:0};
  }
  if(trace(r,a,b,a.radius-.01)<.999){
    const next=route(r,b);let n=tile(a);
    const centre=square(n);
    x=centre.x;y=centre.y;
    for(let i=0;i<6;i++){
      const step=next[n];
      if(step<0||step===n)break;
      const q=square(step);
      if(trace(r,a,q,a.radius-.01)<.999)break;
      x=q.x;y=q.y;n=step;
    }
  }
  const v=unit(x-a.x,y-a.y);
  nudge(r,a,v.x*speed,v.y*speed);
}
export function handPoint(u,prev){
  let q=prev,fresh=null;
  for(const [op,id,x,y] of u.points){
    if(op===1){q={id,x,y};fresh=q;}
    else if(q&&q.id===id){
      if(op===2){q.x=x;q.y=y;}
      if(op===3||op===4){q=null;if(op===4)fresh=null;}
    }
  }
  return {hold:q,aim:q||fresh};
}
// A shop or blessing resolves only on a finger lift inside the original tile.
export function choose(r,u,hit){
  for(const [op,id,x,y] of u.points){
    const k=hit(x,y);
    if(op===1)r.finger=k>=0?{id,k}:null;
    else if(r.finger?.id===id){
      if(k!==r.finger.k||op===4)r.finger=null;
      else if(op===3){r.finger=null;return k;}
    }
  }
  return -1;
}
