import {watchTime} from './rally.js';

export const routeName=id=>id==='narrows'?'Narrows':id==='ridge'?'Kite Ridge':'';
const labels={
  sprint:['Fork','Rejoin','Bellwater'],
  circuit:['Fork','Rejoin','Bellwater','South Point','Town','Harbour']
};
export function difference(d){
  if(d==null)return '';
  const ms=Math.round(Math.abs(d)*1000);
  return (ms===0?'±':d<0?'−':'+')+(ms/1000).toFixed(ms>0&&ms<10?3:2);
}
export const splitTime=(value,previous)=>previous?difference(value-previous):watchTime(value);

// The line records cumulative *crossing* times. A lost second in sector one
// must never be carried into the individual comparisons for sectors two on.
export function sectorRows(track,result,previous){
  const rows=[],base=previous?.splits,run=result.splits;
  for(let i=0;i<track.sectors.length;i++){
    const time=run?.[i],then=base?.[i];
    if(!Number.isFinite(time))break;
    const duration=time-(run[i-1]||0);
    const delta=Number.isFinite(then)?duration-(then-(base[i-1]||0)):null;
    const cumulative=Number.isFinite(then)?time-then:null;
    rows.push({name:labels[track.id][i],end:track.sectors[i]+1,time,duration,delta,cumulative});
  }
  return rows;
}
