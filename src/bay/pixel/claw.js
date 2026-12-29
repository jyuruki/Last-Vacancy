import {clamp,mix} from '../math.js';
import {difficulty,pressed,held,rand,integer,shuffle,stepToward,add,end,seconds,burst,cue,label} from './core.js';
import {ink,ice,yellow,mint,pink,paper,arc,disc,ellipse,path,star,rect,line,grad,shine,top,txt,bar} from './art.js';

const mark=(x,z)=>({x:486+(x-486)*(.906+.00081*z),y:303+z*.718});
const bearing=(x,z)=>({x:mark(x,z).x,y:110+z*.154});
const tier=z=>.826+.00142*z;
export function bearAt(x,z){
  const foot=mark(x,z);
  foot.y-=tier(z)*28;
  return foot;
}
export function pickBear(x,y){
  // Invert the centre of the plush, including the deep row's smaller
  // silhouette. A steady finger and a drag use the same projection.
  const z=clamp((y-303+28*.826)/(.718-28*.00142),0,218);
  return {x:clamp(486+(x-486)/(.906+.00081*z),222,861),z};
}
const chute={x:105,z:146};
const shades=[['#f296ad','#ad5072'],['#50cfc5','#247c91'],['#bc9ade','#73559a'],['#ed9161','#a94d43'],['#ffd04b','#af661e']];
export function plush(c,x,y,k,s=1,a=0){
  const [fur,shade]=shades[k];
  c.save();c.translate(x,y);c.scale(s,s);c.rotate(a);
  for(const side of [-1,1]){
    disc(c,side*20,-21,11,shade,ink,2.6);disc(c,side*20,-21,6,k===4?'#ffffc4':'#ffd9bf');
    ellipse(c,side*22,11,8,13,fur,ink,2,.81*side);
  }
  ellipse(c,0,12,19,20,shade,ink,2.36);ellipse(c,0,14,13,14,fur);
  for(const side of [-1,1]){
    ellipse(c,side*15,26,11,10,fur,ink,2);ellipse(c,side*14,27,6,4,'#ffdfa9');
  }
  ellipse(c,0,-8,27,22,fur,ink,2);
  for(const side of [-1,1]){
    disc(c,side*11,-9,3.23,ink);disc(c,side*11-.79,-10,1,paper);
    ellipse(c,side*18,-4,4.23,2.46,'#ffb39b');
  }
  ellipse(c,0,-.13,9,7,'#fff1cd');ellipse(c,0,-3,4.2,3.23,ink);arc(c,0,.3,3.34,.22,2.95,ink,1.56);
  if(k===4){
    path(c,[-12,-28,-15,-40,-6,-35,0,-47,6,-35,15,-40,12,-28],yellow,ink,2.41);
    star(c,0,-34,5.08,paper);star(c,1,17,7,'#fff8bf',5);
  }else path(c,[-10,8,0,12,10,8,10,17,0,13,-10,17],shade);
  c.restore();
}
function init(r){
  const hard=r.opt[0],positions=[];
  for(let j=0;j<3;j++)for(let i=0;i<7;i++)positions.push([253+98*i,16+j*88]);
  const gold=shuffle(r,[0,1,2]),count=hard?5:4;
  Object.assign(r,{attempt:0,left:count,count,phase:'aim',to:0,round:0,total:0,gold:0,
    x:496,z:111,sx:0,sz:0,dx:0,dz:0,vx:0,vz:0,target:null,height:0,spread:1,grip:0,carried:-1,
    plush:positions.map(([x,z],i)=>({x:x+rand(r,-9,9),z:z+rand(r,-5,5),kind:integer(r,0,3),a:rand(r,-.18,.18),gone:false}))});
  for(let j=0;j<3;j++)r.plush[gold[j]*7+integer(r,0,6)].kind=4;
  r.idle=hard?510:741;
}
function phase(r,name){r.phase=name;r.to=0;}
function arm(r){
  const x=r.x+r.sx,z=r.z+r.sz,p=mark(x,z),q=bearing(x,z),s=tier(z);
  return {x:p.x,y:mix(q.y+66,p.y-37*s,r.height),s};
}
function step(r,u){
  const hard=!!r.opt[0],speed=hard?6.6:5.15;
  r.to++;
  if(r.phase==='aim'){
    r.idle--;
    for(const [type,,x,y] of u.points){
      if(type!==1&&type!==2)continue;
      if(y>218)r.target=pickBear(x,y);
    }
    if(Math.abs(u.x)+Math.abs(u.y)>.15)r.target=null;
    const vx=r.target?clamp((r.target.x-r.x)*.16,-speed,speed):u.x*speed;
    const vz=r.target?clamp((r.target.z-r.z)*.16,-speed*.64,speed*.64):u.y*speed*.64;
    stepToward(r,'vx',vx,.238);stepToward(r,'vz',vz,.238);
    if(r.idle<=0){phase(r,'miss');r.left--;r.attempt++;r.target=null;}
    else if(pressed(u,'main')){
      phase(r,'sink');r.left--;r.attempt++;r.target=null;cue(r,'motor',.72,1.48,8);
    }
  }else if(r.phase==='haul'||r.phase==='return'){
    const goal=r.phase==='haul'?chute:{x:516,z:111},pace=r.phase==='haul'?(hard?8.3:6.87):9;
    stepToward(r,'vx',clamp((goal.x-r.x)*.179,-pace,pace),.211);
    stepToward(r,'vz',clamp((goal.z-r.z)*.159,-4.56,4.56),.172);
    if(Math.abs(r.x-goal.x)+Math.abs(r.z-goal.z)<2.56&&Math.abs(r.vx)<1.12){
      if(r.phase==='return'){phase(r,'aim');r.idle=hard?510:741;}
      else{phase(r,'bank');cue(r,'drawer',.69,1.32);}
    }
  }else{r.vx*=.74;r.vz*=.74;}
  const x=r.x,z=r.z;r.x=clamp(r.x+r.vx,r.phase==='aim'?221:82,861);r.z=clamp(r.z+r.vz,0,218);
  // A sprung two-axis pendulum trails the motor. Rushing the carriage
  // just before lowering it changes the point where the fingers close.
  const damp=held(u,'main')&&r.phase!=='aim'?.854:hard?.965:.935;
  r.sx+=x-r.x;r.sz+=z-r.z;
  r.dx=(r.dx-r.sx*.072)*damp;r.dz=(r.dz-r.sz*.091)*damp;
  r.sx+=r.dx;r.sz+=r.dz;
  if(r.phase==='sink'){
    r.height=clamp(r.to/34);
    if(r.height>=1){phase(r,'grasp');cue(r,'clank',.535,1.57);}
  }else if(r.phase==='grasp'){
    r.spread=Math.max(.266,1-r.to/16);
    if(r.to===11){
      let best=hard?35:41;
      for(let i=0;i<r.plush.length;i++){
        const o=r.plush[i];if(o.gone)continue;
        const d=Math.hypot(o.x-r.x-r.sx,(o.z-r.z-r.sz)*1.09);
        if(d<best){best=d;r.carried=i;}
      }
      if(r.carried!==-1){
        r.grip=clamp(1-best/(hard?38:44)-Math.min(.12,.018*Math.abs(r.dx)));
        cue(r,'button',.52,1.22,11);
      }
    }
    if(r.to>19)phase(r,'raise');
  }else if(r.phase==='raise'){
    r.height=clamp(1-r.to/33);
    if(r.to>35)phase(r,r.carried===-1?'miss':'haul');
  }else if(r.phase==='bank'){
    r.spread=clamp(r.spread+.079);
    if(r.to===6&&r.carried>=0){
      const o=r.plush[r.carried];o.gone=true;
      r.fall={...arm(r),v:0,k:o.kind,bank:true};r.carried=-1;
    }
    if(r.to>52)phase(r,'settle');
  }
  if(r.carried>=0&&(r.phase==='haul'||r.phase==='raise')){
    const jolt=Math.hypot(r.sx,r.sz)*.00042;
    r.grip=clamp(r.grip+(held(u,'main')?.00175:0)-.00091-jolt);
    if(r.grip<=0){
      const o=r.plush[r.carried];o.gone=true;
      r.fall={...arm(r),v:0,k:o.kind,plush:r.carried};r.carried=-1;phase(r,'miss');
    }
  }
  if(r.phase==='miss'){
    r.spread=clamp(r.spread+.088);
    if(r.to===2){cue(r,'thud',.61,.83);label(r,r.fall?'Slipped!':'Just missed',465,223,pink);}
    if(r.to>36)phase(r,'settle');
  }
  if(r.fall){
    const f=r.fall;
    f.v+=1;f.y+=f.v;
    if(f.y>=347){
      if(f.bank){
        const n=f.k===4?2:1;r.gold+=n-1;r.total++;
        add(r,n*500,119,267);burst(r,96,354,n===2?yellow:mint,23);cue(r,'coin',.792,n===2?1.32:.93,14);
      }else r.plush[f.plush].gone=false;
      r.fall=null;
    }
  }
  if(r.phase==='settle'){
    if(r.left<=0)end(r,r.total>=2,r.total>=2?'Prize haul':'Last grab',r.total+' caught · '+r.gold+' gold',r.total*4+r.gold*4+(hard&&r.total?3:0));
    else phase(r,'return');
  }
}
function draw(c,r){
  const t=r.t/60;
  rect(c,0,0,960,540,grad(c,'#261957','#136d93'));
  for(let i=0;i<15;i++){
    const x=i*72-28,y=116+(i*37)%146;
    star(c,x,y,4.8+3*Math.cos(t*3+i),'#bde5f4b0');
  }
  for(const x of [12,917]){rect(c,x,57,31,480,'#103046',9);rect(c,x+7,57,6,480,ice,4);}
  rect(c,42,94,875,31,'#121f40',7);
  for(let j=0;j<34;j++)disc(c,55+j*25.7,109,5.8,(j+Math.floor(r.t/7))%3===0?paper:'#736baa');
  rect(c,58,182,130,151,'#202048',20,'#8a78cd',3);
  plush(c,125,241,4,1.01,Math.sin(2*t)*.121);txt(c,'× 2',123,304,31,yellow);
  path(c,[209,257,866,257,921,464,162,464],'#328493','#6ee3db',3);
  for(let i=0;i<4;i++)line(c,207-13*i,270+i*56,866+i*13,270+i*56,'#60c3b5',1.61);
  const grab=arm(r),at=mark(r.x+r.sx,r.z+r.sz);
  const aim=r.phase==='aim',inClaw=r.carried>=0;
  for(const [i,b] of r.plush.entries()){
    if(b.gone||r.carried===i)continue;
    const m=bearAt(b.x,b.z),s=tier(b.z);
    ellipse(c,m.x,m.y+s*28,s*33,s*11,'#10395880');
    plush(c,m.x,m.y,b.kind,s,b.a);
  }
  if(aim||r.phase==='sink'){
    ellipse(c,at.x,at.y-29*grab.s,41*grab.s,31*grab.s,'#fffab341',yellow,4);
    line(c,grab.x,grab.y+19,at.x,at.y-22*grab.s,'#fff5adbb',2.5);
    star(c,at.x,at.y-32*grab.s,9.66,yellow);
    const to=r.target&&bearAt(r.target.x,r.target.z);
    if(to&&Math.hypot(to.x-at.x,to.y-at.y+29*grab.s)>29)ellipse(c,to.x,to.y,30,16,null,ice,3);
  }
  const track=bearing(r.x,r.z);
  line(c,39,track.y,920,track.y,'#252a55',13);line(c,43,track.y-4,916,track.y-4,'#78bcda',3);
  line(c,track.x,track.y,grab.x,grab.y-9,'#0e182d',6);line(c,track.x-1,track.y,grab.x-1,grab.y-9,'#b5d4f4',2);
  rect(c,track.x-40,track.y-15,80,35,pink,9,ink,3);rect(c,track.x-21,track.y-7,42,16,yellow,6,ink,2);
  rect(c,36,356,143,124,'#bf4460',12,ink,5);ellipse(c,107,358,71,19,'#19243a',pink,9);
  if(inClaw)plush(c,grab.x,grab.y+30*grab.s,r.carried>-1?r.plush[r.carried].kind:0,grab.s,-r.sx*.025);
  if(r.fall)plush(c,r.fall.x,r.fall.y+29,r.fall.k,r.fall.s,.11);
  c.save();c.translate(grab.x,grab.y);c.scale(grab.s,grab.s);
  for(const s of [-1,1]){
    const n=18+26*r.spread;
    const pts=[s*9,-8,s*n,13,s*(n-6),34,s*(n-18),42];
    path(c,pts,null,ink,12,false);path(c,pts,null,'#e4fbff',6,false);disc(c,n*s,13,6,yellow,ink,2);
  }
  rect(c,-19,-19,38,25,ice,7,ink,3);disc(c,0,-6,6,ink);c.restore();
  rect(c,35,383,143,89,pink,11,ink,4);txt(c,'PRIZE',107,419,24,ink);
  rect(c,63,439,87,21,ink,7);
  rect(c,0,470,960,70,'#152445');line(c,0,469,960,469,'#78e7de',4);
  if(aim){
    bar(c,323,484,314,12,r.idle/(r.opt[0]?510:741),r.idle>140?ice:pink);
    txt(c,'Aim  ·  '+seconds(r.idle)+' s',480,517,23,paper);
  }else if(inClaw){
    bar(c,327,484,306,14,r.grip,r.grip>.336?mint:pink);
    txt(c,'Hold to steady the grip',480,518,20);
  }else txt(c,({sink:'Lowering',raise:'Raising',miss:'So close!',grasp:'Closing',return:'Next grab',bank:'In the chute!'})[r.phase]||'Claw Cove',480,505,24);
  for(const x of [67,907])shine(c,x,74,82,ice,.202);
  top(c,claw,r,r.left+' grabs',r.total+' caught');
}
export const claw={
  id:'claw',number:1,name:'Claw Cove',colors:[mint,yellow,'#40265a'],control:'stickAim',options:[difficulty('Boardwalk','Riptide')],
  blurb:'Pick up plush bears and carry them to the prize chute.',
  tips:['Slide over the toys or use the stick to position the trolley. Let the swing settle.','Tap Drop above a bear. Keep holding to steady the grip. A gold bear counts double.'],
  keys:r=>[['main',r.phase==='aim'?'Drop':'Grip','grab']],
  directPoint:p=>p.x>183&&p.x<915&&p.y>224&&p.y<474,
  init,step,draw
};
