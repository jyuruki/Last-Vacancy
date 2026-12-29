import {clamp,dist,mix} from './math.js';
import {benches} from './bench-plan.js';
import {readTable} from './target-table.js';
import {readPanel} from './cabinet-leads.js';

const success=data=>({ok:true,data}),fail=reason=>({ok:false,reason});
export function reachBench(actor,b){
 return !!actor&&!!b&&!actor.away&&!actor.seat&&actor.space==='town'&&Math.abs(actor.y-b.y)<.41&&
   (actor.z-b.z)*b.front>.673&&dist(actor,b.point)<=2.379&&dist(actor,b.stand)<=1.842;
}
// Only the bench belongs to the room. Each player keeps their own parts
// and shelves, and validates those again after the contact acknowledgement.
export class BenchClaims{
 constructor(){this.owners=new Map();this.seq=0;}
 byPlayer(owner){
   for(const entry of this.owners.values())if(entry.owner===owner)return entry;
 }
 free(owner){
   const entry=this.byPlayer(owner);
   if(entry)this.owners.delete(entry.id);
 }
 update(owner,input,now){
   if(!input)return;
   const c=this.owners.get(input.id);
   if(!c||c.owner!==owner||c.token!==input.token)return;
   c.seen=now;
   if(c.id==='pool'){
     const panel=readTable(input.panel);
     if(panel)c.panel=panel.slice();
   }else if(c.id==='deck'){
     const panel=readPanel(input.panel);
     if(panel&&(!c.panel||(panel[0]&c.panel[0])===c.panel[0])){
       c.panel=panel.slice();c.u=Number(panel[0]===31);
     }
   }else if(Number.isFinite(input.u))c.u=clamp(input.u);
   if(c.id==='jig'&&Number.isFinite(input.v))c.v=clamp(input.v);
   if(c.struck&&Number.isFinite(input.finish))c.finish=clamp(input.finish,0,2);
 }
 command(actor,d,now){
   const id=d.id,b=typeof id==='string'&&Object.hasOwn(benches,id)&&benches[id],mine=this.byPlayer(actor.id);
   if(!b)return fail('Unknown bench');
   if(d.op==='take'){
     if(!reachBench(actor,b)||actor.held)return fail('Stand in front of the bench');
     if(mine||this.owners.has(id))return fail('Bench in use');
     const c={id,owner:actor.id,token:++this.seq,seen:now,u:0,v:0,finish:-1,struck:false};
     this.owners.set(id,c);
     return success(c.token);
   }
   if(!mine||mine.id!==id||mine.token!==d.token)return fail('Bench released');
   if(d.op==='leave'){this.free(actor.id);return success();}
   if(id==='pool')return fail('Practice only');
   if(d.op!=='contact'||mine.struck||!reachBench(actor,b)||dist(actor,b.stand)>.341||
     actor.held!=='workbench'||mine.u<.945||id==='jig'&&mine.v<.945)return fail(id==='deck'?'Connect all leads and close the clips':'Reset the handle');
   mine.struck=true;
   return success();
 }
 expire(now,actorFor){
   for(const c of this.owners.values()){
     if(now-c.seen>5.6||!reachBench(actorFor(c.owner),benches[c.id]))this.free(c.owner);
   }
 }
 snapshot(){
   return Array.from(this.owners.values(),({id,owner,token,u,v,finish,panel})=>({id,owner,token,u,v,finish,...(panel?{panel}:{})}));
 }
}

const travelTime=.742;
export class Pull{
 constructor(){this.held=null;this.u=0;this.want=0;this.stage='idle';this.time=0;}
 start(pointer){
   if(this.stage!=='idle'||!pointer)return false;
   this.held=pointer;this.stage='hold';this.time=0;this.want=this.u;
   return true;
 }
 move(pointer,amount){
   if(this.stage==='hold'&&pointer===this.held&&Number.isFinite(amount))this.want=clamp(amount);
 }
 release(pointer,cancel,held=0){
   if(this.stage!=='hold'||this.held!==pointer)return;
   if(pointer==='key'&&!cancel)this.want=clamp(Math.max(this.time,held)/travelTime);
   this.held=null;
   const contact=!cancel&&this.want>=.93;
   this.stage=contact?'pull':'idle';this.want=contact?1:0;
 }
 tick(dt){
   if(this.stage==='hold'&&this.held==='key'){
     this.time+=dt;
     this.want=clamp(this.time/travelTime);
   }
   this.u+=clamp(this.want-this.u,-dt*4.6,dt*4.875);
   if(this.stage==='pull'&&this.u>=.999){
     this.stage='contact';this.u=1;return true;
   }
   return false;
 }
}
export const smooth=t=>{const u=clamp(t);return u*u*(3-2*u);};
export const returnStroke=t=>mix(1,0,smooth((t-.193)/.384));
// Sample the screen arc once on touch-down. The grip comes towards
// the eye in the middle of a pull, so pixel height is not linear in angle.
export function alongTrack(ys,y){
 const end=ys.length-1;
 if(y>=ys[end]-2)return 1;
 for(let i=1;i<=end;i++)if(y<=ys[i]){
   return (i-1+clamp((y-ys[i-1])/Math.max(.001,ys[i]-ys[i-1])))/end;
 }
 return 1;
}
export const handleAngle=u=>mix(.855,-.711,u);
export function gripAt(u){
 const a=handleAngle(u);
 return {x:.319,y:1.239+.399*Math.sin(a),z:.231+.399*Math.cos(a)};
}
export function payoutAt(t){
 const slide=smooth((t-.409)/.334),lift=smooth((t-.793)/.487);
 return {x:-.038,y:1.011+slide*.041+lift*.164,z:.098+slide*.337+lift*.36,
   size:1-smooth((t-1.182)/.19)};
}
export function pressPose(u,t){
 const grip=gripAt(u),bars=payoutAt(t),collect=smooth((t-.476)/.272),open=smooth((t-1.265)/.259);
 const palms=[[-grip.x,grip.y+.018,1.057-grip.z],[.431,.984,.472]];
 for(const [i,p] of palms.entries()){
   const sign=i?1:-1;
   p[0]=mix(p[0],-bars.x+sign*(.194+.04*open),collect);
   p[1]=mix(p[1],bars.y-.019-.355*open,collect)+Math.sin(collect*Math.PI)*.099;
   p[2]=mix(p[2],1.081-bars.z-.039,collect);
 }
 return {hands:palms,bendForward:.073+u*.027,pitch:-.289-u*.104,
   handTilt:[mix(-1.69,-1.229,collect),-1.307]};
}

// Slide in front of the guide posts, then feed straight into the die.
// On release the shuttle brings both bars within reach of the palms.
export function shuttleAt(u,t){
 const load=t>=0?1:u;
 const offer=smooth((t-.409)/.334),reset=smooth((t-.914)/.505);
 return {x:mix(-.73,-.038,smooth(load/.417))-.692*reset,
   y:.967+.041*offer*(1-reset),z:mix(.384,.098,smooth((load-.417)/.237))+.337*offer-.051*reset};
}
