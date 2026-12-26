import {bodyText,el,button,line,row,grid,tabs,title,slider,icon,action} from './interface.js';
import {id,esc,money,clone,dist,clock,pick} from './math.js';
import {blank,DEFAULTS,level,day} from './save.js';
import {places} from './geography.js';

export function installMenus(g){
  g.menu=()=>{
    const p=g.open('Briar Bay',{label:g.net?.active?'Room '+g.net.code:'Day '+day(g.s),pause:true});
    const btn=(name,fn,ic)=>button(name,fn,'',ic);
    p.body.append(grid(
      button('Continue',()=>g.close(),'primary','right'),
      btn('Field guide',()=>g.guide(),'book'),
      btn('Controls & sound',()=>g.settings(),'gear'),
      btn(g.world.id==='survival'?'Field kit':g.activity?.id==='knight'?'Knight’s book':'Personal bag',()=>g.world.id==='survival'?g.activity.pack():g.activity?.id==='knight'?g.bell.book():g.inventory(),'bag'),
      btn('Party',()=>g.radio(),'party'),
      btn('Wave',()=>{g.close();g.trigger('wave');},'use'),
      btn('Journal',()=>g.report(),'book'),
      btn('Play offline',()=>g.offline(),'down'),
      btn('Backup',()=>g.backups(),'shield'),
      btn('Full screen',()=>{if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.()?.catch(()=>g.tell('Use Add to Home Screen in Safari'));g.close();},'view')
    ));
    if(g.activity?.menu)g.activity.menu(p);
    if(g.world.menu)g.world.menu(p);
    if(!g.activity?.noRescue)p.body.append(line('Unstick','Return to a safe spot in this area',()=>g.rescue()));
    if(!g.net?.active&&g.world.id==='town')p.body.append(line('Original Last Vacancy','Browser edition and WebXR · Separate collection',()=>{g.save();location.href='?classic';}));
    if(g.opt.stats)p.footer.append(bodyText(g.stats.fps+' fps · '+g.stats.calls+' draws · '+g.stats.triangles+' triangles · '+g.ui.bay.width+' × '+g.ui.bay.height));
  };
  g.settings=(tab=0)=>{
    const p=g.open('Settings',{back:g.menu,pause:true}),o=g.opt;
    const redraw=()=>{g.store.options();g.resize();};
    const toggle=(label,k)=>line(label,'',(_,node)=>{o[k]=!o[k];node.querySelector('b').textContent=o[k]?'On':'Off';redraw();},o[k]?'On':'Off');
    const range=(label,k,min,max,step)=>slider(label,o[k],min,max,step,v=>{o[k]=v;redraw();});
    p.body.append(tabs(['Touch','Graphics','Audio','Game'],tab,g.settings));
    if(tab===0)p.body.append(range('Look speed','sense',.4,2.4,.05),range('Button size','scale',.85,1.38,.05),
      grid(toggle('Left handed','southpaw'),toggle('Invert vertical','invert'),toggle('Stick sprint','sprint'),toggle('Vibration','haptics'),toggle('Aim assist','assist'),toggle('Auto-fire','autoFire')),
      line('Move buttons','Drag each target, then choose Done',()=>g.adjustControls(true)),range('Camera shake','shake',0,1,.05));
    else if(tab===1){
      p.body.append(title('Resolution'),row(...['low','adaptive','high'].map(k=>button(k,()=>{o.render=k;redraw();g.settings(1);},o.render===k?'selected':''))),
        title('Frame limit'),row(...[30,45,60].map(k=>button(k+' fps',()=>{o.fps=k;redraw();g.settings(1);},o.fps===k?'selected':''))),toggle('Low power · 30 fps','power'),toggle('Show diagnostics in menu','stats'));
    }else if(tab===2){
      const world=g.world.id.startsWith('route:')?'bell':g.world.id,local=o.audio[world];
      p.body.append(line(local?'Use shared levels':'Override in this world',world,()=>{if(local)delete o.audio[world];else o.audio[world]={effects:o.effects,music:o.music,ambience:o.ambience};redraw();g.settings(2);},local?'Local':'Shared'));
      for(const key of ['effects','ambience','music'])p.body.append(slider(key,(local||o)[key],0,1,.05,v=>{(local||o)[key]=v;g.store.options();if(key==='effects')g.sound.play('button');}));
      p.body.append(bodyText('Music stays silent until an original soundtrack is installed.'));
    }else p.body.append(toggle('Welcome hint','intro'),toggle('Best race ghost','ghost'),range('Chase pace','chase',.5,2,.1),bodyText('Chase pace changes both sides of a Last Vacancy pursuit.'));
    p.footer.append(button('Done',()=>g.close(),'primary'));
  };
  g.adjustControls=on=>{
    g.close();g.input.reset();g.input.configuring=on;
    const n=g.ui.editnote;n.hidden=!on;
    if(on){
      n.replaceChildren(row(button('Reset',()=>{g.opt.offsets={};g.ui.apply();}),button('Done',()=>g.adjustControls(false),'primary')));
      g.originalHUD=g.hud;g.hud=()=>({title:'Interact',items:[action('main','Primary','aim','major'),action('second','Second','shield'),action('alt','Swap','rotate'),action('jump','Jump','jump'),action('extra','Extra','plus'),action('tool','Tool','gear')],balance:false});
    }else{g.hud=g.originalHUD;g.store.options();}
    g.ui.redraw();
  };
  const help=[
    ['At home','Walk out through the green bedroom arch. The red front door leads to High Street. Open the dark door opposite and walk through to find two more worlds.','Use the mirror to change your look. Pick a box on the garage shelf. Aim or drag the outline, turn it, then unpack. Sit down and move to stand.'],
    ['Getting around','Drag the left side to walk and stretch farther to sprint. Drag right to look. Aim at a handle or object and use the gold button. Camera switches between eyes, chase and orbit.','Tap the folded map, choose a place or double-tap a point to lay brass arrows. Use the front-hall radio to invite friends.'],
    ['Building','House computer → Plan rooms. Pinch to zoom and drag to pan. Choose a wall type and draw from end to end. Move the handles or use Adjust to shift a door. Choose Place, then tap a room and Finish for paint, boards and light.','Walk tests the draft, including the stairs. Switch back with Plan. Use Before to compare. Review the price, then tap Build to pay. Friends can send a proposal for the owner to review at the computer.'],
    ['Pier Pizza','Flip the sign outside or switch on the online terminal. Take an order, then head to board B. Open the drawer, put down dough and stretch from the middle toward the edge.','Sweep sauce, cheese and toppings from their pots. Move the pie to Load, collect it from Ready and box it for the right number. Lift the goggles to leave a drone hovering.'],
    ['Cedar Hill','Pick up the ball. Face the basket, hold Shoot through your gather and release at the mark. Keep running for a layup or dunk.','Try a loaner by the restaurant. Steer with the left thumb, hold the gas or brake with your right. Stop to set a race.'],
    ['Driving','Approach a car on the left to drive or on the right to ride along. Mount a Finch from either side. Push the stick up for a light throttle. Pull back to brake. Stop, tap Rev and use Gas to reverse.','Drag to orbit or use Camera for the cockpit. Tap Race while stopped. For a group, one player opens a grid and the others join from their cars. The organiser starts it. Tap Race again to withdraw or Recover to go back a gate. Buy a key at Cedar Motors and use the garage rack at home.'],
    ['Saltglass','Use a dock rod or board the launch. Hold to cast and release toward water. Twitch or pause. Lift on a real bite.','Angle away from a run and let line slip before it snaps. Reel in the slack and net a tired fish.'],
    ['Pixel Tide','In Old Town enter the Regent. Face a cabinet to see the controls and choose a game. Play for free. Your friends can watch in the room or use the cabinet to spectate.','Finish a public round before stepping away to bank your tickets. Redeem prizes at the counter. Pick them up on the garage shelves. A repaired cabinet at home offers free practice and records.'],
    ['Beyond the door','In the Foyer, red leads to the motel. Choose a route, prepare your loadout, then cross the back threshold. Earned salvage goes home.','Blue leads to Bellgrave. Watch enemy windups, defend just before contact and use the opening. Read the book while safe.'],
    ['Desktop keys','WASD moves. Drag to look or press O for mouse capture. E interacts. C changes view. M opens the map. Shift sprints. Space jumps. Esc opens the menu.','Use the keys marked on activity buttons. F is primary, R secondary, Q swap, V extra and X tool. Touch buttons also work with a mouse.']
  ];
  g.guide=(i=0)=>{
    const p=g.open('Field guide',{back:g.menu,pause:true});
    p.body.append(tabs(help.map(h=>h[0]),i,g.guide),title(help[i][0]),...help[i].slice(1).map(bodyText));
    p.footer.append(button('Back to play',()=>g.close(),'primary'));
  };
  g.computer=()=>{
    const p=g.open('House computer',{label:money(g.s.cash)});
    p.body.append(line('Home catalogue','Furniture, finishes & additions',()=>g.catalogue()),
      line('Plan rooms','Walls, windows, doors & extensions',()=>g.builder()),
      line('Last trip & career','Records, contracts and mastery',()=>g.report()),
      line('Garage deliveries',g.s.home.storage.length+' of 48 shelf spaces occupied',()=>g.inventory()));
    g.net?.suggestions?.(p);
    if(!g.net?.active)p.body.append(line('Reset household','Erase this mobile household only',()=>g.confirm('Start over?','This clears the town, Bellgrave and mobile survival progress. Settings and the original browser profile stay intact.',()=>{
      g.confirm('Erase this household?', 'This cannot be undone without an exported backup.',async()=>{
        const next=blank();next.id=g.s.id;
        g.s=g.store.data=next;await g.save();await g.save();location.reload();
      },'Erase and restart',g.computer,true);
    },'Review reset',g.computer,true),'','bad'));
  };
  g.report=(idx=0)=>{
    const s=g.s,p=g.open('Journal',{label:'Level '+level(s)+' · '+s.xp+' XP'});
    p.body.append(tabs(['Last trip','Career','Contracts','Mastery','Ledger'],idx,g.report));
    if(idx===0){
      if(!s.reports.length)p.body.append(bodyText('Your last trip will appear here. The Impossible Door is across the hall from the front door.'));
      for(const r of s.reports.slice(0,10))p.body.append(line(r.name,r.detail,null,r.extra));
    }
    if(idx===1){
      p.body.append(line('Briar Bay',Math.floor(s.stats.distance)+' m on foot · '+s.earned+' dollars earned',null,money(s.cash)),
        line('Kitchen',s.stats.recipes.length+' recipes · '+s.stats.deliveries+' deliveries',null,s.stats.pies+' pies'),
        line('Cedar Court',s.stats.shots+' baskets',null,s.stats.longest.toFixed(1)+' m'),
        line('Pixel Tide',s.arcade.plays+' public rounds',null,s.tickets+' tickets'),
        line('Fish journal',Object.keys(s.fish.book).length+' of 12 species',()=>g.fishJournal()),
        line('Last Vacancy',s.lv.kills+' defeated · '+s.lv.trophies.length+' trophies',null,'Best '+Math.max(0,...Object.values(s.lv.best))));
      for(const trophy of s.lv.trophies)p.body.append(line(trophy,'Boss trophy',null,'◆'));
      for(const [name,where] of Object.entries(s.lv.achievements||{}))p.body.append(line(name,'Last Vacancy · '+where,null,'✓'));
      if(s.legacy)p.body.append(line('Original browser collection',s.legacy.kills+' defeats',null,s.legacy.xp+' XP'));
    }
    if(idx===2){
      for(const [key,name,value,need,pay] of [
        ['cook','First service',s.stats.pies,3,21],['local','Coast to coast',s.stats.deliveries,3,30],['hook','Harbour sampler',Object.keys(s.fish.book).length,4,50],
        ['night','Night shift',s.lv.kills,25,40],['motel','Check out',s.lv.best.Motel||0,4,45],['long','Long range',s.stats.longest,6.75,32],
        ['arcade','Arcade regular',s.arcade.plays,10,35]
      ]){
        const claimed=!!s.receipts['contract/'+key];
        p.body.append(line(name,Math.min(need,+value.toFixed(2))+' / '+need,claimed||value<need?null:()=>{g.reward('contract/'+key,pay,name,25);g.report(2);},claimed?'Paid':(value>=need?'Collect ':'')+money(pay)));
      }
    }
    if(idx===3)p.body.append(...s.guns.map(k=>line(g.gunName?.(k)||k,'Tune '+(s.tuning[k]||0),null,(s.mastery[k]||0)+' kills')));
    if(idx===4){
      if(!s.ledger.length)p.body.append(bodyText('Transactions will appear here.'));
      for(const q of s.ledger)p.body.append(line(q.why,clock(q.time),null,(q.value>=0?'+':'−')+money(Math.abs(q.value))));
    }
  };
  g.backups=()=>{
    const p=g.open('Household backup',{back:g.menu,pause:true});
    p.body.append(bodyText('This file includes mobile progress. Keep it private. The original browser collection has its own export in Last Vacancy.'));
    p.body.append(button('Export save',()=>{
      const blob=new Blob([g.store.export()],{type:'application/json'}),a=document.createElement('a');
      a.href=URL.createObjectURL(blob);a.download='BriarBay-mobile-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1200);
    },'primary'));
    if(!g.net?.active)p.body.append(button('Import a backup',()=>importFile(g)));
  };
  g.recoverScreen=()=>{
    document.querySelector('#startup-shell')?.remove();
    const p=g.open('Save recovery',{lock:true});p.body.append(bodyText(g.store.reason),button('Restore backup',()=>importFile(g),'primary'));
  };
  g.neighbor=i=>{
    const data=places.filter(a=>a.id!=='home'&&(a.type!=='Sights'||a.w)),a=data[(i*5+day(g.s))%data.length];
    const p=g.open(['Eli','Cam','Rae','Bea','Finn','Sol'][i%6]);
    p.body.append(bodyText('Try '+a.name+' today. I can mark the way for you.'),line(a.name,a.job,()=>{g.close();g.track(a);},Math.round(dist(g.p,a.enter))+' m'));
  };
  g.board=()=>{
    const p=g.open('The Commons');
    for(const name of ['pizza','dock','west','arcade','auto']){const a=places.find(x=>x.id===name);p.body.append(line(a.name,a.job,()=>{g.close();g.track(a);},'Mark'));}
  };
}
function importFile(g){
  const file=el('input');file.type='file';file.accept='.json,application/json';
  file.onchange=async()=>{
    const src=await file.files[0]?.text();if(!src)return;
    g.confirm('Replace mobile save?','The backup will become your active household. Settings are kept.',async()=>{
      try{if(await g.store.restore(src)){await g.store.save();location.reload();}else g.tell(g.store.issue);}
      catch(e){g.tell('Invalid backup · '+e.message);if(g.store.blocked)g.recoverScreen();else g.backups();}
    },'Restore',g.store.blocked?g.recoverScreen:g.backups,true);
  };file.click();
}
