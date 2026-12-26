import {nativePosition,nativeQuaternion} from '../native-collision.js';
import {bake,group,beam,box,canvasMat,v3} from './kit.js';
import {range} from './math.js';

// Structural pieces in the v39 outdoor export are deliberately very thin.
// Give each pair of long non-solid uprights a shared foot and a lightweight
// lattice, with a clear channel for hands, trolley and hanging legs.
const member=(parent,a,b,size,color)=>beam(parent,a.toArray(),b.toArray(),size,size,color);
const isSupport=a=>a?.[0]===1&&a[1]===23&&a[5]===13&&a[6]===13&&a[7]>=270&&!a[11];
const ends=a=>{
  const p=nativePosition(a.slice(2,5)),q=nativeQuaternion(a[8],a[9],a[10]);
  const h=v3(0,a[7]/200,0).applyQuaternion(q);
  return [p.clone().sub(h),p.clone().add(h)];
};
export function towerPairs(data){
  const shapes=data.shapes,found=[];
  if(!data.ziplines?.length)return found;
  for(let i=0;i<shapes.length-2;i++){
    const a=shapes[i],b=shapes[i+2];
    if(!isSupport(a)||!isSupport(b)||Math.abs(a[4]-b[4])>.1||Math.abs(a[7]-b[7])>.1)continue;
    const left=ends(a),right=ends(b);
    if(range(left[1],right[1])>1.8||range(left[0],right[0])>2.1)continue;
    found.push({left,right,length:a[7]/100});i+=2;
  }
  return found;
}
export function faceTrailBoards(data){
  for(let i=0;i<data.texts.length-1;i++){
    const title=data.texts[i],route=data.texts[i+1];
    if(title.text!=='RESCUE LINE'||route.yaw!==title.yaw||route.height!==8)continue;
    const [x,z,y]=title.position;
    const panel=data.shapes.find(s=>!s[11]&&s[0]===0&&s[5]===6&&s[6]===112&&s[7]===42&&
      Math.hypot(s[2]-x,s[3]-z,s[4]-y+8)<4.1);
    if(!panel)continue;
    // The old board was centred inside a 19 cm steel sleeve. Bring its
    // back face just past that sleeve. No geometry here blocks the rider.
    const yaw=title.yaw*Math.PI/180,dx=Math.cos(yaw)*10,dz=Math.sin(yaw)*10;
    panel[2]+=dx;panel[3]+=dz;panel[6]=126;panel[7]=44;
    for(const text of [title,route]){
      text.position[0]+=dx;text.position[1]+=dz;text.maxWidth=115;
    }
    title.height=12.5;route.height=11;
    route.text=route.text.replace(/Spur spur$/i,'Spur');
    for(const [height,paint] of [[13,20],[-29,23]]){
      const rail=panel.slice();
      rail[1]=paint;rail[4]=y+height;rail[5]=7;rail[7]=2;
      data.shapes.push(rail);
    }
  }
}
export function cableTowers(w,data){
  const pairs=towerPairs(data);
  if(!pairs.length)return;
  const root=group(w.dynamic);
  const paint='#e08232',beamColor='#4a5a59',white='#e9d7ad';
  for(const {left,right,length} of pairs){
    const at=([a,b],t)=>a.clone().lerp(b,t/length);
    for(const side of [left,right]){
      member(root,at(side,-.47),at(side,.71),.29,beamColor);
      member(root,at(side,.68),at(side,1.21),.204,paint);
      member(root,at(side,1.18),at(side,1.37),.193,white);
      member(root,at(side,length-1.01),at(side,length-.29),.184,paint);
      member(root,at(side,length-.29),at(side,length+.043),.175,white);
    }
    const last=length-3.05;
    if(last<1.34)continue;
    const count=Math.min(18,Math.max(1,Math.ceil((last-.91)/3.33)));
    let from=.91;
    for(let j=0;j<count;j++){
      const to=.91+(last-.91)*(j+1)/count;
      member(root,at(left,from),at(right,to),.096,beamColor);
      member(root,at(right,from),at(left,to),.096,beamColor);
      from=to;
    }
    member(root,at(left,last),at(right,last),.13,paint);
  }
  bake(root);
  root.name='Rescue line trestles';
}
const digit=item=>item?.label?.split('/')[0].trim()||'—';
const tau=2*Math.PI;
function mirrorPaint(ctx,w,h,i,live,anchored){
  const linked=!!i.destination,light=anchored?'#ffc56e':live&&linked?'#93f7f4':'#b6a5cf';
  const c=ctx,ring=(r,color,width=2)=>{
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
  };
  c.save();
  const fill=c.createLinearGradient(24,4,196,h);
  fill.addColorStop(0,'#282344');fill.addColorStop(.42,live&&linked?'#57567e':'#393753');
  fill.addColorStop(.51,'#917baa');fill.addColorStop(.63,'#44355b');fill.addColorStop(1,'#151c32');
  c.fillStyle=fill;c.fillRect(0,0,w,h);
  c.strokeStyle='#b7905e';c.lineWidth=3;c.strokeRect(4,4,w-8,h-8);
  c.strokeStyle='#ffe1ac';c.lineWidth=1;c.strokeRect(10,10,w-20,h-20);
  c.translate(w/2,h*.45);
  for(const hand of [1,-1]){
    c.save();c.scale(hand,1);
    c.beginPath();c.moveTo(0,-138);c.lineTo(107,-65);c.lineTo(107,72);c.lineTo(0,140);c.stroke();
    c.strokeStyle='#f0bf955a';
    for(let j=0;j<10;j++){
      c.beginPath();c.moveTo(20+j*9,-140);c.lineTo(109,-64+j*7);c.stroke();
      c.beginPath();c.moveTo(8+j*11,181);c.lineTo(109,117+j*7);c.stroke();
    }
    c.restore();
  }
  ring(92,light,1);ring(80,'#d7b189');
  for(let k=0;k<36;k++){
    c.rotate(tau/36);c.fillStyle=k%3?'#f8edca':light;
    c.fillRect(-1,82,2,k%3?3:10);
  }
  c.fillStyle='#242741';c.beginPath();c.arc(0,0,71,0,tau);c.fill();
  ring(70,'#e5c082',2);
  c.textAlign='center';c.textBaseline='middle';
  c.fillStyle='#fff0bd';c.font='800 51px Georgia, serif';c.fillText(digit(i),0,-14);
  c.fillStyle=light;c.font='800 27px Bay, sans-serif';
  c.fillText(live&&linked?'→ '+digit(i.destination):linked?'•••':'—',0,29);
  c.fillStyle=light;
  for(const y of [-114,114]){
    c.beginPath();
    for(let v=0;v<8;v++){
      const a=v*tau/8,r=v%2?4:14;c.lineTo(r*Math.cos(a),y+r*Math.sin(a));
    }
    c.closePath();c.fill();
  }
  c.restore();
}
export function numberedMirrors(w,n){
  const mirrors=[];
  for(const item of n.interactables){
    if(item.type!=='transit')continue;
    const anchor=item.stationPosition.clone().addScaledVector(item.forward,.154);
    const p=group(w.dynamic,anchor.x,anchor.y+1.4,anchor.z,Math.atan2(item.forward.x,item.forward.z));
    const material=canvasMat(256,344,()=>{},{depthWrite:true,transparent:false});
    // Single textured face, updated only when the connection actually changes.
    const panel=box(p,0,0,0,1.976,2.646,.003,material);
    panel.name='Linked mirror '+digit(item);
    mirrors.push({p,item,material});
  }
  w.update.push((_,eye)=>{
    for(const mirror of mirrors){
      const {item,material,p}=mirror;
      p.visible=range(p.position,eye)<25&&n.rooms[item.roomId].opened;
      if(!p.visible)continue;
      const live=!(item.readyAt>n._time),sig=[live,n.anchored,item.destination?.id].join('/');
      if(mirror.sig===sig)continue;
      const c=material.map.image;
      mirrorPaint(c.getContext('2d'),c.width,c.height,item,live,n.anchored);
      mirror.sig=sig;material.map.needsUpdate=true;
    }
  });
}
