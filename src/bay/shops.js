import {itemFor,arms,supplyItems,canBuy,buy,receiveItem,partsLabels,partValue,craft,recipes,daily,showParts,craftReason,tune,tuneCost,ammoTypes,caliber} from './economy.js';
import {PRODUCTS,product,finishes,additions} from './catalogue.js';
import {furniture} from './furniture.js';
import {displayGarment,clothes,Person} from './people.js';
import {art,table,seat,plant,lamp,crate,shelf,wood,oak,cream,maple,pine,brass,ink,wine} from './props.js';
import {box,soft,cyl,rod,label,blob,ring,lit,group,bake,paint,shadow,dispose} from './kit.js';
import {el,row,button,title,bodyText,line,grid,tabs,action,slider} from './interface.js';
import {preview,swatches} from './studio.js';
import {clamp,dist,within,money,id,esc,clone,offset} from './math.js';
import {day,recordCash,level} from './save.js';
import {place} from './geography.js';
import {reloadHome} from './home.js';
import {validateLayout} from './plan.js';
import {WEAPON_BY_ID} from '../data.js';

const H=Math.PI/2,finishTabs={Walls:'paint',Flooring:'floor',Exterior:'outside'};
export function installShops(g){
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
  g.inspectWeapon=item=>inspect(g,item,true,()=>g.supply(true));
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
      return false;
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
  const value=g.cart.reduce((a,b)=>a+b.price,0);
  return g.cart.length+' in bag · '+money(value);
}
function add(g,shop,item){
  const why=canBuy(g.s,item,g.cart);
  if(why)return g.tell(why);
  g.lastShop=shop;g.cart.push(item);g.sound.play('drawer');g.tell(item.name+' · In bag');g.close();
}
function checkout(g){
  const p=g.open('Checkout',{label:money(g.s.cash)});
  if(!g.cart.length){p.body.append(bodyText('Pick something from the shelves first.'));return;}
  for(const b of g.cart)p.body.append(line(b.name,b.kind==='home'?'Garage':'Armoury',null,money(b.price)));
  p.footer.append(button('Undo last',()=>{g.cart.pop();g.cart.length?checkout(g):g.close();}),
    button('Pay '+money(g.cart.reduce((a,b)=>a+b.price,0)),()=>{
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
        if(!receiveItem(s,item))return g.tell('That crate is full. Kept in your bag.');
        s.parcels.splice(index,1);g.sound.play('drawer');g.save();g.homeChanged();inventory(g,index);
      },'primary','bag'),button('Next',()=>inventory(g,(index+1)%s.parcels.length),'','right')),
      button('Stow all that fit',()=>{
        s.parcels=s.parcels.filter(a=>!receiveItem(s,a));g.save();g.homeChanged();inventory(g,0);g.tell(s.parcels.length?'Extra boxes left in your bag':'Delivered to storage');
      }));
  }else if(!g.cart.length)p.body.append(bodyText('No parcels. Your garage has '+s.home.storage.length+' boxes.'));
  p.body.append(title('Materials'),materialList(s),line('Arcade tickets','Spend at Pixel Tide',null,String(s.tickets)));
  if(s.lv.salvage.length)p.body.append(line('Overflow salvage','Kept separately until there is room',()=>{
    for(const b of s.lv.salvage){const q=Math.min(99-s.parts[b.kind],b.amount);b.amount-=q;s.parts[b.kind]+=q;}
    s.lv.salvage=s.lv.salvage.filter(b=>b.amount>0);g.save();inventory(g,0);
  },'Stow'));
  p.body.append(title('Supply crates'),grid(...Object.entries(s.supply).filter(([k])=>k!=='ammo').map(([k,v])=>line(k,'',null,''+v))),
    ...Object.entries(s.supply.ammo).map(([k,v])=>line(ammoTypes[k].name,'rounds',null,''+v)));
}
function materialList(s){return grid(...Object.entries(s.parts).map(([k,v])=>line(partsLabels[k],'',null,String(v))));}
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
function viewButtons(v,fn){
  const buttons=['Daylight','Evening','My home'].map((label,i)=>button(label,()=>{
    v.mode(i);buttons.forEach((b,j)=>b.classList.toggle('selected',j===i));fn?.();
  },i===0?'selected':''));
  v.buttons.append(...buttons);
}
function productPreview(g,item,shop,back){
  const prod=product[item.sku],v=preview(g,prod.name,{label:money(item.price),back,focus:prod.h*.46,range:Math.max(2.36,prod.w*1.715,prod.h*2.21),pitch:prod.type==='rug'?.82:.168,plain:true});
  const p=v.panel;
  v.set(bake(furniture(null,item.sku)));v.tag(prod.w.toFixed(2)+' × '+prod.d.toFixed(2)+' m');viewButtons(v);
  const reason=canBuy(g.s,item,shop?g.cart:[],!shop);
  p.body.append(line('Available funds','',null,money(g.s.cash)),line('Garage shelves','',null,g.s.home.storage.length+' / 48'),bodyText(reason||(shop?'Bring your bag to the checkout.':'Delivered as a sealed carton to your garage.')));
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
  if(key==='Parts')p.body.append(materialList(s));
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
    for(const [name,desc] of [['Overdrive','Free firing for 12 seconds'],['Cold front','Freeze nearby pursuers'],['Live wire','Discharge an electrical pulse']]){
      p.body.append(line(name,desc+' · '+s.supply[name]+' ready',()=>{s.power=name;g.save();crafting(g,id,tab);},s.power===name?'Chosen':'Select'));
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
        const i=s.home.storage.findIndex(a=>a.id===b.id);if(i<0)return;
        s.home.storage.splice(i,1);recordCash(s,price,'Second Tide · '+prod.name);g.save();g.homeChanged();crafting(g,id,tab);
      },'Sell',()=>crafting(g,id,tab)),money(price)));
    }
  }else{
    if(key==='Finds')p.body.append(bodyText('Ada’s four finds · Day '+day(s)));
    const offers=key==='Finds'?daily(s):recipes.filter(r=>r.shop===id);
    for(const r of offers){
      const reason=craftReason(s,r);
      p.body.append(line(r.name,[showParts(r.parts),reason].filter(Boolean).join(' · '),()=>{
        const cancel=()=>crafting(g,id,tab);
        const commit=()=>{
          const why=craft(s,r);if(why){g.tell(why,2,'warn');return;}
          g.sound.play('clank');g.save();if(r.home)g.homeChanged();
          g.tell(r.name+(r.home?' · Garage shelf':' · Made'),2,'reward');crafting(g,id,tab);
        };
        if(r.home){
          const v=preview(g,r.name,{back:cancel,focus:product[r.home].h*.479,range:Math.max(3,product[r.home].h*2.25),pitch:.27});
          v.set(bake(furniture(null,r.home)));v.panel.body.append(bodyText(showParts(r.parts)+' · '+money(r.cost)),bodyText(reason||'Rebuild and send to your garage.'));
          v.panel.footer.append(button('Cancel',()=>g.back()),button('Make',commit,'primary'));
        }else g.confirm(r.name,showParts(r.parts)+' · '+money(r.cost),commit,'Make',cancel);
      },r.cost?money(r.cost):'Craft'));
    }
  }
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
    const details=a.weapon?(a.weapon.magazine+' rounds · '+a.weapon.damage+' damage · Level '+a.level):a.kind==='ammo'?(g.s.supply.ammo[a.sku]||0)+' in stock':a.kind==='gear'?g.s.supply[a.sku]+' packed':'Permanent mount';
    p.body.append(line(a.name,[details,reason].filter(Boolean).join(' · '),()=>inspect(g,a,direct,()=>supply(g,direct,tab)),reason==='Owned'?'Owned':money(a.price)));
  }
  if(!direct&&g.cart.length)p.footer.append(button(invoice(g),()=>checkout(g),'primary'));
}
function inspect(g,a,direct,back){
  const view=preview(g,a.name,{back,focus:.12,range:a.weapon?1.38:1.6,pitch:.269,label:money(a.price)});
  const p=view.panel,o=group(null);
  if(a.weapon){const gun=g.gunArt(a.sku);gun.position.set(0,.121,0);gun.rotation.y=H;o.add(gun);}
  else if(a.kind==='sight'){
    box(o,0,.079,0,.35,.106,.18,ink);cyl(o,0,.186,0,.092,.297,ink,12,1,0,H);cyl(o,-.151,.186,0,.083,.017,pine,12,1,0,H);
  }else if(a.sku==='grenade'){blob(o,0,.123,0,.091,.131,.091,pine);box(o,0,.262,0,.123,.063,.041,ink);}
  else{crate(o,0,0,0,.64);box(o,0,.161,.174,.306,.168,.016,a.sku==='aid'?wine:pine);label(o,a.name,0,.168,.186,.29,.1,cream);}
  view.set(bake(o));const reason=canBuy(g.s,a,direct?[]:g.cart,direct);
  p.body.append(line('Available','',null,money(g.s.cash)));
  if(a.weapon){
    const w=a.weapon;
    p.body.append(line('Magazine',ammoTypes[caliber(w.id)].name,null,String(w.magazine)),
      line('Firing cycle',w.automatic?'Automatic':w.burst>1?'Burst':'Single',null,Math.round(60/w.interval)+' rpm'),
      line('Reload','',null,w.reload+' s'),bodyText('Level '+a.level+(a.core?' · '+a.core+' core':'')));
  }
  if(reason)p.body.append(bodyText(reason));
  if(a.weapon&&g.s.guns.includes(a.sku))p.footer.append(button('Equip',()=>loadout(g)));
  else if(reason!=='Owned')p.footer.append(button(direct?'Buy':'Put in bag',()=>{
    if(g.panel!==p)return;
    if(!direct)return add(g,'west',a);
    const why=buy(g.s,[a],true);if(why)return g.tell(why);
    g.sound.play('coin');g.save();g.tell('Stored · '+a.name);back();
  },'primary','bag'));
  if(a.weapon&&g.startRange)p.footer.append(button('Try free',()=>{g.close();g.startRange(a.sku);},'','aim'));
}
function loadout(g,slot=0){
  const s=g.s,p=g.open('Pack a loadout',{label:'Service knife included'});
  p.body.append(tabs(['Gun I','Gun II','Presets'],slot,i=>loadout(g,i)));
  if(slot<2){
    const gun=s.loadout[slot];
    p.body.append(title('Select weapon'));
    if(slot===1&&gun)p.body.append(line('Leave slot empty','',()=>{s.loadout.length=1;g.save();loadout(g,1);}));
    for(const key of s.guns){
      p.body.append(line(g.gunName(key),ammoTypes[caliber(key)].name+' · Tune '+(s.tuning[key]||0),()=>{
        if(s.loadout[1-slot]===key){
          if(s.loadout[slot])s.loadout.reverse();else return g.tell('Already in the other slot');
        }else s.loadout[slot]=key;
        g.save();loadout(g,slot);
      },key===gun?'Equipped':key===s.loadout[1-slot]?'Other slot':'Equip',key===gun?'selected':''));
    }
    if(gun)p.body.append(title('Sight'),row(...s.lenses.map(k=>button(k,()=>{s.sights[gun]=k;g.save();loadout(g,slot);},(s.sights[gun]||'Iron')===k?'selected':''))));
  }else{
    for(let i=0;i<4;i++){
      const saved=s.presets[i];
      if(saved)p.body.append(line('Kit '+(i+1),saved.guns.map(g.gunName).join(' & ')+' · '+saved.power,()=>{
        s.loadout=[...saved.guns];s.power=saved.power;s.sights={...saved.sights};g.save();loadout(g,0);
      },'Equip'));
      p.body.append(button((saved?'Replace':'Save')+' kit '+(i+1),()=>{s.presets[i]={guns:[...s.loadout],power:s.power,sights:{...s.sights}};g.save();loadout(g,2);}));
    }
  }
  p.footer.append(button('Done',()=>g.close(),'primary','check'));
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
  w.update.push(()=>{if(p.visible)person.animate({t:g.elapsed,headYaw:Math.cos(g.elapsed*.7)*.264});});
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
      {size:.632,r:2.609,sub:()=>canBuy(g.s,itemFor(prod.id),g.cart)||money(prod.price)});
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
function westRoom(g,w,l,p){
  till(g,w,l,p,0,1.1,'Russ');
  const frame=group(p,-9.1,0,3.4,H);
  box(frame,0,1.428,0,2.44,2.858,.232,pine);
  box(frame,0,1.447,.135,2.25,2.592,.118,'#9dbbc6');
  label(frame,'FITTING',0,2.903,.155,2.5,.331,cream,pine);
  w.solid(l.x-9.1,1.37,l.z+3.4,.385,2.78,2.53,{owner:'fit'});
  w.focus('fit',l.x-8.83,1.404,l.z+3.392,'Fitting room',()=>g.mirror({store:true}),{size:.819});
  for(const s of [-1,1]){
    const rack=group(p,-5.802,0,2.671+s*2.145);
    for(const j of [-1,1]){box(rack,2.026*j,.931,0,.082,1.89,.079,ink);box(rack,2.026*j,.078,0,.126,.086,.834,ink);}
    box(rack,0,1.887,0,4.112,.083,.078,brass);
    w.solid(l.x-5.802,.871,l.z+2.671+s*2.145,4.097,1.735,.543);
    for(let i=0;i<6;i++){
      const item=clothes.filter(a=>['outer','top','bottom'].includes(a.slot))[(s>0?6:0)+i];
      const x=(i-2.5)*.634,holder=group(rack,x,1.329,0,-.431);
      rod(holder,[0,.569,0],[0,.399,0],.014,brass);rod(holder,[-.224,.243,0],[0,.426,0],.022,oak);rod(holder,[0,.426,0],[.224,.243,0],.022,oak);
      displayGarment(holder,item);
      w.focus('try'+item.id,l.x-5.802+x,1.389,l.z+2.671+s*2.145,'Try '+item.name,()=>g.mirror({store:true,item:item.id}),{size:.226,occlusion:.433,r:2.001,sub:()=>g.s.closet.includes(item.id)?'Owned':money(item.price)});
    }
  }
  for(const s of [-1,1]){
    const z=2.87+s*2.271;table(p,6.76,z,5.69,1.038,1.009);
    w.solid(l.x+6.76,.626,l.z+z,5.739,1.25,1.022);
    const samples=s>0?arms.slice(0,7):supplyItems.slice(0,7);
    samples.forEach((a,i)=>{
      const x=4.398+i*.794;
      if(s<0){const box=group(w.dynamic,l.x+x,1.05,l.z+z);crate(box,0,0,0,.78);bake(box);looseStock(g,w,box);}
      else if(g.gunArt){const model=g.gunArt(a.sku);model.position.set(x,1.217,z);model.rotation.y=H;model.scale.setScalar(.672);p.add(model);}
      label(p,a.name,x,.744,z+.529,.762,.171,cream,pine);
      w.focus('inspect'+s+i,l.x+x,1.227,l.z+z+.158,a.name,()=>inspect(g,a,false,()=>westMenu(g)),{size:.213,occlusion:.53,r:2.134,sub:()=>canBuy(g.s,a,g.cart)||money(a.price)});
    });
  }
  g.rangeRoom?.(w,p,l);
}
function looseStock(g,w,box){
  const rest=box.position.clone(),v={x:0,z:0};let t=0;
  w.update.push(dt=>{
    if(dist(g.p,rest)>12&&t<=0)return;
    if(!t&&dist(g.p,rest)<1.019&&Math.hypot(g.p.vx,g.p.vz)>2.767){v.x=g.p.vx*.26;v.z=g.p.vz*.26;t=10;}
    if(!t)return;
    t=Math.max(0,t-dt);box.position.x+=v.x*dt;box.position.z+=v.z*dt;v.x*=.96;v.z*=.96;
    box.rotation.z=Math.sin(t*12)*Math.max(0,t-9.3)*.37;
    if(!t)box.position.copy(rest);
  });
}
