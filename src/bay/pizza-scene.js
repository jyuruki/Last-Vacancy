import {group,box,soft,cyl,ring,rod,lit,bake,label,dispose,clearGroup,canvasMat,print} from './kit.js';
import {Person} from './people.js';
import {cream,brass,ink} from './props.js';
import {clamp,dist,damp,wrap,mix,TAU,offset,bearing} from './math.js';
import {kitchen as K,boardOrder,byOrder,standAt,patronSpot,outputPosition,transferTime,rackAddress,ovenPosition} from './pizza-plan.js';
import {menu,recipeText} from './pizza-food.js';
import {red,milk,teal,rail,steel,PieArt,pieOnPan,carton,prepTool} from './pizza-art.js';
import {stateName} from './drone-flight.js';
import {customer} from './pizza-kitchen.js';
import {receiveZone,sailing,passClear} from './tray-reach.js';
import {traySpace} from './tray-space.js';
import {newTransfer,transferAt,trayPose} from './pizza-transfer.js';
import {tagTarget} from './pizza-rail.js';
import {pizzaRoom} from './pizza-room.js';
import {sixSlices} from './pizza-slice.js';
import {WorkingHands,workCursor} from './pizza-hands.js';
const H=Math.PI/2,R=Math.PI;
const arms=[[-.329,1.047,.549],[.329,1.047,.549]];
const downHands=[[-.223,.948,.518],[.223,.948,.518]];
function at(n,p,yaw=0){
 n.position.set(p.x,p.y,p.z);n.rotation.set(0,-yaw,0);
}
const custBox=person=>offset(person,person.yaw,0,.581,1.057);
export function cookPose(o,time=0){
 if(!o)return;
 if(o.stage==='held')return {hands:arms};
 if(o.stage==='fold')return {lean:.177,pitch:-.76,hands:downHands};
 if(o.stage==='board'){
   const c=workCursor(o),drawing=o.cursor&&o.touchUntil>time,dx=drawing?c.x*.371:0;
   const forward=drawing?clamp(.68-c.z*.136,.57,.75):.579;
   const t=o.toss?clamp((time-o.toss)/1.064):0,up=.37*Math.sin(t*R);
   const sauce=o.tool==='sauce',holding=o.tool==='ball';
   const spread=holding?.163:.252+up*.233;
   // The prep bench faces south. Its screen-right is the cook's right
   // (negative X on the avatar) even when observed from behind.
   const right=[-spread-dx,(sauce?1.327:1.121)+up,holding?.49:forward];
   const left=[spread-dx*.45,1.116+up,holding?.49:o.tool==='stretch'?forward:.489];
   return {pitch:o.toss?-.104:-.724,lean:.143,hands:[right,left]};
 }
}
function porch(parent,look){
 const body={skin:look%6,hair:look%9,dye:look%5,eyes:look%4,freckles:look%3===1?2:0};
 const clothes={top:['salt','coral','polo','knit','sage'][look%5],bottom:look%3?'jeans':'shorts',outer:look%4===2?'jacket':''};
 const rig=new Person(parent,body,clothes);
 return rig;
}
function title(root,tag,t,w=.691){
 if(tag===root.userData.ticket&&root.userData.width===w)return;
 clearGroup(root);root.userData.ticket=tag;root.userData.width=w;
 if(tag)label(root,tag,0,0,0,w,.281,cream,t);
}
function quad(parent,n){
 const root=group(parent),chassis=group(root),fans=[],id=[red,teal,'#bd642b'][n];
 soft(chassis,0,.093,0,.338,.184,.514,id);
 box(chassis,0,.172,0,.242,.047,.24,cream);
 cyl(chassis,0,.039,-.243,.087,.087,ink,9,1,H);cyl(chassis,0,.039,-.298,.052,.029,lit('#4dc0d1'),9,1,H);
 for(const s of [-1,1]){
   box(chassis,s*.134,.082,.252,.071,.057,.063,lit('#ffb451'));
   rod(chassis,[s*.171,.052,-.181],[s*.256,-.186,-.207],.022,rail);
   rod(chassis,[s*.171,.052,.181],[s*.256,-.186,.207],.022,rail);
   rod(chassis,[s*.256,-.187,-.244],[s*.256,-.187,.244],.022,rail);
   for(const z of [-1,1]){
     const x=s*.339,b=z*.306;
     rod(chassis,[0,.104,.068*z],[x,.104,b],.044,rail);
     cyl(chassis,x,.111,b,.059,.128,id,8);
     cyl(chassis,x,.197,b,.039,.039,brass,9);
     ring(chassis,x,.167,b,.233,.011,rail,H,0,0,14);
     const r=group(root,x,.174,b);
     box(r,0,0,0,.418,.012,.051,ink);box(r,0,0,0,.048,.012,.403,steel);
     fans.push(bake(r));
   }
 }
 bake(chassis);
 const cargo=carton(root,true).root;cargo.scale.setScalar(.673);
 cargo.position.y=-.154;
 return {root,fans,cargo};
}
function follow(o,goal,dt){
 if(!o.shown||dist(o.position,goal)>1.478)o.position.set(goal.x,goal.y,goal.z);
 else o.position.lerp(goal,1-Math.exp(-dt*27));
 o.shown=true;
}
export class PierScene{
 constructor(game,w,l){
   this.game=game;this.g=game.g;this.w=w;this.room=pizzaRoom(game,w,l);
   this.room.tag.rotation.y=game.state.walk?0:R;
   this.root=group(w.dynamic);this.flights=K.pads.map((_,j)=>quad(w.dynamic,j));
   this.orders=new Map();this.people=new Map();this.homes=new Map();this.print='';this.ears=new Map();
   this.reaches=new Map();this.goggles=new Map();this.last=-1;this.t=.5;
   w.update.push((dt,eye)=>this.update(dt,eye));
 }
 get s(){return this.game.state;}
 watchBoard(rec,o,dt,eye){
   const {pos,ticket,bins,draw,balls}=rec;
   ticket.visible=!(this.g.activity?.kind==='prep'&&this.g.activity?.board===pos&&!this.g.activity.peek);
   bins.visible=dist(eye,pos)<8.1;
   draw.visible=dist(eye,pos)<11;
   draw.position.z=damp(draw.position.z,pos.z-(o?.drawer?.544:0),16.31,dt);
   for(let i=0;i<balls.length;i++)balls[i].visible=!o?.wanted||i!==(o.slot??1);
   rec.ladle.visible=o?.tool!=='sauce';
   if(o?.number===rec.stamp&&rec.filled)return;
   clearGroup(ticket);rec.stamp=o?.number;rec.filled=true;
   if(o){
     const card=canvasMat(640,150,(c,W,B)=>{
       c.fillStyle='#fff1d2';c.fillRect(0,0,W,B);c.fillStyle=o.kind==='online'?teal:red;c.fillRect(0,0,172,B);
       c.font='bold 53px Bay';c.textAlign='center';c.fillStyle='#fff1d2';c.fillText('#'+o.number,86,91,153);
       c.fillStyle='#2a322e';c.font='bold 48px Headland';c.textAlign='left';c.fillText(menu[o.recipe].name,189,61,440);
       c.font='bold 31px Bay';c.fillText(recipeText(o.recipe),189,116,432);
     },{transparent:false,depthWrite:true});
     print(ticket,card,0,0,.022,1.782,.411);
   }else label(ticket,'Free board',0,0,.031,1.543,.267,milk,teal);
 }
 showScreen(){
   const s=this.s,stamp=[s.online,s.offer?.id,...s.pads.map(p=>p.state)].join();
   if(stamp===this.print)return;
   this.print=stamp;
   const {screen}=this.room;clearGroup(screen);
   const mat=canvasMat(520,290,(c,W,B)=>{
     c.fillStyle='#163039';c.fillRect(0,0,W,B);
     c.fillStyle=s.online?'#a7ebbe':'#ffbc92';c.font='bold 36px Bay';c.fillText(s.online?'TAKING ORDERS':'OFFLINE',23,50);
     c.fillStyle='#ffefc4';c.font='bold 53px Headland';c.fillText(s.online?s.offer?menu[s.offer.recipe].name:'Pads reserved':'Pier Pizza',22,122,471);
     c.fillStyle='#b1dbd7';c.font='bold 25px Bay';c.fillText(s.online&&s.offer?recipeText(s.offer.recipe):'Use the switch on the right',23,165,467);
     for(const [i,p] of s.pads.entries()){
       const x=19+i*164;c.fillStyle=p.order?red:teal;c.fillRect(x,202,149,65);
       c.fillStyle=cream;c.font='bold 28px Bay';c.fillText((i+1)+'  '+(p.order&&p.state==='rest'?'Booked':stateName[p.state]),x+9,245,131);
     }
   },{transparent:false,depthWrite:true});
   print(screen,mat,0,0,.011,1.324,.748);
 }
 update(dt,eye){
   const s=this.s;
   const near=Math.abs(eye.x-34.8)<20&&Math.abs(eye.z-33)<24;
   this.root.visible=near;
   const room=this.room;
   room.tag.visible=dist(eye,K.sign)<38;
   if(room.tag.visible)room.tag.rotation.y=damp(room.tag.rotation.y,s.walk?0:R,8.451,dt);
   if(near){
     room.knob.rotation.x=damp(room.knob.rotation.x,s.online?-.551:.516,15,dt);
     this.showScreen();
     for(const [n,r] of room.prep.entries())this.watchBoard(r,boardOrder(s,n),dt,eye);
     this.patrons(dt,eye);this.items(dt,eye);
   }else{
     if(this.reaches.size)this.reaches.clear();
     for(const r of room.prep){r.bins.visible=false;r.draw.visible=false;}
   }
   this.sky(dt,eye);
 }
 patrons(dt,eye){
   const s=this.s;
   for(const [id,m] of this.people)if(!s.people.some(p=>p.id===id)){m.rig.free();this.people.delete(id);}
   for(const p of s.people){
     let m=this.people.get(p.id);
     if(!m){
       const rig=porch(this.root,p.look),tag=group(rig.root,0,2.019,0);
       const box=carton(rig.rig,true).root;box.scale.setScalar(.858);box.position.set(0,1.047,.605);
       m={rig,tag,box,angle:p.yaw};this.people.set(p.id,m);
     }
     const {rig,tag}=m,root=rig.root;
     const taking=p.step==='receive',show=p.step==='waiting'||p.step==='collect',speak=p.step==='order';
     title(tag,show?'#'+p.number:speak?p.name:'',speak?teal:red,speak?.966:.649);
     m.angle=wrap(m.angle+wrap(p.yaw-m.angle)*clamp(dt*17));
     follow(root,{x:p.x,y:p.z>23.92?.064:.073,z:p.z},dt);
     root.rotation.y=R-m.angle;
     tag.rotation.y=-root.rotation.y-this.g.p.yaw;
     const gesture=speak?Math.max(0,Math.sin(p.clock*2.11))*.293:0;
     m.box.visible=!!p.box;
     rig.animate({t:s.t,walk:p.walk,phase:p.phase,headYaw:Math.sin(p.seq+s.t*.833)*.138,action:gesture,hands:taking||p.box?arms:null});
   }
 }
 item(o){
   const id=o.id,element=this.orders.get(id);
   const cook=o.stage==='oven'&&this.s.t-o.start>13;
   const signature=o.stage==='board'?'work':o.stage==='fold'?'fold':o.form==='boxed'?'packed':o.stage==='meal'?'slices'+o.slices:o.form==='raw'||o.form==='baking'&&!cook?'pan':'cooked';
   if(element?.kind===signature)return element;
   this.remove(id);
   const root=group(this.root),form=group(root);
   const m={root,form,kind:signature,tag:group(root),tool:'',id};
   if(signature==='work'){
     m.art=new PieArt(form);m.tag.visible=false;
   }else if(signature==='fold'){
     m.box=carton(form);m.art=new PieArt(form,true);m.art.draw(o.pie);m.art.root.scale.setScalar(.611);m.art.root.position.y=.042;
     m.tag.visible=false;
   }else if(signature==='packed'){
     carton(form,true);
   }else if(o.stage==='meal'){
     sixSlices(form,o.pie,o.slices);m.tag.visible=false;
   }else{
     pieOnPan(form,o.pie,signature==='cooked',.423);
     m.lift=group(root);
     for(const s of [-1,1]){
       box(m.lift,s*.303,-.063,0,.049,.043,1.034,steel);
       box(m.lift,s*.573,-.043,.507,.097,.091,.089,rail);
     }
     box(m.lift,0,-.047,.507,1.201,.074,.055,steel);
     bake(m.lift);
     m.fork=group(root);
     for(const s of [-1,1])box(m.fork,s*.247,-.071,0,.173,.045,.906,steel);
     box(m.fork,0,-.078,.461,.662,.072,.051,teal);
     box(m.fork,0,-.072,.489,.129,.034,.005,lit('#ffcc68'));
     bake(m.fork);m.fork.visible=false;
   }
   this.orders.set(id,m);
   return m;
 }
 remove(id){
   const m=this.orders.get(id);
   if(!m)return;
   if(m.focus)this.w.remove(m.focus.id);
   if(m.rail)this.w.remove(m.rail.id);
   if(m.focus||m.rail)this.w.hot.sweep();
   dispose(m.root);this.orders.delete(id);
 }
 work(m,o,dt){
   const active=this.g.activity,a=active?.surface&&active.id===o.id?active:null;
   const p=a?.order||o;
   at(m.root,K.prep[o.board],R);m.art.draw(p.pie);
   const tossing=p.toss?clamp((this.s.t-p.toss)/1.064):0;
   m.form.position.y=.049+3.79*tossing*(1-tossing);
   m.form.rotation.set(Math.sin(tossing*TAU)*.241,tossing*TAU,Math.sin(tossing*TAU)*.261);
   const key=p.tool;
   if(m.tool!==key){
     dispose(m.held);m.held=null;dispose(m.aim);m.aim=null;m.tool=key;
     if(key&&key!=='stretch'){
       m.held=prepTool(m.root,key);
       m.aim=group(m.root);
       ring(m.aim,0,0,0,key==='ball'?.237:.19,.012,lit('#fff8c5'),H,0,0,20);
       for(const s of [-1,1])box(m.aim,0,.004,s*.205,.026,.007,.064,lit('#ffea9d'));
       bake(m.aim);
     }
   }
   if(this.closeHands(m,a)){
     m.hands.update(m,p,a,dt,tossing);return;
   }
   if(m.held){
     m.aim.visible=false;m.held.visible=!!p.owner&&!a?.peek;
     if(!m.held.visible)return;
     const stand=standAt('prep',o.board),board=K.prep[o.board],hand=cookPose(p,this.s.t).hands[0];
     const y=hand[1]+stand.y-board.y,z=board.z-stand.z-hand[2];
     m.held.rotation.set(0,0,0);
     if(key==='ball')m.held.position.set(0,y-.124,z-.038);
     else if(key==='sauce'){
       m.held.rotation.y=-1.741;
       const grip=m.held.position.set(.208,.283,-.29).applyQuaternion(m.held.quaternion);
       grip.set(-hand[0]-grip.x,y-grip.y,z-grip.z);
     }else m.held.position.set(-hand[0],y-.09,z-.066);
   }
 }
 closeHands(m,active){
   const visible=active?.surface&&active.id===m.id&&!active.peek;
   if(visible&&!m.hands)m.hands=new WorkingHands(m.root,this.g.avatar);
   if(m.hands)m.hands.root.visible=!!visible;
   return visible;
 }
 reach(a,id,order){
   const r=this.reaches.get(id);
   if(r&&(!order||r.order===order)&&!a.seat)return trayPose(a,r.pose,r.weight);
 }
 transition(m,o){
   if(!m?.stage||m.stage===o.stage&&m.owner===o.owner)return m?.motion;
   const p=m.root.position;
   const from={x:p.x,y:p.y,z:p.z,yaw:-m.root.rotation.y,scale:m.form.scale.x,stage:m.stage,owner:m.owner,rack:m.slot,seen:m.seen};
   if(m.stage==='board'){from.y+=.049;from.scale=1.345;}
   const d=this.w.pierStaff;
   return newTransfer(from,o,this.g.elapsed,d.sign<0&&d.t>.27);
 }
 items(dt,eye){
   const s=this.s,g=this.g;
   this.reaches.clear();
   for(const [id] of this.orders)if(!byOrder(s,id))this.remove(id);
   for(const o of s.orders){
     const last=this.orders.get(o.id),motion=this.transition(last,o);
     if(o.stage==='cargo'&&!motion){if(last)this.remove(o.id);continue;}
     const m=this.item(o),n=m.root;
     m.motion=motion;m.stage=o.stage;m.owner=o.owner;m.slot=o.rack;m.seen=g.elapsed;
     n.visible=true;m.form.scale.setScalar(1);
     if(m.rail&&(o.stage!=='rack'||m.rail.slot!==o.rack)){
       this.w.remove(m.rail.id);this.w.hot.sweep();m.rail=null;
     }
     if(m.lift)m.lift.visible=o.stage==='oven'&&o.start>s.t+.166;
     if(m.fork)m.fork.visible=o.stage==='oven'&&s.t-o.start>20||o.stage==='rack'&&o.fromOven&&s.t-o.since<transferTime*.573;
     if(o.stage==='board'){this.work(m,o,dt);continue;}
     if(o.stage==='fold'){
       at(n,K.boxes[o.box]);const active=g.activity;
       m.box.set(o.flaps,active?.id===o.id?active.fold||0:0);
       if(this.closeHands(m,active))m.hands.fold(m.box,active.order,active,dt);
       continue;
     }
     const free=o.stage==='set'||o.stage==='throw'||o.offer===g.s.id;
     let pos,rot=0,show=false;
     if(o.stage==='held'){
       const a=o.owner===g.s.id?g.p:g.net.actor(o.owner);
       if(!a){n.visible=false;continue;}
       pos=traySpace(this.w,a,o.form==='boxed');rot=a.yaw;
       if(a===g.p&&!g.third){
         m.form.scale.setScalar(.826);
         pos.y-=o.form==='boxed'?.127:.054;
       }else m.form.scale.setScalar(1);
       const lift=a===g.p&&g.activity?.id===o.id&&g.activity.charged!=null?.114*g.activity.power():0;
       pos.y=Math.max(pos.top,pos.y+lift+Math.sin((a.phase||0)*2)*(a.walk||0)*.024);
       show=a!==g.p;
     }else if(o.stage==='rack'){
       pos=outputPosition(o,s.t);
       show=!o.fromOven||s.t-o.since>transferTime*.92;
     }
     else if(o.stage==='oven'){pos=ovenPosition(o,s.t);}
     else if(o.stage==='meal'){pos=K.tables[o.table];}
     else if(o.stage==='cargo'){
       const pad=s.pads[o.pad];pos={x:pad.x,y:pad.y-.154,z:pad.z};rot=pad.yaw;m.form.scale.setScalar(.673);
     }
     else if(o.stage==='take'){
       const c=customer(s,o);pos={x:K.pickup.x,y:1.115,z:K.pickup.z-.131};
       if(c?.step==='receive'){
         const t=clamp(c.clock/.735),end=custBox(c);
         pos={x:mix(pos.x,end.x,t),y:mix(pos.y,end.y+.07,t)+Math.sin(R*t)*.108,z:mix(pos.z,end.z,t)};
         m.form.scale.setScalar(1-t*.142);
       }
     }else if(o.drop){pos=o.drop;rot=o.drop.yaw;show=true;}
     if(!pos){n.visible=false;continue;}
     let placement;
     if(motion){
       placement=transferAt(motion,g.elapsed,{...pos,yaw:rot,scale:m.form.scale.x});
       if(placement){
         if(m.lift)m.lift.visible=false;
         this.reaches.set(motion.actor,{order:o.id,pose:placement,weight:placement.actor});
         if(motion.pass)this.reaches.set(motion.pass,{order:o.id,pose:placement,weight:1-placement.actor});
         m.form.scale.setScalar(placement.scale);
         at(n,placement,placement.yaw);n.shown=true;
       }else{
         m.motion=null;
         if(o.stage==='cargo'){this.remove(o.id);continue;}
       }
     }
     if(!placement){
       if(motion||o.owner===g.s.id||!g.net.guest)at(n,pos,rot);else{follow(n,pos,dt);n.rotation.y=-rot;}
     }
     if(!placement&&o.stage==='held'){
       this.reaches.set(o.owner,{order:o.id,pose:{...n.position,scale:m.form.scale.x},weight:1});
     }
     n.rotation.z=o.drop?.tilt||0;
     if(show){
       const tiny=o.stage==='rack';
       m.tag.visible=true;
       const side=tiny&&eye.x>30.192;
       if(tiny&&!m.rail)m.rail=tagTarget(this.w,this.game,o);
       if(m.rail)m.rail.disabled=!side;
       title(m.tag,(tiny&&!side?rackAddress(o.rack)+' · ':'')+'#'+o.number,o.kind==='online'?teal:red,tiny?(side?.795:1.076):.731);
       if(tiny){
         if(side){
           const t=m.rail;
           m.tag.rotation.y=H;m.tag.position.set(t.x-n.position.x,t.y-n.position.y,t.z-n.position.z);
         }else{
           m.tag.rotation.y=0;m.tag.position.set(0,.022,.566);
         }
       }else{
         const angle=-n.rotation.y-g.p.yaw;
         const side=o.stage==='held'||o.stage==='throw'&&sailing(o.drop,g.p)?.651:0;
         m.tag.rotation.y=angle;
         m.tag.position.set(side*Math.cos(angle),side?.161:.318,-side*Math.sin(angle));
       }
       m.tag.scale.setScalar(tiny?(side?.477:.558):o.stage==='held'||o.stage==='throw'?.836:1);
     }else m.tag.visible=false;
     if(free){
       if(!m.focus)m.focus=this.w.focus('pie-'+o.id,pos.x,pos.y,pos.z,'Take #'+o.number,()=>this.game.take(o.id),{r:2.466,size:.521,bias:-.336,occlusion:.644});
       const thrown=o.stage==='throw'&&sailing(o.drop,g.p);
       const zone=thrown&&receiveZone(this.w,{...g.p,space:'town'},o.drop);
       const offer=o.stage==='held'&&passClear(this.w,{...g.p,id:g.s.id,space:'town'},g.net.actor(o.owner));
       m.focus.disabled=!!(thrown&&!zone||o.stage==='held'&&!offer);
       Object.assign(m.focus,{x:pos.x,y:pos.y+.098,z:pos.z,r:thrown?4.8:2.466,size:thrown?1.02:.521,
         title:(thrown?'Catch #':'Take #')+o.number,occlusion:.034});this.w.hot.relocate(m.focus,m.focus.r);
     }else if(m.focus)m.focus.disabled=true;
   }
 }
 sky(dt,eye){
   const s=this.s,g=this.g;
   const local=g.activity?.drone;
   for(const [n,drone] of s.pads.entries()){
     const p=local?.index===n?local:drone;
     const f=this.flights[n],root=f.root;
     const running=!['armed','rest'].includes(p.state);
     root.visible=dist(p,eye)<(running?75:19);
     if(root.visible){
       if(local===p||!g.net.guest)at(root,p,p.yaw);else follow(root,p,dt);
       root.rotation.set(p.lean,-p.yaw,p.bank,'YXZ');
       if(running)for(const [j,fan] of f.fans.entries())fan.rotation.y+=dt*(j%2?-1:1)*53.47;
       const moving=this.orders.get(p.order)?.motion;
       const attaching=moving?.stage==='cargo'&&this.root.visible&&g.elapsed-moving.t<moving.duration;
       f.cargo.visible=!!p.order&&!attaching&&p.state!=='rest'&&(p.state!=='deliver'||p.t<.407);
       if(local===p&&p.state==='fly'&&g.camera.position.distanceTo(root.position)<.796)root.visible=false;
     }
     if(p.home<0)continue;
     const spot=patronSpot(p.home);
     if(dist(spot,eye)>46)continue;
     let visitor=this.homes.get(p.order);
     if(!visitor){
       const rig=porch(this.w.dynamic,5+p.home);
       const pizza=carton(this.w.dynamic,true).root;
       pizza.scale.setScalar(.676);
       visitor={rig,spot,pizza,until:0,yaw:spot.yaw};this.homes.set(p.order,visitor);
     }
     const {rig,pizza}=visitor;
     const yaw=dist(spot,p)<12?bearing(spot,p):spot.yaw;
     visitor.yaw=wrap(visitor.yaw+wrap(yaw-visitor.yaw)*clamp(dt*14));
     rig.root.visible=true;rig.place(spot,visitor.yaw);
     const taking=p.state==='deliver';
     const wave=dist(spot,p)<24?.884:0;
     let hands=null;
     if(taking){
       const reach=clamp(p.t/.396),ease=clamp((p.t-.407)/.671),t=ease*ease*(3-2*ease);
       // Palms meet the near corners before the box lets go of the skid.
       const height=mix(p.y-.154,spot.y+1.061,t);
       const palm=clamp(height-spot.y-.033,1.021,1.43),ahead=mix(.627,.476,t);
       hands=[-1,1].map(side=>[side*mix(side<0&&wave?.471:.305,.254,reach),
         mix(side<0&&wave?1.761:.851,palm,reach),mix(.109,ahead,reach)]);
       if(p.t>=.407){
         visitor.until=g.elapsed+3.443;
         const end=offset(spot,visitor.yaw,0,.53);
         pizza.position.set(mix(p.x,end.x,t),height,mix(p.z,end.z,t));
         pizza.rotation.y=-p.yaw+wrap(p.yaw-visitor.yaw)*t;
       }
     }
     rig.animate({t:g.elapsed,wave:taking?0:wave,pitch:taking?-.218:Math.atan2(p.y-1.8,dist(p,spot)),hands});
     pizza.visible=taking&&p.t>=.407;
   }
   for(const [id,v] of this.homes){
     if(!byOrder(s,id)&&g.elapsed>v.until){v.rig.free();dispose(v.pizza);this.homes.delete(id);}
     else if(dist(eye,v.spot)>46){v.rig.root.visible=false;v.pizza.visible=false;}
     else if(v.until&&!byOrder(s,id)){
       const age=g.elapsed+3.443-v.until,turn=clamp((age-.304)/.521),walk=clamp((age-.826)/1.417);
       const yaw=v.yaw+R*turn,pos={...v.spot,z:v.spot.z-v.spot.front*walk*1.613};
       v.rig.root.visible=v.pizza.visible=true;v.rig.place(pos,yaw);
       v.rig.animate({t:g.elapsed,walk:walk>0&&walk<1?1:0,phase:age*8.62,hands:[[-.254,1.028,.476],[.254,1.028,.476]],pitch:-.18});
       const end=offset(pos,yaw,0,.53,1.061);
       v.pizza.position.copy(end);v.pizza.rotation.y=-yaw;
     }
   }
 }
}
