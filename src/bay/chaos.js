import {rng,shuffled,clamp} from './math.js';

export const tiers=['Common','Rare','Epic','Legendary','Mythic'];
export function rarity(wave,r=Math.random){
  if(wave===0)return 1;
  const roll=r()*100;
  const weights=wave%10===0?[0,0,0,80,20]:wave%10===5?[0,0,70,25,5]:[50,30,14,5,1];
  let sum=0;
  for(let i=0;i<5;i++){sum+=weights[i];if(roll<sum)return i;}
  return 4;
}
// Keep rules, text and evolution thresholds together so a preview and the
// permanent combat calculations cannot quietly disagree about a rank.
export const chaosCards=[
  ['impact','Hard Case','+12% shot damage per rank.','aim',5,'Bore through','Pierce one extra body. Keep at least 68% damage.'],
  ['heart','Iron Heart','+16 max health per rank.','plus',4,'Second wind','Start regenerating 2 seconds earlier.'],
  ['reload','Sleight','Load magazines faster.','rotate',4,'Quick hands','First reload each wave gives one free magazine.'],
  ['bite','Siphon','Heal 3 per rank on a kill.','flask',5,'Overflow','Store excess healing as up to 24 protection.'],
  ['familiar','Familiar','A star hunts enemies. Ranks add power and speed.','sun',5,'Binary','A second star hunts a different foe.'],
  ['wire','Live Wire','Every third shot arcs to nearby enemies. Ranks add targets.','wave',4,'High voltage','Arc every second shot.'],
  ['frost','Deep Freeze','Shots slow enemies for longer each rank.','moon',3,'Permafrost','Every fourth shot freezes ordinary foes.'],
  ['blade','Chef’s Edge','+32 knife damage and longer reach per rank.','sword',4,'Carving','A slash cuts up to two more nearby enemies.'],
  ['glass','Cursed Glass','+35% shot damage and −12 max health per rank.','view',5,'Splinter','Below half health, critical hits deal 45% more.'],
  ['pace','Slingshot','Move and accelerate 8% faster per rank.','sprint',4,'Light feet','Swap in half the time. Crouch at walking pace.'],
  ['lucky','Lucky Pocket','Earn free magazines after each clear.','bag',4,'Deep pockets','Every second clear grants a free grenade.'],
  ['blast','Chain Reaction','Kills set off a blast. Ranks add damage.','sun',5,'Backdraft','Blast radius increases from 2.3 m to 3.4 m.'],
  ['stance','Plant Your Feet','Take less damage while aiming.','aim',4,'Steady','Aiming halves recoil and weapon spread.'],
  ['spark','Return Arc','Block a hit each wave. Earn another every 3 ranks.','shield',4,'Rekindle','Every 10 kills restores a missing block.'],
  ['wager','Cursed Purse','+$1 a kill and +10% damage taken per rank.','coin',4,'Clean sweep','Clear a wave untouched for another $8.'],
  ['echo','Echo Chamber','Every fifth shot hits twice. Ranks boost the echo.','layers',4,'Aftershock','Echo every third shot.']
].map(([id,name,desc,icon,goal,evolution,gift])=>({id,name,desc,icon,goal,evolution,gift,cursed:id==='wager'||id==='glass'}));

const relief=[
  ['aidDrop','First Aid','Borrow extra first aid kits.','plus'],
  ['fragDrop','Concussion','Borrow more grenades.','sun'],
  ['powerDrop','Field Supply','Borrow more charges for your chosen field power.','wave'],
  ['ammoDrop','Bandolier','Gain free magazines for both guns.','bag']
].map(([id,name,desc,icon])=>({id,name,desc,icon,supply:true}));

export const cardById=Object.fromEntries([...chaosCards,...relief].map(c=>[c.id,c]));
export const fusionRecipes=[
  {id:'stars',name:'Lightning stars',needs:['familiar','wire'],effect:'Stars fire chain lightning.'},
  {id:'winter',name:'Winter constellation',needs:['familiar','wire','frost'],effect:'The entire chain freezes ordinary enemies.'},
  {id:'steel',name:'Blood steel',needs:['blade','bite'],effect:'Knife hits heal 7 more health.'},
  {id:'comet',name:'Impact wave',needs:['impact','blast'],effect:'Death blasts deal 51 extra damage.'},
  {id:'static',name:'Static guard',needs:['spark','stance'],effect:'A blocked hit stuns nearby pursuers.'},
  {id:'swift',name:'Running start',needs:['reload','pace'],effect:'Reload 25% quicker while moving.'},
  {id:'shards',name:'Shatter',needs:['glass','frost'],effect:'Frozen enemies take 60% extra shot damage.'},
  {id:'bounty',name:'Bounty hunter',needs:['wager','echo'],effect:'An echo kill earns an extra $3.'}
];
const byRecipe=Object.fromEntries(fusionRecipes.map(c=>[c.id,c]));
export const fused=(cards,id)=>byRecipe[id].needs.every(k=>cards[k]>0);
export function fusions(cards){return fusionRecipes.filter(r=>fused(cards,r.id)).map(r=>r.id);}
export const draftRank=(cards,key)=>cards[key]||0;
export const evolved=(cards,key)=>cards[key]>=cardById[key].goal;
export const blocks=cards=>cards.spark?Math.ceil(cards.spark/3):0;
export const paceScale=cards=>1+Math.min(.8,.08*(cards.pace||0));
export const draftKey=(wave,deck)=>wave+'-'+deck.choices.map(c=>c.id).join('-');
export const waveTrick=(cards,wave)=>evolved(cards,'lucky')&&wave%2===0;
export const magazineBonus=cards=>cards.lucky?Math.min(4,Math.ceil(cards.lucky/2)):0;
export function draft(seed,wave,player,cards={},exclude=[]){
  // A party rolls one tier together. Personal hands differ and can be
  // reproduced without serializing the simulation's combat random stream.
  const tier=rarity(wave,rng(seed+':tier:'+wave));
  const roll=rng(seed+':'+wave+':'+player);
  const options=shuffled(chaosCards.filter(c=>(cards[c.id]||0)<10),roll);
  // At the rank cap, continue offering useful one-trip supplies without
  // inventing rank 11 or presenting a power that silently does nothing.
  if(options.length<3)options.push(...shuffled(relief,roll));
  const alt=options.filter(c=>!exclude.includes(c.id)),keep=options.filter(c=>exclude.includes(c.id));
  return {tier,choices:[...alt,...keep].slice(0,3),canRedraw:!exclude.length&&options.length>3};
}
export function previewCard(cards,key,tier){
  const c=cardById[key],rank=cards[key]||0,value=tier+1;
  if(c.supply)return {rank:0,next:0,value,active:[],evolves:false};
  const next=clamp(rank+value,0,10);
  const future={...cards,[key]:next};
  const active=fusionRecipes.filter(q=>!fused(cards,q.id)&&fused(future,q.id));
  return {rank,next,value,active,evolves:rank<c.goal&&next>=c.goal};
}
export function compactDraft(o){
  return o&&[o.tier,o.choices.map(c=>c.id),+o.canRedraw];
}
export function expandDraft(o){
  return o&&{tier:o[0],choices:o[1].map(id=>cardById[id]),canRedraw:!!o[2]};
}
export function borrow(t,key,count){
  const n=Math.min(count,99-(t.stock[key]||0));
  if(n<=0)return;
  const free=t.bonusStock??={};
  t.stock[key]=(t.stock[key]||0)+n;
  free[key]=(free[key]||0)+n;
}
export function pickDraft(m,key){
  const t=m.t,cards=t.cards,c=cardById[key];
  if(!m.draft?.choices.includes(c))return null;
  const info=previewCard(cards,key,m.draft.tier);
  if(c.supply){
    if(c.id==='ammoDrop'){
      for(const gun of t.guns)gun.free+=info.value*gun.capacity;
    }else borrow(t,c.id==='aidDrop'?'aid':c.id==='fragDrop'?'grenade':t.power,info.value);
  }else cards[key]=info.next;
  m.draft=null;m.cardDue=-1;
  return {...info,name:c.name,evolution:c.evolution};
}
