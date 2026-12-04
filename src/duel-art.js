import { DuelInk, up, east, north, tau, unit, radial, sideOf, at } from './duel-ink.js';

// Linear colours and beat timing from MotelBossDisplay.cpp. Distances below
// are metres, aligned to the same world-space footprints used by contact tests.
const colors=[null,[1,.21,.025],[.09,.92,.74],[1,.56,.045],[.38,.47,1],[1,.085,.012],[.32,.86,1],[.73,.25,1],[1,.17,.055],
  [1,.31,.04],[.1,1,.79],[1,.67,.1],[.52,.38,1],[1,.22,.035],[.42,.69,1],[.84,.19,1],[.07,.85,1]];
const scaled=(v,n)=>v.clone().multiplyScalar(n);
const above=(p,h)=>at(p,up,h);
function bell(m,center,gap){
  const p=above(center,.12+1.7*unit(gap/.32));
  for(let j=0;j<10;j++){
    const dir=radial(tau*j/10),lip=at(p,dir,.63),waist=at(p,dir,.43,up,.29),crown=at(p,dir,.34,up,.77);
    m.line(lip,waist,.04);m.line(waist,crown,.04);m.line(crown,above(p,.91),.04);
  }
  m.arc(p,scaled(east,.63),scaled(north,.63),.04);m.arc(above(p,.09),scaled(east,.57),scaled(north,.57),.03);
  m.arc(above(p,.96),scaled(east,.1),scaled(up,.12),.04,12);
}
function web(m,p,r,time){
  for(let j=0;j<9;j++){
    const a=radial(tau*j/9),b=radial(tau*(j+1)/9);m.track(p,at(p,a,r),.023);
    for(let k=1;k<=3;k++){
      const q=r*(k*.29+.015*Math.sin(time*6+j)),mid=at(p,a,q*.41,b,q*.41);
      m.track(at(p,a,q),mid,.019);m.track(mid,at(p,b,q),.019);
    }
  }
}
function express(m,z,d,s,gap,life){
  for(const sign of [-1,1])m.track(at(z.a,s,sign*.4),at(z.b,s,sign*.4),.027);
  for(let j=1;j<17;j++){
    const p=z.a.clone().lerp(z.b,j/17);m.track(at(p,s,-.48),at(p,s,.48),.016);
  }
  if(gap>0){
    const p=above(z.a,1.54);m.line(z.a,p,.04);m.color=gap>.5?[1,.03,.01]:[1,.6,.01];
    m.arc(p,scaled(s,.22),scaled(up,.22),.08,16);m.line(at(p,s,-.11),at(p,s,.11),.19);return;
  }
  const nose=above(z.a.clone().lerp(z.b,life),.11);
  for(const sign of [-1,1]){
    const flank=at(nose,s,sign*.71);
    m.line(flank,above(flank,1.68),.06);m.line(above(flank,1.68),above(nose,1.81),.05);
    for(const h of [0,.71,1.42])m.line(above(nose,h),above(flank,h),.05);
    for(const h of [.13,.71,1.68])m.line(above(flank,h),at(flank,d,-4.6,up,h),.05);
    for(let j=1;j<=7;j++)m.line(at(flank,d,-j*.62,up,.71),at(flank,d,-j*.62,up,1.39),.03);
    m.color=[1,.94,.69];m.arc(at(nose,s,sign*.49,up,.38),scaled(s,.1),scaled(up,.1),.13,14);m.color=colors[8];
  }
  m.line(above(nose,.71),above(nose,1.42),.04);m.line(at(nose,s,-.29,up,1.59),at(nose,s,.29,up,1.59),.06);
  m.sparks(nose,1.1,.58,life,18);
}
function reflection(m,center,s,time){
  const p=above(center,1.9+.09*Math.sin(time*5));
  for(const sign of [-1,1]){
    const side=scaled(s,sign);
    for(const k of [1,1.12]){
      const low=at(p,side,.48*k,up,-.31*k),high=at(p,side,.5*k,up,.32*k);
      m.line(above(p,-.78*k),low,.04);m.line(low,high,.04);m.line(high,above(p,.96*k),.04);
    }
    const elbow=at(p,side,.94,up,-.39),wrist=at(p,side,1.08,up,-.96);
    m.line(at(p,side,.5),elbow,.05);m.line(elbow,wrist,.04);
    for(let j=-1;j<=1;j++)m.line(wrist,at(p,side,1.08+j*.08,up,-1.27),.02);
  }
  m.arc(p,scaled(s,.26),scaled(up,.12),.04,16);m.arc(p,scaled(s,.05),scaled(up,.1),.06,12);
  m.crystal(above(p,-1.1),scaled(up,.31),scaled(s,.16),.04);
}
function figure(m,kind,z,index,t,forward,body,target){
  const gap=z.start-t;
  if(t>z.end+.17 || (gap>1.3 && index!==0 && kind!==5))return;
  const warn=unit(1-gap/1.15),life=unit((t-z.start)/Math.max(.01,z.end-z.start)),hit=gap<=0;
  const a=z.a,b=z.b,r=z.radius,c=a.clone().lerp(b,.5),disc=a.distanceToSquared(b)<.000001;
  const d=disc?forward:b.clone().sub(a).setY(0).normalize(),s=sideOf(d);
  m.color=colors[kind];m.alpha=(1-unit((t-z.end)/.17))*(hit?1:.34+.48*warn);
  m.boundary(z,hit?.07:.036);
  if(hit){m.color=[1,1,1];m.boundary(z,.021);m.color=colors[kind];}
  else if(disc&&!z.low){
    for(let i=0;i<12;i++){const v=radial(tau*i/12);m.track(at(a,v,r+.06),at(a,v,r+.12+.42*(1-warn)),.037);}
  }else if(!disc&&kind!==14){
    for(let i=1;i<=5;i++)for(const sign of [-1,1]){
      const p=a.clone().lerp(b,i/6);m.track(at(p,s,r*sign),at(p,s,r*sign*.59,d,warn*.28),.026);
    }
  }
  if(z.low){
    for(let i=0;i<32;i++){
      const v=radial(tau*i/32),p=m.floor(at(a,v,Math.max(.1,r-.19)));m.line(p,above(p,.14+.13*Math.sin(17*t+i)),.03);
    }
    if(!hit)for(let i=0;i<6;i++){
      const p=at(a,radial(tau*i/6),.85),peak=above(p,.45+.25*Math.sin(t*9+i));
      m.line(p,peak,.04);m.arc(peak,scaled(east,.09),scaled(north,.09),.024,10);
    }
    return;
  }
  if(disc&&hit&&!z.pull){
    if(z.inner){m.circle(a,z.inner+(r-z.inner)*life,.08);for(let i=0;i<28;i++){const v=radial(tau*i/28);m.track(at(a,v,z.inner),at(a,v,r),.03);}}
    else{m.circle(a,(.08+.92*life)*r,.07);m.sparks(a,r,1.07,life,24);}
  }
  switch(kind){
    case 1:
      if(!disc){for(let i=1;i<=12;i++){const p=a.clone().lerp(b,i/13);m.track(at(p,s,-r*.73),at(p,s,r*.73),.025);}if(hit)m.sparks(above(body,.22),1.47,1.16,life*2,33);}break;
    case 3:case 11:
      if(z.pull)for(let i=0;i<18;i++){
        const v=radial(tau*i/18),p=at(a,v,r*(1-(t*1.44+i*.21)%1));
        for(const sign of [-1,1])m.track(p,at(p,v,.47,sideOf(v),sign*.19),.04);
      }else if(!z.inner)bell(m,a,gap);break;
    case 4:{
      if(!disc){if(hit)m.bolt(above(a,.73),above(b,.73),t,.08);break;}
      const p=above(a,.08+1.49*unit(gap/.22));
      for(const radius of [.67,.54])m.arc(p,scaled(east,radius),scaled(north,radius),.03,4);
      for(let i=0;i<=index;i++){const q=at(p,s,(i-index*.5)*.16);m.line(at(q,d,-.18),at(q,d,.18),.04);}
      if(hit)m.line(at(p,d,-.43,s,-.43),at(p,d,.43,s,.43),.06);else m.line(p,above(p,.31),.05);break;
    }
    case 5:
      web(m,a,r,t);if(gap<.73&&!hit)m.line(above(body,.88),above(a,.1),.04);
      if(hit)for(let i=0;i<14;i++){const v=radial(tau*i/14),p=at(a,v,r*.8);m.line(p,at(p,v,-.22,up,.32+1.48*Math.sin(Math.PI*life)),.07);}break;
    case 6:
      if(!disc){for(const sign of [-1,1])m.crystal(at(c,d,sign*2.85,up,.73),scaled(up,.61),scaled(s,.22),.04);
        if(hit){m.line(above(a,.82),above(b,.82),.16);for(let i=0;i<=10;i++){const p=a.clone().lerp(b,i/10);m.line(p,at(p,d,.5,up,1.54),.04);}}}break;
    case 7:
      for(const sign of [-1,1]){const p=at(a,s,sign*(.12+.89*unit(gap/.49)));m.track(at(p,d,-.67),at(p,d,.67),.05);
        for(const end of [-.67,.67])m.track(at(p,d,end),at(p,d,end,s,sign*.43),.04);m.line(above(a,1.29),at(a,s,sign*.45,up,1.74),.05);}break;
    case 8: express(m,z,d,s,gap,life);break;
    case 9:
      if(!disc&&hit){for(let i=0;i<13;i++){const f=(i/13+life*1.2)%1,span=.17+f*r*.64;m.arc(above(a.clone().lerp(b,f),.54+f*.53),scaled(s,span),scaled(up,span),.04+.04*f,12);}m.line(above(a,.62),above(b,.82),.12);}break;
    case 10:
      if(hit)m.line(above(a,.83),above(b,.83),.10);
      for(let i=0;i<(hit?11:1);i++){const f=hit?(i/11+life)%1:.14;m.arc(above(a.clone().lerp(b,f),.83),scaled(s,r*.74),scaled(up,.33+.2*Math.sin(t*24+i)),.04,12);}break;
    case 12:
      if(index===0){m.circle(a,3.85,.02);for(let i=0;i<60;i++){const v=radial(tau*i/60);m.track(at(a,v,3.85),at(a,v,i%5?3.71:3.33),i%5?.024:.043);}}
      m.line(above(a,.68),above(b,.68),hit?.09:.03);m.crystal(at(b,d,-.55,up,.68),scaled(d,.55),scaled(s,.33),.05);break;
    case 13:
      if(!disc){if(gap>0&&gap<.29)m.line(above(body,.88),a.clone().lerp(b,unit(1-gap/.29)),.05);
        if(hit){for(let i=0;i<5;i++){const p=a.clone().lerp(b,i/4);web(m,p,r,t);m.line(at(p,s,r),at(p,s,-r,up,.28+.18*Math.sin(t*6+i)),.024);}m.track(a,b,.03);}}break;
    case 14:{const inward=target.clone().sub(c).setY(0).normalize(),p=above(c,.89+.12*Math.sin(t*4+index));
      const spine=at(scaled(up,.8),d,.19),edge=at(p,d,.26,inward,.16);m.crystal(p,spine,scaled(d,.26),.04);m.line(at(p,spine,-1),edge,.03);m.line(edge,at(p,spine,1),.03);
      for(const sign of [-1,1])m.track(at(c,inward,.7),at(c,d,sign*.2,inward,.36),.03);break;}
    case 15:
      if(!disc){const start=above(a,1.98),end=hit?above(b,.82):at(a,d,.75,up,1.36);m.line(start,end,.06);
        for(let i=0;i<13;i++)m.arc(start.clone().lerp(end,i/13),scaled(d,.17),scaled(i%2?s:up,.1),.03,10);
        for(const sign of [-1,1])m.line(end,at(end,d,-.23,s,.23*sign),.05);
      }else for(const sign of [-1,1]){const p=at(a,s,sign*r*unit(gap/.27));m.line(at(p,d,-.88),at(p,d,.88),.06);m.line(p,above(p,1.78),.05);}break;
    case 16:
      if(!disc){m.arc(above(b,.34),scaled(east,.21),scaled(north,.21),.03,12);m.line(b,above(b,.61),.04);
        if(hit){m.bolt(above(a,.57),above(b,.57),t,.09);m.bolt(above(a,.35),above(b,.41),t+.17,.04);m.sparks(b,r,.78,life,8);}}break;
  }
}

export function paintDuel(action,zones,t,world,body){
  if(!action.ink){action.ink=new DuelInk(world);action.marker.add(action.ink.mesh);}
  const m=action.ink;
  if(t<m.nextFrame)return;
  m.nextFrame=t+1/30; m.count=0;
  zones.forEach((z,i)=>figure(m,action.kind,z,i,t,action.forward,body,action.to));
  if(action.kind===6&&action.marks.length&&t<2.5){
    m.color=colors[6];m.alpha=.64*unit(2.5-t)*unit(t*5);
    const mirror=action.marks[0];reflection(m,t<1.45?mirror:action.from,sideOf(action.forward),t);
    if(Math.abs(t-1.45)<.14)m.bolt(above(mirror,1.45),above(action.from,1.45),t,.08);
  }
  m.finish();
}
