import {clamp} from './math.js';

const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export function strikeTiming(type){
  return type==='line'?.182:type==='arc'?.237:type==='circle'?.261:.164;
}

// Learn the follow-through from the host's last action time. The simulation
// can end the attack on a parry before the next rendered frame.
export function attackMotion(){
  let last=null,stamp=0;
  return (action,now,stun=0)=>{
    if(action){last=action;stamp=now;}
    if(!last)return null;
    const past=last.t-last.wind+(now-stamp),type=last.type;
    const span=strikeTiming(type),heavy=last.key==='cleave'||last.key==='slam'||last.key==='forge';
    const end=Math.min(.631,last.live+.312);
    if(!action&&(past<-.112||past>end||stun>0&&past>.241)){last=null;return null;}
    const approach=smooth((past+last.wind)/Math.max(.14,last.wind-span));
    const contact=smooth(1+past/span),cross=smooth((past-.035)/.177);
    const returnAt=type==='line'?Math.min(last.live,.35):.138;
    const back=stun>0?smooth((past+.012)/.227):smooth((past-returnAt)/Math.max(.12,end-returnAt));
    return {type,key:last.key,heavy,lift:approach*(1-contact),drive:contact*(1-back),sweep:cross*(1-back),back};
  };
}
