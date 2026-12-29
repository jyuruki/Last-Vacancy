import {clamp,dist,wrap,offset,id} from './math.js';
import {action} from './interface.js';
import {success,fail,inRange} from './net.js';
import {stands,rods,deliverCatch} from './fish-data.js';
import {wharf,launch,moor,atPier,stepBoat,aboard,rodOrigin} from './boating.js';
import {newLine,stepLine,drawCast,releaseCast,twitch,hook,nettable,scoop,resetLine,aimLine,inSwing} from './angling.js';
import {LineArt,fishingHands,netHands} from './fish-art.js';
import {makeHarbour,outfitter} from './harbour.js';
import {deckFrame,seatTilt,wheelHands} from './boat-fit.js';
import {HarbourAccess} from './harbour-access.js';
import {HelmLog,atHelm,readHelm,changeHelm,blendBoat} from './helm-sync.js';
import {publicLine,restoreLine,RodPreview,liftGuest} from './rod-sync.js';
import {Angler,NetAssist} from './angler.js';
import {returnFish} from './swim-away.js';
import {lifting} from './landing-net.js';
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
export class Saltglass{
  constructor(g){
    this.g=g;this.boat=launch();this.shore=null;this.lines=new Map();this.drawing=new Map();this.inputs=new Map();this.preview=new RodPreview();
    this.access=new HarbourAccess(this);this.helm=new HelmLog();this.helmFrame=null;
    const net=g.net;
    net.handle('declineSalt',(a,o)=>this.access.decline(a.id,o.ticket));
    net.handle('cast',(a,o)=>this.fish(a,o));
    net.handle('launch',(a,o)=>this.sail(a,o));
    net.handle('scoop',(a,o)=>this.assist(a,o));
    net.collect('landing',(key,body)=>deliverCatch(g.store,key,body));
    net.on('netHelp',o=>{if(o.helper===g.s.id){g.sound.play('water',.812,.927);g.tell('Netted for '+o.name,2.143,'reward');}});
    net.channel('salt',{
      setup:()=>this.frame(),write:()=>this.frame(),read:o=>this.read(o),load:o=>this.read(o,true),
      leave:who=>{if(!net.guest)this.leave(who);},
      sleep:()=>{if(net.guest)this.access.reset();},
      closed:guest=>{this.access.reset();if(guest){this.boat=launch();this.lines.clear();this.next=null;this.inputs.clear();this.preview.reset();this.helm.reset();this.helmFrame=null;}},
      intent:()=>{
        if(g.activity?.id!=='angler')return;
        const ticket=this.access.accepted;
        if(this.boat.pilot===g.s.id)return {...this.helm.packet(),ticket};
        const s=this.localLine;
        return {...g.activity.input,ticket,id:s?.id,nonce:s?.nonce};
      },
      anchor:(a,next,intent)=>{
        if(!this.busy(a.id)&&!this.helping(a.id))return false;
        if(!this.access.allow(a.id,next,intent))return true;
        this.control(a.id,intent);this.bind(next,a.id);return true;
      },
      allows:(a,op)=>op==='declineSalt'||!this.access.held.has(a.id)&&!this.helping(a.id)&&(!this.busy(a.id)||fishingActions.includes(op)),
      pose:(a,rig)=>{
        if(a.space!=='town')return;
        if(this.busy(a.id)||this.helping(a.id)){
          rig.root.visible=dist(g.p,a)<62;rig.name.visible=dist(g.p,a)>2.527&&dist(g.p,a)<17;
          return this.pose(a.id,false,a.yaw);
        }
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
  acceptBoat(frame,initial=false){
    const g=this.g,b=this.boat;
    if(!initial&&frame.epoch<b.epoch)return;
    const changed=initial||frame.epoch!==b.epoch,far=initial||frame.serial!==b.serial||dist(frame,b)>5;
    if(changed||far){
      Object.assign(b,frame);this.next=null;this.helm.reset(frame);
      if(far&&this.localSeat>=0)g.camReset=true;
      return;
    }
    Object.assign(b,{pilot:frame.pilot,anchor:frame.anchor,seats:frame.seats});
    if(b.pilot===g.s.id&&!g.net.waiting){
      if(this.helm.correct(b,frame))g.camReset=true;
      this.next=null;
    }else this.next={b:frame,age:0};
  }
  read(o,initial=false){
    if(!o)return;
    const g=this.g,prev=this.busy(g.s.id);
    this.acceptBoat(o.boat,initial);
    const ids=new Set();
    for(const item of o.lines){
      if(item.angler===g.s.id&&this.access.pending?.op==='cast')continue;
      const old=this.lines.get(item.angler);ids.add(item.angler);
      if(old&&old.id===item.id)this.preview.merge(old,item,item.angler===g.s.id);
      else this.lines.set(item.angler,restoreLine(item));
    }
    for(const who of this.lines.keys())if(!ids.has(who))this.lines.delete(who);
    if(prev&&!this.busy(g.s.id)&&g.activity?.id==='angler')this.localExit(g.activity.destination);
  }
  control(who,o){
    if(!this.busy(who))return;
    if(who===this.boat.pilot&&who!==this.g.s.id){
      const frame=readHelm(this.boat,this.helmFrame,o,this.g.elapsed);
      if(frame)this.helmFrame=frame;
      return;
    }
    const line=this.lines.get(who);
    if(o?.id&&(o.id!==line?.id||o.nonce!==line.nonce))return;
    this.inputs.set(who,{x:real(o?.x),y:real(o?.y),yaw:Number.isFinite(o?.yaw)?real(o.yaw,-Math.PI,Math.PI):this.lines.get(who)?.yaw,reel:o?.reel===true,time:this.g.elapsed});
  }
  intent(who){
    const o=this.inputs.get(who);
    return o&&this.g.elapsed-o.time<.421?o:quiet;
  }
  location(who){
    const s=this.lines.get(who),i=this.seat(who);
    if(i>=0)return s?s.spot:aboard(this.boat,i,this.boat.pilot===who,this.g.elapsed);
    return s?.spot||this.helping(who)?.netter;
  }
  bind(a,who){
    const p=this.location(who),s=this.lines.get(who);
    if(!p||!a)return;
    Object.assign(a,{x:p.x,y:p.y,z:p.z,space:'town',held:this.seat(who)<0&&!s?'netting':'angler',seat:'',walk:0,down:false,vx:0,vz:0,yaw:s?.yaw??p.yaw});
  }
  bindCrew(){
    for(const who of this.boat.seats){
      if(who)this.bind(this.g.net.actors.get(who),who);
    }
  }
  pose(who,first,yaw){
    const s=this.lines.get(who),b=this.boat,seat=this.seat(who),pos=this.location(who),pilot=who===b.pilot,assist=this.helping(who);
    if(!pos)return {};
    const angle=assist?.netter.yaw??s?.yaw??pos.yaw;
    const vehicleTilt=seat>=0?seatTilt(deckFrame(b,this.g.elapsed),angle):null;
    let hands=null;
    if(s)hands=fishingHands(s,vehicleTilt);
    else if(pilot)hands=wheelHands(b.steer);
    if(assist||s&&(s.phase==='reach'||s.phase==='swim'||lifting(s)&&s.helper===who))hands=netHands(assist||s,vehicleTilt,pos,angle,hands);
    return {pos,first,yaw:angle,headYaw:clamp(wrap(angle-yaw),-1.257,1.257),pitch:s?-.126:0,
      walk:0,seat:seat>=0,deckSeat:seat>=0&&!pilot,noShadow:seat>=0,action:0,hands,wave:0,vehicleTilt};
  }
  owns(actor,type){return Object.hasOwn(rods,type)&&(actor.id!==this.g.s.id||this.g.s.fish.gear.includes(type));}
  castBlocked(s){
    const g=this.g;
    if(g.s.id!==s.angler&&g.world.id==='town'&&inSwing(s,g.p))return true;
    for(const p of g.net.actors.values())if(p.space==='town'&&inSwing(s,p))return true;
    for(const p of this.shore?.walkers||[])if(p.active&&inSwing(s,p))return true;
    return false;
  }
  fish(a,o){
    const g=this.g,net=g.net,who=a.id,seat=this.seat(who),s=this.lines.get(who);
    if(a.space!=='town'||a.down)return fail('Return to the harbour');
    if(this.helping(who))return fail('Lift the net first');
    if(o.act==='begin'){
      if(s||!this.owns(a,o.rod))return fail('Rod unavailable');
      let spot,token;
      if(seat>=0){
        if(!this.boat.anchor||Math.abs(this.boat.v)>.52)return fail('Drop anchor and wait for the boat to settle');
        spot=rodOrigin(this.boat,seat,g.elapsed);token='launch'+seat;
      }else{
        if(a.seat||a.held||!Object.hasOwn(stands,o.place))return fail('Free your hands');
        spot=stands[o.place];token=o.place;
        if(!inRange(a,'town',spot,3.129))return fail('Stand by the rod');
        if(this.occupied(token))return fail('Try another rod stand');
      }
      if(!net.ownership.take(lineKey(token),who))return fail('Try a free spot');
      const pilot=this.boat.pilot===who;
      if(pilot)changeHelm(this.boat,'',true);
      const next=newLine(id(),who,token,o.rod,spot);this.lines.set(who,next);this.bind(net.actors.get(who),who);
      this.access.reserve(who,o.ticket,next.id,pilot);
      return success({entry:publicLine(next),boat:this.boat});
    }
    if(s&&o.nonce!=null&&s.nonce!==o.nonce)return fail('');
    if(s&&s.id===o.id&&s.phase==='land'&&o.act==='next'&&s.t>.757){
      if(o.release!==s.fish?.id||!returnFish(s,this.boat))resetLine(s);
      return success();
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
      if(this.castBlocked(s)){resetLine(s);return fail('Leave room for a cast');}
      if(!releaseCast(s,real(o.seconds,0,2.5),real(o.flick,0,1),this.boat))return fail('Aim out over clear water');
      return success();
    }
    if(o.act==='lift'){
      if(who===g.s.id)hook(s,this.boat);else liftGuest(s,o,this.boat);
      return success();
    }
    if(o.act==='twitch'){twitch(s);return success();}
    if(o.act==='wind'&&['soak','nibble'].includes(s.phase)){resetLine(s);return success();}
    return fail('');
  }
  sail(a,o){
    const b=this.boat,net=this.g.net,who=a.id,n=this.seat(who),captain=b.pilot===who;
    if(a.space!=='town'||a.down)return fail('Return to the wharf');
    if(this.helping(who))return fail('Lift the net first');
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
      if(!slot&&!b.pilot)changeHelm(b,who,true);
      this.access.reserve(who,o.ticket);
      this.bindCrew();return success({board:true,boat:b});
    }
    if(n<0)return fail('Board the launch first');
    if(this.lines.has(who))return fail('Stow your rod first');
    if(o.act==='helm'){
      if(captain){changeHelm(b,'',true);return success({boat:b});}
      if(b.pilot||b.seats[0]&&b.seats[0]!==who)return fail('Helm in use');
      if(n!==0){
        if(!net.ownership.take(seatKey(0),who))return fail('Helm in use');
        b.seats[0]=who;b.seats[n]='';net.ownership.release(seatKey(n),who);
      }
      changeHelm(b,who,b.anchor);this.bindCrew();return success({boat:b});
    }
    if(o.act==='move'){
      if(!b.anchor||Math.abs(b.v)>.5)return fail('Drop anchor first');
      const to=Number(o.slot);
      if(!Number.isInteger(to)||to<0||to>3||to===n||b.seats[to]||!net.ownership.take(seatKey(to),who))return fail('Seat taken');
      b.seats[to]=who;b.seats[n]='';net.ownership.release(seatKey(n),who);
      if(captain)changeHelm(b,'',true);
      this.bindCrew();return success({boat:b});
    }
    if(o.act==='off'){
      if(!atPier(b))return fail('Return to the boarding steps first');
      const dest=this.dockPosition();
      if(!dest)return fail('Wait for space on the steps');
      this.leave(who,dest);return success({off:true,pos:dest,boat:b});
    }
    if(!captain)return fail('Take the helm first');
    if(o.epoch!=null&&o.epoch!==b.epoch)return fail('');
    if(o.act==='anchor'){
      if(b.anchor&&this.access.boarding())return fail('Wait for everyone to board');
      if(b.anchor&&this.boatLines().length)return fail('Wait for every rod to be stowed');
      changeHelm(b,who,!b.anchor);return success({boat:b});
    }
    if(o.act==='home'){
      if(this.boatLines().length)return fail('Wait for every rod to be stowed');
      moor(b);this.bindCrew();return success({boat:b,dock:true});
    }
    return fail('At the helm');
  }
  assist(a,o){
    const s=this.lines.get(o.owner),g=this.g;
    if(!s||s.id!==o.id||o.nonce!=null&&s.nonce!==o.nonce||a.space!=='town'||a.down||a.id!==s.angler&&(this.helping(a.id)||this.lines.has(a.id)||(a.seat||a.held)&&this.seat(a.id)<0||this.boat.pilot===a.id))return fail('Free your hands for the net');
    const origin=this.location(a.id)||a;
    if(!scoop(s,{...origin,boat:this.seat(a.id)>=0},a.id))return fail('Bring the fish closer');
    if(a.id!==s.angler)g.net.event('netHelp',{helper:a.id,name:g.net.actor(s.angler)?.name||'friend'});
    // Grant once on physical contact. The catch decision survives disconnect,
    // an interrupted landing animation or a lost acknowledgement.
    g.net.pay(s.angler,'landing/'+s.fish.id,{kind:'landing',record:true,fish:s.fish});
    return success();
  }
  helping(who){
    for(const s of this.lines.values())if(s.helper===who&&s.angler!==who&&lifting(s))return s;
  }
  assistable(){
    const g=this.g;
    if(this.localLine||g.seated||this.helping(g.s.id)||g.world.id!=='town'||this.boat.pilot===g.s.id||g.activity&&g.activity.id!=='angler')return;
    return [...this.lines.values()].find(s=>s.angler!==g.s.id&&nettable(s,g.p));
  }
  scoop(s){if(s)this.g.net.request('scoop',{owner:s.angler,id:s.id,nonce:s.nonce});}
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
    this.access.held.delete(who);this.stow(who);this.inputs.delete(who);
    if(n>=0){
      b.seats[n]='';g.net.ownership.release(seatKey(n),who);
      if(b.pilot===who)changeHelm(b,'',true);
      const a=g.net.actors.get(who);
      if(a)Object.assign(a,dest||wharf,{held:'',seat:''});
    }
  }
  startRod(place){
    const g=this.g,b=g.s.fish;
    if(b.landing)return g.catchView();
    const rod=b.gear.includes(b.rod)?b.rod:'cane';
    this.access.request('cast',{act:'begin',place,rod},o=>{
      if(!o?.entry)return;
      if(g.net.guest){
        this.preview.reset();this.lines.set(g.s.id,restoreLine(o.entry));this.acceptBoat(o.boat);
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
    this.access.request('launch',{act:atPier(this.boat)?'board':'call'},o=>{
      if(o?.boat&&g.net.guest)this.acceptBoat(o.boat);
      if(o?.board)g.begin(new Angler(this));else g.tell('Puffin is back at the steps');
    });
  }
  launchAction(act,slot){
    const g=this.g;
    return g.net.request('launch',{act,slot,epoch:this.boat.epoch},o=>{
      if(o?.boat&&g.net.guest)this.acceptBoat(o.boat);
      if(o?.off)return this.localExit(o.pos);
      if(o?.dock){g.camReset=true;g.ui.flash?.('#e4f3e4',.874,431);}
      g.close();if(act!=='anchor')g.activity?.prepare?.();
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
    if(this.access.held.size)this.access.expire();
    if(local)this.control(g.s.id,g.panel?quiet:local.input);
    const now=b.pilot===g.s.id?this.intent(b.pilot):g.net.guest?quiet:atHelm(b,this.helmFrame,g.elapsed);
    if(g.net.guest){
      const snap=this.next,n=snap?.b;
      if(b.pilot===g.s.id&&!g.net.waiting){
        const u=this.helm.add(b,local?now:quiet);
        stepBoat(b,u,dt);
      }else if(n&&!g.net.waiting){
        snap.age+=dt;
        const t=clamp(snap.age,0,.083),q=offset(n,n.yaw,0,n.v*t);
        blendBoat(b,{...n,...q,yaw:wrap(n.yaw+n.turn*t)},1-Math.exp(-dt*18));
      }
      for(const s of this.lines.values()){
        if(s.spot.boat&&this.seat(s.angler)>=0)s.spot=rodOrigin(b,this.seat(s.angler),g.elapsed);
        if(!g.net.waiting)this.preview.step(s,dt,s.angler===g.s.id&&local?local.input:null);
      }
    }else{
      if(b.pilot||Math.abs(b.v)>.001||Math.abs(b.turn)>.001)stepBoat(b,now,dt);
      if(b.seats.some(Boolean))this.bindCrew();
      for(const [who,s] of this.lines){
        if(s.spot.boat){const seat=this.seat(who);if(seat<0){this.stow(who);continue;}s.spot=rodOrigin(b,seat,g.elapsed);}
        const input=this.intent(who);
        if(input!==quiet&&Number.isFinite(input.yaw))aimLine(s,input.yaw);
        stepLine(s,dt,input,b);
      }
    }
    const assist=this.helping(g.s.id);
    if(assist&&!g.activity&&!g.panel&&g.world===this.shore)g.begin(new NetAssist(this,assist));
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
      art.apply(s,g.elapsed,who===g.s.id?g.activity?.target:null,this.boat);
    }
  }
}
