import test from 'node:test';
import assert from 'node:assert/strict';
import {openingAir,roomAir,doorNoise} from '../src/bay/door-audio.js';
import {AudioBay} from '../src/bay/sound.js';

const door={id:'dream',x:-3,y:0,z:-3,sign:1,dir:0,t:1,width:1.82,preview:true,ready:true,portal:'motel'};
const ear={x:0,y:0,z:0,yaw:0,eye:1.59};
const right={x:1,z:0};
function audioFixture(){
  const g={world:{id:'foyer',portals:[door]},elapsed:12,p:ear,opt:{effects:.6,ambience:.4,audio:{}}};
  const s=g.sound=new AudioBay(g);
  const params=()=>({value:0,writes:0,setTargetAtTime(v){this.value=v;this.writes++;}});
  const node=()=>({connect:n=>n,disconnect(){this.off=true;},start(){},stop(t){this.until=t;this.onended?.();}});
  s.old.ctx={currentTime:1,createGain:()=>({...node(),gain:params()}),createStereoPanner:()=>({...node(),pan:params()}),
    createOscillator:()=>({...node(),frequency:params()}),createBufferSource:node,createBiquadFilter:()=>({...node(),frequency:params()})};
  s.noise={};
  return {s,g};
}

test('room tone leaks through only the visible side of an open doorway and turns with the listener',()=>{
  const air=(p,opts)=>openingAir({...door,...opts},p,right,1.37);
  const first=air(ear);assert.ok(first.vol>.001&&first.pan<-.62);
  assert.equal(openingAir(door,ear,{x:-1,z:0},1.37).pan,-first.pan);
  for(const opts of [{t:0},{ready:false},{preview:false},{portal:'other'}])assert.equal(air(ear,opts),undefined);
  assert.equal(air({...ear,z:-4}),undefined);
  assert.ok(air(ear,{t:.38}).vol<first.vol);
  assert.ok(air({...ear,x:-3,z:-2}).vol>first.vol);
  assert.ok(air(ear,{portal:'bell'}).hz>first.hz);
});
test('a wall damps the opening and a local ambience override stays independent of music and effects',()=>{
  const {s,g}=audioFixture();
  roomAir(g);const slot=s.continuous.get('through/dream'),gain=slot.gain;
  assert.ok(gain>0&&slot.stereo.pan.value<0&&slot.noisy&&s.continuous.size===4);
  g.world={id:'town',portals:[door],sight:()=>.441};roomAir(g);
  assert.ok(slot.gain<gain*.2);
  g.opt.audio.town={ambience:0,music:1,effects:1};s.remix();assert.equal(slot.gain,0);
  g.opt.audio.town.ambience=.72;s.remix();assert.ok(slot.gain>0);
  const log=[];g.sound.play=(...args)=>log.push(args);
  doorNoise(g,door,'latch');assert.ok(log[0][3]<0);
  doorNoise(g,{...door,z:-44},'bolt');assert.equal(log.length,1);
});
test('steady loops do not keep scheduling parameters, silent loops disconnect and a world change stops every layer',()=>{
  const {g,s}=audioFixture();
  roomAir(g);s.hum('motor',180,.8);
  const o=s.continuous.get('motor');
  for(let i=0;i<300;i++)s.hum('motor',180,.8);
  assert.equal(o.bus.gain.writes,1);
  s.hum('motor',120,0);s.ctx.currentTime+=.6;s.prune();assert.ok(!o.source.off);
  s.ctx.currentTime+=.2;s.prune();assert.ok(o.source.off&&o.filter.off&&o.bus.off);
  const all=[...s.continuous.values()];s.muteLoops();assert.equal(s.continuous.size,0);
  assert.ok(all.every(x=>x.source.off&&(!x.stereo||x.stereo.off)));
  for(let i=0;i<30;i++)s.hum('air-'+i,180,.1,true);
  assert.ok(s.continuous.size<=12);
});

test('sample playback respects pan, disconnects after a shot and caps voices after a shared decode',async()=>{
  const {s}=audioFixture(),c=s.ctx,players=[],pan=[],source=c.createBufferSource,panner=c.createStereoPanner;
  c.state='running';s.old.master=c.createGain();s.old.buffer=async()=>({});
  c.createBufferSource=()=>{const a={...source(),playbackRate:{}};players.push(a);return a;};
  c.createStereoPanner=()=>{const a=panner();pan.push(a);return a;};
  s.play('NukeBoom',.53,.87,-.6);await Promise.resolve();
  assert.equal(players[0].playbackRate.value,.87);assert.equal(pan[0].pan.value,-.6);
  players[0].onended();assert.ok(players[0].off&&pan[0].off);assert.equal(s.old.voices,0);
  await s.old.play('NukeBoom',.6,1,3);assert.equal(pan[1].pan.value,1);
  c.createStereoPanner=null;
  await Promise.all(Array.from({length:60},()=>s.old.play('NukeBoom',.6,1,.71)));
  assert.equal(s.old.voices,23);assert.equal(pan.length,2);
  for(const a of players.slice(1))a.onended();
  assert.equal(s.old.voices,0);
});
