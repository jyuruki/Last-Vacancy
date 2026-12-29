import {clamp} from '../math.js';

// Coordinates are in CSS pixels. Keep the canvas and both thumb zones in
// the same coordinate system, including after an iPhone changes orientation.
export function layout({w,h,l=0,t=0,r=w,b=h,scale=1,southpaw=false,stick=false,keys=[]}){
  const portrait=w<h,sw=r-l,sh=b-t,short=Math.min(w,h);
  const count=keys.length,cols=count>3?2:1,rows=Math.ceil(count/cols)||1;
  const gap=clamp(Math.round(short*.024),6,11),head=53;
  const size=clamp(short*.16,portrait?58:54,79)*clamp(Number(scale)||1,.85,1.38)*(count===1?1.148:1);
  // Reserve a row above the controls for Back and layout editing tools.
  const d=Math.max(44,Math.floor(Math.min(size,94,(sh-head-8-(rows-1)*gap)/rows,(sw*.58-gap*(cols-1))/cols)));
  const padWidth=count?cols*d+gap*(cols-1):0;
  const bottom=b-Math.max(0,Math.min(portrait?h*.06:8,sh-head-rows*d-gap*(rows-1)));
  const slots=keys.map((key,i)=>({
    key,d,x:southpaw?l+i%cols*(d+gap):r-d-i%cols*(d+gap),
    y:bottom-d-Math.floor(i/cols)*(d+gap)
  }));
  const diameter=stick?Math.floor(clamp(Math.min(short*(portrait?.31:.25)*Math.sqrt(clamp(Number(scale)||1,.85,1.38)),
    sw-padWidth-2*gap-10,sh-head-16),72,126)):0;
  const joy=stick?{x:southpaw?r-diameter-10:l+10,y:Math.max(t+head,b-diameter-(portrait?h*.11:16)),d:diameter}:null;

  // Reclaim the narrow decorative CSS gutter, never the camera cutout.
  // On wide screens use the letterbox for the thumbs. Keep text legible
  // when playing on a 16:9 or squarer display.
  const left=Math.max(0,l-10),right=Math.min(w,r+10);
  const top=Math.max(0,t-8),base=Math.min(h,b+9);
  const width=Math.min(right-left,(base-top)*16/9),space=right-left-width;
  const rest=stick?diameter*.51:0,actions=padWidth*(count>3?.72:.59);
  const margin=portrait?0:Math.min(space+width*.11,2*Math.max(actions,rest),actions+rest+18);
  const viewW=Math.min(width,right-left-margin),viewH=viewW*9/16;
  const delta=Math.min((right-left-viewW)*.32,margin*.23);
  const bias=portrait?0:clamp((rest-actions)/2,-delta,delta);
  const x=clamp((left+right-viewW)/2+(southpaw?-bias:bias),left,right-viewW);
  const y=clamp((top+base-viewH)/2-(portrait?h*.095:0),top,base-viewH);
  return {slots,joy,view:{x,y,w:viewW,h:viewH},bounds:{l,r,t:t+head,b},portrait,gap};
}

export function padName(game,portrait,southpaw){
  return game+(portrait?'-tall':'-wide')+(southpaw?'-left':'-right');
}

const overlap=(a,b)=>a.x+a.d+6>b.x&&a.x<b.x+b.d+6&&a.y+a.d+6>b.y&&a.y<b.y+b.d+6;
const confine=(q,{l,t,r,b})=>({...q,x:clamp(q.x,l,r-q.d),y:clamp(q.y,t,b-q.d)});
export function packPad({bounds:{l,t,r,b},slots}){
  return Object.fromEntries(slots.map(({key,d,x,y})=>[key,[(x-l)/Math.max(1,r-l-d),(y-t)/Math.max(1,b-t-d)]]));
}

// A saved layout can be reopened with larger keys or a smaller safe area.
// Resolve overlaps once on resize, preferring the closest clear button edge.
export function restorePad(plan,saved){
  if(!saved)return plan;
  const {bounds,joy}=plan,{l,t,r,b}=bounds,used=joy?[joy]:[],slots=[];
  for(const slot of plan.slots){
    const xy=saved[slot.key],d=slot.d;
    if(!Array.isArray(xy)||xy.length!==2||!xy.every(Number.isFinite))return plan;
    let box=confine({...slot,x:l+Math.round(xy[0]*(r-l-d)),y:t+Math.round(xy[1]*(b-t-d))},bounds);
    if(used.some(q=>overlap(q,box))){
      const xs=[box.x,slot.x,l,r-d],ys=[box.y,slot.y,t,b-d];
      for(const q of used){
        xs.push(q.x-d-6,q.x+q.d+6);ys.push(q.y-d-6,q.y+q.d+6);
      }
      let best=null,cost=Infinity;
      for(const x of xs)for(const y of ys){
        const candidate=confine({...box,x,y},bounds),distance=(candidate.x-box.x)**2+(candidate.y-box.y)**2;
        if(distance>=cost||used.some(q=>overlap(q,candidate)))continue;
        best=candidate;cost=distance;
      }
      if(!best)return plan;
      box=best;
    }
    slots.push(box);used.push(box);
  }
  return {...plan,slots};
}

export function dragKey(plan,key,x,y){
  const {slots,joy,bounds}=plan,old=slots.find(q=>q.key===key);
  if(!old)return null;
  const next=confine({...old,x:Math.round(x),y:Math.round(y)},bounds);
  const swap=slots.find(q=>q!==old&&Math.hypot(q.x-next.x,q.y-next.y)<old.d*.47);
  const blocked=!swap&&(!!joy&&overlap(next,joy)||slots.some(q=>q!==old&&overlap(q,next)));
  const positions=slots.map(q=>q===swap?{...old,key:q.key}:q!==old?q:swap?{...swap,key}:next);
  return {next,blocked,swap:swap?.key,plan:blocked?plan:{...plan,slots:positions}};
}

export function position(node,{x,y,w,h,d}){
  const s=node.style;
  s.left=x+'px';s.top=y+'px';s.width=(d??w)+'px';s.height=(d??h)+'px';
}

export function fitPad(scene){
  const {g,spec,stage,overlay,pad,slots,stick,bounds}=scene;
  const safe=bounds.getBoundingClientRect();
  const base=layout({w:innerWidth,h:innerHeight,l:safe.left,t:safe.top,r:safe.right,b:safe.bottom,
    scale:g.opt.scale,southpaw:g.opt.southpaw,stick:!scene.watch&&spec.control.startsWith('stick'),keys:slots});
  const name=padName(spec.id,base.portrait,g.opt.southpaw);
  const plan=restorePad(base,(scene.draft||g.opt.arcadePads)?.[name]);
  plan.name=name;
  if(spec.touchLayout&&!scene.watch){
    const q=scene.projection=g.input.touch?spec.touchLayout(plan,g.opt):null;
    const view=q?.view||plan.view,ratio=view.h/view.w;
    const low=g.opt.power||g.opt.render==='low';
    const width=Math.round(Math.min(low?960:1440,Math.max(640,view.w*devicePixelRatio),
      Math.sqrt((low?610000:1300000)/ratio)));
    const height=Math.round(width*ratio);
    if(stage.width!==width||stage.height!==height){
      stage.width=width;stage.height=height;scene.lastDraw=null;
    }
    position(stage,view);
  }else position(stage,plan.view);
  if(plan.joy){
    const {x,y,d}=plan.joy;
    overlay.style.setProperty('--joy-x',x+'px');overlay.style.setProperty('--joy-y',y+'px');
    overlay.style.setProperty('--joy-d',d+'px');
    if(!scene.grip)stick.firstChild.style.translate='';
  }
  for(const button of pad.children){
    const box=plan.slots.find(q=>q.key===button.dataset.action);
    if(!box)continue;
    position(button,box);
    button.style.fontSize=clamp(box.d*.193,10,16)+'px';
  }
  return plan;
}
