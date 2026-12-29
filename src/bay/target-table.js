import {clamp,dist} from './math.js';
import {fieldPowers} from './kit-state.js';
import {fieldRules,fieldInterval} from './field-rules.js';

// The model uses survival metres inside a shallow physical table. Keep the
// solid scenery and the sight test on the same set of rectangles.
export const scale=.068,deckHeight=.899;
export const tableWalls=[
 {x:-6,z:.414,w:1.39,d:5.55},
 {x:6,z:-1.83,w:1.39,d:5.11}
];
export const tracks=[
 {x:-11,z:-3.76,amp:2.21},{x:-1.84,z:-2.336,amp:2.26},
 {x:10.89,z:-3.2,amp:2.41},{x:11.423,z:3.782,amp:2.503},
 {x:3.27,z:3.321,amp:1.22,boss:true},{x:-8.3,z:5.12,amp:2.323}
];
export function tableClear(a,b,pad=0){
 for(const wall of tableWalls){
   let low=0,high=1;
   for(const k of ['x','z']){
     const r=(k==='x'?wall.w:wall.d)*.5+pad,span=b[k]-a[k];
     const u=wall[k]-r-a[k],v=u+r*2;
     if(Math.abs(span)<1e-7){
       if(u>0||v<0){high=-1;break;}
       continue;
     }
     low=Math.max(low,(span>0?u:v)/span);high=Math.min(high,(span>0?v:u)/span);
   }
   if(low<=high)return false;
 }
 return true;
}
export const slidePiece=(p,x,z)=>{
 x=clamp(x,-14.5,14.5);z=clamp(z,-6.6,6.6);
 if(tableClear(p,{x,z:p.z},.825))p.x=x;
 if(tableClear(p,{x:p.x,z},.825))p.z=z;
};
export class TargetTable{
 constructor(key){
   this.index=Math.max(0,fieldPowers.indexOf(key));this.restart();
 }
 get power(){return fieldPowers[this.index];}
 get rule(){return fieldRules[this.power];}
 restart(){
   this.p={x:0,z:4.78};this.rounds=4;this.reload=this.active=this.time=this.next=0;
   this.cool=this.defeated=0;this.pulse=this.trace=null;
   this.targets=tracks.map((t,i)=>({...t,hp:t.boss?300:100,time:i*1.1,freeze:0}));
   this.tick(0);
 }
 tick(dt){
   this.time+=dt;
   if(this.reload&&this.time>=this.reload){this.reload=0;this.rounds=4;}
   if(this.trace&&this.trace.until<this.time)this.trace=null;
   if(this.pulse&&this.pulse.until<this.time)this.pulse=null;
   for(let i=0;i<this.targets.length;i++){
     const a=this.targets[i];
     if(a.hp<=0||a.freeze>this.time)continue;
     a.time+=dt;a.x=tracks[i].x+Math.sin(a.time*1.67)*a.amp;
   }
 }
 cycle(){this.index=(this.index+1)%fieldPowers.length;this.restart();}
 cast(){
   const {p,time:t,rule:r,power:k}=this;
   if(this.active>t||this.cool>t)return {why:'Power still active'};
   const free=k==='Overdrive',frost=k==='Cold front';
   let hits=0,resist=false;
   if(free){
     this.active=t+r.time;
   }else{
     for(const a of this.targets){
       if(a.hp<=0||dist(a,p)>r.radius||!tableClear(p,a))continue;
       if(a.boss&&frost){resist=true;continue;}
       if(frost)a.freeze=t+r.time;
       else this.damage(a,a.boss?r.bossHit:r.hit);
       hits++;
     }
     if(!hits)return {why:resist?'Boss resists frost':'No exposed targets in range'};
   }
   this.pulse={x:p.x,z:p.z,until:t+.63};this.cool=t+fieldInterval;
   return {hits,free,resist};
 }
 damage(a,n){
   a.hp=Math.max(0,a.hp-n);
   if(!a.hp)this.defeated++;
 }
 shoot(i){
   const {p,time:t,targets}=this,target=targets[i];
   if(!target||!target.hp||this.next>t)return;
   if(this.reload>t&&this.active<=t)return 'Reloading';
   if(!tableClear(p,target))return 'Behind cover · Move the white piece';
   if(this.active<=t){this.rounds--;if(!this.rounds)this.reload=t+1.53;}
   this.trace={i,until:t+.188};
   this.next=t+.169;
   this.damage(target,100);
   return 'hit';
 }
}

// Room spectators receive only die positions and lights. No ammunition,
// household powers, inventory or real targets travel with the workbench.
const cm=n=>Math.round(n*100);
export function tableFrame(a,touch=false){
 const t=a.time,p=a.pulse,f=a.trace;
 const flags=Number(a.active>t)|(a.rounds<<1)|(touch?16:0);
 const state=[a.index,cm(a.p.x),cm(a.p.z),flags,p?Math.ceil((p.until-t)*100):0,
   cm(p?.x||0),cm(p?.z||0),f?f.i+1:0];
 for(const target of a.targets){
   const meter=target.hp===0?0:target.freeze>t?4:Math.ceil(target.hp/100);
   state.push(cm(target.x),meter);
 }
 return state;
}
export function readTable(state){
 if(!Array.isArray(state)||state.length!==8+tracks.length*2)return null;
 for(let i=0;i<state.length;i++)if(!Number.isSafeInteger(state[i]))return null;
 const [k,x,z,flags,t,fx,fz,beam]=state;
 if(k<0||k>2||Math.abs(x)>1450||Math.abs(z)>660||flags<0||flags>25||(flags&15)>9||t<0||t>64||
   Math.abs(fx)>1450||Math.abs(fz)>660||beam<0||beam>tracks.length)return null;
 for(let i=0;i<tracks.length;i++){
   const pos=state[8+i*2],meter=state[9+i*2],track=tracks[i];
   if(Math.abs(pos-track.x*100)>track.amp*100+.51||meter<0||meter>4)return null;
 }
 return state;
}
