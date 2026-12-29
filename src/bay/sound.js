import {Sound} from '../audio.js';
import {clamp,hash} from './math.js';

// Short resonances and filtered impacts only. Music is left to a cleared soundtrack.
const shapes={
  fuse:[1820,1430,.065,.148,.114],latch:[1264,413,.083,.109,.48],bolt:[673,83,.124,.161,.62],
  door:[145,65,.26,.22,.65], step:[125,48,.098,.11,.84],button:[780,340,.046,.12,.18],coin:[1650,2110,.26,.115,.02],
  water:[610,179,.39,.3,.92],reel:[490,130,.069,.115,.68],nibble:[670,955,.08,.12,.13],bite:[870,2010,.18,.2,.12],
  bounce:[154,52,.17,.32,.34],rim:[1100,840,.31,.165,.04],swish:[1750,370,.32,.24,.98],
  slap:[140,45,.13,.23,.63],slice:[1500,215,.19,.19,.95],hit:[180,25,.18,.3,.74],clank:[1250,860,.4,.19,.17],parry:[2650,1290,.55,.2,.06],
  motor:[133,224,.23,.035,.22],oven:[240,105,.6,.22,.91],drawer:[415,124,.2,.18,.79],
  horn:[332,320,.38,.14,.06],portal:[180,40,.74,.29,.37],pulse:[83,44,.4,.27,.19],
  thud:[120,27,.34,.34,.39],spark:[1005,345,.26,.18,.55],charge:[133,770,.59,.155,.32],
  glass:[1960,914,.42,.155,.24],wave:[549,575,.53,.115,.21],tap:[900,130,.061,.16,.41],
  shot:[129,31,.31,.42,.91],growl:[98,58,.48,.24,.54],siren:[405,630,.47,.16,.12]
};
export class AudioBay{
  constructor(g){this.g=g;this.old=new Sound({sound:g.opt.effects});this.active=new Set();this.continuous=new Map();}
  get ctx(){return this.old.ctx;}
  volume(name){const id=this.g.world?.id;return this.g.opt.audio[id?.startsWith('route:')?'bell':id]?.[name]??this.g.opt[name]??0;}
  async unlock(){
    if(this.g.suspended||this.ctx?.state==='running'&&this.noise)return;
    try{
      if(this.ctx?.state==='interrupted')await this.ctx.resume();
      else await this.old.unlock();
      const c=this.ctx;if(!c||this.noise)return;
      this.noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate);
      const arr=this.noise.getChannelData(0);
      for(let i=0;i<arr.length;i++)arr[i]=2*Math.random()-1;
    }catch{}
  }
  vibrate(ms){if(this.g.opt.haptics&&navigator.userActivation?.hasBeenActive)navigator.vibrate?.(ms);}
  play(name,vol=1,pitch=1,pan=0,category='effects'){
    const c=this.ctx,v=this.volume(category)*vol;
    if(!c||!this.noise||c.state!=='running'||this.active.size>=18||v<.002)return;
    const shape=shapes[name];
    if(!shape){this.old.setVolume(this.volume('effects'));this.old.play(name,vol,pitch,pan);return;}
    const [f1,f2,length,gain,noisy]=shape,at=c.currentTime;
    const bus=c.createGain(),osc=c.createOscillator(),oscGain=c.createGain(),noise=c.createBufferSource(),filter=c.createBiquadFilter(),noiseGain=c.createGain();
    const group={name,bus,osc,noise};this.active.add(group);
    noise.buffer=this.noise;filter.type='lowpass';filter.frequency.value=Math.max(100,f1*3*pitch);
    osc.type=name==='horn'||name==='motor'?'triangle':'sine';
    osc.frequency.setValueAtTime(Math.max(10,f1*pitch),at);osc.frequency.exponentialRampToValueAtTime(Math.max(10,f2*pitch),at+length);
    oscGain.gain.value=1-noisy;noiseGain.gain.value=noisy*2.8;
    bus.gain.setValueAtTime(0,at);bus.gain.linearRampToValueAtTime(gain*v,at+.007);
    bus.gain.exponentialRampToValueAtTime(.0001,at+length);
    osc.connect(oscGain).connect(bus);noise.connect(filter).connect(noiseGain).connect(bus);
    if(c.createStereoPanner&&pan){const p=c.createStereoPanner();p.pan.value=clamp(pan,-1,1);bus.connect(p).connect(c.destination);}
    else bus.connect(c.destination);
    osc.onended=()=>{this.active.delete(group);bus.disconnect();};
    osc.start();noise.start();osc.stop(at+length);noise.stop(at+length);
  }
  stop(name){for(const g of this.active)if(g.name===name)g.bus.gain.setTargetAtTime(.00001,this.ctx.currentTime,.006);}
  hum(name,hz,vol,noisy=false,pan=null){
    const c=this.ctx;if(!c||!this.noise)return;
    const now=c.currentTime,gain=vol*this.volume(noisy?'ambience':'effects');
    let slot=this.continuous.get(name);
    if(!slot&&gain>.0001&&this.continuous.size<12){
      const source=noisy?c.createBufferSource():c.createOscillator(),bus=c.createGain(),filter=c.createBiquadFilter();
      const stereo=pan==null?null:c.createStereoPanner?.();
      if(noisy){source.buffer=this.noise;source.loop=true;}else{source.type='triangle';source.frequency.value=hz;}
      filter.type='lowpass';filter.frequency.value=hz*2;bus.gain.value=0;
      source.connect(filter).connect(bus);
      if(stereo)bus.connect(stereo).connect(c.destination);else bus.connect(c.destination);
      if(noisy)source.start(0,(hash(name)%1700)/1000);else source.start();
      slot={source,bus,filter,stereo,hz,gain:0,at:0,pan:0};this.continuous.set(name,slot);
    }
    if(!slot)return;
    slot.level=vol;slot.noisy=noisy;
    if(gain<=.0001){
      if(!slot.at){slot.at=now+.67;slot.bus.gain.setTargetAtTime(0,now,.062);slot.gain=0;}
      return;
    }
    slot.at=0;
    if(Math.abs(slot.hz-hz)>.23){
      slot.source.frequency?.setTargetAtTime(hz,now,.08);
      slot.filter.frequency.setTargetAtTime(hz*2,now,.1);slot.hz=hz;
    }
    if(Math.abs(slot.gain-gain)>.000055){
      slot.bus.gain.setTargetAtTime(gain,now,.069);slot.gain=gain;
    }
    if(slot.stereo&&Math.abs(slot.pan-pan)>.004){
      slot.pan=clamp(pan,-1,1);slot.stereo.pan.setTargetAtTime(slot.pan,now,.044);
    }
  }
  remix(){
    // The settings sheet can pause simulation while audio keeps running.
    for(const [id,o] of this.continuous)this.hum(id,o.hz,o.level,o.noisy,o.pan);
  }
  prune(all=false,immediate=false){
    const c=this.ctx;if(!c)return;
    const now=c.currentTime;
    for(const [id,o] of this.continuous)if(all||o.at&&o.at<=now){
      this.continuous.delete(id);
      const {bus,filter,stereo,source}=o;
      bus.gain.setTargetAtTime(0,now,.024);
      source.onended=()=>{source.disconnect();bus.disconnect();filter.disconnect();if(stereo)stereo.disconnect();};
      source.stop(now+(immediate?0:.128));
    }
  }
  muteLoops(){this.prune(true);}
  pause(){
    this.prune(true,true);
    for(const q of this.active){
      q.bus.disconnect();q.osc.stop();q.noise.stop();
    }
    this.active.clear();this.old.pause();
  }
}
