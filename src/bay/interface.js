import {esc,clamp,money,clock} from './math.js';
import {level} from './save.js';
import {padScope} from './pad-presets.js';
import {TouchSurface} from './touch-surface.js';
import {keyLabel} from './input.js';

const paths={
  tap:'M7 11V5A2 2 0 0 1 11 5V10M11 7Q15 4 15 8V11M15 8Q19 6 19 10V12M19 10Q22 9 22 13V16L18 21H10L4 15Q1 10 7 13L10 15',
  grab:'M12 2V8M7 9L12 6L17 9L21 15L17 21L15 20M9 20L7 21L3 15L7 9M12 8V13L14 16',
  drop:'M12 2Q10 6 6 11C2 17 6 22 12 22C18 22 22 17 18 11Q14 6 12 2M8 14Q7 17 11 18',
  undo:'M9 4L3 10L9 16M3 10H15Q22 10 20 16Q19 20 12 20',
  redo:'M15 4L21 10L15 16M21 10H9Q2 10 4 16Q5 20 12 20',
  compare:'M9 5H3V19H9M15 5H21V19H15M12 2V22',
  layers:'M12 3L22 8L12 13L2 8ZM2 12L12 17L22 12M2 16L12 21L22 16',
  wall:'M2 4H22V20H2ZM2 9H22M2 15H22M8 4V9M16 4V9M12 9V15M8 15V20M16 15V20',
  door:'M4 21V4L15 2V22L4 21H2M15 4H20V21H22M11 12H11.4',
  pane:'M4 18V3H20V18M12 3V18M4 11H20M2 19H22M4 21H20',
  grid:'M4 3V21M12 3V21M20 3V21M3 4H21M3 12H21M3 20H21',
  brush:'M4 3H17V10H4ZM17 6H21V13H11V16M9 16H13V22H9Z',
  extend:'M3 21V3H15V9H21V21ZM15 9H9V21M12 15H18M15 12V18',
  anchor:'M12 7V21M8 10H16M12 7A2.5 2.5 0 1 1 12 2A2.5 2.5 0 1 1 12 7M3 14Q5 20 12 21Q19 20 21 14M2 18L3 14L7 16M17 16L21 14L22 18',
  net:'M9 15L3 21M14 19L5 10Q9 -1 18 5Q25 11 14 19ZM9 6L18 15M13 4L20 11M9 14L18 5M13 17L20 10',
  fishing:'M2 21L17 6Q21 1 21 7V15A3 3 0 0 1 15 15L17 17M5 17L8 20M8 15A2.5 2.5 0 1 1 8 20',
  flag:'M5 22V3Q8 1 12 3T21 3V14Q17 16 12 14T5 14M5 8H11V14M11 3V8H16V14M16 3V8H21',
  brake:'M12 7V12M12 16H12.1M12 20A8 8 0 1 1 12 4A8 8 0 1 1 12 20M3 5Q-1 12 3 19M21 5Q25 12 21 19',
  slide:'M4 21C17 13 1 15 7 10M12 22C25 14 8 16 14 11M7 9L5 4L16 1L19 6L7 9Z',
  horn:'M3 10L8 9L16 4V19L8 14H3ZM6 14L7 19H10L9 15M20 7Q24 12 20 17',
  flask:'M9 3H15M10 3V9L5 15Q2 21 8 21H16Q22 21 19 15L14 9V3M7 13Q10 11 12 13T17 13',
  menu:'M4 6H20M4 12H20M4 18H15',
  map:'M3 5L9 3L15 5L21 3V19L15 21L9 19L3 21ZM9 3V19M15 5V21',
  inspect:'M10 3A7 7 0 1 1 9.99 3M15 15L21 21M10 7V13M7 10H13',
  view:'M3 7H7L9 4H15L17 7H21V20H3ZM16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13Z',
  close:'M5 5L19 19M19 5L5 19',back:'M10 5L3 12L10 19M3 12H21',
  sun:'M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12M12 1V4M12 20V23M1 12H4M20 12H23M4 4L6 6M18 18L20 20M4 20L6 18M18 6L20 4',
  moon:'M20 15A9 9 0 0 1 9 4A9 9 0 1 0 20 15Z',
  coin:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12ZM12 6V18M15 9Q12 7 10 9Q8 11 12 12Q16 13 14 15Q12 17 9 15',
  home:'M3 11L12 3L21 11M5 10V21H10V14H14V21H19V10',
  use:'M5 13V9A1.5 1.5 0 0 1 8 9V12V4A1.5 1.5 0 0 1 11 4V11V6A1.5 1.5 0 0 1 14 6V11V8A1.5 1.5 0 0 1 17 8V14L19 12Q22 11 21 14L17 20Q15 22 9 21L4 15Q2 12 5 13Z',
  bag:'M4 8H20L21 21H3ZM8 9V6A4 4 0 0 1 16 6V9',
  sprint:'M14 4A1.5 1.5 0 1 0 14 1A1.5 1.5 0 0 0 14 4M4 10L9 6L14 7L17 11H21M12 7L10 13L15 16L13 22M10 13L7 18H2',
  jump:'M5 11L12 4L19 11M12 4V17M5 21H19',
  crown:'M2 6L7 11L12 4L17 11L22 6L19 18H5ZM6 21H18',
  rotate:'M3 10A9 9 0 1 1 5 18M3 4V10H9',
  party:'M11 8A3.5 3.5 0 1 1 4 8A3.5 3.5 0 1 1 11 8M1 20Q1 14 7.5 14Q14 14 14 20M15 5Q21 5 20 9Q19 12 16 12M17 15Q22 15 22 20',
  aim:'M20 12A8 8 0 1 1 4 12A8 8 0 1 1 20 12M12 1V8M12 16V23M1 12H8M16 12H23',
  book:'M12 6Q8 3 2 5V19Q8 17 12 20Q16 17 22 19V5Q16 3 12 6V20',
  check:'M4 12L10 18L21 6',more:'M5 12H5.5M12 12H12.5M18.5 12H19',
  axe:'M3 21L16 6M13 3L21 11L18 14L10 6ZM11 7L6 7L3 10Q6 17 13 20L16 17L16 12',
  sword:'M3 21L9 15M5 12L12 19M8 14L17 4L21 3L20 7L10 17',
  shield:'M12 3L21 6V12Q20 18 12 22Q4 18 3 12V6Z',
  steer:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12ZM3 10L9 11H15L21 10M9 11L12 21L15 11',
  up:'M4 15L12 7L20 15',down:'M4 9L12 17L20 9',left:'M15 4L7 12L15 20',right:'M9 4L17 12L9 20',
  pin:'M12 22S4 14 4 9A8 8 0 1 1 20 9Q20 14 12 22ZM15 9A3 3 0 1 1 9 9A3 3 0 1 1 15 9',
  plus:'M12 4V20M4 12H20',minus:'M4 12H20',
  fish:'M3 6L9 12L3 18ZM9 12Q15 3 22 12Q15 21 9 12M18 11H18.1',
  gear:'M10 2H14L15 5L18 6L21 6L22 10L20 12L22 15L20 18L17 18L15 20L14 22H10L9 19L6 18H3L2 14L4 12L2 9L4 6H7L9 4ZM16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12',
  wave:'M2 7Q5 4 9 7T16 7T23 7M2 13Q5 10 9 13T16 13T23 13M2 19Q5 16 9 19T16 19T23 19'
};
export const iconPath=name=>paths[name]||paths.more;
export function icon(name){
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+iconPath(name)+'"/></svg>';
}
export const $=(q,root=document)=>root.querySelector(q);
export function el(tag,cls='',html=''){
  const n=document.createElement(tag);n.className=cls;n.innerHTML=html;return n;
}
export function button(text,fn,cls='',ic=''){
  const b=el('button',cls,(ic?icon(ic):'')+esc(text));b.type='button';b.title=text;b.onclick=e=>{e.stopPropagation();fn?.(e,b);};return b;
}
export function row(...nodes){const r=el('div','row');r.append(...nodes.filter(Boolean));return r;}
export function grid(...nodes){const r=el('div','grid');r.append(...nodes.filter(Boolean));return r;}
export const bodyText=text=>el('p','copy',esc(text));
export const title=text=>el('h3','',esc(text));
export function line(text,sub='',fn,extra='',cls=''){
  const node=el(fn?'button':'div','entry '+cls);
  node.innerHTML='<span><strong>'+esc(text)+'</strong>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+(extra?'<b>'+esc(extra)+'</b>':fn?icon('right'):'');
  if(fn)node.onclick=e=>{e.stopPropagation();fn(e,node);};
  return node;
}
export function slider(name,v,min,max,step,fn){
  const wrap=el('label','slider'),label=el('span','',esc(name)),bar=el('input'),num=el('b');
  Object.assign(bar,{type:'range',min,max,step,value:v});num.textContent=v;
  bar.oninput=()=>{num.textContent=bar.value;fn(+bar.value);};
  wrap.append(label,bar,num);return wrap;
}
export function tabs(names,active,fn){
  const t=el('div','tabs');
  names.forEach((name,i)=>t.append(button(name,()=>fn(i,name),active===i||active===name?'selected':'')));
  requestAnimationFrame(()=>{const b=$('.selected',t);if(b)t.scrollLeft=b.offsetLeft-t.offsetLeft-t.clientWidth/2+b.clientWidth/2;});
  return t;
}
export function bar(label,frac,cls=''){
  return '<div class="value '+cls+'"><span>'+esc(label)+'</span><i><b style="width:'+clamp(frac)*100+'%"></b></i></div>';
}
export const action=(key,label,icon='',style='',aim=false)=>({key,label,icon,style,aim});
function update(node,text){if(node._html!==text){node.innerHTML=text;node._html=text;}}
function show(node,visible){if(node.hidden===!!visible)node.hidden=!visible;}
export class Interface{
  constructor(game){
    this.g=game;
    document.querySelector('#app').innerHTML=`
      <canvas id="bay" aria-label="Briar Bay 3D"></canvas>
      <div id="vignette"></div><div id="effects"></div>
      <section id="hud" aria-label="Game controls">
        <div id="touchbounds" aria-hidden="true"></div><div id="account"></div><div id="centerinfo"></div>
        <div id="shortcuts"></div><div id="reticle"></div>
        <div id="stick"><b></b></div><div id="actions"></div>
        <button id="interact" data-action="use" hidden></button>
        <div id="feedback"></div><div id="focusbar"></div>
        <div id="stats"></div><div id="party"></div>
        <div id="intro"></div>
      </section>
      <div id="editnote" hidden></div>
      <div id="panels"></div>
      <div id="toast" role="status" aria-live="polite" hidden></div>
      <div id="graphics" role="status" hidden>Graphics paused. Restoring…</div>
        <div id="saveissue" hidden></div><div id="fade"></div>`;
    for(const name of ['bay','vignette','effects','hud','touchbounds','account','centerinfo','shortcuts','reticle','stick','actions','interact','feedback','focusbar','stats','party','intro','editnote','panels','toast','graphics','saveissue','fade'])this[name]=$('#'+name);
    this.buttons=new Map();this.top=new Map();this.nextUpdate=0;
    this.surface=new TouchSurface(this);this.apply();
  }
  touchMode(on){document.body.classList.toggle('touch',on);}
  apply(){
    const g=this.g;
    document.body.classList.toggle('left',!!g.opt.southpaw);
    document.documentElement.style.setProperty('--key-scale',g.opt.scale);
    this.surface.invalidate();
  }
  controls(parent,map,list,top=false){
    for(const [key,b] of map)if(!list.some(a=>a?.key===key)){
      if(b.classList.contains('pressed')){b.style.visibility='hidden';continue;}
      b.remove();map.delete(key);this.surface.dirty=true;
    }
    for(const [i,a] of list.entries()){
      if(!a)continue;
      let b=map.get(a.key);
      if(!b){
        b=el('button');b.dataset.action=a.key;
        b.onclick=e=>{if(e.detail===0&&e.pointerType===''&&!this.g.input.configuring)this.g.trigger(a.key);};
        map.set(a.key,b);parent.append(b);
      }
      b.style.visibility='';b.style.order=''+i;
      if(a.ready!==b.refill){
        b.refill=a.ready;
        if(a.ready===undefined)b.style.removeProperty('--ready');
        else b.style.setProperty('--ready',Math.round(a.ready*100)+'%');
      }
      if(b.dataset.desc===a.label+'|'+a.icon+'|'+a.style+'|'+a.aim)continue;
      b.dataset.desc=a.label+'|'+a.icon+'|'+a.style+'|'+a.aim;
      b.dataset.aim=a.aim?'1':'';b.setAttribute('aria-label',a.label);
      if(!top)b.dataset.caption=/\S{8}/.test(a.label)?'long':/\S{6}/.test(a.label)?'tight':'';
      b.className=(top?'shortcut':'padkey')+' '+(a.style||'')+(b.classList.contains('pressed')?' pressed':'');
      b.innerHTML=(a.icon?icon(a.icon):'')+(top?'':'<span>'+esc(a.label)+'</span>')+(keyLabel[a.key]?'<kbd>'+keyLabel[a.key]+'</kbd>':'');
    }
  }
  redraw(force=false){
    const g=this.g;
    if(g.panel||!g.world)return;
    const model=this.editModel||g.hud();
    const {title:focus,sub,items=[],top,info='',stats='',reticle=true,hint='',balance=true,center=''}=model;
    const quick=top||[g.world.id==='town'?action('map','Map','map'):null,action('view','Camera','view'),action('menu','Menu','menu')];
    this.controls(this.shortcuts,this.top,quick,true);
    this.controls(this.actions,this.buttons,items);
    this.actions.dataset.n=items.length;this.hud.dataset.mode=model.mode||'';
    show(this.interact,!!focus);
    if(focus){
      this.interact.setAttribute('aria-label',focus);
      update(this.interact,'<kbd>E</kbd>'+icon(model.icon||'use')+'<span>'+esc(focus)+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>');
    }
    show(this.account,balance||!!info);
    const t=clock(g.clock()),light=+t.slice(0,2);
    update(this.account,info||(balance?'<div class="pill wallet">'+icon('coin')+'<strong>'+money(g.s.cash)+'</strong><i></i>Lv '+level(g.s)+'</div>'+
      (g.world.id==='town'?'<div class="time">'+icon(light<6||light>=19?'moon':'sun')+'<b>'+t+'</b><span>'+esc(g.district())+'</span></div>':''):''));
    update(this.centerinfo,center);update(this.stats,stats);
    show(this.reticle,!!reticle);this.reticle.classList.toggle('engaged',!!focus);
    show(this.focusbar,!!hint);update(this.focusbar,hint);
    update(this.party,g.partyHUD?.()||'');
    this.surface.redraw(model.mode,quick,items,focus,padScope(model));
    if(this.g.store.issue){this.saveissue.textContent=this.g.store.issue;show(this.saveissue,true);}else show(this.saveissue,false);
  }
  message(text,t=2.4,type=''){
    if(!text)return;
    clearTimeout(this.expiry);this.toast.hidden=false;this.toast.className=type;
    this.toast.textContent=text;
    this.toast.getAnimations?.().forEach(a=>a.cancel());
    this.toast.animate?.([{opacity:0,transform:'translate(-50%,10px)'},{opacity:1,transform:'translate(-50%,0)'}],{duration:160});
    this.expiry=setTimeout(()=>{this.toast.hidden=true;},t*1000);
  }
  flash(color='#f9e0a4',amount=.3,time=300){
    this.effects.style.background=color;this.effects.animate?.([{opacity:amount},{opacity:0}],{duration:time,easing:'ease-out'});
  }
  open(name,opts={}){
    const g=this.g;
    g.close(false);g.input.reset();
    if(document.pointerLockElement)document.exitPointerLock?.();
    this.hud.hidden=true;this.panels.className='on '+(opts.className||'');
    const frame=el('article','sheet'),header=el('header'),heading=el('h2','',esc(name)),body=el('div','content'),footer=el('footer');
    const panel=g.panel={name,frame,header,heading,body,footer,...opts};
    const close=button('',()=>g.back(),'square close','close');close.setAttribute('aria-label','Close');
    if(opts.back){const b=button('',()=>g.back(),'square','back');b.setAttribute('aria-label','Back');header.append(b);}
    header.append(heading);if(opts.label)header.append(el('small','badge',esc(opts.label)));
    if(!opts.lock)header.append(close);
    frame.append(header,body,footer);this.panels.replaceChildren(frame);
    panel.closeButton=close;
    return panel;
  }
  hide(){this.panels.className='';this.panels.replaceChildren();this.hud.hidden=false;this.surface.invalidate();}
}
