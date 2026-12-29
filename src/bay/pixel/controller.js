import {clamp,esc} from '../math.js';
import {icon,el} from '../interface.js';
import {keyLabel} from '../input.js';
import {W,H} from './core.js';

function commandButton(key,caption,sign,cls=''){
  const hot=keyLabel[key];
  return '<button type="button" class="pixel-key '+cls+'" data-action="'+key+'" aria-label="'+esc(caption)+'">'+
    (sign?icon(sign):'')+(caption?'<span>'+esc(caption)+'</span>':'')+(hot?'<kbd>'+hot+'</kbd>':'')+'</button>';
}

export function mountScreen(scene,frame=null){
  const g=scene.g,colors=scene.spec.colors;
  const surface=scene.surfaceNode=el('div','pixel-surface');
  surface.style.setProperty('--arc',colors[0]);surface.style.setProperty('--cab',colors[2]);
  const stage=scene.stage=el('canvas','pixel-view');
  const size=g.opt.power||g.opt.render==='low'?1:clamp(Math.round(Math.min(innerWidth/960,innerHeight/540)*devicePixelRatio*4)/4,1,1.5);
  stage.width=W*size;stage.height=H*size;
  scene.ctx=stage.getContext('2d',{alpha:false});
  scene.bounds=el('div','pixel-bounds');
  surface.append(stage,scene.bounds);
  if(frame)frame.append(surface);else g.ui.hud.before(surface);
  const overlay=scene.overlay=el('div','pixel-controls');
  overlay.style.setProperty('--arc',colors[0]);overlay.style.setProperty('--cab',colors[2]);
  const back=el('div','pixel-exit',commandButton('pixelBack','','back'));
  back.firstChild.setAttribute('aria-label',frame?'Cancel changes':scene.watch?'Stop watching':'Round options');
  scene.pad=el('div','pixel-pad');
  scene.stick=el('div','pixel-stick','<i></i>');
  scene.stick.hidden=scene.watch||!scene.spec.control.startsWith('stick');
  overlay.append(back,scene.stick,scene.pad);(frame||g.ui.hud).append(overlay);
  if(scene.watch)overlay.append(el('span','pixel-watch','Watching '+esc(scene.session.whoName)));
  scene.slots=scene.watch?[]:(scene.spec.padKeys||scene.spec.keys(scene.r)).map(([k])=>k);
  return back.firstChild;
}

export function padButtons(scene,keys){
  scene.pad.dataset.n=keys.length;
  scene.pad.innerHTML=keys.map(([key,name,sign,style])=>commandButton(key,name,sign,(key===scene.slots[0]?'primary ':'')+(style||''))).join('');
}
