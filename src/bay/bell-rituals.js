import {dist,bearing,rng,shuffled,within,TAU} from './math.js';
import {roomById,rituals} from './bell-routes.js';
import {releaseAt} from './bell-latch.js';
import {flank} from './bell-pursuit.js';
import {startAction} from './bell-fight.js';

const yes=data=>({ok:true,data});
const no=reason=>({ok:false,reason});
export const bars=q=>shuffled([1,2,3],rng(q.seed+'/bars'));
export const crystalPositions=[0,1,2,3];
export const prismGoal=(q,i)=>1+(q.seed+i)%3;
export const clockHeat=t=>.5-.5*Math.cos((t%2.913)*TAU/2.913);
export const heatOK=t=>clockHeat(t)>.73;
export const grateHot=(t,j)=>((t+j*1.342)%3.994)<1.367;
export const jetOpen=(t,i)=>((t+.957*i)%4.931)<1.279;
export const grateOffsets=[-2.93,0,2.932];

export function routeFixtures(r){
  const map=new Map();
  for(const q of r.layout.rooms){
    function at(type,dx,dz,index=0,angle=0,reach=2.77){
      const id=q.id+'-'+type+'-'+index;
      map.set(id,{id,type,room:q.id,x:q.x+dx,y:q.y,z:q.z+dz,index,angle,reach});
    }
    if(q.kind==='entry')at('exit',0,q.d/2-.511,0,Math.PI);
    if(['rest','entry'].includes(q.kind))at('font',-3.417,-2.427);
    if(q.kind==='treasury')at('cache',0,-1.853);
    if(q.kind==='sluice')for(let i=0;i<3;i++)at('wheel',(i-1)*5.42,-3.779,i);
    if(q.kind==='prism'){
      for(let i=0;i<2;i++)at('mirror',i?4.047:-4.047,1.794,i);
      at('crystal',0,-4.421);
    }
    if(q.kind==='escort'){at('soul',-2.549,6.441);at('light',2.19,-6.617);}
    if(q.kind==='anvil')at('anvil',0,-1.262);
    if(q.kind==='ladle'){at('pot',-3.418,6.449);at('mould',3.131,-6.82);}
    if(q.kind==='hammer')at('hammer',1.072,.142);
    if(q.kind==='chimes')for(let i=0;i<3;i++)at('chime',(i-1)*4.273,-2.262,i);
    if(q.kind==='guardian'){
      if(r.key==='quay')for(let i=0;i<3;i++){
        const ang=i*TAU/3;
        at('drain',Math.sin(ang)*7.825,Math.cos(ang)*7.825,i,ang+Math.PI,3.067);
      }
      if(r.key==='ward')for(let i=0;i<3;i++){
        const ang=i*TAU/3;
        at('plate',Math.sin(ang)*5.437,Math.cos(ang)*5.437,i);
      }
      if(r.key==='spire')at('rope',1.781,.329,0,0,3.67);
    }
    // A partially hidden cache in a side chapel or alley is per visitor.
    if(['hunt','combat','ambush','lock'].includes(q.kind)&&q.style%2===0){
      // The wide octagonal pier and its brazier extend further into the
      // room. Keep the same side and claim id, but leave room to kneel.
      const inset=q.shape==='octagon'?3.841:2.217;
      at('find',q.w*.5-inset,(q.d*.5-2.139)*(q.style===2?1:-1));
    }
  }
  return map;
}
export function opLabel(o,q,r,state,t,h){
  const solved=r.solved[q.kind]||{},i=o.index;
  switch(o.type){
    case 'exit':return r.key==='spire'?'Return to the square':'Return to the market';
    case 'font':return 'Rest at the font';
    case 'cache':return 'Open reliquary';
    case 'find':return 'Reach for the glint';
    case 'wheel':return jetOpen(t,i)?'Spray · Wait':((solved.turns?.[i]||0)>=2?'Secured':'Turn wheel  ·  '+(solved.turns?.[i]||0)+'/2');
    case 'mirror':return 'Turn mirror  ·  '+((solved.mirrors?.[i]||0)*90)+'°';
    case 'crystal':return 'Read the prism';
    case 'soul':return state.soul?'Gather the soul':'Wake the soul';
    case 'light':return 'Light the sanctuary';
    case 'anvil':return heatOK(t)?'Strike now':'Wait for white heat';
    case 'pot':return h?.carry?'Ladle in hand':'Take brass';
    case 'mould':return h?.carry?'Pour brass':'Cold mould';
    case 'hammer':return state.dropped?'Clear the ring':'Release hammer';
    case 'chime':return 'Ring  '+('Ⅰ'.repeat(bars(q)[i]));
    case 'drain':return !state.water?'Water is low':i===(state.shining||0)?'Drain the chamber':'Find the lit wheel';
    case 'plate':return 'Casting plate';
    case 'rope':return state.bellUntil>t?'Take shelter':'Pull bell rope';
  }
  return '';
}
export function operate(z,h,o){
  const r=z.route,s=z.states[o.room]??={},q=r&&roomById(r,o.room);
  if(h.carry&&o.type!=='mould')return no('Carry the brass to the mould');
  if(o.type==='market'){
    if(!z.city.districts[o.side]?.done)return no('Finish this district first');
    if(z.city.claims[o.id]?.[h.id])return no('This strongbox is empty');
    startAction(h,'take',1.077,releaseAt(o.type),o);return yes();
  }
  if(!q)return no('Out of reach');
  const p=r.solved[q.kind]||{};
  if(rituals[q.kind]&&p.complete)return no('The seal is already open');
  if(o.type==='find'&&r.claimed[o.id]?.[h.id])return no('Already taken');
  if(o.type==='cache'&&r.chests.includes(q.id))return no('Empty reliquary');
  if(o.type==='font'){
    if(!h.safe)return no('Lose your pursuers first');
    startAction(h,'take',.921,.59,o);return yes();
  }
  if(o.type==='exit'){z.io.exit(h);return yes();}
  if(o.type==='wheel'&&(p.turns?.[o.index]||0)>=2)return no('This wheel is locked in place');
  if(o.type==='wheel'&&jetOpen(z.time,o.index))return no('Step out of the spray');
  if(o.type==='anvil'){
    if(!heatOK(z.time)){z.fx('dull',o);return no('Wait for the link to turn white');}
    startAction(h,'strike',.668,.514,o);return yes();
  }
  if(o.type==='crystal'){
    const n=(p.mirrors||[0,0]).filter((v,i)=>v===prismGoal(q,i)).length;
    return no(n+' of 2 beams focused · Turn the two mirrors');
  }
  if(o.type==='light')return no('Walk a lost soul into this light');
  if(o.type==='mould'&&h.carry!==o.room)return no('Lift the ladle on the far side');
  if(o.type==='pot'&&[...z.heroes.values()].some(a=>a.carry===o.room&&!a.p.away))return no('Protect the carrier');
  if(o.type==='hammer'&&s.dropped)return no('Move beyond the ring');
  if(o.type==='plate')return no('Lead the Executioner onto the plate');
  if(o.type==='rope'&&s.cool>z.time)return no('Wait for the bell to lift');
  if(o.type==='drain'&&(!s.water||o.index!==(s.shining||0)))return no(s.water?'Only the shining wheel drains the flood':'No flood to drain');
  if(['cache','find','soul','pot'].includes(o.type))startAction(h,'take',.81,o.type==='cache'?releaseAt(o.type):.552,o);
  else if(['hammer','rope','chime'].includes(o.type))startAction(h,'turn',.654,.431,o);
  else startAction(h,'turn',.839,.522,o);
  return yes();
}
const findObject=(z,q,type,index=0)=>z.devices.get(q.id+'-'+type+'-'+index);
function finish(z,q,p){
  if(p.complete)return;
  p.complete=true;z.fx('solve',q,{name:q.name});z.io.save('ritual');
  z.complete(z.groups.get(q.id));
}
export function completeOperation(z,h,o){
  if(dist(h.p,o.type==='soul'?z.states[o.room]?.soul||o:o)>o.reach+.659)return;
  if(o.type==='market'){z.io.marketChest(h,o);return;}
  const r=z.route,q=roomById(r,o.room),s=z.states[o.room]??={};
  const p=rituals[q.kind]?(r.solved[q.kind]??={}):{};
  const i=o.index;
  if(p.complete)return;
  z.help(o.room,h.id,14);
  z.fx('turn',o,{to:h.id});
  switch(o.type){
    case 'font':
      h.hp=h.stats.hp;h.stamina=h.stats.stamina;h.flasks=h.stats.flasks;h.escaped=false;
      r.checkpoint=q.id;z.fx('heal',o);z.hint(h,'Rested · Checkpoint saved');break;
    case 'find':z.io.find(z,h,o);break;
    case 'cache':
      if(!r.chests.includes(q.id)){r.chests.push(q.id);z.complete(z.groups.get(q.id));}
      break;
    case 'wheel':{
      if(jetOpen(z.time,i)){z.hint(h,'The spray caught the wheel');break;}
      p.turns??=[0,0,0];p.turns[i]=Math.min(2,p.turns[i]+1);
      if(p.turns.every(n=>n>=2))finish(z,q,p);
      break;
    }
    case 'mirror':{
      p.mirrors??=[0,0];p.mirrors[i]=(p.mirrors[i]+1)%4;
      if(p.mirrors.every((n,j)=>n===prismGoal(q,j)))finish(z,q,p);
      else if(p.mirrors[i]===prismGoal(q,i))z.fx('chime',o,{note:1});
      break;
    }
    case 'soul':{
      const loc=s.soul||p.soul||o;
      s.soul={x:loc.x,y:loc.y,z:loc.z,guide:h.id};break;
    }
    case 'anvil':
      p.links=(p.links||0)+1;z.fx('spark',o);
      if(p.links>=3)finish(z,q,p);break;
    case 'pot':
      if(![...z.heroes.values()].some(a=>a.carry===o.room&&!a.p.away))h.carry=o.room;break;
    case 'mould':
      if(h.carry===o.room){h.carry='';z.fx('spark',o);finish(z,q,p);}
      break;
    case 'hammer':
      if(!s.dropped){s.dropped=z.time+1.734;s.puller=h.id;z.fx('warn',o,{key:'hammer'});}break;
    case 'chime':{
      const n=bars(q)[i];p.bars??=0;z.fx('chime',o,{note:n});
      if(n===1+p.bars){p.bars++;if(p.bars>=3)finish(z,q,p);}
      else{p.bars=n===1?1:0;z.hint(h,'Read the gold bars from one to three');}
      break;
    }
    case 'drain':{
      if(!s.water||i!==(s.shining||0))break;
      s.water=0;s.shining=((s.shining||0)+1)%3;
      const boss=z.groups.get(q.id)?.enemies[0];
      if(boss?.hp>0){z.stagger(boss,2.189);z.hit(h,boss,68,18,{flat:true});}
      z.fx('drain',o);break;
    }
    case 'rope':
      if(s.cool>z.time)break;
      s.bellUntil=z.time+5.613;s.cool=s.bellUntil+2.469;s.puller=h.id;z.fx('drop',q);break;
  }
  z.io.save('ritual');
}
function updateSoul(z,q,s,players,dt){
  const orb=s.soul;if(!orb)return;
  // A companion walking past must not steal a procession. If the guide
  // leaves, the nearest live knight can carry on from the current position.
  const near=players.filter(h=>dist(h.p,orb)<4.084);
  const guide=near.find(h=>h.id===orb.guide)||near.sort((a,b)=>dist(a.p,orb)-dist(b.p,orb))[0];
  if(!guide)return;
  orb.guide=guide.id;
  const light=findObject(z,q,'light');
  const target=dist(guide.p,light)<2.34?light:guide.p;
  if(dist(orb,target)>(target===light?.12:.837)){
    const step=z.groups.get(q.id);
    const pilot=step.nav??={r:.184,retarget:0};
    Object.assign(pilot,{x:orb.x,y:orb.y,z:orb.z,retarget:Math.max(0,pilot.retarget-dt)});
    const yaw=flank(z.w,pilot,target,q)??bearing(orb,target);
    z.w.move(orb,Math.sin(yaw)*dt*3.733,-Math.cos(yaw)*dt*3.733,.184,1.2);
  }
  const p=z.route.solved[q.kind]??={};
  if(dist(orb,light)<1.129){
    z.help(q.id,guide.id,10);delete s.soul;finish(z,q,p);
  }else if(!p.soul||dist(orb,p.soul)>1.639&&dist(orb,light)<dist(p.soul,light)){
    p.soul={x:orb.x,y:orb.y,z:orb.z};z.help(q.id,guide.id);z.io.save('soul');
  }
}
function bossRoom(z,g,s,players){
  const q=g.where,boss=g.enemies[0];
  if(!boss||boss.hp<=0)return;
  if(boss.kind==='leviathan'&&s.water&&z.time>s.floodAt){
    for(const h of players){
      // Raised rims next to each wheel remain a safe place to operate.
      if([0,1,2].some(i=>dist(findObject(z,q,'drain',i),h.p)<2.551))continue;
      z.hurt(h,boss,3+3*s.water,'ground');
    }
    s.floodAt=z.time+1.933;
  }else if(boss.kind==='executioner'){
    const cooldown=s.cooldown??=[0,0,0];
    for(let i=0;i<3;i++){
      const plate=findObject(z,q,'plate',i);
      if(cooldown[i]>z.time||dist(plate,boss)>1.703)continue;
      const bait=players.sort((a,b)=>dist(a.p,boss)-dist(b.p,boss))[0];
      if(!bait)continue;
      cooldown[i]=z.time+14.775;z.fx('spark',plate);z.help(q.id,bait.id,16);
      z.stagger(boss,2.741);z.hit(bait,boss,111,0,{flat:true});break;
    }
  }
}
export function updateRituals(z,dt){
  if(!z.route)return;
  const live=z.living();
  for(const g of z.groups.values()){
    const q=g.where,t=z.time;
    if(z.cleared(q.id)||g.away||!rituals[q.kind]&&q.kind!=='guardian')continue;
    const s=z.states[q.id]??={},people=live.filter(h=>within(h.p,q,1.06));
    if(q.kind==='guardian'){bossRoom(z,g,s,people);continue;}
    const p=z.route.solved[q.kind]||{};
    if(p.complete)continue;
    if(q.kind==='escort'){
      if(p.soul&&!s.soul)s.soul={...p.soul};
      updateSoul(z,q,s,people,dt);
    }
    if(q.kind==='sluice')for(let i=0;i<3;i++){
      if(!jetOpen(t,i)||p.turns?.[i]>=2)continue;
      const o=findObject(z,q,'wheel',i);
      for(const h of people){
        if(Math.abs(h.p.x-o.x)>1.127||h.p.z<o.z||h.p.z>o.z+5.09||s[h.id]>t)continue;
        z.hurt(h,o,7,'ground');s[h.id]=t+.917;
      }
    }
    if(q.kind==='ladle')for(const h of people)for(let i=0;i<3;i++){
      if(!grateHot(t,i)||Math.abs(h.p.z-q.z-grateOffsets[i])>.827||s[h.id]>t)continue;
      z.hurt(h,q,h.carry?16:9,'ground');s[h.id]=t+.976;
    }
    if(q.kind==='hammer'&&s.dropped&&t>=s.dropped){
      const puller=z.heroes.get(s.puller),clear=puller&&!puller.down&&dist(q,puller.p)>4.316;
      for(const h of people)if(dist(q,h.p)<4.316)z.hurt(h,q,34,'ground');
      s.dropped=0;z.fx('impact',q,{radius:4.316});
      if(clear)finish(z,q,z.route.solved[q.kind]??={});
      else if(puller)z.hint(puller,'Try again · Evade beyond the red ring');
    }
  }
  for(const h of live)if(h.carry&&z.groupAt(h.p,1)!==h.carry){
    h.carry='';z.hint(h,'Brass returned to the furnace');
  }
  for(const a of z.hazards){
    a.life-=dt;a.delay-=dt;
    if(a.delay<=0){
      a.delay=1.327;for(const h of live)if(dist(h.p,a)<a.r)z.hurt(h,a,a.dmg,'ground');
    }
  }
  if(z.hazards.length)z.hazards=z.hazards.filter(a=>a.life>0);
}
