import {within,clamp} from './math.js';
import {product,boxSize} from './catalogue.js';
import {gardenPlan,gardenFloor} from './garden.js';
import {circulation} from './survey.js';

const H=Math.PI/2;
export const homeSpawn={x:-2.29,y:.04,z:-1.61,yaw:-.775,pitch:-.162};
export const homeDoors=[
 {id:'front',x:0,z:6,w:1.7,h:2.5,dir:Math.PI,name:'Front door'},
 {id:'impossible',x:0,z:-6,w:1.82,h:2.58,dir:0,name:'Impossible Door'},
 {id:'garageIn',x:7,z:2.9,w:1.68,h:2.36,dir:H,name:'Garage door'},
 {id:'yardDoor',x:11,z:-6,w:1.58,h:2.36,dir:0,name:'Garden door'}
];
const access=(name,x,z,radius=.254,y=.04)=>({name,x,z,y,radius});
const approach=(key,...args)=>({...access(...args),key});
export const essentials=[
 approach('mirror','the mirror',-4.5,-1.23),approach('dresser','the dresser',-1.98,-4.56),approach('wardrobe','the wardrobe',-5.36,-1.513),
 approach('report','the bedside report',-5.998,-2.585,.41),approach('desk','the house computer',-2.49,2.459,.443),
 approach('radio','the radio',1.92,4.575,.299),access('the street',0,8.26),
 access('the Impossible Door',0,-5.05),access('the garage',8.1,2.83),
 approach('store','the parcel shelves',8.62,-3.5),approach('keyRack','the key rack',13.44,2.54),
 approach('garageSwitch','the garage switch',13.982,4.958),access('the garden door',11,-5.04)
];
export const floorZones=[
 {x:0,z:0,w:13.77,d:11.77,y:.04},{x:10.91,z:0,w:7.58,d:11.77,y:.04,id:'garage'}
];
export const addonZones={
 dining:{x:10.9,z:-9,w:7.8,d:6},trophy:{x:-10,z:-3,w:6,d:6},workshop:{x:-10,z:3,w:6,d:6},research:{x:10.9,z:-15,w:7.8,d:6}
};
export const extensionBays={
 west:{name:'West wing',x:-10,z:-3,conflict:'trophy',w:[3,6],d:[4,6]},
 porch:{name:'Sun porch',x:-10,z:3,conflict:'workshop',w:[3,6],d:[4.5,6]},
 garden:{name:'Garden room',x:3.692,z:-9,w:[3.5,6],d:[3.5,9]}
};
export function extension(bay,w,d){
  const b=extensionBays[bay];
  if(!b)return null;
  const north=bay==='garden';
  return {bay,x:north?b.x:-7-w/2,z:north?-6-d/2:bay==='porch'?6-d/2:-6+d/2,w,d};
}
export const stairs={
  x:6.054,z:-3.07,width:1.428,start:-1.174,end:-4.921,
  gap:{x:6.065,z:-3.046,w:1.636,d:3.79},
  guard:{x:5.24,z:-3.05,w:.101,d:3.765},
  bottom:{x:6.041,z:-.65,y:.04},top:{x:6.051,z:-5.355,y:3.26}
};
export function shellPlan(h){
  const has=k=>h.additions.includes(k),upper=has('upper'),zone=k=>h.zones.find(q=>q.bay===k),north=zone('garden');
  const walls=[],windows=[],doors=homeDoors.map(d=>({...d})),fixtures=[],rooms=floorZones.map(r=>({...r}));
  const visit=essentials.slice(),thresholds=[],partitions=[];
  const wall=(x,z,w,d,y=0,height=3.16,attrs={})=>walls.push({x,z,w,d,y:y+height/2,h:height,...attrs});
  function span(x,z,width,dir,slots=[],bottom=0,high=3.16,attrs={}){
    const side=Math.abs(Math.sin(dir))>.5,sign=side?-Math.sign(Math.sin(dir)):Math.sign(Math.cos(dir));
    const part=(start,end,y,h)=>{
      if(end-start<.005||h<=0)return;
      const a=(start+end)/2*sign,b=end-start;
      wall(side?x:x+a,side?z+a:z,side?.155:b,side?b:.155,bottom+y,h,attrs);
    };
    let cur=-width/2;
    for(const [center,len,kind='pane',opts={}] of slots.sort((a,b)=>a[0]-b[0])){
      const l=center-len/2,r=center+len/2;
      part(cur,l,0,high);
      if(kind==='pane'){
        const low=opts.low??.869,height=opts.height??1.62;
        part(l,r,0,low);part(l,r,low+height,high-low-height);
        windows.push({x:side?x:x+center*sign,z:side?z+center*sign:z,w:len,h:height,y:bottom+low+height/2,dir,...opts,...attrs});
      }else part(l,r,opts.height||2.49,high-(opts.height||2.49));
      cur=r;
    }
    part(cur,width/2,0,high);
  }
  const outside=(x,z,width,dir,slots,ex,ez,level=0)=>span(x,z,width,dir,slots,level,level?2.98:3.16,{ex,ez});
  outside(0,-6,14,0,[[-4.44,2.49,'pane',{curtains:true}],[0,1.82,'door',{height:2.58}],north?[north.x,1.478,'door']:[3.92,2.81]],0,-1);
  outside(0,6,14,Math.PI,[[-4.17,3.24,'pane',{curtains:true}],[0,1.7,'door',{height:2.5}],[4.1,2.416]],0,1);
  const west=[],wings=[];
  for(const [k,bay,n,at] of [['trophy','west',-3,-2.866],['workshop','porch',3,4.124]]){
    if(has(k)||zone(bay)){
      const extra=zone(bay),b=extra||addonZones[k],name=extra?extensionBays[bay].name:k==='trophy'?'Trophy room':'Workshop';
      const id=extra?'wing'+bay:k;
      west.push([-at,1.41,'door']);doors.push({id:id+'Door',x:-7,z:at,w:1.41,dir:-H,name});
      const room={...b,name,id,y:.04};rooms.push(room);wings.push(room);
      visit.push(access(name,b.x,b.z,.753));
    if(id==='workshop')visit.push(approach('forge','the workbench',-10.99,3,.525));
    }else west.push([-n,2.28]);
  }
  outside(-7,0,12,H,west,-1,0);
  span(7,0,12,-H,[[2.9,1.68,'door',{height:2.36}]]);
  const passage=has('dining')||has('research');
  if(passage)doors[3].name=has('dining')?'Dining room':'Gallery';
  outside(10.9,-6,7.8,0,[[.1,1.58,'door',{height:2.36}]],0,passage?0:-1);
  outside(14.8,0,12,-H,[[0,2.56]],1,0);
  outside(10.9,6,7.8,Math.PI,[[0,5.74,'garage',{height:2.63}]],0,1);
  span(-1.15,-3,6,-H,[[1.27,1.95,'opening',{height:2.62}]]);
  thresholds.push({x:-1.15,z:-1.73,w:1.95,dir:-H});
  wall(-4.07,0,5.85,.15);
  if(upper)wall(3.91,-1.91,2.46,.15);
  else wall(4.81,-1.91,4.26,.15);
  if(upper){
    rooms.push({x:0,z:0,w:13.75,d:11.75,y:3.26,id:'loft'});
    for(const [x,z,width,dir] of [[0,-6,14,0],[0,6,14,Math.PI],[-7,0,12,H],[7,0,12,-H]])outside(x,z,width,dir,[[-3.45,2.62],[3.45,2.62]],Math.sign(x),Math.sign(z),3.21);
    span(0,0,12,H,[[1,1.92,'door']],3.25,2.91);
    doors.push({id:'guestRoom',x:0,z:-1,y:3.26,w:1.92,dir:H,name:'Guest suite'});
    visit.push(approach('study','the loft desk',3.26,1.482,.456,3.26),access('the guest bed',-3.827,-1.58,.48,3.26));
  }
  for(const b of wings){
    const side=b.z<0?-1:1;
    outside(b.x-b.w/2,b.z,b.d,H,[[0,Math.min(2.45,b.d-1.12)]],-1,0);
    outside(b.x,b.z+side*b.d/2,b.w,0,[[0,Math.min(b.w-1.05,2.5)]],0,side);
    const shared=wings.length===2&&wings.every(q=>q.d===6);
    if(!shared||side<0){
      const len=shared?Math.max(...wings.map(o=>o.w)):b.w;
      wall(-7-len/2,b.z-side*b.d/2,len,.15);
    }
  }
  if(north){
    const b=north;
    rooms.push({...b,id:'winggarden',name:'Garden room',y:.04});
    doors.push({id:'winggardenDoor',x:b.x,z:-6,w:1.478,dir:0,name:'Garden room'});
    for(const side of [-1,1])outside(b.x+side*b.w/2,b.z,b.d,H,[[0,Math.min(3.451,b.d-1.089)]],side,0);
    outside(b.x,b.z-b.d/2,b.w,0,[[0,1.418,'door']],0,-1);
    doors.push({id:'gardenExit',x:b.x,z:b.z-b.d/2,w:1.418,dir:0,name:'Back garden'});
    visit.push(access('the garden room',b.x,b.z,.691));
  }
  if(passage){
    const width=has('dining')?7.8:2.941,cx=has('dining')?10.9:11;
    rooms.push({x:cx,z:-9,w:width,d:6,y:.04,id:has('dining')?'dining':'gallery',name:has('dining')?'Dining room':'Gallery'});
    for(const side of [-1,1])outside(cx+side*width/2,-9,6,H,[[0,2.36]],side,0);
    outside(10.9,-12,has('research')?7.8:width,0,[[.1,1.6,'door']],0,has('research')?0:-1);
    doors.push({id:'sunroomDoor',x:11,z:-12,w:1.6,dir:0,name:has('research')?'Research room':'Garden door'});
    if(has('dining'))visit.push(access('the dining table',11.17,-9,.44));
  }
  if(has('research')){
    rooms.push({...addonZones.research,y:.04,id:'research',name:'Research room'});
    outside(7,-15,6,H,[[0,1.38,'door']],-1,0);
    outside(14.8,-15,6,H,[[0,2.35]],1,0);
    outside(10.9,-18,7.8,0,[[0,3.86]],0,-1);
    doors.push({id:'labGarden',x:7,z:-15,w:1.38,dir:-H,name:'Garden door'});
    visit.push(approach('lab','the lab',10.95,-16.041,.434));
  }
  for(const custom of h.walls){
    const {x,z,vertical,len,kind}=custom,dir=vertical?-H:0,y=custom.y||0;
    const leaf=Math.min(1.42,len-.496),off=custom.offset||0;
    span(x,z,len,dir,kind==='door'?[[off,leaf,'door']]:kind==='window'?[[off,Math.min(2,len-.496)]]:[],y,y?2.966:3.172,{custom:custom.id});
    if(kind==='door')doors.push({id:custom.id,x:vertical?x:x+off,y:y+.04,z:vertical?z+off:z,w:leaf,dir,name:'Interior door',custom:true});
    partitions.push(wallRect(custom));
  }
  const fixed=(id,x,z,w,d,h=1,y=.04)=>fixtures.push({id,x,z,w,d,y:y+h/2,h});
  fixed('bed',-4.54,-4.43,2.24,2.47,1.13);
  fixed('report',-6.23,-4.88,.88,.79,.79);
  fixed('dresser',-2.265,-5.47,1.677,.72,1.08);
  fixed('mirror',-4.47,-.176,1.29,.17,2.16);
  fixed('desk',-2.4,.529,2.06,.84,1.53);
  fixed('stool',-2.495,1.58,.76,.748,.92);
  fixed('starterShelf',-6.59,2.12,.52,2.11,2.31);
  fixed('radio',1.976,5.6,1.381,.55,1.19);
  fixed('couch',4.19,.05,2.21,.93,.97);
  fixed('tea',4.28,1.63,1.54,.742,.51);
  fixed('floorLamp',upper?-3.811:5.87,upper?5.435:.13,.48,.48,1.68);
  fixed('bays',7.51,-2.11,.85,6.69,2.5);
  fixed('rack',14.343,-3.689,.79,3.5,2.21);
  fixed('keyRack',14.42,2.594,.634,1.082,1.794);
  fixed('wardrobe',-6.54,-1.09,.727,1.545,2.27);
  fixed('sink',north?3.934:upper?3.375:4.13,north?-2.427:-5.47,north?2.185:upper?2.987:4.527,.86,1.053);
  if(upper){
    fixed('stairs',6.054,-3.34,1.67,5.254,5.423);
    fixed('guestBed',-4.18,-3.77,2.246,2.461,1.127,3.26);
    fixed('loftShelf',2.04,-5.68,2.19,.44,2.014,3.26);
    fixed('study',3.26,.478,2.41,.8,1.48,3.26);
  }
  if(has('dining'))fixed('dining',8.727,-8.99,2.66,3.011,1.034);
  if(has('trophy'))fixed('trophy',-12.32,-3,.756,4.492,1.46);
  if(has('research'))fixed('research',11,-17.26,4.86,.86,1.42);
  if(has('workshop'))fixed('workshop',-12.31,3,.783,4.307,1.143);
  const garden=gardenPlan(h);
  if(garden)fixtures.push(...garden.rails,garden.bench,garden.border);
  return {walls,doors,windows,fixtures,rooms,partitions,upper,stairs,thresholds,access:visit,spawn:homeSpawn,garden};
}
export function overlap(a,b,pad=0){
  return Math.abs(a.x-b.x)<(a.w+b.w)/2+pad-.0001&&Math.abs(a.z-b.z)<(a.d+b.d)/2+pad-.0001;
}
export const itemRect=o=>({...boxSize(o),x:o.x,z:o.z,y:o.y||.04,id:o.id,kind:o.kind});
export function wallRect(o){
  return {x:o.x,y:(o.y||0)+1.471,z:o.z,w:o.vertical?.155:o.len,d:o.vertical?o.len:.155,h:2.923,kind:o.kind,id:o.id};
}
export function doorZones(plan){
  return plan.doors.map(d=>{
    const v=Math.abs(Math.sin(d.dir))>.5;
    return {id:d.id,x:d.x,z:d.z,w:v?d.w*2+.09:d.w+.164,d:v?d.w+.164:d.w*2+.09,y:d.y||0,h:2.36};
  }).concat([{x:10.9,z:5.42,w:5.9,d:1.33,y:0,h:2.48},
    {x:10.9,z:1.14,w:3.82,d:7.41,y:0,h:1.91}]);
}
// The floor mesh is inset from the outside walls. A picture rests against
// the plaster, with its ends kept inside the room and clear of window frames.
export function mountWall(plan,spec,eye,aim,floor){
  let best=null,distance=1.54;
  for(const b of plan.walls){
    const vertical=b.d>b.w,normal=vertical?'x':'z',along=vertical?'z':'x';
    const width=vertical?b.d:b.w,depth=vertical?b.w:b.d;
    if(width<spec.w||b.y+b.h/2<floor+1.9||b.y-b.h/2>floor+.76)continue;
    const side=eye[normal]<b[normal]?-1:1;
    const face=b[normal]+side*(depth/2+spec.d/2+.016);
    if(Math.abs(aim[normal]-face)>=distance)continue;
    for(const room of plan.rooms){
      if(Math.abs(room.y-floor)>.2)continue;
      const roomDepth=vertical?room.w:room.d,roomWidth=vertical?room.d:room.w;
      if(Math.abs(face-room[normal])+spec.d/2>roomDepth/2+.046)continue;
      const lo=Math.max(b[along]-width/2+.01,room[along]-roomWidth/2)+spec.w/2;
      const hi=Math.min(b[along]+width/2-.01,room[along]+roomWidth/2)-spec.w/2;
      if(lo>hi)continue;
      const u=clamp(aim[along],lo,hi),d=Math.hypot(aim[normal]-face,aim[along]-u);
      if(d>=distance)continue;
      distance=d;
      best={[normal]:face,[along]:u,rot:vertical?side*H:side===1?0:Math.PI};
    }
  }
  return best;
}
export function placedValid(h,item,plan=shellPlan(h),people=[]){
  const spec=product[item.kind];if(!spec)return 'Unknown object';
  const rect=itemRect(item);
  if(![item.x,item.y,item.z,item.rot].every(Number.isFinite))return 'Choose a surface';
  const wall=spec.type==='wall',rug=spec.type==='rug',side=Math.abs(Math.sin(item.rot))>.7;
  const padX=wall&&side?.046:.005,padZ=wall&&!side?.046:.005;
  const floor=plan.rooms.find(b=>Math.abs(item.x-b.x)+rect.w/2<=b.w/2+padX&&Math.abs(item.z-b.z)+rect.d/2<=b.d/2+padZ&&item.y+.05>=b.y&&item.y-b.y<2.62);
  const baseArea=floor||(!wall&&gardenFloor(plan,rect));
  if(!baseArea)return plan.garden?'Use a room or a clear spot in the garden':'Keep the footprint inside a room';
  if(item.y+rect.h>baseArea.y+3.065)return 'Too close to the ceiling';
  if(wall){
    const surface=plan.walls.find(b=>(b.d>b.w)===side&&overlap(rect,b,.095)&&b.y+b.h/2>item.y+rect.h-.015&&b.y-b.h/2<item.y+.015&&
      (side?Math.abs(item.z-b.z)+rect.d/2<=b.d/2+.012:Math.abs(item.x-b.x)+rect.w/2<=b.w/2+.012));
    if(!surface||plan.walls.some(b=>overlap(rect,b)&&b.y-b.h/2<item.y+rect.h-.01&&b.y+b.h/2>item.y+.02))return 'Face a clear wall';
  }else if(plan.walls.some(b=>overlap(rect,b,floor?.02:.095)&&b.y-b.h/2<item.y+rect.h-.01&&b.y+b.h/2>item.y+.02))return 'Touches a wall';
  if(item.parent){
    const base=h.items.find(x=>x.id===item.parent);if(!base||product[base.kind]?.type!=='surface'||spec.type!=='small')return 'Needs a table';
    const support=itemRect(base);
    if(Math.abs(item.x-base.x)+rect.w/2>support.w/2+.008||Math.abs(item.z-base.z)+rect.d/2>support.d/2+.008||Math.abs(item.y-base.y-support.h)>.03)return 'Centre it on the tabletop';
  }else if(!wall&&Math.abs(item.y-baseArea.y)>.065)return 'Needs a level surface';
  if((!rug&&plan.fixtures.some(b=>overlap(rect,b,.022)&&item.y<b.y+b.h*.5&&item.y+rect.h>b.y-b.h/2))||
     doorZones(plan).some(b=>overlap(rect,b)&&item.y+rect.h>b.y+.01&&item.y<b.y+b.h))return 'Keep handles and fixtures clear';
  if(h.items.some(b=>b.id!==item.id&&b.id!==item.parent&&b.parent!==item.id&&overlap(rect,itemRect(b),.018)&&
    ((product[b.kind].type==='rug'&&rug)||(!rug&&product[b.kind].type!=='rug'&&b.y+itemRect(b).h>item.y+.01&&b.y<item.y+rect.h-.01))))return 'Space already occupied';
  if(!rug&&people.some(p=>within(p,rect,.31)&&p.y<item.y+rect.h&&p.y+1.72>item.y))return 'Someone is standing here';
  return '';
}

const above=(a,b)=>a.y-a.h/2>=b.y+b.h/2-.006;
const sameFloor=(a,b)=>!above(a,b)&&!above(b,a);
export function floorUnder(plan,o){
  return plan.rooms.find(b=>Math.abs(o.x-b.x)+o.w/2<=b.w/2+.178&&Math.abs(o.z-b.z)+o.d/2<=b.d/2+.178&&Math.abs(o.y-o.h/2-b.y)<.16);
}
function clash(r,a,b){
  if(!sameFloor(r,b)||!overlap(r,b,.016))return false;
  // Parallel wall faces cannot overlap. The end of a perpendicular wall
  // may meet a solid face, but it may not continue through the face.
  if((b.d>b.w)===!!a.vertical){
    const run=a.vertical?'z':'x',span=a.vertical?'d':'w';
    return Math.abs(r[run]-b[run])<(r[span]+b[span])/2-.008;
  }
  const across=a.vertical?'x':'z',run=a.vertical?'z':'x';
  const edge=(r[a.vertical?'d':'w']*.5-Math.abs(r[run]-b[run]));
  const other=b[a.vertical?'w':'d']*.5-Math.abs(r[across]-b[across]);
  return Math.min(edge,other)>.093;
}
export function wallValid(h,a,plan=shellPlan(h),people=[]){
  const min=a.kind==='door'?1.79:a.kind==='window'?1.4:.624;
  if(!['wall','door','window'].includes(a.kind)||![a.x,a.z,a.len,a.y??0,a.offset??0].every(Number.isFinite))return 'Choose a straight wall';
  if(a.len<min||a.len>12)return a.len<min?'Make it at least '+min.toFixed(2)+' m':'Use a second segment after 12 m';
  if(a.kind!=='wall'&&Math.abs(a.offset||0)>Math.max(0,a.len/2-(a.kind==='door'?.958:1.248))+.001)return 'Keep the opening inside its frame';
  const r=wallRect(a);
  if(!floorUnder(plan,r))return 'Keep the wall on one floor';
  if(plan.fixtures.some(b=>sameFloor(r,b)&&overlap(r,b,.081)))return 'Leave the furniture and stairs clear';
  if(plan.thresholds.some(d=>Math.abs((a.y||0)-(d.y||0))<2&&overlap(r,{x:d.x,z:d.z,w:.236,d:d.w},.07)))return 'Keep the bedroom arch clear';
  if(doorZones(plan).some(b=>b.id!==a.id&&Math.abs(b.y-(a.y||0))<2.35&&overlap(r,b,.019)))return 'A door or car needs that space';
  if(plan.windows.some(b=>b.custom!==a.id&&sameFloor(r,b)&&overlap(r,{x:b.x,z:b.z,w:Math.abs(Math.cos(b.dir))>.5?b.w:.155,d:Math.abs(Math.sin(b.dir))>.5?b.w:.155},.021)))return 'Keep the glass clear';
  if(plan.walls.some(b=>b.custom!==a.id&&clash(r,a,b)))return 'End at the other wall';
  if(people.some(p=>p.y+1.71>(a.y||0)&&p.y<(a.y||0)+2.99&&within(p,r,.331)))return 'Someone is standing here';
  if(a.kind==='door'){
    const zone=doorZones(plan).find(b=>b.id===a.id);
    if(zone){
      if(plan.fixtures.some(b=>sameFloor(r,b)&&overlap(b,zone,.011))||
        plan.walls.some(b=>!b.custom&&sameFloor(r,b)&&b.h>1&&overlap(b,zone,.01))||
        plan.windows.some(b=>sameFloor(r,b)&&overlap({...b,w:Math.abs(Math.cos(b.dir))>.5?b.w:.155,d:Math.abs(Math.sin(b.dir))>.5?b.w:.155},zone)))return 'Leave room for the door to swing';
      if(people.some(p=>Math.abs(p.y-(a.y||0))<1.61&&within(p,zone,.207)))return 'Wait for the doorway to clear';
    }
  }
  return '';
}
export function validateLayout(h,people=[],previous=h){
  const plan=shellPlan(h),solids=[],targets=[];
  for(const p of people)if(p.seat?.startsWith('item:')){
    const id=p.seat.slice(5),now=h.items.find(o=>o.id===id),old=previous.items.find(o=>o.id===id);
    if(!old||!now||['kind','x','y','z','rot'].some(k=>now[k]!==old[k]))return 'The seat is in use';
  }
  for(const item of h.items){
    const reason=placedValid(h,item,plan,people.filter(p=>p.seat!=='item:'+item.id));
    if(reason)return (product[item.kind]?.name||'Furniture')+' · '+reason;
    const b=itemRect(item);
    const {type,name}=product[b.kind];
    if(type==='rug')continue;
    const box={...b,id:'item:'+item.id,name,type,rot:item.rot,y:b.y+b.h*.5,floor:item.y>3.16?3.26:.04};
    if(type!=='wall')solids.push(box);
    targets.push(box);
  }
  for(const a of h.walls){
    const existing=previous.walls.some(b=>b.id===a.id&&b.x===a.x&&b.z===a.z&&b.y===a.y&&b.kind===a.kind&&b.vertical===a.vertical&&b.len===a.len&&b.offset===a.offset);
    const error=wallValid(h,a,plan,existing?[]:people);if(error)return error;
  }
  if(h.zones.some(z=>z.bay==='garden'&&z.d>7.5&&z.w>3.75)&&h.additions.includes('research'))return 'Leave a path to the lab garden door';
  return circulation(plan,solids,people,null,targets);
}
export function moveSet(items,old,next){
  const a=next.rot-old.rot,c=Math.cos(a),s=Math.sin(a);
  return items.map(b=>b.id===old.id?next:b.parent!==old.id?b:{
    ...b,x:next.x+(b.x-old.x)*c+(b.z-old.z)*s,z:next.z-(b.x-old.x)*s+(b.z-old.z)*c,y:b.y+next.y-old.y,rot:b.rot+a
  });
}
