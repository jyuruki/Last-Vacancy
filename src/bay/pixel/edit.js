import {el,button} from '../interface.js';
import {start} from './core.js';
import {paintScreen} from './art.js';
import {mountScreen,padButtons} from './controller.js';
import {fitPad,dragKey,packPad,position} from './layout.js';

export function editButtons(g,spec,opt,back){
  const p=g.open(spec.name,{className:'full pixel-layout',back});
  const r=start(spec,Math.imul(spec.number,727),opt);
  const scene={g,spec,r,draft:{...g.opt.arcadePads}};
  p.frame.replaceChildren();
  const exit=mountScreen(scene,p.frame);
  exit.onclick=()=>g.back();
  padButtons(scene,spec.padKeys||spec.keys(r));
  spec.attract?.(r);
  paintScreen(scene.ctx,spec,r,{player:true});
  const {pad}=scene;
  let dragging=null,plan=fitPad(scene);
  const toolbar=el('div','pixel-tools'),hint=el('div','pixel-help');
  const reset=button('Reset',()=>{
    if(dragging)return;
    delete scene.draft[plan.name];plan=fitPad(scene);
    hint.textContent='Restored for this orientation';
  });
  const done=button('Save',()=>{
    if(dragging)return;
    g.opt.arcadePads=scene.draft;
    if(!g.store.options())g.tell('Controls saved for this session only',3,'warn');
    g.back();
  },'primary','check');
  toolbar.append(hint,reset,done);p.frame.append(toolbar);
  hint.setAttribute('role','status');
  function guide(){
    hint.textContent=innerWidth<520?'Drag to move or swap':'Drag to move · Drop on another button to swap';
  }
  guide();
  function change(result){
    if(!result||result.blocked)return;
    scene.draft[plan.name]=packPad(result.plan);
  }
  function clean(){
    dragging=null;
    for(const node of pad.children)node.classList.remove('lift','swap','blocked');
    guide();plan=fitPad(scene);
  }
  function preview(e){
    if(!dragging||dragging.id!==e.pointerId)return;
    const {dx,dy,key,node}=dragging;
    const result=dragKey(plan,key,e.clientX-dx,e.clientY-dy);
    position(node,result.next);
    node.classList.toggle('blocked',result.blocked);
    for(const other of pad.children)other.classList.toggle('swap',other.dataset.action===result.swap);
    if(result.blocked)hint.textContent='Leave a gap';
    else if(result.swap)hint.textContent='Release to swap';
    else guide();
    return result;
  }
  pad.onpointerdown=e=>{
    const node=e.target.closest('[data-action]');
    if(!node||dragging||e.button!==0||Math.min(e.width,e.height)>90)return;
    e.preventDefault();
    const key=node.dataset.action,q=plan.slots.find(q=>q.key===key);
    if(!q)return;
    node.setPointerCapture(e.pointerId);
    dragging={id:e.pointerId,node,key,dx:e.clientX-q.x,dy:e.clientY-q.y};
    node.classList.add('lift');
  };
  pad.onpointermove=preview;
  pad.onpointerup=e=>{
    if(!dragging||dragging.id!==e.pointerId)return;
    change(preview(e));clean();
  };
  pad.onpointercancel=pad.onlostpointercapture=e=>{if(dragging?.id===e.pointerId)clean();};
  pad.onkeydown=e=>{
    const dir=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]})[e.code];
    const q=plan.slots.find(q=>q.key===e.target.dataset.action);
    if(!dir||!q||dragging)return;
    e.preventDefault();
    const step=e.shiftKey?q.d+plan.gap:5;
    change(dragKey(plan,q.key,q.x+dir[0]*step,q.y+dir[1]*step));clean();
  };
  // Rendering resolution can change during a drag without a CSS resize.
  const measure=()=>[innerWidth,innerHeight,scene.bounds.offsetLeft,scene.bounds.offsetTop,
    scene.bounds.offsetWidth,scene.bounds.offsetHeight].join('/');
  let size=measure();
  p.resize=()=>{const next=measure();if(size!==next){size=next;clean();}};
  const cancel=()=>{if(dragging)clean();};
  window.addEventListener('blur',cancel);
  document.addEventListener('visibilitychange',cancel);
  p.cleanup=()=>{
    window.removeEventListener('blur',cancel);document.removeEventListener('visibilitychange',cancel);
    dragging=null;
  };
}
