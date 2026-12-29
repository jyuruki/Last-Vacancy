import {group,box,soft,bake} from './kit.js';
import {brass,pine,ink} from './props.js';
import {button,line,title,tabs,el} from './interface.js';
import {preview,previewControls} from './studio.js';
import {viewMastery} from './mastery-studio.js';
import {displayGun,finishFor,paintFor} from './career.js';
import {ammoTypes,caliber} from './economy.js';
import {equipSlot,readKit,currentKit,recallKit,powerOptions,optics} from './kit-state.js';
import {fieldManifest,packKit,gearLimit} from './packing.js';
import {displayGear,openCrate} from './packing-desk.js';
import {gunArt,knifeArt} from './weapon-shapes.js';
import {mountHook} from './armory-hooks.js';

const shortName={Iron:'Iron',Reflex:'Reflex',Holographic:'Holo',Magnified:'3×'};
function carryCase(model,y){
  soft(model,0,y,0,1.181,.094,.476,ink);
  box(model,0,y+.048,0,1.096,.009,.401,pine);
  for(const x of [-.348,.348])box(model,x,y,.244,.084,.071,.018,brass);
  for(const x of [-.096,.096])box(model,x,y,.279,.022,.023,.083,ink);
  box(model,0,y,.326,.211,.023,.021,ink);
}
function gunFor(s,gun){
  return mountHook(gunArt(gun.id,gun.sight,false,finishFor(s,gun.id)));
}
function previewKit(s,kit,tab){
  const model=group(null),selected=kit.guns[tab];
  if(tab<2&&selected){
    const a=gunFor(s,selected);model.add(a);a.position.y+=.426;
    if(a.userData.barrel<.224){a.scale.multiplyScalar(1.26);a.position.x*=1.26;a.position.y=.447+(a.position.y-.447)*1.26;}
    return model;
  }
  carryCase(model,.073);
  if(tab===3){
    const gear=displayGear(model,kit);
    gear.position.set(0,.132,.036);gear.scale.setScalar(.356);
    const blade=knifeArt(finishFor(s,'Knife'));model.add(blade);
    blade.rotation.z=Math.PI/2;blade.position.set(.095,.144,-.076);
    return bake(model);
  }
  if(tab===2){
    for(const [i,gun] of kit.guns.entries()){
      const a=gunFor(s,gun);
      a.scale.multiplyScalar(.827);a.position.x*=.827;
      a.position.y+=(kit.guns.length===2 ? .608-i*.375 : .416);model.add(a);
    }
  }
  return bake(model);
}
function titleForKit(saved){
  return saved.guns.map(displayGun).join(' & ');
}
export function loadout(g,initial=0){
  const s=g.s;
  let tab=initial,kit,shown,focus,slide;
  const v=preview(g,'Loadout',{className:'side studio field-pack',plain:true,focus:.45,range:1.88,pitch:.121,yaw:-.228});
  const p=v.panel,sections=tabs(['Gun I','Gun II','Presets','Gear'],tab,i=>{
    if(i===tab)return;
    tab=i;v.angle(-.228);paint();
  });
  p.frame.insertBefore(sections,p.body);
  previewControls(sections);
  const controls=Array.from(sections.children);
  const done=button('Done',()=>g.close(),'primary','check');
  const clear=button('Clear slot',()=>{if(g.panel===p&&tab===1&&equipSlot(s,1,null))save(true);});
  clear.setAttribute('aria-label','Leave slot empty');p.header.insertBefore(clear,p.closeButton);
  function reveal(){
    const item=p.body.querySelector('[aria-current]');
    if(!item)return;
    const box=p.body.getBoundingClientRect(),bounds=item.getBoundingClientRect();
    if(bounds.top<box.top+4)p.body.scrollTop+=bounds.top-box.top-6;
    else if(bounds.bottom>box.bottom-4)p.body.scrollTop+=bounds.bottom-box.bottom+6;
  }
  p.resize=reveal;
  function setModel(){
    const old=shown;
    shown=previewKit(s,kit,tab);
    v.set(shown);
    slide=old?-.068:0;
    const detail=tab<2&&kit.guns[tab];
    focus=detail ? .447 : tab===2 ? .407 : .191;
    v.aim(focus,tab===2?2.292:2.012);
  }
  v.animate=(dt,canvas)=>{
    if(shown){
      slide*=Math.exp(-dt*19);
      shown.scale.setScalar(Math.min(1,Math.max(.825,canvas.width/Math.max(1,canvas.height))));
      shown.position.y=slide+(1-shown.scale.x)*focus;
    }
  };
  function save(scroll=false){
    g.save();g.sound.play('drawer',.68,1.17);g.sound.vibrate(6);paint(scroll);
  }
  function gunPicker(){
    const gun=kit.guns[tab];
    if(gun){
      const id=gun.id;
      const rounds=gun.paid+gun.free;
      v.tag(displayGun(id)+' · '+(rounds?gun.mag+' loaded · '+(rounds-gun.mag)+' reserve':'Empty'));
      for(const key of optics)if(s.lenses.includes(key)){
        const b=button(shortName[key],()=>{
          if(key===gun.sight||p!==g.panel)return;
          s.sights[id]=key;save(true);
        },key===gun.sight?'selected':'');
        b.setAttribute('aria-pressed',String(key===gun.sight));
        b.setAttribute('aria-label',key);b.title=key;v.buttons.append(b);
      }
      p.footer.append(button('Mastery',()=>viewMastery(g,id,()=>loadout(g,tab))));
      if(g.world.id==='motel'){
        p.footer.append(button('Ammo',()=>openCrate(g,caliber(id))));
      }
    }else v.tag('Choose a second gun');
    const other=kit.guns[1-tab]?.id;
    for(const key of s.guns){
      const selected=key===gun?.id;
      const tune=s.tuning[key]||0;
      const description=[ammoTypes[caliber(key)].name,tune===3?s.branches?.[key]||'Electrical':'Tune '+tune];
      if(selected)description.push(paintFor(finishFor(s,key)).name);
      const choose=line(displayGun(key),description.join(' · '),()=>{
        if(p!==g.panel||selected)return;
        if(!equipSlot(s,tab,key))return g.tell('Already in gun I');
        v.angle(-.228);save(true);
      },selected?'Equipped':key===other?gun?'Swap':'Gun I':'Equip',selected?'selected':'');
      if(selected)choose.setAttribute('aria-current','true');
      p.body.append(choose);
    }

  }
  function presets(){
    v.tag('Current kit · '+kit.power);
    for(let i=0;i<4;i++){
      const preset=readKit(s,s.presets[i]);
      const label='Kit '+(i+1);
      const pair=el('div','kit-preset');
      if(preset){
        const sights=preset.guns.map(k=>shortName[preset.sights[k]]).join(' / ');
        pair.append(line(label+' · '+titleForKit(preset),sights+' · '+preset.power,()=>{
          if(p!==g.panel||!recallKit(s,preset))return;
          tab=0;save();g.tell(label+' equipped');
        },'Equip'));
      }
      const store=()=>{
        s.presets[i]=currentKit(s);g.save();g.sound.play('clank');g.tell(label+' saved');
        if(p===g.panel)paint(true);else loadout(g,2);
      };
      const b=button(preset?'Replace':'Save kit '+(i+1),()=>{
        if(p!==g.panel)return;
        if(!preset)return store();
        g.confirm('Replace '+label+'?',titleForKit(currentKit(s))+' · '+s.power,store,'Replace',()=>loadout(g,2));
      });
      if(preset)b.setAttribute('aria-label','Replace kit '+(i+1));
      pair.append(b);p.body.append(pair);
    }
  }
  function supplies(){
    const count=kit.stock[kit.power];
    v.tag(kit.power+' · '+count+' packed');
    for(const [key,desc] of powerOptions){
      const picked=key===s.power;
      p.body.append(line(key,desc,()=>{
        if(g.panel!==p||picked)return;
        s.power=key;save(true);
      },picked?count+' packed':s.supply[key]+' stored',picked?'selected':''));
    }
    p.body.append(title('Field gear'));
    for(const [key,name] of [['aid','First aid'],['grenade','Concussion grenades'],['vest','Lined vest']]){
      p.body.append(line(name,s.supply[key]+' in stock',null,kit.stock[key]+' / '+gearLimit(key)));
    }
    p.body.append(line('Service knife',paintFor(finishFor(s,'Knife')).name,
      ()=>viewMastery(g,'Knife',()=>loadout(g,3)),'Mastery'));
    if(g.world.id==='motel')p.footer.append(button('Supply',()=>g.supply(true,1)));
  }
  function paint(keep=false){
    const scroll=keep?p.body.scrollTop:0;
    kit=packKit(fieldManifest(s));
    clear.hidden=tab!==1||!kit.guns[1];
    v.buttons.replaceChildren();p.body.replaceChildren();p.footer.replaceChildren();
    controls.forEach((b,i)=>{b.classList.toggle('selected',tab===i);b.setAttribute('aria-pressed',String(i===tab));});
    if(tab<2)gunPicker();else if(tab===2)presets();else supplies();
    p.footer.append(done);p.body.scrollTop=scroll;
    if(tab<2)reveal();
    setModel();
  }
  paint();
}
