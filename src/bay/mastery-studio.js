import {Box3,Vector3} from 'three';
import {group,dispose} from './kit.js';
import {WEAPON_BY_ID} from '../data.js';
import {preview} from './studio.js';
import {weaponDistance} from './turntable.js';
import {button,bodyText,line,title,grid,el} from './interface.js';
import {gunArt,knifeArt} from './weapon-shapes.js';
import {coatings,finishFor,setFinish,paintFor,ownsWeapon,earnedFinish,displayGun,awardName} from './career.js';

const H=Math.PI/2;
// The detailed models share source geometry with first-person play and VR.
// Dispose their owned materials separately when switching previews.
export function weaponStand(g,v,id){
  const pivot=group(null);
  v.surface.classList.add('weapon-view');
  v.panel.header.classList.add('weapon-heading');
  let current,detailed,rev=0;
  const empty=()=>{
    if(!current)return;
    current.removeFromParent();
    if(detailed)current.userData.dispose();else dispose(current);
    current=null;
  };
  const mount=(o,native)=>{
    empty();current=o;detailed=native;
    o.rotation.y=H;
    if(id==='Knife'&&!native)o.rotation.set(0,0,-H);
    const bounds=new Box3().setFromObject(o),size=bounds.getSize(new Vector3()),center=bounds.getCenter(new Vector3());
    const scale=Math.min(3.5,1.06/size.x,.53/size.y);
    o.scale.multiplyScalar(scale);o.position.copy(center).multiplyScalar(-scale);o.position.y+=.39;
    pivot.add(o);
    const radius=Math.hypot(size.x,size.z)*scale*.5,halfHeight=size.y*scale*.5;
    v.fit=(area,pitch)=>weaponDistance(radius,halfHeight,.39-.447,pitch,area.width,area.height,
      v.note.getBoundingClientRect().bottom-area.y,innerHeight,v.camera.fov);
  };
  v.set(pivot);
  const prior=v.panel.cleanup;
  v.panel.cleanup=()=>{rev++;empty();prior();};
  return async key=>{
    const stamp=++rev,knife=id==='Knife';
    mount(knife?knifeArt(key):gunArt(id,'Iron',false,key),false);
    if(!knife&&(g.opt.power||g.opt.render==='low'))return;
    try{
      const models=await import('../models.js'),packed=g.s.tuning[id]===3;
      if(stamp!==rev)return;
      await models.prepareWeaponArt(id,key,{packed});
      if(stamp!==rev||g.panel!==v.panel)return;
      mount(knife?models.createKnife(key):models.createGun(id,key,{packed}),true);
    }catch{
      if(stamp===rev&&g.panel===v.panel)v.tag('Lightweight preview');
    }
  };
}
export function viewMastery(g,k,back=()=>g.report(3)){
  const s=g.s,owned=ownsWeapon(s,k),kills=s.mastery[k]||0;
  if(k!=='Knife'&&!Object.hasOwn(WEAPON_BY_ID,k))return;
  const v=preview(g,displayGun(k),{focus:.447,range:1.72,pitch:.165,yaw:-.211,back,label:kills+(kills===1?' kill':' kills'),plain:true});
  const p=v.panel,draw=weaponStand(g,v,k);
  const status=bodyText(''),palette=grid(),keys=[];
  let active=finishFor(s,k);
  const apply=button('Apply',()=>{
    if(!setFinish(s,k,active))return;
    g.paintRevision=(g.paintRevision||0)+1;
    g.save();g.sound.play('clank');g.tell(paintFor(active).name+' · '+displayGun(k));
    refresh(false);
  },'primary');
  function refresh(rotate=true){
    const choice=paintFor(active),ready=earnedFinish(s,k,choice),current=finishFor(s,k);
    v.tag(choice.name+(current===active&&owned?' · Fitted':!ready?' · Preview':''));
    status.textContent=!ready?(choice.achievement?awardName(choice.achievement):'Reach '+choice.kills+' kills with '+displayGun(k)):
      !owned?'Prototype kills count. Buy the weapon before fitting a finish.':active===current?'Fitted to your '+displayGun(k):'Ready to fit · Cosmetic only';
    for(const [b,o] of keys)b.classList.toggle('selected',o.key===active);
    apply.textContent=owned&&active===current?'Fitted':ready?'Fit finish':'Locked';
    apply.disabled=!owned||!ready||active===current;
    if(rotate)draw(active);
  }
  for(const o of coatings){
    const b=button(o.name,()=>{active=o.key;refresh();},'paint-choice');
    const c=el('i','fabric');c.style.background='linear-gradient(120deg,'+o.stock+' 55%,'+o.metal+' 56% 74%,'+o.stock+' 75%)';b.prepend(c);
    if(!earnedFinish(s,k,o))b.append(el('small','',o.achievement?'◆':String(o.kills)));
    keys.push([b,o]);palette.append(b);
  }
  p.body.append(status,palette);
  if(k!=='Knife')p.body.append(line(owned?'Tune '+(s.tuning[k]||0):'Not owned',owned?'Use the motel bench or the Foundry to tune.':'Available in the motel or at West End.',null,
    (s.tuning[k]||0)===3?s.branches?.[k]||'Electrical':kills>=40?'Final tune eligible':Math.min(kills,40)+' / 40 kills'));
  p.footer.append(button('Back',()=>g.back()),apply);
  refresh();
}
export function masteryList(g,p){
  const s=g.s,list=['Knife',...Object.keys(WEAPON_BY_ID)];
  const draw=k=>{
    const kills=s.mastery[k]||0,up=coatings.find(o=>o.kills>kills);
    const paint=paintFor(finishFor(s,k)),owned=ownsWeapon(s,k);
    const text=[owned?k==='Knife'?'Issued':'Tune '+(s.tuning[k]||0):'On loan',owned?paint.name:'Keep your progress',up?'Next at '+up.kills:'All kill finishes'].join(' · ');
    return line(displayGun(k),text,()=>viewMastery(g,k),kills+(kills===1?' kill':' kills'));
  };
  const bank=list.filter(k=>!ownsWeapon(s,k)&&(s.mastery[k]||s.lv.discoveries?.prototypes.includes(k)));
  p.body.append(title('Your equipment'),...list.filter(k=>ownsWeapon(s,k)).map(draw));
  if(bank.length)p.body.append(title('Prototypes returned'),...bank.map(draw));
  const extra=Object.entries(s.mastery).filter(([k,n])=>!list.includes(k)&&n>0);
  if(extra.length)p.body.append(title('Other defeats'),...extra.map(([k,n])=>line(k,'',null,n+(n===1?' kill':' kills'))));
}
