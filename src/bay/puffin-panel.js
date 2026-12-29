import {PlaneGeometry} from 'three';
import {mesh,canvasMat,group,soft,rod,cyl,face,bake,lit} from './kit.js';
import {clamp,bearing,TAU} from './math.js';
import {wharf} from './boating.js';

const start=2.203,brass='#f8bd69',navy='#173347',dial='#f5e8c0',red='#ff7647';
function draw(c,w,h){
  c.fillStyle='#203142';c.fillRect(0,0,w,h);
  const disk=(x,y,r,color)=>{
    c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill();
  };
  const words=(value,size,x,y,color)=>{
    c.font='800 '+size+'px sans-serif';c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(value,x,y);
  };
  for(let i=0;i<2;i++){
    c.save();c.translate(i?w-107:107,96);
    disk(0,0,93,'#0b1d2a');disk(0,0,87,brass);disk(0,0,81,i?navy:dial);
    for(let j=0;j<(i?16:25);j++){
      const angle=i?TAU*j/16:start*(j/12-1);
      c.save();c.rotate(angle);c.fillStyle=i?dial:j>20?'#c33925':navy;
      c.fillRect(-2,-77,j%4?3:5,j%4?8:16);c.restore();
      if(!i&&j%4===0)words(j,19,49*Math.sin(angle),-49*Math.cos(angle),navy);
    }
    if(i)words('WHARF',20,0,43,dial);
    else words('kn',20,0,38,navy);
    c.restore();
  }
  words('PUFFIN',37,w/2,50,dial);
  for(const x of [w/2-112,w/2+112])disk(x,49,6,brass);
  c.fillStyle='#12232f';c.fillRect(w/2-107,86,214,79);
  words('ANCHOR',26,w/2-25,127,'#d4eeeb');
}
// One small static dial texture. Hands move independently without any
// canvas upload, layout work or text generation while driving.
export class PuffinPanel{
  constructor(boat){
    const a=this.root=group(boat,-.529,1.551,-1.316);
    a.rotation.x=-.624;
    soft(a,0,0,-.064,.75,.238,.135,navy);
    mesh(a,new PlaneGeometry(.684,.192),canvasMat(684,192,draw,{transparent:false,depthWrite:true}),0,0,.009);
    cyl(a,.077,-.031,.013,.025,.012,brass,16,1,Math.PI/2);
    this.lamp=cyl(a,.077,-.031,.022,.019,.009,lit('#68fbd2'),16,1,Math.PI/2);
    this.speed=group(a,-.235,0,.015);
    rod(this.speed,[0,-.018,0],[0,.071,0],.004,lit('#da4820'),6,.606);
    cyl(this.speed,0,0,.007,.011,.009,navy,12,1,Math.PI/2);bake(this.speed);
    this.pointer=group(a,.235,0,.015);
    face(this.pointer,[[0,.071,0],[-.026,-.023,0],[0,-.009,0],[.026,-.023,0]],lit(red),[0,1,2,0,2,3]);
    cyl(this.pointer,0,0,.007,.009,.011,brass,12,1,Math.PI/2);bake(this.pointer);
  }
  show(b,near){
    this.root.visible=near;
    if(!near)return;
    this.lamp.visible=b.anchor;
    this.pointer.rotation.z=b.yaw-bearing(b,wharf);
    this.speed.rotation.z=start*(1-2*clamp(Math.abs(b.v)*1.944/24));
  }
}
