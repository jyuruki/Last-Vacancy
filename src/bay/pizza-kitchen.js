import {DiningRoom,collectSpot,departSpot} from './pizza-visitors.js';
import {clamp,dist,bearing,wrap,hash,id,rng,clone} from './math.js';
import {residences} from './geography.js';
import {menu,food,emptyPie,nextTicket,radii,stretch,sweep,tossDough,evaluate,nextStep,payment} from './pizza-food.js';
import {passClear,pickupClear,receiveZone,sailing} from './tray-reach.js';
import {releaseTray,trayStep} from './tray-flight.js';
import {kitchen as K,firstBoard,nextPad,reaches,nearPizza,byOrder,occupied,beltTime,spacing,patronSpot,outputRack,doughSlots} from './pizza-plan.js';
import {droneAt,flightStep,startDelivery,cleanStick,recall,takePilot,inCockpit,hover,deliver,returnHome,pilotToken} from './drone-flight.js';

const ok=data=>({ok:true,data}),no=reason=>({ok:false,reason}),one=(o,i)=>Number.isInteger(i)&&i>=0&&i<o.length;
const names=['Lee','Sky','Trudy','Max','Brook','Sal','Nia','Tom','Rae','Jade','Mac','Kim','Pip','Val','Jo','Tess','Kit','Rory','Sol','Mae'];
const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const orderName=o=>menu[o.recipe]?.name||'Pie';
export const byNumber=(s,n)=>s.orders.find(o=>o.number===n);
export const customer=(s,o)=>s.people.find(p=>p.id===o.customer);
export const counterNext=s=>s.people.find(p=>p.step==='order');
export const onlineOrder=s=>s.online?s.offer:null;
const count=(s,kind)=>s.orders.filter(o=>o.kind===kind).length;
const pilotOps=new Set(['pilot','recall','pause','fly','deliver']);
const atWork=(s,id)=>occupied(s.orders,id)||inCockpit(s,id);
const queue=(s)=>s.people.filter(p=>['arrive','enter','line','order'].includes(p.step));
const keyFor=(s)=>s.session+'-'+(++s.issued).toString(36);
export function newKitchen(){
 return {version:1,session:id(),t:0,issued:0,serial:100,walk:false,online:false,deck:{seed:id(),round:0,stack:[]},
   offer:null,people:[],orders:[],pads:[0,1,2].map(droneAt),nextGuest:0,lastGuest:0,arrivals:0,served:0,
   kitchens:[0,0,0],history:[],revision:0};
}
function putToolsAway(o){
 // Once a catch has been accepted it should still count if a cook leaves
 // before the little landing animation finishes.
 if(o.stage==='board'&&o.toss&&o.caught)tossDough(o.pie,true);
 o.owner='';o.offer='';o.tool='';o.toss=0;o.caught=false;o.drawer=false;o.wanted=false;
 o.cursor=null;o.touchUntil=0;o.erasing=false;
}
export function saveKitchen(raw){
 const s=raw?.version===1&&Array.isArray(raw.orders)&&Array.isArray(raw.pads)&&Array.isArray(raw.people)?raw:newKitchen();
 // Existing customers, ovens and aircraft survive closure. Nobody owns a
 // physical tool until a body returns. Avoid inventing offline elapsed time.
 const occupiedSlots=new Set();
 for(const o of s.orders){
   putToolsAway(o);
   if(o.stage==='held'||o.stage==='throw'||o.stage==='set')recover(s,o);
   if(o.stage==='rack'){
     if(!int(o.rack,0,outputRack.rows*2-1)||occupiedSlots.has(o.rack))o.rack=freeRack(s,o);
     occupiedSlots.add(o.rack);
   }
 }
 for(const p of s.pads){
   if(p.state==='launch'||p.state==='fly'||p.state==='hover'&&p.pilot)hover(p);
   else p.pilot='';
 }
 return s;
}
function recover(s,o){
 o.owner='';o.drop=null;o.offer='';o.tool='';o.fly=null;o.drawer=false;o.wanted=false;o.toss=0;
 if(o.form==='raw')o.stage='board';
 else{
   o.stage='rack';o.rack=freeRack(s,o);o.since=s.t;o.fromOven=false;
 }
}
function freeRack(s,o){
 let n=0;while(s.orders.some(other=>other!==o&&other.stage==='rack'&&other.rack===n))n++;return n;
}
export function prepStroke(o,tool,points,erase){
 if(!Array.isArray(points)||!points.length||points.length>72||o.stage!=='board'||o.toss)return false;
 if(tool!=='stretch'&&!Object.hasOwn(food,tool))return false;
 const test=pt=>Array.isArray(pt)&&pt.length===2&&pt.every(k=>Number.isFinite(k)&&Math.abs(k)<3.2);
 if(!points.every(test))return false;
 let previous={x:points[0][0],z:points[0][1]},changed=false;
 for(const pt of points){
   const px={x:pt[0],z:pt[1]};
   const yes=tool==='stretch'?stretch(o.pie,previous,px):sweep(o.pie,tool,previous,px,!!erase);
   if(yes)changed=true;
   previous=px;
 }
 const last=points.at(-1);o.cursor=last;o.erasing=!!erase;
 return changed;
}
export function publicKitchen(s){
 // Never transmit the future deck or the private contributor ledger.
 const {t,orders,pads,people,revision,served,offer,online,walk}=s;
 return {t,orders:orders.map(o=>{const {effort,...shared}=o;return shared;}),pads,people,revision,served,offer,online,walk};
}
function apply(o,a,kind){
 const parts=o.effort[a.id]??=[];if(!parts.includes(kind))parts.push(kind);
}
function freeWaiting(s){
 return K.waits.findIndex((_,i)=>!s.orders.some(o=>o.wait===i&&o.kind==='counter'));
}
function destination(s){
 const random=rng(s.session+'home'+s.issued);
 const free=residences.map((h,i)=>i).filter(i=>!s.orders.some(o=>o.home===i));
 const near=free.filter(k=>dist(K.front,patronSpot(k))<99);
 const list=s.issued<6&&near.length?near:free;
 return list[Math.floor(random()*list.length)];
}
function nextOffer(s){
 if(s.offer||!s.online||nextPad(s.pads)===-1)return;
 const home=destination(s);
 s.offer={id:keyFor(s),recipe:nextTicket(s.deck),home,express:(hash(s.session+s.issued)%3)===1};
}
function customerSpawn(s,room){
 const seq=s.arrivals+1,side=seq%2===1?-1:1;
 const origin=room.arrival(34.8+side*5.427,21.23);
 if(!origin)return;
 s.arrivals=seq;
 const who=hash(s.session+seq)%names.length;
 const p={id:keyFor(s),name:names[who],recipe:nextTicket(s.deck),look:who,step:'arrive',clock:0,seq,
   ...origin,y:0,yaw:side===1?-Math.PI*.5:Math.PI*.5,walk:0,phase:0,order:'',number:0,wait:-1};
 s.people.push(p);s.nextGuest=s.t+7.127;
}
function makeOrder(s,kind,board,a,from){
 const pad=kind==='online'?nextPad(s.pads):-1;
 const n=++s.serial;
 const o={id:keyFor(s),number:n,kind,stage:'board',form:'raw',owner:'',offer:'',board,drawer:false,tool:'',cursor:null,
   recipe:from?.recipe||'chef',pie:emptyPie(),box:-1,flaps:0,rack:-1,pad,home:from?.home??-1,express:!!from?.express,wait:-1,
   customer:kind==='counter'?from.id:'',name:kind==='counter'?from.name:kind==='online'?patronSpot(from.home).name:'For the table',
   since:s.t,created:s.t,effort:{},fold:0,toss:0,caught:false,lift:0,mistakes:0};
 if(kind==='online'){s.offer=null;s.pads[pad].order=o.id;}
 if(kind==='counter'){
   const wait=freeWaiting(s);o.wait=wait;
   Object.assign(from,{step:'waiting',clock:0,wait,order:o.id,number:o.number});
 }
 s.orders.push(o);s.kitchens[board]++;nextOffer(s);return o;
}
function finished(s,o){
 const i=s.orders.indexOf(o);if(i<0)return false;
 s.orders.splice(i,1);return true;
}
function sameHand(s,a,o){
 return o?.stage==='held'&&o.owner===a.id&&occupied(s.orders,a.id)===o;
}
const outOfReach='Move a little closer';
const reserved='That station is in use';
const noWork='Your hands are full';
const noop='That ticket has moved';
function staff(a,point,r){return reaches(a,point,r)&&nearPizza(a,1.869);}
export class Kitchen{
 constructor(s,io={}){
   this.s=s;this.io=io;this.sticks=new Map();this.actors=new Map();this.autosave=0;this.lastDoor=0;
   this.world=null;this.dining=new DiningRoom();this.reaching=new Map();
 }
 effect(kind,pt,o=null,who=''){this.io.fx?.({kind,x:pt.x,z:pt.z,y:pt.y||0,number:o?.number,who});}
 changed(save=true){this.s.revision++;if(save)this.io.save?.();}
 release(who){
   this.reaching.delete(who);
   const s=this.s,p=inCockpit(s,who);
   if(p){if(p.state==='deliver')p.pilot='';else hover(p);this.sticks.delete(p.index);}
   const o=occupied(s.orders,who);
   if(o){
     if(o.stage==='held')recover(s,o);
     putToolsAway(o);
   }
   if(p||o)this.changed();
 }
 interact(a,d){
   if(a.space!=='town'||a.away||!d||typeof d.type!=='string')return no('Come back to Pier Pizza');
   const s=this.s,p=byOrder(s,d.id),kind=d.type,who=a.id;
   let value=null;
   const own=occupied(s.orders,who),flying=inCockpit(s,who);
   if(pilotOps.has(kind)){
     if(!one(s.pads,d.pad))return no(noop);
     const target=s.pads[d.pad];
     if(!target.order||pilotToken(target)!==d.token||kind!=='pilot'&&kind!=='recall'&&target!==flying)return no(kind==='fly'?'':'Flight changed · check the pad');
   }
   if(kind==='sign'||kind==='online'){
     const outside=kind==='sign';
     if(!reaches(a,outside?K.sign:K.switch,2.657)||outside&&a.z>23.916)return no(outOfReach);
     if(outside){
       if(typeof d.open!=='boolean')return no('');
       s.walk=d.open;s.nextGuest=s.t+.162;
       if(!s.walk)for(const customer of queue(s))Object.assign(customer,{step:customer.z>=23.981?'leave':'out',clock:0});
     }else{
       if(typeof d.open!=='boolean')return no('');
       s.online=d.open;nextOffer(s);
     }
     this.effect(outside?'flip':'switch',outside?K.sign:K.switch,null,who);
   }else if(kind==='accept'){
     if(own||flying)return no(noWork);
     const where=d.source;
     if(!['online','counter','table'].includes(where))return no('Unknown order');
     const board=firstBoard(s.orders);
     if(board<0)return no('All three boards have tickets');
     let ticket;
     if(where==='online'){
       if(!s.online||!staff(a,K.online,2.843))return no('Use the online screen');
       if(nextPad(s.pads)<0)return no('All three drone pads are reserved');
       ticket=s.offer;
     }else if(where==='counter'){
       if(!s.walk||!staff(a,K.till,2.864))return no('Take the order at the till');
       if(freeWaiting(s)<0)return no('Four customers are waiting for pickup');
       ticket=counterNext(s);
     }else{
       if(!staff(a,K.till,2.825)&&!K.prep.some(n=>staff(a,n,2.915)))return no(outOfReach);
       if(count(s,'table')>=2)return no('Share a pie before starting another');
     }
     if(where!=='table'&&(!ticket||ticket.id!==d.ticket))return no('The next order has changed');
     const o=makeOrder(s,where,board,a,ticket);
     this.effect('ticket',where==='online'?K.online:K.till,o,who);value={number:o.number,id:o.id,board,recipe:o.recipe,pad:o.pad};
   }else if(kind==='station'){
     if(flying||own&&own!==p)return no(noWork);
     if(!p||p.stage!=='board'||!reaches(a,K.prep[p.board],3.17)||a.z>40.122)return no(outOfReach);
     if(p.owner&&p.owner!==who)return no(reserved);
     p.owner=who;p.tool=p.pie.placed?'stretch':'';p.cursor=null;
     value=copyTicket(p);
   }else if(kind==='leave'){
     if(own&&own.id===d.id&&['fold','board'].includes(own.stage)){
       putToolsAway(own);
     }else return no('');
   }else if(kind==='report'){
     if(!p||!nearPizza(a,1.27))return no(noop);
     if(p.owner&&p.owner!==who)return no('Ask the current cook to release it');
     if(['set','throw','held'].includes(p.stage)){recover(s,p);value={form:p.form};}
     else if(p.stage==='board'&&d.cancel===true){
       if(p.kind==='counter'){
         const c=customer(s,p);if(c)Object.assign(c,{step:'leave',clock:0,number:0,order:''});
       }
       if(p.pad>=0)s.pads[p.pad].order='';
       finished(s,p);nextOffer(s);value={cancel:true};
     }else return no('Recover a carried or loose pie');
   }else if(['drawer','ball','place','select','draw','clear','toss','catch','lift'].includes(kind)){
     if(!p||p!==own||p.stage!=='board'||!reaches(a,K.prep[p.board],2.831))return no(noop);
     const pt=K.prep[p.board];
     const pie=p.pie;
     if(p.toss&&kind!=='catch')return no('Catch the dough first');
     if(kind==='drawer'){
       if(pie.placed||p.wanted)return no('Close the drawer after placing the dough');
       p.drawer=!p.drawer;this.effect('drawer',pt,p);
     }else if(kind==='ball'){
       if(!p.drawer||pie.placed||p.wanted)return no('Open the drawer and lift one dough ball');
       if(d.slot!=null&&!one(doughSlots,d.slot))return no('Choose a dough ball');
       p.slot=d.slot??1;p.tool='ball';p.wanted=true;this.effect('lift',pt,p);
     }else if(kind==='place'){
       if(!p.wanted||p.tool!=='ball'||pie.placed)return no('Take a ball from the drawer first');
       pie.placed=true;p.wanted=false;p.drawer=false;p.tool='stretch';apply(p,a,'dough');this.effect('pat',pt,p);
     }else if(kind==='select'){
       if(!pie.placed||!Object.hasOwn(food,d.tool)&&d.tool!=='stretch')return no('Put the dough on the board');
       if(d.tool!=='stretch'&&!radii(pie).stretched)return no('Stretch the dough out first');
       if(d.tool==='stretch'&&pie.layers.some(Boolean))return no('Clear the toppings before stretching');
       p.tool=d.tool;p.cursor=null;p.erasing=false;p.touchUntil=0;this.effect('pick',pt,p);
     }else if(kind==='draw'){
       if(d.tool!==p.tool||!pie.placed)return no('');
       const changed=prepStroke(p,p.tool,d.pts,d.erase);
       p.touchUntil=d.end?0:s.t+.19;
       if(changed&&!d.erase)apply(p,a,p.tool);
       if(changed||d.end)this.changed(!!d.end);
       return ok({v:s.revision,pie:clone(p.pie)});
     }else if(kind==='clear'){
       if(!Object.hasOwn(food,p.tool))return no('Choose a layer first');
       const n=food[p.tool].n;
       if(d.half===0)pie.layers[n]&=4032;else if(d.half===1)pie.layers[n]&=63;else pie.layers[n]=0;
       this.effect('wipe',pt,p);
     }else if(kind==='toss'){
       if(!pie.placed||pie.layers.some(Boolean))return no('Toss before adding toppings');
       p.toss=s.t||.001;p.tool='stretch';p.caught=false;this.effect('toss',pt,p);
     }else if(kind==='catch'){
       if(!p.toss||p.caught)return no('');
       const t=s.t-p.toss;if(t<.327||t>1.137)return no('Tap on the way down');
       p.caught=true;apply(p,a,'toss');this.effect('pat',pt,p);
     }else if(kind==='lift'){
       if(!evaluate(pie,p.recipe).correct)return no(nextStep(pie,p.recipe));
       p.stage='held';p.form='raw';p.lift=s.t;p.tool='';p.cursor=null;p.since=s.t;
       this.effect('lift',pt,p);
     }
     value=copyTicket(p);
   }else if(kind==='putBack'){
     if(!sameHand(s,a,p)||p.form!=='raw'||!reaches(a,K.prep[p.board],2.728))return no(noop);
     recover(s,p);this.effect('pat',K.prep[p.board],p);
   }else if(kind==='load'){
     if(!sameHand(s,a,p)||p.form!=='raw'||!reaches(a,K.load,2.923))return no('Carry a prepared pie to Load');
     if(!evaluate(p.pie,p.recipe).correct)return no('Check your ticket');
     const belt=s.orders.filter(o=>o.stage==='oven');
     if(belt.length>=3)return no('Three pans on the belt · Wait for one to clear');
     const start=Math.max(s.t,...belt.map(o=>o.start+spacing));
     Object.assign(p,{stage:'oven',owner:'',board:-1,since:s.t,start,offer:'',form:'baking',tool:''});apply(p,a,'load');
     this.effect('belt',K.load,p);value={id:p.id,number:p.number,start,clock:s.t};
   }else if(kind==='take'){
     if(own||flying)return no(noWork);
     if(!p)return no(noop);
     if(p.stage==='rack'){
       if(!reaches(a,K.ready,3.043))return no(outOfReach);
     }else if(p.stage==='set'||p.stage==='throw'){
       if(d.flight!=null&&d.flight!==p.since)return no(noop);
       if(p.stage==='throw'&&sailing(p.drop,a)){
         const zone=receiveZone(this.world,a,p.drop);
         if(!zone)return no(outOfReach);
         if(zone==='near'){
           this.reaching.set(who,{order:p,drop:p.drop,until:s.t+.512});
           this.effect('reach',a,p,who);
           return ok({reaching:true});
         }
       }else if(!pickupClear(this.world,a,p.drop))return no(outOfReach);
     }else if(p.stage==='held'&&p.offer===who&&p.offerUntil>=s.t){
       const giver=this.actors.get(p.owner);
       if(!passClear(this.world,giver,a))return no('Stand beside the other cook');
     }else return no(noop);
     this.takeInHand(p,a);value=copyTicket(p);
   }else if(kind==='offer'){
     if(!sameHand(s,a,p))return no(noop);
     const mate=this.actors.get(d.player);
     if(!passClear(this.world,a,mate,2.593)||atWork(s,mate.id))return no('Move beside a free friend');
     p.offer=mate.id;p.offerUntil=s.t+6.867;this.io.invite?.(mate.id,p.number,a.name);
   }else if(kind==='throw'||kind==='set'){
     if(!sameHand(s,a,p))return no(noop);
     this.toss(p,a,kind==='throw'?clamp(Number(d.power)||.53,.18,1):0);this.effect('toss',a,p);
   }else if(kind==='box'){
     const n=d.box;
     if(flying||!p||own&&own!==p||!one(K.boxes,n)||!reaches(a,K.boxes[n],2.314))return no(outOfReach);
     if(s.orders.some(o=>o!==p&&o.stage==='fold'&&o.box===n))return no('Choose the other box');
     if(p.stage==='fold'&&p.box===n){
       if(p.owner&&who!==p.owner)return no(reserved);
     }else if(sameHand(s,a,p)&&p.form==='baked'){
       p.stage='fold';p.since=s.t;p.box=n;p.offer='';p.flaps=0;p.fold=0;
     }else return no('Carry a baked pie from Ready');
     p.owner=who;
     value=copyTicket(p);this.effect('card',K.boxes[n],p);
   }else if(kind==='crease'){
     if(!p||own!==p||p.stage!=='fold'||!reaches(a,K.boxes[p.box],2.517))return no(noop);
     const box=K.boxes[p.box];
     if(d.side===1||d.side===2)p.flaps|=d.side;
     else if(d.side===3){
       if(p.flaps!==3)return no('Fold both side tabs in first');
       if(!Number.isFinite(d.fold)||d.fold<.79)return no('Pull the lid down over the pie');
       p.stage='held';p.form='boxed';p.since=s.t;p.box=-1;p.fold=1;p.finish=d.fold>=.945;
       apply(p,a,'box');
     }else return no('');
     this.effect('card',box,p);value=copyTicket(p);
   }else if(kind==='serve'){
     if(!sameHand(s,a,p)||p.kind!=='counter'||p.form!=='boxed'||!reaches(a,K.pickup,2.946))return no('Bring the boxed order to Pickup');
     const c=customer(s,p);
     if(!c||c.id!==d.customer||p.number!==c.number)return no('Box #'+p.number+' belongs to '+p.name);
     if(s.orders.some(o=>o.stage==='take'))return no('One moment · Customer collecting');
     if(!evaluate(p.pie,p.recipe).correct)return no('Wrong order');
     Object.assign(c,{step:'collect',clock:0});p.stage='take';p.owner='';p.since=s.t;p.offer='';
     apply(p,a,'serve');this.effect('pat',K.pickup,p);
   }else if(kind==='table'){
     if(!sameHand(s,a,p)||p.kind!=='table'||p.form==='raw'||!one(K.tables,d.table)||!reaches(a,K.tables[d.table],2.461))return no('Take a sharing pie to an open table');
     if(s.orders.some(o=>o.stage==='meal'&&o.table===d.table))return no('The table is full');
     Object.assign(p,{owner:'',form:'slices',stage:'meal',table:d.table,slices:6,since:s.t,offer:''});apply(p,a,'share');
     this.effect('slice',K.tables[d.table],p);
   }else if(kind==='slice'){
     if(!p||p.stage!=='meal'||p.slices<=0||!reaches(a,K.tables[p.table],2.216))return no(noop);
     if(own||flying)return no(noWork);
     p.slices--;apply(p,a,'taste');p.since=s.t;
     this.io.fx?.({kind:'eat',x:a.x,y:a.y,z:a.z,number:p.number,who,table:p.table,slice:p.slices,layers:[...p.pie.layers]});
     if(!p.slices)this.pay(p,true);
   }else if(kind==='pad'){
     if(!sameHand(s,a,p)||p.form!=='boxed'||p.kind!=='online'||p.pad!==d.pad)return no('Check the pad number on the box');
     const drone=s.pads[p.pad];
     if(!reaches(a,K.pads[p.pad],2.741)||drone.state!=='rest'||drone.order!==p.id)return no('This pad is occupied');
     startDelivery(drone,p);p.stage='cargo';p.owner='';p.offer='';p.since=s.t;apply(p,a,'cargo');
     this.effect('clasp',drone,p);value={pad:p.pad};
   }else if(kind==='pilot'){
     if(own||flying||a.seat)return no(noWork);
     const drone=s.pads[d.pad],o=byOrder(s,drone.order);
     if(!o||o.stage!=='cargo'||o.pad!==d.pad||o.home!==drone.home)return no(noop);
     const result=takePilot(drone,a);
     if(!result.ok)return result;
     drone.stamp=s.t;this.sticks.delete(d.pad);value={...drone};
   }else if(kind==='pause'){
     if(!flying||flying.state==='deliver')return no('');
     hover(flying);this.sticks.delete(flying.index);
   }else if(kind==='fly'){
     if(!flying||!['fly','launch'].includes(flying.state)||!nearPizza(a,2.74))return no('');
     const u=cleanStick(d);
     if(u.seq<=flying.seq)return no('');
     flying.seq=u.seq;flying.stamp=s.t;this.sticks.set(flying.index,u);return ok();
   }else if(kind==='recall'){
     if(!nearPizza(a,2.753))return no(outOfReach);
     const result=recall(s.pads[d.pad],who);if(!result.ok)return result;
     this.sticks.delete(d.pad);
   }else if(kind==='deliver'){
     if(!flying||!nearPizza(a,2.725))return no('No flight');
     const order=byOrder(s,flying.order);
     if(!order||order.stage!=='cargo'||order.pad!==d.pad||order.home!==flying.home)return no(noop);
     const result=deliver(flying,who);if(!result.ok)return result;
     apply(order,a,'deliver');this.sticks.delete(flying.index);this.effect('welcome',patronSpot(order.home),order);
   }else return no('Unknown kitchen action');
   this.changed();
   if(value?.pie)value.v=s.revision;
   return ok(value);
 }
 pay(o,table=false){
   const s=this.s;
   if(!s.orders.includes(o))return;
   const result=payment(o.pie,o.recipe,!!o.finish);
   if(!result.correct)return;
   const bonus=o.kind==='online'?o.express?9:7:0;
   const cash=table?0:result.amount+bonus;
   const who=Object.keys(o.effort);
   const label=orderName(o)+'  ·  '+(table?'Shared':result.stars+'★'+(bonus?'  + $'+bonus+' delivery':''));
   const body={kind:'pizza',name:label,cash,xp:table?0:5+result.stars,delivery:!!bonus,recipe:result.found,own:table,
      order:o.number,stars:result.stars,base:result.base,bonus};
   // Remove the unique physical ticket before issuing receipts. Re-entering
   // from a disconnect never creates a second copy of the paid order.
   if(!finished(s,o))return;
   if(!table)s.served++;
   s.history.unshift({id:o.id,number:o.number,name:orderName(o),cash,stars:result.stars,kind:o.kind});
   s.history.length=Math.min(s.history.length,12);
   if(this.io.payTogether)this.io.payTogether(who,'pier/'+o.id,body);
   else for(const player of who)this.io.pay?.(player,'pier/'+o.id,body);
   this.changed();
 }
 takeInHand(o,a){
   this.reaching.delete(a.id);
   Object.assign(o,{stage:'held',owner:a.id,offer:'',drop:null,rack:-1,since:this.s.t});
   this.effect('lift',a,o);
 }
 receive(){
   const s=this.s;
   for(const [id,{order,drop,until}] of this.reaching){
     const a=this.actors.get(id);
     if(!a||a.away||a.space!=='town'||a.seat||a.down||a.held||atWork(s,id)||s.t>until||
       order.stage!=='throw'||order.drop!==drop||!s.orders.includes(order)){
       this.reaching.delete(id);continue;
     }
     if(receiveZone(this.world,a,drop)==='touch'){
       this.takeInHand(order,a);this.changed();
     }
   }
 }
 toss(o,a,power){
   const d=releaseTray(this.world,a,o.form==='boxed',power);
   o.stage='throw';o.offer='';o.owner='';o.since=this.s.t;o.drop=d;
 }
 settle(o,dt){
   const s=this.s,d=o.drop,w=this.world;
   if(!d||s.t-o.since>18.455||d.y<-.74||!nearPizza(d,8.196)){
     recover(s,o);this.effect('back',o.form==='raw'?K.prep[o.board]:K.ready,o);
     this.changed();return;
   }
   if(o.stage==='set')return;
   let heard=false;
   const stopped=trayStep(w,d,o.form==='boxed',dt,()=>{
     if(!heard)this.effect('pat',d,o);
     heard=true;
   });
   if(stopped){o.stage='set';this.changed();}
 }
 patrons(dt,near,town){
   const s=this.s,t=s.t;
   const room=this.dining;
   room.begin(s.people,town);
   if(near&&s.walk&&t>=s.nextGuest&&s.people.length<8&&queue(s).length<3){
     customerSpawn(s,room);room.begin(s.people,town);this.changed(false);
   }
   let open=false;
   const line=queue(s),door=this.world?.pierEntry;
   for(let i=s.people.length-1;i>=0;i--){
     const p=s.people[i],o=byOrder(s,p.order);
     p.clock+=dt;
     const go=(step)=>{p.step=step;p.clock=0;};
     const crossing=p.step==='enter'||p.step==='out';
     if(crossing||p.step==='leave'||dist(p,K.front)<2.904)open=true;
     if(crossing&&door&&door.t<.88&&Math.abs(p.z-24)<1.16){
       p.walk*=.781;continue;
     }
     if(p.step==='arrive'){
       if(room.move(p,K.arrive,dt))go('enter');
     }else if(p.step==='enter'){
       if(room.move(p,K.inside,dt))go('line');
     }else if(p.step==='line'){
       const n=line.indexOf(p),spot=K.line[Math.min(2,Math.max(n,0))];
       if(room.move(p,spot,dt)){
         p.yaw=wrap(p.yaw+wrap(Math.PI-p.yaw)*clamp(dt*7));
         if(n===0){go('order');this.effect('hello',p);}
       }
     }else if(p.step==='order'){
       if(room.move(p,K.line[0],dt))p.yaw=wrap(p.yaw+wrap(bearing(p,K.till)-p.yaw)*clamp(dt*7));
     }else if(p.step==='waiting'){
       const spot=K.waits[p.wait];
       if(!o||!spot){go('leave');continue;}
       if(room.move(p,spot,dt))p.yaw=wrap(p.yaw+wrap(bearing(p,K.pickup)-p.yaw)*clamp(dt*5));
     }else if(p.step==='collect'){
       if(room.move(p,collectSpot,dt,2.184)){go('receive');p.yaw=bearing(p,K.pickup);p.walk=0;}
     }else if(p.step==='receive'){
       if(p.clock>.786){go('leave');p.box=true;if(o)this.pay(o);}
     }else if(p.step==='leave'){
       if(p.z<25.724||room.move(p,departSpot,dt,1.964))go('out');
     }else if(p.step==='out'){
       if(room.move(p,K.exit,dt,1.957))go('street');
     }else if(p.step==='street'){
       if(room.move(p,{x:34.891+(p.seq%2?1:-1)*9.778,z:21.072},dt,2.001)){s.people.splice(i,1);this.changed(false);}
     }
   }
   if(open&&t>this.lastDoor+.368){
     this.lastDoor=t;this.io.door?.();
   }
 }
 tick(dt,players,world){
   this.world=world;this.actors=new Map(players.map(a=>[a.id,a]));
   const s=this.s;
   const town=players.filter(p=>p.space==='town'&&!p.away);
   if(!town.length)return this.aircraft(dt,world);
   s.t+=dt;
   const near=town.some(p=>nearPizza(p,6.853));
   if(near)s.lastGuest=s.t;
   else if(s.t-s.lastGuest>12.8){
     const waiting=queue(s);
     for(const visitor of waiting)Object.assign(visitor,{step:visitor.z>=23.981?'leave':'out',clock:0});
     if(waiting.length)this.changed(false);
   }
   if(near||s.people.length)this.patrons(dt,near,town);
   for(const o of [...s.orders]){
     const actor=this.actors.get(o.owner);
     if(o.owner&&(!actor||actor.space!=='town'||actor.away||!nearPizza(actor,o.stage==='held'?11.553:2.482)||
       o.stage==='board'&&dist(actor,K.prep[o.board])>3.713||o.stage==='fold'&&dist(actor,K.boxes[o.box])>3.25)){
       this.release(o.owner);continue;
     }
     if(o.offer&&o.offerUntil<s.t)o.offer='';
     if(o.toss&&s.t-o.toss>=1.064){
       tossDough(o.pie,o.caught);o.toss=0;o.caught=false;this.effect('pat',K.prep[o.board],o);this.changed();
     }
     if(o.stage==='oven'&&s.t-o.start>=beltTime){
       o.stage='rack';o.form='baked';o.since=s.t;o.rack=freeRack(s,o);o.fromOven=true;
       this.effect('ready',K.ready,o);this.changed();
     }
     if(o.stage==='throw'||o.stage==='set')this.settle(o,dt);
   }
   if(this.reaching.size)this.receive();
   this.aircraft(dt,world);
   if(near&&s.online&&!s.offer)nextOffer(s);
 }
 aircraft(dt,world){
   const s=this.s;
   for(const p of s.pads){
     if(p.state==='rest'||p.state==='armed'||p.state==='hover')continue;
     const pilot=this.actors.get(p.pilot),prior=p.state;
     if(p.pilot&&p.state!=='deliver'&&(!pilot||pilot.space!=='town'||pilot.away||!nearPizza(pilot,3)||s.t-p.stamp>3.66)){this.release(p.pilot);continue;}
     const u=s.t-p.stamp<.414?this.sticks.get(p.index):null;
     const hit=p.bumped;
     flightStep(p,u,dt,world);
     if(!hit&&p.bumped)this.effect('bump',p,null,p.pilot);
     if(u&&p.state==='fly'&&p.pilot&&p.dist>2.713){
       const o=byOrder(s,p.order);if(o&&(Math.abs(u.x)+Math.abs(u.y)>.262||u.rise))apply(o,pilot,'fly');
     }
     if(p.state==='deliver'&&p.t>1.297){
       const o=byOrder(s,p.order);returnHome(p);if(o)this.pay(o);
     }
     if(prior!==p.state){nextOffer(s);this.changed();}
   }
 }
}
export function copyTicket(o){const {effort,...shared}=o;return clone(shared);}
export function pizzaGrant(p,body){
 if(!Object.hasOwn(menu,body.recipe))return false;
 if(!body.own)p.stats.pies++;
 if(body.delivery)p.stats.deliveries++;
 if(!p.stats.recipes.includes(body.recipe))p.stats.recipes.push(body.recipe);
 p.stats.meals??=0;if(body.own)p.stats.meals++;
 p.stats.pizzaStars=(p.stats.pizzaStars||0)+(body.stars||0);return true;
}
