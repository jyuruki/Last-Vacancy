import {dist,bearing,wrap,clamp} from './math.js';
import {isGuardian} from './bell-foes.js';
import {roomById} from './bell-routes.js';

// Lock order must not change as the camera turns to face each opponent.
export function nextFocus(queue,locked,visible){
  const ids=visible.map(e=>e.id);
  if(!locked||!queue.includes(locked)){
    queue.splice(0,queue.length,...ids);
    return queue[0]||'';
  }
  for(const id of ids)if(!queue.includes(id))queue.push(id);
  for(let i=queue.indexOf(locked)+1;i<queue.length;i++)if(ids.includes(queue[i]))return queue[i];
  queue.length=0;
  return '';
}
export function targetPriority(p,e){
  const diff=wrap(bearing(p,e)-p.yaw);
  return dist(p,e)+3*Math.abs(diff)+(e.kind==='bellkeeper'&&e.shield?34:0);
}

// The third person camera should also clear the relief, moving water and
// clockwork on the walls. Only constrain a wall when there isn't a doorway.
export function hallLimit(route,room,from,to){
  let cut=1;
  for(const k of ['x','z']){
    const side=k==='x'?'z':'x',sign=Math.sign(to[k]-room[k]);
    const edge=room[k]+sign*((k==='x'?room.w:room.d)*.5-1.916);
    if((to[k]-edge)*sign<=0||(to[k]-from[k])*sign<=0)continue;
    const u=clamp((edge-from[k])/(to[k]-from[k]));
    const cross=from[side]+(to[side]-from[side])*u-room[side];
    if(Math.abs(cross)<3.67&&room.neighbors.some(id=>{
      const n=roomById(route,id);return Math.sign(n[k]-room[k])===sign;
    }))continue;
    cut=Math.min(cut,u);
  }
  return cut;
}
function direction(p,to){
  if(!to||dist(p,to)<1.836)return '';
  const diff=wrap(bearing(p,to)-p.yaw);
  return Math.abs(diff)<.534?' ahead':Math.abs(diff)>2.443?' behind you':diff>0?' on the right':' on the left';
}
// One immediate response, independent of which enemy the player has targeted.
export function guardianHint(mode,room){
  if(room?.kind!=='guardian')return '';
  const v=mode.state,boss=v.foes.find(e=>e.home===room.id&&isGuardian(e.kind)&&e.hp>0);
  if(!boss)return '';
  const s=v.states[room.id]||{},a=boss.attack||{},p=mode.g.p;
  const device=(type,i=0)=>mode.w.devices.get(room.id+'-'+type+'-'+i);
  if(boss.kind==='bellkeeper'){
    if(a.type==='peal'){
      if(s.bellUntil>v.time)return dist(p,room)<2.853?'Sheltered  ·  Stay in the blue ring':'Get under the bell'+direction(p,room);
      if(s.cool>v.time)return 'Bell rising  ·  Evade the peal';
      return 'Pull the rope'+direction(p,device('rope'));
    }
    if(boss.shield){
      let target,n=0;
      for(const e of v.foes)if(e.kind==='choir'&&e.home===room.id&&e.hp>0){
        n++;if(!target||dist(p,e)<dist(p,target))target=e;
      }
      return 'Break the choir'+direction(p,target)+(n?'  ·  '+n+' left':'');
    }
    if(a.type==='hands'&&!a.started)return a.phase===2?'Counterclockwise  ·  Evade':'Clockwise  ·  Evade';
  }
  if(boss.kind==='leviathan'){
    if(s.water){
      const wheel=device('drain',s.shining||0);
      if(wheel&&dist(p,wheel)<2.551)return 'Safe on the grate  ·  Turn the wheel';
      for(let i=0;i<3;i++){
        const spot=device('drain',i);
        if(spot&&dist(spot,p)<2.551)return 'Safe  ·  Lit wheel'+direction(p,wheel);
      }
      return 'Reach a grate  ·  Lit wheel'+direction(p,wheel);
    }
    if(a.type==='flood')return 'Flood rising  ·  Stand on a wheel grate';
    if(a.key==='breach'&&dist(p,a)<a.r+.227)return 'Get outside the red ring';
  }
  if(boss.kind==='executioner'){
    if(boss.stun>0)return 'Staggered  ·  Strike now';
    if(!a.started&&(a.key==='crush'||mode.g.elapsed<mode.notice))return 'Lead it onto a lit plate';
  }
  return '';
}

// Stop the camera in front of anyone between the knight and the shoulder
// view. A charge that carries the camera through a large head obscures both
// the player and their escape route. Test the horizontal capsule first.
export function actorLimit(enemies,from,to){
  const dx=to.x-from.x,dz=to.z-from.z,len2=dx*dx+dz*dz;
  if(len2<.05)return 1;
  let nearest=1;
  for(const e of enemies){
    if(!e.hp||e.kind==='hound')continue;
    const long=e.kind==='leviathan',big=isGuardian(e.kind);
    const x=e.x-from.x+(long?Math.sin(e.yaw)*.558:0);
    const z=e.z-from.z-(long?Math.cos(e.yaw)*.558:0);
    const at=(dx*x+dz*z)/len2;
    if(at<=.001)continue;
    const r=long?1.752:big?1.124:.512;
    const radius=r*r-(x-at*dx)**2-(z-at*dz)**2;
    if(radius<=0)continue;
    const hit=Math.max(0,at-Math.sqrt(radius/len2));
    if(hit>=nearest)continue;
    const y=from.y+(to.y-from.y)*hit-e.y;
    if(y>0&&y<(big?4.192:2.137))nearest=hit;
  }
  return nearest;
}
