import {cardById,chaosCards,draftKey,evolved,fused,fusionRecipes,previewCard,tiers,expandDraft} from './chaos.js';
import {bodyText,button,el,icon,line,tabs} from './interface.js';
import {esc} from './math.js';

function pips(rank,next){
  return '<span class="chaos-pips">'+Array.from({length:10},(_,i)=>'<i class="'+(i<rank?'filled':i<next?'add':'')+'"></i>').join('')+'</span>';
}
function dealCard(cards,c,tier,fn){
  const {rank,next,value,evolves,active}=previewCard(cards,c.id,tier);
  const b=button('',fn,'power-card'+(c.cursed?' price':''));
  b.dataset.card=c.id;
  const rankText=c.supply?'× '+value:rank?'Rank '+rank+' → '+next:'Rank '+next;
  let foot='',pending='';
  if(!c.supply){
    const partial=fusionRecipes.filter(q=>q.needs.includes(c.id)&&!fused(cards,q.id)&&q.needs.filter(k=>k!==c.id&&!cards[k]).length===1);
    const other=partial[0]?.needs.find(k=>k!==c.id&&!cards[k]);
    foot=evolves?'Evolves now':next>=c.goal?'Evolved':'At rank '+c.goal;
    foot+=' · '+c.gift;
    if(active.length)pending=active.map(q=>q.name).join(' + ')+' active';
    else if(other)pending='+ '+cardById[other].name+' → '+partial[0].name;
  }
  b.innerHTML='<span class="power-head"><i>'+icon(c.icon)+'</i><small>'+rankText+'</small></span>'+
    '<strong>'+esc(c.name)+'</strong><span class="power-detail">'+esc(c.desc)+'</span>'+
    (c.supply?'':pips(rank,next))+
    (foot?'<small class="power-goal'+(next>=c.goal?' met':'')+'">'+esc(foot)+'</small>':'')+
    (pending?'<small class="power-pair'+(active.length?' met':'')+'">'+esc(pending)+'</small>':'');
  return b;
}
export function drawHand(run){
  const {g,local:m}=run,offer=m.draft;
  if(!offer||m.cardDue<0)return;
  const deal=draftKey(m.cardDue,offer);
  if(g.panel?.draftKey===deal)return;
  const p=g.open(m.cardDue?'Wave '+m.cardDue+' clear':'Choose a power',{label:tiers[offer.tier]+' · +'+(offer.tier+1)+' rank'+(offer.tier?'s':''),
    className:'chaos-draft level-'+offer.tier,pause:true,lock:true,isDraft:true,draftKey:deal});
  const pick=data=>{
    if(p.submitted||g.net.waiting)return;
    p.submitted=true;
    g.net.request('lv',{k:'choose',deal,...data},reply=>{
      p.submitted=false;
      if(g.activity!==run||!m.draft&&!reply?.picked)return;
      if(reply?.picked){
        if(m.cardDue>=0&&m.draft&&draftKey(m.cardDue,m.draft)===deal){m.draft=null;m.cardDue=-1;}
        if(g.panel?.draftKey===deal)g.close();
        g.sound.play('coin',.69,1.16);g.sound.vibrate(16);
      }else if(reply?.deck){
        m.draft=expandDraft(reply.deck);
        g.sound.play('drawer',.58,1.13);drawHand(run);
      }
    },reason=>{p.submitted=false;g.tell(reason||'Choose again');});
  };
  const row=el('div','chaos-three');
  for(const c of offer.choices)row.append(dealCard(m.t.cards,c,offer.tier,()=>pick({key:c.id})));
  p.body.append(row);
  p.footer.append(button('Leave',()=>{
    run.abandon();
    if(g.panel){g.panel.draftKey=deal;g.panel.isDraft=true;g.panel.back=()=>drawHand(run);}
  }),button('My build',()=>drawRecipes(run,true),'','book'));
  if(offer.canRedraw)p.footer.append(button('Free redraw',()=>pick({redraw:true}),'primary','rotate'));
  else p.footer.append(el('span','power-spent','Last hand'));
}
export function drawRecipes(run,drafting=false,tab=0){
  const {g,local:m}=run,cards=m.t.cards;
  if(drafting&&(!m.draft||m.cardDue<0))return;
  const back=drafting?()=>drawHand(run):()=>run.pack();
  const p=g.open('Chaos build',{label:'This trip only',pause:true,back,isDraft:drafting,draftKey:drafting?draftKey(m.cardDue,m.draft):''});
  p.body.append(tabs(['Fusions','Held','All powers'],tab,i=>drawRecipes(run,drafting,i)));
  if(tab===0){
    const list=fusionRecipes.map(f=>({f,missing:f.needs.filter(k=>!cards[k])})).sort((a,b)=>a.missing.length-b.missing.length);
    for(const {f,missing} of list){
      const names=f.needs.map(k=>cardById[k].name+(cards[k]?' ✓':'')).join(' + ');
      p.body.append(line(f.name,names+' · '+f.effect,null,!missing.length?'Active':missing.length+' missing',missing.length?'':'selected'));
    }
  }else{
    const list=chaosCards.filter(c=>tab===2||cards[c.id]);
    if(!list.length)p.body.append(bodyText('Pick your first power to start a build. A higher rarity gives more ranks.'));
    for(const c of list){
      const rank=cards[c.id]||0;
      p.body.append(line(c.name,c.desc+' '+(evolved(cards,c.id)?c.evolution+' active':'Rank '+c.goal+' · '+c.evolution)+' · '+c.gift,null,rank+' / 10',evolved(cards,c.id)?'selected':''));
    }
  }
  p.footer.append(button(drafting?'Back to hand':'Back to kit',()=>g.back(),'primary'));
}
