import {box,canvasMat,print} from './kit.js';
import {brass,ink} from './props.js';
import {dist} from './math.js';

export function plateReadout(row){
  if(!row)return null;
  const t=row.elapsed;
  const time=row.hits===12?t.toFixed(2)+' s':t===null?'Ready':Math.max(0,Math.ceil(30-t))+' s';
  return {time,name:row.name,score:row.hits+' / 12',clean:row.hits===12};
}
// A spectator reads this from the aisle. The player has a precise HUD clock.
// Use one persistent texture. Only update when the displayed score changes.
export function plateBoard(w,wall){
  const r=w.range;
  const board=canvasMat(896,64,()=>{},{transparent:false,depthWrite:true});
  box(wall,0,3.071,-3.021,5.391,.411,.041,ink);
  for(const s of [-1,1])box(wall,0,3.071+s*.193,-2.994,5.391,.014,.012,brass);
  print(wall,board,0,3.071,-2.982,5.333,.368);
  const ctx=board.map.image.getContext('2d');
  let last,was;
  const draw=row=>{
    const info=plateReadout(row);
    if(info&&last?.name===info.name&&last.score===info.score&&last.time===info.time||!info&&last===null)return;
    last=info;
    ctx.fillStyle='#172d39';ctx.fillRect(0,0,896,64);ctx.textBaseline='middle';ctx.font='900 49px Bay';
    ctx.fillStyle='#fff5d9';ctx.textAlign='center';
    if(!info){
      ctx.fillText('PLATE SPRINT',448,34,625);
      for(const x of [149,747]){
        ctx.fillStyle='#ec926d';ctx.beginPath();ctx.arc(x,32,19,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#fff1c2';ctx.beginPath();ctx.arc(x,32,9,0,Math.PI*2);ctx.fill();
      }
    }else{
      ctx.textAlign='left';ctx.fillText(info.name,18,34,394);
      ctx.fillStyle=info.clean?'#67f3b6':'#ffcb6b';ctx.textAlign='center';ctx.fillText(info.score,528,34,179);
      ctx.textAlign='right';ctx.fillText(info.time,875,34,201);
    }
    board.map.needsUpdate=true;
  };
  draw(null);
  w.update.push((dt,eye)=>{
    if(!r.viewer&&!was||dist(r,eye)>18)return;
    const row=r.viewer?.data;
    if(was===row)return;
    was=row;draw(row);
  });
}
