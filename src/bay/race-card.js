import {button,bodyText,el,line} from './interface.js';
import {courses,raceKey,watchTime} from './rally.js';
import {difference,routeName,sectorRows} from './race-score.js';
import {money} from './math.js';

function showScores(g,track,result,previous,back){
  const p=g.open('Sector times',{back,live:true});
  p.body.classList.add('race-slip');
  const info=[routeName(result.branch),result.penalty?'+'+result.penalty+' s recovery':'',result.cash?money(result.cash):''].filter(Boolean);
  p.body.append(line(track.name,info.join(' · '),null,watchTime(result.finish||result.time)));
  const rows=sectorRows(track,result,previous);
  if(!rows.length){
    p.body.append(bodyText('This older time has no recorded sectors.'));
    return;
  }
  const table=el('table','race-table');
  table.innerHTML='<thead><tr><th>Sector</th><th>Time</th><th>At gate</th></tr></thead>';
  const body=table.createTBody();
  const cell=(r,value,delta)=>{
    const td=r.insertCell();
    td.textContent=watchTime(value);
    if(delta!=null)td.append(el('small',delta<-.0005?'faster':delta>.0005?'slower':'',difference(delta)));
  };
  for(const [i,d] of rows.entries()){
    const r=body.insertRow();
    r.insertCell().textContent=(i+1)+' · '+d.name;
    cell(r,d.duration,d.delta);cell(r,d.time,d.cumulative);
  }
  p.body.append(table);
  if(previous?.splits?.length){
    const route=routeName(previous.branch);
    p.body.append(bodyText('Compared with your previous best'+(route?' via '+route:'')+' ('+watchTime(previous.time)+'). Minus means faster.'));
  }
  if(rows.length<track.sectors.length)p.body.append(bodyText('Only the first '+rows.length+' sectors were saved for this run.'));
}

export function finishCard(g,track,e,reference,best,back){
  const sub=[routeName(e.branch),e.penalty?'+'+e.penalty+' s':'',e.cash?money(e.cash):''].filter(Boolean).join(' · ');
  return line(best?'Personal best · View sectors':'View sectors',sub,
    ()=>showScores(g,track,e,reference,back),watchTime(e.finish)+'  ›','race-best');
}
export function startCards(g,type,cmd,back){
  const cards=el('div','race-options');
  for(const t of Object.values(courses)){
    const best=g.s.garage.bests[raceKey(t.id,type)],card=el('div','race-card');
    card.append(line(t.name,t.distance+' · '+t.sectors.length+' sectors',null,money(t.cash)));
    const actions=el('div','row');
    actions.append(button('Time trial',()=>cmd('open',t.id),'primary'));
    if(g.net.active)actions.append(button('Open grid',()=>cmd('open',t.id,true),'','party'));
    card.append(actions);
    if(best){
      const b=button('Best '+watchTime(best.time),()=>showScores(g,t,best,null,back),'race-record','flag');
      b.setAttribute('aria-label',t.name+' best '+watchTime(best.time));card.append(b);
    }
    cards.append(card);
  }
  return cards;
}
