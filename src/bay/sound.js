import {Sound} from '../audio.js';
import {clamp} from './math.js';

// Short resonances and filtered impacts only. Music is left to a cleared soundtrack.
const shapes={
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
    if(this.ctx?.state==='running'&&this.noise)return;
    try{
      await this.old.unlock();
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
    if(!shape){this.old.setVolume(this.volume('effects'));this.old.play(name,vol,pitch);return;}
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
  hum(name,hz,vol,noisy=false){
    const c=this.ctx;if(!c||!this.noise)return;
    let slot=this.continuous.get(name);
    if(!slot&&vol>.0001){
      const source=noisy?c.createBufferSource():c.createOscillator(),bus=c.createGain(),filter=c.createBiquadFilter();
      if(noisy){source.buffer=this.noise;source.loop=true;}else source.type='triangle';
      filter.type='lowpass';filter.frequency.value=hz*2;bus.gain.value=0;
      source.connect(filter).connect(bus).connect(c.destination);source.start();
      slot={source,bus,filter};this.continuous.set(name,slot);
    }
    if(slot){
      if(slot.source.frequency)slot.source.frequency.setTargetAtTime(hz,c.currentTime,.08);
      slot.filter.frequency.setTargetAtTime(hz*2,c.currentTime,.1);
      slot.bus.gain.setTargetAtTime(vol*this.volume(noisy?'ambience':'effects'),c.currentTime,.08);
    }
  }
  muteLoops(){for(const [k] of this.continuous)this.hum(k,50,0);}
  pause(){this.muteLoops();this.old.pause();}
}
