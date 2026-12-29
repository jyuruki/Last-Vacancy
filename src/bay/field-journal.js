import {RELICS} from '../relics.js';
import {title,button,bodyText,line,tabs,grid} from './interface.js';
import {money,clone} from './math.js';
import {destinations,venueInfo} from './survival-data.js';
import {awards,coatings,displayGun,paintFor,records,contracts} from './career.js';
import {showParts,planNames} from './economy.js';
import {viewMastery} from './mastery-studio.js';
import {supplyLines} from './supply-report.js';

const label=(n,s,plural=s+'s')=>n+' '+(n===1?s:plural);
function stats(row,ever){
  const entries=[
    line('Combat',label(row.headshots,'lethal headshot')+' · '+label(row.timesHit,'hit')+' taken',null,label(row.kills,'kill')),
    line('Fieldwork',label(row.cases,'case')+' · '+label(row.signals,'transmission'),null,label(row.hunts,'hunt')),
    line('On duty',label(row.cleared,'wave')+' cleared · '+label(row.revives,'revival'),null,row.xp+' XP')
  ];
  if(ever)entries.push(line('Best trip',label(row.bestKills,'kill')+' · '+money(row.bestCash),null,label(row.runs,'trip')));
  return entries;
}
const again=(g,r)=>()=>viewReport(g,r);
export function viewReport(g,r){
  const f=r.field,s=g.s;
  const p=g.open(r.name,{label:r.extra,back:()=>g.report(0)});
  p.body.append(bodyText(r.detail));
  if(r.unlock)p.body.append(line('New route',r.unlock));
  if(r.newPlan)p.body.append(line('Second Tide',r.newPlan+' plan'));
  if(f){
    p.body.append(...stats(f.stats,false));
    if(f.marks.length)p.body.append(line('Achievements',f.marks.join(' · ')));
    if(f.trophies.length)p.body.append(line('Trophies',f.trophies.join(' · ')));
    if(f.loans.length)p.body.append(line('Prototypes returned',f.loans.map(displayGun).join(' · ')));
    if(f.relics.length)p.body.append(line('Relics',f.relics.map(k=>RELICS.find(r=>r.id===k)?.label||k).join(' · ')));
    if(f.unlocks.length)p.body.append(title('Finishes earned'),...f.unlocks.map(([key,k])=>
      line(paintFor(key).name,k==='all'?'All equipment':displayGun(k),()=>viewMastery(g,k==='all'?'Pistol':k,again(g,r)),'View')));
    if(f.supplies?.length)p.body.append(...supplyLines(f.supplies));
    const byWeapon=Object.entries(f.mastery).sort((a,b)=>b[1]-a[1]);
    if(byWeapon.length)p.body.append(title('Defeats'),...byWeapon.map(([k,n])=>line(displayGun(k),'',null,String(n))));
  }
  if(showParts(r.parts))p.body.append(line('Salvage',showParts(r.parts)));
  if(r.overflow)p.body.append(line('Boxed on return',showParts(r.overflow)));
  const same=other=>other.venue===r.plan.venue&&other.seed===r.plan.seed&&other.chaos===r.plan.chaos;
  const saved=s.lv.seeds.some(same);
  const remember=button(saved?'Saved':'Save seed',()=>{
    if(!s.lv.seeds.some(same))s.lv.seeds.unshift(clone(r.plan));
    g.save();g.sound.play('button');remember.disabled=true;remember.textContent='Saved';g.tell('At the motel · Seed book');
  },'primary');
  remember.disabled=saved;
  p.footer.append(button('Back',()=>g.back()),remember);
}
export function fieldArchive(g,tab=0){
  const s=g.s,lv=s.lv,q=records(s),back=()=>g.report(1);
  const p=g.open('Last Vacancy',{label:label(lv.kills,'kill'),back});
  p.body.append(tabs(['Routes','Achievements','Discoveries'],tab,i=>fieldArchive(g,i)));
  if(tab===0){
    if(q.runs)p.body.append(line('Trip records',label(q.runs,'trip')+' · '+label(q.revives,'revival')+' · '+label(q.cases,'case'),null,money(q.cash)));
    for(const d of destinations){
      const detail=records(s,d.id),best=lv.best[d.id]||0,chaos=lv.chaos[d.id]||0;
      p.body.append(line(d.name,'Classic '+best+' · Chaos '+chaos,()=>{
        const sub=g.open(d.name,{label:'Personal bests',back:()=>fieldArchive(g)});
        sub.body.append(bodyText(d.hint),line('Second Tide',planNames[d.id],null,s.plans.includes(d.id)?'Plan owned':'Amber case'));
        for(const [m,v] of [['classic',best],['chaos',chaos]]){
          const row=lv.records?.[d.id]?.[m];
          sub.body.append(title((m==='classic'?'Classic':'Chaos')+' · '+label(v,'clear')));
          if(row)sub.body.append(...stats(row,true),line('Earnings','',null,money(row.cash)));
          else sub.body.append(bodyText('New trips will appear here.'));
        }
        const last=s.reports.find(r=>r.plan?.venue===d.id);
        if(last)sub.body.append(line('Last visit',last.detail,()=>viewReport(g,last),last.extra));
        sub.footer.append(button('All routes',()=>g.back()));
      },detail.runs?label(detail.runs,'trip'):'View'));
    }
  }else if(tab===1){
    for(const [k,detail] of awards){
      const location=lv.achievements?.[k],finish=coatings.find(a=>a.achievement===k);
      p.body.append(line(k,[detail,finish?finish.name+' finish':'',venueInfo[location]?.name].filter(Boolean).join(' · '),null,location?'✓':'–'));
    }
  }else{
    const relics=lv.discoveries?.relics||[],guns=lv.discoveries?.prototypes||[];
    p.body.append(title('Prototypes · '+guns.length));
    if(!guns.length)p.body.append(bodyText('Patch a field case or finish a transmission to try a prototype.'));
    for(const k of guns)p.body.append(line(displayGun(k),'Mastery counts on loan',()=>viewMastery(g,k,()=>fieldArchive(g,2)),label(s.mastery[k]||0,'kill')));
    p.body.append(title('Relics · '+relics.length+' / '+RELICS.length),grid(...RELICS.map(o=>line(o.label,
      o.id==='JadeOrrery'?'$1 per 20 m on foot':o.id==='SignalBloom'?'Up to $3 near danger':o.effect,null,relics.includes(o.id)?'✓':'–'))));
  }
  p.footer.append(button('Journal',()=>g.back()));
}
export function listContracts(g,p){
  const s=g.s,paid=k=>!!s.receipts['contract/'+k];
  const rank=([k,,,n,m])=>paid(k)?2:n>=m?0:1;
  const offers=contracts(s).sort((a,b)=>rank(a)-rank(b));
  for(const [key,name,desc,value,need,pay] of offers){
    const claimed=paid(key),ready=!claimed&&value>=need;
    const detail=desc+' · '+Math.min(need,+value.toFixed(2))+' / '+need;
    p.body.append(line(name,detail,ready?()=>{
      if(g.panel!==p||paid(key))return;
      g.reward('contract/'+key,pay,name,25);g.report(2);
    }:null,claimed?'Paid':(ready?'Collect ':'')+money(pay),ready?'selected':''));
  }
}
