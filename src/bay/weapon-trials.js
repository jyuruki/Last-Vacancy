import {WEAPONS,WEAPON_BY_ID} from '../data.js';
import {limitManifest} from './packing.js';
import {branches,fieldPowers,optics} from './kit-state.js';
import {handling,stockStats} from './weapon-notes.js';
import {button,line,bodyText,tabs} from './interface.js';

export const trialNames=['Lineup','Advance','Mixed'];
export const trialNotes=[
  'Five stationary targets. Test penetration, spread and impact at three distances.',
  'Five walkers close in. Test crowd control, stagger and movement.',
  'Watch the armored walker, low Stalker and Carrier pool while a pair closes in.'
];

export function trialManifest(s,settings){
  const key=settings.trial,spare=s.loadout.find(k=>k!==key&&s.guns.includes(k))||(key==='Pistol'?null:'Pistol');
  const loadout=spare?[key,spare]:[key];
  // Only this temporary manifest can include unowned parts. Keep supplies,
  // finish choices, sights and both permanently saved slots outside it.
  return limitManifest({loadout,stock:[2,1,3,2],power:settings.power,
    tune:[settings.tune,s.tuning[spare]],sights:[settings.sight,s.sights[spare]],finish:[settings.branch,s.branches?.[spare]]});
}
export function trialTargets(mode){
  const line=mode===0,mix=mode===2;
  const spots=line?[[0,-3.3],[0,-7.5],[1.44,-4.34],[-1.61,-4.34],[3.72,-8.46]]:
    [[0,-6.3],[-1.28,-7.1],[1.42,-7.65],[-3.56,-9.3],[3.68,-9.54]];
  return spots.map(([x,z],i)=>({
    x,z,type:mix&&i===2?'carrier':mix&&i===3?'stalker':'normal',
    options:{practice:true,stationary:line,ordinal:i,wave:mix?8:line?9:4,mutations:mix&&i===0?['Armored']:[]}
  }));
}

export function trialMenu(g,{key,settings,back,start}){
  const s=g.s,plan={mode:1,power:s.power,...settings};
  function list(tab=plan.trial&&WEAPON_BY_ID[plan.trial]?.kind!=='bullet'?1:0){
    const p=g.open('Weapon trials',{label:'Proving Hall',back,pause:true});
    p.body.append(tabs(['Standard','Exotic'],tab,list),
      bodyText('Test any weapon against five targets. All guns, sights and supplies here are practice loans.'));
    for(const w of WEAPONS){
      if((w.kind==='bullet')!==(tab===0))continue;
      p.body.append(line(w.name,handling[w.id],()=>choose(w.id),w.id===plan.trial?'Current':'Try'));
    }
  }
  function choose(id){
    if(plan.trial!==id)Object.assign(plan,{trial:id,tune:s.tuning[id]||0,sight:s.sights[id]||'Iron',branch:s.branches?.[id]||branches[0]});
    setup();
  }
  function setup(){
    const w=WEAPON_BY_ID[plan.trial],stats=stockStats(w);
    const p=g.open(w.name,{label:'Free trial',back:()=>list(),pause:true});
    const paint=()=>{
      const scroll=p.body.scrollTop;
      const pick=(field,value)=>{plan[field]=value;paint();};
      p.body.replaceChildren(
        line(w.name,handling[w.id],null,w.magazine+' rounds'),
        tabs(trialNames,plan.mode,i=>pick('mode',i)),
        bodyText(trialNotes[plan.mode]),
        tabs(['Iron','Reflex','Holo','Zoom'],optics.indexOf(plan.sight),i=>pick('sight',optics[i])),
        tabs(['Stock','Tune 1','Tune 2','Tune 3'],plan.tune,i=>pick('tune',i))
      );
      if(plan.tune===3)p.body.append(line('Upgrade',plan.branch,()=>pick('branch',branches[(branches.indexOf(plan.branch)+1)%branches.length]),'Next'));
      p.body.append(tabs(fieldPowers,plan.power,(_,value)=>pick('power',value)),
        line(stats.fire,stats.damage+' · Base damage',null,stats.rate),
        bodyText('Private practice. No supplies, cash or mastery change.'));
      p.body.scrollTop=scroll;
    };
    paint();
    p.footer.append(button('Weapons',()=>list()),button('Start trial',async(_,b)=>{
      if(b.disabled)return;
      b.disabled=true;b.textContent='Loading…';
      try{await start(p,{...plan});}
      catch(error){
        console.error('Trial unavailable',error);
        if(g.panel===p){b.textContent='Retry';b.disabled=false;g.tell('The hall is unavailable · Check the offline pack');}
      }
    },'primary','aim'));
  }
  if(key)choose(key);else list();
}
