import { AUDIO } from './assets-manifest.js';
export class Sound {
 constructor(settings){this.settings=settings;this.buffers=new Map();this.pending=new Map();this.voices=0;this.ctx=null;this.ambient=null;}
 async unlock(){if(!this.ctx){const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)return;this.ctx=new C();this.master=this.ctx.createGain();this.master.gain.value=this.settings.sound;this.master.connect(this.ctx.destination);}if(this.ctx.state==='suspended')await this.ctx.resume();}
 setVolume(v){this.settings.sound=v;if(this.master)this.master.gain.value=v;}
 async buffer(key){if(!this.ctx)return null;const file=typeof AUDIO[key]==='string'?AUDIO[key]:AUDIO[key]?.url;if(!file)return null;if(this.buffers.has(file))return this.buffers.get(file);if(!this.pending.has(file))this.pending.set(file,fetch(file).then(r=>{if(!r.ok)throw Error('audio');return r.arrayBuffer();}).then(b=>this.ctx.decodeAudioData(b)).then(b=>{this.buffers.set(file,b);return b;}).catch(()=>null));return this.pending.get(file);}
 async play(key,volume=1,rate=1){if(!this.ctx||this.voices>22)return;const b=await this.buffer(key);if(!b||this.ctx.state!=='running')return;const s=this.ctx.createBufferSource(),g=this.ctx.createGain();s.buffer=b;s.playbackRate.value=rate;g.gain.value=volume;s.connect(g);g.connect(this.master);this.voices++;s.onended=()=>{this.voices--;s.disconnect();g.disconnect();};s.start();}
 async ambience(key){if(this.ambient){this.ambient.stop();this.ambient=null;}const b=await this.buffer(key);if(!b||!this.ctx)return;const s=this.ctx.createBufferSource(),g=this.ctx.createGain();s.buffer=b;s.loop=true;g.gain.value=this.settings.music??.2;s.connect(g);g.connect(this.master);s.start();this.ambient=s;this.ambientGain=g;}
 pause(){this.ctx?.suspend();}
 resume(){this.ctx?.resume();}
}
