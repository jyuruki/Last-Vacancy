import {standPoints,aboveSeat} from './seating.js';
import {clamp,within,segmentBox} from './math.js';
import {inGarden} from './garden.js';
import {visibleFrom} from './house-access.js';

// Use one eighth of a metre for both the editor's room fills and walking
// tests. Index 0 is reserved for off-plan points, including bad coordinates.
const units=8,step=1/units,nx=249,nz=225,x0=-15,z0=-19;
const plane=nx*nz,around=[1,-1,nx,-nx];
const level=p=>p.y>=2.94?1:0;
const ix=x=>Math.round((x-x0)*units),iz=z=>Math.round((z-z0)*units);
function cell(x,z,n){
  const i=ix(x),j=iz(z);
  return i>0&&i<nx-1&&j>0&&j<nz-1?i+nx*j+n*plane:0;
}
const point=k=>({x:k%nx*step+x0,z:Math.floor(k/nx)%nz*step+z0,y:k>=plane?3.26:.04});
const grid=plan=>new Uint16Array(plane*(plan.upper?2:1));
function stamp(field,b,n,value,pad=0){
  const off=n*plane;if(off>=field.length)return;
  const l=Math.max(1,Math.ceil((b.x-b.w/2-pad-x0)*units)),r=Math.min(nx-2,Math.floor((b.x+b.w/2+pad-x0)*units));
  const a=Math.max(1,Math.ceil((b.z-b.d/2-pad-z0)*units)),c=Math.min(nz-2,Math.floor((b.z+b.d/2+pad-z0)*units));
  for(let j=a;j<=c;j++)field.fill(value,off+nx*j+l,off+nx*j+r+1);
}
function raster(plan,field,b,margin){
  for(let n=0;n<=+plan.upper;n++){
    const y=n?3.26:.04;
    if(b.y-b.h/2>=y+1.709||b.y+b.h/2<y+.217)continue;
    stamp(field,b,n,0,margin);
  }
}
function fill(field,k,to,queue){
  let count=1;queue[0]=k;field[k]=to;
  for(let i=0;i<count;i++){
    const p=queue[i];
    for(const d of around){
      const q=p+d;
      if(field[q]===1){field[q]=to;queue[count++]=q;}
    }
  }
  return count;
}
function rectAtDoor(d){
  const side=Math.abs(Math.sin(d.dir))>.501;
  return {x:d.x,z:d.z,w:side?.163:d.w+.05,d:side?d.w+.05:.163};
}
function base(plan,room=false){
  const cells=grid(plan);
  for(const r of plan.rooms)stamp(cells,r,level(r),1,!r.id||r.id==='garage'||r.id==='loft'?.143:0);
  if(plan.upper)stamp(cells,plan.stairs.gap,1,0);
  for(const wall of plan.walls)raster(plan,cells,wall,room?.018:.313);
  // A glazed opening must never count as a walkable exit.
  for(const w of plan.windows)raster(plan,cells,{...w,...rectAtDoor(w)},room?.018:.313);
  return cells;
}
export const lampStyles={
  warm:{name:'Amber',color:'#ffda93',power:1},cool:{name:'Daylight',color:'#c4eeff',power:1.1},
  rose:{name:'Rose',color:'#ffb3ad',power:.83},dim:{name:'Low',color:'#f7b061',power:.42},off:{name:'Off',color:'#a8a696',power:0}
};
const landmarks=[
  ['Bedroom',-4.4,-2.15],['Living room',-3.5,3.4],['Lounge',4.14,1.44],['Kitchen',3.73,-4],
  ['Motor house',10.8,1.2],['Dining room',9,-9],['Field lab',10.69,-14.01],
  ['Garden room',3.58,-8.48],['Guest suite',-3.9,-3.26,3.26],['Study',2.9,.53,3.26]
];
// Close each threshold only for room identity. Walking below uses the
// clear opening. The name is a hint. Saved finishes attach to coordinates
// inside the room, so changes to other rooms never shift a style by index.
export function survey(plan,styles=[]){
  const cells=base(plan,true),queue=new Int32Array(plane),areas=[],lookup=[null,null];
  for(const d of [...plan.doors,...plan.thresholds])stamp(cells,rectAtDoor(d),level(d),0,.014);
  for(let i=1;i<cells.length;i++)if(cells[i]===1){
    const id=lookup.length,count=fill(cells,i,id,queue);
    let x=0,z=0;
    for(let j=0;j<count;j++){
      x+=(queue[j]%nx)*step+x0;
      z+=(Math.floor(queue[j]/nx)%nz)*step+z0;
    }
    x/=count;z/=count;
    let best=i,merit=Infinity;
    for(let j=0;j<count;j++){
      const k=queue[j],dx=(k%nx)*step+x0-x,dz=(Math.floor(k/nx)%nz)*step+z0-z;
      const penalty=around.some(d=>cells[k+d*3]!==id)?1:0;
      const score=dx*dx+dz*dz+penalty;
      if(score<merit){merit=score;best=k;}
    }
    const center=point(best),a={id,center,area:count*step*step,level:level(center),name:'Room '+(areas.length+1),style:{}};
    lookup.push(a);if(count>=42)areas.push(a);
  }
  const at=(x,z,y=.04)=>lookup[cells[cell(x,z,y>2.94?1:0)]]||null;
  for(const a of areas){
    const label=landmarks.find(([,x,z,y])=>at(x,z,y)===a);
    const r=plan.rooms.find(b=>b.name&&level(b)===a.level&&within(a.center,b));
    if(r||label)a.name=r?.name||label[0];
  }
  for(const v of styles){const a=at(v.x,v.z,v.y);if(a)a.style=v;}
  function near(x,z,y=.04){
    const a=at(x,z,y);
    if(a)return a;
    for(const r of [.1875,.35,.587])for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const b=at(x+dx*r,z+dz*r,y);if(b)return b;
    }
  }
  // A colour or material can be sampled once per span of an unbroken room.
  function spans(b,vertical,offset,y=.04){
    const len=vertical?b.d:b.w,n=Math.ceil(len*8),first=(vertical?b.z:b.x)-len/2,arr=[];
    let start=first,current;
    for(let i=0;i<=n;i++){
      const k=first+(i+.5)*len/n;
      const a=vertical?near(b.x+offset,k,y):near(k,b.z+offset,y);
      if(i&&(a!==current||i===n)){
        const end=first+i*len/n;
        arr.push({at:(start+end)/2,len:end-start,area:current});start=end;
      }
      current=a;
    }
    return arr;
  }
  return {areas,at,near,spans,cells};
}

// Try the common approaches first. The remaining eighth-metre samples pick
// up tight corners, narrow passes and gaps between furniture.
const approaches=[];
for(let u=-19;u<=19;u++)for(let v=-19;v<=19;v++){
  const distance=Math.hypot(u,v);
  if(distance>=3&&distance<=19)approaches.push({u,v,score:Math.abs(11-distance)+Math.min(Math.abs(u),Math.abs(v))*.25});
}
approaches.sort((a,b)=>a.score-b.score);

function clear(eye,aim,box,obstacles){
  const at=segmentBox(eye,aim,box,.017);
  if(at>1)return false;
  const l=Math.min(eye.x,aim.x),r=Math.max(eye.x,aim.x),t=Math.min(eye.z,aim.z),b=Math.max(eye.z,aim.z);
  for(const v of obstacles){
    if(v===box||v.x+v.w/2<l||v.x-v.w/2>r||v.z+v.d/2<t||v.z-v.d/2>b)continue;
    if(segmentBox(eye,aim,v)<at-.006)return false;
  }
  return true;
}

function approach(box,cells,obstacles){
  const i=ix(box.x),j=iz(box.z),level=box.floor>2?1:0;
  const screen=box.type==='arcade',directional=screen||box.type==='wall';
  const dx=Math.sin(box.rot),dz=Math.cos(box.rot);
  const centre={x:box.x,z:box.z,y:box.y-box.h*.5+clamp(box.h*.7,.07,1.341)};
  const high={...centre,y:box.y+box.h*.41};
  const eye={x:0,z:0,y:box.floor+1.59};
  for(const {u,v} of approaches){
    const x=i+u,z=j+v;
    if(x<1||x>=nx-1||z<1||z>=nz-1)continue;
    const k=level*plane+x+nx*z;
    if(cells[k]!==2)continue;
    eye.x=x0+x*step;eye.z=z0+z*step;
    const a=eye.x-box.x,b=eye.z-box.z;
    if(a*a+b*b>2.302**2)continue;
    if(directional&&a*dx+b*dz<(screen?.52:.195))continue;
    if(clear(eye,centre,box,obstacles)||!directional&&clear(eye,high,box,obstacles))return k;
  }
  return 0;
}

export function circulation(plan,items,people=[],stops=null,targets=[]){
  const cells=base(plan),queue=new Int32Array(plane);
  // Include real thresholds and a strip of front walk outside the door.
  stamp(cells,{x:0,z:7.365,w:1.456,d:2.82},0,1);
  for(const b of plan.fixtures){
    if(b.id==='stairs')continue;
    raster(plan,cells,b,.309);
  }
  // Reserve the centre of the bay for a parked car, even while it is out.
  stamp(cells,{x:10.91,z:1.11,w:2.678,d:5.867},0,0,.309);
  for(const b of items)raster(plan,cells,b,.31);
  const pos=p=>cell(p.x,p.z,level(p)),free=(v,n)=>cells[cell(v.x,v.z,n)]===1;
  const find=(p,goal,r=.26,visible=null)=>{
    const n=level(p),i=ix(p.x),j=iz(p.z),span=Math.ceil(r*units);
    for(let x=-span;x<=span;x++)for(let z=-span;z<=span;z++){
      if((x*x+z*z)*step*step>r*r)continue;
      const k=n*plane+i+x+nx*(j+z);
      if(cells[k]===goal&&(!visible||visible(point(k))))return k;
    }
    return 0;
  };
  if(plan.upper){
    const s=plan.stairs;
    if(!free(s.bottom,0)||!free(s.top,1))return 'Keep the stair landings clear';
    stamp(cells,s.gap,0,0,.18);
    stamp(cells,s.guard,1,0,.209);
  }
  const start=pos(plan.spawn);
  if(!cells[start])return 'Bedside spawn is blocked';
  fill(cells,start,2,queue);
  if(plan.upper){
    if(!find(plan.stairs.bottom,2,.143))return 'No route to the stairs';
    const upstairs=pos(plan.stairs.top);
    if(cells[upstairs]!==1)return 'Keep the top landing clear';
    fill(cells,upstairs,2,queue);
  }
  const obstacles=[...plan.walls,...plan.windows.map(v=>({...v,...rectAtDoor(v)})),...plan.fixtures,...items];
  for(const t of plan.access){
    const k=find(t,2,t.radius||.278,t.key?p=>visibleFrom(p,t.key,obstacles):null);
    if(!k)return 'No clear route to '+t.name;
    if(stops&&t.key)stops.set(t.key,point(k));
  }
  // Every interior doorway has to be reachable without first walking through
  // a blocked frame or crossing outside the plan. Exterior exits stop inside.
  for(const door of plan.doors){
    const test=door.inside||door;
    if(!find(test,2,.23))return 'No clear route to '+door.name;
  }
  for(const p of people){
    if(!plan.rooms.some(b=>within(p,b,.006))||p.y>6.6)continue;
    if(plan.upper&&within(p,plan.stairs.gap,.29))continue;
    if(p.seat&&p.returnTo){
      const from=aboveSeat(p),options=standPoints(p,p.returnTo,p.yaw);
      if(!options.some(v=>cells[pos(v)]===2&&obstacles.every(b=>segmentBox(from,aboveSeat(v),b,.016)>.995))){
        return 'Leave room to stand up beside the seat';
      }
    }
    if(p.seat||p.held?.startsWith('ride'))continue;
    if(!find(p,2,.356))return 'That would leave someone cut off';
  }
  for(const b of targets){
    if(inGarden(plan,b))continue;
    const k=approach(b,cells,obstacles);
    if(!k)return b.type==='arcade'?'Leave space to play in front of the arcade':b.name+' · No clear approach';
    if(stops)stops.set(b.id,point(k));
  }
  // A sealed pocket wide enough for a person is an unconnected room even
  // when everyone happens to be on the other side during purchase.
  for(let i=0;i<cells.length;i++)if(cells[i]===1){
    const count=fill(cells,i,3,queue);
    if(count>=55)return 'A room needs a clear doorway';
  }
  const garden=plan.garden;
  if(!garden)return '';
  // Check the lawn separately. A trip round the back cannot rescue a
  // blocked room inside. Reuse the indoor buffers after that proof.
  const {area,bench,exits}=garden;
  cells.fill(0,0,plane);
  stamp(cells,area,0,1,-.315);
  for(const r of plan.rooms)if(r.y<3)stamp(cells,r,0,0,.416);
  if(garden.lab&&!garden.dining)stamp(cells,{x:14,z:-9,w:3.4,d:6},0,0);
  for(const b of plan.fixtures)if(b.y<3)raster(plan,cells,b,.309);
  for(const b of items)if(inGarden(plan,b))raster(plan,cells,b,.31);
  const entrance=cell(exits[0].x,exits[0].z,0);
  if(!cells[entrance])return 'Keep the garden doorway clear';
  fill(cells,entrance,2,queue);
  for(const d of exits)if(!find(d,2,.265))return 'Leave a path between garden doors';
  const aim={x:bench.x,y:.642,z:bench.z+.157};
  const seeBench=v=>obstacles.every(b=>b.id===bench.id||segmentBox({x:v.x,z:v.z,y:v.y+1.59},aim,b,.014)>.989);
  if(!find({x:bench.x,z:bench.z+1.395},2,.718,seeBench))return 'Leave space in front of the garden bench';
  for(const b of targets)if(inGarden(plan,b)){
    const k=approach(b,cells,obstacles);
    if(!k)return b.name+' · No clear approach in the garden';
    if(stops)stops.set(b.id,point(k));
  }
  for(const p of people){
    if(!inGarden(plan,p)||p.held?.startsWith('ride'))continue;
    if(p.seat){
      if(!p.returnTo)continue;
      const from=aboveSeat(p);
      if(!standPoints(p,p.returnTo,p.yaw).some(v=>cells[pos(v)]===2&&obstacles.every(b=>segmentBox(from,aboveSeat(v),b,.016)>.995)))return 'Leave room to stand in the garden';
    }else if(!find(p,2,.414))return 'That would leave someone cut off in the garden';
  }
  return '';
}
