import {clamp,dist,esc,clone,money} from './math.js';
import {el,action,line,title,button,tabs,bodyText} from './interface.js';
import {kitchen as K,firstBoard,boardOrder,byOrder,statusText,ticketText,holding,occupied,nearPizza,patronSpot,seatKeys,rackAddress} from './pizza-plan.js';
import {menu,allRecipes,recipeText} from './pizza-food.js';
import {Kitchen,pizzaGrant,saveKitchen,publicKitchen,counterNext} from './pizza-kitchen.js';
import {stateName,inCockpit,flightCommand} from './drone-flight.js';
import {PierScene,cookPose} from './pizza-scene.js';
import {Prep,Fold,Carry,ovenStrip} from './pizza-work.js';
import {Pilot,dronePose,goggles} from './pizza-drone.js';
import {dispose} from './kit.js';
import {passClear} from './tray-reach.js';
import {trayPose} from './pizza-transfer.js';
import {Meals} from './pizza-slice.js';
import './pizza.css';

const sounds={flip:'door',switch:'button',hello:'nibble',ticket:'spark',drawer:'drawer',lift:'tap',pat:'slap',
 pick:'tap',wipe:'slice',toss:'swish',belt:'oven',card:'drawer',ready:'rim',clasp:'tap',back:'tap',
 slice:'slice',eat:'bite',bump:'thud',welcome:'spark'};
const paidAdd=o=>o.kind==='online'||o.home>=0?o.express?9:7:0;
const price=o=>money(menu[o.recipe].split?15:10)+(paidAdd(o)?' + '+money(paidAdd(o))+' flight':'')+' + tips';
const whoAt=(g,p)=>g.net.actor(p)?.name||'Another cook';
const assigned=(s,i)=>s.orders.find(o=>o.stage==='fold'&&o.box===i);
const atTable=(s,i)=>s.orders.find(o=>o.stage==='meal'&&o.table===i);
const viewReceipt=o=>ticketText(o)+'  ·  '+menu[o.recipe].name;
const describe=o=>o.kind==='online'?o.name+'  ·  Pad '+(o.pad+1):o.name;
const available=p=>p.state==='hover'||p.state==='armed';
const cooked=s=>s.orders.filter(o=>o.stage==='rack');
const nameFor=(s,p)=>s.orders.find(o=>o.id===p.order);
const nearShop=g=>g.world.id==='town'&&nearPizza(g.p,1.651);
export class PierPizza{
 constructor(g){
   this.g=g;this.meals=new Meals(g);this.reaching=new Map();
   const state=g.s.jobs=saveKitchen(g.s.jobs);
   this.kitchen=new Kitchen(state,{
     payTogether:(players,key,body)=>g.net.payTogether(players,key,body),
     fx:data=>g.net.event('kitchenFx',data),
     door:()=>{
       const door=g.travel.spaces.get('town')?.pierEntry;
       if(!door)return;
       door.autoTime=0;door.set(true,1,dist(g.p,K.front)>12||g.world.id!=='town');
     },
     invite:(to,number,from)=>g.net.event('pierPass',{number,from},to),
     save:()=>{this.saveAt=this.saveAt||g.elapsed+.172;}
   });
   const net=g.net;
   net.handle('kitchen',(a,d)=>this.kitchen.interact(a,d));
   net.grant('pizza',pizzaGrant);
   net.on('kitchenFx',data=>this.effect(data));
   net.on('pierPass',data=>g.tell(data.from+' offers #'+data.number+' · Face them to take it',3.783));
   this.guest=null;
   net.channel('kitchen',{
     setup:()=>publicKitchen(this.kitchen.s),write:()=>this.snapshot(),
     load:(s,initial)=>{
       if(initial){
         this.kitchen.release(g.s.id);
         this.detach();
       }
       this.guest=s;
     },read:s=>{this.guest=s;},
     intent:()=>g.activity?.flightInput,
     anchor:(actor,next,command)=>{
       if(command?.type==='fly'&&next.space==='town')this.kitchen.interact(actor,command);
       return false;
     },
     leave:id=>{if(net.host)this.kitchen.release(id);},
     closed:guest=>{if(guest){this.detach();this.guest=null;}else for(const id of this.kitchen.actors.keys())if(id!==g.s.id)this.kitchen.release(id);},
     pose:(a,rig)=>{
       if(a.space!=='town')return;
       const pilot=inCockpit(this.state,a.id);
       if(pilot){
         if(!rig.goggles)rig.goggles=goggles(rig.head);
         return dronePose(pilot);
       }
       if(rig.goggles){dispose(rig.goggles);rig.goggles=null;}
       const task=occupied(this.state.orders,a.id);
       const reaching=g.world.pizza?.reach({...a,...rig.loc},a.id,task?.id);
       if(task){this.meals.drop(a.id);return reaching||cookPose(task,this.state.t);}
       return reaching||this.catchPose(a,a.id)||this.meals.pose(a,rig,a.id);
     }
   });
 }
 snapshot(){
   const s=this.kitchen.s;
   if(!s.walk&&!s.online&&!s.orders.length&&!s.people.length&&s.pads.every(p=>p.state==='rest')&&s.revision===this.lastRevision)return;
   this.lastRevision=s.revision;return publicKitchen(s);
 }
 get state(){return this.g.net.guest&&this.guest||this.kitchen.s;}
 get held(){return holding(this.state,this.g.s.id);}
 build(w,l){w.pizza=new PierScene(this,w,l);}
 catchPose(a,id){
   const r=this.reaching.get(id);
   if(!r)return;
   const age=this.g.elapsed-r.start;
   const o=this.state.orders.find(o=>o.number===r.number);
   if(age>.534||o?.stage!=='throw'||!o.drop||a.seat){this.reaching.delete(id);return;}
   return trayPose(a,{...o.drop,scale:1},clamp(Math.min(age/.114,(.534-age)/.086)));
 }
 idlePose(actor,rig,first){
   return this.g.world.pizza?.reach(actor,this.g.s.id)||this.catchPose(actor,this.g.s.id)||this.meals.pose(actor,rig,this.g.s.id,first);
 }
 tick(dt){
   const g=this.g,s=this.state;
   this.meals.tick();
   for(const [id,r] of this.reaching)if(g.elapsed-r.start>.54)this.reaching.delete(id);
   if(!g.net.guest){
     const active=s.walk||s.online||s.people.length||s.orders.length||s.pads.some(p=>p.state!=='rest');
     if(active){
       const roster=g.net.roster();this.local=roster[0];
       this.kitchen.tick(dt,roster,g.travel.spaces.get('town'));
     }
     if(this.saveAt&&g.elapsed>=this.saveAt){this.saveAt=null;g.save();}
   }
   if(g.world.id==='town'&&!g.activity&&!g.panel&&this.held&&g.elapsed>this.retryAt){
     g.begin(new Carry(this,clone(this.held)));
   }
   if(g.elapsed>=(this.humAt||0)){
     this.humAt=g.elapsed+.287;
     const pans=s.orders.filter(o=>o.stage==='oven').length;
     const d=g.world.id==='town'?dist(g.activity?.eye||g.p,K.load):100;
     if(d<12||this.humming){
       const vol=(.023+pans*.012)*clamp(1-d/11);
       g.sound.hum('belt',57+7*pans,vol);this.humming=vol>0;
     }
   }
 }
 effect(data){
   const g=this.g;
   if(g.world?.id!=='town')return;
   const d=dist(g.activity?.eye||g.p,data);
   if(d>18&&data.who!==g.s.id)return;
   if(data.kind==='reach'){this.reaching.set(data.who,{number:data.number,start:g.elapsed});return;}
   if(data.kind==='eat')return this.meals.start(data);
   g.sound.play(sounds[data.kind]||'tap',.883*clamp(1-d/17),data.kind==='pat'?1.27:1);
   if(data.kind==='ready'&&nearShop(g)&&!g.activity?.surface)g.tell('#'+data.number+' is on the Ready shelf',1.967,'reward');
   if(data.kind==='back'&&nearShop(g))g.tell('Recovered #'+data.number,1.435);
   if(data.kind==='bump'&&data.who===g.s.id){g.sound.vibrate(18);g.ui.flash('#ff8951',.237,216);}
 }
 request(d,ok,no){return this.g.net.request('kitchen',d,ok,no);}
 detach(){
   this.pendingSlice=0;this.pendingLaunch=null;this.reaching.clear();
   for(const who of this.meals.actions.keys())this.meals.drop(who);
   const a=this.g.activity;
   if(!a?.pier)return;
   a.detached=true;this.g.endActivity();
 }
 done(){
   const g=this.g;
   this.retryAt=g.elapsed+.636;
   if(!g.activity?.pier)return;
   g.activity.done=true;g.endActivity();
 }
 get seated(){
   const key=this.g.p.seat;
   if(!key)return null;
   const i=K.tables.findIndex((_,i)=>[1,-1].some(n=>seatKeys(i,n)===key));
   return i<0?null:atTable(this.state,i);
 }
 label(type,n){
   const o=this.held,s=this.state;
   if(type==='sign')return s.walk?'Turn to Closed':'Turn to Open';
   if(type==='switch')return s.online?'Online · Switch off':'Online · Switch on';
   if(type==='online')return o?'':s.offer&&s.online?'Read online order':'Delivery screen';
   if(type==='till')return o?'':s.walk&&counterNext(s)?'Take order':'Counter till';
   if(type==='pickup')return !o?'Pickup numbers':o.form==='boxed'&&o.kind==='counter'?'Match pickup':'';
   if(type==='prep'){
     const a=boardOrder(s,n),letter=K.prep[n].letter;
     if(o)return o.board===n?'Return to '+letter:'';
     if(a?.stage==='board')return 'Board '+letter+' · #'+a.number;
     return a?'Board '+letter+' · In use':'Board '+letter;
   }
   if(type==='load')return !o?'Conveyor':o.form==='raw'?'Load #'+o.number:'';
   if(type==='ready')return o?'':cooked(s).length?'Collect baked pie':'Ready shelf';
   if(type==='box'){
     const a=assigned(s,n);
     if(o)return o.form==='baked'?'Box #'+o.number:'';
     return a?'Fold #'+a.number:'Packing bench';
   }
   if(type==='table'){
     if(o)return o.kind==='table'&&o.form!=='raw'?'Share six slices':'';
     const meal=atTable(s,n);return meal?'Take a slice':'';
   }
   if(type==='pad'){
     if(o)return o.form==='boxed'&&o.kind==='online'?'Load pad '+(n+1):'';
     const p=s.pads[n];return available(p)?'Goggles · Pad '+(n+1):'Drone '+(n+1);
   }
 }
 detail(type,n){
   const s=this.state;
   if(type==='sign')return 'Counter orders';
   if(type==='prep'){
     const o=boardOrder(s,n);
     return o?o.owner?whoAt(this.g,o.owner):menu[o.recipe].name:'Make a sharing pie';
   }
   if(type==='till')return !s.walk?'Closed · Sign outside':counterNext(s)?.name||'No one at till';
   if(type==='pickup')return this.held?viewReceipt(this.held):s.orders.filter(o=>o.kind==='counter').length+' waiting';
   if(type==='pad')return stateName[s.pads[n].state];
   if(type==='online')return !s.online?'Switch on the right':s.offer?menu[s.offer.recipe].name:'Pads reserved';
   if(type==='table')return atTable(s,n)?.slices+' remaining';
   if(type==='load')return s.orders.filter(o=>o.stage==='oven').length+'/3 on the belt';
   if(type==='ready'){
     const count=cooked(s).length;
     return count>1?'Aim at a number or browse':count+' ready';
   }
   return '';
 }
 actAt(type,n=0){
   const g=this.g,o=this.held,s=this.state;
   if(type==='sign'||type==='switch'){
     const outside=type==='sign',open=outside?!s.walk:!s.online;
     return this.request({type:outside?'sign':'online',open},()=>{
       g.sound.vibrate(14);
       g.tell(outside?open?'Open · Take orders at the till':'Counter closed · Finish accepted orders':open?'Online orders available':'Online orders paused',2.338);
     });
   }
   if(type==='online'||type==='till')return this.till(type==='online');
   if(type==='pickup')return this.pickup();
   if(type==='table'){
     if(o)return this.request({id:o.id,type:'table',table:n},()=>{this.done();g.tell('Sit down for a slice',2);});
     const a=atTable(s,n);if(a)this.eat(a);
     return;
   }
   if(type==='prep'){
     const a=boardOrder(s,n);
     if(!a)return this.share(n);
     if(o&&o.id===a.id)return this.request({type:'putBack',id:o.id},()=>this.done());
     if(a.stage!=='board')return this.tickets();
     return this.request({type:'station',id:a.id},data=>g.begin(new Prep(this,data)));
   }
   if(type==='load'){
     if(!o)return this.tickets();
     return this.request({type:'load',id:o.id},data=>{
       this.done();g.tell('#'+data.number+' on the belt · Board free',1.981);
     });
   }
   if(type==='ready')return this.shelf();
   if(type==='box'){
     const a=assigned(s,n);
     if(!o&&!a)return g.tell('Carry a baked pie here from Ready');
     return this.request({type:'box',id:o?.id||a?.id,box:n},data=>{
       this.done();g.begin(new Fold(this,data));
     });
   }
   if(type==='pad'){
     if(o)return this.request({type:'pad',id:o.id,pad:n},()=>{
       this.done();g.tell('Loaded · Pull on goggles to fly');
     });
     const drone=s.pads[n];
     if(available(drone))return this.launch(n);
     return this.flights();
   }
 }
 eat(a){
   if(this.pendingSlice>this.g.elapsed||this.meals.has(this.g.s.id))return;
   this.pendingSlice=this.g.elapsed+1.287;
   this.request({type:'slice',id:a.id},()=>{this.pendingSlice=0;},reason=>{
     this.pendingSlice=0;if(reason)this.g.tell(reason);
   });
 }
 launch(n){
   const g=this.g;
   if(this.pendingLaunch&&this.pendingLaunch.until>g.elapsed)return;
   if(g.seated)g.stand();
   const command=flightCommand(this.state.pads[n],'pilot'),panel=g.panel;
   const launch=this.pendingLaunch={until:g.elapsed+4.3};
   return this.request(command,p=>{
     if(launch!==this.pendingLaunch||g.panel!==panel||g.activity||!nearShop(g)||g.net.sleeping){
       if(launch===this.pendingLaunch)this.pendingLaunch=null;
       if(!g.net.sleeping)this.request(flightCommand(p,'pause'),null,()=>{});
       return;
     }
     this.pendingLaunch=null;g.close();g.begin(new Pilot(this,p));
   },why=>{if(this.pendingLaunch===launch)this.pendingLaunch=null;if(why)g.tell(why);});
 }
 take(id){
   const o=byOrder(this.state,id);
   this.request({type:'take',id,flight:o?.stage==='throw'?o.since:undefined},data=>{
     if(data.reaching){this.g.sound.vibrate(8);return;}
     this.g.begin(new Carry(this,data));
   });
 }
 accept(source,offer){
   const g=this.g;
   this.request({type:'accept',source,ticket:offer?.id},data=>{
     g.close();g.tell('#'+data.number+'  ·  Board '+K.prep[data.board].letter+(data.pad>=0?'  ·  Pad '+(data.pad+1):''),2.977,'reward');
   });
 }
 orderButton(source,offer){
   const s=this.state;
   const board=firstBoard(s.orders),recipe=menu[offer.recipe];
   const p=el('div','pier-order');
   p.append(title(offer.name||patronSpot(offer.home).name),el('h2','',esc(recipe.name)));
   if(recipe.split)p.append(line('Left',recipeText(offer.recipe).split('  /  ')[0]),line('Right',recipeText(offer.recipe).split('  /  ')[1]));
   else p.append(bodyText(recipeText(offer.recipe)));
   p.append(bodyText((recipe.chef?'': 'Sauce and mozzarella · ')+price(offer)));
   const btn=button(board<0?'No free boards':'Take on board '+K.prep[board].letter,()=>this.accept(source,offer),'primary','check');
   btn.disabled=board<0;p.append(btn);return p;
 }
 till(online=false){
   const g=this.g;
   const p=g.open(online?'Online orders':'Pier Pizza',{className:'side',live:true});
   let stamp;
   const draw=()=>{
     const s=this.state,pick=online?s.online?s.offer:null:counterNext(s);
     const key=[pick?.id,s.online,s.walk,firstBoard(s.orders),s.people.length].join('/');
     if(key===stamp)return;stamp=key;p.body.replaceChildren();
     if(pick)p.body.append(this.orderButton(online?'online':'counter',pick));
     else p.body.append(bodyText(online?s.online?'All pads reserved. Wait for a drone to return.':'Flip the switch on the right to take online orders.':s.walk?'Waiting for the next customer at the counter.':'Turn the hanging window sign outside to Open to bring people in.'));
     if(!online)p.body.append(line('Share a pie','Choose your own toppings and enjoy six slices together.',()=>this.share()));
     else p.body.append(line('Flight board','Load the box on its numbered pad before flying.',()=>this.flights()));
     p.body.append(line('Kitchen tickets','Find a board, a pan or a pickup.',()=>this.tickets()));
   };
   p.tick=draw;draw();
 }
 share(n=-1){
   const g=this.g,s=this.state,j=firstBoard(s.orders);
   if(j<0)return g.tell('All boards have orders');
   g.confirm('Make a sharing pie?','Take a free ticket at board '+K.prep[j].letter+'. Start with sauce and mozzarella. Add your favorite toppings, bake it and put it on a table for six slices. This one is for you and your friends.',()=>this.accept('table'),'Make pizza');
 }
 pickup(){
   const g=this.g,s=this.state,o=this.held;
   const p=g.open('Pickup',{className:'side'});
   const cards=s.people.filter(p=>p.number&&byOrder(s,p.order));
   if(o)p.body.append(title('Carrying '+viewReceipt(o)));
   else p.body.append(bodyText(cards.length?'Bring the right box here, then match its number.':'No one is waiting for a pie.'));
   for(const c of cards){
     const a=byOrder(s,c.order);
     p.body.append(line('#'+c.number+'  ·  '+c.name,menu[a.recipe].name,o?()=>{
       this.request({type:'serve',id:o.id,customer:c.id},()=>{
         g.close();this.done();g.tell(c.name+' is collecting #'+o.number);
       });
     }:null,o?'Serve':statusText(a,s.t)));
   }
 }
 shelf(){
   const g=this.g,s=this.state,a=cooked(s);
   if(!a.length)return this.tickets();
   if(a.length===1)return this.take(a[0].id);
   const p=g.open('Ready shelf',{className:'side',live:true});let stamp;
   p.tick=()=>{
     const pies=cooked(this.state).sort((a,b)=>rackAddress(a.rack).localeCompare(rackAddress(b.rack)));
     const next=pies.map(o=>o.id+o.rack+o.form).join();
     if(next===stamp)return;
     stamp=next;p.body.replaceChildren();
     if(!pies.length)p.body.append(bodyText('All caught up. The next pan will roll out here.'));
     for(const o of pies){
       const location=rackAddress(o.rack)+' · '+(o.form==='boxed'?'Boxed · ':'')+describe(o);
       p.body.append(line(viewReceipt(o),location,()=>this.take(o.id),'Lift'));
     }
   };
   p.tick();
 }
 handoff(id){
   const g=this.g,p=g.open('Pass a pie',{className:'side'});
   const me=g.net.actor(g.s.id);
   const nearby=g.net.people('town').filter(a=>passClear(g.world,me,a,2.552)&&!occupied(this.state.orders,a.id)&&!inCockpit(this.state,a.id));
   if(!nearby.length)p.body.append(bodyText('Step next to a friend with free hands.'));
   for(const a of nearby)p.body.append(line(a.name,'They can accept for the next seven seconds.',()=>this.request({type:'offer',id,player:a.id},()=>{g.close();g.tell('Offered to '+a.name);}), 'Offer'));
 }
 tickets(active=0){
   const g=this.g;
   const p=g.open('Kitchen tickets',{className:'side'});
   p.body.append(tabs(['Live','Recipes','How to'],active,i=>this.tickets(i)));
   const box=el('div','pie-list');p.body.append(box);
   if(active===1){
     const list=g.s.stats.recipes;
     box.append(title(list.length+' discovered · '+allRecipes.length+' recipes'),bodyText('All include sauce and mozzarella. Either whole-pie orientation counts.'));
     for(const r of allRecipes)box.append(line(r.name,recipeText(r.key),null,list.includes(r.key)?'✓':r.chef?'Open':r.split?'$15':'$10',list.includes(r.key)?'selected':''));
   }else if(active===2){
     for(const [name,x] of [
       ['Orders','Open outside for walk-ins. Flip the switch next to the online screen for drone orders. Start as many or as few as you like. Closing leaves your tickets in place.'],
       ['Prep','Work at the letter on your ticket. Open the drawer, tap a dough ball and place it. Drag from the center to the guide ring in several directions. Tap Toss, then tap the falling dough to round it.'],
       ['Layers','Tap a pot and drag up each half. Sauce and mozzarella go on both. Cover at least four of the six areas on each needed half. Fill five or six for higher quality. Erase removes only the selected topping.'],
       ['Bake','Lift the prepared pie and walk to Load beside board C. After 24 seconds, get it from Ready at the far end. Trays wait safely while you work.'],
       ['Packing','At a free box in the middle, fold in both tabs and pull the lid toward you all the way. Carry the right number to Pickup, or a drone pad.'],
       ['Hand off','Use Pass nearby or hold Toss and drag to aim. Release to throw. Face an incoming pie and tap Catch. Set puts it down. Recover loose orders from Live tickets. Each contributor gets full pay.'],
       ['Flying','Goggles let you launch and pause. Fly with the stick. Drag with your other thumb to aim. Climb over rooftops, brake, descend to shoulder height and hand over the box. Recall keeps the cargo.']
     ])box.append(line(name,x));
   }else{
     let last='';
     const draw=()=>{
       const state=this.state;
       const stamp=state.orders.map(o=>[o.stage,o.id,o.owner,o.form,statusText(o,state.t)].join('/')).join()+'-'+state.walk+state.online;
       if(last===stamp)return;last=stamp;box.replaceChildren();
       box.append(title('Counter '+(state.walk?'open':'closed')+'  ·  Online '+(state.online?'on':'off')));
       if(!state.orders.length)box.append(bodyText('No open tickets. Take an order at the till, check the online screen, or start a sharing pie at a prep board.'));
       for(const o of state.orders){
         const can=['held','throw','set'].includes(o.stage)&&(!o.owner||o.owner===g.s.id);
         const cancel=o.stage==='board'&&!o.owner;
         const stateName=statusText(o,state.t);
         box.append(line(viewReceipt(o),stateName+'  ·  '+(o.owner?whoAt(g,o.owner):describe(o))+'\n'+recipeText(o.recipe),
           can||cancel?()=>this.recover(o,cancel):null,can?'Recover':cancel?'Cancel':''));
       }
       if(state.pads.some(p=>p.order||p.state!=='rest'))box.append(line('Flight board','Put on goggles or recall cargo.',()=>this.flights()));
       if(state.history?.length){
         box.append(title('Recent pies'));
         for(const a of state.history.slice(0,5))box.append(line('#'+a.number+' · '+a.name,a.kind==='table'?'Shared':a.stars+' quality points',null,a.cash?money(a.cash):'Six slices'));
       }
     };
     p.tick=draw;draw();
   }
 }
 recover(o,cancel){
   const g=this.g;
   const proceed=()=>this.request({type:'report',id:o.id,cancel},data=>{
     if(g.activity?.id===o.id)this.done();
     g.close();g.tell('Ticket #'+o.number+(cancel?' cancelled':o.form==='raw'?' back on its board':' returned to Ready'));
   });
   if(cancel)g.confirm('Cancel #'+o.number+'?','Release this board and let the customer go. Other tickets stay in place.',proceed,'Cancel ticket',()=>this.tickets(),true);
   else proceed();
 }
 flights(){
   const g=this.g,p=g.open('Flight board',{className:'side',live:true});
   let last;
   const draw=()=>{
     const s=this.state,stamp=s.pads.map(a=>a.state+'/'+a.order+'/'+a.pilot).join();
     if(last===stamp)return;last=stamp;
     p.body.replaceChildren();
     for(const [n,a] of s.pads.entries()){
       const o=nameFor(s,a),free=available(a);
       const text=a.state==='rest'&&o?'Waiting for box':stateName[a.state];
       p.body.append(line('Pad '+(n+1)+' · '+text,o?viewReceipt(o)+' · '+o.name:'',free?()=>this.launch(n):null,a.pilot?whoAt(g,a.pilot):free?'Goggles':''));
       if(a.state==='hover')p.body.append(button('Recall with pizza',()=>this.request(flightCommand(a,'recall')), '','home'));
     }
     p.body.append(bodyText('Lift the goggles to hold position. A friend at the restaurant can continue the same flight.'));
   };
   p.tick=draw;draw();
 }
 hud(base){
   const g=this.g;
   if(!nearShop(g))return;
   const s=this.state;
   base.mode='pier';
   base.stats=ovenStrip(s);
   base.items.push(action('book','Tickets','book'));
   if(s.pads.some(p=>available(p)))base.items.push(action('extra','Goggles','view'));
   if(this.seated&&!this.meals.has(g.s.id))base.items.push(action('main','Slice','use','major'));
   if(!s.orders.length&&s.walk&&counterNext(s)&&dist(g.p,K.till)<5.136)base.hint='Take the next order at the till';
   const pass=s.orders.find(o=>o.offer===g.s.id&&s.t<o.offerUntil);
   if(pass&&passClear(g.world,g.net.actor(g.s.id),g.net.actor(pass.owner)))base.items.push(action('second','Take #'+pass.number,'use','major'));
 }
 action(k){
   const g=this.g;
   if(!nearShop(g)||g.activity||g.panel)return;
   if(k==='book')this.tickets();
   if(k==='extra'){
     const flights=this.state.pads.filter(available);
     if(flights.length===1)this.launch(flights[0].index);else if(flights.length)this.flights();
   }
   if(k==='main'&&this.seated)this.eat(this.seated);
   if(k==='second'){
     const pass=this.state.orders.find(o=>o.offer===g.s.id&&this.state.t<o.offerUntil);
     if(pass)this.take(pass.id);
   }
 }
}
export function installPizza(g){
 const pier=g.pizza=new PierPizza(g);pier.retryAt=0;
 g.pizzaMenu=()=>pier.tickets();
 g.systems.push(pier);
}
