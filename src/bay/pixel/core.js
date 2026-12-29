import {clamp} from '../math.js';

// One cabinet tick is 1/60 s on every device. Tapes consist only of controls.
// Both the host and a watching cabinet use the same rules as the player.
export const W=960,H=540,DT=1/60,TAU=Math.PI*2;
export const KEY={main:1,second:2,alt:4,extra:8,tool:16,toggle:32,jump:64,use:128,book:256,drop:512,horn:1024,net:2048};
export const TOUCH={down:1,move:2,up:3,cancel:4};
export const silent=Object.freeze({x:0,y:0,held:0,hit:0,up:0,cancel:0,points:[]});
export const held=(u,k)=>!!(u.held&KEY[k]);
export const pressed=(u,k)=>!!(u.hit&KEY[k]);
export const released=(u,k)=>!!(u.up&KEY[k]);
export const cancelled=(u,k)=>!!(u.cancel&KEY[k]);
export const toward=(now,goal,speed)=>now+clamp(goal-now,-speed,speed);
export const seconds=t=>Math.max(0,Math.ceil(t/60));
export const timer=t=>{const v=seconds(t);return Math.floor(v/60)+':'+String(v%60).padStart(2,'0');};
export const stepToward=(s,axis,to,k)=>s[axis]+=(to-s[axis])*k;
export function rand(r,a=0,b=1){
  r.rand=(Math.imul(r.rand,1664525)+1013904223)>>>0;
  return a+(b-a)*r.rand/4294967296;
}
export const integer=(r,a,b)=>Math.floor(rand(r,a,b+1));
export function shuffle(r,a){
  for(let i=a.length-1;i>0;i--){const j=integer(r,0,i);[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
export const optLabels=(spec,opts)=>spec.options?.map((o,i)=>o.values[opts[i]]).join(' · ')||'Free play';
export function options(spec,v=[]){
  return (spec.options||[]).map((q,i)=>Number.isInteger(v?.[i])&&v[i]>=0&&v[i]<q.values.length?v[i]:q.initial||0);
}
export const difficulty=(a='Coast',b='Storm')=>({label:'Difficulty',values:[a,b]});
export function cue(r,key,volume=.76,pitch=1,haptic=0){
  if(r.sounds.length<6)r.sounds.push([key,volume,pitch,haptic]);
}
export function label(r,text,x,y,color='#fff2bc',life=51,size=27){
  if(r.pop.length>10)r.pop.shift();
  r.pop.push({text,x,y,color,life,size,t:0});
}
export function burst(r,x,y,color='#fff0bf',n=12,speed=4.3,gravity=.134,life=28){
  if(r.effects.length>12)r.effects.shift();
  r.effects.push({x,y,color,n,speed,gravity,life,t:0});
}
export function add(r,value,x,y,color){
  r.score+=Math.round(value);
  if(Number.isFinite(x)&&value)label(r,(value>0?'+':'')+Math.round(value),x,y,color||'#fff4b5');
}
export function end(r,won,title,note='',tickets=null){
  if(r.end)return;
  r.end={won,title,note,tickets:r.practice?0:tickets==null?null:Math.max(0,Math.floor(tickets)),at:r.t};
  cue(r,won?'coin':'drawer',.67,won?1.11:.83,won?19:9);
}
export function result(spec,r){
  if(!r.end)return null;
  const score=Math.max(0,Math.round(r.score));
  const bank=r.end.tickets??(spec.award?.(r)??0);
  const tickets=r.practice||r.engaged===0?0:clamp(Math.floor(bank),0,120);
  return {game:r.game,opt:r.opt,board:[r.game,...r.opt].join('-'),practice:r.practice,score,tickets,
    title:r.end.title,note:r.end.note,won:!!r.end.won};
}
export function start(spec,seed=1,raw=[],practice=false){
  const r={game:spec.id,seed:seed>>>0,rand:seed>>>0,opt:options(spec,raw),practice:!!practice,t:0,score:0,end:null,
    engaged:0,effects:[],sounds:[],pop:[]};
  spec.init(r);return r;
}
export function advance(spec,r,u=silent){
  if(r.end)return false;
  r.sounds.length=0;
  for(const a of [r.effects,r.pop])for(let i=a.length-1;i>=0;i--)if(++a[i].t>=a[i].life)a.splice(i,1);
  r.t++;
  if(u.hit||u.held||u.points.some(a=>a[0]===1)||Math.abs(u.x)+Math.abs(u.y)>.225)r.engaged++;
  spec.step(r,u);
  recordControls(r,u);
  if(r.t>=(spec.maxTicks||60*600)&&!r.end)end(r,false,'Time up','The next player is waiting',0);
  return true;
}

// Derive the physical control panel from the same validated command on
// both sides. Keep a short press visible across six-tick replay batches.
export function recordControls(r,u){
  const a=r.controls??={x:0,y:0,keys:[0,0,0],finger:0,aim:0};
  let x=u.x,y=u.y;
  if(r.game==='claw'&&r.target&&r.phase==='aim'){x=r.vx/5.15;y=r.vz/3.3;}
  const hit=u.held|u.hit;
  if(hit&KEY.main){a.keys[0]=9;a.finger=0;}
  if(hit&(KEY.second|KEY.jump|KEY.tool)){a.keys[1]=9;a.finger=1;}
  if(hit&(KEY.alt|KEY.extra|KEY.use)){a.keys[2]=9;a.finger=2;}
  for(const [phase,slot,px,py] of u.points){
    if(phase>2||r.game==='claw'||slot===9)continue;
    if(!x&&!y){
      x=clamp((px-W*.5)/305,-1,1);y=clamp((py-H*.5)/176,-1,1);
      a.aim=8;
    }
    if(phase===1){a.finger=clamp(Math.floor(px/(W/3)),0,2);a.keys[a.finger]=9;}
  }
  if(!a.aim||x||y){
    const len=Math.max(1,Math.hypot(x,y));
    a.x+=(x/len-a.x)*.47;a.y+=(y/len-a.y)*.47;
    if(Math.abs(a.x)<.003)a.x=0;
    if(Math.abs(a.y)<.003)a.y=0;
  }
  if(a.aim)a.aim--;
  for(let i=0;i<3;i++)if(a.keys[i])a.keys[i]--;
}

export function encode(input){
  const {x=0,y=0,hit=0,held=0,up=0,cancel=0,points=[]}=input;
  const mag=Math.max(1,Math.hypot(x,y));
  const cmd=[Math.round(127*x/mag),Math.round(127*y/mag),held,hit,up,cancel];
  if(points.length)cmd.push(points.slice(0,16).map(([kind,slot,x,y,offset=0])=>
    [kind,slot,Math.round(clamp(x,0,W)),Math.round(clamp(y,0,H)),Math.round(clamp(offset,-160,160))]));
  return cmd;
}
export function decode(a){
  return {x:a[0]/127,y:a[1]/127,held:a[2],hit:a[3],up:a[4],cancel:a[5],points:a[6]||silent.points};
}
function validInput(a){
  if(!Array.isArray(a)||a.length<6||a.length>7)return false;
  for(let i=0;i<6;i++)if(!Number.isInteger(a[i])||(i<2?Math.abs(a[i])>127:a[i]<0||a[i]>4095))return false;
  if(a[0]*a[0]+a[1]*a[1]>128*128)return false;
  if(a.length===6)return true;
  if(!Array.isArray(a[6])||a[6].length>16)return false;
  for(const pt of a[6]){
    if(!Array.isArray(pt)||pt.length!==5||!pt.every(Number.isInteger))return false;
    const [k,i,x,y,t]=pt;
    if(k<1||k>4||i<0||i>9||x<0||x>W||y<0||y>H||Math.abs(t)>160)return false;
  }
  return true;
}
export function pushTape(batch,command){
  const last=batch.at(-1);
  if(last&&last[0]<48&&command.length===6&&!command[3]&&!command[4]&&!command[5]&&last[1].length===6&&
    command.every((n,i)=>n===last[1][i]))last[0]++;
  else batch.push([1,command]);
}
export function replay(spec,r,packet,limit=Infinity){
  const frames=packet?.runs;
  if(!Array.isArray(frames)||frames.length===0||frames.length>48||packet.from!==r.t||r.end)return false;
  let count=0;
  for(const pair of frames){
    if(!Array.isArray(pair)||pair.length!==2)return false;
    const [times,a]=pair;
    if(!Number.isInteger(times)||times<1||!validInput(a))return false;
    if(times>1&&(a.length>6||a[3]||a[4]||a[5]))return false;
    count+=times;
  }
  if(count>48||r.t+count>limit)return false;
  for(const [n,a] of frames){
    const input=decode(a);
    for(let i=0;i<n&&!r.end;i++)advance(spec,r,input);
    if(r.end)break;
  }
  return true;
}
