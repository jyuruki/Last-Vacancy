import {clamp,mix} from '../math.js';
import {TAU,held,pressed,toward,rand,integer,difficulty,add,label,burst,cue,end,seconds} from './core.js';
import {arc,bar,big,disc,ellipse,grad,line,path,rect,shine,sky,star,tag,txt,top,paper,ink,pink,yellow,ice,mint,grape} from './art.js';

export const fighters=[
  {name:'Bolt',move:'Gale fists',jacket:ice,shade:'#1668bc',skin:'#aa5a3f',hair:'#25233e',pace:4.73,build:.93},
  {name:'Maris',move:'High tide',jacket:yellow,shade:'#ba4638',skin:'#ed9163',hair:'#572b39',pace:5.17,build:.927},
  {name:'Rue',move:'Arc flash',jacket:'#f791ed',shade:'#6b459f',skin:'#edab80',hair:'#283557',pace:4.54,build:.978},
  {name:'Wharf',move:'Breakwater',jacket:mint,shade:'#137370',skin:'#814238',hair:'#ecddd9',pace:3.92,build:1.24}
];
const count=87,limit=45*60,ring=462,floor=461;
export const thirdBell={
  id:'third',number:6,name:'Third Bell',colors:['#ffa46f','#83edff','#872c4c'],control:'stick',
  blurb:'First to two rounds',
  tips:['Move with the stick. Tap Jab to interrupt. Jump over attacks. Guard just before contact to counter.',
    'A heavy Swing cracks a guard. Land hits or block to fill your Special.'],
  options:[{label:'Fighter',values:fighters.map(o=>o.name)},difficulty('Challenger','Champion')],
  keys:()=>[['main','Jab','tap'],['second','Swing','wave'],['alt','Guard','shield'],['jump','Jump','jump'],['extra','Special','flask']],
  keyMap:code=>code==='Space'?'jump':null,
  init(r){
    Object.assign(r,{rival:(r.opt[0]+integer(r,1,3))%4,round:0,points:[0,0],combos:0,hits:0,counters:0,specials:0});
    reset(r);
  },
  step,draw,
  attract(r){
    r.time=1580;r.ready=0;r.t=894;r.p[0].x=-118;r.p[1].x=108;
    r.p[0].meter=100;r.p[1].hp=72;r.p[1].meter=67;r.p[1].guard=7;
    r.p[0].attack=2;r.p[0].frame=moveInfo(r.p[0])[0];
  }
};
function reset(r){
  r.round++;r.ready=count;r.time=limit;r.winner=-1;r.rest=0;r.frozen=0;
  r.flash=0;r.shots=[];r.decision=0;r.order={};r.uJump=0;
  r.p=[r.opt[0],r.rival].map((hero,i)=>({x:i?176:-176,y:0,vx:0,vy:0,dir:i?-1:1,hero,hp:100,
    last:100,meter:0,guard:0,wall:100,crack:0,attack:0,frame:0,touched:0,stun:0,blink:0,
    plan:0,planT:0,chain:0,streak:0,air:false,walk:0,step:0,block:0,airStrike:0,inv:0}));
}
// Frames to contact, live frames, total frames, reach, damage, guard cost,
// stagger and impulse. The far fist and an airborne strike have real recovery.
export function moveInfo(a){
  if(a.attack===1){
    if(a.airStrike)return [6,10,24,153,11,18,14,7];
    return a.hero===0?[4,4,17,141,7,13,11,5]:[5,4,19,139,8,15,12,5];
  }
  if(a.attack===2){
    if(a.airStrike)return [10,12,32,168,19,49,19,11];
    if(a.hero===1)return [14,6,36,206,17,48,19,11];
    if(a.hero===3)return [19,6,42,178,23,65,28,15];
    return [16,6,39,185,19,58,21,13];
  }
  return [
    [8,22,46,156,8,18,10,5],
    [10,14,43,199,29,76,27,16],
    [12,1,33,0,24,69,23,13],
    [21,9,53,232,34,109,30,20]
  ][a.hero];
}
function decide(r){
  const [you,foe]=r.p,h=r.opt[1],d=Math.abs(you.x-foe.x),towards=you.x<foe.x?-1:1;
  const out={x:0,act:0,guard:false,jump:false};
  if(foe.stun||foe.attack){r.decision=h?4:8;return out;}
  if(--r.decision<=0){
    const close=d<159,aware=rand(r)<(h?.815:.411);
    r.decision=integer(r,h?5:10,h?13:23);
    const incoming=you.attack&&you.frame<=moveInfo(you)[0]+2&&d<240||r.shots.some(q=>q.i===0&&Math.abs(foe.x-q.x)<178);
    if(incoming&&aware&&foe.wall>24){
      out.guard=true;r.decision=integer(r,9,19);
    }else if(foe.meter>=100&&(d<244||foe.hero===2)&&rand(r)<.83)out.act=3;
    else if(d>212){
      out.x=towards;if(rand(r)<(h?.196:.11))out.jump=true;
    }else{
      const roll=rand(r);
      if(roll<(h?.123:.073))out.guard=true;
      else if(roll<(h?.177:.242)&&Math.abs(foe.x)<380)out.x=-towards;
      else if(roll<.325&&!you.y){out.x=towards;out.jump=true;}
      else if(you.guard>9||d>147&&d<199)out.act=2;
      else if(close)out.act=rand(r)>.39?1:2;
      else out.x=towards;
    }
    r.order=out;
  }
  const act={...r.order};r.order.act=0;r.order.jump=false;
  return act;
}
function begin(r,i,k){
  const a=r.p[i];
  if(k===3){
    if(a.meter<100)return;
    a.meter=0;r.flash=18;
    if(i===0)r.specials++;
    a.inv=a.hero===3?24:10;
    label(r,fighters[a.hero].move.toUpperCase(),480,245,fighters[a.hero].jacket,43,32);
    cue(r,'charge',.88,1.13,11);
  }else cue(r,'swish',k===2?.479:.34,k===2?.568:1.243);
  a.attack=k;a.frame=0;a.touched=0;a.plan=0;a.guard=0;a.airStrike=a.y>0;
}
function update(r,i,input){
  const a=r.p[i],b=r.p[1-i],who=fighters[a.hero];
  if(a.chain&&--a.chain===0)a.streak=0;
  for(const k of ['stun','blink','block','inv','crack'])if(a[k])a[k]--;
  if(a.planT&&--a.planT===0)a.plan=0;
  if(a.last>a.hp)a.last=Math.max(a.hp,a.last-.42);
  if(input.act&&input.act!==4&&(a.plan!==3||input.act===3)){
    a.planT=input.act===3?20:9;a.plan=input.act;
  }
  // A landed jab can be cancelled into a full-meter special, even from hit stop.
  if(a.plan===3&&a.meter>=100&&a.attack===1&&a.touched)a.attack=0;
  if(input.jump&&!a.y){a.planT=7;a.plan=4;}
  if(!a.attack&&!a.stun)a.dir=b.x<a.x?-1:1;
  const free=!a.stun&&!a.attack;
  const blocking=free&&input.guard&&!a.y&&!a.crack;
  if(blocking)a.guard++;
  else{a.guard=0;if(!a.block&&!a.crack)a.wall=Math.min(100,a.wall+.623);}
  if(free&&!a.guard&&a.plan){
    if(a.plan===4&&!a.y){a.vy=13.199;a.plan=0;cue(r,'swish',.381,.74);}
    else if(a.plan<4){
      const k=a.plan;a.plan=0;
      if(k===3&&a.meter<100){if(!i)label(r,'Charge '+Math.floor(a.meter)+'%',477,264,paper,24,21);}
      else begin(r,i,k);
    }
  }
  const stride=free&&!a.guard&&!a.attack?input.x:0;
  if(Math.abs(stride)>.07)a.step+=.23*Math.abs(stride);
  a.walk=mix(a.walk,stride*a.dir,.24);
  if(a.attack){
    a.frame++;
    const [startup,,length]=moveInfo(a);
    if(a.attack===3){
      if(a.hero===2&&a.frame===startup){
        r.shots.push({x:a.x+68*a.dir,y:a.y+83,dir:a.dir,i,t:0});cue(r,'pulse',.89,1.31);
      }else if(a.hero===1&&a.frame===startup-3)a.vy=10.8;
      if(a.frame<=startup&&a.hero!==2)a.vx=a.dir*(a.hero===3?3.8:6.6);
    }else if(a.frame===startup-3&&a.attack===2)a.vx=a.dir*6;
    if(a.frame>=length)a.attack=0;
  }
  if(a.y>0||a.vy>0){
    a.vy-=.721;
    a.y=Math.max(0,a.y+a.vy);
    if(!a.y){
      a.vy=0;cue(r,'step',.44,.81);
      if(a.airStrike&&a.attack!==3){a.attack=0;a.stun=Math.max(a.stun,4);}
    }
  }
  a.vx=toward(a.vx,stride*who.pace,a.stun?.773:a.y?.804:1.083);
  if(a.guard&&!a.block)a.vx*=.598;
  a.x=clamp(a.x+a.vx,-ring,ring);
}
function split(a,b){
  const dx=b.x-a.x,needed=72-Math.abs(dx);
  if(needed>0&&Math.abs(b.y-a.y)<91){
    const s=dx<0?-1:1;
    a.x=clamp(a.x-s*needed*.5,-ring,ring);b.x=clamp(b.x+s*needed*.5,-ring,ring);
    if(Math.abs(b.x-a.x)<72){
      if(Math.abs(a.x)>Math.abs(b.x))b.x=a.x+72*s;
      else a.x=b.x-72*s;
    }
    if(a.vx*s>0)a.vx*=.45;if(b.vx*s<0)b.vx*=.45;
  }
}
function view(r){
  const [a,b]=r.p,gap=Math.abs(a.x-b.x);
  const rise=Math.max(a.y+217+(a.hero===3?19:0),b.y+217+(b.hero===3?19:0));
  const s=clamp(441/(gap+55),.476,Math.min(1.127,268/rise));
  return {s,mid:(a.x+b.x)/2,x:q=>480+(q-(a.x+b.x)/2)*s};
}
function intent(r,i){
  const a=r.p[i],b=r.p[1-i];
  if(!a.attack||a.attack===3&&a.hero===2||b.inv)return;
  const data=moveInfo(a),[at,live,,reach]=data,frame=a.frame-at;
  if(frame<0||frame>=live)return;
  const flurry=a.attack===3&&a.hero===0;
  const step=flurry?Math.floor(frame/7)+1:1;
  if(step<=a.touched)return;
  const dy=b.y-a.y,dx=(b.x-a.x)*a.dir;
  if(dx<0||dx>reach||dy>=(a.attack===3?133:a.attack===2?87:67)||dy<(a.airStrike||a.attack===3?-115:-76))return;
  a.touched=step;
  return {i,data,dir:a.dir,k:a.attack,air:a.airStrike,fin:flurry&&step===4};
}
function hit(r,m){
  const {i,data,dir,k,fin,projectile}=m;
  const a=r.p[i],b=r.p[1-i],special=k===3;
  const [,,,,damage,drain,stun,impulse]=data,cam=view(r);
  const x=cam.x(b.x-dir*31),y=floor-(b.y+95)*cam.s;
  if(b.guard&&b.dir===-dir){
    if(b.guard<=6&&b.block===0){
      if(!projectile){a.stun=24;a.attack=0;a.vx=-dir*6;a.inv=0;}
      b.meter=clamp(b.meter+25,0,100);r.frozen=5;b.inv=8;
      if(i){add(r,142);r.counters++;}
      label(r,'COUNTER',x,y-36,mint);burst(r,x,y,mint,18,8);cue(r,'parry',.692,1.04,15);return;
    }
    b.wall-=drain;b.vx=dir*impulse*.49;b.block=14;
    b.meter=Math.min(100,b.meter+8);a.meter=Math.min(100,a.meter+3);
    if(b.wall>0){
      r.frozen=3;cue(r,'clank',.53,1.43,6);burst(r,x,y,ice,7,4);
      if(special&&b.hp)b.hp=Math.max(1,b.hp-2);
    }else{
      b.wall=28;b.guard=0;b.stun=34;b.crack=51;r.frozen=5;
      label(r,'BREAK',x,y-11,pink);burst(r,x,y,pink,23,7);cue(r,'glass',.864,.65,17);
      if(!i)add(r,87);
    }
    return;
  }
  const counter=b.attack>0&&b.frame<moveInfo(b)[0]&&b.attack!==3;
  const damageN=Math.round((damage+(counter?3:0)+(fin?3:0))*Math.max(.7,1-.08*a.streak));
  b.hp=Math.max(0,b.hp-damageN);
  b.stun=fin?23:stun;b.attack=0;b.guard=0;b.blink=9;b.vx=dir*(fin?14:impulse);b.plan=0;
  if(k===2||special&&a.hero!==0||fin)b.vy=k===2?4.8:7.7;
  if(b.y>0)b.vy=Math.max(b.vy,2.33);
  if(!special)a.meter=Math.min(100,a.meter+damageN*.98+6);
  b.meter=Math.min(100,b.meter+damageN*.96);
  a.chain=37;a.streak++;
  r.frozen=k===1?2:4;
  if(!i){
    r.hits++;r.combos=Math.max(r.combos,a.streak);
    add(r,damageN*13+24*(a.streak-1));
  }
  burst(r,x,y,special?grape:k===2?yellow:pink,k===1?9:16,k===1?4.7:8);
  if(a.streak>=2){
    r.pop=r.pop.filter(q=>!q.text.endsWith(' HIT'));
    label(r,a.streak+' HIT',x,y-58,yellow,28,26);
  }
  else if(counter)label(r,'Interrupt',x,y-29,yellow,33,23);
  cue(r,k===1?'slap':special?'pulse':'hit',k===1?.692:.92,k===1?1.08:.784,k===1?8:15);
}
function step(r,u){
  if(r.rest){
    if(--r.rest===0){
      if(r.points[r.winner]>=2){
        const won=r.winner===0;
        end(r,won,won?'Third Bell champion':'Decision to '+fighters[r.rival].name,
          r.points.join(' – ')+'  ·  '+r.hits+' strikes  ·  '+r.counters+' counters  ·  Best chain '+r.combos,
          (won?19:0)+r.points[0]*6+Math.min(19,Math.floor(r.score/244))+(won?r.opt[1]*8:0));
      }else reset(r);
    }
    return;
  }
  if(r.ready){if(--r.ready===0)cue(r,'rim',.94,.874,8);return;}
  const jump=pressed(u,'jump')||u.y<-.75&&!r.uJump;
  r.uJump=u.y<-.5?1:0;
  const act=pressed(u,'extra')?3:pressed(u,'second')?2:pressed(u,'main')||held(u,'main')?1:0;
  if(r.frozen){
    if((act||jump)&&r.p[0].plan!==3){r.p[0].plan=jump?4:act;r.p[0].planT=act===3?20:9;}
    r.frozen--;return;
  }
  if(r.flash)r.flash--;
  r.time--;
  const ai=decide(r);
  update(r,0,{act,x:u.x,jump,guard:held(u,'alt')});
  update(r,1,ai);
  const [a,b]=r.p;split(a,b);
  const hits=[intent(r,0),intent(r,1)].filter(Boolean);
  r.shots=r.shots.filter(q=>{
    const target=r.p[1-q.i];
    q.x+=q.dir*10.9;q.t++;
    if(Math.abs(target.x-q.x)<52&&q.y>target.y+5&&q.y<target.y+177&&!target.inv){
      hits.push({i:q.i,data:[12,1,33,0,24,69,23,13],dir:q.dir,k:3,projectile:true});return false;
    }
    return q.t<97&&Math.abs(q.x)<ring+30;
  });
  for(const m of hits)hit(r,m);
  if(!a.hp||!b.hp||r.time<=0){
    if(a.hp===b.hp){
      a.hp=b.hp=1;a.inv=b.inv=23;r.time=8*60;
      label(r,'SUDDEN DEATH',480,244,yellow,63,39);
      return;
    }
    r.winner=a.hp>b.hp?0:1;r.points[r.winner]++;r.rest=98;
    cue(r,'rim',.97,.61,19);
    if(r.winner===0)add(r,491+Math.floor(a.hp*4.2)+seconds(r.time)*9);
  }
}

function limb(c,a,b,d,wide,color,light){
  path(c,[...a,...b,...d],null,ink,wide+7,false);
  path(c,[...a,...b],null,color,wide,false);
  path(c,[...b,...d],null,light,wide-2,false);
}
function boot(c,x,y,color,dir){
  rect(c,x-17+dir*4,y-11,41,20,color,8,ink,4);
  line(c,x-10,y+6,x+22,y+6,paper,4.3);
}
function face(c,t,h,who,blink,active){
  const {jacket,skin,hair}=who;
  c.save();c.translate(t,h);
  if(who.name==='Maris'){
    path(c,[-11,-7,-39,-31,-55,-24,-76,11,-81,3,-84,42,-64,51,-48,36,-48,8,-37,-3,-15,6],hair,ink,4);
    rect(c,-37,-23,14,25,jacket,6);
  }
  if(who.name==='Rue'){
    disc(c,-23,-22,21,hair,ink,5);disc(c,9,-29,16,hair,ink,4);
    line(c,-37,-13,-15,-23,jacket,6);
  }
  rect(c,-24,-23,53,59,21,skin,ink,4);
  disc(c,-21,11,8,skin,ink,3);
  path(c,[-24,8,-32,-12,-23,-34,-6,-36,12,-31,28,-22,34,-8,2,-12,-8,-4,-11,10],hair,ink,3);
  if(who.name==='Bolt'){
    for(let i=0;i<5;i++)disc(c,-27+i*13,-20-i%2*8,13,hair);
    line(c,-28,-9,26,-11,pink,8);
    path(c,[-21,-11,-49,-20,-69,-14,-45,-9,-38,-3,-61,1,-79,13,-47,9],pink,ink,2.7);
  }
  if(who.name==='Wharf'){
    path(c,[-18,8,-1,21,27,17,30,33,15,45,-9,42,-23,26],hair,ink,3);
    rect(c,-29,-38,56,26,'#224569',8,ink,4);rect(c,-32,-24,72,12,paper,5,ink,3);
    star(c,-1,-29,8,yellow);
  }
  if(blink)line(c,7,7,20,7,ink,4);
  else{ellipse(c,15,8,8,6,paper);disc(c,19,8,4.6,ink);}
  line(c,4,-1,23,3,ink,4);
  if(active)ellipse(c,17,25,6,4,ink);
  else line(c,12,23,21,22,ink,3.2);
  c.restore();
}
function fighter(c,r,a,i,v,t){
  const who=fighters[a.hero],{jacket,shade,skin}=who;
  const x=v.x(a.x),scale=v.s,y=floor-a.y*scale;
  ellipse(c,x,floor+4,73*v.s,13*v.s,'#160c2a82');
  c.save();c.translate(x,y);c.scale(a.dir*scale,scale);
  const down=r.winner===1-i;
  if(down){c.translate(-16,-9);c.rotate(-1.467);}
  const [wind,live,full,reach]=moveInfo(a),k=a.attack,superMove=k===3;
  const swing=k===2||superMove,prep=a.frame/wind,f=a.frame-wind;
  let phase=k?clamp(prep*1.37-.37):0;
  if(k&&f>live-1)phase=clamp((full-a.frame)/(full-wind-live+1));
  if(k&&f>=0&&f<live)phase=1;
  if(superMove&&a.hero===0&&f>0)phase=.56+.44*Math.cos((f%7)*TAU/7);
  if(k&&f<0)phase=clamp(1+f/(swing?6:4));
  const winding=k&&f<0?Math.sin(Math.PI*prep):0;
  const kick=(a.hero===1&&swing||a.airStrike)&&k;
  const step=Math.sin(a.step)*a.walk;
  const lean=a.stun?-19:a.guard?-5:winding*(-20)+phase*(swing?24:14)+6*a.walk;
  const bob=Math.sin(t*.118+2*i)*3+Math.abs(step)*5;
  const hy=-75+bob+6*winding+10*!!a.guard;
  const z=who.build;
  const left=-41+22*step,right=40-22*step,raise=a.y>0;
  const rear=[left-(raise?20:0),-9-(raise?22:Math.max(0,step)*13)];
  const front=[mix(right,kick?reach-31:right,kick?phase:0),mix(raise?-39:-9,kick?-101:-9,kick?phase:0)-Math.max(0,-step)*14];
  const guard=a.guard>0,flash=a.blink>4,shirt=flash?'#fff4da':jacket;
  limb(c,[-10,hy],[left*.72-1,hy*.5+3],rear,25*z,shade,'#26304c');
  boot(c,...rear,shade,-1);
  limb(c,[9,hy],[25+phase*(kick?59:14),hy*.48-(kick?54*phase:0)-(raise?11:0)],front,26*z,shirt,'#31334f');
  boot(c,...front,shirt,1);
  const chest=lean,cy=hy-46*z,elbow=cy+31;
  const far=guard?[26,cy-43]:[chest+52-winding*28,cy-2-bob];
  const fist=(p,col)=>{
    disc(c,p[0],p[1],18*z,col,ink,4);
    line(c,p[0]-7,p[1]-10,p[0]+3,p[1]-12,paper,4);
    disc(c,p[0]+6,p[1]+11,7,col);
  };
  limb(c,[chest+11,cy+9],[far[0]-11,elbow+2],far,20*z,shade,skin);
  fist(far,shade);
  c.save();c.translate(0,hy);c.transform(z,0,-lean/(46*z),z,0,0);
  path(c,[-26,7,-38,-41,-25,-61,-3,-66,21,-60,31,-46,24,4],shirt,ink,5);
  path(c,[-26,-58,-1,-42,11,-62,19,-56,1,-21],shade);
  star(c,8,-33,11,paper,4,.487);
  rect(c,-26,-5,51,11,'#1b2344',4,ink,2);
  rect(c,13,-5,10,11,yellow,3);
  c.restore();
  face(c,lean+4+winding*-5,cy-46-(z-1)*14,who,flash||down,phase>.74);
  const push=kick?0:phase;
  const fore=guard?[38,cy-19]:[mix(lean+16-winding*49,(reach||168)-32,push),mix(cy+6+14*winding,superMove&&a.hero===1?-135:-101,push)];
  if(a.stun){fore[0]-=28;fore[1]+=34;}
  const mid=[mix(chest-37,fore[0]*.53,push),mix(elbow+11,fore[1]+4,push)];
  limb(c,[chest-22,cy+5],mid,fore,21*z,shade,skin);
  disc(c,chest-22,cy,16*z,shirt,ink,4);
  fist(fore,superMove?yellow:shirt);
  if(guard){
    arc(c,0,-107,80,-1.039,1.084,a.guard<=6?mint:ice,7,true);
    if(a.block)arc(c,0,-107,89,-.713,.762,paper,3,true);
  }
  if(winding>.17&&swing){
    const [x,y]=kick?front:fore;
    star(c,x,y-11,13+winding*15,superMove?grape:yellow,6,.377,t*.11);
  }
  if(phase>.787&&swing){
    const [x,y]=kick?front:fore;
    arc(c,x-53,y+5,83,-1.37,1.06,superMove?jacket+'ba':'#ffeba398',12,true);
    arc(c,x-47,y+5,89,-1.27,.87,paper,3,true);
  }
  c.restore();
}
function stage(c,r,v){
  const t=r.t;
  sky(c,'#302960','#ff9468',0,384);
  const offset=v.mid*.13;
  disc(c,502-offset,254,105,'#ffc472');
  for(let i=0;i<7;i++)rect(c,372-offset,267+i*14,250,1+i,'#d96770');
  for(let j=0;j<3;j++){
    const base=343+j*32;
    for(let i=-2;i<22;i++){
      const x=i*58-offset*(.52+.27*j),h=32+(i*17+8*j+256)%69;
      rect(c,x,base-h,59,h+48,['#a04468','#672f5a','#323057'][j]);
      for(let k=0;k<3;k++)rect(c,x+11+k*12,base-h+12,5,11,k%2?pink:'#ffca6e');
    }
  }
  rect(c,0,385,960,155,grad(c,'#995276','#402d54',396,148));
  for(let i=-2;i<26;i++){
    const x=i*49-offset;
    line(c,x,390,480+(x-480)*2,540,'#482949',4);
  }
  for(let i=0;i<4;i++)line(c,0,401+i*i*14,960,401+i*i*14,'#512943',3);
  for(let i=-1;i<21;i++){
    const x=53*i-((offset*1.9)%53),y=349+10*Math.sin(i*.602+t*.146);
    const col=i%2?'#1d1940':'#25234c';
    line(c,x,y+15,x-11,y-22+11*Math.cos(t*.103+i),col,12);
    line(c,x,y+15,x+23,y-17,col,12);
    disc(c,x,y-10,15,col);rect(c,x-21,y+3,42,44,col,14);
  }
  for(const sign of [-1,1]){
    const u=480+sign*(ring+35-v.mid*sign)*v.s;
    rect(c,u-14,210,28,228,ink,6);rect(c,u-11,227,22,93,sign===1?pink:ice,7);
  }
  for(let i=0;i<3;i++){
    line(c,0,291+i*47,960,291+i*47,ink,8);
    line(c,0,289+i*47,960,289+i*47,i===0?pink:i===1?paper:ice,4);
  }
  if(r.flash)rect(c,0,0,960,540,'#2b124883');
}
function draw(c,r){
  const v=view(r);
  stage(c,r,v);
  for(let i=1;i>=0;i--)fighter(c,r,r.p[i],i,v,r.t);
  for(const q of r.shots){
    const x=v.x(q.x),y=floor-q.y*v.s;
    shine(c,x,y,76,grape,.81);disc(c,x,y,27,grape,paper,5);
    star(c,x,y,31,paper,5,.421,q.t*.21);
    arc(c,x,y,33,q.t*.19,q.t*.19+3.94,'#ff7ae4',6);
  }
  for(let i=0;i<2;i++){
    const a=r.p[i],who=fighters[a.hero],col=who.jacket;
    const x=i?541:52;
    rect(c,x-9,71,385,101,ink+'ed',15);
    txt(c,(i?'CPU':'P1')+'  ·  '+who.name,x+9,94,24,col,'left');
    for(let n=0;n<2;n++)disc(c,x+350-n*29,93,10,n<r.points[i]?yellow:ink,paper,2.4);
    bar(c,x,111,367,25,a.last/100,pink,'#58345d');
    bar(c,x,111,367,25,a.hp/100,col,'#0000');
    bar(c,x,145,126,14,a.wall/100,a.crack?pink:paper,'#434363');
    bar(c,x+133,145,234,14,a.meter/100,a.meter>=100?yellow:grape,'#434363');
    if(a.meter>=100)tag(c,who.move+'  ·  '+(i?'CPU':'Special'),x+149,191,yellow,ink,19);
  }
  disc(c,480,113,47,ink,yellow,4);
  txt(c,seconds(r.time),480,115,42,r.time<600?pink:paper);
  if(r.ready)big(c,'ROUND '+r.round,480,277,57,yellow);
  else if(r.rest)big(c,r.winner===0?'ROUND WON':'ROUND LOST',480,260,55,r.winner===0?ice:pink);
  else if(r.time>limit-37)big(c,'FIGHT!',480,261,53,yellow);
  top(c,thirdBell,r,'ROUND  '+r.round,'BEST OF 3');
}
