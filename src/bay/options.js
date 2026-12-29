import {clamp} from './math.js';

export const DEFAULTS={
  sense:1,invert:false,southpaw:false,shake:.35,haptics:true,sprint:true,autoFire:false,assist:true,
  render:'adaptive',fps:60,power:false,scale:1,offsets:{},touchPads:{},arcadePads:{},effects:.7,ambience:.45,music:.2,
  audio:{},intro:true,guide:true,calibration:0,shotDelay:0,chase:1.3,ghost:true,stats:false
};

const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const ranges={sense:[.4,2.4],shake:[0,1],scale:[.85,1.38],chase:[.5,2],
  effects:[0,1],ambience:[0,1],music:[0,1],calibration:[-150,150],shotDelay:[-90,110]};
function entries(map){
  if(!record(map))return [];
  return Object.entries(map).filter(([k])=>/^[a-z0-9][\w.:-]{0,63}$/i.test(k)&&!(k in Object.prototype));
}
function positions(map,min=0){
  const result={};
  for(const [name,xy] of entries(map)){
    if(Array.isArray(xy)&&xy.length===2&&xy.every(Number.isFinite))result[name]=xy.map(n=>clamp(n,min,1));
  }
  return result;
}

// Preferences are independent of the household. Corrupt touch or volume
// data must not prevent the player from getting to the settings screen.
export function restoreOptions(source){
  const raw=record(source)?source:{};
  const o={...DEFAULTS,audio:{},touchPads:{},arcadePads:{},offsets:positions(raw.offsets,-1)};
  for(const [key,value] of Object.entries(DEFAULTS)){
    if(typeof value==='boolean'&&typeof raw[key]==='boolean')o[key]=raw[key];
  }
  for(const [key,range] of Object.entries(ranges)){
    if(Number.isFinite(raw[key]))o[key]=clamp(raw[key],...range);
  }
  if([30,45,60].includes(raw.fps))o.fps=raw.fps;
  if(['high','low','adaptive'].includes(raw.render))o.render=raw.render;
  for(const [world,values] of entries(raw.audio)){
    const names=['music','effects','ambience'];
    if(record(values)&&names.some(k=>Number.isFinite(values[k]))){
      o.audio[world]=Object.fromEntries(names.map(k=>[k,Number.isFinite(values[k])?clamp(values[k]):o[k]]));
    }
  }
  for(const [group,values] of entries(raw.touchPads)){
    if(/^(wide|tall)-(left|right)(\.[a-z]+)?$/.test(group))o.touchPads[group]=positions(values);
  }
  for(const [pad,values] of entries(raw.arcadePads)){
    const saved=positions(values);
    if(Object.keys(saved).length)o.arcadePads[pad]=saved;
  }
  return o;
}
