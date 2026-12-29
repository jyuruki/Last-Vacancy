import {v3} from './kit.js';
import {clamp} from './math.js';
import {action} from './interface.js';
import {TargetTable,tableFrame,slidePiece,scale,deckHeight} from './target-table.js';

const at=(p,h=0)=>({x:p.x*scale,y:deckHeight+h,z:p.z*scale});
export function tablePose(frame){
 const x=clamp((frame?.[1]||0)*scale/100,-.547,.547);
 const reach=clamp(1.081-(frame?.[2]||0)*scale/100,.379,.834);
 const hands=[[-.559,.967,.359],[.559,.967,.359]];
 if(frame?.[3]&16)hands[x<0?1:0]=[-x,.998,reach-.105];
 return {hands,bendForward:.312,pitch:-.521,handTilt:[-1.192,-1.192],wave:0};
}
export function chooseField(g,name){
 if(g.store.blocked||!g.store.checkCurrent()){
   g.tell('Reopen your household before changing powers');return false;
 }
 if(g.s.power!==name){g.s.power=name;g.save();}
 g.sound.play('clank',.54);g.tell(name+' selected · '+g.s.supply[name]+' ready');return true;
}
export class FieldLesson{
 constructor(g,b){
   this.g=g;this.b=b;this.play=new TargetTable(g.s.power);
   this.state=tableFrame(this.play);this.sliding=null;this.press=null;
 }
 camera(){
   const {b}=this;
   return {pos:v3(b.x,b.y+2.365,b.z+.616),yaw:b.yaw,pitch:-1.183,fov:61,smooth:18};
 }
 act(k,phase){
   if(phase!=='down')return;
   const a=this.play,g=this.g;
   if(k==='second'||k==='extra'){
     this.press=this.sliding=null;
     if(k==='second')a.cycle();else a.restart();
     g.sound.play('tap',.53);
   }else if(k==='main'){
     const result=a.cast();
     if(result.why){g.tell(result.why,1.3);return;}
     g.sound.play(a.rule.sound,.65);g.sound.vibrate(14);
     const count=result.free?'12s free fire':result.hits+' hit'+(result.resist?' · Boss resists':'');
     g.tell(count,1);
   }else if(k==='alt')chooseField(g,a.power);
 }
 point(p){
   const {b,g}=this,c=g.camera.position;
   const ray=v3(2*p.x/innerWidth-1,1-2*p.y/innerHeight,.41).unproject(g.camera).sub(c);
   if(ray.y>-.00001)return null;
   const t=(b.y+deckHeight-c.y)/ray.y;
   return {x:(c.x+ray.x*t-b.x)/scale,z:(c.z+ray.z*t-b.z)/scale};
 }
 fire(i){
   const r=this.play.shoot(i);
   if(r==='hit'){this.g.sound.play('tap',.63);this.g.sound.vibrate(8);}
   else if(r)this.g.tell(r,1);
 }
 pointer(phase,p,screen){
   const a=this.play;
   if(phase==='down'){
     const q=this.point(p);
     if(!q)return;
     const distance=pt=>Math.hypot(p.x-pt.x,p.y-pt.y);
     let best=clamp(innerHeight*.074,24,48),index=-1;
     a.targets.forEach((target,i)=>{
       if(!target.hp)return;
       const d=distance(screen(at(target,.102)));
       if(d<best){index=i;best=d;}
     });
     if(index>=0&&!this.press){
       this.press={p,i:index,next:a.time+.284};this.fire(index);return;
     }
     if(this.sliding||Math.abs(q.x)>16.94||Math.abs(q.z)>9.38)return;
     const held=distance(screen(at(a.p,.072)))<clamp(innerHeight*.095,31,57);
     this.sliding=p;p.finalPoint=true;
     p.offsetX=held?a.p.x-q.x:0;p.offsetZ=held?a.p.z-q.z:0;
   }
   if(this.sliding===p){
     if(phase==='down'||phase==='move'){
       const q=this.point(p);
       if(q)slidePiece(a.p,q.x+p.offsetX,q.z+p.offsetZ);
     }else this.sliding=null;
   }
   if(this.press?.p===p&&phase!=='move'&&phase!=='down')this.press=null;
 }
 tick(dt){
   const a=this.play;a.tick(dt);
   if(this.press&&a.time>=this.press.next){
     const i=this.press.i;this.press.next=a.time+.211;
     if(a.targets[i].hp>0&&!a.reload)this.fire(i);
   }
   this.state=tableFrame(a,!!this.sliding);
 }
 hud(){
   const a=this.play,chosen=this.g.s.power===a.power;
   const remaining=Math.ceil(Math.max(a.active,a.cool)-a.time);
   const round=a.reload?'Reloading':a.active>a.time?'∞ shots':a.rounds+' shots';
   const hint=a.defeated===a.targets.length?'All targets down · Reset or change power':
     'Drag white · Tap targets';
   return {mode:'bench',balance:false,reticle:false,
     info:'<div class="pill">'+a.power+' · '+(a.index===1?'5s freeze · 9 m':a.rule.note)+'</div>',
     center:'<div class="pill">Demo · '+round+' · '+a.defeated+'/'+a.targets.length+'</div>',
     top:[action('extra','Reset','rotate'),action('menu','Leave','close')],
     items:[action('main',remaining>0?remaining+'s':'Cast','wave','major'),action('second','Next','right'),
       action('alt',chosen?'Chosen':'Choose','check',chosen?'cool':'')],hint};
 }
}
