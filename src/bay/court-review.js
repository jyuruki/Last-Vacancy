import {el,line,button} from './interface.js';
import {mix,clamp} from './math.js';
import {hoops,court} from './court-physics.js';
import {motionName} from './court-skill.js';

const metres=n=>n.toFixed(1)+' m';
const release=delay=>delay?Math.abs(delay)+' ms '+(delay<0?'early':'late'):'At set point';
const aim=angle=>angle?(Math.abs(angle)/10).toFixed(1)+'° '+(angle>0?'right':'left'):'On line';
const green='#99e6bf',red='#ffac87',ring='#ff7544',amber='#ffcb70';
const basket=court.basket*100,radius=court.rim*100,ball=court.ball*100;
function dot(c,x,y,r,fill,stroke,l=1){
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);
 if(fill){c.fillStyle=fill;c.fill();}
 if(stroke){c.lineWidth=l;c.strokeStyle=stroke;c.stroke();}
}
function rule(c,x,y,x2,y2,color,w=1){
 c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function ballMark(c,x,y,r){
 dot(c,x,y,r,'#d97532','#fff0be',1.3);
 if(r>5){
   rule(c,x-r+1,y,x+r-1,y,'#6b301f',1);
   rule(c,x,y-r+1,x,y+r-1,'#6b301f',1);
 }
}

// The left view projects the real flight onto the shooter's line to the rim.
// The overhead inset shows lateral offsets at actual scale with a tight crop.
function drawFlight(node,info,ms){
 const w=node.clientWidth,h=node.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
 if(w<16||h<16)return;
 if(node.width!==Math.round(w*dpr)||node.height!==Math.round(h*dpr)){
   node.width=Math.round(w*dpr);node.height=Math.round(h*dpr);
 }
 const c=node.getContext('2d');
 c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
 c.lineCap='round';c.lineJoin='round';c.font='800 11px Bay,sans-serif';
 const t=info.trail,color=info.made?green:red,dotColor=info.made?'#478975':'#a0604b';
 let low=-65,high=52,j=0;
 for(let i=0;i<t.length;i+=4){
   low=Math.min(low,t[i+1]);high=Math.max(high,t[i+1]);
   if(t[i]<=ms)j=i;
 }
 const k=Math.min(t.length-4,j+4),u=clamp((ms-t[j])/(t[k]-t[j]||1));
 const current=i=>mix(t[j+i],t[k+i],u);
 const overhead=Math.min(w*.327,h-10,188),cut=w-overhead-6;
 const sy=(h-26)/Math.max(355,info.high),sx=Math.min((cut-25)/(high-low),sy*2);
 const x0=(cut-5-(high-low)*sx)/2;
 const X=x=>x0+sx*(x-low),Y=y=>h-10-sy*y;
 const sideX=i=>X(t[i+1]),sideY=i=>Y(t[i+2]);
 for(let m=0;m<=info.high;m+=100)rule(c,7,Y(m),cut-6,Y(m),m?'#ffffff10':'#90b7a2',m?1:1.4);
 const rim=Y(basket),rx=X(0),rr=Math.max(5,radius*sx);
 rule(c,7,rim,cut-6,rim,'#e2ecd438');
 rule(c,rx-rr,rim,rx-rr*.56,Y(basket-43),'#ffffe5aa');
 rule(c,rx+rr,rim,rx+rr*.56,Y(basket-43),'#ffffe5aa');
 rule(c,rx-rr*.56,Y(basket-43),rx+rr*.56,Y(basket-43),'#ffffe5aa');
 rule(c,rx-rr,rim,rx+rr,rim,ring,3);
 c.fillStyle='#d2e8e0';c.fillText(metres(info.high/100)+' peak',9,14);
 c.beginPath();c.moveTo(sideX(0),sideY(0));
 for(let i=4;i<t.length;i+=4)c.lineTo(sideX(i),sideY(i));
 c.lineWidth=1.5;c.strokeStyle=dotColor;c.setLineDash([3,4]);c.stroke();c.setLineDash([]);
 c.beginPath();c.moveTo(sideX(0),sideY(0));
 for(let i=4;i<=j;i+=4)c.lineTo(sideX(i),sideY(i));
 c.lineTo(X(current(1)),Y(current(2)));c.lineWidth=2;c.strokeStyle=color;c.stroke();
 if(info.contact){
   const [d,y]=info.contact.point;
   dot(c,X(d),Y(y),3.8,'#28433d',amber,1.5);
 }
 ballMark(c,X(current(1)),Y(current(2)),Math.max(3.5,Math.min(9,ball*sy)));
 const ox=cut+overhead/2,oy=h/2,view=overhead*.446,zoom=view/68;
 const x=a=>ox+zoom*a,y=b=>oy-zoom*b;
 dot(c,ox,oy,view,'#0e2a30','#9ab3aa59');
 c.save();c.clip();
 rule(c,ox-view,oy,ox+view,oy,'#b2dfbd33');rule(c,ox,oy-view,ox,oy+view,'#b2dfbd33');
 dot(c,ox,oy,radius*zoom,null,ring,2.6);
 const at=info.contact?.point||info.crossing;
 if(at){
   const d=Math.hypot(at[0],at[2]),f=Math.min(1,54/(d||1));
   const cx=x(at[2]*f),cy=y(at[0]*f);
   if(f<1){
     const angle=Math.atan2(cy-oy,cx-ox);
     for(const sign of [-1,1])rule(c,cx,cy,cx-8*Math.cos(angle+sign*.59),cy-8*Math.sin(angle+sign*.59),amber,2.2);
   }else dot(c,cx,cy,ball*zoom,'#ffcb7040',amber,1.5);
 }
 for(let i=4;i<=j;i+=4)rule(c,x(t[i-1]),y(t[i-3]),x(t[i+3]),y(t[i+1]),color,1.9);
 ballMark(c,x(current(3)),y(current(1)),ball*zoom);
 c.restore();
 const kind=info.contact?.kind;
 const label=kind?({block:'Block',caught:'Catch',glass:'Glass',rim:'Rim'})[kind]||'Contact':'Rim';
 c.textAlign='center';c.fillStyle=amber;c.fillText(label,ox,oy-view*.69);
 c.textAlign='start';
}

function review(g,recent,back){
 const list=recent.slice(),total=list.filter(t=>t.made).length;
 const p=g.open('Shot review',{back,className:'court-review',label:total+' / '+list.length+' made'});
 const grid=el('div','review-layout'),main=el('div','review-main'),rail=el('div','review-list');
 const heading=el('div','review-title'),detail=el('div','review-detail'),plot=el('canvas','review-plot');
 const controls=el('div','review-controls'),range=el('input'),timer=el('b');
 let chosen,time=0,end=0,moving=false;
 function paint(){
   range.value=Math.round(time);timer.textContent=(time/1000).toFixed(2)+' s';
   drawFlight(plot,chosen,time);
 }
 function play(start){
   moving=start;toggle.textContent=start?'Pause':'Play ½×';
 }
 const toggle=button('Play ½×',()=>{
   if(time>=end)time=0;
   play(!moving);paint();
 },'primary');
 Object.assign(range,{type:'range',min:0,step:1});
 range.setAttribute('aria-label','Shot time in milliseconds');
 range.oninput=()=>{play(false);time=+range.value;paint();};
 controls.append(toggle,range,timer);main.append(heading,plot,detail,controls);grid.append(main,rail);p.body.append(grid);
 function choose(v){
   chosen=v;time=end=v.trail.at(-4);play(false);
   range.max=end;
   const result=el('strong',v.made?'good':'');result.textContent=v.result;
   const label=el('span');
   label.textContent=motionName[v.motion]+' · '+metres(v.distance)+' · '+v.points+' PT';
   heading.replaceChildren(result,label);
   const defense=v.pressure>0?v.pressure+'% pressure':'Open';
   detail.textContent=v.band?[release(v.delay)+' (±'+v.band+' ms)',aim(v.angle),defense].join(' · '):
     [hoops[v.goal].name+' basket',defense,v.contact?'Gold marks contact':'Clean path'].join(' · ');
   plot.setAttribute('aria-label',v.result+'. Peak height '+metres(v.high/100)+'. Gold shows first contact or the crossing at rim height.');
   for(let i=0;i<rail.children.length;i++){
     const active=list[i]===v;
     rail.children[i].classList.toggle('selected',active);rail.children[i].setAttribute('aria-pressed',active);
   }
   paint();
 }
 for(const v of list){
   const summary=hoops[v.goal].name+' · '+metres(v.distance);
   rail.append(line(v.result,summary,()=>choose(v),v.made?'+'+v.points:'Miss',v.made?'':'missed'));
 }
 choose(list[0]);p.resize=paint;
 p.tick=dt=>{if(moving){time=Math.min(end,time+dt*500);if(time>=end)play(false);paint();}};
}
export function reviewButton(g,recent,back){
 const v=recent[0];
 return line('Review your shots',v.result+' · '+metres(v.distance)+' · '+(v.timing||motionName[v.motion]),()=>review(g,recent,back));
}
