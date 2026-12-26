import {clamp} from '../math.js';
import {button} from '../interface.js';
import {held,cue,burst,end} from './core.js';
import {charts,laneX,tapLane,sideOf,tapY,fxTop,dialX,dialPos,ribbonX} from './charts.js';
import {RhythmClock,calibration} from './metronome.js';
import {bar,disc,grad,line,path,rect,shine,txt,top,big,arc,ice,pink,paper,mint,yellow,ink} from './art.js';

const grades=['','Hold','Perfect','Great','Good','Miss','Break'];
const points=[0,0,100,81,53,0,0];
const marks=[paper,ice,yellow,mint,ice,pink,pink];
const colors=[ice,'#ff80ca'];
const keys=['D','F','J','K','C','N'];
const tolerance=151;
const ms=t=>1000*t/60;

function bind(code){
  const k=keys.indexOf(code.replace('Key',''));
  if(k>=0&&code.startsWith('Key'))return 'lane-'+k;
  return ({KeyA:'main',KeyS:'second',KeyL:'alt',Semicolon:'extra'})[code];
}
export const crossfade={
  id:'cross',number:10,name:'Crossfade',colors:['#69e8ff','#ff91d6','#3d2473'],
  blurb:'Four taps, two FX, two dials',
  tips:['Tap the four pads on the line. Use the wide FX pads for gold. Keep holds down until the tail clears.',
    'Slide the blue or pink dial along its ribbon. One thumb per side. Play to the click and beat flashes.'],
  control:'direct',keys:()=>[],options:[{label:'Chart',values:charts.map(q=>q.name+' '+q.bpm)}],
  configure:(g,p,opt,back)=>p.footer.append(button('Sync',()=>calibration(g,back),'','wave')),
  audio:player=>new RhythmClock(player),
  keyMap:bind,
  keyboard(player,key,phase,at){
    if(!key?.startsWith('lane-'))return false;
    const n=Number(key.at(-1));
    player.queuePoint(phase,n,laneX[n],n<4?tapY:475,at);return true;
  },
  init(r){
    const chart=charts[r.opt[0]];
    Object.assign(r,{status:chart.notes.map(()=>0),head:0,resolved:0,touches:{},active:[],
      perfect:0,great:0,good:0,miss:0,total:0,max:0,chain:0,grade:[null,null],
      pads:[0,0,0,0,0,0],dial:[.5,.5],holds:0,slides:0});
  },
  step,draw,
  attract(r){
    const chart=charts[r.opt[0]],first=chart.notes.find(q=>q.dial);
    r.t=Math.floor((first.at-210)*.06);r.head=first.id;
    r.dial[first.side]=first.shape[0];r.chain=17;
  }
};
function feel(r,q,g,t){
  const color=q.dial?colors[q.side]:q.lane>=4?yellow:paper;
  r.grade[q.side]={name:g===1&&q.dial?'Slide':grades[g],t:r.t,col:g===1?color:marks[g],diff:t-q.at};
  if(g>4){cue(r,'drawer',.19,.936);return;}
  const x=q.dial?ribbonX(q,t):laneX[q.lane];
  burst(r,x,tapY-6,color,g===2?10:5,3,.07,17);
  cue(r,q.dial?'swish':q.lane>=4?'bounce':'tap',q.dial?.344:.49,(q.lane>=4?.894:1.22),g===2?4:0);
}
function judge(r,q,g,t){
  if(r.status[q.id]>1)return;
  r.status[q.id]=g;r.resolved++;
  if(g===2)r.perfect++;
  if(g===3)r.great++;
  if(g===4)r.good++;
  if(g>4){r.chain=0;r.miss++;}
  else{
    if(q.hold)r.holds++;
    if(q.dial)r.slides++;
    r.chain++;r.max=Math.max(r.max,r.chain);
  }
  r.total+=points[g];
  r.score=Math.round(1000000*r.total/(r.status.length*100));
  feel(r,q,g,t);
}
function capture(r,q,id,x,t){
  const d=Math.abs(q.at-t);
  const g=d<=46?2:d<=92?3:4;
  if(!q.dial)r.pads[q.lane]=9;
  if(q.hold||q.dial){
    r.status[q.id]=1;r.active.push({n:q.id,id,x,g,ok:0,polls:0,high:x,low:x});
    feel(r,q,1,t);
    if(q.dial)r.dial[q.side]=dialPos(q.side,x);
  }else judge(r,q,g,t);
}
function down(r,chart,id,x,y,t){
  const lane=tapLane(x,y),side=sideOf(lane);
  if(r.touches[id])return;
  r.touches[id]={x,y,lane};
  if(r.active.some(a=>chart.notes[a.n].side===side))return;
  let best=Infinity,pick;
  for(let i=r.head;i<chart.notes.length;i++){
    const q=chart.notes[i],d=Math.abs(q.at-t);
    if(q.at>t+tolerance)break;
    if(d>tolerance||d>=best||r.status[i]||q.side!==side)continue;
    if(q.dial?Math.abs(ribbonX(q,q.at)-x)>101:q.lane!==lane)continue;
    pick=q;best=d;
  }
  if(pick)capture(r,pick,id,x,t);
  else r.pads[lane]=6;
}
function markHold(r,a,q,t,cancel=false){
  const grace=q.dial?121:105;
  let g=a.g;
  if(cancel||t<q.until-grace)g=6;
  else if(q.dial){
    const ratio=a.ok/Math.max(1,a.polls),span=a.high-a.low;
    if(span<92||ratio<.623)g=6;
    else if(ratio<.763)g=Math.max(4,g);
    else if(ratio<.93)g=Math.max(3,g);
  }else if(t<q.until-58)g=Math.max(g,3);
  judge(r,q,g,t);
}
function touch(r,chart,op,id,x,y,t){
  if(op===1){down(r,chart,id,x,y,t);return;}
  const finger=r.touches[id];
  if(!finger)return;
  if(op===2){finger.x=x;finger.y=y;return;}
  delete r.touches[id];
  for(const a of r.active){
    if(a.id!==id||r.status[a.n]!==1)continue;
    markHold(r,a,chart.notes[a.n],chart.notes[a.n].dial?t:Math.min(t,chart.notes[a.n].until),op===4);
  }
}
function driveKeys(r,chart,u,now){
  for(let side=0;side<2;side++){
    const d=side?+held(u,'extra')-+held(u,'alt'):+held(u,'second')-+held(u,'main');
    const id=10+side;
    if(d){
      r.dial[side]=clamp(r.dial[side]+d*.0271);
      const x=dialX(side,r.dial[side]);
      r.touches[id]={x,y:tapY,lane:6+side};
      if(!r.active.some(a=>a.id===id)){
        for(let i=r.head;i<chart.notes.length;i++){
          const q=chart.notes[i];
          if(q.at>now+50)break;
          if(!r.status[i]&&q.dial&&side===q.side&&Math.abs(q.at-now)<=tolerance&&Math.abs(ribbonX(q,q.at)-x)<=100){
            capture(r,q,id,x,now);break;
          }
        }
      }
    }else if(!r.active.some(a=>a.id===id))delete r.touches[id];
  }
}
function step(r,u){
  const chart=charts[r.opt[0]],now=ms(r.t);
  for(let i=0;i<6;i++)if(r.pads[i])r.pads[i]--;
  driveKeys(r,chart,u,now);
  for(const [op,id,x,y,bias] of u.points)touch(r,chart,op,id,x,y,now+bias);
  for(const a of r.active){
    if(r.status[a.n]!==1)continue;
    const q=chart.notes[a.n],finger=r.touches[a.id];
    if(!finger){judge(r,q,6,now);continue;}
    if(q.dial){
      const x=finger.x;
      a.x=x;a.high=Math.max(a.high,x);a.low=Math.min(a.low,x);
      r.dial[q.side]=dialPos(q.side,x);
      if(now>=q.at&&now<=q.until){
        a.polls++;
        if(Math.abs(ribbonX(q,now)-x)<64)a.ok++;
      }
    }else r.pads[q.lane]=7;
    if(now>=q.until)markHold(r,a,q,now);
  }
  r.active=r.active.filter(a=>r.status[a.n]===1);
  for(let i=r.head;i<chart.notes.length;i++){
    const q=chart.notes[i];if(q.at>=now-219)break;
    if(!r.status[i])judge(r,q,5,now);
  }
  while(r.status[r.head]>=2)r.head++;
  if(now>=chart.length){
    const accuracy=r.score/10000,won=accuracy>=67;
    const title=accuracy===100?'Perfect sync':won?(r.miss?'Chart clear':'Full chain'):'Try the beat again';
    end(r,won,title,accuracy.toFixed(1)+'%  ·  '+r.perfect+' perfect  ·  '+r.miss+' missed  ·  Best chain '+r.max,
      Math.max(0,Math.floor((accuracy-19)*.47)+(won?9+r.opt[0]*6:0)+(!r.miss?9:0)));
  }
}

const leftEdge=88,rightEdge=872,rise=301;
function X(x,y){return 480+(x-480)*clamp(1-(tapY-y)*.00066,.685,1);}
const Y=(q,t,lead)=>tapY-(q-t)*rise/lead;
function span(c,x,a,b,w,col){
  path(c,[X(x-w,a),a,X(x+w,a),a,X(x+w,b),b,X(x-w,b),b],col);
}
function film(c,r,t,chart){
  const pulse=1-clamp((t%chart.beat)/194);
  rect(c,0,0,960,540,grad(c,'#110e37','#411948'));
  const amount=clamp(t/chart.length);
  for(let i=0;i<2;i++){
    const shift=i?1:-1,x=i?916:44,col=colors[i];
    for(let j=0;j<22;j++){
      const y=tapY-12*j;
      const w=12+Math.abs(26*Math.sin((t/1000)*4+i*5+j*.22)*Math.cos(12*j+t/661))+pulse*17;
      rect(c,x-w*.5,y-4,w,7,j<amount*22?col:'#46336b',4);
    }
    path(c,[480+shift*416,tapY+32,480+shift*368,155,480+shift*313,60],null,col+'43',3);
    shine(c,x,tapY,98,col,.31*pulse);
  }
  c.save();c.beginPath();c.rect(0,59,960,tapY-58);c.clip();
  for(let i=0;i<4;i++){
    const col=i%2?'#211840':'#161638';
    span(c,laneX[i],56,tapY+1,93,col);
    if(r.pads[i])span(c,laneX[i],56,tapY,91,colors[sideOf(i)]+'27');
  }
  for(let i=Math.floor(t/chart.beat);i<Math.ceil((t+chart.lead)/chart.beat);i++){
    const y=Y(i*chart.beat,t,chart.lead);
    line(c,X(leftEdge,y),y,X(rightEdge,y),y,i%4?'#59497c':'#9789c9',i%4?1.6:3.1);
  }
  for(const q of [leftEdge,274,460,500,686,rightEdge]){
    line(c,X(q,59),59,q,tapY,q===274||q===686?'#685480':q<480?ice:pink,q===274||q===686?2:3.8);
  }
  c.restore();
  rect(c,leftEdge-8,tapY-6,rightEdge-leftEdge+16,13,ink,5);
  rect(c,leftEdge-6,tapY-4,rightEdge-leftEdge+12,8,pulse>.561?paper:mint,4);
  for(let i=0;i<6;i++){
    const wide=i>=4,side=sideOf(i),x=laneX[i],col=wide?yellow:colors[side];
    const w=wide?366:179,y=wide?fxTop+4:tapY+9,h=wide?85:59;
    const active=r.pads[i]>0;
    rect(c,x-w/2,y,w,h,active?col:wide?'#523452':'#202046',13,col,2.7);
    const text=active?ink:col;
    if(wide){
      txt(c,'FX',x,y+h*.51,33,text);
      for(const dx of [-1,1])for(let j=0;j<4;j++){
        const loc=x+dx*(65+19*j);
        line(c,loc-dx*6,y+56,loc+dx*5,y+28,text,6);
      }
    }else{
      path(c,[x-15,y+35,x,y+22,x+15,y+35],null,text,5,false);
    }
    txt(c,keys[i],x+w*.5-20,y+h*.5,17,text,'right',920);
  }
  for(const side of [0,1]){
    const x=side?919:41,y=478,col=colors[side],a=r.dial[side]*4.69+.78;
    disc(c,x,y,32,ink,col,3);
    arc(c,x,y,24,.78,a,col,5,true);
    line(c,x,y,x+19*Math.cos(a),y+19*Math.sin(a),paper,5);
    txt(c,side?'L  ;':'A  S',x,y-54,18,col);
  }
  if(t<chart.beat*3.5){
    const n=4-Math.floor(t/chart.beat);
    big(c,n,480,216,61+11*pulse,paper);
  }
}
function note(c,q,t,lead,active){
  const y=active?tapY:Y(q.at,t,lead);
  const x=laneX[q.lane],wide=q.lane>=4,sz=wide?165:71,col=wide?yellow:colors[q.side];
  const eq=(X(x+sz,y)-X(x-sz,y))*.5,cx=X(x,y);
  if(q.hold){
    const head=Y(q.until,t,lead);
    span(c,x,head,y,sz*.768,col+'8c');
    span(c,x,head,y,sz*.471,col+'71');
    line(c,X(x-sz*.658,head),head,X(x+sz*.658,head),head,col,7);
  }
  rect(c,cx-eq,y-12,eq*2,24,col,8,ink,3);
  rect(c,cx-eq*.914,y-8,eq*1.828,6,paper,3);
  if(wide)txt(c,'FX',cx,y+1,19,ink);
  else if(q.hold)path(c,[cx-12,y+5,cx,y-4,cx+12,y+5],null,ink,3);
}
function ribbon(c,q,r,t,lead,active){
  const col=colors[q.side],w=q.side?pink:ice;
  const from=Math.max(t,q.at),to=Math.min(t+lead+102,q.until);
  if(to<from)return;
  const points=[],n=Math.max(2,Math.ceil((to-from)/34));
  for(let i=0;i<=n;i++){
    const moment=from+i/n*(to-from),y=Y(moment,t,lead);
    points.push(X(ribbonX(q,moment),y),y);
  }
  path(c,points,null,ink,42,false);
  path(c,points,null,w+'b6',34,false);
  path(c,points,null,paper,4,false);
  const y=points[1],x=points[0];
  disc(c,x,y,26,col,ink,3);
  path(c,[x-13,y,x+13,y],null,ink,4,false);
  for(const dx of [-1,1])path(c,[x+dx*7,y-7,x+dx*15,y,x+dx*7,y+7],null,ink,3,false);
  if(q.at<t+397){
    const cursor=active?dialX(q.side,r.dial[q.side]):ribbonX(q,q.at);
    const at=q.side===1?686:274,side=q.side;
    rect(c,at-183,371,366,62,'#121231',13,col,3);
    line(c,dialX(side,0),401,dialX(side,1),401,'#695789',6);
    const target=ribbonX(q,t);
    line(c,clamp(target-57,at-158,at+158),401,clamp(target+57,at-158,at+158),401,col,14);
    disc(c,cursor,401,24,col,ink,4);disc(c,cursor,401,9,ink,paper,3);
    line(c,cursor,373,cursor,349,col,4);
    if(!active)txt(c,'Slide',at+(cursor>at?-80:80),401,24,paper);
  }
}
function draw(c,r){
  const chart=charts[r.opt[0]],t=ms(r.t);
  film(c,r,t,chart);
  let far=r.head;
  while(far<chart.notes.length&&chart.notes[far].at<=t+chart.lead+165)far++;
  for(let i=far-1;i>=r.head;i--){
    const q=chart.notes[i],state=r.status[i];
    if(state>1)continue;
    if(q.dial)ribbon(c,q,r,t,chart.lead,state===1);
    else if(q.at>t-167||state===1)note(c,q,t,chart.lead,state===1);
  }
  for(let side=0;side<2;side++){
    const g=r.grade[side];
    if(!g||r.t-g.t>=27)continue;
    const f=(r.t-g.t)/27;
    c.save();c.globalAlpha=clamp((1-f)*2.5);
    const x=side?779:181;
    big(c,g.name,x,306-f*31,25,g.col,147);c.restore();
  }
  top(c,crossfade,r,chart.name+'  ·  '+chart.bpm,r.chain+' CHAIN');
  bar(c,0,55,960,8,t/chart.length,yellow,'#4b3f72');
}
