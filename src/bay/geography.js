import {Vector3,CatmullRomCurve3} from 'three';
import {clamp,dist,range,mix,project,rng,within} from './math.js';

export const X=[-105,-63,-21,21,69,105],Z=[-69,-27,15,61,99],ROAD=9,SIDE=6.05;
export const townBounds=[-132,124,-95,123];
const loc=(id,name,job,type,x,z,w,d,front=1,style=0)=>({
  id,name,job,type,x,y:0,z,w,d,front,style,
  door:{x,z:z+front*d/2,y:0},enter:{x,z:z+front*(d/2+1.15),y:0}
});
export const places=[
  loc('home','Your House','Garage, wardrobe & doors','Activities',0,0,14,12),
  loc('west','West End Outfitters','Clothes, armoury & range','Shops',-41,-2,23,18,1,1),
  loc('hearth','Hearth & Hem','Furniture & renovations','Shops',-36,32,16,16,-1,2),
  loc('lamp','Lamplight','Craft lights & décor','Shops',-51,30,10,12,-1,3),
  loc('foundry','The Foundry','Refining & gun upgrades','Shops',-41,79,23,20,-1,4),
  loc('tide','Tideline','Field powers & doses','Shops',81,-1,10,14,1,1),
  loc('second','Second Tide','Repairs & resale','Shops',93,-2,11,16,1,3),
  loc('pizza','Pier Pizza','Cook, box & fly','Activities',34.8,33,13.7,18,-1,5),
  loc('court','Cedar Court','Full-court basketball','Activities',53,38,19,32,-1,0),
  loc('arcade','Pixel Tide Arcade','16 cabinets & prizes','Activities',-84,0,26,15,1,6),
  loc('palace','Briar Palace','Cinema & marquee','Sights',-84,36,23,20,-1,5),
  loc('regent','Regent Terrace','Old Town terrace','Sights',-84,-49,25,19,1,2),
  loc('fish','Saltglass Fish Hall','Tackle & journal','Shops',87,36,21,17,-1,1),
  loc('dock','Saltglass Wharf','Cast a line & board','Activities',123,37,14,6,-1),
  loc('parcel','Parcel Pier','Watch the harbour','Sights',122,-10,13,6,1),
  loc('gull','Gull Light','Harbour lookout','Sights',117,-47,7,7,1),
  loc('post','Post Office','Commons post & news','Sights',-42,-47,22,17,1,5),
  loc('cafe','Honey & Rye','Coffee & pastries','Shops',41,-45,21,16,1,3),
  loc('commons','The Commons','Clock tower & board','Sights',0,-53,6,6,1),
  loc('band','Bandstand','Covered seats','Sights',-11,-42,7,7,1),
  loc('garden','Fern Gardens','Ponds & paths','Sights',0,38,7,7,-1),
  loc('orchard','Sunpear Orchard','Blossom walk','Sights',-6,78,8,8,-1),
  loc('orchid','Orchid House','Glass pavilion','Sights',42,81,18,14,-1,2),
  loc('bluff','Fern Bluff','South lookout','Sights',1,116,6,6,-1),
  loc('auto','Cedar Motors','Buy & customise','Shops',40,-3,22,20,1,4),
  loc('ridge','Kite Ridge','High road','Sights',0,0,0,0),loc('narrows','The Narrows','Low road','Sights',0,0,0,0),
  loc('bridge','Bellwater Bridge','Suspension crossing','Sights',0,0,0,0),loc('point','South Point','Seaview bend','Sights',0,0,0,0)
];
export const place=Object.fromEntries(places.map(x=>[x.id,x]));
Object.assign(place.court.enter,{x:46,z:21.05});Object.assign(place.court.door,{x:46,z:22});
Object.assign(place.dock.enter,{x:120,z:37});Object.assign(place.parcel.enter,{x:120,z:-10});
export const residences=[
  [-119,-53,-1],[-119,-7,1],[-119,31,-1],[-119,81,1],[-85,73,-1],[-76,85,1],[-84,114,-1],[-38,114,-1],[37,114,-1],[81,114,-1],
  [81,76,-1],[93,79,-1],[81,-48,1],[93,-48,1],[38,-83,1],[-4,-84,1],[-39,-84,1],[-79,-84,1],
  [114,-82,1]
].map(([x,z,front],i)=>loc('home'+i,(11+2*i)+' '+['Marlin Row','Plover Lane','Cedar Hill','Gull Street'][i%4],'Residence','Homes',x,z,10,10,front,i%5));
const point=(x,z,y=0)=>({x,y,z});
function curve(list){
  const path=new CatmullRomCurve3(list.map(([x,z,y=0])=>new Vector3(x>140?140+(x-140)*.86:x,y,z>130?130+(z-130)*.968:z)));
  return path.getSpacedPoints(Math.ceil(path.getLength()/5.2)).map(p=>point(p.x,p.z,p.y));
}
const split=[295,43,8],merge=[373,283,13];
export const coast={
  start:curve([[105,15],[139,15],[173,3,1],[206,-21,4],[246,-23,8],[275,6,11],split]),
  ridge:curve([split,[309,89,15],[356,117,24],[413,103,29],[458,135,31],[468,187,28],[434,225,21],[400,237,16],merge]),
  narrows:curve([split,[313,66,6],[353,79,3],[374,113,2],[350,146,3],[304,154,3],[291,195,4],[314,220,6],[359,240,8],merge]),
  end:curve([merge,[382,325,14],[408,367,13],[386,412,10],[336,441,11],[253,450,17],[165,450,17],[104,452,10],[48,438,6],[-6,398,8],[-43,354,14],[-39,296,10],[1,247,6],[4,204,4],[-18,163,1],[-21,131],[-21,99]])
};
// Keep a level shared apron where the two roadbeds still overlap. The
// overpass farther along retains both elevations and their independent banks.
const ease=t=>clamp(t)**2*(3-2*clamp(t));
for(const branch of ['ridge','narrows']){
  const path=coast[branch],n=path.length-1;
  for(const [i,p] of path.entries()){
    if(i<14)p.y=mix(8,p.y,ease((i-7)/7));
    if(n-i<12)p.y=mix(13,p.y,ease((n-i-5)/7));
  }
}
for(const p of [...coast.start,...coast.end])p.y=Math.max(0,p.y);
export const coastLoop=branch=>[...coast.start,...coast[branch].slice(1),...coast.end.slice(1)];
export const lengths=a=>a.reduce((n,p,i)=>n+(i?dist(p,a[i-1]):0),0);
export function along(list,u){
  let left=clamp(u)*lengths(list);
  for(let i=1;i<list.length;i++){
    const a=list[i-1],b=list[i],d=dist(a,b);
    if(d>=left||i===list.length-1)return point(mix(a.x,b.x,left/d),mix(a.z,b.z,left/d),mix(a.y,b.y,left/d));
    left-=d;
  }
  return list[0];
}
for(const [id,list,u] of [['ridge',coast.ridge,.46],['narrows',coast.narrows,.51],['bridge',coast.end,.36],['point',coast.end,.642]]){
  const p=along(list,u);Object.assign(place[id],p,{enter:{...p},door:{...p}});
}
export const segments=[];
const segBins=new Map();
for(const [name,road] of Object.entries(coast))for(let i=1;i<road.length;i++){
  const a=road[i-1],b=road[i],length=dist(a,b),dx=(b.x-a.x)/length,dz=(b.z-a.z)/length;
  const segment={a,b,length,dx,dz,name,i,bridge:name==='end'&&a.z>427&&a.x<310&&a.x>105};
  segments.push(segment);
  for(let x=Math.floor((a.x-36)/32);x<=Math.floor((a.x+36)/32);x++)for(let z=Math.floor((a.z-36)/32);z<=Math.floor((a.z+36)/32);z++){
    const k=x*1024+z;if(!segBins.has(k))segBins.set(k,[]);segBins.get(k).push(segment);
  }
}
export function roadAt(p,altitude=p.y,prefer=''){
  const list=segBins.get(Math.floor(p.x/32)*1024+Math.floor(p.z/32));let best=null,cost=Infinity;
  if(list)for(const seg of list){
    const q=project(p,seg.a,seg.b);
    const mult=Number.isFinite(altitude)?Math.min(29,Math.abs(altitude-q.y)):0;
    const score=q.d*q.d+mult*mult*.809+(prefer&&prefer!==seg.name?.078:0);
    if(score<cost){
      const lateral=(p.x-q.x)*seg.dz-(p.z-q.z)*seg.dx;
      cost=score;best={...q,seg,lateral,y:q.y+bank(seg)*lateral};
    }
  }
  if(best&&best.d<7.53){
    const surface=deckAt(p.x,p.z,altitude,prefer);
    if(surface&&surface.seg.name===best.seg.name)best.y=surface.y;
  }
  return best;
}
export function bank(s){
  if(s.bridge||s.name==='start'&&s.i<10||s.name==='end'&&s.a.z<175)return 0;
  const n=coast[s.name].length-1;
  const fade=s.name==='ridge'||s.name==='narrows'?clamp(Math.min(s.i-7,n-s.i-4)/4):clamp(Math.min(s.i,n-s.i)/5);
  return Math.sin(s.i*.27)*.036*fade;
}
export function shoulder(s,side){
  if(s.name!=='ridge'&&s.name!=='narrows')return true;
  const n=coast[s.name].length-1;
  // lateral + points east at both the split and merge.
  if(s.i<=7&&side===(s.name==='ridge'?1:-1))return false;
  if(n-s.i<5&&side===(s.name==='ridge'?-1:1))return false;
  return true;
}
// A section is shared by the road mesh, the two public paths and the
// miniature. Average the tangents at a bend, with one tangent across a fork.
const firstEnd=segments.find(s=>s.name==='end'),lastStart=segments.filter(s=>s.name==='start').at(-1);
const sections=new Map();
for(const [i,s] of segments.entries()){
  const ends=[0,1].map(t=>{
    const p=t?s.b:s.a,near=segments[i+(t?1:-1)],same=near?.name===s.name;
    const edge=!same&&(s.name==='ridge'||s.name==='narrows')?(t?firstEnd:lastStart):s;
    const dx=same?(s.dx+near.dx)/2:edge.dx,dz=same?(s.dz+near.dz)/2:edge.dz,f=Math.hypot(dx,dz);
    const k=same?(bank(s)+bank(near))/2:bank(edge);
    return (r,y=.029)=>[p.x+r*dz/f,p.y+y+k*r,p.z-r*dx/f];
  });
  sections.set(s,ends);
}
export const roadSection=(s,t)=>sections.get(s)[t];
// Precompute affine height interpolation on the exact triangles used for
// the banked road. Centre-line projection alone can jump at a sharp corner.
const decks=new Map();
function facet(a,b,c){
  const bx=b[0]-a[0],bz=b[2]-a[2],cx=c[0]-a[0],cz=c[2]-a[2],d=bx*cz-bz*cx;
  return {x:a[0],y:a[1],z:a[2],ux:cz/d,uz:-cx/d,vx:-bz/d,vz:bx/d,dy:b[1]-a[1],ey:c[1]-a[1]};
}
for(const s of segments){
  const a=roadSection(s,0),b=roadSection(s,1),facets=[];
  const add=(l,r)=>{
    const p=a(l,0),q=b(l,0),t=b(r,0),u=a(r,0);
    facets.push(facet(p,q,t),facet(p,t,u));
  };
  add(-.077,.077);
  for(const side of [-1,1]){
    const widths=shoulder(s,side)?[.077,4.713,4.827,5.122,7.16]:[.077,4.713,7.16];
    for(let i=1;i<widths.length;i++)side>0?add(widths[i-1],widths[i]):add(-widths[i],-widths[i-1]);
  }
  const ends=[a(7.16),a(-7.16),b(7.16),b(-7.16)];
  const x=ends.map(p=>p[0]),z=ends.map(p=>p[2]);
  decks.set(s,{facets,x0:Math.min(...x)-.0001,x1:Math.max(...x)+.0001,z0:Math.min(...z)-.0001,z1:Math.max(...z)+.0001});
}
export function deckAt(x,z,altitude,prefer=''){
  const list=segBins.get(Math.floor(x/32)*1024+Math.floor(z/32));
  if(!list)return null;
  let best=null,score=Infinity;
  for(const seg of list){
    const b=decks.get(seg);
    if(x<b.x0||x>b.x1||z<b.z0||z>b.z1)continue;
    for(const t of b.facets){
      const dx=x-t.x,dz=z-t.z,u=t.ux*dx+t.uz*dz,v=t.vx*dx+t.vz*dz;
      if(u<-.00001||v<-.00001||u+v>1.00001)continue;
      const y=t.y+t.dy*u+t.ey*v;
      const value=(Number.isFinite(altitude)?Math.abs(y-altitude):-y)+(prefer&&seg.name!==prefer?.04:0);
      if(value<score){score=value;best={seg,y};}
      break;
    }
  }
  return best;
}
// Ray parameter is elevation above sea-level streets. Solve directly on
// each candidate deck rather than assuming a tap lands on y=0. This also
// handles the visible lower road just beyond the shadow of the overpass.
export function castDeck(x,z,dx,dz){
  let top=-Infinity;
  const x0=Math.min(x,x+dx*36),x1=Math.max(x,x+dx*36),z0=Math.min(z,z+dz*36),z1=Math.max(z,z+dz*36);
  for(const b of decks.values()){
    if(x1<b.x0||x0>b.x1||z1<b.z0||z0>b.z1)continue;
    for(const t of b.facets){
      const u=t.ux*(x-t.x)+t.uz*(z-t.z),v=t.vx*(x-t.x)+t.vz*(z-t.z);
      const du=t.ux*dx+t.uz*dz,dv=t.vx*dx+t.vz*dz;
      const y=(t.y+t.dy*u+t.ey*v)/(1-t.dy*du-t.ey*dv);
      if(!Number.isFinite(y)||y<=top)continue;
      const a=u+y*du,c=v+y*dv;
      if(a>=-.00001&&c>=-.00001&&a+c<=1.00001)top=y;
    }
  }
  return Number.isFinite(top)?{x:x+dx*top,z:z+dz*top,y:top}:null;
}
export function coastalBluff(at,i,side){
  const phase=i*.39+side,hard=.731*Math.sin(i*8.6914),height=at(0,0)[1];
  const width=14.3+Math.sin(phase)*1.447+hard;
  const grass=at(side*width,-1.73+.56*Math.cos(phase*1.432));
  const ledge=at(side*(width+1.27+.581*hard),-2.65+.51*Math.cos(phase*1.432));
  const mid=at(side*(width+2.47+hard),-3.48-.395*height);
  const toe=at(side*(width+5.311+.63*hard),-height-2.673);
  return [at(side*7.151,.016),grass,ledge,mid,toe];
}
export function headlandTree(s,at,side){
  if(s.i%3!==0)return null;
  const p=at(side*11.78,-1.24);
  if(p[0]<=137&&p[2]<=147)return null;
  return roadAt({x:p[0],z:p[2]},p[1])?.d>8.75?p:null;
}
export function coastCrossing(s){
  const n=coast[s.name].length-1;
  if(s.name==='start')return s.i===n-1||s.i===12;
  if(s.name==='end')return s.i===3||s.i>7&&s.i<n-7&&s.i%18===0&&!s.bridge;
  return s.i===9||s.i===n-6||s.i>12&&s.i<n-9&&s.i%18===0;
}
export function townGround(x,z,y){
  if(x>=-132&&x<=124&&z>=-95&&z<=123)return 0;
  if(x>=119&&x<=141&&Math.abs(z-37)<3.1)return .04;
  if(x>=119&&x<=134&&Math.abs(z+10)<3.1)return .04;
  return deckAt(x,z,y)?.y??-4;
}
// Top-down selection hits the deck seen from above. Walking, driving and
// navigation below an overpass instead retain their own elevation.
export function mapHeight(x,z){
  return townGround(x,z);
}
// Party checks give a more useful destination than a broad district.
// Keep precise interiors out of the ordinary walking clock.
export function crewPlace(p){
  if(Math.abs(p.x)<2.65&&p.z>6.08&&p.z<8.591)return 'Front porch';
  if(p.x>7&&p.x<14.8&&Math.abs(p.z)<6.14)return 'Garage';
  if(Math.abs(p.x)<7&&Math.abs(p.z)<6.12&&p.y>2.9)return 'Home · Upstairs';
  for(const l of places){
    if(!l.w||l.id==='home'||!within(p,l))continue;
    if(l.id==='arcade')return p.y>2.15?'Arcade · Upstairs':'Pixel Tide Arcade';
    return l.name;
  }
  return district(p);
}
export function district(p){
  if(p.x>124||p.z>123){const a=roadAt(p);return a?.seg.bridge?'Bellwater Bridge':a?.seg.name==='ridge'?'Kite Ridge':a?.seg.name==='narrows'?'The Narrows':p.z>192?'South Point':'Saltglass Coast';}
  if(Math.abs(p.x)<15&&p.z> -18.24&&p.z<8)return 'Home';
  if(p.x>66)return 'Saltglass Harbor';
  if(p.z< -24)return 'The Commons';
  if(p.x< -62)return 'Old Town';
  if(p.z>52||p.z>21&&p.x<20)return 'Fern Gardens';
  if(p.x>22&&p.z>17)return p.x>42?'Cedar Court':'Cedar Hill';
  return 'High Street';
}
export const parks=[];
const random=rng('briar-greens');
for(let i=0;i<360;i++){
  const x=-128+247*random(),z=-91+209*random();
  if(X.some(a=>Math.abs(a-x)<7.8)||Z.some(a=>Math.abs(a-z)<7.8)||Math.abs(x)<17&&z>-22&&z<10||Math.abs(x)<19&&z< -29||Math.abs(x)<15&&z>23&&z<93)continue;
  if([...places,...residences].some(b=>b.w&&within({x,z},b,3.2))||parks.some(a=>dist(a,{x,z})<4.1))continue;
  parks.push({x,z,r:1.2+random()*1.25,hue:Math.floor(random()*5)});
}
for(const z of [-57,-50,-35,26,34,43,49,69,77,84,90])for(const x of [-13,-7,7,13]){
  if(Math.abs(x)===7&&z===-50||z<0&&x<0&&z>-48||z>27&&z<47&&Math.abs(x)===7)continue;
  parks.push({x,z,r:1.4+random()*.8,hue:z>64?3:Math.floor(random()*5)});
}
export class PathGraph{
  constructor(){this.nodes=[];this.edges=[];this.byKey=new Map();}
  node(p){
    const k=p.x.toFixed(2)+'/'+p.z.toFixed(2)+'/'+(p.y||0).toFixed(2);
    if(!this.byKey.has(k)){
      const n={x:p.x,z:p.z,y:p.y||0,idx:this.nodes.length,links:[]};
      this.byKey.set(k,n);this.nodes.push(n);
    }
    return this.byKey.get(k);
  }
  connect(a,b,extra=0){
    a=this.node(a);b=this.node(b);
    if(a===b||a.links.some(q=>q.to===b))return;
    const cost=range(a,b)+extra;a.links.push({to:b,cost});b.links.push({to:a,cost});this.edges.push([a,b]);
  }
  nearest(p){
    let best=null,cost=Infinity;
    const useY=Number.isFinite(p.y);
    for(const [a,b] of this.edges){
      const dx=b.x-a.x,dz=b.z-a.z,dy=useY?b.y-a.y:0;
      const t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz+(useY?p.y-a.y:0)*dy)/(dx*dx+dy*dy+dz*dz||1));
      const x=a.x+t*dx,z=a.z+t*dz,y=mix(a.y,b.y,t);
      const score=(p.x-x)**2+(p.z-z)**2+(useY?(p.y-y)**2:0);
      if(score<cost){cost=score;best={x,y,z,t,d:Math.hypot(p.x-x,p.z-z),a,b};}
    }
    return best;
  }
  route(start,end){
    return this.projectedRoutes(start,[this.nearest(end)])[0];
  }
  // The map needs every shop and activity at once. Share one search
  // from the player's path projection, including the crossing penalties.
  projectedRoutes(start,destinations){
    const src=this.nearest(start),copy=({x,y,z})=>({x,y,z});
    const ends=new Map(),results=destinations.map(dest=>{
      if(!src||!dest)return {points:[]};
      if(src.a===dest.a&&src.b===dest.b)return {points:[copy(src),copy(dest)]};
      const record={dest,best:Infinity,finish:null};
      for(const n of [dest.a,dest.b]){
        if(!ends.has(n))ends.set(n,[]);
        ends.get(n).push(record);
      }
      return record;
    });
    if(!ends.size)return results.map(r=>r.points);
    const score=new Float64Array(this.nodes.length).fill(Infinity),prev=new Map(),queue=[];
    for(const n of [src.a,src.b]){score[n.idx]=range(n,src);queue.push(n);}
    while(queue.length){
      let min=0;
      for(let i=1;i<queue.length;i++)if(score[queue[i].idx]<score[queue[min].idx])min=i;
      const n=queue[min];queue[min]=queue[queue.length-1];queue.pop();
      const value=score[n.idx];
      if(results.length===1&&value>results[0].best)break;
      const at=ends.get(n);
      if(at)for(const record of at){
        const cost=value+range(n,record.dest);
        if(cost<record.best){record.best=cost;record.finish=n;}
      }
      for(const {to,cost} of n.links)if(score[to.idx]>value+cost+.0001){
        score[to.idx]=value+cost;prev.set(to,n);queue.push(to);
      }
    }
    return results.map(({points,finish,dest})=>{
      if(points)return points;
      if(!finish)return [];
      const result=[copy(dest)];
      for(let n=finish;n;n=prev.get(n))result.push(copy(n));
      result.push(copy(src));return result.reverse().filter((p,i,a)=>!i||dist(p,a[i-1])>.04);
    });
  }
}
function buildPaths(){
  const g=new PathGraph(),rows=[],cols=[],spurs=[];
  for(const z of Z)for(const s of [-1,1])rows.push({z:z+s*SIDE,xs:X.flatMap(x=>[x-SIDE,x+SIDE])});
  for(const x of X)for(const s of [-1,1])cols.push({x:x+s*SIDE,zs:Z.flatMap(z=>[z-SIDE,z+SIDE])});
  const near=(list,k,v)=>list.reduce((a,b)=>Math.abs(a[k]-v)<Math.abs(b[k]-v)?a:b);
  for(const l of places){
    if(!l.w)continue;
    const p=l.enter;
    if(['dock','parcel','gull'].includes(l.id)){
      const side=cols.at(-1);side.zs.push(p.z);spurs.push([point(side.x,p.z),p]);continue;
    }
    const row=near(rows.filter(r=>l.front*(r.z-l.z)>0),'z',p.z);
    row.xs.push(p.x);spurs.push([point(p.x,row.z),p]);
  }
  for(const h of residences){
    if(h.x>109||h.x< -109)continue;
    const row=near(rows,'z',h.enter.z);row.xs.push(h.x);spurs.push([point(h.x,row.z),h.enter]);
  }
  const sorted=a=>Array.from(new Set(a)).sort((a,b)=>a-b);
  for(const {z,xs} of rows){
    const v=sorted(xs);for(let i=1;i<v.length;i++)g.connect(point(v[i-1],z),point(v[i],z));
  }
  for(const {x,zs} of cols){
    const v=sorted(zs);
    for(let i=1;i<v.length;i++){
      const start=v[i-1],end=v[i];
      // Give the bandstand posts, the full-sized garage and the three
      // loaner bikes a clear berth. Each jog stays on the same pavement.
      const bends=x===-21+SIDE&&start===-69+SIDE?[[-48,-15.62],[-36,-15.62]]:
        x===21-SIDE&&start===-27+SIDE?[[-18.9,15.64],[6.6,15.64]]:
        x===21+SIDE&&start===15+SIDE?[[22.699,27.27],[32,27.27],[33.8,x]]:[];
      let prev=point(x,start);
      for(const [z,side] of bends){const p=point(side,z);g.connect(prev,p);prev=p;}
      g.connect(prev,point(x,end));
    }
  }
  g.trails=[];
  for(const [a,b] of spurs){
    if(b!==place.commons.enter){g.connect(a,b);continue;}
    // Two visible paths flank the fountain in front of the clock tower.
    for(const side of [-1,1]){
      let prev=a;
      for(const [x,z] of [[0,-36.4],[3.44,-38.23],[3.44,-43.77],[0,-46.2]]){
        const p=point(side*x,z);g.connect(prev,p);g.trails.push([prev,p]);prev=p;
      }
      g.connect(prev,b);g.trails.push([prev,b]);
    }
  }
  const sidePoint=(s,end,side)=>{
    const [x,y,z]=roadSection(s,end)(side*5.928,0);
    return point(x,z,y);
  };
  for(const s of segments){
    const n=coast[s.name].length-1;
    if(s.name==='start'&&s.i===1||s.name==='end'&&s.i===n)continue;
    for(const side of [-1,1]){
      if(!shoulder(s,side))continue;
      const a=s.name==='start'&&s.i===2?point(105+SIDE,15-side*SIDE):sidePoint(s,0,side);
      const b=s.name==='end'&&s.i===n-1?point(-21-side*SIDE,99+SIDE):sidePoint(s,1,side);
      g.connect(a,b);
    }
    if(coastCrossing(s))g.connect(sidePoint(s,0,-1),sidePoint(s,0,1),1.5);
  }
  for(const id of ['ridge','narrows','bridge','point']){
    const l=place[id],{x,y,z}=g.nearest(l);
    l.enter=point(x,z,y);
  }
  return g;
}
export const paths=buildPaths();

export const shopPalette=[
 ['#e6b77f','#47695c','#a44937'],['#8cb8ad','#284e56','#ce854a'],['#eed3ac','#466c69','#ba7137'],
 ['#eebf7e','#86482f','#428181'],['#88a0a8','#384454','#d99243'],['#edce9b','#b53f35','#436660'],['#487185','#213c5e','#e56b67']
];
