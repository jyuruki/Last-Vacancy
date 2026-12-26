import {clamp,mix} from '../math.js';
import {difficulty,pressed,toward,rand,add,burst,cue,end,label} from './core.js';
import {bar,big,disc,grad,line,path,rect,shine,star,tag,top,txt,ink,paper,mint,pink,ice,yellow,grape} from './art.js';

export const left=110,right=850,ceiling=78,paddleY=445,radius=9;
const tiles=[
  ['11111211111','11.1m1w1.11','1.1111111.1','11.1.2.1.11','1.1.1s1.1.1'],
  ['211..1..112','11111111111','.1m2.2.2w1.','..111s111..','...2.1.2...','....111....','.....m.....'],
  ['2211w1m1122','1.1122211.1','1s..111..s1','12.2.1.2.21','.1.1.1.1.1.','11.21112.11','w..1m1m1..w']
];
const tint=[pink,'#ffab55',yellow,mint,ice,grape,'#e382cd'];
const items={s:['Guard',mint],w:['Wide',yellow],m:['Split',ice]};
const speed=r=>(5.95+r.opt[1]*1.422+Math.min(1.667,r.returns*.061));
export const brickBlitz={
  id:'brick',number:16,name:'Brick Blitz',colors:['#ff97bd','#71efff','#4c2461'],
  blurb:'Bank a shot into every corner',
  control:'direct',options:[{label:'Wall',values:['Dunes','Heart','Crown']},difficulty('Classic','Turbo')],
  tips:['Drag anywhere to move. Tap Launch. The ends of the paddle send the ball out wider.',
    'Catch Split, Wide and Guard. Every return charges Pulse. Fire under a stubborn brick.'],
  keys:r=>r.phase==='serve'?[['main','Launch','up']]:[['main','Pulse','flask']],
  init(r){
    Object.assign(r,{wall:[],paddle:480,startX:480,aim:480,w:146,dx:0,normal:r.opt[1]?119:153,
      balls:[],shots:[],prizes:[],guard:0,wide:0,returns:0,fired:0,caught:0,charge:0,
      combo:0,best:0,broken:0,impacts:0,launched:0,lives:3,served:0,clock:0,pointer:null,quiet:0});
    const rows=tiles[r.opt[0]];
    for(const [j,line] of rows.entries())for(const [i,k] of [...line].entries()){
      if(k==='.')continue;
      r.wall.push({x:150+66*i,y:107+j*28,w:62,h:24,color:tint[j],k,hp:k==='2'?2:1,blink:0});
    }
    r.count=r.wall.length;r.w=r.normal;serve(r);
  },
  step,draw,
  attract(r){
    r.t=260;r.phase='rally';r.balls=[{x:517,y:296,dx:2,dy:-6},{x:276,y:354,dx:-4,dy:5}];r.paddle=367;r.charge=82;
    r.prizes=[{k:'m',x:371,y:298}];
    for(const b of r.wall)if(Math.abs(b.x-465)<112&&b.y>163)b.hp=0;
  }
};
function serve(r){
  r.phase='serve';r.clock=0;r.balls=[];r.prizes=[];r.shots=[];r.combo=0;
  r.pointer=null;r.serve=rand(r,.19,.574)*(r.launched%2===0?1:-1);
}
function launch(r){
  r.phase='rally';r.clock=0;r.launched++;r.combo=0;
  const angle=clamp(r.serve+r.dx*.031,-1.01,1.01),v=speed(r);
  r.balls.push({x:r.paddle,y:paddleY-radius-1,dx:Math.sin(angle)*v,dy:-Math.cos(angle)*v});
  cue(r,'bounce',.712,1.35,6);
}
function steer(r,u){
  let go=pressed(u,'main');
  const aim=x=>{r.aim=x;};
  for(const [op,id,x] of u.points){
    if(op===1&&!r.pointer){
      r.pointer={id,x,anchor:r.paddle,t:r.t,drag:false};
      continue;
    }
    const q=r.pointer;
    if(!q||q.id!==id)continue;
    if(op===4){r.pointer=null;aim(r.paddle);continue;}
    const delta=x-q.x;
    if(Math.abs(delta)>6)q.drag=true;
    if(q.drag)aim(q.anchor+delta*1.227);
    else if(op===3){
      if(r.phase==='serve'&&r.t-q.t<27)go=true;
      else aim(x);
    }
    if(op===3)r.pointer=null;
  }
  if(Math.abs(u.x)>.12)aim(r.paddle+u.x*11.6);
  r.startX=r.paddle;
  r.aim=clamp(r.aim,left+r.w*.5,right-r.w*.5);
  r.paddle=toward(r.paddle,r.aim,34.4);r.dx=r.paddle-r.startX;
  if(go){
    if(r.phase==='serve')launch(r);
    else if(r.charge>=100){
      r.charge=0;r.fired++;
      for(const d of [-1,1])r.shots.push({x:r.paddle+d*r.w*.374,y:paddleY-5});
      cue(r,'spark',.79,.784,8);
    }else label(r,'Pulse '+Math.floor(r.charge)+'%',r.paddle,401,paper,25,19);
  }
}
// First hit of the swept disc. Use face tests for long edges and circle
// roots only in the four corner quadrants to preserve shallow bank shots.
export function sweep(x,y,dx,dy,box,rad=radius){
  const l=box.x-box.w/2,h=box.x+box.w/2,t=box.y-box.h/2,b=box.y+box.h/2;
  if(Math.max(x,x+dx)<l-rad||Math.min(x,x+dx)>h+rad||
     Math.max(y,y+dy)<t-rad||Math.min(y,y+dy)>b+rad)return null;
  let best=null;
  const take=(f,nx,ny)=>{
    if(f<-.000001||f>1||best&&best.f<=f||dx*nx+dy*ny>=-1e-7)return;
    best={f:Math.max(0,f),nx,ny};
  };
  if(dx){
    const f=(dx>0?l-rad-x:h+rad-x)/dx,hy=y+dy*f;
    if(hy>=t&&hy<=b)take(f,dx>0?-1:1,0);
  }
  if(dy){
    const f=(dy>0?t-rad-y:b+rad-y)/dy,hx=x+dx*f;
    if(hx>=l&&hx<=h)take(f,0,dy>0?-1:1);
  }
  if(best)return best;
  const len=dx*dx+dy*dy;
  if(!len)return null;
  for(const sx of [-1,1])for(const sy of [-1,1]){
    const ax=x-(sx<0?l:h),ay=y-(sy<0?t:b);
    const front=ax*dx+ay*dy;
    if(front>0)continue;
    const disc=front*front-len*(ax*ax+ay*ay-rad*rad);
    if(disc<0)continue;
    const f=(-front-Math.sqrt(disc))/len;
    const cx=ax+dx*f,cy=ay+dy*f;
    if(cx*sx<-.000001||cy*sy<-.000001)continue;
    take(f,cx/rad,cy/rad);
  }
  return best;
}
export function angleOff(r,offset){
  const a=clamp(offset*1.101+clamp(r.dx*.019,-.227,.227),-1.194,1.194);
  return Math.abs(a)<.068?(a<0?-.068:.068):a;
}
function block(r,b){
  if(!b.hp)return;
  b.hp--;b.blink=6;r.impacts++;r.quiet=0;r.charge=Math.min(100,r.charge+6);
  cue(r,b.hp?'clank':'glass',b.hp?.629:.48,1+(b.y-150)*.003,4);
  if(b.hp){burst(r,b.x,b.y,paper,6,2.34,.18,13);add(r,18);return;}
  r.broken++;r.combo++;r.best=Math.max(r.best,r.combo);
  burst(r,b.x,b.y,b.color,12,3.48,.128,19);
  add(r,104+Math.min(9,r.combo-1)*23);
  if(items[b.k])r.prizes.push({x:b.x,y:b.y,k:b.k});
}
function rollBall(r,q){
  let leftT=1;
  for(let n=0;n<6&&leftT>.00001;n++){
    const dx=q.dx*leftT,dy=q.dy*leftT;
    let hit=null;
    const check=(test,kind,brick=null)=>{
      if(!test||test.f<-.0001||test.f>1||hit&&hit.f<=test.f)return;
      hit={...test,kind,brick};
    };
    if(dx<0)check({f:(left+radius-q.x)/dx,nx:1,ny:0},'wall');
    if(dx>0)check({f:(right-radius-q.x)/dx,nx:-1,ny:0},'wall');
    if(dy<0)check({f:(ceiling+radius-q.y)/dy,nx:0,ny:1},'wall');
    if(dy>0){
      const paddleStart=mix(r.startX,r.paddle,1-leftT);
      if(q.y<=paddleY){
        check(sweep(q.x,q.y,dx-r.dx*leftT,dy,{x:paddleStart,y:paddleY+9,w:r.w,h:18}),'paddle');
      }
      if(r.guard)check({f:(473-q.y)/dy,nx:0,ny:-1},'guard');
    }
    if(q.y<323)for(const b of r.wall){
      if(!b.hp)continue;
      check(sweep(q.x,q.y,dx,dy,b),'brick',b);
    }
    if(!hit){q.x+=dx;q.y+=dy;break;}
    const {f,nx,ny,kind}=hit;
    q.x+=dx*f;q.y+=dy*f;leftT*=1-f;
    if(kind==='paddle'){
      const at=mix(r.startX,r.paddle,1-leftT);
      const angle=angleOff(r,(q.x-at)/(r.w*.5+radius));
      r.returns++;r.combo=0;r.charge=Math.min(100,r.charge+19);
      const v=speed(r);q.dx=v*Math.sin(angle);q.dy=-v*Math.cos(angle);
      q.y=paddleY-radius-.08;burst(r,q.x,q.y,ice,7,2,.15,11);cue(r,'bounce',.634,1.28,6);
    }else{
      const dot=q.dx*nx+q.dy*ny;
      q.dx-=2*dot*nx;q.dy-=2*dot*ny;
      q.x+=nx*.03;q.y+=ny*.03;
      if(kind==='brick')block(r,hit.brick);
      else if(kind==='guard'){
        r.guard--;q.dy=-Math.abs(q.dy);cue(r,'parry',.611,.927,12);burst(r,q.x,q.y,mint);
      }else cue(r,'tap',.32,.839);
    }
    // Clamp grazing angles so a ball cannot orbit horizontally forever.
    const v=Math.hypot(q.dx,q.dy);
    if(Math.abs(q.dy)<v*.243){q.dy=(Math.sign(q.dy)||1)*v*.243;q.dx=Math.sign(q.dx)*Math.sqrt(v*v-q.dy*q.dy);}
    if(Math.abs(q.dx)<v*.048){q.dx=(Math.sign(q.dx)||1)*v*.048;q.dy=Math.sign(q.dy)*Math.sqrt(v*v-q.dx*q.dx);}
  }
}
function receive(r,k){
  const [name,col]=items[k];
  if(k==='s')r.guard=Math.min(3,r.guard+1);
  if(k==='w')r.wide=658;
  if(k==='m'&&r.balls.length){
    const b=r.balls[0];
    for(const s of [-1,1]){
      if(r.balls.length>=5)break;
      const a=Math.atan2(b.dy,b.dx)+s*.494,v=speed(r);
      r.balls.push({x:b.x,y:b.y,dx:Math.cos(a)*v,dy:Math.sin(a)*v});
    }
  }
  r.caught++;add(r,115);label(r,name,r.paddle,406,col,39,23);cue(r,'coin',.79,1.117,10);
}
function done(r,won){
  if(won)add(r,672+r.lives*273);
  end(r,won,won?'Wall cleared':'Last ball',r.broken+' / '+r.count+' bricks  ·  '+r.returns+' returns  ·  Best chain '+r.best,
    Math.floor(r.broken*.512)+Math.min(12,r.best)+(won?15+r.opt[1]*6+r.lives:0));
}
function step(r,u){
  r.clock++;
  if(r.phase==='lost'){
    if(r.clock>46){if(!r.lives)done(r,false);else serve(r);}
    return;
  }
  if(r.wide)r.wide--;r.w=toward(r.w,r.normal+(r.wide?65:0),5);
  steer(r,u);
  if(r.phase==='serve'){
    if(r.clock>1361)done(r,false);
    return;
  }
  r.quiet++;
  for(const b of r.wall)if(b.blink)b.blink--;
  r.shots=r.shots.filter(s=>{
    s.y-=14;
    const b=r.wall.find(b=>b.hp&&Math.abs(s.y-b.y)<=17&&Math.abs(s.x-b.x)<=b.w*.5+3);
    if(b){block(r,b);return false;}
    return s.y>ceiling;
  });
  for(const ball of r.balls)rollBall(r,ball);
  r.balls=r.balls.filter(b=>b.y<499);
  r.prizes=r.prizes.filter(b=>{
    b.y+=2.633;
    if(Math.abs(r.paddle-b.x)<r.w/2+15&&Math.abs(b.y-paddleY)<15){receive(r,b.k);return false;}
    return b.y<487;
  });
  if(r.broken===r.count){done(r,true);return;}
  if(!r.balls.length){r.phase='lost';r.lives--;r.clock=0;cue(r,'thud',.62,.756,14);}
}

function gem(c,k,x,y,scale=1){
  const col=items[k][1];
  c.save();c.translate(x,y);c.scale(scale,scale);
  if(k==='s')path(c,[-10,-7,0,-11,10,-7,9,3,0,11,-9,3],col,ink,3);
  if(k==='m')for(const [x,y] of [[-7,5],[7,5],[0,-6]])disc(c,x,y,6.4,col,ink,2.8);
  if(k==='w')path(c,[-14,0,-5,-9,-5,-4,5,-4,5,-9,14,0,5,9,5,4,-5,4,-5,9],col,ink,2.6);
  c.restore();
}
function blockFace(c,b){
  if(!b.hp)return;
  const {x,y,color,k}=b;
  const fill=b.blink?paper:k==='2'&&b.hp===1?'#96a7d6':color;
  rect(c,x-31,y-12,62,24,fill,5);
  path(c,[x-31,y-8,x-26,y-12,x+26,y-12,x+31,y-8,x+21,y-4,x-21,y-4],'#ffffff6b');
  path(c,[x-31,y-7,x-24,y-2,x-23,y+4,x+23,y+4,x+30,y-4,x+30,y+8,x+26,y+12,x-26,y+12,x-31,y+8],'#50104f5c');
  if(k==='2'){
    if(b.hp>1){
      rect(c,x-27,y-9,54,17,'#170e39ac',4,ink,2);
      for(const d of [-8,8])path(c,[x+d-6,y,x+d,y-6,x+d+6,y,x+d,y+6],paper,null);
    }else path(c,[x-11,y-11,x-3,y-3,x-8,y,x+3,y+2,x+12,y+11],null,ink,2.5,false);
  }else if(items[k]){
    rect(c,x-19,y-11,38,22,ink,9);gem(c,k,x,y,.81);
  }else path(c,[x-18,y+4,x-6,y-9,x+8,y-9,x-4,y+4],'#ffffff30');
}
function orb(c,x,y,dx=0,dy=0){
  if(dx||dy)for(let i=6;i>0;i--)disc(c,x-dx*i*.83,y-dy*i*.83,radius*(1-i*.111),i>3?'#ff499341':'#ff9c53ad');
  shine(c,x,y,32,'#ff9b3e',.46);
  disc(c,x,y,radius,yellow,paper,2.4);disc(c,x-2,y-2,5.2,paper);
}
function draw(c,r){
  const ready=r.charge>=100,t=r.t*.041,p=r.paddle;
  rect(c,0,0,960,540,grad(c,'#201737','#110f28'));
  rect(c,left,ceiling,right-left,402,grad(c,'#1b133c','#461e5b'));
  c.save();c.beginPath();c.rect(left,ceiling,right-left,402);c.clip();
  const hue=[pink,ice,grape][r.opt[0]];
  shine(c,480,326,252,hue,.183);
  for(let i=0;i<50;i++){
    const x=hand(i,173,735)+110,y=hand(i,281,326)+79;
    if(i%6===0)star(c,x,y,2+.9*Math.sin(i+t),'#ffe7f8aa');
    else disc(c,x,y,1+i%3*.33,'#ddbffe7d');
  }
  disc(c,480,360,101,hue+'37');
  for(let i=0;i<7;i++)line(c,379,318+i*12,581,318+i*12,'#341e55',1.4+i*.83);
  for(let i=0;i<29;i++){
    const y=351-Math.abs(i-14)*2.9-hand(i,49,56);
    rect(c,105+27*i,y,31,140,'#221741');
    rect(c,110+27*i,y+5,19,2,'#c879bd74');
    if(i%3===0)rect(c,114+27*i,y-11,13,12,'#221741');
  }
  rect(c,left,370,right-left,119,'#191336');
  for(let i=-10;i<=10;i++)line(c,480+i*11,370,480+i*126,486,'#71357980',2);
  for(const y of [370,375,383,395,412,438,474])line(c,left,y,right,y,'#8d479186',2);
  line(c,left,370,right,370,hue+'9e',2);
  for(const b of r.wall)blockFace(c,b);
  for(const q of r.prizes){
    const col=items[q.k][1];
    shine(c,q.x,q.y,33,col,.38);
    disc(c,q.x,q.y,18,ink,col,3);gem(c,q.k,q.x,q.y,1.09);
  }
  if(r.guard){
    line(c,left,477,right,477,mint,6);
    for(let j=1;j<36;j++)path(c,[left+20*j-6,476,left+20*j,471,left+20*j+6,476],null,mint,2.5,false);
  }
  if(r.phase==='serve'){
    const a=clamp(r.serve+r.dx*.031,-1.01,1.01);
    for(let i=1;i<=7;i++)disc(c,p+Math.sin(a)*i*17,435-Math.cos(a)*i*17,4.2-i*.32,paper);
    orb(c,p,435);
    if(!r.launched)tag(c,'Drag to steer   ·   Tap to launch',480,319,paper,'#100e27e8',24,462);
    else tag(c,'Serve again',480,319,yellow);
  }
  for(const b of r.balls)orb(c,b.x,b.y,b.dx,b.dy);
  for(const q of r.shots){
    line(c,q.x,q.y,q.x,q.y+18,ice,8);line(c,q.x,q.y-2,q.x,q.y+14,paper,3.2);
  }
  if(Math.abs(r.aim-p)>10)rect(c,r.aim-r.w/2,paddleY+4,r.w,15,ice+'49',10);
  const w=r.w,col=r.wide?yellow:ice;
  rect(c,p-w/2,445,w,18,col,9,paper,2.4);
  rect(c,p-w/2+5,454,w-10,6,'#13104c78',6);
  rect(c,p-16,444,32,19,ink,7,col,2.6);star(c,p,453,8,ready?yellow:paper);
  for(const s of [-1,1]){
    for(let i=0;i<2;i++){
      const x=p+s*(w*.5-17-i*11);
      path(c,[x-s*5,449,x,454,x-s*5,459],null,ink,3.6,false);
    }
    if(ready){
      const x=p+s*w*.374;
      rect(c,x-6,436,12,12,pink,4,paper,1.9);
      shine(c,x,436,27,pink);
    }
  }
  if(r.phase==='lost')big(c,r.lives?'Ball lost':'Last ball',480,336,43,paper);
  c.restore();
  line(c,left-2,ceiling-3,right+2,ceiling-3,'#bc8dff',4);
  for(const x of [left-3,right+3]){
    line(c,x,ceiling,x,478,ice,5);
    for(let i=0;i<7;i++)line(c,x,92+i*56,x,112+i*56,paper,5);
  }
  txt(c,'BALLS',54,111,18,paper);
  for(let i=0;i<3;i++){
    if(i<r.lives)orb(c,54,144+i*34);
    else disc(c,54,144+i*34,radius,ink,'#b095bf',2.5);
  }
  txt(c,'PULSE',906,111,18,ready?yellow:ice);
  for(let i=0;i<10;i++)rect(c,884,296-i*18,44,13,i*10<r.charge?(ready?yellow:ice):'#413962',3);
  if(ready)big(c,'FIRE',906,342,23,yellow,82);
  if(r.combo>1){txt(c,'CHAIN',54,279,17,hue);big(c,'×'+r.combo,54,315,31,paper,88);}
  let ix=212;
  for(const k of ['m','w','s']){
    const col=items[k][1];
    gem(c,k,ix,507);
    txt(c,items[k][0]+(k==='s'&&r.guard?' ×'+r.guard:k==='w'&&r.wide?' '+Math.ceil(r.wide/60)+'s':''),ix+21,508,22,col,'left',900,126);
    ix+=184;
  }
  if(r.wide)bar(c,414,524,95,9,r.wide/658,yellow);
  top(c,brickBlitz,r,brickBlitz.options[0].values[r.opt[0]]+(r.opt[1]?'  +':''),r.broken+' / '+r.count);
}
function hand(i,a,n){return (i*a+83)%n;}
