import {dist,id} from '../math.js';
import {fail,success} from '../net.js';
import {collectResult,byKey,publicKey} from './lineup.js';
import {start,result,replay} from './core.js';
import {cabinetPose,panelTime} from './deck.js';

const snapshot=o=>({key:o.key,token:o.token,who:o.who,whoName:o.whoName,r:o.r});
export class ArcadeFloor{
  constructor(g){
    this.g=g;this.sessions=new Map();this.syncAt=0;this.pending=this.pausedAt=null;this.returns=[];
    const net=g.net;
    net.collect('tide',(key,v)=>collectResult(g.store,key,v));
    net.handle('tideStart',(p,m)=>this.reserve(p,m));
    net.handle('tideInput',(p,m)=>this.accept(p,m));
    net.handle('tideOut',(p,m)=>{
      const o=this.sessions.get(m.key);
      if(o?.who===p.id&&(o.token===m.token||o.provisional&&o.ticket&&m.ticket===o.ticket))this.drop(o);
      return success();
    });
    net.handle('tideRead',(p,m)=>{
      const o=this.sessions.get(m.key);
      return o?success(snapshot(o)):fail('');
    });
    net.on('tideOn',o=>{
      if(!net.guest||o.who===g.s.id)return;
      const existing=this.sessions.get(o.key);
      if(existing?.token===o.token)existing.r=o.r;
      else this.sessions.set(o.key,o);
    });
    net.on('tideOff',m=>{
      if(!net.guest)return;
      const o=this.sessions.get(m.key);
      if(o?.token!==m.token)return;
      this.sessions.delete(m.key);this.lose(o);
    });
    net.on('tideMoves',m=>{
      if(!net.guest)return;
      const o=this.sessions.get(m.key);
      if(!o||o.token!==m.token||o.who===g.s.id||o.r.end)return;
      if(!replay(byKey[o.r.game],o.r,m))this.resync(o);
      else this.watchMoves(o,m);
    });
    net.on('tideResult',m=>{
      if(!net.guest)return;
      const a=g.activity;
      if(a?.session?.token===m.token)a.banked?.(m.outcome);
    });
    net.channel('pixel',{
      // Late joins receive the complete game state once. Subsequent packets
      // contain compressed controls and leave the normal world frames small.
      setup:()=>[...this.sessions.values()].map(snapshot),
      load:(states,initial)=>{
        const keep=initial?null:g.activity?.session;
        this.sessions.clear();
        for(const o of states||[]){
          if(o.token===keep?.token&&o.who!==g.s.id)keep.r=o.r;
          this.sessions.set(o.key,o.token===keep?.token?keep:o);
        }
      },
      leave:k=>{
        if(!net.guest){const o=this.own(k);if(o)this.drop(o);}
      },
      sleep:()=>{
        this.clearRequest();this.returns.length=0;
        if(net.host)this.pausedAt=performance.now();
      },
      closed:wasGuest=>{
        this.clearRequest();this.pausedAt=null;this.returns.length=0;
        if(wasGuest)this.sessions.clear();
        else for(const o of this.sessions.values()){
          if(o.who!==g.s.id)this.drop(o);
          else net.ownership.take(o.key,o.who);
        }
      },
      allows:(a,op)=>!this.own(a.id)||['tideInput','tideOut','tideRead'].includes(op),
      pose:(a,rig)=>{
        if(!this.sessions.size||!rig?.root.visible)return;
        const o=this.own(a.id);
        if(!o||o.provisional)return;
        const m=this.monitor(o.key);
        if(m)return cabinetPose(m,o.r,this.g.travel.spaces.get('town'),panelTime(m,this.g.camera.position,this.g.elapsed));
      }
    });
  }
  monitor(key){
    const w=this.g.travel.spaces.get('town');
    return w?.arcade?.find(m=>m.key===key)||w?.homeStuff?.monitors?.find(m=>m.key===key);
  }
  own(id){for(const o of this.sessions.values())if(o.who===id)return o;}
  near(player,m){
    if(!player||player.space!=='town'||player.away||!m||Math.abs(player.y-m.y)>.91)return false;
    const d=dist(player,m);
    const depth=(player.x-m.x)*Math.sin(m.rot)+(player.z-m.z)*Math.cos(m.rot);
    if(depth<(m.practice?.207:.394)||d>(m.practice?2.47:3.111))return false;
    const w=this.g.travel.spaces.get('town');
    const eye={x:player.x,y:player.y+1.55,z:player.z};
    return w.sight(eye,{x:m.x,y:m.y+1.438,z:m.z},0,m.practice?'item:'+m.id:m.key)>.92;
  }
  canStart(request){
    const {g}=this,n=g.net;
    return request.world===g.world&&request.sheet===g.panel&&!g.activity&&!g.seated&&
      !n.sleeping&&!n.waiting&&request.socket===n.socket&&this.near(n.actor(g.s.id),this.monitor(request.key));
  }
  clearRequest(){
    this.pending?.detach?.();this.pending=null;
  }
  giveBack(data,socket=this.g.net.socket){
    const n=this.g.net;
    if(!n.guest||!n.shared||n.sleeping||socket!==n.socket)return;
    if(n.waiting)this.returns.push({data,socket});
    else n.request('tideOut',data);
  }
  flush(){
    if(!this.g.net.waiting&&this.returns.length)
      for(const {data,socket} of this.returns.splice(0))this.giveBack(data,socket);
  }
  cancel(request){
    if(!request||this.pending!==request)return;
    this.clearRequest();
    this.giveBack({key:request.key,ticket:request.ticket},request.socket);
  }
  requestRound(spec,key,opt,ready){
    const {g}=this,n=g.net;
    if(g.activity||this.pending||n.sleeping)return;
    if(n.guest&&(!n.shared||n.waiting))return g.tell('Waiting for the host');
    this.flush();
    const sheet=g.panel,request={sheet,key,world:g.world,socket:n.socket,ticket:id()};
    if(!this.canStart(request))return g.tell('Stand in front of the cabinet');
    this.pending=request;
    if(sheet&&n.guest){
      const previous=sheet.cleanup;
      const close=()=>{this.cancel(request);previous?.();};
      sheet.cleanup=close;
      request.detach=()=>{if(sheet.cleanup===close)sheet.cleanup=previous;};
    }
    n.request('tideStart',{key,opt,game:spec.id,ticket:request.ticket},answer=>{
      const current=this.pending===request;
      if(current)this.clearRequest();
      const o=n.guest?answer:this.sessions.get(key);
      if(!o||!answer?.token||o.token!==answer.token||o.key!==key||o.who!==g.s.id)return;
      if(!current||!this.canStart(request)){
        if(n.guest)this.giveBack({key,token:o.token},request.socket);
        else if(this.sessions.get(key)===o)this.drop(o);
        return;
      }
      if(n.guest)this.sessions.set(key,o);
      ready(o);n.announce();
    },reason=>{
      if(this.pending!==request)return;
      this.cancel(request);if(reason)g.tell(reason);
    });
  }
  resumeClock(now){
    if(this.pausedAt==null||this.g.net.sleeping)return;
    const gap=Math.max(0,now-this.pausedAt);
    for(const o of this.sessions.values()){
      o.created+=gap;o.last+=gap;
    }
    this.pausedAt=null;
  }
  reserve(actor,{key,game,opt,ticket}){
    const m=this.monitor(key),net=this.g.net;
    const spec=Object.hasOwn(byKey,game)?byKey[game]:null;
    if(!m||!spec||!m.practice&&key!==publicKey(spec))return fail('Choose a cabinet in the room');
    if(actor.seat||actor.down||actor.held||!this.near(actor,m))return fail('Stand in front of the controls');
    if(ticket!=null&&(typeof ticket!=='string'||ticket.length>64))return fail('Choose a cabinet');
    if(this.own(actor.id)||this.sessions.has(key)||!net.ownership.take(key,actor.id))return fail('Cabinet in use');
    const seed=Math.floor(Math.random()*4294967296),now=performance.now();
    this.resumeClock(now);
    const o={token:id(),key,ticket,provisional:actor.id!==this.g.s.id,who:actor.id,whoName:actor.name||'Player',created:now,last:now,
      r:start(spec,seed,opt,!!m.practice)};
    this.sessions.set(key,o);
    if(!o.provisional)net.event('tideOn',snapshot(o));
    return success(snapshot(o));
  }
  accept(actor,packet){
    const o=this.sessions.get(packet.key);
    if(!o||o.token!==packet.token||o.who!==actor.id||o.r.end)return fail('That round has ended');
    if(!this.near(actor,this.monitor(o.key))){this.drop(o);return fail('Cabinet out of reach');}
    const now=performance.now();this.resumeClock(now);
    // Simulate only the next ticks, bounded by elapsed wall time. A packet
    // never supplies a score, win flag, target position or payout.
    const limit=Math.floor((now-o.created)*.0603)+35;
    if(!replay(byKey[o.r.game],o.r,packet,limit))return fail('Round input fell out of sync');
    o.last=now;
    // The first verified input commits a guest seat. Until then, cancelling
    // the picker can give it back even if the start reply is still in flight.
    const joining=o.provisional;o.provisional=false;
    if(joining)this.g.net.event('tideOn',snapshot(o));
    this.broadcast(o,joining?null:{key:o.key,token:o.token,from:packet.from,runs:packet.runs});
    return success(o.r.end?o.outcome:null);
  }
  watchMoves(o,packet){
    const a=this.g.activity;
    if(a?.session===o)a.audience?.accept(o.r,packet);
  }
  broadcast(o,packet){
    const net=this.g.net;
    this.watchMoves(o,packet);
    if(net.host&&packet)net.event('tideMoves',packet);
    if(!o.r.end||o.outcome)return;
    const outcome=o.outcome=result(byKey[o.r.game],o.r);
    o.last=performance.now();
    net.pay(o.who,'tide-'+o.token,{kind:'tide',record:true,name:byKey[o.r.game].name,...outcome});
    if(o.who===this.g.s.id)this.g.activity?.banked?.(outcome);
    else net.event('tideResult',{token:o.token,outcome},o.who);
  }
  transmit(o,packet){
    const {g}=this;
    if(!g.net.guest){
      if(this.sessions.get(o.key)===o){
        o.last=performance.now();this.broadcast(o,packet);
      }
      return;
    }
    if(g.net.waiting)return;
    g.net.request('tideInput',packet,value=>{
      if(value&&g.activity?.session?.token===o.token)g.activity.banked?.(value);
    },reason=>{
      if(g.activity?.session?.token!==o.token||g.activity?.award)return;
      g.endActivity();g.tell(reason||'Cabinet disconnected');
    });
  }
  resync(o){
    const now=performance.now();if(now<this.syncAt)return;
    this.syncAt=now+336;
    this.g.net.request('tideRead',{key:o.key},next=>{
      if(!next||next.token!==o.token||next.r.t<o.r.t||this.sessions.get(o.key)!==o)return;
      o.r=next.r;
    },()=>{});
  }
  drop(o){
    if(this.sessions.get(o.key)!==o)return;
    const net=this.g.net;
    this.sessions.delete(o.key);net.ownership.release(o.key,o.who);
    if(net.host)net.event('tideOff',{key:o.key,token:o.token});
    this.lose(o);
  }
  lose(o){
    const g=this.g;
    if(g.activity?.session?.token===o.token&&!g.activity.ending){
      g.close();g.endActivity();g.tell(o.r.end?'Round finished':'Cabinet released');
    }
  }
  release(o){
    if(this.sessions.get(o.key)?.token!==o.token)return;
    const net=this.g.net;
    if(net.guest){this.sessions.delete(o.key);this.giveBack({key:o.key,token:o.token});}
    else this.drop(o);
  }
  tick(){
    const {g}=this;
    if(this.pending&&!this.canStart(this.pending))this.cancel(this.pending);
    this.flush();
    if(g.net.guest||g.net.sleeping)return;
    const now=performance.now();this.resumeClock(now);
    if(!this.sessions.size)return;
    for(const o of this.sessions.values()){
      if(!this.monitor(o.key)||o.who!==g.s.id&&now-o.last>(o.provisional?4580:o.outcome?31000:12500)){this.drop(o);continue;}
      if(o.who===g.s.id&&g.activity?.session?.token!==o.token&&now-o.last>2600)this.drop(o);
    }
  }
}
