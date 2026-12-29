import {MeshBasicMaterial} from 'three';
import {mountHook} from './armory-hooks.js';
import {workroom} from './workrooms.js';
import {tideline} from './tideline.js';
import {chooseField} from './field-lesson.js';
import {fieldDescription} from './field-rules.js';
import {secondTide} from './second-tide.js';
import {installBenches} from './workbench.js';
import {handling,stockStats} from './weapon-notes.js';
import {itemFor,arms,supplyItems,canBuy,buy,stow,priceLine,retailPrice,cartPrice,partsLabels,partValue,craft,recipes,daily,showParts,craftReason,tune,tuneCost,ammoTypes,caliber} from './economy.js';
import {PRODUCTS,product,finishes,additions,shelfStatus} from './catalogue.js';
import {furniture} from './furniture.js';
import {displayGarment,clothes,Person} from './people.js';
import {art,table,seat,plant,lamp,wood,oak,cream,maple,pine,brass,ink,wine} from './props.js';
import {box,soft,cyl,rod,label,blob,lit,group,bake,paint,dispose} from './kit.js';
import {el,row,button,title,bodyText,line,grid,tabs,action} from './interface.js';
import {preview} from './studio.js';
import {furniturePreview,viewButtons} from './furniture-preview.js';
import {clamp,dist,within,money} from './math.js';
import {day,recordCash} from './save.js';
import {place} from './geography.js';
import {takeShelfItem} from './shelf-grid.js';
import {reloadHome} from './home.js';
import {WEAPON_BY_ID} from '../data.js';
import {venueInfo} from './survival-data.js';
import {loadout} from './field-loadout.js';
import {powerOptions} from './kit-state.js';
import {finishFor,paintFor} from './career.js';
import {viewMastery,weaponStand} from './mastery-studio.js';
import {installUnpacking} from './unpack.js';
import {installShelfStock,openDisplay} from './stock.js';
import {supplyPicker} from './supply-picker.js';
import {reserves,refillMaterials} from './salvage.js';
import {counterRows} from './supply-order.js';

const H=Math.PI/2,finishTabs={Walls:'paint',Flooring:'floor',Exterior:'outside'};
export function installShops(g){
  installShelfStock(g);installUnpacking(g);installBenches(g);
  g.cart=[];g.lastShop=null;
  g.gunName=id=>WEAPON_BY_ID[id]?.name||id;
  g.inventory=(index=0)=>inventory(g,index);
  g.catalogue=(shop=false,tab=0)=>catalogue(g,shop,tab);
  g.supply=(direct=false,tab=0)=>supply(g,direct,tab);
  g.loadout=(i=0)=>loadout(g,i);
  g.shop=id=>{
    if(id==='west')return westMenu(g);
    if(id==='hearth')return catalogue(g,true);
    if(id==='fish')return g.tackle();
    if(id==='auto')return g.motors();
    if(id==='arcade')return g.exchange();
    if(id==='cafe')return cafe(g);
    if(['lamp','foundry','tide','second'].includes(id))return crafting(g,id);
    if(id==='pizza')return g.pizzaMenu?.();
  };
  g.inspectWeapon=item=>inspect(g,item,true,()=>g.close());
  g.recipe=r=>inspectRecipe(g,r,()=>g.close(),()=>crafting(g,r.shop));
  g.tune=()=>crafting(g,'foundry',1);
  g.homeChanged=(rebuild=false)=>{
    if(g.net.guest)return;
    if(rebuild)g.net.rebuildTown();
    else{const town=g.travel.spaces.get('town');if(town)reloadHome(g,town);}
    g.net.setup();
  };
  g.systems.push({
    interior(w,l,p){
      if(l.id==='west'){westRoom(g,w,l,p);return true;}
      if(l.id==='hearth'){hearth(g,w,l,p);return true;}
      if(l.id==='tide'){
        tideline(g,w,l,p,{open:tab=>crafting(g,l.id,tab),
          inspect:r=>inspectRecipe(g,r,()=>g.close(),()=>g.close())});
        return true;
      }
      if(l.id==='second'){
        secondTide(g,w,l,p,{open:tab=>crafting(g,l.id,tab),
          inspect:r=>inspectRecipe(g,r,()=>g.close(),()=>g.close())});
        return true;
      }
      return workroom(g,w,l,p);
    },
    tick(){
      if(!g.cart.length||!g.lastShop)return;
      if(g.world.id!=='town'||!within(g.p,place[g.lastShop],.32)){
        g.cart=[];g.lastShop=null;g.tell('Unpaid items returned to the shelf');
      }
    }
  });
}
function invoice(g){
  return g.cart.length+' in bag · '+cartPrice(g.cart);
}
function add(g,shop,item){
  const why=canBuy(g.s,item,g.cart);
  if(why)return g.tell(why);
  g.lastShop=shop;g.cart.push(item);g.sound.play('drawer');g.tell(item.name+' · In bag');g.close();
}
function checkout(g){
  const p=g.open('Checkout',{label:money(g.s.cash)});
  if(!g.cart.length){p.body.append(bodyText('Pick something from the shelves first.'));return;}
  for(const b of counterRows(g.cart)){
    const unit=b.count>1?b.count+' parcels · '+money(b.price)+' each':b.destination;
    p.body.append(line(b.label,unit,null,retailPrice(b.total,b.cores)));
  }
  p.footer.append(button('Undo last',()=>{
    if(g.panel!==p)return;
    g.cart.pop();g.cart.length?checkout(g):g.close();
  }));
  if(atCounter(g)&&['hearth','west'].includes(g.lastShop))p.footer.append(button('Keep shopping',()=>{
    if(g.panel===p&&atCounter(g))g.shop(g.lastShop);
  }));
  p.footer.append(
    button('Pay '+cartPrice(g.cart),()=>{
      if(!g.cart.length||g.panel!==p)return;
      if(!g.lastShop||!atCounter(g)){g.tell('Bring your bag to the counter');return;}
      const reason=buy(g.s,g.cart);if(reason)return g.tell(reason);
      g.cart=[];g.lastShop=null;g.save();g.close();g.sound.play('coin');g.tell('Paid · Open your bag to stow parcels',2.8,'reward');
    },'primary','coin'));
}
function atCounter(g){
  if(g.world.id!=='town')return false;
  const point=g.world.objects.get(g.lastShop+'Desk');return point&&dist(g.p,point)<3.55;
}
function inventory(g,index){
  const s=g.s,p=g.open('Personal bag',{label:s.parcels.length+' / 12'});
  if(g.cart.length){
    p.body.append(line('Unpaid · '+place[g.lastShop].name,invoice(g),atCounter(g)?()=>checkout(g):null,atCounter(g)?'Pay':'At counter'),
      button('Return last item',()=>{g.cart.pop();inventory(g,0);}));
  }
  if(s.parcels.length){
    index=clamp(index,0,s.parcels.length-1);
    const item=s.parcels[index],target={home:'Garage shelf',gun:'Armoury wall',gear:'Supply crate',sight:'Optics shelf',ammo:'Ammo crate'}[item.kind];
    p.body.append(title('Paid parcels'),line(item.name,target,null,(index+1)+' / '+s.parcels.length),
      row(button('Previous',()=>inventory(g,(index+s.parcels.length-1)%s.parcels.length),'','left'),
      button('Stow',()=>{
        if(g.panel!==p)return;
        if(!stow(s,item))return g.tell('That crate is full. Kept in your bag.');
        g.sound.play('drawer');g.save();if(item.kind==='home')g.homeChanged();inventory(g,index);
      },'primary','bag'),button('Next',()=>inventory(g,(index+1)%s.parcels.length),'','right')),
      button('Stow all that fit',()=>{
        if(g.panel!==p)return;
        let refresh=false;
        for(const a of [...s.parcels])if(stow(s,a)&&a.kind==='home')refresh=true;
        g.save();if(refresh)g.homeChanged();inventory(g,0);g.tell(s.parcels.length?'Extra boxes left in your bag':'Delivered to storage');
      }));
  }else if(!g.cart.length)p.body.append(bodyText('No parcels. Your garage has '+s.home.storage.length+' boxes.'));
  p.body.append(title('Materials'));
  materialList(g,p,()=>inventory(g,index));
  p.body.append(line('Arcade tickets','Spend at Pixel Tide',null,String(s.tickets)));
  p.body.append(title('Supply crates'),grid(...Object.entries(s.supply).filter(([k])=>k!=='ammo').map(([k,v])=>line(k,'',null,''+v))),
    ...Object.entries(s.supply.ammo).map(([k,v])=>line(ammoTypes[k].name,'rounds',null,''+v)));
}
function materialList(g,p,refresh){
  const s=g.s,{stored,fit,space}=reserves(s);
  if(Object.keys(stored).length){
    const take=()=>{
      if(g.panel!==p)return;
      if(g.store.blocked||!g.store.checkCurrent())return g.tell('Reopen your household to refill supplies');
      const moved=refillMaterials(s);
      if(!Object.keys(moved).length)return;
      g.save();g.sound.play('drawer');refresh();g.tell('Refilled · '+showParts(moved));
    };
    p.body.append(line('Overflow salvage',space?'Ready to move · '+showParts(fit):'Kept until you have room',
      space?take:null,space?'Refill · '+space:'Full',space?'selected':''));
  }
  p.body.append(grid(...Object.entries(s.parts).map(([k,v])=>line(partsLabels[k],
    stored[k]?stored[k]+' boxed':'',null,String(v)))));
}
function catalogue(g,shop=false,tab=0){
  const items=['Furniture','Décor','Lighting','Walls','Flooring','Exterior','Additions'],category=items[tab],s=g.s;
  const p=g.open(shop?'Hearth & Hem':'Home catalogue',{label:money(s.cash)});
  p.body.append(tabs(items,tab,i=>catalogue(g,shop,i)));
  const back=()=>catalogue(g,shop,tab);
  if(tab<3){
    for(const prod of PRODUCTS.filter(a=>a.price&&a.category===category)){
      const item=itemFor(prod.id);
      const reason=canBuy(s,item,shop?g.cart:[],!shop);
      p.body.append(line(item.name,reason||prod.w.toFixed(2)+' × '+prod.d.toFixed(2)+' m',()=>productPreview(g,item,shop,back),money(item.price)));
    }
  }else if(tab<6){
    const slot=finishTabs[category];
    for(const [k,[name,c,cost]] of Object.entries(finishes[slot])){
      const owned=s.home[slot]===k||s.home.finishes?.includes(slot+':'+k);
      const l=line(name,s.home[slot]===k?'Current finish':owned?'Owned':'Preview in a room',()=>finishPreview(g,slot,k,back),owned?'Use':money(cost));
      l.prepend(el('i','fabric'));l.firstChild.style.background=c;p.body.append(l);
    }
  }else{
    for(const [key,name,cost,desc] of additions){
      const owned=s.home.additions.includes(key);
      p.body.append(line(name,desc,owned?null:()=>g.purchaseAddition(key,back),owned?'Built':money(cost)));
    }
    p.body.append(line('Architect','Plan your own walls or extension',()=>g.builder()));
  }
  if(shop&&g.cart.length)p.footer.append(button(invoice(g),()=>checkout(g),'primary','bag'));
}
function productPreview(g,item,shop,back){
  const p=furniturePreview(g,{kind:item.sku},back,money(item.price)).panel;
  const reason=canBuy(g.s,item,shop?g.cart:[],!shop);
  p.body.append(line('Available funds','',null,money(g.s.cash)),line('Garage shelves','',null,shelfStatus(g.s)),bodyText(reason||(shop?'Bring your bag to the checkout.':'Delivered as a sealed carton to your garage.')));
  p.footer.append(button('Back',()=>g.back()),button(shop?'Bag item':'Buy '+money(item.price),()=>{
    if(g.panel!==p)return;
    if(shop)return add(g,'hearth',item);
    const reason=buy(g.s,[item],true);if(reason)return g.tell(reason);
    g.close();g.save();g.homeChanged();g.sound.play('coin');g.tell(item.name+' delivered to your garage',2,'reward');
  },'primary','bag'));
}
function finishPreview(g,slot,k,back){
  const s=g.s,h=s.home,[name,c,cost]=finishes[slot][k],current=h[slot],price=current===k||h.finishes?.includes(slot+':'+k)?0:cost;
  const v=preview(g,name,{label:money(price),back,plain:true,focus:1.36,range:5.6,pitch:.231});
  const p=v.panel;let before=false;
  function draw(){
    const a=group(null),wall=finishes.paint[h.paint][1],floor=finishes.floor[h.floor][1],color=before?finishes[slot][current][1]:c;
    if(slot==='outside'){
      box(a,0,1.096,0,4.16,2.192,2.756,color);
      for(const q of [-1,1]){
        box(a,q*1.227,1.196,1.401,1.044,.926,.085,cream);box(a,q*1.227,1.209,1.459,.926,.813,.046,pine);
        box(a,0,2.414,q*.722,4.49,.114,1.751,ink,0,0,q*.32);
      }
      box(a,0,.824,1.418,.818,1.647,.119,wine);
    }else{
      box(a,0,1.483,-1.14,4.837,2.937,.12,slot==='paint'?color:wall);
      for(let i=0;i<10;i++)box(a,0,.047,-1.001+i*.297,4.88,.085,.295,paint(slot==='floor'?color:floor,i%2?1.045:.96));
      art(a,0,1.884,-1.066,1.935,.995);seat(a,0,-.351,0,'sofa');plant(a,-1.768,.096,-.459,1.414);lamp(a,1.836,.097,-.47,1.706);
    }
    v.set(bake(a));
  }
  draw();viewButtons(v);
  p.body.append(line('Current finish',finishes[slot][current][0],null,money(s.cash)),button('Before / after',()=>{before=!before;draw();v.tag(before?'Before':'After');}));
  p.footer.append(button(price?'Buy & apply':'Use finish',()=>{
    if(g.panel!==p||!g.spend(price,name))return;
    h.finishes??=[];if(!h.finishes.includes(slot+':'+k))h.finishes.push(slot+':'+k);
    h[slot]=k;g.save();g.close();g.homeChanged(true);g.tell(g.net.guest?'Updated your own house':'Finish applied');
  },'primary'));
}
function crafting(g,id,tab=0){
  const s=g.s,p=g.open(place[id].name,{label:money(s.cash)});
  const list=id==='second'?['Finds','Plans','Sell','Parts']:id==='foundry'?['Refine','Tune','Parts']:id==='tide'?['Powers','Doses','Parts']:['Craft','Parts'];
  p.body.append(tabs(list,tab,i=>crafting(g,id,i)));
  const key=list[tab];
  if(key==='Parts')materialList(g,p,()=>crafting(g,id,tab));
  else if(key==='Tune'){
    for(const gun of s.guns){
      const q=tuneCost(s,gun);
      if(q.rank===3){
        const installed=s.branches?.[gun]||'Electrical';
        p.body.append(line(g.gunName(gun)+' · '+WEAPON_BY_ID[gun].upgradedName,'Masterwork · '+installed,()=>{
          const sub=g.open('Masterwork',{label:g.gunName(gun),back:()=>crafting(g,id,tab)});
          for(const [key,help] of [['Electrical','Stun a chain of nearby targets'],['Cryogenic','Chill and freeze pursuers'],['Incendiary','Ignite enemies and spread fire'],['Explosive','Burst into nearby groups'],['Kinetic','Penetrate armor and retain impact']]){
            sub.body.append(line(key,help,()=>{s.branches??={};s.branches[gun]=key;g.save();g.sound.play('clank');g.back();},installed===key?'Mounted':'Mount'));
          }
        },'Refit'));continue;
      }
      p.body.append(line(g.gunName(gun)+' · '+q.rank+'/3',q.rank===3?'Fully tuned':showParts(q.parts)+' · '+(q.rank===2?'40 kills · ':'')+(s.mastery[gun]||0)+' kills',q.rank===3?null:()=>{
        g.confirm('Tune '+g.gunName(gun)+'?',showParts(q.parts)+' and '+money(q.cost)+' for permanent damage, handling and reload improvements.',()=>{
          const why=tune(s,gun);g.save();crafting(g,id,tab);g.tell(why||'Tuning installed');
        },'Tune',()=>crafting(g,id,tab));
      },money(q.cost)));
    }
  }else if(key==='Powers'){
    for(const [name,desc] of powerOptions){
      p.body.append(line(name,desc+' · '+s.supply[name]+' ready',()=>{if(chooseField(g,name))crafting(g,id,tab);},s.power===name?'Chosen':'Select'));
    }
  }else if(key==='Sell'){
    for(const [k,value] of Object.entries(partValue)){
      p.body.append(line(partsLabels[k],s.parts[k]+' held',!s.parts[k]?null:()=>{
        if(!s.parts[k])return;s.parts[k]--;recordCash(s,value,partsLabels[k]);g.save();crafting(g,id,tab);g.sound.play('coin');
      },'Sell '+money(value)));
    }
    for(const b of s.home.storage.filter(x=>x.sealed)){
      const prod=product[b.kind],price=Math.floor(prod.price*.52);if(!price)continue;
      p.body.append(line(prod.name,'Sealed carton · garage',()=>g.confirm('Sell '+prod.name+'?','Ada offers '+money(price)+' for this sealed item.',()=>{
        if(!b.sealed||!takeShelfItem(s.home,b))return;
        recordCash(s,price,'Second Tide · '+prod.name);g.save();g.homeChanged();crafting(g,id,tab);
      },'Sell',()=>crafting(g,id,tab)),money(price)));
    }
  }else{
    const today=day({time:g.clock()});
    if(key==='Finds')p.body.append(bodyText('Ada’s four finds · Day '+today));
    const offers=key==='Finds'?daily(s,today):recipes.filter(r=>r.shop===id);
    for(const r of offers){
      const reason=r.venue&&!s.plans.includes(r.venue)?'Open an amber case at '+venueInfo[r.venue].name:craftReason(s,r,today);
      const requirements=reason?.startsWith('Missing ')?reason:[showParts(r.parts),reason].filter(Boolean).join(' · ');
      p.body.append(line(r.name,requirements,()=>{
        const back=()=>crafting(g,id,tab);
        inspectRecipe(g,r,back,back);
      },r.cost?money(r.cost):'Craft'));
    }
  }
}
function inspectRecipe(g,r,cancel,after){
  const s=g.s,reason=craftReason(s,r,day({time:g.clock()}));
  const label=money(s.cash);
  const panel=r.home?furniturePreview(g,{kind:r.home},cancel,label,r.name).panel:g.open(r.name,{label,back:cancel});
  panel.body.append(line('Parts needed',Object.entries(r.parts).map(([k,n])=>partsLabels[k]+' '+s.parts[k]+' / '+n).join(' · '),null,money(r.cost)));
  if(r.shop==='tide'){
    const chosen=s.power===r.gear;
    panel.body.append(line(r.gear+' · '+s.supply[r.gear]+' ready',fieldDescription(r.gear),
      chosen?null:()=>{if(g.panel===panel&&chooseField(g,r.gear))inspectRecipe(g,r,cancel,after);},
      chosen?'Chosen':'Choose'));
    panel.body.append(bodyText('Try the practice table by the right wall for free. Take up to three doses of your chosen power through the red door.'));
  }
  if(r.home==='cabinet')panel.body.append(bodyText('For hands-on repair, use the Pixel Tide bench to Ada’s right.'));
  if(reason)panel.body.append(bodyText(reason));
  else if(r.home)panel.body.append(bodyText('Rebuild and send to your garage.'));
  else if(r.out)panel.body.append(bodyText('Make '+showParts(r.out)));
  const make=button('Make',()=>{
    if(g.panel!==panel||make.disabled)return;
    if(g.store.blocked||!g.store.checkCurrent())return g.tell('Reopen your household before crafting');
    const why=craft(s,r,day({time:g.clock()}));
    if(why){g.tell(why,2,'warn');return;}
    make.disabled=true;
    g.sound.play('clank');g.save();if(r.home)g.homeChanged();
    g.tell(r.out?showParts(r.out)+' · Made':r.name+(r.home?' · Garage shelf':' · Made'),2,'reward');after();
  },'primary');
  make.disabled=!!reason;
  panel.footer.append(button('Cancel',()=>g.back()),make);
}
function westMenu(g){
  const p=g.open('West End Outfitters',{label:money(g.s.cash)});
  if(g.cart.length)p.body.append(button('Checkout · '+invoice(g),()=>checkout(g),'primary','bag'));
  p.body.append(line('Fitting room','Clothes, glasses & accessories',()=>g.mirror({store:true})),
    line('Armoury','Permanent weapons & sight mounts',()=>supply(g,false)),
    line('Field kit','First aid, ammunition, grenades & vest',()=>supply(g,false,1)),
    line('Loadout','Pack for the motel',()=>loadout(g)),
    line('Plate Sprint','At the yellow line behind the counter · 12 hits in 30 seconds',()=>g.tell('Walk to the range at the back of the shop.')));
}
function cafe(g){
  const p=g.open('Honey & Rye',{label:money(g.s.cash)});
  for(const [name,price] of [['Honey toast',2],['Iced latte',3],['Citrus soda',2]]){
    p.body.append(line(name,'Enjoy it at a table',()=>{
      if(!g.spend(price,name))return;
      g.save();g.close();const drink=name!=='Honey toast',a=group(g.avatar.rig);
      if(drink){cyl(a,0,.047,0,.066,.211,cream,9,1.25);cyl(a,0,.147,0,.086,.026,pine,9);}else soft(a,0,0,0,.206,.046,.127,maple);
      bake(a);let t=0;
      g.begin({id:'snack',hands:[[0,1.13,.411],[.228,.983,.211]],blockUse:true,hud:()=>({title:drink?'Sip':'Bite',items:[action('alt','Finish','check')]}),
        act(k,phase){if(phase==='down'&&k==='use'){t=.8;g.sound.play('water',.34);return true;}if(k==='alt'&&phase==='down'){g.endActivity();return true;}},
        tick(dt){t=Math.max(0,t-dt);const y=1.123+.29*Math.sin(t/.8*Math.PI);a.position.set(-.149,y,.391);this.hands[0]=[-.162,y,.38];},finish(){dispose(a);}});
    },money(price)));
  }
}
function supply(g,direct=false,tab=0){
  const p=g.open(direct?'Motel supply':'West End supply',{label:money(g.s.cash)});
  p.body.append(tabs(['Weapons','Field gear','Optics','Loadout'],tab,i=>i===3?loadout(g):supply(g,direct,i)));
  const list=tab===0?arms:supplyItems.filter(a=>(a.kind==='sight')===(tab===2));
  for(const a of list){
    const reason=canBuy(g.s,a,direct?[]:g.cart,direct);
    const details=a.weapon?(a.weapon.magazine+' rounds · '+a.weapon.damage+' damage · Level '+a.level):a.kind==='ammo'?(g.s.supply.ammo[a.sku]||0)+' in stock':a.kind==='gear'?g.s.supply[a.sku]+' in stock':'Permanent mount';
    p.body.append(line(a.name,[details,reason].filter(Boolean).join(' · '),()=>inspect(g,a,direct,()=>supply(g,direct,tab)),reason==='Owned'?'Owned':retailPrice(a.price,a.core)));
  }
  if(!direct&&g.cart.length)p.footer.append(button(invoice(g),()=>checkout(g),'primary'));
}
function inspect(g,a,direct,back){
  const view=preview(g,a.name,{back,focus:a.weapon?.447:.12,range:a.weapon?1.72:1.6,pitch:a.weapon?.158:.269,label:retailPrice(a.price,a.core),plain:!!a.weapon});
  if(a.kind==='gear'||a.kind==='ammo'){
    return supplyPicker(g,view,a,direct,items=>{
      const label=a.kind==='ammo'?ammoTypes[a.sku].name+' × '+(items.length*ammoTypes[a.sku].size):
        (items.length>1?items.length+' × ':'')+a.name;
      if(!direct){
        g.lastShop='west';g.cart.push(...items);g.sound.play('drawer');
        g.tell(label+' · In bag');g.close();return;
      }
      const why=buy(g.s,items,true);if(why)return g.tell(why);
      g.sound.play('coin');g.save();g.tell('Stored · '+label);back();
    });
  }
  const p=view.panel,o=group(null);
  if(a.weapon)weaponStand(g,view,a.sku)(finishFor(g.s,a.sku));
  else if(a.kind==='sight'){
    box(o,0,.079,0,.35,.106,.18,ink);cyl(o,0,.186,0,.092,.297,ink,12,1,0,H);cyl(o,-.151,.186,0,.083,.017,pine,12,1,0,H);
  }
  if(!a.weapon)view.set(bake(o));
  const why=()=>canBuy(g.s,a,direct?[]:g.cart,direct);
  const funds=reason=>{
    const balance=money(g.s.cash)+(a.core?' · '+g.s.parts.core+(g.s.parts.core===1?' core':' cores'):'');
    return line('Wallet',reason,null,balance,reason&&reason!=='Owned'?'bad':'');
  };
  const reason=why();
  p.body.append(funds(reason));
  if(a.weapon){
    const w=a.weapon,spec=stockStats(w);
    p.body.append(line('Field notes',handling[w.id],()=>g.pickTrials(w.id,()=>inspect(g,a,direct,back)),'Live test'),line('Mastery',paintFor(finishFor(g.s,a.sku)).name,()=>viewMastery(g,a.sku,()=>inspect(g,a,direct,back)),(g.s.mastery[a.sku]||0)+' kills'),
      line('Magazine',ammoTypes[caliber(w.id)].name,null,String(w.magazine)),
      line('Base damage',spec.damage),line('Firing cycle',spec.fire,null,spec.rate),
      line('Reload','',null,w.reload+' s'),bodyText('Level '+a.level));
  }
  if(a.weapon&&g.s.guns.includes(a.sku))p.footer.append(button('Equip',()=>loadout(g)));
  else if(reason!=='Owned'){
    const purchase=button(direct?'Buy':'Put in bag',()=>{
      if(g.panel!==p)return;
      if(!direct)return add(g,'west',a);
      const fail=buy(g.s,[a],true);if(fail)return g.tell(fail);
      g.sound.play('coin');g.save();g.tell('Stored · '+a.name);back();
    },'primary','bag');
    purchase.disabled=!!reason;p.footer.append(purchase);
    // A shared order or deferred payout may land while inspecting this item.
    let cash=g.s.cash,core=g.s.parts.core,xp=g.s.xp;
    p.tick=()=>{
      if(g.s.cash===cash&&g.s.parts.core===core&&g.s.xp===xp)return;
      cash=g.s.cash;core=g.s.parts.core;xp=g.s.xp;
      const next=why();p.body.firstElementChild.replaceWith(funds(next));purchase.disabled=!!next;
    };
  }
  if(a.weapon&&g.startRange)p.footer.append(button('Try free',()=>{g.close();g.startRange(a.sku);},'','aim'));
}
function till(g,w,l,p,x,z,clerk){
  const X=l.x+l.front*x,Z=l.z+l.front*z;
  const a=table(p,x,z,3.823,1.197,1.036,oak);
  box(a,0,.496,.136,3.55,.959,.891,pine);
  box(a,.799,1.08,0,.661,.136,.431,ink);box(a,.799,1.279,0,.51,.397,.092,ink);box(a,.799,1.309,.054,.414,.207,.024,lit('#b7ebc1'));
  label(a,clerk,0,.597,.59,1.777,.334,cream);
  w.solid(X,.55,Z,3.823,1.12,1.197,{owner:l.id+'Desk'});
  const person=new Person(p,{hair:clerk==='Russ'?2:6,beard:clerk==='Russ'?1:0,dye:2,skin:3},{top:'polo',outer:clerk==='Russ'?'jacket':'',bottom:'jeans'});
  person.root.userData.mobile=true;person.root.position.set(x-.451,0,z-1.16);
  w.update.push(()=>{if(p.visible)person.animate({free:true,t:g.elapsed,headYaw:Math.cos(g.elapsed*.7)*.264});});
  w.focus(l.id+'Desk',X,1.164,Z+l.front*.657,()=>g.cart.length?'Checkout · '+invoice(g):'Talk to '+clerk,()=>g.cart.length?checkout(g):g.shop(l.id),{r:2.8,size:1.1});
}
function hearth(g,w,l,p){
  till(g,w,l,p,0,-4.88,'Finley');
  for(const [i,prod] of PRODUCTS.filter(b=>b.price).entries()){
    const s=i%2?1:-1,cx=s*(l.w/2-2.135),z=-5.8+Math.floor(i/2)*1.876;
    const display=group(p,cx,0,z,-s*H);
    box(display,0,.162,0,1.751,.324,1.469,wood);
    const model=furniture(display,prod.id,0,.329,0);model.scale.setScalar(Math.min(1,1.628/prod.w,1.395/prod.d));
    label(display,prod.name+'  '+money(prod.price),0,.169,.741,1.652,.213,cream,pine);
    const x=l.x+l.front*cx,zz=l.z+l.front*z,key='sample'+i;
    w.solid(x,.716,zz,1.508,1.42,1.768,{owner:key});
    w.focus(key,x-l.front*s*.817,1.075,zz,prod.name,()=>productPreview(g,itemFor(prod.id),true,()=>g.shop('hearth')),
      {size:.632,r:2.609,sub:()=>priceLine(g.s,itemFor(prod.id),g.cart)});
  }
  for(const s of [-1,1]){
    const a=table(p,s*2.64,3.742,1.534,.832,.79);booksOfSamples(a);
    w.solid(l.x+l.front*s*2.64,.464,l.z+3.742*l.front,1.551,.936,.847);
    w.focus('paint'+s,l.x+l.front*s*2.64,.983,l.z+3.742*l.front,'Room finishes',()=>catalogue(g,true,3));
  }
}
function booksOfSamples(a){
  for(let i=0;i<6;i++)box(a,(i-2.5)*.209,.868,0,.18,.124,.497,[cream,wine,brass,pine,maple,ink][i]);
}
function weaponDisplay(parent,gun,x,z){
  const stand=group(parent,x,1.01,z);
  box(stand,0,.019,0,.735,.039,.394,oak);
  box(stand,0,.224,-.103,.731,.401,.051,ink);
  box(stand,0,.415,-.071,.731,.016,.024,brass);
  for(const side of [-1,1]){
    box(stand,side*.086,.221,-.031,.017,.017,.147,brass);
    box(stand,side*.086,.243,.039,.022,.054,.014,brass);
  }
  const display=group(stand,0,.212,0);
  display.scale.setScalar(.619);display.add(mountHook(gun));
}
function westRoom(g,w,l,p){
  till(g,w,l,p,0,1.1,'Russ');
  const frame=group(p,-9.1,0,3.4,H);
  box(frame,0,1.428,0,2.44,2.858,.232,pine);
  box(frame,0,1.447,.135,2.25,2.592,.118,brass);
  const pane=box(frame,0,1.447,.205,2.166,2.508,.016,new MeshBasicMaterial({color:0x9dbbc6}));
  w.fittingMirror={x:l.x-8.887,z:l.z+3.4,pane};
  for(const i of [-1,1]){
    for(const h of [.461,1.1,1.746,2.386])blob(frame,i*1.163,h,.155,.057,.068,.046,lit('#fff0b7'));
  }
  const rug=group(p,-8.08,.001,3.388);
  box(rug,0,.003,0,1.462,.007,2.192,pine);
  for(const side of [-1,1]){
    box(rug,side*.661,.008,0,.029,.003,2.077,brass);
    box(rug,0,.008,side*1.026,1.314,.003,.029,brass);
    for(let j=0;j<7;j++)box(rug,side*.583,.009,(j-3)*.275,.071,.003,.071,cream,Math.PI/4);
  }
  label(frame,'FITTING',0,2.903,.155,2.5,.331,cream,pine);
  w.solid(l.x-9.1,1.37,l.z+3.4,.385,2.78,2.53,{owner:'fit'});
  w.focus('fit',l.x-8.83,1.404,l.z+3.392,'Fitting room',()=>g.mirror({store:true}),{size:.819});
  const hanging=clothes.filter(a=>['outer','top','bottom'].includes(a.slot));
  const dressing=clothes.filter(a=>!hanging.includes(a));
  function tryClothes(item,x,y,z,size){
    w.focus('try'+item.id,l.x+x,y+.052,l.z+z,'Try '+item.name,()=>g.mirror({store:true,item:item.id}),
      {size,occlusion:.433,r:2.021,cone:.156,sub:()=>g.s.closet.includes(item.id)?'Owned':
        money(item.price)+(g.s.cash<item.price?' · Need '+money(item.price-g.s.cash)+' more':'')});
  }
  for(const s of [-1,1]){
    const rowZ=2.671+s*2.145;
    const rack=group(p,-5.802,0,rowZ);
    for(const j of [-1,1]){box(rack,2.026*j,.931,0,.082,1.89,.079,ink);box(rack,2.026*j,.078,0,.126,.086,.834,ink);}
    box(rack,0,1.887,0,4.112,.083,.078,brass);
    w.solid(l.x-5.802,.871,l.z+2.671+s*2.145,4.097,1.735,.543);
    for(let i=0;i<7;i++){
      const item=hanging[(s>0?7:0)+i];
      const x=(i-3)*.553,holder=group(rack,x,1.329,0,-.867);
      rod(holder,[0,.569,0],[0,.399,0],.014,brass);rod(holder,[-.224,.243,0],[0,.426,0],.022,oak);rod(holder,[0,.426,0],[.224,.243,0],.022,oak);
      displayGarment(holder,item);
      tryClothes(item,-5.802+x,item.slot==='bottom'?1.228:1.329,rowZ,.22);
    }
  }
  table(p,-5.802,8.155,6.276,.884,.911,wood);
  w.solid(l.x-5.802,.479,l.z+8.155,6.276,.957,.884);
  for(const [i,item] of dressing.entries()){
    const x=-5.802+(i-3)*.866;
    const holder=group(p,x,.918,8.135,Math.PI);
    const riser=item.slot==='shoes'?.117:.235;
    box(holder,0,riser/2,0,.683,riser,.517,pine);
    const a=displayGarment(holder,item);
    a.position.y=riser+(item.slot==='shoes'?0:.089);
    if(item.slot==='wrist')a.rotation.y=-Math.PI/2;
    if(item.slot==='face')a.rotation.x=-.208;
    label(holder,item.name,0,.07,.264,.653,.107,cream,pine);
    tryClothes(item,x,.921+riser+.08,8.135,.194);
  }
  for(const s of [-1,1]){
    const z=2.87+s*2.271;table(p,6.76,z,5.69,1.038,1.009);
    const counter=w.solid(l.x+6.76,.532,l.z+z,5.69,1.064,1.038);
    const rack=s<0?openDisplay(g,w,p,counter,.052):null;
    const samples=s>0?arms.slice(0,7):supplyItems.slice(0,8);
    samples.forEach((a,i)=>{
      const x=s>0?4.398+i*.794:6.76+(i-3.5)*.686;
      if(s>0&&g.gunArt)weaponDisplay(p,g.gunArt(a.sku),x,z);
      label(p,a.name,x,.846,z+.529,s>0?.762:.659,.154,cream,pine);
      const hot=w.focus('inspect'+s+i,l.x+x,1.227,l.z+z+.158,a.name,()=>inspect(g,a,false,()=>westMenu(g)),{size:.209,occlusion:s>0?.53:.092,r:2.134,sub:()=>priceLine(g.s,a,g.cart)});
      rack?.(l.x+x,l.z+z,a,hot);
    });
  }
  g.rangeRoom?.(w,p,l);
}
