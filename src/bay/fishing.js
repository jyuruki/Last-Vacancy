import {clamp,damp,dist,bearing,wrap,offset,id,mix,range,clone} from './math.js';
import {action} from './interface.js';
import {success,fail,inRange} from './net.js';
import {stands,rods,SEA,receiveCatch} from './fish-data.js';
import {wharf,launch,moor,atPier,stepBoat,aboard,rodOrigin} from './boating.js';
import {newLine,stepLine,drawCast,releaseCast,twitch,hook,nettable,scoop,resetLine,aimLine} from './angling.js';
import {LineArt,fishingHands} from './fish-art.js';
import {makeHarbour,outfitter} from './harbour.js';
import {Angler} from './angler.js';
import {installJournal} from './journal.js';
import {installTanks} from './aquarium.js';

export function installFishing(g){
  const system=g.fishing=new Saltglass(g);
  g.systems.push(system);
  installJournal(g,system);installTanks(g);
}
const real=(n,lo=-1,hi=1)=>Number.isFinite(n)?clamp(n,lo,hi):0;
const later=o=>o.phase==='land';
const quiet={x:0,y:0,reel:false};
const seatKey=n=>'boat:seat'+n;
const lineKey=id=>'rod:'+id;
const fishingActions=['cast','launch','scoop'];
const publicLine=s=>{
  const {biteAt,biteLife,dips,lastTwitch,deep,velocity,fish,...state}=s;
  return {...state,velocity,fish:s.showFish?fish:null};
};
export class Saltglass{
  constructor(g){
    this.g=g;this.boat=launch();this.shore=null;this.lines=new Map();this.drawing=new Map();this.inputs=new Map();this.controlAge=0;
    const net=g.net;
    net.handle('cast',(a,o)=>this.fish(a,o));
    net.handle('launch',(a,o)=>this.sail(a,o));
    net.handle('scoop',(a,o)=>this.assist(a,o));
    net.grant('landing',(p,o)=>receiveCatch(p,o));
    net.on('netHelp',o=>{if(o.helper===g.s.id){g.sound.play('water',.812,.927);g.tell('Netted for '+o.name,2.143,'reward');}});
    net.channel('salt',{
      setup:()=>this.frame(),write:()=>this.frame(),read:o=>this.read(o),load:o=>this.read(o,true),
      leave:who=>{if(!net.guest)this.leave(who);},
      closed:guest=>{if(guest){this.boat=launch();this.lines.clear();this.next=null;this.inputs.clear();}},
      intent:()=>g.activity?.id==='angler'?g.activity.input:undefined,
      anchor:(a,next,intent)=>{
        if(!this.busy(a.id))return false;
        this.control(a.id,intent);this.bind(next,a.id);return true;
      },
      allows:(a,op)=>!this.busy(a.id)||fishingActions.includes(op),
      pose:(a,rig)=>{
        if(a.space!=='town')return;
        if(this.busy(a.id)){
          rig.root.visible=dist(g.p,a)<62;rig.name.visible=dist(g.p,a)>2.527&&dist(g.p,a)<17;
          return this.pose(a.id,false,a.yaw);
        }
        const helping=this.helping(a.id);
        if(helping)return {hands:[[.217,1,.835],[-.143,1.138,.519]],yaw:bearing(a,helping.lure)};
      }
    });
  }
  get localLine(){return this.lines.get(this.g.s.id);}
  get localSeat(){return this.seat(this.g.s.id);}
  seat(who){return this.boat.seats.indexOf(who);}
  busy(who){return this.seat(who)>=0||this.lines.has(who);}
  occupied(spot){for(const s of this.lines.values())if(s.place===spot)return s;return null;}
  boatLines(){return [...this.lines.values()].filter(s=>s.spot.boat);}
  town(w){
    this.shore=w;
    makeHarbour(this,w);
    w.cleanup.push(()=>{
      if(this.shore===w){this.drawing.clear();this.shore=null;}
    });
  }
  interior(w,l,p){return outfitter(this,w,l,p);}
  frame(){return {boat:this.boat,lines:[...this.lines.values()].map(publicLine)};}
  read(o,initial=false){
    if(!o)return;
    const g=this.g,b=this.boat,prev=this.busy(g.s.id);
    if(initial||b.serial!==o.boat.serial||dist(o.boat,b)>5){
      Object.assign(b,o.boat);this.next=null;
      if(this.localSeat>=0)g.camReset=true;
    }else{
      this.next={b:o.boat,age:0};
      Object.assign(b,{pilot:o.boat.pilot,anchor:o.boat.anchor,seats:o.boat.seats});
    }
    const ids=new Set();
    for(const item of o.lines){
      const old=this.lines.get(item.angler);ids.add(item.angler);
      if(old&&old.id===item.id){
        const p=old.lure,oldPhase=old.phase;Object.assign(old,item);
        if(item.phase===oldPhase&&dist(p,item.lure)<3){old.smooth=item.lure;old.lure=p;}
        else old.smooth=null;
      }else this.lines.set(item.angler,item);
    }
    for(const who of this.lines.keys())if(!ids.has(who))this.lines.delete(who);
    if(prev&&!this.busy(g.s.id)&&g.activity?.id==='angler')this.localExit(g.activity.destination);
  }
  control(who,o){
    if(!this.busy(who))return;
    this.inputs.set(who,{x:real(o?.x),y:real(o?.y),yaw:Number.isFinite(o?.yaw)?real(o.yaw,-Math.PI,Math.PI):this.lines.get(who)?.yaw,reel:o?.reel===true,time:this.g.elapsed});
  }
  intent(who){
    const o=this.inputs.get(who);
    return o&&this.g.elapsed-o.time<.421?o:quiet;
  }
  location(who){
    const s=this.lines.get(who),i=this.seat(who);
    if(i>=0)return s?rodOrigin(this.boat,i):aboard(this.boat,i,this.boat.pilot===who);
    return s?.spot;
  }
  bind(a,who){
    const p=this.location(who),s=this.lines.get(who);
    if(!p||!a)return;
    Object.assign(a,{x:p.x,y:p.y,z:p.z,space:'town',held:'angler',seat:'',walk:0,down:false,vx:0,vz:0,yaw:s?.yaw??p.yaw});
  }
  bindCrew(){
    for(const who of this.boat.seats){
      if(who)this.bind(this.g.net.actors.get(who),who);
    }
  }
  pose(who,first,yaw){
    const s=this.lines.get(who),b=this.boat,seat=this.seat(who),pos=this.location(who),pilot=who===b.pilot,assist=this.helping(who);
    if(!pos)return {};
    let hands=null;
    if(s)hands=fishingHands(s,this.g.elapsed);
    else if(pilot)hands=[[-.167,.862-b.steer*.121,.442],[.167,.862+b.steer*.121,.442]];
    if(s?.phase==='reach'||assist&&s)hands[1]=[.211,seat<0?1.011:.794,.462];
    else if(assist)hands=[[.211,seat<0?1.011:.794,.462],[-.142,seat<0?1.002:.809,.463]];
    const angle=s?.yaw??pos.yaw;
    return {pos,first,yaw:angle,headYaw:clamp(wrap(angle-yaw),-1.257,1.257),pitch:s?-.126:0,
      walk:0,seat:seat>=0,noShadow:seat>=0,action:0,hands,wave:0,vehicleTilt:seat>=0?[-b.pitch,0,-b.roll]:null};
  }
  owns(actor,type){return Object.hasOwn(rods,type)&&(actor.id!==this.g.s.id||this.g.s.fish.gear.includes(type));}
  fish(a,o){
    const g=this.g,net=g.net,who=a.id,seat=this.seat(who),s=this.lines.get(who);
    if(a.space!=='town'||a.down)return fail('Return to the harbour');
    if(o.act==='begin'){
      if(s||!this.owns(a,o.rod))return fail('Rod unavailable');
      let spot,token;
      if(seat>=0){
        if(!this.boat.anchor||Math.abs(this.boat.v)>.52)return fail('Drop anchor and wait for the boat to settle');
        spot=rodOrigin(this.boat,seat);token='launch'+seat;
      }else{
        if(a.seat||a.held||!Object.hasOwn(stands,o.place))return fail('Free your hands');
        spot=stands[o.place];token=o.place;
        if(!inRange(a,'town',spot,3.129))return fail('Stand by the rod');
        if(this.occupied(token))return fail('Try another rod stand');
      }
      if(!net.ownership.take(lineKey(token),who))return fail('Try a free spot');
      if(this.boat.pilot===who)this.boat.pilot='';
      const next=newLine(id(),who,token,o.rod,spot);this.lines.set(who,next);this.bind(net.actors.get(who),who);
      return success({entry:publicLine(next),boat:this.boat});
    }
    if(s&&s.id===o.id&&s.phase==='land'&&o.act==='next'&&s.t>.757){
      resetLine(s);return success();
    }
    if(!s||s.id!==o.id||s.phase==='land')return fail('Rod unavailable');
    if(o.act==='put'){
      this.stow(who);return success({stow:true});
    }
    if(o.act==='gear'&&s.phase==='ready'&&this.owns(a,o.rod)){s.rod=o.rod;return success();}
    if(o.act==='draw'){aimLine(s,o.yaw);drawCast(s);return success();}
    if(o.act==='cancel'&&s.phase==='draw'){resetLine(s);return success();}
    if(o.act==='cast'){
      aimLine(s,o.yaw);
      if(!releaseCast(s,real(o.seconds,0,2.5),real(o.flick,0,1),this.boat))return fail('Aim out over clear water');
      return success();
    }
    if(o.act==='lift'){hook(s);return success();}
    if(o.act==='twitch'){twitch(s);return success();}
    if(o.act==='wind'&&['soak','nibble'].includes(s.phase)){resetLine(s);return success();}
    return fail('');
  }
  sail(a,o){
    const b=this.boat,net=this.g.net,who=a.id,n=this.seat(who),captain=b.pilot===who;
    if(a.space!=='town'||a.down)return fail('Return to the wharf');
    if(o.act==='board'||o.act==='call'){
      if(this.busy(who)||a.seat||a.held||!inRange(a,'town',wharf,3.997))return fail('Move to the boarding steps');
      if(o.act==='call'){
        if(b.seats.some(Boolean))return fail('Puffin is out with friends');
        moor(b);return success({boat:b});
      }
      if(!atPier(b))return fail('Wait for Puffin to dock');
      const slot=b.seats.indexOf('');
      if(slot<0||!net.ownership.take(seatKey(slot),who))return fail('Full boat');
      b.seats[slot]=who;
      if(!slot&&!b.pilot)b.pilot=who;
      this.bindCrew();return success({board:true,boat:b});
    }
    if(n<0)return fail('Board the launch first');
    if(this.lines.has(who))return fail('Stow your rod first');
    if(o.act==='helm'){
      if(captain){b.anchor=true;b.pilot='';return success({boat:b});}
      if(b.pilot||b.seats[0]&&b.seats[0]!==who)return fail('Helm in use');
      if(n!==0){
        if(!net.ownership.take(seatKey(0),who))return fail('Helm in use');
        b.seats[0]=who;b.seats[n]='';net.ownership.release(seatKey(n),who);
      }
      b.pilot=who;this.bindCrew();return success({boat:b});
    }
    if(o.act==='move'){
      if(!b.anchor||Math.abs(b.v)>.5)return fail('Drop anchor first');
      const to=Number(o.slot);
      if(!Number.isInteger(to)||to<0||to>3||to===n||b.seats[to]||!net.ownership.take(seatKey(to),who))return fail('Seat taken');
      b.seats[to]=who;b.seats[n]='';net.ownership.release(seatKey(n),who);
      if(captain)b.pilot='';
      this.bindCrew();return success({boat:b});
    }
    if(o.act==='off'){
      if(!atPier(b))return fail('Return to the boarding steps first');
      const dest=this.dockPosition();
      if(!dest)return fail('Wait for space on the steps');
      this.leave(who,dest);return success({off:true,pos:dest,boat:b});
    }
    if(!captain)return fail('Take the helm first');
    if(o.act==='anchor'){
      if(b.anchor&&this.boatLines().length)return fail('Wait for every rod to be stowed');
      b.anchor=!b.anchor;return success({boat:b});
    }
    if(o.act==='home'){
      if(this.boatLines().length)return fail('Wait for every rod to be stowed');
      moor(b);this.bindCrew();return success({boat:b,dock:true});
    }
    return fail('At the helm');
  }
  assist(a,o){
    const s=this.lines.get(o.owner),g=this.g;
    if(!s||s.id!==o.id||a.space!=='town'||a.down||a.id!==s.angler&&(this.lines.has(a.id)||a.held&&this.seat(a.id)<0||this.boat.pilot===a.id))return fail('Free your hands for the net');
    const origin=this.location(a.id)||a;
    if(!scoop(s,origin,a.id))return fail('Bring the fish closer');
    if(a.id!==s.angler)g.net.event('netHelp',{helper:a.id,name:g.net.actor(s.angler)?.name||'friend'});
    // Grant once on physical contact. The catch decision survives disconnect,
    // an interrupted landing animation or a lost acknowledgement.
    g.net.pay(s.angler,'landing/'+s.fish.id,{kind:'landing',record:true,fish:s.fish});
    return success();
  }
  helping(who){
    return [...this.lines.values()].find(s=>s.helper===who&&s.phase==='land');
  }
  assistable(){
    const g=this.g;
    if(this.localLine||g.world.id!=='town'||this.boat.pilot===g.s.id||g.activity&&g.activity.id!=='angler')return;
    return [...this.lines.values()].find(s=>s.angler!==g.s.id&&nettable(s,g.p));
  }
  scoop(s){if(s)this.g.net.request('scoop',{owner:s.angler,id:s.id});}
  hud(base){
    if(this.assistable())base.items.push(action('net','Net fish','fish','major'));
  }
  action(k){if(k==='net')this.scoop(this.assistable());}
  dockPosition(){
    const g=this.g;
    for(const x of [0,.91,-.868,1.815,-1.884,2.673])for(const z of [-.414,-1.344,-2.428]){
      const p={x:wharf.x+x,y:.04,z:wharf.z+z,yaw:-Math.PI/2,pitch:-.116};
      if(this.shore?.safe(p,.34)&&!g.people('town').some(o=>dist(p,o)<.869))return p;
    }
    return null;
  }
  stow(who){
    const s=this.lines.get(who);if(!s)return;
    this.g.net.ownership.release(lineKey(s.place),who);this.lines.delete(who);this.inputs.delete(who);
    const actor=this.g.net.actors.get(who);
    if(actor&&this.seat(who)<0)Object.assign(actor,{held:'',seat:''});
  }
  leave(who,dest=null){
    const g=this.g,b=this.boat,n=this.seat(who);
    this.stow(who);this.inputs.delete(who);
    if(n>=0){
      b.seats[n]='';g.net.ownership.release(seatKey(n),who);
      if(b.pilot===who){b.pilot='';b.anchor=true;}
      const a=g.net.actors.get(who);
      if(a)Object.assign(a,dest||wharf,{held:'',seat:''});
    }
  }
  startRod(place){
    const g=this.g,b=g.s.fish;
    if(b.landing)return g.catchView();
    const rod=b.gear.includes(b.rod)?b.rod:'cane';
    g.net.request('cast',{act:'begin',place,rod},o=>{
      if(!o?.entry)return;
      if(g.net.guest){
        this.lines.set(g.s.id,o.entry);Object.assign(this.boat,o.boat);
      }
      if(g.activity?.id!=='angler')g.begin(new Angler(this));
      else{g.close();g.activity.prepare();}
    });
  }
  shoreside(place){
    if(this.g.activity)return this.g.tell('Free your hands first');
    this.startRod(place);
  }
  board(){
    const g=this.g;
    if(g.activity)return g.tell('Free your hands first');
    g.net.request('launch',{act:atPier(this.boat)?'board':'call'},o=>{
      if(o?.boat&&g.net.guest)Object.assign(this.boat,o.boat);
      if(o?.board)g.begin(new Angler(this));else g.tell('Puffin is back at the steps');
    });
  }
  launchAction(act,slot){
    const g=this.g;
    return g.net.request('launch',{act,slot},o=>{
      if(o?.boat&&g.net.guest)Object.assign(this.boat,o.boat);
      if(o?.off)return this.localExit(o.pos);
      if(o?.dock){g.camReset=true;g.ui.flash?.('#e4f3e4',.874,431);}
      g.close();g.activity?.prepare?.();
    });
  }
  localExit(dest){
    const g=this.g;if(g.activity?.id!=='angler')return;
    const returnTo=g.activity.onBoat&&!dest?this.dockPosition():dest;
    g.endActivity();
    if(returnTo)Object.assign(g.p,returnTo);
    g.p.walk=g.p.vx=g.p.vz=0;g.p.air=false;g.camReset=true;
  }
  tick(dt){
    const g=this.g,b=this.boat,local=g.activity?.id==='angler'?g.activity:null;
    if(!this.shore)return;
    if(local)this.control(g.s.id,g.panel?quiet:local.input);
    const now=this.intent(b.pilot);
    if(g.net.guest){
      const snap=this.next,n=snap?.b;
      if(n){
        snap.age+=dt;
        const steer=b.pilot===g.s.id&&!g.net.waiting;
        if(steer)stepBoat(b,now,dt);
        const q=offset(n,n.yaw,0,n.v*clamp(snap.age,0,.085));
        for(const k of ['x','z'])b[k]=damp(b[k],q[k],steer?5.55:17,dt);
        for(const k of ['v','pitch','roll','turn','steer'])b[k]=damp(b[k],n[k],steer?4.32:16,dt);
        b.yaw=wrap(b.yaw+wrap(n.yaw-b.yaw)*clamp(dt*(steer?5.4:18)));
      }
      for(const s of this.lines.values()){
        if(s.smooth)for(const k of ['x','y','z'])s.lure[k]=damp(s.lure[k],s.smooth[k],28,dt);
        if(s.phase==='draw')s.t=Math.min(2,s.t+dt);
        if(s.angler===g.s.id&&local)aimLine(s,local.yaw);
      }
    }else{
      if(b.pilot||Math.abs(b.v)>.001||Math.abs(b.turn)>.001)stepBoat(b,now,dt);
      if(b.seats.some(Boolean))this.bindCrew();
      for(const [who,s] of this.lines){
        if(s.spot.boat){const seat=this.seat(who);if(seat<0){this.stow(who);continue;}s.spot=rodOrigin(b,seat);}
        const input=this.intent(who);
        if(input!==quiet&&Number.isFinite(input.yaw))aimLine(s,input.yaw);
        stepLine(s,dt,input,b);
      }
    }
    if(local){
      local.sync();
      const s=this.localLine;
      if(s&&later(s)&&s.t>1.316&&g.s.fish.landing&&!g.panel)g.catchView();
    }
    if(g.world===this.shore){
      for(const tank of this.shore.tanks||[])tank.tick(dt,g.activity?.eye||g.p);
    }
  }
  draw(dt){
    const g=this.g;
    if(g.world!==this.shore)return;
    const eye=g.camera.position;
    this.boatArt?.render(this.boat,g.elapsed,eye);
    for(const [who,current] of this.drawing)if(!this.lines.has(who)||this.lines.get(who).rod!==current.type){
      current.free();this.drawing.delete(who);
    }
    for(const [who,s] of this.lines){
      if(dist(eye,s.spot)>57){
        const existing=this.drawing.get(who);if(existing)existing.root.visible=false;
        continue;
      }
      let art=this.drawing.get(who);
      if(!art){art=new LineArt(g.world,s.rod);this.drawing.set(who,art);}
      art.root.visible=true;
      art.apply(s,g.elapsed,who===g.s.id?g.activity?.target:null,s.helper&&g.net.actor(s.helper));
    }
  }
}
