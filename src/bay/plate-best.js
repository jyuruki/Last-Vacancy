import {WEAPON_BY_ID} from '../data.js';

export const sprintTime=result=>(result.ms*.001).toFixed(2)+' s';
export const sprintOrder=(a,b)=>a.ms-b.ms||b.inner-a.inner||a.shots-b.shots;
export const sprintList=stats=>Object.values(stats.sprints||{}).sort(sprintOrder);
export function sprintResult(key,space,seconds,shots,inner){
  return {key,space,ms:Math.round(seconds*1000),shots,inner};
}
export function sprintValid(s){
  return s&&typeof s.key==='string'&&Object.hasOwn(WEAPON_BY_ID,s.key)&&
    ['town','motel'].includes(s.space)&&Number.isInteger(s.ms)&&s.ms>0&&s.ms<=30000&&
    Number.isSafeInteger(s.shots)&&s.shots>=12&&Number.isInteger(s.inner)&&s.inner>=0&&s.inner<=12;
}
export function validSprints(table){
  return table===undefined||!!table&&typeof table==='object'&&!Array.isArray(table)&&
    Object.entries(table).every(([key,result])=>sprintValid(result)&&result.key===key);
}
// A slower repeat never replaces a faster clean sweep. For identical times
// prefer the tighter group, then the run with fewer shots.
export function saveSweep(stats,result){
  if(!stats||!sprintValid(result))return false;
  const old=stats.sprints?.[result.key];
  if(old&&sprintOrder(old,result)<=0)return false;
  const {key,space,ms,shots,inner}=result;
  (stats.sprints??={})[key]={key,space,ms,shots,inner};
  return true;
}
