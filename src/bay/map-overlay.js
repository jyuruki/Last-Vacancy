import {TAU,clamp,dist,within} from './math.js';
import {iconPath} from './interface.js';
import {places,paths} from './geography.js';
import {roofHeight} from './mini-town.js';
import {mapPoint,mapPlane,mapWorld} from './map-projection.js';

export const colors={Shops:'#a64a2f',Activities:'#176963',Sights:'#685294'};
const navy='#103647';
const art={west:'aim',hearth:'home',lamp:'sun',foundry:'gear',tide:'flask',second:'bag',home:'home',pizza:'grab',court:'flag',arcade:'coin',fish:'fish',auto:'steer',cafe:'sun',dock:'fishing',parcel:'anchor',gull:'anchor',commons:'flag',post:'book',palace:'crown',bluff:'sun'};
const symbols=new Map();
function glyph(l){
  const which=art[l.id]||'pin';
  if(!symbols.has(which))symbols.set(which,new Path2D(iconPath(which)));
  return symbols.get(which);
}
export function hitPlace(view,q,w,h,markers){
  const name=markers.find(m=>m.label&&within(q,m.label));
  if(name)return name.place;
  const icon=markers.filter(m=>dist(q,m)<(m.chosen?22:18)).sort((a,b)=>dist(a,q)-dist(b,q))[0];
  if(icon)return icon.place;
  // A tap on the building counts with its category hidden, too.
  const floor=mapPlane(view,q,w,h);
  return places.find(l=>l.w&&(within(floor,l)||within(mapPlane(view,q,w,h,roofHeight(l)),l)));
}
export function pointPin(view,q,w,h){
  const tap=mapWorld(view,q,w,h),{x,y,z}=paths.nearest(tap);
  return {x,y,z,name:'Map pin',id:'pin-'+[x,y,z].map(n=>Math.round(n*10)).join('-'),type:'Activities',tap};
}

export function mapOverlay(c,view,w,h,filter,active,target,group,obstacles){
  const screen=o=>mapPoint(view,o,w,h),inBounds=q=>q.x>=-10&&q.z>=-10&&q.x<=w+10&&q.z<=h+10;
  const dot=(x,z,r,fill)=>{
    c.fillStyle=fill;c.beginPath();c.arc(x,z,r,0,TAU);c.fill();
  };
  const stroke=(a,b,width,color)=>{
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(a.x,a.z);c.lineTo(b.x,b.z);c.stroke();
  };
  const blocked=[...obstacles],labels=[],markers=[];
  const occupied=(b,margin=2)=>blocked.some(a=>Math.abs(b.x-a.x)<(b.w+a.w)*.5+margin&&Math.abs(b.z-a.z)<(b.d+a.d)*.5+margin);
  const travellers=group.map((p,i)=>({...screen(p),p,i,chosen:!!p.friend&&(p.friend===active?.friend||p.friend===target?.friend)})).filter(inBounds);
  // At the front step the whole crew can share a handful of pixels.
  // Keep the player's arrow accurate and let the crests fan out on stems.
  for(const q of travellers){
    const anchor={x:q.x,z:q.z,w:25,d:28};
    if(q.i&&occupied(anchor)){
      for(const [dx,dz] of [[-32,0],[32,0],[0,-32],[0,32],[-29,-31],[29,-31],[-29,31],[29,31]]){
        const point={...anchor,x:anchor.x+dx,z:anchor.z+dz};
        if(point.x<13||point.x>w-13||point.z<15||point.z>h-14||occupied(point))continue;
        Object.assign(q,point,{anchor});break;
      }
    }
    blocked.push({x:q.x,z:q.z,w:25,d:28});
  }
  c.clearRect(0,0,w,h);c.lineCap='round';c.lineJoin='round';
  const spots=new Set([active,target,...places.filter(a=>a.type===filter)]);
  for(const place of spots){
    if(!place||place.friend)continue;
    const chosen=place===active||place===target;
    const anchor=screen({...place,y:roofHeight(place)}),r=chosen?14:view.k<1.8?7:10.5;
    if(!inBounds(anchor))continue;
    const point={...anchor,w:r*2,d:r*2};
    if(!chosen&&occupied(point)){
      // Short stems leave friends, home and neighbouring counters distinct.
      point.z-=26;
      if(view.k<1.8||point.z<11||occupied(point))continue;
    }
    if(chosen&&occupied(point)&&point.z>46)point.z-=29;
    blocked.push(point);
    markers.push({...point,anchor,place,chosen,r});
  }
  c.font='850 12.5px Bay';c.textAlign='center';c.textBaseline='middle';
  function label(q,name,background,ink){
    const size=Math.min(c.measureText(name).width+18,w-10);
    for(const [dx,dz] of [[0,-26],[0,26],[size*.5+17,0],[-size*.5-17,0]]){
      const x=clamp(q.x+dx,size/2+4,w-size/2-4),z=q.z+dz;
      const b={x,z,w:size,d:21};
      if(z<14||z>h-14||occupied(b,.4))continue;
      labels.push({...b,name,background,ink});blocked.push(b);q.label=b;return;
    }
  }
  const note=m=>label(m,m.place.name,m.chosen?'#ffd172':'#163740f5',m.chosen?'#34291c':'#fff5d9');
  for(const m of markers)if(m.chosen)note(m);
  for(const a of travellers)if(a.i&&a.p.name)label(a,a.p.name,a.chosen?'#ffd172':navy,a.chosen?'#34291c':a.p.sign?.color||'#fff9e7');
  for(const m of markers)if(!m.chosen&&view.k>=2.45)note(m);
  for(const m of [...markers].reverse()){
    const {x,z,r,anchor,chosen,place}=m,fill=chosen?'#ffd270':'#fff5d9';
    if(chosen&&place.w){
      const ground=screen(place);
      c.save();c.translate(ground.x,ground.z);c.scale(view.k,view.k*Math.sin(view.pitch));c.rotate(view.turn);
      c.beginPath();c.roundRect(-place.w/2-1,-place.d/2-1,place.w+2,place.d+2,1.4);
      c.lineWidth=4.5/view.k;c.strokeStyle='#50351acd';c.stroke();
      c.lineWidth=2.6/view.k;c.strokeStyle=fill;c.stroke();c.restore();
    }
    if(anchor.z!==z){stroke(anchor,m,4,'#382522');stroke(anchor,m,2,fill);}
    dot(x,z+.8,r+1.5,'#142c3580');dot(x,z,r,fill);dot(x,z,r-2.1,colors[place.type]);
    if(r>=9){
      c.save();c.translate(x,z);c.scale(r/17,r/17);c.translate(-12,-12);
      c.strokeStyle='#fff7dd';c.lineWidth=2.6;c.stroke(glyph(place));c.restore();
    }
  }
  for(const q of travellers)if(q.anchor){
    stroke(q.anchor,q,3.4,navy);stroke(q.anchor,q,1.6,q.p.sign?.color||'#fff9e7');
  }
  for(const q of travellers.reverse()){
    const {x,z,p,i,chosen}=q,a=(p.yaw||0)+view.turn;
    const ink=p.sign?.color||'#fff9e7';
    c.save();c.translate(x,z);
    if(chosen){dot(0,0,15.7,navy);dot(0,0,14,'#ffd172');}
    dot(0,.5,12,'#133b46ae');dot(0,0,10.6,i?ink:'#fffbea');dot(0,0,8.8,navy);
    if(i){
      markers.push({...q,r:11,place:p});
      c.fillStyle=ink;c.font='900 13px Bay';c.fillText(p.sign?.glyph||'•',0,p.sign?.name==='Chevron'?4.2:.8,15);
    }else{
      c.rotate(Math.atan2(Math.sin(a),Math.cos(a)*Math.sin(view.pitch)));
      c.fillStyle='#63f9da';c.beginPath();c.moveTo(0,-15);c.lineTo(6.7,5);c.lineTo(0,2);c.lineTo(-6.7,5);c.closePath();
      c.strokeStyle=navy;c.lineWidth=1.85;c.stroke();c.fill();
    }
    c.restore();
  }
  for(const {x,z,w:size,name,background,ink} of labels){
    c.fillStyle=background;c.beginPath();c.roundRect(x-size/2,z-10.5,size,21,10.5);c.fill();
    c.fillStyle=ink;c.fillText(name,x,z+.64,size-15);
  }
  return markers;
}
