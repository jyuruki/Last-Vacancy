import {group,box,rod,bake,lit} from './kit.js';
import {ink} from './props.js';
import {clamp,dist} from './math.js';
import {carriedBy,carryRadius} from './carry-space.js';
import {models} from './driving.js';
import {fixture} from './house-access.js';

const x=10.9,z=6,half=2.87,radius=.437,top=2.272,step=.324,stroke=2.967,H=Math.PI/2;
const speed=.52;
export function railPoint(travel){
  const angle=clamp((travel-top)/radius,0,H);
  return {y:.04+Math.min(travel,top)+Math.sin(angle)*radius,
    z:z+radius*(Math.cos(angle)-1)-Math.max(0,travel-top-radius*H)};
}
// Place each leaf between the same two hinge pins as its neighbors.
// A panel rolling through the bend still has real depth and a solid underside.
export function panelAt(amount,index){
  const a=railPoint(amount*stroke+index*step),b=railPoint(amount*stroke+(index+1)*step);
  const angle=Math.atan2(b.z-a.z,b.y-a.y);
  const depth=index===6?.162:.142;
  return {x,y:(a.y+b.y)*.5,z:(a.z+b.z)*.5,angle,w:half*2,
    h:Math.abs(b.y-a.y)+Math.abs(Math.sin(angle))*depth,d:Math.abs(b.z-a.z)+Math.abs(Math.cos(angle))*depth};
}

// Intersect the safety beam with both axes of the shell and of the threshold.
// Sweep a short distance along the current velocity, including lateral slide.
export function acrossGate(c,look=.093){
  const m=models[c.type];
  if(!m||c.storage||c.y>2.69||c.y< -2.45||Math.abs(c.x-x)>9||Math.abs(c.z-z)>6)return false;
  const s=Math.sin(c.yaw),a=Math.cos(c.yaw),sn=Math.abs(s),cs=Math.abs(a);
  const front=(c.v||0)*look*.5,side=(c.slip||0)*look*.5,turn=Math.abs(c.turn||0)*look*m.length*.5;
  const dx=c.x-x+front*s+side*a,dz=c.z-z-front*a+side*s;
  const w=m.width*.5+Math.abs(side)+turn,l=m.length*.5+Math.abs(front)+turn;
  const end=half+.091,band=.278;
  return Math.abs(dx)<=end+cs*w+sn*l&&Math.abs(dz)<=band+cs*l+sn*w&&
    Math.abs(dx*a+dz*s)<=w+cs*end+sn*band&&Math.abs(dx*s-dz*a)<=l+sn*end+cs*band;
}
export function doorwayOccupied(people,cars,panels,g){
  for(const p of people)if(!p.away&&p.y<2.72&&p.y> -1.682){
    if(Math.abs(p.x-x)<half+.339&&Math.abs(p.z-z)<.509)return true;
    const box=carriedBy(p,g);
    if(box&&Math.abs(box.x-x)<half+carryRadius&&Math.abs(box.z-z)<.19+carryRadius)return true;
  }
  if(cars)for(const c of cars)if(acrossGate(c))return true;
  if(panels)for(const b of panels)if(b.carDoor&&!b.removed&&!b.disabled&&Math.abs(b.x-x)<half+.12+b.w/2&&
    Math.abs(b.z-z)<.164+b.d/2&&b.y-b.h/2<2.69&&b.y+b.h/2>0)return true;
  return false;
}
export function snapshotGate(town){
  const door=town?.garage;
  if(door)return {open:!!door.open,amount:Math.round(door.amount*1000)/1000};
}
// Guests draw between authoritative samples. Bound extrapolation when the
// host suspends and apply setup immediately so a late join never sees a slam.
export function gateMotion(state,blocked,reversed,sync){
  let budget=0,correction=0,legacy=false;
  function receive(packet,initial=false){
    if(!packet)return;
    state.open=!!packet.open;
    legacy=!Number.isFinite(packet.amount);
    if(legacy)return;
    const q=clamp(packet.amount),d=q-state.amount;
    budget=.146;correction=0;
    if(initial||Math.abs(d)>.099||q===(state.open?1:0)){
      state.amount=q;sync();
    }else correction=d;
  }
  function tick(dt,guest=false){
    if(guest&&!legacy){
      dt=Math.min(dt,budget);budget-=dt;
      if(!dt)return;
    }else if(!guest&&!state.open&&state.amount>0&&blocked()){
      state.open=true;reversed();
    }
    const adjust=guest&&!legacy?correction*(1-Math.exp(-14*dt)):0;
    correction-=adjust;
    const amount=clamp(state.amount+speed*dt*(state.open?1:-1)+adjust);
    if(amount===state.amount)return;
    state.amount=amount;sync();
  }
  return {tick,receive};
}
export function installGate(g,w,room){
  const preview=w.id==='housePreview',parts=[],lights=[];
  const nearby=()=>preview||g.world?.id==='town'&&dist(g.p,{x,z})<16;
  const owner=()=>preview||!g.net?.guest;
  const occupied=()=>doorwayOccupied(g.people('town'),!preview&&g.vehicles,w.moving,g);
  const state=w.garage={open:false,amount:0};
  const clear=lit('#83e8ae'),moving=lit('#ffe98e'),stop=lit('#ff643d');
  let lastOpen=false,previous=0,lastLight,alert=0,click=0;
  function warn(){
    alert=1.19;light();
    if(!nearby())return;
    g.tell('Keep the garage doorway clear',1.69,'warn');
    g.sound.play('button',.96,.748);
  }
  function toggle(){
    if(!owner())return g.tell('The owner controls the garage');
    if(state.open&&occupied())return warn();
    state.open=!state.open;
  }
  const name=()=>!owner()?'Owner’s switch':state.open?'Close garage':'Open garage';
  const target=w.focus('garageGate',x,1.219,z,name,toggle,{r:3.378,size:.851,bias:.076});
  for(const side of [-1,1]){
    const at=x+side*2.904;
    box(room,at,1.162,5.938,.089,2.328,.161,ink);
    box(room,at,2.749,4.252,.073,.077,2.679,ink);
    let from=railPoint(top);
    for(let i=1;i<=6;i++){
      const to=railPoint(top+i*radius*H/6);
      rod(room,[at,from.y,from.z],[at,to.y,to.z],.042,ink);from=to;
    }
    box(room,at,.253,5.763,.126,.144,.127,ink);
    lights.push(box(w.dynamic,at-side*.054,.258,5.713,.062,.079,.071,clear));
  }
  for(let i=0;i<8;i++){
    const panel=group(w.dynamic);
    box(panel,0,0,0,5.74,.318,.112,'#546f72');
    for(const s of [-1,1])box(panel,0,0,.058*s,5.62,.243,.027,'#71908e');
    if(i===6)for(let j=-2;j<=2;j++)box(panel,j*1.079,0,0,.91,.191,.162,'#172f3a');
    if(i===0)box(panel,0,-.147,0,5.714,.029,.138,ink);
    if(i===3)for(const s of [-1,1]){
      for(const j of [-1,1])box(panel,j*.252,0,s*.086,.044,.082,.057,ink);
      box(panel,0,0,s*.123,.547,.052,.042,'#192e35');
    }
    // Register the entire track in the spatial bins once. The narrow
    // collision box below is contained by this envelope at every step.
    const solid=w.solid(x,1.4,4.563,5.74,2.78,3.422,{owner:'garageGate'});
    parts.push({panel:bake(panel),solid});
  }
  w.solid(10.91,3.171,0,7.818,.127,12.05,{owner:'garageCeiling'});
  for(const at of [5.71,6.26]){
    box(room,13.994,1.282,at,.258,.512,.069,ink);
    lights.push(box(w.dynamic,13.994,1.323,at+(at>6?.044:-.044),.157,.156,.049,clear));
    if(at<6)fixture(w,'garageSwitch',name,toggle);
    else w.focus('garageSwitch'+at,13.994,1.32,at,name,toggle,{r:2.472});
  }
  function light(){
    const next=alert>0?stop:state.amount>0&&state.amount<1?moving:clear;
    if(lastLight===next)return;
    for(const mesh of lights)mesh.material=next;
    lastLight=next;
  }
  function sync(){
    for(let i=0;i<parts.length;i++){
      const {panel,solid}=parts[i],v=panelAt(state.amount,i);
      panel.position.set(x,v.y,v.z);panel.rotation.x=v.angle;
      Object.assign(solid,v);
      if(i===3){
        target.y=v.y;target.z=v.z;
        w.hot.relocate(target,target.r);
      }
    }
    light();
  }
  const motion=gateMotion(state,occupied,warn,sync);
  const tick=dt=>{
    if(alert>0){alert-=dt;if(alert<=0)light();}
    if(!owner()&&g.net.waiting)return;
    motion.tick(dt,!owner());
    if(previous===state.amount&&lastOpen===state.open)return;
    if(nearby()){
      if(lastOpen!==state.open)g.sound.play('motor',1.49,state.open?.736:.619);
      else if(state.amount===0||state.amount===1)g.sound.play('door',.68,state.open?.813:.63);
      else if(Math.floor(state.amount*8)!==click)g.sound.play('drawer',.16,.63);
    }
    lastOpen=state.open;previous=state.amount;click=Math.floor(previous*8);
  };
  w.garageDoor={tick,sync,receive:(packet,initial)=>{
    motion.receive(packet,initial);
    if(initial){lastOpen=state.open;previous=state.amount;click=Math.floor(previous*8);}
  }};
  w.update.push(tick);sync();
}
