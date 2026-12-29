import {clamp} from '../math.js';
import {el,button,bodyText,slider} from '../interface.js';
import {charts} from './charts.js';

const tickDuration=1000/60;
const stamp=t=>Number.isFinite(t)&&Math.abs(t-performance.now())<1700?t:performance.now();
export const bias=v=>clamp(Math.round(v)||0,-150,150);
export function tapBias(seen){
  if(!seen.length)return 0;
  const sorted=seen.slice(-12).sort((a,b)=>a-b);
  const mid=Math.floor(sorted.length/2);
  return bias((sorted[mid]+sorted[Math.floor((sorted.length-1)/2)])/2);
}
// Short, non-pitched metronome clicks. Schedule against audio time instead
// of starting a sample each time the renderer happens to cross a beat.
class Clicks{
  constructor(sound){
    this.sound=sound;this.next=0;this.playing=new Set();
    this.c=sound.ctx||null;
  }
  use(c){
    if(this.c!==c){this.cancel();this.c=c;this.snap=null;}
  }
  pulse(at,accent){
    const c=this.c;
    if(c?.state!=='running'||!this.sound.volume('effects')||at<c.currentTime-.021)return;
    if(!this.snap){
      const buf=c.createBuffer(1,Math.ceil(c.sampleRate*.039),c.sampleRate),v=buf.getChannelData(0);
      let seed=88,old=0;
      for(let i=0;i<v.length;i++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const noise=seed/2147483648-1;
        v[i]=(noise-old*.69)*Math.exp(-i/c.sampleRate*166)*.773;old=noise;
      }
      this.snap=buf;
    }
    const src=c.createBufferSource(),gain=c.createGain();
    src.buffer=this.snap;
    gain.gain.value=(accent?.746:.407)*this.sound.volume('effects');
    src.connect(gain);gain.connect(c.destination);
    src.onended=()=>{this.playing.delete(src);src.disconnect();gain.disconnect();};
    this.playing.add(src);src.start(Math.max(at,c.currentTime+.001));
  }
  start(beatAt,period,from=0){
    this.cancel();this.period=period;this.origin=beatAt;this.next=Math.ceil(from);
  }
  ahead(){
    const c=this.c;
    if(!c||c.state!=='running')return;
    const edge=c.currentTime+.255;
    while(this.origin+this.next*this.period<edge){
      this.pulse(this.origin+this.next*this.period,this.next%4===0);this.next++;
    }
  }
  cancel(){
    for(const src of this.playing){try{src.stop();}catch{}}
    this.playing.clear();
  }
}
export class RhythmClock{
  constructor(player){
    this.player=player;
    const g=player.g;
    this.chart=charts[player.r.opt[0]];
    this.sound=g.sound;this.clicks=new Clicks(this.sound);
    this.adjust=bias(g.opt.calibration);
    this.rebase(true);
  }
  raw(){return this.context?this.context.currentTime*1000:performance.now();}
  now(){return this.raw()-this.epoch-this.adjust;}
  rebase(first=false){
    const c=this.sound.ctx;
    this.context=c?.state==='running'?c:null;
    this.clicks.use(this.context);
    const position=this.player.r.t*tickDuration;
    this.epoch=this.raw()-position+Math.max(16,first?170:83)-this.adjust;
    this.clicks.start(this.epoch/1000,this.chart.beat/1000,position/this.chart.beat);
    this.backing(position);
    this.paused=false;
    this.clicks.ahead();
  }
  backing(position){
    // Only an explicitly supplied local AudioBuffer is eligible for this hook.
    this.track?.stop();this.track=null;
    const c=this.context,buffer=this.player.g.arcadeAudio?.[this.chart.name];
    if(!c||!buffer||!Number.isFinite(buffer.duration))return;
    const src=c.createBufferSource(),gain=c.createGain();
    const first=this.chart.beat*4,offset=Math.max(0,(position-first)/1000);
    if(offset>=buffer.duration)return;
    src.buffer=buffer;gain.gain.value=this.sound.volume('music');
    src.connect(gain);gain.connect(c.destination);src.onended=()=>{src.disconnect();gain.disconnect();};
    this.track=src;src.start(Math.max(c.currentTime,(this.epoch+Math.max(first,position))/1000),offset);
  }
  due(r){
    const c=this.sound.ctx;
    if(this.paused||this.context!==(c?.state==='running'?c:null))this.rebase();
    this.clicks.ahead();
    const gap=Math.floor(this.now()/tickDuration)-r.t;
    // Large time jumps mean a device was suspended without a visibility event.
    // Re-cue at the saved transport position rather than skipping a phrase.
    if(gap>36||gap< -30){this.rebase();return 0;}
    return clamp(gap,0,16);
  }
  offset(at){
    // Input time relative to the first unpublished simulation tick. This
    // preserves placement between frames on 30 Hz and high refresh panels.
    const lead=this.now()-(this.player.r.t+1)*tickDuration;
    // Match due() when a wake-up causes a new transport origin.
    if(lead>=36*tickDuration||lead< -31*tickDuration)return 0;
    return lead+Math.min(0,stamp(at)-performance.now());
  }
  step(r){if(r.end)this.pause();}
  pause(){
    this.clicks.cancel();this.paused=true;this.track?.stop();this.track=null;
  }
  resume(){if(this.paused&&!this.player.r.end)this.rebase();}
  dispose(){this.pause();}
}

export function calibration(g,back){
  const p=g.open('Tap calibration',{label:'Crossfade',back,className:'pixel-timing'});
  let seen=[],last=-1,manual=bias(g.opt.calibration),ctx;
  const clicks=new Clicks(g.sound),box=el('div','timing-pad');
  const key=el('button','timing-key','Tap'),meter=el('div','timing-meter');
  const copy=bodyText('Tap in time with eight clicks. Keep going to refine the offset.');
  key.type='button';
  box.append(key,meter);
  const detail=el('span','timing-detail');
  let origin;
  const raw=()=>ctx?ctx.currentTime*1000:performance.now();
  const sync=()=>{
    ctx=g.sound.ctx?.state==='running'?g.sound.ctx:null;
    clicks.use(ctx);origin=raw()+412;last=-1;
    clicks.start(origin/1000,.5);clicks.ahead();
  };
  sync();
  const set=()=>{
    const v=seen.length>=4?tapBias(seen):manual;
    detail.textContent=(seen.length?Math.min(8,seen.length)+' / 8   ·   ':'')+(v>0?'+':'')+v+' ms'+(seen.length>=8?'   ✓':'');
    key.textContent=seen.length>=8?'Refine':'Tap';
  };
  p.tick=()=>{
    if(ctx!==(g.sound.ctx?.state==='running'?g.sound.ctx:null))sync();
    clicks.ahead();
    const t=raw()-origin,k=Math.max(0,1-(t%500)/146);
    meter.style.transform='scaleX('+(t>=0?k:0)+')';
    key.classList.toggle('tick',t>=0&&k>.32);
  };
  const sample=at=>{
    const t=raw()-origin+(stamp(at)-performance.now());
    const i=Math.round(t/500);
    if(i<0||i===last||Math.abs(t-i*500)>211)return;
    last=i;seen.push(t-i*500);if(seen.length>16)seen.shift();set();
    g.sound.vibrate(5);
  };
  key.onpointerdown=e=>{e.preventDefault();sample(e.timeStamp);};
  p.key=(e,down)=>{
    if(e.code!=='Space')return false;
    if(down)sample(e.timeStamp);return true;
  };
  set();
  const adjust=slider('Manual ms',manual,-150,150,5,n=>{seen=[];manual=bias(n);set();});
  p.body.append(copy,box,detail,adjust);
  p.footer.append(button('Reset',()=>{seen=[];manual=0;sync();set();adjust.querySelector('input').value='0';adjust.querySelector('b').textContent='0';}),
    button('Save',()=>{
      g.opt.calibration=seen.length>=4?tapBias(seen):manual;
      g.store.options();g.back();
    },'primary','check'));
  p.suspend=()=>{clicks.cancel();ctx=null;};
  p.cleanup=()=>clicks.cancel();
}
