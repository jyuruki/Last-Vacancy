import {padKey} from './pad-presets.js';
import {layoutButtons,padGroup,openPosition,packButton} from './touch-layout.js';

function rect(node){
  const {left:x,top:y,width:w,height:h}=node.getBoundingClientRect();
  return {x,y,w,h};
}
function baseButton(node,top=false){
  const action=node.dataset.action,actual=rect(node);
  // The centre survives the scale animation during a press. Retain
  // subpixel edges even if the viewport or text width is fractional.
  const css=getComputedStyle(node),w=parseFloat(css.width),h=parseFloat(css.height);
  const x=actual.x+(actual.w-w)/2-(node.padX||0);
  const y=actual.y+(actual.h-h)/2-(node.padY||0);
  return {key:top?'top-'+action:action,action,node,x,y,w,h};
}
function position(base,target){
  base.node.padX=target.x-base.x;base.node.padY=target.y-base.y;
  const shift=base.node.padX+'px '+base.node.padY+'px';
  if(base.node.style.translate!==shift)base.node.style.translate=shift;
}
export class TouchSurface{
  constructor(ui){
    this.ui=ui;this.dirty=true;
    if(typeof ResizeObserver!=='undefined'){
      const observer=new ResizeObserver(()=>this.fit());
      for(const n of [ui.touchbounds,ui.editnote,ui.interact])observer.observe(n);
      this.observer=observer;
    }
  }
  invalidate(){
    this.ui.hud.classList.remove('dense');this.dirty=true;
    if(this.ui.g.input?.configuring)this.fit();
  }
  redraw(mode,top,items,focus,scope){
    this.scope=scope;
    const names=a=>a.map(i=>i?.key).join(',');
    const next=[mode,scope,names(top),names(items),!!focus,this.ui.editnote.hidden].join('|');
    if(next!==this.shape||this.dirty){
      this.ui.hud.classList.remove('dense');this.shape=next;this.fit();
    }
  }
  fit(){
    const ui=this.ui,g=ui.g;
    if(ui.hud.hidden||!g.input||this.drag){this.dirty=true;return;}
    const {left:l,right:r,top:t,bottom:b}=ui.touchbounds.getBoundingClientRect();
    if(r<=l||b<=t)return;
    const width=innerWidth,height=innerHeight,left=g.opt.southpaw;
    const slots=[],bounds={l,r,t,b},fixed=[],avoid=[];
    const collect=(map,top)=>{
      for(const node of map.values())if(!node.style.visibility&&node.offsetWidth)slots.push(baseButton(node,top));
    };
    collect(ui.top,true);
    collect(ui.buttons,false);
    if(!ui.interact.hidden)slots.push(baseButton(ui.interact));
    if(!ui.editnote.hidden)fixed.push(rect(ui.editnote));
    if(!ui.reticle.hidden)avoid.push({x:width/2-13,y:height/2-13,w:26,h:26});
    // Keep the starting point for the other thumb clear. Once moving,
    // the floating stick can cross a button without pressing it.
    if(g.input.touch&&!g.activity?.noStick){
      const x=left?r-width*.11:l+width*.11;
      avoid.push({x:x-30,y:b-Math.max(42,height*.13)-30,w:60,h:60});
    }
    const group=padGroup(width,height,left);
    const id=padKey(group,this.scope);
    const positions=g.opt.touchPads?.[id];
    const plan={slots,bounds,width,height,group:id,fixed,avoid,positions,
      inherited:this.scope?g.opt.touchPads?.[group]:null,offsets:g.opt.offsets};
    const placed=layoutButtons(plan);
    if(!placed&&!ui.hud.classList.contains('dense')){
      ui.hud.classList.add('dense');this.fit();return;
    }
    for(const base of slots)position(base,placed?.get(base.key)||base);
    this.plan=plan;this.placed=placed;this.dirty=false;
  }
  begin(button){
    if(this.dirty)this.fit();
    const base=this.plan?.slots.find(s=>s.node===button),start=base&&this.placed?.get(base.key);
    if(!start||this.drag)return false;
    const blocked=[...this.plan.fixed,...this.placed.values()].filter(q=>q!==start);
    this.drag={base,start,blocked,target:start};
    return true;
  }
  move(dx,dy){
    if(!this.drag)return;
    const {base,start,blocked}=this.drag;
    const box={...start,x:start.x+dx,y:start.y+dy};
    const target=openPosition(box,this.plan.bounds,blocked.concat(this.plan.avoid))||
      openPosition(box,this.plan.bounds,blocked);
    if(target){this.drag.target=target;position(base,target);}
  }
  finish(cancel){
    if(!this.drag)return;
    const {base,start,target}=this.drag,{group,bounds}=this.plan,g=this.ui.g;
    this.drag=null;
    if(!cancel&&(Math.abs(start.x-target.x)>.5||Math.abs(start.y-target.y)>.5)){
      const pad=g.opt.touchPads[group]??={};
      pad[base.key]=packButton(target,bounds);
      if(!g.store.options())g.tell('Controls saved for this session only',3,'warn');
    }
    this.fit();
  }
  reset(){
    const g=this.ui.g;
    g.input.reset();
    const group=padGroup(innerWidth,innerHeight,g.opt.southpaw);
    delete g.opt.touchPads[padKey(group,this.scope)];
    if(!this.scope)g.opt.offsets={};
    this.fit();
    if(!g.store.options())g.tell('Controls reset for this session only',3,'warn');
  }
}
