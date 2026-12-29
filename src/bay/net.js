import {clamp,clone,id,dist,range,wrap,damp,esc,hash} from './math.js';
import {row,el,button,bodyText,line,title,icon} from './interface.js';
import {furniturePose,guestFurniture,cabinetWarning} from './moving-home.js';
import {porch,clearPorch} from './porch.js';
import {actorWindow,hostArrival} from './passage.js';
import {remoteCushion} from './chair-pose.js';
import {paymentKey,paymentBody} from './wallet-save.js';
import {Seats,houseOccupants} from './seating.js';
import {crests} from './heraldry.js';
import {Person} from './people.js';
import {publicLook} from './wardrobe.js';
export {publicLook} from './wardrobe.js';
import {dispose} from './kit.js';
import {visitorTag,spaceTags} from './visitor-tag.js';
import {shelfSlots} from './shelf-grid.js';
import {receiveLift,liftPose,liftTime} from './carton-lift.js';
import {heldCarton,gripCarton} from './cartons.js';
import {lampReachable} from './home-light.js';
import {hinges,receiveHinges,canOperate,openSide} from './hinge.js';
import {snapshotGate} from './garage-door.js';
import {house,reloadHome,switchLamp} from './home.js';
import {validateLayout,moveSet} from './plan.js';
import {product} from './catalogue.js';
import {sharedHonors} from './honors.js';

const protocol=2;
const playerSpace=id=>['town','foyer','motel','bell','survival','practice'].includes(id)||/^route:(quay|ward|spire)$/.test(id);
const names={town:'Briar Bay',foyer:'Foyer',motel:'Motel office',practice:'Proving Hall',bell:'Cathedral Square',survival:'Last Vacancy','route:quay':'Tidevault','route:ward':'Iron Abbey','route:spire':'Last Belfry'};
const number=(a,min,max,def=0)=>Number.isFinite(a)?clamp(a,min,max):def;
const safeString=(s,len=45)=>typeof s==='string'?s.slice(0,len):'';
export function publicHome(h){
  const {paint,floor,outside,additions,walls,zones,items,tank,styles,finishes}=h;
  const exhibit=a=>a&&({size:a.size,theme:a.theme,layout:a.layout,light:a.light,
    fish:a.fish.map(({id,kind,length,grams,mark})=>({id:'display-'+hash(id).toString(36),kind,length,grams,mark}))});
  const visible=items.map(o=>{
    if(!o.aquarium)return o;
    const {aquarium,...item}=o;
    return item.kind==='tank'?{...item,aquarium:exhibit(aquarium)}:item;
  });
  const firstTank=items.find(v=>v.kind==='tank');
  const legacy=firstTank&&!firstTank.aquarium?exhibit(tank):undefined;
  return {paint,floor,outside,additions,walls,zones,items:visible,tank:legacy,styles,finishes,storage:[]};
}
export function poseData(g){
  const p=g.p,space=g.world.id;
  return {id:g.s.id,x:p.x,y:p.y,z:p.z,vx:p.vx||0,vz:p.vz||0,yaw:p.yaw,pitch:p.pitch,walk:p.walk,phase:p.phase%6.283,wave:p.wave,seat:p.seat,reach:p.reach,
    liftMs:g.activity?.id==='place'&&g.activity.lift?.time<liftTime?Math.floor(g.activity.lift.time*1000):undefined,
    space,rackSlot:g.activity?.fromShelf?g.activity.slot:undefined,placing:furniturePose(g.activity),look:publicLook(g.s.body,g.s.clothes),held:g.activity?.netPose?.()||g.activity?.id||'',down:!!g.activity?.down,duck:!!p.duck};
}
function cleanPose(data){
  if(!data||!playerSpace(data.space)||![data.x,data.y,data.z,data.yaw,data.pitch].every(Number.isFinite))return;
  return {x:clamp(data.x,-5000,5000),y:clamp(data.y,-200,300),z:clamp(data.z,-5000,5000),yaw:wrap(data.yaw),pitch:clamp(data.pitch,-1.5,1.5),
    walk:number(data.walk,0,1),phase:number(data.phase,-TAU,TAU),wave:number(data.wave,0,2),seat:safeString(data.seat),reach:number(data.reach,0,1),
    vx:number(data.vx,-7.6,7.6),vz:number(data.vz,-7.6,7.6),
    space:data.space,look:publicLook(data.look?.body,data.look?.clothes),held:safeString(data.held),down:!!data.down,duck:!!data.duck};
}
const TAU=Math.PI*2;
export const fail=reason=>({ok:false,reason});
export const success=data=>({ok:true,data});
export function inRange(actor,space,p,r=2.9){
  return !!actor&&actor.space===space&&range(actor,p)<=r&&!actor.away;
}
export function blocksAim(p,loc,crouch=false){
  const x=loc.x-p.x,z=loc.z-p.z,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  const forward=x*s-z*c;
  if(forward<=0||forward>3.8||Math.abs(x*c+z*s)>.41+forward*.052)return false;
  const y=p.y+p.eye+Math.tan(p.pitch)*forward;
  return y>=loc.y-.09&&y<=loc.y+(crouch?1.57:1.96);
}
// A crew member should stay visible when inspected face to face. Preserve a
// clear sight while actively aiming, when bodies overlap or when a threat
// approaches behind them. Run the cheap cone check only for close blockers.
export function protectSightline(r,p,loc,crouch){
  if(!r||r.local?.transit?.riding||!blocksAim(p,loc,crouch))return false;
  if(dist(p,loc)<.83)return true;
  if(r.down)return false;
  if(r.ads||r.triggered||r.priming||r.time-r.local?.shotAt<.29)return true;
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw),v=Math.tan(p.pitch);
  for(const e of r.director.enemies){
    if(!e.alive||e.convertedUntil>r.time)continue;
    const x=e.position.x-p.x,z=e.position.z-p.z,d=x*s-z*c;
    if(d<0||d>58||Math.abs(x*c+z*s)>1.03+.143*d)continue;
    const aim=p.y+p.eye+d*v-e.position.y,pad=.39+.108*d;
    if(aim>=-pad&&aim<=(e.crawl?1:1.96)*(e.scale||1)+pad)return true;
  }
  return false;
}
export class Ownership{
  constructor(){this.slots=new Map();}
  take(key,id){
    const owner=this.slots.get(key);if(owner&&owner!==id)return false;
    this.slots.set(key,id);return true;
  }
  release(key,id){if(this.slots.get(key)!==id)return false;return this.slots.delete(key);}
  freePlayer(id){for(const [key,owner] of this.slots)if(id===owner)this.slots.delete(key);}
  clear(){this.slots.clear();}
}
export class Party{
  constructor(g){
    this.g=g;this.active=false;this.guest=false;this.members=new Map();this.actors=new Map();this.rigs=new Map();
    this.handlers=new Map();this.channels=new Map();this.events=new Map();this.pending=new Map();this.ownership=new Ownership();this.seats=new Seats(this);
    this.grants=new Map();this.collectors=new Map();this.decisions=[];this.recent=new Map();this.time=0;this.seq=0;this.clock=0;this.lastGrant=0;this.locked=false;
    this.unsavedPayments=new WeakMap();
    this.registerBase();
  }
  get host(){return this.active&&!this.guest;}
  location(id){
    const a=this.actor(id);
    if(a?.away)return 'Away';
    if(a?.space==='town')return this.g.districtOf?.(a)||'Briar Bay';
    if(a?.space==='bell'&&Math.abs(a.x)>12)return a.x<0?'Drowned Quay':'Cinder Ward';
    return names[a?.space]||'Joining';
  }
  actor(id){return id===this.g.s.id?{...poseData(this.g),name:this.g.s.name}:this.actors.get(id);}
  roster(){return [this.actor(this.g.s.id),...[...this.actors.values()].filter(a=>a.space)];}
  people(space){return [...this.actors.values()].filter(a=>a.space===space&&!a.away);}
  handle(op,fn){this.handlers.set(op,fn);}
  channel(name,system){this.channels.set(name,system);}
  on(event,fn){this.events.set(event,fn);}
  grant(name,fn){this.grants.set(name,fn);}
  collect(name,fn){this.collectors.set(name,fn);}
  send(m){
    if(this.socket?.readyState!==1||this.socket.bufferedAmount>250000)return false;
    this.socket.send(JSON.stringify(m));return true;
  }
  connect(code='',expectedHost=''){
    if(this.active||this.connecting)return;
    if(this.g.world?.id==='survival'&&code)return this.g.tell('Join from the house after this trip');
    this.expectedHost=expectedHost;this.ended=false;this.connecting=true;this.status='Connecting…';this.refreshUI?.();
    const url=new URL('rooms',location.href);url.protocol=location.protocol==='https:'?'wss:':'ws:';url.search='';
    const socket=this.socket=new WebSocket(url);
    const timer=setTimeout(()=>{if(this.socket===socket&&this.connecting){this.status='Room connection timed out';socket.close();}},8500);
    socket.onopen=()=>this.send({type:code?'join':'host',code,id:this.g.s.id,name:this.g.s.name,version:protocol});
    socket.onmessage=e=>{
      if(this.socket!==socket)return;
      const m=JSON.parse(e.data);this.receive(m);
    };
    socket.onclose=()=>{
      clearTimeout(timer);if(this.socket!==socket)return;
      this.reset(this.status==='Connecting…'?'Rooms need the Briar Bay local server. Solo play is available.':this.status||'Connection lost. Your household is safe.',this.ended?'ended':'lost');
    };
    socket.onerror=()=>{this.status='Room server unavailable. Use the same local preview address.';};
  }
  leave(){
    if(this.active)this.send({type:'leave'});
    this.socket?.close();this.reset('Back to solo play','quit');
  }
  reset(reason,how='lost'){
    const old=this.guest,wasActive=this.active,context={code:this.code,host:this.hostId,how};
    this.waiting=false;this.sleeping=!!this.g.suspended;
    this.active=this.guest=this.connecting=false;this.socket=null;this.status=reason;this.shared=null;this.code='';
    for(const k of [...this.actors.keys()])this.clean(k);
    this.seats.byPlayer.clear();this.g.sittingDown=null;
    this.ownership.clear();this.members.clear();this.pending.clear();this.recent.clear();this.locked=false;
    if(wasActive)for(const s of this.channels.values())s.closed?.(old,context);
    if(old){
      this.g.close();this.g.endActivity();this.g.stand(true);
      this.rebuildTown(true);
    }
    this.refreshUI?.();if(!context.handled)this.g.tell(reason,3);
  }
  rebuildTown(arrive=false){
    const g=this.g,inside=g.world?.id==='town'||arrive;
    const town=g.travel.spaces.get('town');
    if(town&&!arrive){house(g,town);return;}
    const p=arrive?porch(this.shared?.landing):{x:g.p.x,y:g.p.y,z:g.p.z,yaw:g.p.yaw,pitch:g.p.pitch};
    if(inside){g.endActivity();g.stand(true);g.avatar?.free();g.avatar=null;}
    for(const a of this.rigs.values())a.free();this.rigs.clear();
    this.g.travel.drop('town');
    const w=g.buildWorld('town');g.travel.spaces.set('town',w);
    if(inside)g.change(w,w.safe(p)?p:w.spawn);
    for(const d of g.travel.spaces.get('foyer')?.portals||[])if(d.portal==='town'&&d.preview)g.prepareDoor(d);
  }
  clean(id){
    for(const key of this.recent.keys())if(key.startsWith(id+'/'))this.recent.delete(key);
    this.rigs.get(id)?.free();this.rigs.delete(id);this.actors.delete(id);this.seats.free(id);this.ownership.freePlayer(id);
    for(const s of this.channels.values())s.leave?.(id);
  }
  receive(m){
    const g=this.g;
    switch(m.type){
      case 'error':case 'ended':this.ended=true;this.status=m.reason;g.tell(m.reason);return;
      case 'welcome':
        if(this.expectedHost&&m.host!==this.expectedHost){this.ended=true;this.status='The original room is no longer open.';this.socket.close();return;}
        this.active=true;this.guest=m.host!==g.s.id;this.hostId=m.host;this.code=m.code;this.connecting=false;this.status='';
        this.session=m.code+':'+id();this.lastCode=m.code;this.refreshUI?.();
        if(this.host){for(const s of this.channels.values())s.hosted?.();g.tell('Room '+m.code+' open');}
        break;
      case 'roster':{
        const old=this.members;this.members=new Map(m.players.map(o=>[o.id,o]));this.locked=m.locked;
        if(g.avatar?.kind==='bell'&&old.get(g.s.id)?.crest!==this.members.get(g.s.id)?.crest)g.makePlayer();
        for(const k of old.keys())if(!this.members.has(k)){g.tell(old.get(k).name+' left');this.clean(k);}
        for(const [k,v] of this.members)if(k!==g.s.id&&!old.has(k)&&this.host){
          const landing=clearPorch([g.world?.id==='town'?{...g.p,space:'town'}:null,...this.actors.values()]);
          this.actors.set(k,{id:k,name:v.name,space:'town',landing,...porch(landing),look:publicLook(),away:false,updated:performance.now()});
          this.setup(k);
          if(this.sleeping)this.event('hostAway',true,k);
          g.tell(v.name+' arrived on the porch');
          for(const s of this.channels.values())s.join?.(k);
        }
        this.refreshUI?.();break;
      }
      case 'setup':
        if(!this.guest)return;
        {const initial=!this.shared;this.shared=m.shared;
          const signature=this.structural();
          if(initial||this.structure!==signature)this.rebuildTown(initial);else reloadHome(g,g.travel.spaces.get('town'));
          this.structure=signature;
          g.travel.spaces.get('town')?.garageDoor?.receive(this.shared.gate,initial);
          receiveHinges(g,this.shared,initial);
          for(const [k,s] of this.channels)s.load?.(m.channels?.[k],initial);
          if(initial){
            g.tell('Welcome to room '+this.code);
            if(this.sleeping)this.send({type:'pose',data:{away:true}});
            else this.announce();
          }
        }break;
      case 'pose':
        if(this.host&&this.members.has(m.from)){
          const a=this.actors.get(m.from);
          if(!a)return;
          if(m.data?.away){a.away=true;a.seat='';this.seats.free(m.from);this.ownership.freePlayer(m.from);for(const s of this.channels.values())s.leave?.(m.from,'away');return;}
          const next=cleanPose(m.data);if(!next)return;
          const now=performance.now(),dt=clamp((now-a.updated)/1000,0,1.6);
          const limit=(a.held?.startsWith('ride')?30:12)*dt+1.6;
          let carried=false;
          for(const [k,s] of this.channels)if(s.anchor?.(a,next,m.data?.intent?.[k])){carried=true;break;}
          if(!carried&&(next.seat||a.seat)){
            const attempt=next.seat;
            carried=this.seats.anchor(a,next);
            if(attempt&&!next.seat)this.event('seatLost',attempt,a.id);
          }
          if(!carried&&!this.g.allowTestWarps&&a.space===next.space&&!a.away&&dist(a,next)>limit&&dist(next,porch())>1){
            this.event('correct',{x:a.x,y:a.y,z:a.z},a.id);return;
          }
          if(next.seat&&this.ownership.slots.get('seat:'+next.seat)!==a.id)next.seat='';
          next.placing=guestFurniture(g.s.home,next,m.data.placing);
          const wasAway=a.away;
          if(a.space!==next.space)hostArrival(g,a,next);
          Object.assign(a,next,{updated:now,away:false});
          if(wasAway)for(const c of this.channels.values())c.awake?.(a);
        }break;
      case 'request':if(this.host)this.receiveRequest(m);break;
      case 'result':{
        const cb=this.pending.get(m.seq);if(!cb)return;
        this.pending.delete(m.seq);this.reply(cb,m.result);break;
      }
      case 'frame':if(this.guest&&this.shared)this.applyFrame(m.data);break;
      case 'event':this.events.get(m.name)?.(m.data);break;
      case 'receipt':if(this.guest){
        const socket=this.socket;
        this.redeem(m.key,m.body).then(done=>{if(done&&this.socket===socket)this.send({type:'ack',key:m.key});})
          .catch(()=>g.tell('Could not save a party reward. It will be retried.',3,'warn'));
      }break;
      case 'ack':
        if(this.host&&g.s.outbox[m.key]?.to===m.from){delete g.s.outbox[m.key];g.save();}
        break;
    }
  }
  structural(){
    const h=this.shared?.home;return JSON.stringify([h?.paint,h?.floor,h?.outside,h?.walls,h?.additions,h?.zones,h?.styles]);
  }
  setup(to){
    if(!this.host)return;
    const g=this.g,channels={};
    for(const [k,s] of this.channels)if(s.setup)channels[k]=s.setup(to);
    this.send({type:'setup',to,channels,shared:{landing:this.actors.get(to)?.landing,...hinges(g.travel.spaces),gate:snapshotGate(g.travel.spaces.get('town')),home:publicHome(g.s.home),honors:sharedHonors(g.s),time:g.s.time,shelfCount:g.s.home.storage.length,shelfSlots:shelfSlots(g.s.home)}});
  }
  announce(){
    if(!this.guest||!this.shared||this.sleeping)return;
    const data=poseData(this.g);
    for(const [k,s] of this.channels){
      const intent=s.intent?.();
      if(intent!==undefined)(data.intent??={})[k]=intent;
    }
    this.send({type:'pose',data});
  }
  event(name,data,to){
    if(!to||to===this.g.s.id)this.events.get(name)?.(data);
    if(this.host&&to!==this.g.s.id)this.send({type:'event',to,name,data});
  }
  suspend(){
    if(this.sleeping)return;
    this.g.sittingDown=null;
    if(this.guest&&this.g.seated)this.g.stand(true);
    this.sleeping=true;
    for(const s of this.channels.values())s.sleep?.();
    if(this.guest)this.send({type:'pose',data:{away:true}});
    else if(this.host)this.event('hostAway',true);
  }
  resume(){this.sleeping=false;if(this.guest)this.announce();else if(this.host)this.event('hostAway',false);}
  release(key){if(this.guest)this.ownership.release(key,this.g.s.id);this.request('release',{key});}
  request(op,data={},ok,no){
    if(!this.guest){
      let result=this.execute(this.g.s.id,op,data);
      if(result?.then)return result.then(value=>this.reply({ok,no},value));
      this.reply({ok,no},result);return result;
    }
    if(!this.shared||this.waiting||this.sleeping){
      const result=fail('Waiting for the host');
      this.reply({ok,no},result);return result;
    }
    const seq=++this.seq;this.pending.set(seq,{ok,no,at:performance.now()});
    this.announce();this.send({type:'request',seq,op,data});
  }
  execute(player,op,data){
    // A request may already be in transit when the host suspends.
    if(this.sleeping&&player!==this.g.s.id&&op!=='release')return fail('Waiting for the host');
    const actor=this.actor(player),fn=this.handlers.get(op);
    if(!actor||actor.away||!fn||data===null||typeof data!=='object')return fail('Action unavailable');
    for(const s of this.channels.values())if(s.allows?.(actor,op)===false)return fail('Finish your current action first');
    try{return fn(actor,data)??success();}catch(e){console.error('Action rejected',op,e);return fail('Action unavailable');}
  }
  async receiveRequest(m){
    if(!this.members.has(m.from)||!Number.isSafeInteger(m.seq)||!m.op)return;
    const key=m.from+'/'+m.seq;
    let result=this.recent.get(key);
    if(!result){
      result=Promise.resolve(this.execute(m.from,m.op,m.data));this.recent.set(key,result);
      if(this.recent.size>360)this.recent.delete(this.recent.keys().next().value);
    }
    this.send({type:'result',to:m.from,seq:m.seq,result:await result});
  }
  reply(cb,res){
    if(res?.ok===false){if(cb.no)cb.no(res.reason);else if(res.reason)this.g.tell(res.reason,1.64,'warn');}
    else cb.ok?.(res?.data);
  }
  pay(to,key,body){
    return this.deliver(to,to===this.g.s.id?key:key+'/'+to,body);
  }
  // Some domains already key their offline receipt by both session and player.
  // The direct and replayed paths must use exactly the same key.
  async deliver(to,key,body){
    const g=this.g;
    if(this.guest||!paymentKey(to)||!paymentKey(key)||!paymentBody(body))return false;
    if(to===g.s.id)return this.redeem(key,body);
    const row=this.enqueuePayment(to,key,body);
    return row?this.savePayments([row]):false;
  }
  async payTogether(players,key,body){
    const g=this.g,all=new Set(players),own=all.delete(g.s.id);
    if(this.guest||!paymentKey(key)||!paymentBody(body))return false;
    const ids=[...all];
    for(const to of ids){
      const k=key+'/'+to,existing=g.s.outbox[k];
      if(!paymentKey(to)||!paymentKey(k)||existing&&existing.to!==to)return false;
    }
    const rows=ids.map(to=>this.enqueuePayment(to,key+'/'+to,body));
    // The owner's receipt also saves the kitchen. Put every visitor on
    // that same snapshot before allowing the completed ticket to disappear.
    const local=own?this.redeem(key,body):true;
    const remote=rows.length?this.savePayments(rows):true;
    return (await Promise.all([local,remote])).every(Boolean);
  }
  enqueuePayment(to,key,body){
    const g=this.g;
    if(!paymentKey(to)||!paymentKey(key))return null;
    if(!Object.hasOwn(g.s.outbox,key)){
      const entry=g.s.outbox[key]={to,body:clone(body)};
      this.unsavedPayments.set(entry,(g.store?.rev??Infinity)+1);
    }
    const entry=g.s.outbox[key];
    return entry.to===to?{key,entry}:null;
  }
  async savePayments(rows){
    if(!await this.g.save())return false;
    for(const {key,entry} of rows){
      this.unsavedPayments.delete(entry);this.dispatchPayment(key,entry);
    }
    return true;
  }
  dispatchPayment(key,entry){
    const g=this.g;
    if(!this.host||g.store?.stale||g.s.outbox[key]!==entry||!this.members.has(entry.to))return;
    // A later successful autosave may include a failed initial write. Do
    // not allow the periodic retry to get ahead of either durable copy.
    if(this.unsavedPayments.has(entry)){
      if(!(g.store?.durable>=this.unsavedPayments.get(entry)))return;
      this.unsavedPayments.delete(entry);
    }
    this.send({type:'receipt',to:entry.to,key,body:entry.body});
  }
  async redeem(key,body){
    if(!paymentKey(key)||!paymentBody(body)||Math.abs(body.cash||0)>100000)return false;
    const collect=this.collectors.get(body.kind);
    if(collect)return collect(key,body);
    const handler=body.kind?this.grants.get(body.kind):null;
    if(body.kind&&!handler)return false;
    if(body.record&&handler&&!body.cash&&!body.xp&&!body.parts)return this.g.store.reward(key,p=>handler(p,body));
    return this.g.reward(key,body.cash||0,body.name||'Reward',body.xp||0,body.parts,handler?p=>handler(p,body):null);
  }
  frame(){
    const g=this.g,channels={};
    for(const [k,s] of this.channels)if(s.write)channels[k]=s.write();
    const gate=snapshotGate(g.travel.spaces.get('town'));
    return {time:g.s.time,actors:this.roster(),...hinges(g.travel.spaces),garage:gate?.open,lift:gate?.amount,channels};
  }
  sendFrame(){
    const data=this.frame(),scoped=[];
    for(const [key,s] of this.channels)if(s.forPeer&&data.channels[key]!=null)scoped.push([key,s]);
    if(!scoped.length)return this.send({type:'frame',data});
    // Generate each shared simulation once. Before anything leaves the host
    // remove private fields for every recipient except their actual owner.
    for(const to of this.members.keys()){
      if(to===this.g.s.id)continue;
      const channels={...data.channels};
      for(const [key,s] of scoped)channels[key]=s.forPeer(channels[key],to);
      this.send({type:'frame',to,data:{...data,channels}});
    }
  }
  applyFrame(data){
    const g=this.g;this.shared.time=data.time;
    for(const actor of data.actors){
      if(actor.id===g.s.id)continue;
      let current=this.actors.get(actor.id);
      if(!current){current={};this.actors.set(actor.id,current);}
      current.placing=current.rackSlot=current.liftMs=undefined;
      Object.assign(current,actor);
    }
    receiveHinges(g,data);
    const town=g.travel.spaces.get('town');
    if(town?.garageDoor)town.garageDoor.receive({open:data.garage,amount:data.lift});
    else if(town?.garage)town.garage.open=!!data.garage;
    for(const [k,s] of this.channels)if(s.read&&data.channels[k]!==undefined)s.read(data.channels[k]);
  }
  tick(dt){
    if(!this.active)return;
    this.time+=dt;
    if(this.time>.064){
      this.time=0;
      if(this.guest)this.announce();
      else if(this.members.size>1)this.sendFrame();
      const now=performance.now();
      if(this.host)this.seats.tick(now);
      for(const [k,r] of this.pending)if(now-r.at>4200){this.pending.delete(k);this.reply(r,fail('The host has not replied yet'));}
      if(this.host&&now-this.lastGrant>3300){
        this.lastGrant=now;
        for(const [key,entry] of Object.entries(this.g.s.outbox))this.dispatchPayment(key,entry);
      }
    }
  }
  render(dt){
    if(!this.active)return;
    const g=this.g;
    for(const [k,a] of this.actors){
      let rig=this.rigs.get(k);
      const through=actorWindow(g,a),room=through?.dest||g.world;
      if(a.space!==room.id||room.private||!a.look||a.away){if(rig){rig.free();this.rigs.delete(k);}continue;}
      if(through&&rig?.root.parent===room.dynamic&&through.lastRender&&g.elapsed-through.lastRender>.33&&!through.seen)continue;
      let special=null;
      for(const s of this.channels.values())if(s.outfit&&(special=s.outfit(a)))break;
      const key=JSON.stringify(special||a.look)+a.space+'|'+a.name+'|'+this.members.get(k)?.crest;
      if(!rig||rig.key!==key||rig.root.parent!==room.dynamic){
        rig?.free();
        rig=new Person(room.dynamic,special?.body||a.look.body,special?.clothes||a.look.clothes,special?.kind||'town',special?.options);
        this.rigs.set(k,rig);rig.key=key;rig.loc={x:a.x,y:a.y,z:a.z,yaw:a.yaw};rig.arrived=true;
        const sign=crests[this.members.get(k)?.crest];
        rig.name=visitorTag(rig.root,sign,a.name);
      }
      const loc=rig.loc,chair=remoteCushion(rig,a,room,g.elapsed);
      rig.arrived=false;rig.lastPitch=a.pitch;rig.name.position.y=2.062-.35*(chair?.sitFraction||0);
      for(const axis of ['x','y','z'])loc[axis]=Math.abs(loc[axis]-a[axis])>4?a[axis]:damp(loc[axis],a[axis],14,dt);
      loc.yaw=wrap(loc.yaw+wrap(a.yaw-loc.yaw)*clamp(dt*17));
      rig.place(loc);rig.name.rotation.y=Math.atan2(g.camera.position.x-loc.x,g.camera.position.z-loc.z)-rig.root.rotation.y;
      const n=through?dist(through.exit,a)+dist(through,g.p):dist(g.p,a);
      rig.root.visible=n<59&&(n>.42||!through&&Math.abs(g.p.y-a.y)>1.48);rig.name.visible=!through&&n<15&&n>1.89;
      rig.preview=!!through;
      if(rig.held!==a.held){
        rig.silhouette(false);
        if(rig.prop)dispose(rig.prop);rig.prop=rig.lvGear=rig.lift=null;rig.held=a.held;
        if(a.held==='place'||a.held?.startsWith('box:'))rig.prop=heldCarton(rig.rig);
        for(const c of this.channels.values())c.prop?.(rig,a);
      }
      let custom=chair||{};
      if(a.held==='arrange'&&a.placing?.grip)custom.action=.92;
      if(rig.prop?.userData.cartonHands){
        const lift=receiveLift(rig,a,room,dt);
        custom.hands=gripCarton(rig.prop,a,dt,lift,loc);
        Object.assign(custom,liftPose(lift));
      }
      for(const c of this.channels.values()){
        const pose=through?c.previewPose:c.pose;
        if(pose)Object.assign(custom,pose.call(c,a,rig)||{});
      }
      if(custom.pos){
        rig.place(custom.pos,custom.yaw??loc.yaw);
        rig.name.rotation.y=Math.atan2(g.camera.position.x-custom.pos.x,g.camera.position.z-custom.pos.z)-rig.root.rotation.y;
      }
      rig.animate({free:!a.held&&!a.seat&&!chair,t:g.elapsed,walk:a.walk,phase:a.phase,seat:!!a.seat,pitch:a.pitch,wave:a.wave,action:a.reach,duck:a.down||a.duck?1:0,
        hands:rig.prop?[[-.267,1.031,.5],[.267,1.031,.5]]:null,...custom});
      if(!through&&rig.root.visible&&(g.world.id==='survival'||g.activity?.obscures)){
        const obscured=g.activity?.obscures?g.activity.obscures(custom.pos||loc,custom):
          protectSightline(g.activity,g.p,custom.pos||loc,a.down||a.duck);
        rig.silhouette(obscured,dt);
        if(obscured||rig.fade)rig.name.visible=false;
      }else if(rig.fade)rig.silhouette(false);
    }
    if(this.rigs.size>1)spaceTags(g.camera,this.rigs);
  }
  registerBase(){
    const g=this.g;
    this.on('seatLost',key=>{
      if(this.guest&&g.seated?.key===key){g.stand(true);g.tell('Seat no longer available');}
    });
    this.handle('claim',(a,{key})=>{
      const error=this.seats.take(a,key);
      return error?fail(error):success();
    });
    this.handle('release',(a,{key})=>{if(typeof key==='string'&&key.startsWith('seat:'))this.seats.free(a.id,key);});
    this.handle('door',async(a,data)=>{
      const w=await g.travel.space(a.space),d=w?.doors.find(o=>o.id===data.id);
      if(!w||!canOperate(w,d,a))return fail('Move closer to the door');
      if(d.portal&&d.focus.front(a)===false)return fail('Use the front');
      if(d.locked?.(a))return fail('Door locked');
      if(d.open===!!data.open)return success();
      d.set(!!data.open,openSide(d,a),w!==g.world||dist(g.p,d)>14,true);
      this.event('latch',{space:w.id,key:d.id,who:a.id,open:d.open,sign:d.sign});
      return success();
    });
    this.on('lightChange',({id,on})=>{if(typeof on==='boolean')switchLamp(g,id,on);});
    this.handle('lamp',(a,{id})=>{
      const item=g.s.home.items.find(i=>i.id===id);
      if(!lampReachable(g.travel.spaces.get('town'),a,item))return fail('Move closer to the light');
      this.event('lightChange',{id,on:item.on===false});
      g.save();return success();
    });
    this.handle('suggestMove',(a,{item})=>{
      const old=g.s.home.items.find(i=>i.id===item?.id);
      if(!old||old.kind==='carton'||!inRange(a,'town',item,5)||![item.x,item.y,item.z,item.rot].every(Number.isFinite)||
        Math.abs(item.rot)>2*Math.PI||Math.abs(Math.sin(2*item.rot))>.0001||
        item.parent!=null&&typeof item.parent!=='string')return fail('Cannot place this here');
      const next={...old,x:item.x,y:item.y,z:item.z,rot:Math.round(2*item.rot/Math.PI)*Math.PI/2,parent:item.parent};
      const proposal={...g.s.home,items:moveSet(g.s.home.items,old,next)};
      const reason=cabinetWarning(g,proposal)||validateLayout(proposal,houseOccupants(g),g.s.home);if(reason)return fail(reason);
      this.suggest(a,product[old.kind].name,proposal,0);return success();
    });
    this.on('correct',data=>{
      if(!g.activity?.correct?.(data))Object.assign(g.p,data,{vx:0,vz:0});
    });
    this.on('hostAway',value=>{this.waiting=value;g.tell(value?'Host paused · waiting for return':'Host returned');});
  }
  suggest(actor,name,plan,cost,kind='move'){
    const rev=JSON.stringify(this.g.s.home);
    if(this.decisions.some(o=>o.rev===rev&&o.who===actor.id&&JSON.stringify(o.plan)===JSON.stringify(plan)))return;
    this.decisions.push({by:actor.name,who:actor.id,kind,name,cost,plan,rev});
    this.decisions=this.decisions.slice(-6);this.g.tell(actor.name+' suggested an edit · house computer');
  }
  suggestions(p){
    if(!this.host)return;
    for(const s of this.decisions)p.body.append(line(s.name,'Suggested by '+s.by,()=>this.g.builder?.(s),'Review $'+s.cost));
  }
}
export function installParty(g){
  const net=g.net=new Party(g);
  g.systems.push({draw:dt=>net.render(dt),tick:dt=>{
    if(net.guest)return;
    for(const w of g.travel.spaces.values())if(w!==g.world){
      if(net.host)w.garageDoor?.tick(dt);
      for(const d of net.host?w.doors:w.portals)if(d.moving||d.open&&d.auto)d.tick(dt);
    }
  }});
  g.partyHUD=()=>net.active?g.activity?.partyHUD?.()??'<span class="darkpill">'+icon('party')+esc(net.code)+' · '+net.members.size+'/4</span>':'';
  g.radio=()=>{
    const p=g.open('Party radio',{live:true,className:'radio-menu'}),locations=new Map();
    const place=id=>net.location(id);
    const refresh=()=>{
      if(g.panel!==p)return;
      locations.clear();p.body.replaceChildren();p.footer.replaceChildren();
      if(net.active){
        const room=el('div','radio-info'),party=el('div','radio-crew');
        room.append(el('div','roomcode',esc(net.code)),bodyText(net.host?'Share this code with up to three friends on this server.':'Visiting a friend. Purchases for your house wait at home.'));
        p.body.append(room,party);
        for(const [id,member] of net.members){
          const where=place(id);
          const me=id===g.s.id;
          const sign=crests[member.crest];
          const entry=line(member.name+(me?' · You':''),where,net.host&&!me?()=>{
            g.confirm('Remove '+member.name+'?','Their own progress is kept.',()=>{net.send({type:'boot',to:id});g.radio();},'Remove',g.radio,true);
          }:null,id===net.hostId?'Host':'Guest');
          if(sign){
            const badge=el('span','',sign.glyph+' ');
            badge.style.color=sign.color;badge.style.display='inline';badge.setAttribute('aria-label',sign.name);
            entry.querySelector('strong').prepend(badge);
          }
          locations.set(id,entry.querySelector('small'));party.append(entry);
        }
        if(net.host)p.footer.append(button(net.locked?'Unlock':'Lock room',()=>net.send({type:'lock',value:!net.locked}),'','shield'));
        p.footer.append(button(net.guest?'Leave room':'End room',()=>{
          g.confirm(net.guest?'Leave party?':'Close this room?',net.guest?'Your own house and wallet will be kept.':'Everyone will return to solo play.',()=>net.leave(),'Leave',g.radio,true);
        },'danger'),button('Continue',()=>g.close(),'primary'));
      }else{
        const name=el('input');name.value=g.s.name;name.maxLength=18;name.setAttribute('aria-label','Display name');
        const code=el('input');code.placeholder='Room code';code.maxLength=5;code.autocapitalize='characters';code.autocomplete='off';code.setAttribute('aria-label','Room code');
        code.value=net.lastCode||'';code.oninput=()=>{code.value=code.value.toUpperCase().replace(/[^A-Z0-9]/g,'');};
        const submit=join=>{
          if(join&&code.value.length!==5)return g.tell('Enter the five-character code');
          g.s.name=name.value.trim().slice(0,18)||'Rowan';g.save();net.connect(join?code.value:'');
        };
        p.body.append(bodyText('Play together on the same Briar Bay server. A friend will arrive on the porch.'),title('Display name'),name,
          button(net.connecting?'Connecting…':'Host a private room',()=>submit(false),'primary','party'),
          row(code,button('Join',()=>submit(true),'','right')));
        if(net.status)p.body.append(bodyText(net.status));
      }
    };
    // Keep the same buttons under a resting thumb while locations update.
    p.tick=dt=>{
      if(!net.active||(p.wait=(p.wait||0)-dt)>0)return;
      p.wait=.48;
      for(const [id,node] of locations){
        const next=place(id);
        if(next!==node.textContent)node.textContent=next;
      }
    };
    net.refreshUI=refresh;p.cleanup=()=>{net.refreshUI=null;};refresh();
  };
}
