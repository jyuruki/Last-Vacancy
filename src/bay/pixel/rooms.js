import {dist,id} from '../math.js';
import {fail,success} from '../net.js';
import {bankResult,byKey,publicKey} from './lineup.js';
import {start,result,replay} from './core.js';

const snapshot=o=>({key:o.key,token:o.token,who:o.who,whoName:o.whoName,r:o.r});
export class ArcadeFloor{
  constructor(g){
    this.g=g;this.sessions=new Map();this.syncAt=0;
    const net=g.net;
    net.grant('tide',bankResult);
    net.handle('tideStart',(p,m)=>this.reserve(p,m));
    net.handle('tideInput',(p,m)=>this.accept(p,m));
    net.handle('tideOut',(p,m)=>{
      const o=this.sessions.get(m.key);
      if(o?.who===p.id&&o.token===m.token)this.drop(o);
      return success();
    });
    net.handle('tideRead',(p,m)=>{
      const o=this.sessions.get(m.key);
      return o?success(snapshot(o)):fail('');
    });
    net.on('tideOn',o=>{
      if(net.guest&&o.who!==g.s.id)this.sessions.set(o.key,o);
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
      closed:wasGuest=>{
        if(wasGuest)this.sessions.clear();
        else for(const o of this.sessions.values()){
          if(o.who!==g.s.id)this.drop(o);
          else net.ownership.take(o.key,o.who);
        }
      },
      allows:(a,op)=>!this.own(a.id)||['tideInput','tideOut','tideRead'].includes(op),
      pose:a=>{
        const o=this.own(a.id);
        if(!o)return;
        const z=Math.sin(o.r.t*.187),x=Math.cos(o.r.t*.07);
        const m=this.monitor(o.key);if(!m)return;
        const yaw=-m.rot,d=m.practice?.957:1.156;
        const pos={x:m.x+Math.sin(m.rot)*d,z:m.z+Math.cos(m.rot)*d,y:m.y};
        const at=this.g.travel.spaces.get('town')?.safe(pos)?pos:undefined;
        return {pos:at,yaw,pitch:-.117,walk:0,wave:0,hands:[[-.327+x*.074,1.16,.533],[.322,1.087+z*.036,.524]]};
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
    if(!m.practice&&depth<.394||d>(m.practice?2.47:3.111))return false;
    const w=this.g.travel.spaces.get('town');
    const eye={x:player.x,y:player.y+1.55,z:player.z};
    return w.sight(eye,{x:m.x,y:m.y+1.438,z:m.z},0,m.practice?'item:'+m.id:m.key)>.92;
  }
  reserve(actor,{key,game,opt}){
    const m=this.monitor(key),net=this.g.net;
    const spec=Object.hasOwn(byKey,game)?byKey[game]:null;
    if(!m||!spec||!m.practice&&key!==publicKey(spec))return fail('Choose a cabinet in the room');
    if(actor.seat||!this.near(actor,m))return fail('Step closer to the controls');
    if(this.own(actor.id)||this.sessions.has(key)||!net.ownership.take(key,actor.id))return fail('Cabinet in use');
    const seed=Math.floor(Math.random()*4294967296),now=performance.now();
    const o={token:id(),key,who:actor.id,whoName:actor.name||'Player',created:now,last:now,
      r:start(spec,seed,opt,!!m.practice)};
    this.sessions.set(key,o);net.event('tideOn',snapshot(o));
    return success(snapshot(o));
  }
  accept(actor,packet){
    const o=this.sessions.get(packet.key);
    if(!o||o.token!==packet.token||o.who!==actor.id||o.r.end)return fail('That round has ended');
    if(!this.near(actor,this.monitor(o.key))){this.drop(o);return fail('Cabinet out of reach');}
    const now=performance.now();
    // Simulate only the next ticks, bounded by elapsed wall time. A packet
    // never supplies a score, win flag, target position or payout.
    const limit=Math.floor((now-o.created)*.0603)+35;
    if(!replay(byKey[o.r.game],o.r,packet,limit))return fail('Round input fell out of sync');
    o.last=now;
    this.broadcast(o,{key:o.key,token:o.token,from:packet.from,runs:packet.runs});
    return success(o.r.end?o.outcome:null);
  }
  broadcast(o,packet){
    const net=this.g.net;
    if(net.host)net.event('tideMoves',packet);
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
      if(!next||next.token!==o.token)return;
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
    if(net.guest){this.sessions.delete(o.key);net.request('tideOut',{key:o.key,token:o.token});}
    else this.drop(o);
  }
  tick(){
    const {g}=this;if(!this.sessions.size||g.net.guest)return;
    const now=performance.now();
    for(const o of this.sessions.values()){
      if(!this.monitor(o.key)||o.who!==g.s.id&&now-o.last>(o.outcome?31000:12500)){this.drop(o);continue;}
      if(o.who===g.s.id&&g.activity?.session?.token!==o.token&&now-o.last>2600)this.drop(o);
    }
  }
}
