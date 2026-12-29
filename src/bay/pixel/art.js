import {clamp} from '../math.js';
import {W,H,TAU} from './core.js';

export const paper='#fff8df',ink='#102033',mist='#bbd4de',mint='#6bf1c9',yellow='#ffd164',pink='#ff7586',ice='#56def8',grape='#9d8bf9';
export function rect(c,x,y,w,h,color,r=0,stroke=null,lw=2){
  if(!r&&!stroke){c.fillStyle=color;c.fillRect(x,y,w,h);return;}
  c.beginPath();if(r&&c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);
  if(color){c.fillStyle=color;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();}
}
export function disc(c,x,y,r,col,edge=null,w=2){
  if(r<=0)return;
  c.beginPath();c.arc(x,y,r,0,TAU);
  if(col){c.fillStyle=col;c.fill();}
  if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke();}
}
export function ellipse(c,x,y,rx,ry,col,edge=null,w=2,a=0){
  c.beginPath();c.ellipse(x,y,Math.max(0,rx),Math.max(0,ry),a,0,TAU);
  if(col){c.fillStyle=col;c.fill();}
  if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke();}
}
export function arc(c,x,y,r,a,b,color,w=2,round=false){
  c.beginPath();c.arc(x,y,r,a,b);c.strokeStyle=color;c.lineWidth=w;c.lineCap=round?'round':'butt';c.stroke();c.lineCap='round';
}
export function line(c,x1,y1,x2,y2,color,w=2){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
}
export function path(c,pts,color,edge=null,w=2,close=true){
  c.beginPath();c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  if(close)c.closePath();
  if(color){c.fillStyle=color;c.fill();}
  if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke();}
}
export function star(c,x,y,r,col,n=4,sz=.454,angle=-1.57){
  c.beginPath();
  for(let i=0;i<n*2;i++){
    const a=angle+Math.PI*i/n,h=r*(i%2?sz:1);
    c.lineTo(x+h*Math.cos(a),y+h*Math.sin(a));
  }
  c.closePath();c.fillStyle=col;c.fill();
}
export function txt(c,str,x,y,size=22,color=paper,align='center',weight=900,max=980,font='Bay'){
  c.font=weight+' '+size+'px '+font+',sans-serif';
  c.fillStyle=color;c.textBaseline='middle';c.textAlign=align;c.fillText(String(str),x,y,max);
}
export function big(c,str,x,y,size=52,color=paper,max=820,stroke=ink,font='Bay'){
  c.font='980 '+size+'px '+font+',sans-serif';c.textBaseline='middle';c.textAlign='center';
  if(stroke){c.lineWidth=Math.max(3.5,size*.144);c.strokeStyle=stroke;c.strokeText(String(str),x,y+2,max);}
  c.fillStyle=color;c.fillText(String(str),x,y,max);
}
export function grad(c,a,b,y=0,h=H){
  const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,a);g.addColorStop(1,b);return g;
}
export function sky(c,a,b,top=0,h=H){rect(c,0,top,W,h,grad(c,a,b,top,h));}
export function shine(c,x,y,r,color='#ffe088',power=.47){
  const g=c.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color+'00');
  const before=c.globalAlpha;c.globalAlpha*=power;rect(c,x-r,y-r,2*r,2*r,g);c.globalAlpha=before;
}
export function bar(c,x,y,w,h,amount,color,bg='#0a1b30'){
  rect(c,x,y,w,h,bg,h*.38);
  const a=clamp(amount);
  if(a>0)rect(c,x+2,y+2,(w-4)*a,h-4,color,h*.362);
}
export function tag(c,str,x,y,color=paper,bg='#0c1932e8',size=22,max=352){
  c.font='900 '+size+'px Bay,sans-serif';
  const w=Math.min(max,c.measureText(String(str)).width+31),h=size*1.5+6;
  rect(c,x-w/2,y-h/2,w,h,bg,h*.38);txt(c,str,x,y+1,size,color,'center',900,w-18);
}
export function focus(c,x,y,r,color=paper){
  disc(c,x,y,r,null,color,2.7);disc(c,x,y,3.5,color);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,dx=Math.sin(a),dy=Math.cos(a);
    line(c,x+dx*(r-5),y+dy*(r-5),x+dx*(r+7),y+dy*(r+7),color,3);
  }
}
export function sea(c,y,t,dark=false){
  const color=dark?'#175674':'#1999af',light=dark?'#80bee2':'#bdffef';
  rect(c,0,y,W,H-y,grad(c,color,dark?'#112b53':'#126681',y,H-y));
  path(c,[0,y,0,y-9,115,y-48,156,y-42,168,y-32,218,y-37,258,y-11,327,y,575,y,652,y-22,714,y-19,794,y-51,817,y-46,902,y-79,960,y-58,960,y],dark?'#1c3757':'#4f8696');
  for(let i=0;i<34;i++){
    const x=((i*317+Math.cos(i+1.9*t)*8)%972+972)%972,z=y+7+(i*83)%(Math.max(10,H-y-8));
    line(c,x,z,x+4+i%5*8,z,light+'74',2+i%2);
  }
}
export function gull(c,x,y,s,color=ink){
  c.beginPath();c.moveTo(x-s,y);c.quadraticCurveTo(x-s*.44,y-s*.24,x,y+s*.31);c.quadraticCurveTo(x+s*.42,y-s*.24,x+s,y);
  c.strokeStyle=color;c.lineWidth=Math.max(2,s*.17);c.stroke();
}
export function clouds(c,t,color='#fff9d9a1'){
  for(let i=0;i<5;i++){
    const x=((i*431+t*(4+i))%1200)-120,y=82+i*35,s=19+i%3*9;
    rect(c,x-2*s,y,s*3.65,s*.81,color,19);disc(c,x-s*.63,y,s*.66,color);disc(c,x+s*.28,y,s*.85,color);
  }
}
export function top(c,spec,r,now='',next='',status=''){
  const [a,b]=spec.colors;
  rect(c,0,0,W,58,'#0a152bf6');rect(c,0,56,W,3,a);
  rect(c,72,14,8,29,a,4);
  txt(c,spec.name.toUpperCase(),92,30,24,a,'left',980,240);
  if(now!=='')txt(c,now,428,30,24,paper,'center',940,200);
  if(next!=='')txt(c,next,661,30,24,b,'center',940,199);
  if(status!=='')txt(c,status,928,30,24,paper,'right',950,151);
  else{
    txt(c,'PTS',804,30,17,mist,'right',870);
    txt(c,String(Math.round(r.score)).padStart(5,'0'),928,31,30,paper,'right',990,111);
  }
}
export function effects(c,r){
  for(const b of r.effects){
    c.save();
    const f=b.t/b.life;c.globalAlpha=clamp((1-f)*1.74);
    for(let i=0;i<b.n;i++){
      const a=i*TAU/b.n+.94,s=b.speed*(.5+((i*41)%31)/52),n=b.t;
      const x=b.x+Math.cos(a)*s*n,y=b.y+Math.sin(a)*s*n+n*n*b.gravity*.5;
      if(i%4===1)star(c,x,y,7*(1-f)+2,'#fffbe8',4,.38,a+n*.13);
      else disc(c,x,y,(1-f)*(2+i%4)+1.1,b.color);
    }
    c.restore();
  }
  for(const p of r.pop){
    c.save();const t=p.t/p.life;c.globalAlpha=clamp((1-t)*3.72);
    big(c,p.text,clamp(p.x,65,895),Math.max(82,p.y-t*49),p.size*(1+.165*Math.sin(Math.PI*Math.min(1,t*4))),p.color,500);
    c.restore();
  }
}
export function paintScreen(c,spec,r,local={}){
  const s=c.canvas.width/W;
  c.save();c.setTransform(s,0,0,c.canvas.height/(local.projection?.height||H),0,0);
  c.lineCap='round';c.lineJoin='round';c.textBaseline='middle';c.globalAlpha=1;
  c.save();spec.draw(c,r,local);c.restore();
  if(local.projection?.effectY)c.translate(0,local.projection.effectY);
  effects(c,r);
  if(r.end&&(local.cabinet||local.watch)){
    rect(c,0,0,W,H,'#0b1136ac');big(c,r.end.title,480,234,57,spec.colors[0],808);
    txt(c,r.score+' PTS',480,320,53,paper);
  }
  c.restore();
}
