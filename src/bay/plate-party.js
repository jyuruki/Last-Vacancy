import {Ray,Vector3} from 'three';
import {WEAPON_BY_ID} from '../data.js';
import {plateInput,plateExpired,makeRound,plateState} from './plate-round.js';
import {resetRack,tipPlate} from './plate-rack.js';
import {fail,success} from './net.js';
import {poseGear} from './crew-weapons.js';
import {paintFor,finishFor} from './career.js';
import {SIGHTS} from '../sights.js';
import {day} from './save.js';
import {dist} from './math.js';
import {sprintResult,saveSweep,sprintValid} from './plate-best.js';
import {EYE} from './space.js';

const now=()=>performance.now()*.001;
export function plateTool(key,sight,finish){
  return 'lv/'+key+'/'+(SIGHTS.includes(sight)?sight:'Iron')+'/'+paintFor(finish).key;
}
export function redeemPlate(g,key,body){
  const n=body?.day,receipt='plate/'+n;
  if(!Number.isSafeInteger(n)||n<1||key!==receipt&&key!==receipt+'/'+g.s.id)return false;
  return g.reward(receipt,25,'Plate Sprint',24,null,p=>{
    if(body.result?.space==='town')saveSweep(p.stats,body.result);
  });
}

export function installPlates(g){
  const net=g.net,rounds=new Map(),watching=new Map();
  let next=0,pending=false,refresh=0;
  const owned=who=>{
    for(const c of rounds.values())if(c.who===who)return c;
  };
  const local=()=>g.activity?.id==='range'&&g.activity.session?g.activity:null;
  function watch(space){
    if(!net.active)return;
    return net.guest?watching.get(space)?.data:rounds.get(space);
  }
  function close(c,reason){
    if(!c||rounds.get(c.space)!==c)return;
    rounds.delete(c.space);
    const a=net.actors.get(c.who);
    if(a&&a.space===c.space&&a.held===c.tool)Object.assign(a,c.previous,{held:''});
    if(reason)net.event('plateStop',{ticket:c.ticket,reason},c.who);
  }
  function end(ticket,reason){
    if(!ticket||local()?.session.ticket!==ticket)return;
    g.endActivity();if(reason)g.tell(reason,2.1);
  }
  function clear(){
    if(local())g.endActivity();
    for(const c of rounds.values())close(c);
    watching.clear();pending=false;
  }
  net.collect('plate',(key,body)=>redeemPlate(g,key,body));
  net.on('plateStop',({ticket,reason})=>end(ticket,reason));
  net.handle('plateTake',(a,{key,sight,finish})=>{
    const other=rounds.get(a.space);
    if(other)return fail(other.name+' is at the firing line');
    if(owned(a.id))return fail('Finish your other round first');
    const c=makeRound(a,key,++next,now());
    if(!c)return fail('Step up to the range');
    c.tool=plateTool(key,sight,finish);
    rounds.set(c.space,c);
    return success({ticket:c.ticket,turn:c.turn,tool:c.tool});
  });
  net.handle('plateLeave',(a,{ticket})=>{
    const c=owned(a.id);if(c?.ticket===ticket)close(c);
    return success();
  });
  net.handle('platePlay',(a,input)=>{
    const c=owned(a.id);
    if(!c||c.tool!==a.held||!plateInput(c,a,input,now()))return fail('Round interrupted · try again');
    if(!c.clear)return success();
    const result=sprintResult(c.key,c.space,c.t-c.first,c.shots,c.centers.reduce((n,p)=>n+((c.inner>>p.index)&1),0));
    if(c.space==='town'){
      const n=day({time:g.clock()});
      if(c.prize!==n){
        c.prize=n;
        net.pay(a.id,'plate/'+n,{kind:'plate',day:n,name:'Plate Sprint',result});
      }
    }
    return success(result);
  });

  function receive(rows){
    const at=g.elapsed;
    for(const space of watching.keys())if(!rows.some(row=>row.space===space&&row.who!==g.s.id))watching.delete(space);
    for(const row of rows){
      if(row.who===g.s.id)continue;
      const {space,ticket,turn,who,shots,aim,refill}=row;
      let seen=watching.get(space);
      if(!seen||seen.data.ticket!==ticket||seen.data.turn!==turn){
        seen={data:row,lastShot:-1,gesture:[0,-1],fired:shots,heard:shots,miss:row.miss};
        watching.set(space,seen);
      }
      if(shots>seen.fired){seen.fired=shots;seen.lastShot=at;}
      seen.data=row;seen.gesture=[+!!aim,seen.lastShot];
      if(refill>0)seen.gesture.push(2,at+refill,at+refill-WEAPON_BY_ID[row.key].reload);
      seen.playback={time:at,teammates:[{id:who,gesture:seen.gesture}]};
    }
  }
  function pose(a,rig){
    const seen=watching.get(a.space);
    if(!seen||a.id!==seen.data.who||!a.held?.startsWith('lv/'))return;
    seen.playback.time=g.elapsed;return poseGear(rig,a,seen.playback);
  }
  const rows=()=>[...rounds.values()].map(c=>{
    if(c.who===g.s.id)c.aim=!!local()?.ads;
    return plateState(c,now());
  });
  net.channel('plates',{
    write:()=>rounds.size?rows():null,read:data=>receive(data||[]),pose,previewPose:pose,
    intent(){
      const r=local();if(r)return {ticket:r.session.ticket,aim:r.ads};
    },
    anchor(a,next,input){
      const c=owned(a.id);
      if(!c)return false;
      if(a.space!==next.space){close(c);return false;}
      if(input?.ticket===c.ticket&&next.held===c.tool){
        const {x,y,z}=c.line;
        Object.assign(next,{x,y,z,vx:0,vz:0,seat:'',walk:0,duck:false});
        c.aim=!!input.aim;
        return true;
      }
      // Leaving the line can be several metres back to the exact counter
      // where the weapon was borrowed. Accept only that one return.
      if(a.held===c.tool){
        Object.assign(next,c.previous,{held:'',seat:''});close(c);return true;
      }
      return false;
    },
    allows(a,op){
      if(!owned(a.id))return;
      return ['platePlay','plateLeave','release'].includes(op);
    },
    leave:who=>close(owned(who)),closed:clear,sleep:clear
  });
  function release(ticket){
    if(net.active&&!net.sleeping&&!net.waiting)net.request('plateLeave',{ticket},null,()=>{});
  }
  function take(key,ready){
    if(!net.active)return ready(null);
    if(pending)return;
    pending=true;
    const panel=g.panel,w=g.world;
    net.request('plateTake',{key,sight:g.s.sights[key],finish:finishFor(g.s,key)},session=>{
      pending=false;
      if(panel!==g.panel||w!==g.world||g.activity||!net.active)return release(session.ticket);
      ready(session);net.announce();
    },reason=>{pending=false;g.tell(reason);});
  }
  function send(r,act,more){
    if(!r.session)return;
    const {ticket,turn}=r.session;
    net.request('platePlay',{ticket,turn,t:r.time,act,...more},result=>{
      if(!sprintValid(result)||result.key!==r.key)return;
      if(saveSweep(g.s.stats,result))g.save();
      if(r.session.turn===turn)r.checked=true;
    },reason=>end(ticket,reason));
  }

  const ray=new Ray(new Vector3(),new Vector3());
  function follow(r,dt,seen){
    if(!seen){
      if(r.viewer){resetRack(r);r.viewer=null;}
      return;
    }
    if(r.viewer!==seen){resetRack(r);r.viewer=seen;}
    const data=seen.data,sound=data.shots>seen.heard&&dist(g.p,r)<13;
    if(sound)g.sound.play(WEAPON_BY_ID[data.key].shot,.17);
    seen.heard=data.shots;
    if(data.miss>seen.miss&&data.dir){
      ray.origin.set(r.x,r.y+EYE,r.z);ray.direction.fromArray(data.dir);
      r.rack.miss(ray);seen.miss=data.miss;
    }
    for(const c of r.centers)if(data.mask&(1<<c.index)){
      if(!c.hit){
        c.hit=true;
        const inner=data.inner&(1<<c.index);
        c.speed=inner?8.6:6.4;
        if(sound)g.sound.play('rim',.39,inner?1.3:1);
      }
      if(tipPlate(c,dt))r.rack.write(c);
    }
  }
  g.systems.push({tick(dt){
    if(net.host&&rounds.size){
      const t=now();
      for(const c of rounds.values())if(plateExpired(c,t))close(c,'Firing line released');
      if((refresh-=dt)<=0){refresh=.05;receive(rows());}
    }else if(!net.guest&&watching.size)watching.clear();
    if(local()&&net.waiting)end(local().session.ticket,'Host paused · firing line released');
    const r=g.world.range;
    if(r&&g.activity?.id!=='range')follow(r,dt,watching.get(g.world.id));
  }});
  g.plates={take,release,send,watch};
}
