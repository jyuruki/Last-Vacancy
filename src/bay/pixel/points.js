import {TOUCH,encode} from './core.js';

const tick=1000/60;
export function enqueue(queue,phase,slot,x,y,offset=0){
  // Keep the last movement per simulation tick, even if a single browser
  // frame spans several ticks. Never coalesce across a lift or a new press.
  if(phase==='move'){
    for(let i=queue.length-1;i>=0;i--){
      const old=queue[i];
      if(old[1]!==slot)continue;
      if(old[0]===TOUCH.move&&Math.round(old[4]/tick)===Math.round(offset/tick))queue.splice(i,1);
      break;
    }
  }
  queue.push([TOUCH[phase],slot,x,y,offset]);
}

export function sampleFrame(state,timed=false){
  const waiting=[];
  if(state.points.length>16||timed&&state.points.length){
    const now=[];
    let pending=0;
    for(const event of state.points){
      // A hardware timestamp may be slightly out of order between fingers.
      // Keep order within a finger, including on fast releases and cancels.
      const mask=1<<event[1];
      if(now.length<16&&!(pending&mask)&&(!timed||event[4]<=tick*.5)){
        now.push(event);continue;
      }
      if(timed)event[4]-=tick;
      pending|=mask;waiting.push(event);
    }
    state.points=now;
  }
  const command=encode(state);
  state.hit=state.up=state.cancel=0;
  state.points=waiting;
  return command;
}
