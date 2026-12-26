import {clamp,mix} from '../math.js';
import {TAU,DT,held,pressed,released,cancelled,toward,rand,add,burst,cue,end,label,difficulty} from './core.js';
import {rect,disc,path,tag,line,ellipse,star,grad,sky,sea,shine,clouds,gull,big,bar,top,txt,paper,mint,ink,ice,pink,yellow,grape} from './art.js';

// Metres along the course, signed corner strength and a rolling grade.
// The same profile drives the projected road, anticipatory arrows and tyre forces.
export const courses=[
  {name:'Gull Run',len:900,grade:1.77,bends:[
    [56,185,.74],[207,303,-.8],[313,388,.73],[417,566,1],
    [604,721,-.92],[755,847,.67]
  ]},
  {name:'Moonrise',len:1120,grade:3.18,bends:[
    [46,178,-1],[188,265,.916],[300,451,-1.21],[468,537,.89],
    [551,628,-.91],[663,756,1.04],[790,943,1.23],[956,1064,-1.04]
  ]}
];
export function curve(course,distance){
  const d=(distance%course.len+course.len)%course.len;
  for(const [a,b,k] of course.bends){
    if(d<a)return 0;
    if(d<b){
      const f=Math.min(1,(d-a)/23,(b-d)/23);
      return k*f*f*(3-2*f);
    }
  }
  return 0;
}
function grade(course,d){
  const p=TAU*d/course.len;
  return course.grade*(1.47*Math.sin(3*p)+.68*Math.cos(5*p));
}
const tones=[pink,yellow,grape,ice],items=['Nitro','Shell','Star'],glint=[ice,mint,yellow];
const countdown=114,bracket=['1ST','2ND','3RD','4TH'];
const centis=t=>Math.max(0,t/60).toFixed(2)+'s';
export const pierCircuit={
  number:5,name:'Pier Circuit',id:'circuit',colors:['#62e5fa','#ffbb54','#125273'],control:'stick',
  options:[{label:'Course',values:courses.map(t=>t.name)},difficulty('Club','Pro')],
  blurb:'Two laps on the sea road',
  tips:['Auto gas. Steer left or right. Brake for the chevrons. Hold Drift into a bend and release on the exit for a boost.',
    'Collect a blue nitro or green shield. Tap Item to use it. Gold stars pay immediately.'],
  keys:()=>[['main','Drift','slide'],['second','Brake','brake'],['alt','Item','flask']],
  audio:({g})=>{
    const stop=()=>{g.sound.hum('tide-engine',60,0);g.sound.hum('tide-slide',700,0,true);};
    return {pause:stop,dispose:stop,step:r=>{
      if(r.end){stop();return;}
      if(r.t%4===0){
        g.sound.hum('tide-engine',77+2.8*r.v+18*(r.v%11)/11,.029+r.v*.0007);
        g.sound.hum('tide-slide',1080,r.drift?.052:0,true);
      }
    }};
  },
  init(r){
    const c=courses[r.opt[0]];
    Object.assign(r,{x:0,v:0,vx:0,steer:0,d:0,bump:0,rank:4,slip:0,boost:0,guard:0,drift:0,charge:0,
      drifts:0,picks:0,items:0,shielded:0,brake:false,slot:-1,lap:1,first:0,clock:0,
      rivals:[-.49,.49,-.13].map((x,i)=>({x,d:8+i*5,v:0,side:x,off:rand(r,0,TAU),cool:0,finish:0})),road:[]});
    for(let lap=0;lap<2;lap++){
      let i=0;
      for(let d=29;d<c.len-14;d+=rand(r,67,86)){
        const k=i===0?0:(i+lap)%3,lane=i===0?0:Math.round(rand(r,-1.34,1.34))*.512;
        r.road.push({d:d+lap*c.len,lane,k});i++;
      }
    }
  },
  step:drive,draw,
  attract(r){r.t=countdown+185;r.d=52;r.x=.32;r.v=36;r.drift=1;r.steer=.82;r.charge=.697;r.guard=165;r.slot=0;
    for(const [i,a] of r.rivals.entries())a.d=57+i*4.21;}
};
function boost(r,n){
  r.boost=clamp(r.boost+n,0,189);cue(r,'charge',.74,1.13,9);
  burst(r,480+r.x*100,407,ice,14,6);
}
function drive(r,u){
  const c=courses[r.opt[0]],hard=r.opt[1],goal=c.len*2;
  if(r.t<=countdown){
    if((countdown-r.t)%38===0)cue(r,'button',.62,r.t===countdown?1.55:.8,5);
    return;
  }
  r.clock++;
  const turn=curve(c,r.d),bend=Math.abs(turn),sliding=held(u,'main'),slow=held(u,'second');
  r.brake=slow;
  r.steer=toward(r.steer,u.x,.142);
  for(const key of ['bump','boost','guard','slip'])if(r[key]>0)r[key]--;
  if(pressed(u,'alt')&&r.slot!==-1){
    if(r.slot===0)boost(r,75);
    else{r.guard=246;cue(r,'glass',.8,.83,11);}
    r.slot=-1;r.items++;
  }
  if(sliding&&r.v>15&&Math.abs(r.steer)>.215){
    r.drift=Math.sign(r.steer);
    if(turn*r.steer>.122&&r.v>16){
      const previous=r.charge;
      r.charge=clamp(r.charge+DT*(.34+.711*bend)*Math.min(1,.65+Math.abs(r.steer)));
      if(r.charge>=.226&&previous<.226)cue(r,'spark',.54,1.22,4);
      if(r.charge===1&&previous<1)cue(r,'coin',.6,1.35,8);
    }
  }else r.drift=0;
  if(!sliding||cancelled(u,'main')){
    if(released(u,'main')&&!cancelled(u,'main')&&r.charge>.225){
      boost(r,Math.round(21+65*r.charge));r.drifts++;
      add(r,Math.round(136*r.charge),480,343);label(r,'BOOST',483,315,ice,33);
    }
    r.drift=0;r.charge=0;
  }
  const target=slow?9:r.boost?51:r.slip?40:36.5;
  const rate=slow?.469:r.boost?.481:r.v>target?.152:.196;
  r.v=toward(r.v,target,rate);
  if(r.drift&&!r.boost)r.v=Math.max(0,r.v-.065);
  const speed=r.v/36.5;
  const steering=r.steer*(r.drift?1.14:1.026)*clamp(speed*1.39,0,1.032);
  const ease=hard?1:.85;
  // Sliding trades a little straight-line speed for more yaw authority and momentum.
  r.vx=mix(r.vx,(steering-turn*speed*speed*(r.drift?.626:.749))*ease,r.drift?.089:.164);
  r.x+=r.vx*DT;
  if(Math.abs(r.x)>1){
    r.x=Math.sign(r.x)*.991;
    if(!r.bump){
      const side=Math.sign(r.x);
      if(r.guard){r.guard=0;r.shielded++;cue(r,'glass',.91,1.46);}
      else{r.v*=.617;r.boost=0;r.charge=0;cue(r,'thud',.78,1,18);}
      r.vx=-side*.94;r.bump=26;
      burst(r,480+side*194,418,yellow,16,7);
    }
  }
  r.d+=r.v*DT;
  for(const obj of r.road){
    if(obj.hit||Math.abs(obj.d-r.d)>1.728||Math.abs(obj.lane-r.x)>.229)continue;
    if(r.slot!==-1&&obj.k<2)continue;
    obj.hit=true;r.picks++;
    if(obj.k<2)r.slot=obj.k;
    add(r,obj.k===2?210:55);
    label(r,obj.k===2?'★  +210':items[obj.k]+' ready',452,313,glint[obj.k],45,26);
    cue(r,'coin',.744,obj.k===2?1.24:.89,7);
    burst(r,480+100*r.x,356,glint[obj.k],21,5.3);
  }
  for(const [i,a] of r.rivals.entries()){
    if(a.finish)continue;
    const k=curve(c,a.d+15),corner=curve(c,a.d);
    const top=31.74+i*1.325+hard*4.486-3.71*Math.abs(corner)+1.193*Math.sin(r.t*.017+a.off);
    a.v=toward(a.v,top,.17+.016*i+hard*.028);
    a.d+=a.v*DT;
    if(a.d>=goal){a.finish=r.clock;continue;}
    const target=a.side+.221*k+.205*Math.sin(r.t*.016+a.off);
    a.x=toward(a.x,target,.0148);
    const dx=r.x-a.x,dz=a.d-r.d;
    if(dz>3.8&&dz<13.55&&Math.abs(dx)<.19)r.slip=14;
    if(a.cool)a.cool--;
    if(!a.cool&&Math.abs(dz)<3.49&&Math.abs(dx)<.291){
      const n=dx>0?1:-1;
      a.cool=46;
      r.vx=n*1.145;a.x=clamp(a.x-n*.32,-.85,.85);r.x=clamp(r.x+n*.06,-1,1);
      if(r.guard||r.boost){
        a.v*=.564;r.shielded++;cue(r,'clank',.43,1.27);
      }else{
        if(dz>0)r.v*=.841;
        else a.v*=.817;
        cue(r,'slap',.58,.93,6);
      }
    }
  }
  r.rank=1+r.rivals.filter(a=>a.d>r.d||a.finish).length;
  if(r.lap===1&&r.d>=c.len){
    r.first=r.clock;r.lap=2;add(r,215);cue(r,'horn',.54,1.29);label(r,'FINAL LAP  ·  '+centis(r.first),480,211,yellow,85,35);
  }
  if(r.d>=goal){
    if(r.engaged<54&&r.drifts===0){r.score=0;end(r,false,'No lap registered','Use the stick to steer through the bends',0);return;}
    const best=Math.min(r.first,r.clock-r.first);
    add(r,Math.max(0,Math.round((goal/27-r.clock/60)*55))+(5-r.rank)*365);
    end(r,r.rank===1,bracket[r.rank-1]+'  ·  '+centis(r.clock),
      c.name+'  ·  Fast lap '+centis(best)+'  ·  '+r.drifts+' drift boosts  ·  '+r.picks+' pickups',
      [23,15,9,4][r.rank-1]+Math.min(23,Math.floor(r.score/245))+hard*3);
  }else if(r.clock>=7140)end(r,false,'Out of time',Math.floor(r.d)+' m  ·  '+r.drifts+' boosts',Math.min(6,r.drifts));
}

function coupe(c,x,y,s,k,angle=0,brake=false,fire=0,guard=false){
  const paint=tones[k];
  c.save();c.translate(x,y);c.scale(s,s);
  ellipse(c,0,-3,112,18,'#100e24a8');
  c.transform(1,0,-.41*angle,1,0,0);
  for(const sign of [-1,1]){
    rect(c,sign*76-16,-37,32,42,'#16122a',5);
    rect(c,sign*74-14,-33,29,32,'#222341',4);
  }
  path(c,[-99,-47,-80,-61,-55,-93,-40,-101,42,-101,57,-93,80,-61,99,-47,93,-12,78,-5,-78,-5,-93,-13],paint,ink,4);
  path(c,[-76,-58,-49,-91,46,-91,76,-58],grad(c,'#416789','#131c34',-92,38),ink,2.7);
  path(c,[-63,-68,-45,-89,-11,-89,-38,-68],ice+'43');
  line(c,-62,-59,62,-59,'#1c243d',4.7);
  rect(c,-9,-99,18,13,'#fcfaf1',1);
  for(const side of [-1,1]){
    rect(c,side*91-9,-62,20,12,paint,5,ink,3);
    rect(c,side*62-4,-72,9,19,ink,2);
  }
  rect(c,-98,-77,196,11,'#293248',4,ink,2);
  rect(c,-93,-76,186,3,paper,2);
  path(c,[-95,-48,-65,-53,65,-53,95,-48,91,-13,77,-6,-77,-6,-91,-13],paint);
  rect(c,-89,-47,178,24,ink,7);
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      rect(c,side*(43+16*i)-6,-43,12,14,brake?'#fff0c2':'#ff495c',3);
      line(c,side*(43+16*i)-3,-41,side*(43+16*i)+3,-41,'#ffc89a',2);
    }
  }
  rect(c,-16,-44,32,20,paper,3);
  txt(c,'0'+(k===3?'7':k+1),0,-34,16,ink);
  path(c,[-78,-19,-49,-20,-33,-14,33,-14,49,-20,78,-19,73,-5,-73,-5],'#25334d');
  for(const side of [-1,1]){
    rect(c,side*51-11,-17,22,13,ink,6,'#9daac4',3);
    if(fire){
      const f=fire+3*side;
      path(c,[side*51-9,-12,side*51+9,-12,side*54+11,f*.78,side*54+7,f*.64,side*54,f,side*54-10,f*.65],ice);
      ellipse(c,side*51,1,7,16,paper);
    }
  }
  if(guard)ellipse(c,0,-54,128,84,mint+'24',mint,4);
  c.restore();
}
function arch(c,x,y,s,finish){
  c.save();c.translate(x,y);c.scale(s,s);
  for(const side of [-1,1]){
    rect(c,side*320-10,-264,20,266,ink,4);
    rect(c,side*320-5,-264,7,266,yellow,2);
  }
  rect(c,-359,-289,718,77,ink,11);
  rect(c,-350,-281,700,61,finish?pink:ice,5);
  for(const side of [-1,1])for(let i=0;i<6;i++)for(let j=0;j<3;j++){
    const dx=side>0?221:-344;
    rect(c,dx+i*20,-280+j*20,21,21,(i+j)%2?ink:paper);
  }
  txt(c,finish?'FINISH':'PIER  07',0,-249,60,ink);
  c.restore();
}
function buoy(c,x,y,s,k,t){
  c.save();c.translate(x,y);c.scale(s,s);
  ellipse(c,0,-1,41,7,'#09192763');
  c.translate(0,-59+5*Math.sin(t*.066));
  const a=glint[k];
  disc(c,0,0,40,a+'67');disc(c,0,0,31,ink,a,6);
  if(k===2)star(c,0,0,23,yellow,5,.53,t*.017);
  else if(k===1)path(c,[-17,-14,0,-20,17,-14,13,10,0,23,-13,10],mint);
  else path(c,[4,-23,-16,4,-5,4,-9,23,17,-5,6,-5,13,-23],ice);
  c.restore();
}
function scenery(c,x,y,sz,n,side,night,turn){
  c.save();c.translate(x,y);c.scale(sz,sz);
  if(Math.abs(turn)>.46&&Math.sign(turn)===-side){
    rect(c,-5,-116,10,121,ink);rect(c,-64,-139,128,75,yellow,6,ink,5);
    for(let j=-1;j<=1;j+=2){
      const d=side,h=j*28;
      path(c,[h+4*d,-128,h-23*d,-102,h+4*d,-76,h+27*d,-76,h+2*d,-102,h+27*d,-128],ink);
    }
  }else if(n%4===0){
    rect(c,-4,-216,9,220,ink);
    line(c,0,-212,-side*44,-237,ink,9);
    rect(c,-side*44-24,-243,48,14,paper,5);
    if(night)shine(c,-side*44,-238,74,'#ffbb56',.82);
  }else if(n%3===1){
    const sign=side>0?pink:ice;
    rect(c,-4,-154,9,156,ink);
    path(c,[0,-154,side*39,-138,side*31,-51,0,-61],sign);
    star(c,side*16,-110,15,ink);
  }else{
    c.translate(46*side,0);
    ellipse(c,0,4,71,18,night?'#28406b':'#529980');
    ellipse(c,0,-3,61,12,night?'#175968':'#6cbd7d');
    line(c,0,0,21*side,-153,'#774452',17);
    const foliage=night?'#17777c':'#1a987e';
    for(let i=0;i<7;i++){
      const a=i*TAU/7+n*.57;
      c.save();c.translate(21*side,-153);c.rotate(a);
      path(c,[0,0,22,-24,74,-22,96,14,55,0,52,8],i%2?foliage:night?'#115467':'#195e68');
      c.restore();
    }
  }
  c.restore();
}
function skyline(c,r,circuit,night){
  sky(c,night?'#331c66':'#3189dc',night?'#ed547c':'#ffecbd',0,226);
  const a=r.d/circuit.len*TAU,shift=Math.sin(a*2.5)*50;
  shine(c,659-shift,145,109,night?'#ff847e':'#ffbe62',.86);
  disc(c,659-shift,145,51,night?'#ffe7ad':'#fff6d3');
  if(night){
    for(let i=0;i<34;i++)star(c,(i*67+17)%951,72+(i*37)%81,i%5===0?3.5:1.9,paper);
  }else{
    clouds(c,r.t/60);
    gull(c,237+shift,128,19);gull(c,188+shift,153,12);
  }
  sea(c,215,r.d*.041,night);
  for(let i=0;i<44;i++){
    const x=((i*59+960-shift)%1030)-40,h=(17*i%49)+8,y=218-h;
    rect(c,x,y,14+i%13,h+3,night?'#443464':'#598399');
    if(night)for(let j=0;j<(h-6)/9;j++)rect(c,x+4,y+3+j*9,7,4,j%3?'#ce6595':yellow);
  }
  const x=228+55*Math.sin(a*2.5);
  line(c,x,218,x,117,ink,4);disc(c,x,165,49,null,paper,3);
  for(let i=0;i<10;i++){
    const a=i*TAU/10+r.t*.004,u=x+49*Math.cos(a),v=165+49*Math.sin(a);
    line(c,x,165,u,v,paper,1.7);rect(c,u-6,v-5,12,12,i%2?yellow:pink,4,ink,1);
  }
}
function world(c,r,circuit,night){
  const horizon=186,F=574,camera=8.13,height=3.579;
  const eye=r.x*4.299,base=grade(circuit,r.d);
  const pitch=.477*(grade(circuit,r.d+18)-base)/18;
  const start=Math.floor((r.d-3)/3)*3,rows=[];
  let centre=0,heading=0,lastD=r.d;
  for(let i=0;i<=45;i++){
    const d=start+3*i,z=d-r.d,s=F/(z+camera),k=curve(circuit,d);
    const dd=d-lastD;
    if(z>=0){centre+=heading*dd+.00689*k*dd*dd;heading+=.01378*k*dd;lastD=d;}
    rows.push({x:480+s*(centre-eye),y:horizon+(height+base-grade(circuit,d)+pitch*z)*s,
      w:6*s,s,d,k,index:d/3});
  }
  // Project against the same pair of road sections so tyres and pickups
  // remain attached to the surface through changes in slope.
  function project(d){
    const i=clamp(Math.floor((d-start)/3),0,rows.length-2),p=rows[i],a=rows[i+1],t=(d-p.d)/3;
    return {x:mix(p.x,a.x,t),y:mix(p.y,a.y,t),s:mix(p.s,a.s,t)};
  }
  const far=rows.at(-1);
  if(far.y>210)rect(c,0,210,960,far.y-209,night?'#254064':'#3795a8');
  function strip(p,a,l,h,color){
    path(c,[a.x+a.w*l,a.y-1,a.x+a.w*h,a.y-1,p.x+p.w*h,p.y+1,p.x+p.w*l,p.y+1],color);
  }
  for(let i=rows.length-2;i>=0;i--){
    const p=rows[i],a=rows[i+1],n=p.index;
    const even=n%2===0,surface=night?(even?'#313052':'#34345a'):(even?'#55617a':'#57647f');
    strip(p,a,-1.236,1.236,night?'#39265b':'#715477');
    strip(p,a,-1.052,1.052,surface);
    for(const sign of [-1,1]){
      strip(p,a,sign*1.04,sign*1.119,even?(night?'#ec6697':'#fa6373'):paper);
      strip(p,a,sign*.991,sign*1.021,night?ice:paper);
      if(n%3!==1)strip(p,a,sign*.329,sign*.347,night?'#c7bece':'#becdd7');
      if(n%4===0&&n>0){
        scenery(c,p.x+sign*p.w*1.36,p.y,p.s/50,Math.floor(n/4)+(sign>0?3:0),sign,night,p.k);
      }
      const x=p.x+sign*p.w*1.179,xx=a.x+sign*a.w*1.179;
      path(c,[x,p.y,xx,a.y,xx,a.y-a.s*.617,x,p.y-p.s*.617],even?'#254266':'#19294a');
      line(c,x,p.y-p.s*.604,xx,a.y-a.s*.604,night?mint:yellow,p.s*.088);
    }
    for(const post of [circuit.len,2*circuit.len]){
      if(post>=p.d&&post<a.d){
        const h=project(post);
        arch(c,h.x,h.y,h.s/50,post===circuit.len*2);
      }
    }
    for(const o of r.road){
      if(o.hit||o.d<p.d||o.d>=a.d||o.d<r.d-2)continue;
      const h=project(o.d);buoy(c,h.x+o.lane*h.s*5,h.y,h.s/50,o.k,r.t);
    }
    for(const [idx,o] of r.rivals.entries()){
      if(o.finish||o.d<p.d||o.d>=a.d||o.d<r.d-2.3)continue;
      const h=project(o.d);
      coupe(c,h.x+o.x*h.s*5,h.y,h.s/110,idx,.34*curve(circuit,o.d));
    }
  }
  const centreX=480+(r.x*5-eye)*F/camera,y=horizon+height*F/camera;
  if(r.drift){
    for(let n=0;n<9;n++){
      const t=(r.t+n*4)%36;
      disc(c,centreX-r.drift*(42+2*t)+Math.sin(n)*33,y+6+t*2.9,5+t*.748,'#dbe6f64b');
    }
    for(const dx of [-50,50])line(c,centreX+dx,y-3,centreX+dx-r.drift*105,540,'#1323458a',14);
  }
  if(r.boost)for(let i=0;i<22;i++){
    const x=(i%2?1:-1)*(215+(i*53)%348),y=(i*39+r.t*7)%382+170;
    line(c,480+x,y,480+x*1.31,y+(y-177)*.31,ice+'8f',3);
  }
  coupe(c,centreX,y-.9,1,3,r.steer*(r.drift?1:.456),r.brake,r.boost?39+Math.sin(r.t)*10:0,r.guard>0);
}
function draw(c,r){
  const circuit=courses[r.opt[0]],night=r.opt[0]===1;
  skyline(c,r,circuit,night);world(c,r,circuit,night);
  tag(c,bracket[r.rank-1]+' / 4',102,96,yellow,ink,26);
  tag(c,Math.round(r.v*3.6)+' km/h',848,96,r.boost?ice:paper,ink,25);
  bar(c,224,83,512,14,r.d/(2*circuit.len),ice,ink);
  for(const [i,a] of r.rivals.entries())disc(c,224+511*clamp(a.d/(circuit.len*2)),90,7,tones[i],ink);
  disc(c,224+511*clamp(r.d/(circuit.len*2)),90,10,ice,ink,3);
  const peek=curve(circuit,r.d+18+clamp((r.v-30)/20)*10);
  if(Math.abs(peek)>.566&&r.t>countdown+42){
    const sign=Math.sign(peek),x=480;
    rect(c,x-64,118,128,50,ink+'e7',19);
    for(let i=-1;i<=1;i++){
      const cx=x+i*33;
      path(c,[cx-sign*10,130,cx+sign*10,143,cx-sign*10,156],null,Math.abs(peek)>1?pink:yellow,8,false);
    }
  }
  if(r.slot>=0)tag(c,items[r.slot],825,151,glint[r.slot],ink);
  if(r.guard)tag(c,'Shield '+(r.guard/60).toFixed(1),119,151,mint,ink);
  rect(c,302,477,356,51,ink+'f0',21);
  txt(c,r.boost?'BOOST':r.drift||r.charge?'DRIFT':r.slip?'DRAFT':'SLIDE',364,503,23,r.charge>.225?yellow:paper);
  bar(c,423,493,217,20,r.charge||r.boost/103,r.charge>.225?yellow:ice,'#51617a');
  if(!r.boost||r.charge)line(c,473,490,473,516,paper,2);
  if(r.t<countdown+37)big(c,r.t<countdown?Math.ceil((countdown-r.t)/38):'GO!',480,184,91,yellow);
  top(c,pierCircuit,r,'LAP  '+r.lap+' / 2',centis(r.clock));
}
