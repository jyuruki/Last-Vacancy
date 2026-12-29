import {bodyText,el,button,line,row,grid,tabs,title,slider} from './interface.js';
import {padPresets,padScope} from './pad-presets.js';
import {money,clock} from './math.js';
import {level,day} from './save.js';
import {places} from './geography.js';
import {names as neighbors} from './street-life.js';
import {fieldArchive,listContracts,viewReport} from './field-journal.js';
import {masteryList} from './mastery-studio.js';
import {gallery} from './trophies.js';
import {guideContext} from './guide-pages.js';
import {walkingDistances} from './wayfinding.js';
import {fieldGuide,walkingLink} from './pocket-guide.js';
import {sprintTime,sprintList} from './plate-best.js';
import {WEAPON_BY_ID} from '../data.js';
import {honors} from './honors.js';

export function installMenus(g){
  g.menu=()=>{
    const topic=guideContext(g);
    const p=g.open('Briar Bay',{label:g.net?.active?'Room '+g.net.code:'Day '+day(g.s),pause:true});
    const btn=(name,fn,ic)=>button(name,fn,'',ic);
    p.body.append(grid(
      button('Continue',()=>g.close(),'primary','right'),
      btn('Field guide',()=>g.guide(topic),'book'),
      btn('Controls & sound',()=>g.settings(),'gear'),
      g.activity?.id==='entry'?btn('Back to office',()=>g.activity.back(),'right'):
      btn(g.world.id==='survival'?'Field kit':g.activity?.id==='knight'?'Knight’s book':'Personal bag',()=>g.world.id==='survival'?g.activity.pack():g.activity?.id==='knight'?g.bell.book():g.inventory(),'bag'),
      btn('Party',()=>g.radio(),'party'),
      btn('Wave',()=>{g.close();g.trigger('wave');},'use'),
      btn('Journal',()=>g.report(),'book'),
      btn('Play offline',()=>g.offline(),'down'),
      btn(g.store.stale?'Backup & reload':'Backup',()=>g.backups(),'shield'),
      btn('Full screen',()=>{if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.()?.catch(()=>g.tell('Use Add to Home Screen in Safari'));g.close();},'view')
    ));
    if(g.activity?.menu)g.activity.menu(p);
    if(g.world.menu)g.world.menu(p);
    if(!g.activity?.noRescue)p.body.append(line('Unstick','Return to a safe spot in this area',()=>g.rescue()));
    if(!g.net?.active&&g.world.id==='town')p.body.append(line('Original Last Vacancy','Browser edition and WebXR · Separate collection',()=>{g.save();location.href='?classic';}));
    if(g.opt.stats)p.footer.append(bodyText(g.stats.fps+' fps · '+g.stats.p95.toFixed(1)+' ms p95 · '+g.stats.calls+' draws · '+g.stats.triangles+' triangles · '+g.viewWidth+' × '+g.viewHeight));
  };
  g.settings=(tab=0)=>{
    const p=g.open('Settings',{back:g.menu,pause:true}),o=g.opt;
    const redraw=()=>{g.store.options();g.resize();};
    const toggle=(label,k)=>line(label,'',(_,node)=>{o[k]=!o[k];node.querySelector('b').textContent=o[k]?'On':'Off';redraw();},o[k]?'On':'Off');
    const range=(label,k,min,max,step)=>slider(label,o[k],min,max,step,v=>{o[k]=v;redraw();});
    p.body.append(tabs(['Touch','Graphics','Audio','Game'],tab,g.settings));
    if(tab===0)p.body.append(range('Look speed','sense',.4,2.4,.05),range('Button size','scale',.85,1.38,.05),
      grid(toggle('Left handed','southpaw'),toggle('Invert vertical','invert'),toggle('Stick sprint','sprint'),toggle('Vibration','haptics'),toggle('Aim assist','assist'),toggle('Auto-fire','autoFire')),
      line('Move buttons','Set common positions or choose an activity. Drag, then tap Done.',()=>g.adjustControls(true)),range('Camera shake','shake',0,1,.05));
    else if(tab===1){
      p.body.append(title('Resolution'),row(...['low','adaptive','high'].map(k=>button(k,()=>{o.render=k;redraw();g.settings(1);},o.render===k?'selected':''))),
        title('Frame limit'),row(...[30,45,60].map(k=>button(k+' fps',()=>{o.fps=k;redraw();g.settings(1);},o.fps===k?'selected':''))),toggle('Low power · 30 fps','power'),toggle('Show diagnostics in menu','stats'));
    }else if(tab===2){
      const world=g.world.id.startsWith('route:')?'bell':g.world.id,local=o.audio[world];
      p.body.append(line(local?'Use shared levels':'Override in this world',world,()=>{if(local)delete o.audio[world];else o.audio[world]={effects:o.effects,music:o.music,ambience:o.ambience};g.sound.remix();redraw();g.settings(2);},local?'Local':'Shared'));
      for(const key of ['effects','ambience','music'])p.body.append(slider(key,(local||o)[key],0,1,.05,v=>{(local||o)[key]=v;g.sound.remix();g.store.options();if(key==='effects')g.sound.play('button');}));
      p.body.append(bodyText('Music stays silent until an original soundtrack is installed.'));
    }else p.body.append(toggle('Welcome hint','intro'),toggle('Best race ghost','ghost'),range('Chase pace','chase',.5,2,.1),bodyText('Chase pace changes both sides of a Last Vacancy pursuit.'));
    p.footer.append(button('Done',()=>g.close(),'primary'));
  };
  g.adjustControls=on=>{
    g.close();g.input.reset();g.input.configuring=on;
    const n=g.ui.editnote;n.hidden=!on;
    if(on){
      g.ui.intro.replaceChildren();
      const current=g.hud(),start=current.mode?padScope(current):'';
      const select=el('select');
      select.setAttribute('aria-label','Controls for');
      for(const {pad,name} of padPresets){
        const item=el('option','',name);item.value=pad;select.append(item);
      }
      select.value=start;
      const change=()=>{
        g.input.reset();
        g.ui.editModel=padPresets.find(q=>q.pad===select.value)||padPresets[0];
        g.ui.redraw();
      };
      select.onchange=()=>{select.blur();change();};
      n.replaceChildren(row(select,button('Reset',()=>g.ui.surface.reset()),button('Done',()=>g.adjustControls(false),'primary')));
      change();
    }else{
      n.replaceChildren();g.ui.editModel=null;
      g.ui.redraw();
    }
  };
  g.guide=topic=>fieldGuide(g,topic);
  g.computer=()=>{
    const p=g.open('House computer',{label:money(g.s.cash)});
    p.body.append(line('Home catalogue','Furniture, finishes & additions',()=>g.catalogue()),
      line('Plan rooms','Walls, windows, doors & extensions',()=>g.builder()),
      line('Last trip & career','Records, contracts and mastery',()=>g.report()),
      line('Garage deliveries',g.s.home.storage.length+' of 48 shelf spaces occupied',()=>g.inventory()));
    g.net?.suggestions?.(p);
    if(!g.net?.active)p.body.append(line('Reset household','Erase this mobile household only',()=>g.confirm('Start over?','This clears the town, Bellgrave and mobile survival progress. Settings and the original browser profile stay intact.',()=>{
      g.confirm('Erase this household?', 'This cannot be undone without an exported backup.',
        ()=>replaceHousehold(g,()=>g.store.reset()),'Erase and restart',g.computer,true);
    },'Review reset',g.computer,true),'','bad'));
  };
  g.report=(idx=0)=>{
    const s=g.s,p=g.open('Journal',{label:'Level '+level(s)+' · '+s.xp+' XP'});
    p.body.append(tabs(['Last trip','Career','Contracts','Mastery','Ledger'],idx,g.report));
    if(idx===0){
      if(!s.reports.length)p.body.append(bodyText('Your last trip will appear here. The Impossible Door is across the hall from the front door.'));
      for(const r of s.reports)p.body.append(line(r.name,r.detail+(r.newPlan?' · '+r.newPlan+' plan at Second Tide':''),r.plan?()=>viewReport(g,r):null,r.extra));
    }
    if(idx===1){
      p.body.append(line('Briar Bay',Math.floor(s.stats.distance)+' m on foot · '+s.earned+' dollars earned',null,money(s.cash)),
        line('Kitchen',s.stats.recipes.length+' recipes · '+s.stats.deliveries+' deliveries',null,s.stats.pies+' pies'),
        line('Cedar Court',s.stats.shots+' baskets',null,s.stats.longest.toFixed(1)+' m'),
        line('Pixel Tide',s.arcade.plays+' public rounds',null,s.tickets+' tickets'),
        line('Fish journal',Object.keys(s.fish.book).length+' of 12 species',()=>g.fishJournal()),
        line('Last Vacancy',s.lv.kills+' defeated · '+s.lv.trophies.length+' trophies',()=>fieldArchive(g),'Best '+Math.max(0,...Object.values(s.lv.best))));
      p.body.append(line('Boss trophies','Last Vacancy · Drag to rotate each piece',()=>gallery(g,Math.max(0,honors.findIndex(b=>s.lv.trophies.includes(b.name)))),s.lv.trophies.length+' / 8'));
      const results=sprintList(s.stats);
      if(results.length){
        const first=results[0];
        p.body.append(line('Plate Sprint',WEAPON_BY_ID[first.key].name+' · '+first.inner+' in the center',()=>{
          const page=g.open('Plate Sprint',{back:()=>g.report(1),label:'Personal bests'});
          for(const r of results)page.body.append(line(WEAPON_BY_ID[r.key].name,
            (r.space==='town'?'West End':'Motel')+' · '+r.shots+' shots · '+r.inner+' centers',null,sprintTime(r)));
        },sprintTime(first)));
      }
      if(s.lv.range){
        const r=s.lv.range;
        p.body.append(line('Quarantine',r.rounds+' rounds · Best streak '+r.chain+' · Team '+r.team,null,r.best+' pts'));
      }
      p.body.append(line('Achievements & discoveries','Relics, field loans and finish rewards',()=>fieldArchive(g,1),String(Object.keys(s.lv.achievements||{}).length)));
      if(s.legacy)p.body.append(line('Original browser collection',s.legacy.kills+' defeats',null,s.legacy.xp+' XP'));
    }
    if(idx===2)listContracts(g,p);
    if(idx===3)masteryList(g,p);
    if(idx===4){
      if(!s.ledger.length)p.body.append(bodyText('Transactions will appear here.'));
      for(const q of s.ledger)p.body.append(line(q.why,clock(q.time),null,(q.value>=0?'+':'−')+money(Math.abs(q.value))));
    }
  };
  const download=()=>{
    const blob=new Blob([g.store.export()],{type:'application/json'}),a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download='BriarBay-mobile-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1200);
  };
  g.saveConflict=()=>{
    const inRoom=g.net?.active;
    const p=g.open('Progress saved in another tab',{lock:!inRoom,pause:true});
    p.conflict=true;g.ui.saveissue.hidden=true;
    p.body.append(bodyText('Saving stopped here to protect the newer household. Close other Briar Bay tabs before reloading. You can export this session to keep its unsaved changes.'),
      button('Export this session',download,'','down'));
    if(inRoom)p.body.append(bodyText(g.net.host?'Reloading closes the shared room for everyone.':'Reloading leaves this room.'));
    p.footer.append(button('Reload latest save',()=>location.reload(),'primary'));
  };
  g.backups=()=>{
    if(g.store.stale)return g.saveConflict();
    const p=g.open('Household backup',{back:g.menu,pause:true});
    p.body.append(bodyText('This file includes mobile progress. Keep it private. The original browser collection has its own export in Last Vacancy.'),
      button('Export save',download,'primary'));
    if(!g.net?.active)p.body.append(button('Import a backup',()=>importFile(g)));
  };
  g.recoverScreen=message=>{
    document.querySelector('#startup-shell')?.remove();
    const p=g.open('Save recovery',{lock:true});
    p.body.append(bodyText(g.store.reason));
    if(typeof message==='string')p.body.append(bodyText(message));
    p.body.append(button('Restore backup',()=>importFile(g),'primary'),
      button('Reload',()=>location.reload()));
  };
  g.neighbor=i=>{
    const data=places.filter(a=>a.id!=='home'&&(a.type!=='Sights'||a.w)),a=data[(i*5+day({time:g.clock()}))%data.length];
    const p=g.open(neighbors[i]);
    p.body.append(bodyText('Try '+a.name+' today. I can mark the way for you.'),walkingLink(g,a));
  };
  g.board=()=>{
    const p=g.open('The Commons'),lengths=walkingDistances(g.world,g.p).lengths;
    for(const name of ['pizza','dock','west','arcade','auto']){const a=places.find(x=>x.id===name);p.body.append(walkingLink(g,a,lengths));}
  };
}
async function replaceHousehold(g,change){
  if(g.net?.active)return g.tell('Leave the shared room first');
  const p=g.open('Saving household',{lock:true,pause:true});
  p.body.append(bodyText('Checking both save copies…'));
  let message='';
  try{
    if(await change()){g.reloadingHousehold=true;g.s=g.store.data;location.reload();return;}
    message=g.store.issue||'Wait for saving to finish and try again.';
  }catch(e){message='Could not load that backup. '+e.message;}
  if(g.store.blocked)return g.recoverScreen(message);
  if(g.store.stale)return g.saveConflict();
  const dialog=g.open('Household unchanged',{back:g.backups,pause:true});
  dialog.body.append(bodyText(message));
  dialog.footer.append(button('Return to game',()=>g.close()),button('Backup',g.backups,'primary'));
}
function importFile(g){
  const file=el('input');file.type='file';file.accept='.json,application/json';
  file.onchange=async()=>{
    const picked=file.files[0];if(!picked)return;
    let src;
    try{src=await picked.text();}catch{return g.tell('Could not read this file. Try another copy.');}
    g.confirm('Replace mobile save?','The backup will become your active household. Settings are kept.',
      ()=>replaceHousehold(g,()=>g.store.restore(src)),'Restore',g.store.blocked?g.recoverScreen:g.backups,true);
  };file.click();
}
