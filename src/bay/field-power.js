import {Vector3} from 'three';
import {clamp,bearing,range} from './math.js';
import {spendSupply} from './survival-data.js';
import {success,fail} from './net.js';
import {sightline,chest} from './field-forces.js';

import {fieldRules as specs,fieldInterval} from './field-rules.js';
export function fieldButton(m,now){
  const {power,stock}=m.t,s=specs[power];
  const free=power==='Overdrive'&&m.infiniteUntil>now;
  const wait=Math.ceil(Math.max(0,(free?m.infiniteUntil:m.fieldAt)-now));
  const n=stock[power]||0;
  return {
    label:wait?wait+'s':s.label+' '+n,
    style:wait||!n?'cool':'charged',
    hint:power+' · '+(free?'Free fire active':!n?'Empty':wait?'Ready in '+wait+'s':s.note)
  };
}

export function useField(run,m){
  const {t,time:now}=m,{power}=t,s=specs[power];
  if(!s||!t.stock[power])return fail('No field charges left');
  if(power==='Overdrive'&&m.infiniteUntil>now)return fail('Free fire already active');
  if(m.fieldAt>now)return fail('Ready in '+Math.ceil(m.fieldAt-now)+'s');
  const p=m.position.clone();p.y+=m.crouching?.638:.861;
  const freeze=power==='Cold front',targets=[];
  if(power!=='Overdrive'){
    let resisted=false;
    for(const e of run.director.enemies){
      if(!e.alive||e.convertedUntil>now||e.wakeUntil>now)continue;
      const q=chest(e);
      if(q.distanceToSquared(p)>s.radius*s.radius||!sightline(run,p,q))continue;
      if(freeze&&e.type==='boss'){resisted=true;continue;}
      targets.push({e,q});
    }
    if(!targets.length)return fail(resisted?'Boss resists frost':'No exposed targets within '+s.radius+' m');
  }
  if(!spendSupply(t,power))return fail('No field charges left');
  m.fieldAt=now+fieldInterval;
  const ends=[];
  if(power==='Overdrive'){
    m.infiniteUntil=now+s.time;m.reloadUntil=m.autoReloadAt=0;
  }else{
    for(const {e,q} of targets){
      if(!e.alive)continue;
      if(e.type!=='boss'){
        run.director.stun(e,s.time);
        if(freeze){e.frozenUntil=Math.max(now+s.time,e.frozenUntil);run.director.paintStatus(e);}
      }
      if(!freeze)run.director.damage(e,e.type==='boss'?s.bossHit:s.hit,{attacker:m.id,weaponId:power,point:q});
      ends.push(Math.round((q.x-p.x)*100),Math.round((q.y-p.y)*100),Math.round((q.z-p.z)*100));
    }
  }
  run.signal({kind:'field',by:m.id,p,power,ends});
  return success();
}

// Never charge or simulate a second hit on the observer. Use the contact
// positions in the event, even if the next pose packet has already moved.
export function showField(run,{by,p,power,ends}){
  const {g,fx}=run,mine=by===run.myId,s=specs[power];
  const dist=range(g.p,p);
  if(!s||dist>52)return;
  if(mine){
    run.extra=false;g.refresh=0;
    g.sound.vibrate(power==='Live wire'?32:17);
    g.ui.flash(power==='Cold front'?'#94eaff':'#fdd77a',.125,213);
    g.tell(power+(ends.length?' · '+ends.length/3+' hit':' · 12s'),1.22);
    if(power==='Live wire'){run.critical=false;run.hitUntil=run.time+.175;}
  }
  const pan=mine?0:Math.sin(bearing(g.p,p)-g.p.yaw);
  g.sound.play(s.sound,.77*clamp(6/Math.max(1,dist)),power==='Cold front'?.74:1,pan);
  const q=new Vector3();
  for(let i=0;i<ends.length&&i<(g.opt.power?36:78);i+=3){
    q.set(ends[i],ends[i+1],ends[i+2]).multiplyScalar(.01).add(p);
    fx.beam(p,q,s.tone,.213,.031);
  }
  fx.ring(p,s.tone,s.radius,.391);
}
