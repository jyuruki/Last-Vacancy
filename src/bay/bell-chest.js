import {box,blob,group,rod,lit,bake,shadow,paint} from './kit.js';
import {clamp,damp,dist} from './math.js';
import {iron,bronze,H} from './bell-stone.js';
import {revealChest} from './bell-reveal.js';
import {clearGrip} from './bell-contact.js';
import {barOffset,railHeight,barTravel,depression,releaseAt} from './bell-latch.js';

const wood='#603947',gold='#ffd87d',openAngle=-1.823;

// Four brass bars are mechanically linked. A pull from either end retracts
// the same lock. All four move in a single batch, without resizing the hull.
function lock(base,lid,c){
  const rail=group(lid);
  rail.name='Reliquary lock';
  for(let i=0;i<4;i++){
    const d=barOffset(i),guide=group(base,0,0,0,i*H),link=group(rail,0,0,0,i*H);
    box(guide,0,.509,d-.089,.312,.355,.045,iron);
    for(const k of [-1,1]){
      box(guide,k*.226,.507,d-.089,.052,.379,.045,bronze);
      box(link,k*.226,0,d-.047,.064,.092,.115,bronze);
    }
    rod(link,[-.246,0,d],[.246,0,d],.033,gold,7);
    box(link,0,.049,d-.049,.088,.19,.044,bronze);
    blob(link,0,0,d+.013,.049,.063,.037,lit(c),true);
  }
  bake(rail);rail.position.y=railHeight;
  return rail;
}

export function treasure(w,id,x,y,z,ry,opened,title,use,c=gold){
  const a=group(w.fixed,x,y,z,ry),lid=group(w.dynamic,x,y,z,ry);
  box(a,0,.357,0,1.328,.677,.856,wood);
  box(a,0,.711,0,1.373,.046,.883,bronze);
  box(a,0,.731,0,1.259,.016,.768,iron);
  for(const t of [-1,1])box(a,t*.499,.38,0,.124,.718,.906,bronze);
  const rail=lock(a,lid,c);
  const hinge=group(lid,0,.731,-.427);
  hinge.name='Reliquary lid';
  box(hinge,0,.132,.421,1.379,.249,.898,wood);
  box(hinge,0,.277,.421,1.367,.091,.646,paint(wood,1.281));
  for(const t of [-1,1]){
    box(hinge,t*.504,.129,.424,.133,.286,.93,bronze);
    box(hinge,t*.504,.281,.424,.133,.122,.695,bronze);
  }
  box(hinge,0,.049,.889,.235,.138,.045,bronze);
  shadow(a,0,0,2.513,1.676);
  let unlocked=!!opened(),duration=1,reveal;
  bake(hinge);hinge.rotation.x=unlocked?openAngle:0;
  w.solid(x,y+.436,z,1.381,.888,.933,{owner:id});
  w.focus(id,x,y+.981,z,title,use,{r:2.628,size:.774,hidden:opened,front:p=>clearGrip(w,p,w.devices.get(id)),through:true});
  w.update.push((dt,eye)=>{
    const o=w.devices.get(id),near=eye&&dist(o,eye)<12;
    const h=near&&w.g.bell.live(w.id)?.heroes?.find(h=>h.channel===id&&h.action==='take'&&!h.down);
    const drop=h?depression(o.type,h.progress):0;
    if(h)rail.position.y=railHeight-drop*barTravel;
    else if(rail.position.y!==railHeight)rail.position.y=near?damp(rail.position.y,railHeight,18,dt):railHeight;
    // Everyone sees the lift. A market key belongs to one player, so the
    // same box closes again for an observer who can still take theirs.
    if(reveal&&!reveal(dt,near))reveal=null;
    const watching=o.type==='market'&&(h?h.id!==w.g.s.id&&h.progress>=releaseAt(o.type):!!reveal);
    const lifted=!!opened()||!!watching;
    if(lifted!==unlocked){
      unlocked=lifted;duration=0;
      if(near&&w===w.g.world){
        w.g.sound?.play(lifted?'bolt':'latch',.53,.821);
        if(lifted&&!reveal){
          reveal=revealChest(w,o,c,o.type==='market'&&h?h.id:w.g.s.id);
          if(!reveal(dt))reveal=null;
        }
      }
    }
    if(!near){duration=1;hinge.rotation.x=lifted?openAngle:0;return;}
    if(duration>=1)return;
    duration=clamp(duration+dt/(lifted?.451:.639));
    const swing=duration*duration*(3-2*duration),stop=Math.max(0,1-Math.abs(duration-.843)*6.36);
    hinge.rotation.x=!lifted&&duration===1?0:openAngle*(lifted?swing+stop*.082:1-swing);
  });
}
