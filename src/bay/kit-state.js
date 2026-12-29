import {WEAPON_BY_ID} from '../data.js';

export const powerOptions=[
  ['Overdrive','Free firing for 12 seconds'],
  ['Cold front','Freeze nearby pursuers'],
  ['Live wire','Discharge an electrical pulse']
];
export const fieldPowers=powerOptions.map(([key])=>key);
export const optics=['Iron','Reflex','Holographic','Magnified'];
export const branches=['Electrical','Explosive','Cryogenic','Incendiary','Kinetic'];
export const knownGun=k=>typeof k==='string'&&Object.hasOwn(WEAPON_BY_ID,k);
const own=(p,k)=>knownGun(k)&&p.guns.includes(k);
export function equipSlot(p,slot,key){
  if(slot!==0&&slot!==1)return false;
  if(slot===1&&key==null){
    if(p.loadout.length<2)return false;
    p.loadout.length=1;return true;
  }
  if(!own(p,key)||p.loadout[slot]===key)return false;
  if(p.loadout[1-slot]===key){
    if(!p.loadout[slot])return false;
    p.loadout.reverse();
  }else p.loadout[slot]=key;
  return true;
}

// Old saves captured every sight in the cabinet. Apply just the selected
// pair. A missing sight falls back to the rail, never to an unowned optic.
export function readKit(p,value){
  if(!Array.isArray(value?.guns))return null;
  const guns=[...new Set(value.guns.filter(k=>own(p,k)))].slice(0,2);
  if(!guns.length)return null;
  const sights={};
  for(const k of guns){
    const lens=value.sights?.[k];
    sights[k]=optics.includes(lens)&&p.lenses.includes(lens)?lens:'Iron';
  }
  return {guns,power:fieldPowers.includes(value.power)?value.power:fieldPowers[0],sights};
}
export const currentKit=p=>readKit(p,{guns:p.loadout,sights:p.sights,power:p.power});
export function recallKit(p,value){
  const saved=readKit(p,value);if(!saved)return false;
  p.loadout=saved.guns;p.power=saved.power;
  Object.assign(p.sights,saved.sights);
  return true;
}
