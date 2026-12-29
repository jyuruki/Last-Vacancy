import {Vector3} from 'three';
import {button} from './interface.js';
import {measurement,species} from './fish-data.js';

export function tankWatch(studio){
  const v=new Vector3(),surface=studio.surface;
  let active='',view=[],tag='',size,swipe=null;
  const target=()=>view.find(o=>o.catch.id===active);
  studio.follow=()=>{
    const o=target();
    return o?o.root.getWorldPosition(v):null;
  };
  function select(id){
    active=id;
    const o=target(),buttons=studio.buttons;
    buttons.replaceChildren();
    if(o){
      const f=o.catch,idx=view.indexOf(o);
      studio.tag(species[f.kind].name+' · '+measurement(f));
      studio.aim(1.09*size.y,Math.max(size.z*1.024,.664+f.length*.021));
      buttons.append(button('All fish',()=>select('')));
      if(view.length>1)buttons.append(button('Next',()=>select(view[(idx+1)%view.length].catch.id),'','fish'));
    }else{
      active='';studio.tag(tag);
      studio.aim(1.028*size.y,3.326*size.x);
      if(view.length)buttons.append(button('Watch',()=>select(view[0].catch.id),'','view'));
    }
  }
  function tap(x,y){
    // Compare projected points on each flank, taking the nearer fish
    // when two silhouettes cross. A drag still rotates the cabinet.
    let choice,score=Infinity;
    for(const o of view){
      for(const d of [-.33,-.16,0,.16,.33]){
        v.set(d,0,0);o.root.localToWorld(v);v.project(studio.camera);
        const px=(1+v.x)*innerWidth*.5,py=(1-v.y)*innerHeight*.5;
        const gap=Math.hypot(x-px,y-py);
        if(gap<=22&&v.z>-1&&v.z<1&&gap+v.z*180<score){choice=o;score=gap+v.z*180;}
      }
    }
    if(choice)select(choice.catch.id);
  }
  surface.addEventListener('pointerdown',e=>{
    if(!e.target.closest('button')&&view.length)swipe={x:e.clientX,y:e.clientY,id:e.pointerId};
  });
  surface.addEventListener('pointermove',e=>{
    if(swipe?.id===e.pointerId&&Math.hypot(e.clientX-swipe.x,e.clientY-swipe.y)>7)swipe=null;
  });
  surface.addEventListener('pointerup',e=>{
    if(swipe?.id===e.pointerId&&Math.hypot(e.clientX-swipe.x,e.clientY-swipe.y)<=7)tap(e.clientX,e.clientY);
    swipe=null;
  });
  surface.addEventListener('pointercancel',()=>{swipe=null;});
  return {select,set(fish,scale,summary){
    size=scale;tag=summary;view=fish?.targets||[];select(active);
  }};
}
