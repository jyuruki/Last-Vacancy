import {clamp,mix} from '../math.js';
import {DT,difficulty,held,pressed,cue,burst,add,end,label,rand,integer,TAU} from './core.js';
import {bar,big,disc,ellipse,grad,line,path,rect,shine,star,tag,top,txt,sky,paper,mint,pink,ink,yellow,ice} from './art.js';

export const moons=['Pebble','Ravel','Arco','Amaranth','Nacre'];
const crust=['#6c6d97','#745471','#476c87','#7d5352','#486a70'];
const ridges=['#afa1ce','#e88b81','#85d5d2','#ffa568','#bcf29b'];
const decks=[{name:'Harbor',dx:23,dy:34,angle:.262},{name:'Frontier',dx:15,dy:23,angle:.191}];
const pads=[635,305,683,247,619];
export const moonHopper={
  id:'moon',number:15,name:'Moon Hopper',colors:['#93f6c2','#ffad77','#24496d'],
  control:'stick',tapAction:'main',keys:()=>[['main','Thrust','up']],
  options:[difficulty(...decks.map(s=>s.name))],
  blurb:'Five soft landings',
  tips:['Steer with the stick. Tap to pulse or hold to climb. Counter-steer to stop drifting.',
    'Set both feet on green. Keep drift, descent and tilt in the green at touchdown. Fuel refills on landing.'],
  init(r){
    Object.assign(r,{world:0,lives:3,touches:0,perfect:0,failed:0,pulses:0,burn:0});
    level(r);
  },
  step,draw,
  attract(r){r.t=370;r.phase='flight';Object.assign(r.p,{x:557,y:227,vy:49,vx:14,angle:.176,power:.75});}
};
function level(r){
  const i=r.world,h=r.opt[0];
  const center=pads[i]+rand(r,-37,37),depth=integer(r,409,463);
  const w=176-i*12-h*27;
  r.pad={x:center,y:depth,left:center-w*.5,right:center+w*.5};
  r.gravity=45+7*i+7*h;
  r.terrain=[];
  for(let n=0;n<17;n++){
    const x=n*60;
    if(Math.abs(x-center)<w/2+42)continue;
    r.terrain.push([x,integer(r,321-(i===4?53:0),481)]);
  }
  r.terrain.push([r.pad.left,depth],[r.pad.right,depth]);r.terrain.sort((a,b)=>a[0]-b[0]);
  const side=center>480?1:-1;
  r.start={x:480-(i?190:42)*side,y:161,vx:side*(23+3*i),vy:3.8};
  reset(r);
}
function reset(r){
  r.phase='orbit';r.clock=0;r.message='';
  r.p={...r.start,fuel:100,angle:0,power:0,side:0,buffer:0};
}
export function landHeight(r,x){
  const t=r.terrain;
  for(let i=1;i<t.length;i++){
    const [ax,ay]=t[i-1],[bx,by]=t[i];
    if(x<=bx)return mix(ay,by,clamp((x-ax)/(bx-ax)));
  }
  return t.at(-1)[1];
}
export function foot(p,sign){
  const c=Math.cos(p.angle),s=Math.sin(p.angle);
  return {x:p.x+sign*20*c-21*s,y:p.y+sign*20*s+21*c};
}
export function landingTest(r,p){
  const left=foot(p,-1),right=foot(p,1),limit=decks[r.opt[0]];
  if(left.x<r.pad.left||right.x>r.pad.right)return 'Both feet on green';
  if(Math.abs(p.vx)>limit.dx)return 'Too much drift';
  if(p.vy>limit.dy||p.vy< -10)return 'Slow your descent';
  if(Math.abs(p.angle)>limit.angle)return 'Level the lander';
  return '';
}
function finish(r,won){
  if(won)add(r,590+r.lives*169);
  end(r,won,won?'Five moons':r.message,r.touches+' / 5 landed  ·  '+r.perfect+' feather-light  ·  '+r.failed+' hard impacts',
    6*r.touches+3*r.perfect+(won?11+6*r.opt[0]:0));
}
function crash(r,text){
  r.phase='wreck';r.clock=0;r.message=text;r.lives--;r.failed++;
  burst(r,r.p.x,r.p.y,'#ff9456',23,5.97,.231,52);cue(r,'hit',.74,.66,18);
}
function down(r){
  const p=r.p,why=landingTest(r,p);
  if(why)return crash(r,why);
  const quality=clamp(1-(Math.abs(p.vx)+Math.abs(p.vy)*.65)/68-.4*Math.abs(p.x-r.pad.x)/(r.pad.right-r.pad.left));
  const soft=Math.abs(p.vx)<9&&p.vy<18&&Math.abs(p.angle)<.139;
  r.last={...p,quality};p.y=r.pad.y-21;p.power=0;p.angle=0;
  r.phase='landed';r.clock=0;r.touches++;r.perfect+=+soft;
  const points=315+Math.round(335*quality+p.fuel*4.5)+(soft?158:0);
  add(r,points);label(r,'+'+points,p.x,r.pad.y-59,yellow,57,33);
  r.message=soft?'Feather-light':'Touchdown';
  burst(r,p.x,r.pad.y,mint,12,3);cue(r,'coin',.672,1.109,9);
}
function flight(r,u){
  const p=r.p;
  if(pressed(u,'main')){p.buffer=6;r.pulses++;}
  const gas=(held(u,'main')||p.buffer>0)&&p.fuel>0;
  if(p.buffer>0)p.buffer--;
  if(gas&&p.power<.196)cue(r,'motor',.842,1.548,4);
  p.power=mix(p.power,+gas,gas?.461:.377);
  p.side=mix(p.side,p.fuel>0?u.x:0,.224);
  p.angle=mix(p.angle,p.side*.444,.158);
  const boost=p.fuel>0?p.power*146:0;
  // Gimballed main bell plus small independent side jets in the vacuum.
  p.vx+=DT*(Math.sin(p.angle)*boost+55*p.side);
  p.vy+=DT*(r.gravity-Math.cos(p.angle)*boost);
  const burn=DT*(11.4*p.power+1.43*Math.abs(p.side));
  p.fuel=Math.max(0,p.fuel-burn);r.burn+=burn;
  p.vx=clamp(p.vx,-141,141);
  const steps=Math.ceil(Math.max(1,Math.hypot(p.vx,p.vy)*DT/1.65));
  for(let n=0;n<steps;n++){
    p.x+=p.vx*DT/steps;p.y+=p.vy*DT/steps;
    if(p.x<49||p.x>911){crash(r,'Stay in the landing zone');return;}
    if(p.y<123){p.y=123;p.vy=Math.max(p.vy,0);}
    const a=foot(p,1),b=foot(p,-1);
    if(a.y>=landHeight(r,a.x)||b.y>=landHeight(r,b.x)||p.y+13>=landHeight(r,p.x)){
      down(r);return;
    }
  }
}
function step(r,u){
  r.clock++;
  if(r.phase==='orbit'){
    if(pressed(u,'main')||Math.abs(u.x)>.159||held(u,'main')||r.clock>157){
      r.phase='flight';r.clock=0;
    }else return;
  }
  if(r.phase==='flight')flight(r,u);
  else if(r.phase==='landed'&&r.clock>88){
    if(r.world===moons.length-1)finish(r,true);
    else{r.world++;level(r);}
  }else if(r.phase==='wreck'&&r.clock>84){
    if(!r.lives)finish(r,false);else reset(r);
  }
}

function world(c,r){
  const stage=r.world,t=r.t;
  sky(c,'#100f2c',crust[stage],0,447);
  for(let i=0;i<99;i++){
    const x=(i*541)%957,y=74+(i*317)%367,w=.44*Math.sin(i*23+t*.029);
    if(i%8)disc(c,x,y,1.1+w,'#faebffc4');
    else star(c,x,y,5+w,paper,4,.394);
  }
  const planet=205+93*Math.sin(t*.0016+stage*3.41),base=211;
  const color=ridges[stage];
  shine(c,planet,base,119,color,.581);
  c.save();c.translate(planet,base);c.rotate(-.272);
  ellipse(c,0,0,113,23,null,color+'a2',10);
  disc(c,0,0,64,grad(c,color,crust[stage],-67,123),color,2);
  c.save();c.beginPath();c.arc(0,0,64,0,TAU);c.clip();
  for(let i=0;i<6;i++){
    const k=(i-2.5)*17;
    line(c,-77,k,77,k+3,i%2?'#ffcf9c57':'#22195455',8+2*Math.cos(i));
  }
  c.restore();
  c.beginPath();c.ellipse(0,0,113,23,0,0,Math.PI);
  c.strokeStyle=paper+'9e';c.lineWidth=7;c.stroke();c.restore();
  for(let i=0;i<9;i++){
    const x=i*141,y=262+67*Math.cos(i*37+stage);
    path(c,[x-244,428,x,y,x+162,427,x+212,540,x-195,540],'#28254e');
    path(c,[x,y,x+162,427,x+60,345],'#463e6a');
  }
  const pathPts=[0,540,...r.terrain.flat(),960,540];
  path(c,pathPts,grad(c,crust[stage],'#252440',314,228),ink,5);
  path(c,r.terrain.flat(),null,color,5,false);
  for(let i=0;i<39;i++){
    const x=(i*149+66)%948,y=landHeight(r,x)+24+(i*61)%108;
    if(y>538)continue;
    ellipse(c,x,y,9+(i%6)*4,7,'#36305577',color+'73',2);
  }
  const d=r.pad;
  rect(c,d.left-2,d.y-4,d.right-d.left+4,25,'#204355',6,ink,3);
  rect(c,d.left,d.y-4,d.right-d.left,7,mint,3);
  const w=d.right-d.left;
  for(let i=-1;i<=1;i++)path(c,[d.x+i*25-6,d.y+7,d.x+i*25,d.y+13,d.x+i*25+6,d.y+7],null,mint,3,false);
  for(const side of [1,-1]){
    const x=d.x+w*side/2;
    shine(c,x,d.y-12,45,mint,.413);
    rect(c,x-4,d.y-19,8,19,ink,2);
    disc(c,x,d.y-20,6,t%45<22?mint:paper,ink,2);
  }
}
function ship(c,r){
  const p=r.p,t=r.t;
  if(r.phase==='wreck'){
    for(let i=0;i<7;i++){
      c.save();const u=r.clock;
      c.translate(p.x+Math.cos(i*7)*3.81*u,p.y+(i%3-2.7)*u+.123*u*u);
      c.rotate(i+u*.162);rect(c,-7,-6,16,9,i%2?yellow:paper,2,ink,3);c.restore();
    }
    return;
  }
  if(r.phase!=='landed'){
    c.save();c.setLineDash([3,6]);
    const y=landHeight(r,p.x)-9;
    line(c,p.x,p.y+26,p.x,y,paper+'6b',2);
    line(c,p.x,p.y-37,p.x+p.vx*.5,p.y-37,Math.abs(p.vx)<=decks[r.opt[0]].dx?mint:pink,3);
    c.restore();
    ellipse(c,p.x,y,16,4,ink+'98');
  }
  c.save();c.translate(p.x,p.y);c.rotate(p.angle);
  if(p.power>.025){
    const h=(26+5*Math.sin(t*1.69))*p.power;
    shine(c,0,24,39,yellow,.6);
    path(c,[-9,14,8,14,13,31,4,25,0,23+h,-10,28],pink);
    path(c,[-7,15,6,15,0,21+.767*h],yellow);
    path(c,[-5,15,5,15,0,19+.34*h],paper);
  }
  if(Math.abs(p.side)>.19){
    const s=p.side>0?-1:1;
    path(c,[s*18,-7,s*(27+11*Math.abs(p.side)),-1,s*21,2],ice);
  }
  for(const sign of [-1,1]){
    line(c,sign*8,6,sign*20,21,ink,6);line(c,sign*8,6,sign*20,21,paper,2.5);
    rect(c,sign*20-8,17,16,6,yellow,2,ink,2);
    rect(c,sign*21-6,-11,12,20,yellow,4,ink,3);
    line(c,sign*18,-8,sign*23,-8,paper,2);
  }
  path(c,[-6,7,-12,17,12,17,6,7],'#6672a2',ink,3);
  line(c,0,-20,0,-34,ink,4);disc(c,0,-35,4.3,r.clock%44<22?pink:paper,ink,2);
  rect(c,-18,-24,36,35,paper,12,ink,3);
  rect(c,-13,-17,26,17,'#2c72aa',7,ink,3);
  line(c,-8,-7,-4,-13,ice,3);
  line(c,-8,5,6,5,'#28638c',2);
  c.restore();
}
function readings(c,r){
  const h=decks[r.opt[0]],p=r.p;
  rect(c,80,66,800,48,'#121733f2',19);
  const entries=[['Drift',p.vx,h.dx],['Down',p.vy,h.dy],['Tilt',p.angle*180/Math.PI,h.angle*180/Math.PI]];
  for(let i=0;i<entries.length;i++){
    const [name,v,max]=entries[i],x=99+204*i;
    const good=Math.abs(v)<=max,col=good?mint:pink;
    txt(c,name,x,91,21,paper,'left',900,69);
    txt(c,(v<-.5?i===1?'↑':'←':v>.5?i===1?'↓':'→':'')+Math.round(Math.abs(v))+(i===2?'°':''),x+103,91,22,col);
    line(c,x+152,81,x+152,101,'#8386a0',2);
    txt(c,Math.round(max),x+161,91,18,'#c4c5d6','left');
  }
  txt(c,'Fuel',744,91,20,paper);bar(c,775,83,85,16,p.fuel/100,p.fuel<23?pink:yellow,'#454969');
  if(r.phase==='wreck'||r.phase==='landed'){
    big(c,r.message,480,224,49,r.phase==='wreck'?pink:mint);
  }else{
    if(r.phase==='orbit')tag(c,'Steer to start',480,244,paper,ink,25);
    if(p.y+90<r.pad.y&&Math.abs(p.x-r.pad.x)<223){
      path(c,[r.pad.x-9,r.pad.y-46,r.pad.x,r.pad.y-35,r.pad.x+9,r.pad.y-46],null,mint,4,false);
    }
    if(!r.world&&r.clock<269)tag(c,'Keep all three green',480,510,paper,ink,21);
  }
  top(c,moonHopper,r,(r.world+1)+' / 5  ·  '+moons[r.world],r.lives+' LIVES');
}
function draw(c,r){
  world(c,r);ship(c,r);readings(c,r);
}
