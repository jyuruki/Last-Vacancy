import {clamp,mix} from '../math.js';
import {difficulty,pressed,burst,add,cue,end,label,rand,TAU} from './core.js';
import {bar,big,disc,line,path,rect,shine,star,tag,top,txt,sky,clouds,paper,mint,pink,ink,yellow} from './art.js';

const deck=324,lift=111,story=51,full=294;
const tints=['#f3a476','#61bbc4','#9f82ce','#f18a7e','#ffd27e'];
export const skyStack={
  id:'stack',name:'Sky Stack',number:14,colors:['#ffcf63','#f6b3ff','#225189'],
  control:'tap',keys:()=>[['main','Release','down']],options:[difficulty('Marina','High wind')],
  blurb:'Build to the lighthouse beam',
  tips:['Tap to release a moving floor. Allow for drift while it falls. An overhang breaks off.',
    'Every three perfect landings earn a safety net. It catches one miss. Reach the roof to finish.'],
  init(r){
    Object.assign(r,{stack:[{x:480,w:full,k:0}],count:0,perfect:0,nets:0,saves:0,stamps:0,
      focus:480,goal:r.opt[0]?26:20,offcuts:[],streak:0,best:0,lean:0});
    prepare(r);
  },
  step,draw,
  attract(r){
    r.t=486;r.count=13;r.stamps=2;r.nets=1;
    r.stack=[{x:480,w:294,k:0},{x:494,w:266,k:1},{x:516,w:222,k:2},
      {x:494,w:178,k:3},{x:497,w:172,k:4},{x:513,w:140,k:0}];
    r.floor.x=408;r.floor.w=140;r.floor.vx=4.34;r.floor.y=lift+16;
  }
};
function prepare(r){
  const base=r.stack.at(-1);
  const direction=r.count%2?-1:1,hard=r.opt[0];
  r.phase='swing';r.clock=0;
  r.drag=rand(r,0,TAU);r.wind=hard?rand(r,-.132,.132):0;
  const a=rand(r,219,303);
  r.floor={x:base.x-direction*a,w:base.w,k:(r.count+1)%tints.length,mid:base.x,direction,
    speed:(3.02+.211*r.count+hard*1.141)*rand(r,.877,1.145),vx:0,y:lift,amplitude:a};
}
export function swing(r,t){
  const f=r.floor;
  const phase=f.speed*t/f.amplitude;
  return {x:f.mid-f.direction*f.amplitude*Math.cos(phase),vx:f.direction*f.speed*Math.sin(phase),
    y:lift+6*Math.sin(phase*1.8+r.drag)};
}
export function descend(f,wind){
  f.vx=f.vx*.944+wind;
  f.x+=f.vx;f.dy+=.486;f.y+=f.dy;
}
function fragment(r,x,w,vx,k){
  if(w<=1.6)return;
  r.offcuts.push({x,y:deck,w,vx:vx*.42,dy:0,k,a:0,spin:vx*.015});
  burst(r,x,deck+18,yellow,7,3.11);
}
function finish(r,won){
  if(won)add(r,825+170*r.nets+Math.round(r.stack.at(-1).w*3));
  end(r,won,won?'Above the bay':'End of the line',
    r.count+' floors  ·  '+r.perfect+' perfect  ·  '+r.saves+' caught  ·  Best chain '+r.best,
    r.count+Math.floor(r.perfect*.91)+(won?12+6*r.opt[0]:0));
}
function place(r,x,w){
  const f=r.floor;
  r.stack.push({x,w,k:f.k});
  if(r.stack.length>7)r.stack.shift();
  r.count++;r.phase='rise';r.clock=0;
  r.lean=clamp((x-480)*.81,-163,163);r.from=r.focus;
  r.offcuts=r.offcuts.slice(-4);
}
function land(r){
  const f=r.floor,b=r.stack.at(-1),l=Math.max(f.x-f.w/2,b.x-b.w/2),z=Math.min(f.x+f.w/2,b.x+b.w/2);
  const offset=f.x-b.x,gap=Math.abs(offset),size=z-l;
  const perfect=gap<=Math.max(11,Math.min(20,b.w*.078));
  if(size<29&&!perfect){
    r.streak=0;
    if(r.nets>0){
      r.nets--;r.saves++;r.phase='catch';r.clock=0;r.savedX=f.x;
      label(r,'Net save!',480,258,mint,57,35);cue(r,'bounce',.714,1.155,14);
    }else{
      r.phase='lost';r.clock=0;cue(r,'thud',.719,.8,17);
    }
    return;
  }
  const centre=perfect?b.x:(l+z)/2;
  if(perfect){
    r.perfect++;r.streak++;r.best=Math.max(r.best,r.streak);
    if(++r.stamps===3){
      r.stamps=0;r.nets++;
      label(r,'+1 net',480,211,mint,59,30);cue(r,'glass',.73,1.149);
    }
    label(r,'Perfect!',centre,258,yellow,44,32);
    burst(r,centre,deck,yellow,16,5.21);cue(r,'coin',.788,1.211,11);
  }else{
    r.streak=0;
    const right=offset>0;
    fragment(r,right?z+gap*.5:l-gap*.5,gap,right?4:-4,f.k);
    cue(r,'thud',.614,1.19,7);
  }
  add(r,111+Math.round(92*size/b.w)+(perfect?181+31*Math.min(7,r.streak):0));
  place(r,centre,perfect?Math.min(full,b.w+6.5):size);
}
function step(r,u){
  r.clock++;
  for(const z of r.offcuts){z.x+=z.vx;z.y+=z.dy+=.612;z.a+=z.spin;}
  if(r.offcuts.length&&r.offcuts[0].y>672)r.offcuts.shift();
  const f=r.floor;
  if(r.phase==='swing'){
    Object.assign(f,swing(r,r.clock));
    if(pressed(u,'main')){
      r.phase='fall';r.clock=0;f.dy=0;f.vx*=.623;cue(r,'clank',.544,1.071,6);
    }else if(r.clock>=60*18)finish(r,false);
  }else if(r.phase==='fall'){
    const x=f.x,y=f.y;descend(f,r.wind);
    if(f.y>=deck){
      f.x=mix(x,f.x,clamp((deck-y)/(f.y-y)));f.y=deck;
      land(r);
    }
  }else if(r.phase==='rise'){
    const t=clamp(r.clock/22);
    r.focus=mix(r.from,480+r.lean,t*t*(3-2*t));
    if(t>=1){
      if(r.count===r.goal)finish(r,true);
      else prepare(r);
    }
  }else if(r.phase==='catch'){
    const t=clamp(r.clock/41);
    f.x=mix(r.savedX,f.mid,t*t*(3-2*t));f.y=deck-113*Math.sin(Math.PI*t);
    if(t>=1){cue(r,'thud',.56,1.1);place(r,f.mid,f.w);}
  }else if(r.phase==='lost'){
    f.x+=f.vx;f.y+=f.dy;
    if(r.clock>29)finish(r,false);
  }
}

function city(c,r){
  const t=r.t/60,above=r.count/r.goal,phase=r.count>14?2:r.count>6?1:0;
  sky(c,['#76b9ef','#795fb0','#222457'][phase],['#ffe5af','#ffa476','#bb78af'][phase],0,445);
  const sun=719+27*Math.sin(t*.17),h=157+above*155;
  shine(c,sun,h,114,'#ffe27a',.66);disc(c,sun,h,56,phase===2?'#fdcedd':'#fff1b7');
  if(phase===2){
    for(let i=0;i<42;i++)star(c,19+(i*21)%947,69+(i*172)%306,Math.sin(i+t)*2+3,paper);
  }
  clouds(c,t,phase===2?'#a372a362':'#fffde695');
  const f=above*114;
  for(let i=0;i<28;i++){
    const x=i*37-11;
    const y=279+(i*239)%119+f;
    rect(c,x,y,45,547-y,'#5f6295');rect(c,x+14,y-9,17,12,'#5f6295');
  }
  for(let i=0;i<15;i++){
    const x=i*68-14,y=333+(i*41)%111+f;
    rect(c,x,y,69,547-y,'#30375e');rect(c,x+21,y-12,34,12,'#30375e');
    for(let j=0;j<4;j++)for(let t=0;t<6;t++)rect(c,x+6+j*16,y+14+t*21,9,13,(i+j+t*4)%5?'#676890':'#fac58f');
  }
  // The high beam crosses the final stories.
  path(c,[15,425,41,308,67,425],paper,ink,3);rect(c,24,300,36,26,yellow,4,ink,4);
  path(c,[20,300,40,277,64,300],pink,ink,3);
  path(c,[43,312,960,239+77*Math.sin(t*.58),960,365+77*Math.sin(t*.58)],'#fff3ae42');
}
function room(c,x,y,w,k,base=false){
  rect(c,x-w/2,y,w,story+1,tints[k],4,ink,3);
  rect(c,x-w/2+2,y+4,w-4,5,'#fefbc77c');
  rect(c,x-w/2+1,y+story-5,w-2,4,'#6b375b84');
  if(w>31){
    const n=Math.max(1,Math.floor(w/45));
    for(let i=0;i<n;i++){
      const u=x+w*((i+.5)/n-.5),lit=(i*3+k)%5!==0;
      if(base&&i===Math.floor(n*.5)){
        rect(c,u-13,y+11,26,40,'#3d4061',4,ink,3);
        rect(c,u-8,y+17,16,16,yellow,2);
      }else{
        rect(c,u-12,y+12,24,26,lit?'#ffdc96':'#40587b',4,ink,3);
        if(lit)path(c,[u-9,y+14,u+1,y+14,u-10,y+30],paper);
        rect(c,u-1,y+13,3,24,ink);rect(c,u-11,y+23,22,3,ink);
        rect(c,u-14,y+37,28,4,paper,1,ink,1.5);
      }
    }
  }
}
function safety(c,x,y,w){
  rect(c,x-w/2,y-2,w,21,mint+'30',5);
  line(c,x-w/2,y,x+w/2,y,mint,4);
  line(c,x-w/2,y+19,x+w/2,y+19,mint,4);
  for(let u=x-w/2;u<x+w/2-24;u+=22){
    line(c,u,y,u+22,y+19,mint,2.3);line(c,u,y+19,u+22,y,mint,2.3);
  }
}
function draw(c,r){
  city(c,r);
  c.save();c.translate(480-r.focus,0);
  const base=r.stack.at(-1),f=r.floor,phase=r.phase;
  const rise=phase==='rise'?1-clamp(r.clock/22):0;
  const target=deck+story-rise*story;
  const left=base.x-base.w/2,right=base.x+base.w/2;
  if(r.nets||r.phase==='catch')safety(c,base.x,target+6,Math.max(498,base.w+257));
  for(let i=0;i<r.stack.length;i++){
    const g=r.stack[i],y=target+story*(r.stack.length-1-i);
    const ground=r.count<r.stack.length&&i===0;
    if(ground){
      rect(c,g.x-154,y+story,308,177,'#754e65',5,ink,4);
      for(let j=-4;j<=4;j++)rect(c,g.x+j*31-8,y+story+9,16,152,'#613e5a',3);
      rect(c,g.x-166,y+story,332,14,'#f18a7e',5,ink,4);
    }
    room(c,g.x,y,g.w,g.k,ground);
  }
  if(phase==='swing'||phase==='fall'){
    for(const x of [left,right]){
      c.save();c.setLineDash([7,7]);line(c,x,target-2,x,lift+story+10,'#f4faffab',3);c.restore();
      line(c,x-6,target,x+6,target,mint,4);
    }
    const tol=Math.max(11,Math.min(20,base.w*.078));
    rect(c,base.x-tol,target-5,2*tol,11,yellow,3,ink,2);
    path(c,[base.x-10,target-22,base.x+10,target-22,base.x,target-11],yellow,ink,2);
  }
  if(phase!=='rise'){
    if(phase==='swing'){
      const hook=f.x+f.vx*4;
      line(c,hook,55,hook,82,'#30385d',5);
      for(const sign of [-1,1])line(c,hook,81,f.x+sign*f.w*.36,f.y+3,'#252747',4);
      rect(c,hook-18,70,36,16,yellow,5,ink,3);
      for(let i=-1;i<=1;i++)line(c,hook+10*i-4,83,hook+10*i+2,73,ink,5);
    }
    room(c,f.x,f.y,f.w,f.k);
    path(c,[f.x-10,f.y+story+2,f.x+10,f.y+story+2,f.x,f.y+story+14],paper,ink,2);
    if(r.count===r.goal-1)path(c,[f.x-f.w/2,f.y,f.x,f.y-26,f.x+f.w/2,f.y],pink,ink,3);
  }
  for(const chunk of r.offcuts){
    c.save();c.translate(chunk.x,chunk.y+story/2);c.rotate(chunk.a);
    room(c,0,-story/2,chunk.w,chunk.k);c.restore();
  }
  c.restore();
  rect(c,86,458,224,63,ink,20);
  txt(c,'NETS  '+r.nets,155,491,22,mint);
  for(let i=0;i<3;i++)star(c,219+29*i,490,14,i<r.stamps?yellow:'#5b6377',5,.548);
  if(r.opt[0]){
    tag(c,(r.wind<0?'←  ':'→  ')+'Wind '+Math.abs(r.wind*100).toFixed(0),763,432,paper,ink,21);
  }
  if(phase==='swing'){
    if(r.clock>691)bar(c,278,196,404,10,(1080-r.clock)/(1080-691),r.clock>837?pink:paper,'#29517a77');
    if(!r.count&&r.clock<142)big(c,'Tap to let go',480,236,26,paper);
  }
  if(r.count&&r.streak>1)tag(c,'Perfect ×'+r.streak,478,491,yellow,ink,21);
  top(c,skyStack,r,r.count+' / '+r.goal+' FLOORS',r.perfect+' PERFECT');
}
