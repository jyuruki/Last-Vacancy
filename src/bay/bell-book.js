import {esc} from './math.js';
import {bake,clearGroup,cyl,box} from './kit.js';
import {el,line,button,row,grid,icon,tabs,bodyText,title} from './interface.js';
import {preview} from './studio.js';
import {Person} from './people.js';
import {knightLook,knightPose} from './bell-arms.js';
import {slate,block,bronze,honey,wine,pillar,banner,brazier,emblem,rosette} from './bell-stone.js';
import {equipment,category,stats,weapons,wearer,exchange,readLoadout,makeLoadout,blueprint,nameOf,signature,tiers,rating,rarityInk,sigils,
  freePoints,equip,learn,replaceSkill,choices,disciplines,legendaryChoice,forge} from './bell-data.js';
import {routes,rituals,roomById,roomAt,keyFor,gateOpen,bellOpen,bossRoom} from './bell-routes.js';

import {destination,markPath,trailOrigin,trail,journeyStep} from './bell-trail.js';

const forbidden=b=>{
  const h=b.me();
  if(h&&h.safe&&!h.down&&!h.action&&!h.carry)return false;
  b.g.tell('Find a quiet spot to read your book');return true;
};
const heroLevel=h=>Math.floor(h.xp/95)+1;
const getSlot=i=>blueprint[i.design].slot;
const chip=a=>tiers[a.tier]+'  ·  '+rating(a);
const before=(a,fn)=>a.items.filter(fn).length;
const slotCount=(a,k)=>before(a,i=>getSlot(i)===k);
function differences(i,worn){
  const map=el('div','bell-compare');
  for(const key of Object.keys(stats)){
    const val=i.stats[key]||0,prev=worn.stats[key]||0;
    if(!val&&!prev)continue;
    const delta=val-prev,tone=delta>0?'good':delta<0?'down':'';
    const li=el('span',tone,esc(stats[key])+'<strong>'+val+'</strong><em>'+(delta===0?'—':(delta>0?'+':'')+delta)+'</em>');
    map.append(li);
  }
  return map;
}
function gallery(g,item,opts){
  const design=blueprint[item.design],slot=design.slot;
  const studio=preview(g,design.name,{...opts,className:'side studio bell-display',bellBook:true,pause:true,label:chip(item),range:4.437,focus:1.167});
  clearGroup(studio.room);
  const a=studio.room;
  studio.scene.background.set('#18233b');
  box(a,0,0,-4,22,.067,21,slate);
  box(a,0,3,-4,18,7,.353,'#282538');
  rosette(a,0,2.741,-3.725,1.511,0,'#526da5',bronze);
  for(const sign of [-1,1]){
    pillar(a,sign*1.641,0,-1.368,4.952,.338);
    banner(a,sign*1.641,2.762,-.871,.674,1.424,wine);
    brazier(a,sign*1.273,0,-.426,honey,1.015,true);
  }
  cyl(a,0,.023,0,1.193,.069,block,24);emblem(a,0,.071,0,1.092,bronze,8);bake(a);
  const load=readLoadout(makeLoadout(g.s.bell));
  load.items[equipment.indexOf(slot)]=item;
  if(weapons.includes(slot))load.slot=weapons.indexOf(slot);
  const look=knightLook(load,g.net.members.get(g.s.id)?.crest),p=new Person(null,look.body,look.clothes,'bell',look.options);
  studio.set(p.root);
  let t=0,zoom=false;
  studio.animate=dt=>{
    t+=dt;
    const pose=knightPose(p,{slot:load.slot,draw:0,action:'',hit:0},t,{walk:0,pitch:0},load);
    p.animate({t,...pose});
  };
  studio.buttons.append(button('Detail',()=>{
    zoom=!zoom;
    studio.aim(zoom?slot==='helm'?1.756:slot==='boots'?.478:1.323:1.167,zoom?slot==='helm'||slot==='boots'?1.741:2.667:4.437);
  },'','view'));
  if(slot==='cloak')studio.angle(3.109);
  return studio;
}
function socketMenu(b,item,i,back){
  if(forbidden(b))return;
  const g=b.g,h=b.bookHero,slot=getSlot(item),effect=item.sockets[i];
  const p=g.open(effect?sigils[effect][0]:'Empty socket',{back,bellBook:true,pause:true});
  p.body.append(bodyText(effect?'Choose another compatible socket to move or exchange this effect.':'Move an effect here from a compatible item.'));
  let count=0;
  for(const piece of h.items){
    if(piece.id===item.id||weapons.includes(getSlot(piece))!==weapons.includes(slot))continue;
    for(const [j,other] of piece.sockets.entries()){
      if(!other&&!effect)continue;
      const a=effect?item:piece,bp=effect?piece:item,ai=effect?i:j,bi=effect?j:i;
      count++;
      const what=effect&&other?'Exchange':'Move';
      p.body.append(line(nameOf(piece)+'  ·  '+(other?sigils[other][0]:'Empty socket'),
        other?sigils[other][1]:chip(piece),()=>{
        g.confirm(what+' '+sigils[a.sockets[ai]][0]+'?',nameOf(a)+' → '+nameOf(bp)+
          (bp.sockets[bi]?' · '+sigils[bp.sockets[bi]][0]+' will move back.':''),()=>{
          if(exchange(h,a.id,ai,bp.id,bi)){b.updateLoad();g.sound.play('clank');}
          back();
        },what,()=>socketMenu(b,item,i,back));
      },what));
    }
  }
  if(!count)p.body.append(bodyText('No other compatible sockets yet. Weapons share effects with weapons. Armor can use any armor effect.'));
}
function inspect(b,item,back,stall=null){
  if(forbidden(b))return;
  const h=b.bookHero,g=b.g,slot=getSlot(item),current=wearer(h,slot),worn=current.id===item.id;
  const v=gallery(g,item,{back}),p=v.panel;
  p.body.append(line(category[slot],worn?'Equipped':'Compared with '+nameOf(current),null,String(rating(item))),differences(item,current));
  const sign=signature(item);
  if(sign)p.body.append(line('Signature',sign[1],null,'Bound'));
  const reopen=()=>inspect(b,item,back,stall);
  if(item.sockets.length){
    p.body.append(title('Sockets'));
    item.sockets.forEach((effect,i)=>{
      const data=sigils[effect];
      p.body.append(line(data?.[0]||'Empty socket',data?.[1]||'Compatible '+(weapons.includes(slot)?'weapon':'armor')+' effects',
        stall?null:()=>socketMenu(b,item,i,reopen)));
    });
  }
  if(stall){
    const c=choices(h,b.city.cityId,stall.key);
    const taken=c.taken.includes(slot);
    p.footer.append(button('Walk away',()=>g.close()),button('Book',()=>openBook(b,'Equipment',slot)));
    if(c.keys>0&&!taken){
      p.footer.append(button('Claim  ·  '+c.keys+' left',()=>{
        g.confirm('Choose '+nameOf(item)+'?','Use one '+routes[stall.key].place+' key. This fills your one '+category[slot].toLowerCase()+' choice across both districts.',()=>{
          g.net.request('claimBlade',stall,()=>g.close());
        },'Claim',reopen);
      },'primary'));
    }else p.body.prepend(bodyText(taken?'You have already chosen this weapon type.':'Open the district strongboxes to gain choices.'));
  }else{
    p.footer.append(button('Back',back));
    if(!worn)p.footer.append(button('Equip',()=>{
      if(equip(h,item.id)){b.updateLoad();g.sound.play('clank');}back();
    },'primary','check'));
  }
}
export function inspectStall(b,key,index){
  const slot=weapons[index],c=b.city.cityId;
  const item=forge(legendaryChoice(slot,key),3,c+'/stall/'+key+'/'+slot);
  inspect(b,item,()=>b.g.close(),{key,index});
}
function gear(b,p,slot,sort){
  const h=b.bookHero;
  if(!slot){
    const gridView=grid();gridView.classList.add('bell-gear');
    for(const k of equipment){
      const item=wearer(h,k),name=category[k];
      const entry=line(name,nameOf(item),()=>openBook(b,'Equipment',k,sort),''+slotCount(h,k),weapons[h.weapon]===k?'selected':'');
      entry.style.setProperty('--rare',rarityInk[item.tier]);gridView.append(entry);
    }
    p.body.append(gridView);
    return;
  }
  const order=(sort==='Newest'?(a,c)=>c.serial-a.serial:sort==='Rarity'?(a,c)=>c.tier-a.tier||rating(c)-rating(a):(a,c)=>rating(c)-rating(a));
  const current=wearer(h,slot),back=()=>openBook(b,'Equipment',slot,sort);
  p.body.append(row(button(category[slot],()=>openBook(b,'Equipment'),'','back'),tabs(['Newest','Rarity','Rating'],sort,(_,s)=>openBook(b,'Equipment',slot,s))));
  const list=grid();list.classList.add('bell-gear');
  for(const item of h.items.filter(i=>getSlot(i)===slot).sort(order)){
    const on=item.id===current.id;
    const entry=line(nameOf(item),tiers[item.tier]+(on?' · Equipped':''),()=>inspect(b,item,back),''+rating(item),on?'selected':'');
    entry.style.setProperty('--rare',rarityInk[item.tier]);list.append(entry);
  }
  p.body.append(list);
}
function skillPage(b,p,chosen,trading=false){
  const h=b.bookHero,selected=disciplines.flatMap(d=>d.nodes).find(n=>n[0]===chosen);
  const header=el('div','bell-skill-top');
  p.body.classList.add('bell-lesson');
  const available=freePoints(h);
  if(selected){
    const [key,name,desc]=selected,known=h.skills.includes(key);
    header.style.setProperty('--tone',disciplines.find(d=>d.nodes.includes(selected)).tone);
    const full=!known&&!available;
    const detail=line(name,trading?'Tap a checked skill to replace it with '+name+'.':desc);
    const choose=button(trading?'Cancel':known?'Refund':full?'Replace…':'Learn',()=>{
      if(full)return skillPage(b,p,key,!trading);
      if(!learn(h,key))return b.g.tell('Refund a skill to free a point');
      b.g.sound.play(known?'button':'charge');b.updateLoad();openBook(b,'Skills',key);
    },known||trading?'':'primary',trading?'close':known?'minus':full?'rotate':'plus');
    header.append(detail,choose);
  }else header.append(line('Build your knight','Mix skills from any discipline. Select one to see its effect.'));
  const tree=el('div','bell-skills');
  for(const d of disciplines){
    const strip=el('div');
    strip.style.setProperty('--tone',d.tone);
    strip.append(el('strong','',icon(d.icon)+esc(d.name)));
    for(const [id,name] of d.nodes){
      const got=h.skills.includes(id);
      const pick=button(name,()=>{
        if(!trading)return openBook(b,'Skills',id);
        if(replaceSkill(h,id,chosen)){b.g.sound.play('charge');b.updateLoad();}
        openBook(b,'Skills',chosen);
      },(got?'learned ':'')+(chosen===id?'selected':''),got?'check':'');
      if(trading)pick.disabled=!got;
      pick.setAttribute('aria-pressed',String(got));
      if(chosen===id)pick.setAttribute('aria-current','true');
      strip.append(pick);
    }
    tree.append(strip);
  }
  p.body.replaceChildren(header,tree);
  if(!trading&&h.skills.length)header.append(button('Refund all',()=>{h.skills=[];b.updateLoad();openBook(b,'Skills',chosen);}));
}
const shortMap=()=>innerHeight<486&&innerWidth>=524;
function mapPiece(b,r,select,pick,plan){
  const side=shortMap(),mini=el('div','bell-chart');
  const points=r.layout.rooms.map(q=>side?
    {x:r.key==='spire'?40+q.row*56:22+q.row*42,y:24+q.col*42,id:q.id}:
    {x:(q.x+49)*1.615+5,y:q.z+205,id:q.id});
  const sx=q=>q.x,sy=q=>q.y;
  const origin=trailOrigin(r,b.g.p)?.id;
  let lines='';
  for(const l of r.layout.links){
    const p=points.find(a=>a.id===l.a),q=points.find(a=>a.id===l.b);
    const open=gateOpen(r,l.gate);
    const i=plan?.path.indexOf(l.a)??-1,j=plan?.path.indexOf(l.b)??-1;
    const path=i>=0&&j>=0&&Math.abs(i-j)===1;
    lines+='<path d="M'+sx(p)+' '+sy(p)+' L'+sx(q)+' '+sy(q)+'" stroke="'+(path?'#ffd886':open?'#728c93':'#de935e')+'" stroke-width="'+(path?3.83:2.1)+'" '+(!open?'stroke-dasharray="3 4"':'')+'/>';
  }
  const members=b.inArea('route:'+r.key);
  const rect=side?'<rect x="-21" y="-21" width="42" height="42" fill="transparent"/>':'<rect x="-21" y="-15.7" width="42" height="31.4" fill="transparent"/>';
  let labels=side?'<g fill="#ffda95"><text x="286" y="9.8" font-size="9.5" font-weight="800">N</text><path d="M296 6h11l-5 -4 M307 6l-5 4" fill="none" stroke="#ffda95" stroke-width="1.5"/></g>':'';
  for(const q of r.layout.rooms){
    const pt=points.find(a=>a.id===q.id);
    const clear=r.cleared.includes(q.id),marked=q.kind==='guardian'||rituals[q.kind]||q.kind==='lock';
    const color=clear?'#8cd5b0':q.kind==='guardian'?'#ff6e62':marked?'#ffcb6f':q.kind==='rest'?'#90cbee':'#87949c';
    const here=b.g.world.id==='route:'+r.key&&q.id===origin;
    const tag=q.id===r.checkpoint?'✦':q.kind==='treasury'?'◇':String(q.number);
    labels+='<g data-room="'+esc(q.id)+'" transform="translate('+sx(pt)+' '+sy(pt)+')">'+rect+'<circle r="'+(side?15.5:12)+'" fill="'+(q.id===select?color:'#152936')+'" stroke="'+color+'" stroke-width="1.7"/><text x="0" y=".5" text-anchor="middle" dominant-baseline="central" font-size="'+(side?12.3:9.5)+'" font-weight="800" fill="'+(q.id===select?'#172431':color)+'">'+tag+'</text>';
    if(here||members.some(a=>roomAt(r,a)?.id===q.id))labels+='<circle cx="10" cy="-9" r="3.8" fill="'+(here?'white':'#b7a6ff')+'"/>';
    labels+='</g>';
  }
  const viewBox=side?'0 0 310 132':r.key==='spire'?'0 55 169 169':'0 -3 169 224';
  mini.innerHTML='<svg viewBox="'+viewBox+'">'+lines+labels+'</svg>';
  mini.onclick=e=>{const id=e.target.closest('[data-room]')?.dataset.room;if(id)pick(id);};
  return mini;
}
function journeyMap(b,r,chosen){
  const g=b.g,inside=g.world.id==='route:'+r.key,origin=inside?trailOrigin(r,g.p):roomById(r,r.checkpoint);
  const q=roomById(r,chosen)||origin,d=routes[r.key],hero=b.bookHero;
  const p=g.open(d.dungeon,{className:'bell-page bell-path',back:()=>b.book('Journey'),bellBook:true,pause:true,label:r.cleared.length+' / '+r.layout.rooms.length});
  const lay=el('div','bell-map'),detail=el('div','bell-detail');
  const light=button('Light path',null,'primary');
  if(inside)p.footer.append(light);
  let selected,upToDate='',side=shortMap();
  const pick=id=>{
    if(selected!==id)detail.scrollTop=0;
    selected=id;
    const room=roomById(r,id);
    const active=destination(r,hero),fallback=active||bossRoom(r);
    const goal=(inside&&id===origin.id?fallback:room);
    const plan=trail(r,origin.id,goal.id),stop=plan&&roomById(r,plan.stop);
    const enabled=active?.id===goal.id;
    light.disabled=!plan||goal.id===origin.id&&!enabled;
    light.textContent=enabled?'Turn off lights':goal===fallback&&id===origin.id?'Guide to guardian':'Light path';
    light.title=light.textContent;
    light.onclick=()=>{
      const live=b.route(r.key);
      if(!live||live.id!==r.id){g.close();return;}
      markPath(live,hero,enabled?'':goal.id);
      g.save();g.close();
      if(!enabled&&stop){
        g.sound.play('glass',.47,.874);
        g.tell(stop===goal?'Follow the lanterns  ·  '+goal.name:'First  ·  '+stop.name,3,'path');
      }else g.tell('Path lights off',1.34,'path');
    };
    const solved=r.cleared.includes(id),text=rituals[room.kind]?.[1];
    const status=solved?'Cleared':room.kind==='guardian'?'Guardian':room.kind==='rest'?'Sanctuary':room.kind==='treasury'?'Hidden reliquary':text?'Seal':'Unfinished';
    detail.replaceChildren(title(room.number+' · '+room.name),bodyText(status+(text&&!solved?' · '+text:'')));
    const near=el('div','bell-near');
    for(const key of room.neighbors){
      const n=roomById(r,key),gate=r.layout.links.find(l=>l.a===id&&l.b===key||l.b===id&&l.a===key)?.gate;
      const dir=n.x<room.x?'West':n.x>room.x?'East':n.z<room.z?'North':'South';
      near.append(line(dir+' · '+n.name,gateOpen(r,gate)?'':'Sealed',()=>pick(key),String(n.number)));
    }
    if(inside&&stop){
      const text=stop.id!==goal.id?'First  ·  '+stop.name:plan.path.length>2?'Via  ·  '+roomById(r,plan.next).name:'';
      if(text)detail.append(bodyText(text));
    }
    detail.append(near,bodyText('Gold marks objectives. Red marks the guardian. A star marks your checkpoint.'));
    lay.replaceChildren(mapPiece(b,r,id,pick,plan),detail);
  };
  pick(q.id);p.body.append(lay);
  p.resize=()=>{if(side!==shortMap()){side=shortMap();pick(selected);}};
  let next=0;
  p.tick=dt=>{
    if(!g.net.active||(next-=dt)>0)return;
    next=.463;
    const live=b.route(r.key);
    if(live?.id!==r.id){g.close();return;}
    const signature=live.cleared.join()+Object.keys(live.solved).filter(k=>live.solved[k].complete).join()+
      b.inArea('route:'+r.key).map(a=>roomAt(live,a)?.id).join();
    if(signature===upToDate)return;
    upToDate=signature;r=live;pick(selected);
  };
  const group=b.inArea('route:'+r.key);
  if(g.world.id==='bell')p.footer.append(button(group.length?'Join party':'Resume',()=>b.startRoute(r.key,false,true),'primary','right'));
  else if(g.world.id==='route:'+r.key)p.footer.append(button('Back to city',()=>b.returnCity(r.key)));
  if(!g.net.guest&&!r.victory&&g.world.id!=='route:'+r.key&&!b.busy(r.key))p.footer.append(button('Abandon…',()=>b.abandon(r.key),'danger'));
  p.footer.append(button('Close',()=>g.close()));
}
function journal(b,p){
  const c=b.city,h=b.bookHero;
  const objective=!c.watch?'Defeat the cathedral watch. Guard just before a strike. Catch a spell with the staff.':!bellOpen(c)?
    'Take either side arch. Follow the street north around the raised bridge, defeat the captain and find the expedition door beyond the market.':
    c.districts.spire?.done?'The bells are silent. Start a new route at a district door or revisit a market.':'The central doors are unsealed. Climb the Last Belfry.';
  p.body.classList.add('bell-journal');
  const summary=el('div','bell-summary');
  const g=b.g,here=g.world.id==='bell'?null:b.route(keyFor(g.world.id));
  const step=here&&journeyStep(here,h,g.p);
  if(step){
    summary.append(line(step.name,step.detail));
    if(step.lit||!step.here)summary.append(button(step.lit?'Lights off':'Light path',()=>{
      if(b.route(here.key)?.id!==here.id){g.close();return;}
      markPath(here,h,step.target);g.save();g.close();
      if(!step.lit)g.sound.play('glass',.47,.874);
      g.tell(step.lit?'Path lights off':'Follow the lanterns  ·  '+step.name,2.7,'path');
    },step.lit?'':'primary'));
  }else summary.append(bodyText(objective));
  const list=el('div','bell-districts');
  for(const [key,d] of Object.entries(routes)){
    const district=c.districts[key],r=b.route(key),group=b.inArea('route:'+key);
    let text=d.place+' · '+(here&&r===here?'Current route':district?.done?'Cleared':key==='spire'?bellOpen(c)?'Open':'Two seals':district?.captain?'Captain defeated':'Captain standing');
    if(district?.done&&key!=='spire')text+=' · '+choices(h,c.cityId,key).keys+' market choices';
    if(r)text+=' · '+(group.length&&here!==r?group.length+' inside · ':'')+'Checkpoint at '+roomById(r,r.checkpoint)?.name;
    list.append(line(d.dungeon,text,r?()=>journeyMap(b,r,b.g.world.id==='route:'+key?roomAt(r,b.g.p)?.id:r.checkpoint):null,r?r.cleared.length+' / '+r.layout.rooms.length:'',r&&r===here?'selected':''));
  }
  const exits=row();
  if(b.g.world.id!=='bell')exits.append(button('City',()=>b.returnCity(keyFor(b.g.world.id)),'','home'));
  exits.append(button('Foyer',()=>b.toFoyer()));
  summary.append(exits);
  p.body.append(summary,list);
}
export function openBook(b,tab='Equipment',selected='',sort='Newest'){
  if(forbidden(b))return;
  const g=b.g,h=b.bookHero;
  const label='Lv '+heroLevel(h)+' · '+h.xp+' XP · '+freePoints(h)+' free';
  const p=g.open('Knight’s book',{className:'bell-page bell-reader',bellBook:true,pause:true,label,back:selected&&tab==='Equipment'?()=>openBook(b,tab):null});
  p.frame.setAttribute('aria-label','Knight’s book');
  p.closeButton.onclick=()=>g.close();
  p.header.after(tabs(['Equipment','Skills','Journey'],tab,(_,t)=>openBook(b,t)));
  if(tab==='Equipment')gear(b,p,selected,sort);
  if(tab==='Skills')skillPage(b,p,selected);
  if(tab==='Journey')journal(b,p);
  p.footer.append(button('Close',()=>g.close(),'primary'));
}
export function expeditionDoor(b,key){
  const g=b.g,c=b.city,r=b.route(key),d=routes[key];
  if(key==='spire'&&!bellOpen(c)){
    return g.tell(['quay','ward'].filter(k=>!c.districts[k]?.done).map(k=>routes[k].dungeon).join(' and ')+' must fall before the cathedral opens.',4);
  }
  if(forbidden(b))return;
  const group=b.inArea('route:'+key);
  const p=g.open(d.dungeon,{bellBook:true,pause:true});
  p.body.append(line(d.place,r?'Checkpoint · '+roomById(r,r.checkpoint)?.name:d.rituals.length+' seals · '+(key==='spire'?'7':'21')+' rooms',r?()=>journeyMap(b,r,r.checkpoint):null,r?r.cleared.length+' clear':''));
  if(group.length)p.body.append(bodyText(group.map(a=>a.name).join(', ')+' inside'));
  if(r?.victory&&!group.length&&!g.net.guest)p.body.append(line('Begin a fresh route','Keep city victories and gear. Replace this completed layout.',()=>g.confirm('New route?','Replace the cleared rooms and checkpoint with a new layout.',()=>b.startRoute(key,true),'Begin',()=>expeditionDoor(b,key))));
  p.footer.append(button('Leave',()=>g.close()),button(group.length?'Join':r?'Return':'Enter',()=>b.startRoute(key),'primary','right'));
}
