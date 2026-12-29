import {models,paints,rims} from './driving.js';
import {courses,raceKey,Trace} from './rally.js';

const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const pick=(i,items)=>Number.isInteger(i)&&i>=0&&i<items.length?i:0;

// The garage key is ownership. The active display car, wheels and the
// optional 10 Hz ghost are replaceable independently of that ownership.
export function restoreGarage(p){
  const g=p.garage;
  if(!object(g)||!object(g.keys)||!object(g.bests))throw Error('Incomplete garage');
  for(const [type,k] of Object.entries(g.keys)){
    if(!Object.hasOwn(models,type)||!(k===true||object(k)))throw Error('Missing vehicle key');
    g.keys[type]={paint:pick(k.paint,paints),rim:pick(k.rim,rims)};
  }
  if(typeof g.active!=='string'||!Object.hasOwn(g.keys,g.active))g.active='';
  const bests={},ghosts={};
  for(const type of Object.keys(models))for(const course of Object.values(courses)){
    const key=raceKey(course.id,type),row=g.bests[key];
    if(row===undefined)continue;
    const time=typeof row==='number'?row:row?.time;
    if(!Number.isFinite(time)||time<=0)throw Error('Damaged personal best');
    const splits=Array.isArray(row.splits)&&row.splits.length<=course.sectors.length&&
      row.splits.every((n,i,a)=>Number.isFinite(n)&&n>0&&n<=time&&(!i||n>=a[i-1]))?row.splits:[];
    const branch=['ridge','narrows'].includes(row.branch)?row.branch:'';
    bests[key]={time,splits,branch};
    const tape=g.ghosts?.[key];
    if(!tape||tape.time!==time||time>=600||typeof tape.data!=='string'||!tape.data||tape.data.length>64012)continue;
    try{
      const line=new Trace(tape.data);
      if(line.n===Math.floor(time*10+.001)+1)ghosts[key]={time,data:tape.data};
    }catch{/* The time stands even if the recorder was interrupted. */}
  }
  g.bests=bests;g.ghosts=ghosts;
}
