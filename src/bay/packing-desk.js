import {group,box,cyl,soft,blob,label,canvasMat,print,bake,dispose} from './kit.js';
import {wood,oak,cream,ink,brass,wine,pine} from './props.js';
import {gunArt,knifeArt} from './weapon-shapes.js';
import {mountHook} from './armory-hooks.js';
import {fieldRules} from './field-rules.js';
import {finishFor,displayGun} from './career.js';
import {caliber,supplyItems,buy,canBuy} from './economy.js';
import {crateContents,fieldManifest,packKit} from './packing.js';
import {button,line,row} from './interface.js';
import {preview} from './studio.js';
import {damp,money} from './math.js';

const X=-3.305,Z=6.136,spacing=.646;
const colors={pistol:'#488f91',shell:'#b2483b',rifle:'#bb7432',heavy:'#88674b',cell:'#27699b'};
const tray='#35484b',liner='#17282e',rim='#aba683',rubber='#212931';
const H=Math.PI/2;

function cartridge(p,x,y,key,n,size){
  const color=colors[key];
  box(p,x,y,0,.124,.158,.237,color);
  box(p,x,y+.074,0,.127,.008,.239,brass);
  box(p,x,y-.041,.12,.103,.018,.004,rubber);
  const fill=n/size;
  box(p,x-.049*(1-fill),y-.041,.124,.098*fill,.011,.005,cream);
  const pieces=key==='heavy'?1:key==='shell'?2:3;
  for(let k=0;k<pieces;k++){
    const u=x+.022*(k-(pieces-1)*.5);
    box(p,u,y+.018,.12,.013,.055,.006,cream);
    box(p,u,y-.011,.12,.016,.01,.007,brass);
  }
}
// Four slots across and two high. A partially spent box keeps a short
// cream gauge. Empty positions stay visibly empty even behind the handle.
function drawer(p){
  const d=group(p);
  for(const side of [-1,1])box(d,side*.303,0,0,.016,.412,.336,rim);
  for(const y of [-.21,0,.21])box(d,0,y,0,.61,.024,.336,tray);
  for(let j=-1;j<=1;j++)box(d,j*.145,0,0,.01,.422,.326,tray);
  box(d,0,0,-.155,.606,.426,.022,liner);
  box(d,0,-.25,0,.613,.091,.363,pine);
  for(const side of [-1,1])box(d,side*.083,-.248,.206,.027,.028,.074,brass);
  box(d,0,-.248,.24,.193,.024,.028,brass);
  return bake(d);
}
function fillDrawer(d,item,from=0,to=item.slots.length){
  const o=group(d);
  for(const [k,n] of item.slots.entries())if(n&&k>=from&&k<to){
    const x=((k%4)-1.5)*.145,y=-.105+Math.floor(k/4)*.21;
    cartridge(o,x,y,item.key,n,item.size);
  }
  return bake(o);
}
export function displayGear(p,kit){
  const {stock,power}=kit;
  const o=group(p,0,1.046,.271);
  for(let i=0;i<2;i++){
    const x=-1.395+i*.226;
    if(stock.aid>i){
      soft(o,x,.078,0,.212,.152,.141,cream);
      box(o,x,.078,.072,.094,.029,.012,wine);box(o,x,.078,.072,.028,.094,.012,wine);
    }
  }
  if(stock.vest){
    soft(o,-.784,.048,0,.42,.091,.239,'#485254');
    soft(o,-.784,.118,0,.396,.052,.204,'#576368');
    for(const x of [-.917,-.648])box(o,x,.069,0,.034,.156,.25,rubber);
  }
  for(let i=0;i<3;i++){
    if(stock.grenade>i){
      const x=.543+i*.16;
      blob(o,x,.065,0,.069,.084,.069,'#75905b',true);
      cyl(o,x,.148,0,.028,.038,rim,7);
      box(o,x+.026,.171,0,.083,.012,.027,ink);
    }
    if(stock[power]>i){
      const x=1.15+i*.133,color=fieldRules[power].color;
      cyl(o,x,.071,0,.037,.135,color,8);
      for(const y of [.019,.143])cyl(o,x,y,0,.04,.035,rim,8);
      box(o,x,.088,.037,.031,.022,.005,cream);
    }
  }
  return bake(o);
}

export function packingDesk(g,w){
  const fixed=group(w.fixed,X,0,Z,Math.PI),root=group(w.dynamic,X,0,Z,Math.PI);
  const owner='kitDesk';
  w.solid(X,1.074,Z,3.382,2.148,1.014,{owner});
  box(fixed,0,1.089,-.321,3.342,2.178,.096,wood);
  box(fixed,0,.177,.048,3.316,.352,.765,pine);
  box(fixed,0,.177,.422,3.294,.058,.021,oak);
  for(const x of [-1.651,1.651]){
    box(fixed,x,.523,.018,.081,1.046,.819,wood);
    box(fixed,x,1.538,-.178,.069,1.172,.368,oak);
  }
  box(fixed,0,.985,.021,3.408,.121,.889,oak);
  box(fixed,0,1.637,-.246,3.284,1.017,.066,'#718786');
  for(let j=0;j<8;j++)box(fixed,0,1.321+j*.091,-.194,3.236,.054,.032,'#91aba8');
  box(fixed,0,2.155,-.193,3.39,.132,.418,wood);
  label(fixed,'LOADOUTS',0,2.157,.019,1.82,.152,cream);
  const dots=[],guns=[{},{}],drawers=[];
  const front=p=>p.z<Z-.48;
  function target(id,x,y,z,width,height,caption,use,sub){
    return w.focus(id,X-x,y,Z-z,caption,use,{r:2.665,size:height*.466,sub,front,owner,
      hitbox:{x:X-x,y,z:Z-z,w:width,h:height,d:.154}});
  }
  let gear,knife,gearKey,rev,paint,kit;
  for(let i=0;i<2;i++){
    const x=i?.869:-.869,slot=guns[i];
    for(const u of [-.112,.112]){
      cyl(fixed,x+u,1.598,-.052,.018,.257,brass,6,1,H);
      box(fixed,x+u,1.626,.076,.028,.083,.023,brass);
    }
    label(fixed,i?'II':'I',x,1.96,-.169,.19,.144,cream,liner);
    slot.hot=target('caseGun'+i,x,1.639,.039,1.31,.679,'Gun '+(i?'II':'I'),()=>g.loadout(i),
      ()=>slot.gun?slot.gun.sight+' · '+(slot.gun.paid+slot.gun.free)+' rounds':'Choose a weapon');
  }
  for(const x of [-.174,.174])box(fixed,x,1.644,-.141,.035,.86,.141,oak);
  box(fixed,0,1.523,-.118,.164,.57,.062,'#553426');
  for(const x of [-.065,.065])box(fixed,x,1.467,-.072,.017,.148,.082,brass);
  label(fixed,'KIT',0,1.96,-.094,.227,.131,cream,liner);
  target('packed',0,1.497,.094,.327,.899,'Pack a loadout',()=>g.loadout(),()=>kit.power+' · '+kit.stock[kit.power]);
  target('caseBelt',0,1.126,.283,3.23,.185,'Field gear',()=>g.loadout(3),
    ()=>kit.stock.aid+' aid · '+kit.stock.grenade+' grenades'+(kit.stock.vest?' · Vest':''));
  const list=crateContents(g.s);
  const strip=canvasMat(1024,56,(ctx,W,h)=>{
    ctx.fillStyle='#24383a';ctx.fillRect(0,0,W,h);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='800 33px Bay, sans-serif';
    for(const [i,o] of list.entries()){
      ctx.fillStyle=cream;ctx.fillText(o.name,(i+.5)*W/5,h*.541,W/5-28);
      ctx.fillStyle=colors[o.key];ctx.fillRect(i*W/5+7,9,9,h-18);
    }
  },{transparent:false,depthWrite:true});
  print(fixed,strip,0,.918,.47,spacing*5,.155);
  for(const [j,item] of list.entries()){
    const x=(j-2)*spacing,d=drawer(root);
    d.position.set(x,.604,.227);
    const cell={item,d};
    cell.hot=target('crate-'+item.key,x,.631,.43,.621,.64,item.name+' crate',
      ()=>openCrate(g,item.key),()=>{
        const a=cell.item;
        return (a.match?a.packed+' ready':a.available+' stored')+(a.match&&a.boxed?' · '+a.boxed+' boxed':'');
      });
    drawers.push(cell);
    dots.push(box(root,x+.28,.917,.475,.023,.044,.018,brass));
  }
  function refresh(){
    if(rev===g.store.rev&&paint===g.paintRevision&&kit)return;
    rev=g.store.rev;paint=g.paintRevision;
    const s=g.s,manifest=fieldManifest(s),rows=crateContents(s,manifest);
    kit=packKit(manifest);
    for(const [j,h] of drawers.entries()){
      const row=rows[j];h.item=row;
      dots[j].visible=row.match;
      if(h.count!==row.ready){
        h.count=row.ready;dispose(h.boxes);h.boxes=fillDrawer(h.d,row);
      }
    }
    for(const [i,h] of guns.entries()){
      const b=h.gun=kit.guns[i],paint=b&&finishFor(s,b.id),key=b&&[b.id,b.sight,paint].join('/');
      if(i===1&&!b)h.hot.title='Gun II · Empty';
      if(h.key===key)continue;
      h.key=key;dispose(h.art);h.art=null;
      if(b){
        h.hot.title=(i?'II · ':'I · ')+displayGun(b.id);
        const gun=h.art=mountHook(gunArt(b.id,b.sight,false,paint));
        gun.position.x+=i?.869:-.869;gun.position.y+=1.632;
        root.add(gun);
      }
    }
    const finish=finishFor(s,'Knife');
    if(!knife||knife.userData.finish!==finish){
      dispose(knife);knife=knifeArt(finish);knife.position.set(0,1.726,-.05);knife.rotation.z=Math.PI;
      root.add(knife);
    }
    const state=[...manifest.stock,kit.power].join('/');
    if(gearKey!==state){gearKey=state;dispose(gear);gear=displayGear(root,kit);}
  }
  refresh();
  const peek=w.peek;
  w.peek=(dt,camera)=>{peek?.(dt,camera);refresh();};
  w.update.push(dt=>{
    refresh();
    for(const h of drawers){
      const goal=g.focus===h.hot ? .308 : .227;
      if(h.d.position.z!==goal)h.d.position.z=Math.abs(h.d.position.z-goal)<.0006?goal:damp(h.d.position.z,goal,17,dt);
    }
  });
}

export function openCrate(g,key){
  const item=supplyItems.find(a=>a.kind==='ammo'&&a.sku===key);
  if(!item)return;
  const s=g.s,initial=crateContents(s).find(a=>a.key===key);
  const v=preview(g,initial.name+' crate',{plain:true,range:1.31,focus:.263,pitch:.281,yaw:-.318,label:money(s.cash)});
  const p=v.panel,model=group(null),rack=drawer(model);
  rack.position.y=.267;v.set(model);
  let boxes,added,previous=0,drop=1,quantity=1;
  const minus=button('−',()=>{quantity=Math.max(1,quantity-1);bill();},'square');
  const plus=button('+',()=>{quantity=Math.min(8,quantity+1);bill();},'square');
  const buyNow=button('',()=>{
    if(g.panel!==p||buyNow.disabled)return;
    const why=buy(s,Array(quantity).fill(item),true);
    if(why){g.tell(why);bill();return;}
    g.save();g.sound.play('coin');g.sound.vibrate(9);
    g.tell('Purchased · '+quantity*initial.size+' rounds',2);
    quantity=1;refresh();
  },'primary');
  minus.setAttribute('aria-label','One fewer box');plus.setAttribute('aria-label','One more box');
  function bill(){
    const why=canBuy(s,item,Array(quantity-1).fill(item),true);
    minus.disabled=quantity<=1;
    plus.disabled=quantity>=8||!!canBuy(s,item,Array(quantity).fill(item),true);
    buyNow.disabled=!!why;
    buyNow.title=buyNow.textContent=why||'Buy '+quantity+(quantity===1?' box':' boxes')+' · '+money(quantity*item.price);
  }
  function refresh(){
    const msg=fieldManifest(s),crate=crateContents(s,msg).find(o=>o.key===key),kit=packKit(msg);
    dispose(boxes);dispose(added);
    boxes=fillDrawer(rack,crate,0,previous);added=fillDrawer(rack,crate,previous);
    previous=crate.slots.filter(Boolean).length;drop=.012;
    p.header.querySelector('.badge').textContent=money(s.cash);
    const matching=kit.guns.filter(a=>caliber(a.id)===key);
    p.body.replaceChildren(line('In stock',crate.size+' per box · '+money(item.price),null,String(crate.available)));
    for(const gun of matching){
      p.body.append(line(displayGun(gun.id),gun.free?gun.paid+' paid · '+gun.free+' emergency':'Packed',null,String(gun.paid+gun.free)));
    }
    if(crate.boxed||!matching.length)p.body.append(line('Left in storage',matching.length?'Beyond eight boxes':'No matching gun',null,String(crate.boxed)));
    p.body.append(row(button('Loadout',()=>g.loadout(Math.max(0,kit.guns.indexOf(matching[0]))),'','bag')));
    v.tag(previous+' / 8 boxes');
    bill();
  }
  v.animate=dt=>{
    drop=Math.min(1,drop+dt*3.3);
    added.position.z=.155*(1-drop)**2;
  };
  p.footer.append(minus,buyNow,plus);
  g.sound.play('drawer');refresh();
}
