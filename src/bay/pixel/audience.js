import {clone} from '../math.js';
import {advance,decode} from './core.js';

// Only the player in Watch mode needs an extra simulation. A short queue of
// validated controls lets the close-up play at the local frame rate while
// the cabinet's authoritative state keeps receiving six-tick packets.
export class Audience{
  constructor(spec,source){
    this.spec=spec;this.reset(source);
  }
  reset(source){
    this.source=source;this.next=source.t;
    this.display=clone(source);this.queue=[];this.playing=false;
  }
  accept(source,packet){
    if(source!==this.source||packet?.from!==this.next||source.t-this.display.t>30){
      this.reset(source);return;
    }
    for(const [n,a] of packet.runs){
      const u=decode(a);
      for(let j=0;j<n&&this.next<source.t;j++){
        this.queue.push(u);this.next++;
      }
    }
    if(this.next!==source.t)this.reset(source);
  }
  tick(source,sound){
    // Loads, reconnects and resynchronisation can replace a stream in
    // place. Never predict an unconfirmed input, even during a gap.
    if(this.source!==source||this.next!==source.t)this.reset(source);
    const n=this.queue.length;
    if(!n||!this.playing&&n<8&&!source.end)return;
    this.playing=true;
    const count=n>24?4:n>16?2:1;
    for(let j=0;j<count&&this.queue.length;j++){
      const u=this.queue.shift();
      if(!advance(this.spec,this.display,u)){this.reset(source);return;}
      if(sound)for(const [name,volume,pitch] of this.display.sounds)sound.play(name,volume*.46,pitch);
    }
    if(!this.queue.length){
      this.playing=false;
      if(source.end||this.display.t!==source.t)this.reset(source);
    }
  }
}
