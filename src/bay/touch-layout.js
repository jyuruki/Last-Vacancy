import {clamp} from './math.js';

// All geometry is in CSS pixels, before the pressed-state animation.
// Use one calculation for dragging, restoring and changing the active tools.
export function overlap(a,b,gap=4){
  return a.x+a.w+gap>b.x+.01&&b.x+b.w+gap>a.x+.01&&a.y+a.h+gap>b.y+.01&&b.y+b.h+gap>a.y+.01;
}
function fit(box,{l,t,r,b}){
  return {...box,x:clamp(box.x,l,r-box.w),y:clamp(box.y,t,b-box.h)};
}
export function openPosition(want,bounds,occupied,gap=4){
  const {l,t,r,b}=bounds,{w,h}=want;
  if(r-l<w||b-t<h)return null;
  const goal=fit(want,bounds);
  if(occupied.every(q=>!overlap(goal,q,gap)))return goal;
  // The nearest clear rectangle must touch an obstacle or the safe area
  // on at least one axis. Test those edges instead of walking a pixel grid.
  const xs=new Set([goal.x,l,r-w]),ys=new Set([goal.y,t,b-h]);
  for(const q of occupied){
    xs.add(q.x-w-gap);xs.add(q.x+q.w+gap);
    ys.add(q.y-h-gap);ys.add(q.y+q.h+gap);
  }
  let best=null,cost=Infinity;
  for(const x of xs){
    if(x<l||x+w>r+.01)continue;
    const dx2=(x-goal.x)**2;
    if(dx2>=cost)continue;
    for(const y of ys){
      if(y<t||y+h>b+.01)continue;
      const d=dx2+(y-goal.y)**2;
      if(d>=cost)continue;
      const candidate={...goal,x,y};
      if(occupied.some(q=>overlap(candidate,q,gap)))continue;
      best=candidate;cost=d;
    }
  }
  return best;
}
export function padGroup(width,height,left){
  return (width<height?'tall':'wide')+(left?'-left':'-right');
}
export function packButton({x,y,w,h},{l,t,r,b}){
  return [clamp((x-l)/Math.max(1,r-l-w)),clamp((y-t)/Math.max(1,b-t-h))];
}
function desired(base,{bounds,positions,inherited,offsets,width,height}){
  const {key,w,h}=base,{l,t,r,b}=bounds;
  const pos=positions?.[key]||inherited?.[key],old=offsets?.[base.action];
  if(pos)return {...base,x:l+pos[0]*(r-l-w),y:t+pos[1]*(b-t-h)};
  if(old)return {...base,x:base.x+old[0]*width,y:base.y+old[1]*height};
  return base;
}
function place(list,blocked,bounds,defaults=false){
  const used=[...blocked],result=new Map();
  for(const {base,want} of list){
    const q=openPosition(defaults?base:want,bounds,used);
    if(!q)return null;
    result.set(q.key,q);used.push(q);
  }
  return result;
}
export function layoutButtons(plan){
  const {slots,bounds,fixed=[],avoid=[]}=plan;
  const list=slots.map(base=>({base,want:desired(base,plan)}));
  // In a dense layout protect the player's custom controls first. Defaults
  // follow with the varying interaction label last, to keep actions stable.
  const priority=({want,base})=>plan.positions?.[base.key]?0:want!==base?1:base.key==='use'?3:2;
  const ordered=list.slice().sort((a,b)=>priority(a)-priority(b));
  const full=fixed.concat(avoid);
  return place(ordered,full,bounds)||(avoid.length&&place(ordered,fixed,bounds))||
    place(list,full,bounds,true)||place(list,fixed,bounds,true);
}
