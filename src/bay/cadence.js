export const stepTime=1/60;
export const frameLimit=o=>o.power?30:o.fps===45?45:o.fps===30?30:60;

// Carry the fractional wait to the next display callback. Starting a new
// period at each draw would turn a 45 fps setting into 30 on a 60 Hz panel.
export class FrameCadence{
  constructor(){this.reset();}
  reset(){
    this.last=null;
    this.due=null;this.previous=null;this.refresh=0;
    this.cap=0;
    this.remainder=0;
  }
  sample(stamp,cap){
    const interval=1000/cap;
    if(this.last===null){
      this.last=this.previous=stamp;this.cap=cap;this.due=stamp+interval;
      return stepTime*1000;
    }
    if(cap!==this.cap){
      this.cap=cap;this.due=this.last+interval;
    }
    const ms=stamp-this.last,gap=stamp-this.previous;
    if(gap<=0)return 0;
    this.previous=stamp;
    if(gap<=35)this.refresh=this.refresh?this.refresh*.86+gap*.14:gap;
    // Choose the display callback nearest the deadline. Waiting for the
    // first later one produces empty simulation frames on 72/90 Hz panels.
    const lead=Math.min(interval*.44,this.refresh*.49);
    if(stamp+lead<this.due||ms<interval*.47)return 0;
    // A long interruption is a fresh phase. Never burst draws to catch up.
    this.due=stamp-this.due>=interval?stamp+interval:this.due+interval;
    this.last=stamp;
    return ms;
  }
  steps(dt){
    // Round to the nearest simulation tick and keep the signed fraction.
    // Tiny jitter at 60 Hz must not alternate zero ticks with double ticks.
    const time=Math.min(5.49*stepTime,this.remainder+dt);
    // The highest limit equals the tick rate. If a short display interval
    // has positive time left, consume one tick and carry that small lead
    // across the next gap, rather than showing the same input twice.
    const count=time<=0?0:Math.min(5,Math.max(1,Math.round(time/stepTime)));
    this.remainder=time-count*stepTime;
    return count;
  }
}
