import {clamp} from '../math.js';
import {tapY,fxTop} from './charts.js';

// Keep authoritative coordinates on the same 960 × 540 deck for cabinets,
// desktop and replay. The phone can extend the runway or make the pads taller.
export const standard={height:540,head:59,line:tapY,rise:301,fx:fxTop,top:tapY+9,pad:59,wide:85,
  wideY:fxTop+4,touch:false,note:1};
export function touchLanes(plan,opt){
  const {view,bounds}=plan;
  const room=bounds.b-bounds.t;
  const tall=room>view.h+10;
  const h=tall?Math.min(1.54*view.w,room):view.h;
  const y=tall?bounds.t+(room-h)*.47:view.y;
  const unit=960/view.w,height=Math.round(h*unit);
  const head=view.w<520&&height>660?90:59;
  const gap=Math.round(clamp(unit*5.4,8,17));
  const scale=Math.sqrt(clamp(Number(opt.scale)||1,.85,1.38));
  const size=clamp(view.w*.116,46,68)*scale;
  const roomForOne=Math.max(44,(height-head-209-3*gap)/2);
  const pad=Math.ceil(Math.max(44*unit,Math.min(roomForOne,202,size*unit)));
  const wide=pad,line=height-pad-wide-gap*3,top=line+gap,wideY=top+pad+gap;
  const fx=wideY-gap*.5;
  return {view:{...view,h,y},height,head,line,rise:line-head-3,fx,top,pad,wide,wideY,touch:true,
    note:clamp(unit*.777,1,1.64),effectY:line-tapY,
    // Map to the corresponding side of the FX separator before integer encoding.
    pointY:v=>v*height>=fx?fxTop+(v*height-fx)*(540-fxTop)/(height-fx):v*height*(fxTop-1)/fx};
}
