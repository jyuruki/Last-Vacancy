import {clamp,mix} from '../math.js';
import {difficulty,held,pressed,released,cancelled,rand,stepToward,add,end,cue,burst,label,TAU} from './core.js';
import {ink,paper,yellow,mint,pink,arc,disc,path,star,rect,ellipse,line,sky,sea,gull,clouds,txt,top,tag,bar} from './art.js';

const bx=148,by=385,gravity=.289,radius=16;
export function rimAt(r,t=r.t){
  const hard=!!r.opt[0],a=t*(hard?.0274:.0188)+r.offset;
  return {x:(hard?672:679)+Math.sin(a)*(hard?135:101),y:261+Math.sin(a*.62)*(hard?49:23),
    width:hard?53:61};
}
function init(r){
  Object.assign(r,{shots:7,makes:0,streak:0,clean:0,power:0,angle:.956,sign:1,loading:false,
    offset:rand(r,0,TAU),ball:null,splash:0,clock:0,swish:0,last:null});
}
export function launchVector(r){
  const v=12.276+5.4*r.power;
  return {x:bx,y:by,vx:Math.cos(r.angle)*v,vy:-Math.sin(r.angle)*v};
}
function fire(r){
  r.ball={...launchVector(r),age:0,spin:0,clean:true,board:false,made:false,bounces:0};
  r.last={power:r.power,angle:r.angle};r.shots--;r.power=0;r.loading=false;r.sign=1;
  cue(r,'bounce',.676,1.13,9);
}
function next(r){
  if(!r.ball?.made){r.streak=0;cue(r,'thud',.6,.725);}
  r.ball=null;r.clock=0;
  if(!r.shots)end(r,r.makes>=4,r.makes>=4?'On fire':'Final buzzer',r.makes+' of 7 · '+r.clean+' clean',Math.round(r.score/(r.opt[0]?71:95)));
}
function contact(r,b,x,y,vx,vy,pad=6){
  const dx=b.x-x,dy=b.y-y,d=Math.hypot(dx,dy)||.0001;
  if(d>radius+pad)return false;
  const nx=dx/d,ny=dy/d,j=(b.vx-vx)*nx+(b.vy-vy)*ny;
  b.x=x+nx*(radius+pad+.011);b.y=y+ny*(radius+pad+.011);
  if(j<0){
    b.vx-=1.727*j*nx;b.vy-=1.727*j*ny;b.clean=false;b.bounces++;
    if(Math.abs(j)>1.8)cue(r,'rim',.41,1.2,5);
  }
  return true;
}
function physics(r){
  const b=r.ball;b.age++;
  const old=rimAt(r,r.t-1),q=rimAt(r),vx=q.x-old.x,vy=q.y-old.y;
  for(let i=1;i<=3;i++){
    const x=old.x+vx*i/3,y=old.y+vy*i/3,w=q.width;
    const lastY=b.y;
    b.x+=b.vx/3;b.y+=b.vy/3+gravity/18;b.vy+=gravity/3;b.spin+=b.vx*.00352;
    const wall=x+w+18;
    if(!b.made&&contact(r,b,wall,clamp(b.y,y-132,y+7),vx,vy,7))b.board=true;
    for(const side of [-1,1])contact(r,b,x+w*side,y,vx,vy);
    if(!b.made&&b.vy>vy&&lastY<=y-vy/3&&b.y>=y&&Math.abs(b.x-x)<w-radius+1){
      b.made=true;r.makes++;r.streak++;if(b.clean)r.clean++;
      r.swish=25;
      const value=(b.clean?320:b.board?265:210)+Math.min(5,r.streak-1)*48;
      add(r,value,x,y-87,mint);label(r,b.clean?'Swish!':b.board?'Off the glass':'Bucket',x,y-40,paper,43,25);
      burst(r,x,y,yellow,15);cue(r,'swish',1,1,18);
    }
    if(b.made&&b.y<y+85){b.vx=mix(b.vx,vx+(x-b.x)*.096,.124);b.vy=Math.max(3.497,b.vy*.942);}
    if(b.y>474&&b.vy>0){
      b.y=474;b.bounces++;b.vy*=-.475;b.vx*=.816;
      cue(r,'bounce',.49,.827);
      if(!b.floor)b.floor=b.age;
    }
  }
  if(b.age>226||b.x>998||b.x< -45||b.floor&&b.age-b.floor>22)next(r);
}
function step(r,u){
  if(r.swish>0)r.swish--;
  if(r.ball){physics(r);return;}
  r.clock++;
  if(r.clock>720){r.shots--;next(r);r.loading=false;r.power=0;r.sign=1;return;}
  if(pressed(u,'main')){r.loading=true;r.power=0;r.sign=1;cue(r,'charge',.28,1.15);}
  if(cancelled(u,'main')){r.loading=false;r.power=0;}
  if(Math.abs(u.y)>.14)r.angle=clamp(r.angle-u.y*.009,.802,1.163);
  for(const [phase,id,,y] of u.points)if(phase===1||phase===2){
    const angle=clamp(1.18-(y-98)*.0011,.802,1.163);
    if(id===9||released(u,'main'))r.angle=angle;
    else stepToward(r,'angle',angle,.324);
  }
  if(r.loading&&released(u,'main')){fire(r);return;}
  if(r.loading&&held(u,'main')){
    r.power=clamp(r.power+r.sign*(r.opt[0]?.01672:.01282));
    if(r.power===1||r.power===0)r.sign*=-1;
  }
}
export function ball(c,x,y,r=16,spin=0){
  c.save();c.translate(x,y);c.rotate(spin);
  disc(c,0,0,r,'#ff8534',ink,3);
  line(c,-r+1,0,r-1,0,ink,2);
  for(const s of [-1,1]){
    c.beginPath();c.moveTo(s*.46*r,-r*.85);c.quadraticCurveTo(s*r*.047,0,s*r*.46,r*.85);
    c.lineWidth=2;c.strokeStyle=ink;c.stroke();
  }
  arc(c,0,0,r*.69,3.52,4.685,'#ffda91',2);
  c.restore();
}
function draw(c,r){
  const t=r.t/60,q=rimAt(r),x=q.x,y=q.y,w=q.width;
  sky(c,'#3ab4d1','#ffe5ae',0,350);disc(c,352,171,70,'#ffe6a3');
  clouds(c,t,'#fff7cebf');sea(c,332,t);
  for(let i=0;i<3;i++)gull(c,452+32*i+17*Math.sin(t*.612),132-i*13,9-i,ink);
  rect(c,0,426,960,84,'#9f533b');
  for(let j=0;j<4;j++)rect(c,0,432+17*j,960,13,j%2?'#c0744a':'#df985e');
  line(c,0,476,960,476,paper,3);
  for(let i=0;i<15;i++)line(c,49+i*65,425,38+i*65,492,'#8143377a',2);
  const board=x+w+18;
  rect(c,489,438,435,26,'#3d5264',10,ink,3);
  rect(c,board-38,427,76,33,'#eb675b',7,ink,4);
  for(const i of [-1,1])disc(c,board+i*24,449,7,ink);
  line(c,board,434,board+18,400,'#35445e',21);line(c,board+18,400,board+18,y-68,'#35445e',21);
  line(c,board+18,y-68,board,y-68,'#304565',19);
  rect(c,board-8,y-132,16,140,'#e8faff',4,ink,3);rect(c,board-6,y-82,5,52,'#d7484b');
  const swing=Math.sin(r.swish*.38)*r.swish/25;
  const netH=61+12*Math.abs(swing),left=x-w,right=x+w;
  path(c,[left,y,right,y,x+37+swing*18,y+netH,x-37+swing*18,y+netH],'#f1ffff38','#effaff',2);
  for(let i=0;i<=7;i++)for(const s of [-1,1]){
    const p=x-w+2*w*i/7;
    line(c,p,y,x+clamp((i/7-.5)*76+s*12,-38,38)+swing*18,y+netH,'#f8ffff',2.29);
  }
  line(c,left,y,board,y,ink,12);line(c,left,y,board,y,r.swish?yellow:pink,8);
  // Pivot, calibrated trajectory and last release marker.
  rect(c,89,420,99,57,'#1d4257',10,ink,4);
  for(const i of [-1,1])disc(c,bx+i*31,471,16,ink,'#d2e4ef',4);
  c.save();c.translate(bx,by);c.rotate(-r.angle);
  rect(c,-73,-29,82,58,'#ef6465',9,ink,5);rect(c,-33,-36,26,72,'#ffce72',5,ink,4);
  disc(c,-39,0,11,'#ce674a',ink,3);c.restore();
  if(r.ball){
    const a=r.ball;
    ellipse(c,a.x,490,19,4,'#201c4077');ball(c,a.x,a.y,radius,a.spin);
  }else{
    ball(c,bx,by,radius,r.power);
    const o=launchVector(r);
    for(let i=1;i<=(r.opt[0]?11:19);i++){
      const j=i*2.67,ax=o.x+o.vx*j,ay=o.y+o.vy*j+.5*gravity*j*j;
      disc(c,ax,ay,i%3===0?4.91:3.18,'#fff9ec',ink,1.4);
    }
    if(!r.loading&&r.clock<190)tag(c,'Hold and release',404,382,paper);
  }
  rect(c,0,494,960,46,ink);
  bar(c,298,505,370,23,r.power,r.sign===1?yellow:mint,'#3a465b');
  for(let i=1;i<5;i++)line(c,300+i*73.3,508,300+i*73.3,525,'#091a3499',2);
  if(r.last)star(c,300+r.last.power*366,515,10,paper,4);
  txt(c,Math.round(r.angle*180/Math.PI)+'°',252,518,23,paper);
  txt(c,r.loading?Math.round(r.power*100)+'%':r.ball?'':'POWER',723,518,19,yellow);
  top(c,bank,r,r.shots+' left',r.makes+' in');
}
export const bank={
  id:'bank',number:2,name:'Bank Shot',colors:['#ffac57',mint,'#772c50'],control:'stickAim',
  options:[difficulty('Breezy','Breakers')],blurb:'Seven balls. One restless hoop.',
  tips:['Hold Shoot to charge. Release as the basket moves towards your landing point. The white spark remembers your last power.','Drag Shoot up or down to change the arc. The stick works too. Bank off the glass or earn extra for a clean swish.'],
  dragAim:r=>({x:480,y:98+(1.18-r.angle)/.0011}),
  keys:()=>[['main','Shoot','aim']],init,step,draw
};
