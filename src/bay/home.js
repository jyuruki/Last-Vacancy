import * as T from 'three';
import {group,box,rod,cyl,soft,ring,blob,label,lit,bake,paint,dispose} from './kit.js';
import {table,seat,plant,lamp,art,books,shelf,rug,bed,computer,crate,wood,oak,maple,pine,ink,cream,bone,brass,wine} from './props.js';
import {placedValid,validateLayout,itemRect,moveSet,doorZones} from './plan.js';
import {installLayer} from './house-layer.js';
import {collectRepairs} from './construction.js';
import {houseShell} from './house-shell.js';
import {product,boxSize} from './catalogue.js';
import {furniture} from './furniture.js';
import {tankFor} from './fish-data.js';
import {clamp,offset,dist,within,wrap,mix} from './math.js';
import {action,button,bodyText,line} from './interface.js';
const H=Math.PI/2;
const shelfCell=i=>({x:7.66,y:.23+Math.floor(i/8)*.397,z:-5.001+(i%8)*.748});
const owner=g=>!g.net?.guest;
export function house(g,w){return installLayer(g,w,drawHouse);}
export function drawHouse(g,w){
  const h=g.homeData(),a=group(w.fixed),plan=houseShell(g,w,h,a),upper=plan.upper;
  for(const d of plan.doors){
    const odd=d.id==='impossible',entry=d.id==='front';
    w.door(d.id,d.x,d.y||.04,d.z,d.dir,{name:d.name,width:d.w,height:d.h||2.4,
      color:odd?'#30273c':entry?'#bb5638':'#467469',trim:odd?'#583f42':cream,
      portal:odd?'foyer':null,exit:odd?{x:0,y:0,z:5.43,dir:0}:null,reach:odd?2.68:2.45});
  }
  for(const b of plan.fixtures)if(b.id!=='stairs')w.solid(b.x,b.y,b.z,b.w,b.h,b.d,{owner:b.id});
  const room=group(a,0,.04,0);
  bed(room,-4.54,-4.43);rug(room,-4.12,-2.01,3.412,1.746,'#406d76');
  table(room,-6.23,-4.88,.88,.79,.76);lamp(room,-6.421,.76,-4.965,.74);
  box(room,-6.12,.78,-4.69,.318,.04,.253,cream,.1);box(room,-6.13,.802,-4.694,.202,.008,.042,pine,.1);
  w.focus('report',-6.12,.911,-4.555,'Bedside report',()=>g.report(),{r:2.3});
  const dresser=group(room,-2.26,0,-5.46);
  box(dresser,0,.51,0,1.702,.986,.692,wood);
  for(let i=0;i<3;i++)for(const s of [-1,1]){
    box(dresser,s*.407,.239+i*.289,.334,.778,.263,.078,oak);
    blob(dresser,s*.407,.246+i*.289,.396,.047,.044,.027,brass);
  }
  box(dresser,0,1.017,0,1.766,.093,.731,maple);plant(dresser,-.463,1.062,-.044,.529,pine);books(dresser,.122,1.069,.103,6);
  const closet=group(room,-6.544,0,-1.1,H);
  box(closet,0,1.143,0,1.53,2.27,.68,wood);
  for(const s of [-1,1]){
    box(closet,s*.376,1.14,.34,.721,2.151,.106,oak);box(closet,s*.376,1.243,.403,.549,1.767,.031,wood);
    rod(closet,[.086*s,.967,.46],[.086*s,1.231,.46],.023,brass);
  }
  w.focus('wardrobe',-6.01,1.239,-1.128,'Wardrobe',()=>g.mirror({tab:2}));
  const mirror=group(room,-4.47,0,-.154,Math.PI);
  soft(mirror,0,1.176,0,1.16,2.18,.085,brass);soft(mirror,0,1.18,.047,1.067,2.095,.039,ink);
  const mirrorMat=new T.MeshBasicMaterial({color:0xbbd7d9});
  w.mirror=box(mirror,0,1.18,.073,1.014,2.041,.016,mirrorMat);
  w.mirrorLocation={x:-4.47,y:1.22,z:-.244};
  art(room,-2.374,1.711,-.121,1.28,.9,Math.PI,1);
  w.focus('mirror',-4.47,1.21,-.294,'Mirror',()=>g.mirror(),{size:.77,r:2.55});
  const desk=table(room,-2.401,.527,2.06,.84,.79);computer(desk,0,.79,-.087);
  plant(desk,-.78,.79,.037,.37,cream);books(desk,.646,.79,-.131,4);
  art(room,-2.679,2.168,.108,1.733,.926,0,0);
  w.focus('desk',-2.41,1.25,.914,'House computer',()=>g.computer(),{r:2.79,occlusion:.51});
  seat(room,-2.495,1.58,Math.PI,'chair','#855443');
  w.focus('stool',-2.49,.62,1.58,'Sit at desk',()=>g.sit('stool',-2.495,.04,1.57,0),{size:.315,bias:.22});
  shelf(room,-6.582,2.11,2.11,2.306,H);
  const hall=table(room,1.976,5.59,1.381,.55,.812);furniture(hall,'radio',0,.811,0,Math.PI);
  plant(hall,.478,.81,0,.29,cream);label(room,'B A Y   F M',1.98,1.236,5.349,.92,.117,ink,cream,Math.PI);
  w.focus('radio',1.98,1.06,5.438,'Party radio',()=>g.radio(),{r:2.418,size:.52});
  seat(room,4.19,.05,0,'sofa','#356769');rug(room,4.267,1.4,3.427,2.612);
  const coffee=table(room,4.28,1.63,1.54,.742,.51);plant(coffee,.411,.51,0,.363,cream);box(coffee,-.328,.529,0,.298,.041,.364,ink,-.24);
  lamp(room,upper?-3.811:5.87,0,upper?5.435:.13,1.68);art(room,upper?3.89:4.849,1.926,-1.805,upper?1.972:2.432,1.304,0,2);
  w.focus('couch',4.18,.708,.289,'Sit on sofa',()=>g.sit('couch',4.18,.04,.169,Math.PI),{size:.73});
  const sink=plan.fixtures.find(b=>b.id==='sink');
  const kitchen=group(room,sink.x,0,sink.z,sink.z>-4?Math.PI:0);kitchen.scale.x=sink.w/4.527;box(kitchen,0,.52,0,4.53,1.04,.86,pine);box(kitchen,0,1.04,0,4.601,.076,.936,bone);
  for(let i=0;i<6;i++){
    box(kitchen,-1.88+i*.753,.516,.456,.696,.91,.058,paint(pine,1.28));
    box(kitchen,-1.88+i*.753,.834,.51,.31,.034,.036,brass);
  }
  soft(kitchen,0,1.082,0,1.022,.038,.56,'#829da2');rod(kitchen,[0,1.09,-.32],[0,1.42,-.32],.029,ink);rod(kitchen,[0,1.42,-.32],[0,1.42,-.031],.028,ink);
  plant(kitchen,1.56,1.078,0,.59);cyl(kitchen,-1.56,1.103,0,.31,.052,wood,14);
  for(let i=0;i<6;i++)blob(kitchen,-1.56+.166*Math.cos(i),1.186,.165*Math.sin(i),.086,.094,.086,i%2?wine:'#f4ad47',true);
  for(const x of [-1.421,1.421]){
    box(room,x,1.943,5.857,.141,.463,.14,brass);box(room,x,1.934,5.764,.113,.313,.078,lit('#ffda91'));
  }
  rug(room,0,4.62,1.928,1.32,pine);
  label(room,'17',1.385,1.564,6.18,.483,.439,cream,pine);
  for(let j=0;j<4;j++)box(room,0,.019,6.462+j*.747,2.221,.031,.677,'#dfc8a3');
  for(const x of [-1.868,1.868])plant(room,x,0,6.548,1.094,oak);
  // The Impossible Door has an inlaid crescent and a dark threshold on the room side.
  const odd= w.doors.find(d=>d.id==='impossible');
  ring(odd.leaf,0,1.636,.107,.218,.024,lit('#eebb6f'),0);
  for(let i=0;i<4;i++)box(odd.leaf,0,1.636,.113,.054,.312,.024,brass,0,i*Math.PI/4);
  ring(room,0,2.865,-5.899,.106,.018,brass,0);
  setupGarage(g,w,room);extras(g,w,room,h);reloadHome(g,w);
}
function setupGarage(g,w,a){
  const b=group(a,7.544,0,-2.16,H);
  box(b,0,1.327,-.339,6.516,2.646,.086,'#3f5a60');
  for(let i=0;i<7;i++)box(b,0,.16+i*.397,0,6.44,.072,.803,oak);
  for(const s of [-1,1])box(b,s*3.189,1.324,0,.082,2.646,.826,ink);
  label(b,'P A R C E L S',0,2.817,.16,2.36,.273,cream,ink);
  shelf(a,14.369,-3.689,3.52,2.218,-H,false);
  for(let i=0;i<6;i++)cyl(a,14.222,.345+i*.347,-4.317,.273,.247,ink,14);
  label(a,'MOTOR  HOUSE',14.599,2.614,2.59,2.925,.423,ink,bone,-H);
  box(a,14.422,.899,2.594,.634,1.794,1.082,pine);
  box(a,14.094,1.231,2.594,.041,.637,.816,lit('#9cd3c1'));
  w.focus('keyRack',13.994,1.279,2.594,'Garage keys',()=>g.motors?.(true));
  for(const z of [-4.75,-3.36,-1.9,-.433,.96]){
    w.focus('store'+z,8.046,1.14,z,()=>owner(g)?'Parcel shelf':'Garage shelves',()=>shelves(g),{r:2.34,size:.66,owner:'bays',bias:.116});
  }
  for(const s of [-1,1])box(a,10.9+s*2.916,1.309,5.901,.112,2.625,.255,ink);
  for(const i of [-1,1])box(a,10.9+i*2.056,.01,-.221,.08,.027,8.06,'#f2c665');
  const leaf=group(w.dynamic,10.9,.04,6),sections=[];
  for(const side of [-1,1]){
    const x=10.9+side*2.893;
    box(a,x,2.714,4.368,.066,.068,2.73,ink);
    rod(a,[x,2.237,6],[x,2.716,5.721],.052,ink);
  }
  for(let i=0;i<8;i++){
    const panel=group(leaf,0,.163+i*.324,0);
    box(panel,0,0,0,5.74,.318,.112,'#546f72');
    for(const s of [-1,1])box(panel,0,0,.058*s,5.62,.243,.027,'#71908e');
    if(i===6)for(let j=-2;j<=2;j++)box(panel,j*1.079,0,0,.91,.191,.162,'#172f3a');
    sections.push(bake(panel));
  }
  const block=w.solid(10.9,1.34,6,5.731,2.59,.174,{owner:'garageGate'});
  w.solid(10.91,3.171,0,7.818,.127,12.05,{owner:'garageCeiling'});
  const state=w.garage={open:false,amount:0};
  w.focus('garageGate',10.9,1.219,6,()=>state.open?'Close garage':'Open garage',()=>{
    if(!owner(g))return g.tell('The owner controls the garage');
    state.open=!state.open;g.sound.play('motor',1.5,.68);
  },{r:3.3,size:1.37});
  for(const z of [5.71,6.26]){
    box(a,13.994,1.282,z,.258,.512,.069,ink);box(a,13.994,1.323,z+(z>6?.044:-.044),.157,.156,.049,lit('#83e8ae'));
    w.focus('garageSwitch'+z,13.994,1.32,z,()=>state.open?'Close garage':'Open garage',()=>w.objects.get('garageGate').use(),{r:2.472});
  }
  w.update.push(dt=>{
    if(!state.open&&state.amount>0&&(g.people('town').some(p=>within(p,block,.64))||g.vehicles?.some(c=>Math.abs(c.x-10.9)<3.5&&Math.abs(c.z-6)<2.76)))state.open=true;
    state.amount=clamp(state.amount+(state.open?1:-1)*dt*.52);
    if(leaf.userData.last===state.amount)return;
    leaf.userData.last=state.amount;
    const rise=state.amount*2.967;
    for(const [i,panel] of sections.entries()){
      const travel=rise+.163+i*.324,top=2.272,r=.437;
      const angle=clamp((travel-top)/r,0,H);
      panel.position.y=travel<top?travel:top+Math.sin(angle)*r;
      panel.position.z=(Math.cos(angle)-1)*r-Math.max(0,travel-top-r*H);
      panel.rotation.x=-angle;
    }
    block.h=Math.max(.02,2.621-rise);block.y=.04+rise+block.h*.5;
    block.disabled=rise>2.145;
  });
}
function extras(g,w,p,h){
  if(h.additions.includes('yard')){
    const lab=h.additions.includes('research'),dining=h.additions.includes('dining'),north=h.zones.some(q=>q.bay==='garden');
    const fences=[[-14.77,-12,.13,12.041],[lab?-3.906:0,-18,lab?21.71:29.47,.137]];
    if(!lab&&!dining)fences.push([14.814,-12,.13,12.041]);
    else if(!lab)fences.push([14.814,-15,.13,6]);
    for(const [x,z,b,d] of fences){
      box(p,x,.61,z,b,1.22,d,wood);box(p,x,1.269,z,b+.04,.111,d+.05,maple);w.solid(x,.64,z,b,1.24,d);
    }
    for(let i=0;i<9;i++){
      plant(p,-13.721+i*1.71,0,-16.983,1.091+(i%2)*.22,oak);
      box(p,north?-.07:4.563,.004,-16.112+i*1.05,1.364,.039,.914,'#bfac89');
      if(i<6)box(p,1.562+i*1.52,.004,-16.159,1.44,.034,.916,'#c3af8e');
    }
    const x=north?-2.141:1.36;
    seat(p,x,-15.323,0,'bench',oak);w.focus('gardenSeat',x,.642,-15.166,'Garden bench',()=>g.sit('gardenSeat',x,.04,-15.15,Math.PI));
    w.solid(x,.476,-15.323,2.006,.886,.812,{owner:'gardenSeat'});
  }
  if(h.additions.includes('dining')){
    table(p,8.727,-8.99,1.23,2.976,.81);
    for(let i=-1;i<=1;i++)for(const j of [-1,1]){
      const x=8.727+j*.952,z=-8.99+i*.978;
      seat(p,x,z,-H*j,'chair',pine);
      w.focus('dining'+i+j,x,.671,z,'Sit at table',()=>g.sit('dining'+i+j,x,.04,z,-H*j),{owner:'dining'});
    }
  }
  if(h.additions.includes('workshop')){
    table(p,-12.304,3,.89,4.26,.93);w.focus('forge',-11.886,1.13,3,'Workbench',()=>g.shop('foundry'),{owner:'workshop'});
    for(let i=1;i<7;i++)box(p,-12.301,1.14,1.27+i*.439,.31,.292,.31,i%2?brass:ink);
  }
  if(h.additions.includes('research')){
    table(p,11,-17.26,4.832,.831,.89);computer(p,11,.89,-17.26,0,'Tideline');
    w.focus('lab',11,1.35,-16.791,'Field lab',()=>g.shop('tide'),{owner:'research'});
  }
  if(h.additions.includes('trophy')){
    table(p,-12.32,-3,.79,4.5,1.09);
    for(let i=0;i<8;i++){const z=-4.935+i*.552;cyl(p,-12.31,1.14,z,.19,.093,ink);if(g.s.lv.trophies[i])furniture(p,'cup',-12.31,1.182,z);}
    w.focus('honors',-11.78,1.43,-3,'Trophies',()=>g.report(),{owner:'trophy'});
  }
}
export function reloadHome(g,w=g.world){
  if(Object.hasOwn(w,'houseLayer')){
    const lay=w.houseLayer;reloadHome(g,lay);w.homeStuff=lay.homeStuff;w.tanks=lay.tanks;
    if(g.world===w)g.focus=null;
    return;
  }
  if(w.homeStuff){
    for(const b of w.homeStuff.blocks)b.removed=true;
    for(const key of w.homeStuff.hot)w.remove(key);
    w.hot.sweep();w.solids.sweep();dispose(w.homeStuff.root);
    w.tanks?.forEach(a=>a.dispose?.());w.tanks=[];
  }
  const data=g.homeData(),s=w.homeStuff={root:group(w.dynamic),blocks:[],hot:[],things:{}};
  const n=owner(g)?data.storage.length:g.net.shared?.shelfCount||0;
  const parcels=group(s.root);
  // Small starter accents yield their place to persistent furniture, custom
  // walls and the full arc of a new door, including on the upper floor.
  const plan=w.homePlan;
  const obstacles=[...doorZones(plan),...plan.partitions,...data.items.filter(o=>product[o.kind]?.type!=='rug').map(itemRect)];
  for(const [x,y,z,height,color,tall] of [[-5.529,.04,-.549,1.19,cream,true],[-5.96,.04,4.679,1.274],[1.096,3.26,4.688,1.154,cream,true]]){
    if(y>3&&!plan.upper)continue;
    if(!obstacles.some(b=>Math.abs(y-b.y)<1.749&&within({x,z},b,.353)))plant(parcels,x,y,z,height,color,tall);
  }
  for(let i=0;i<Math.min(n,48);i++){const p=shelfCell(i);crate(parcels,p.x,p.y,p.z,.789,false).rotation.y=H;}
  bake(parcels);
  for(const item of data.items){
    const spec=product[item.kind];if(!spec)continue;
    const b=itemRect(item),at='item:'+item.id;
    const a=furniture(s.root,item.kind,item.x,item.y,item.z,item.rot,item.on!==false,data,item);
    if(spec.type==='arcade'&&w.id==='town')g.homeScreen?.(w,item,a);
    s.things[item.id]=bake(a);
    if(spec.type!=='rug'&&spec.type!=='wall')s.blocks.push(w.solid(item.x,item.y+b.h/2,item.z,b.w,b.h,b.d,{owner:at}));
    w.focus(at,item.x,item.y+clamp(b.h*.7,.07,1.341),item.z,()=>spec.type==='sit'?'Sit · '+spec.name:spec.type==='light'?(item.on===false?'Turn on':'Turn off'):spec.name,
      ()=>useFurniture(g,item),{size:Math.max(.244,Math.min(.773,b.w*.45)),r:2.313,bias:spec.type==='rug'?.412:0,edit:item,hitbox:{...b,y:item.y+b.h/2}});
    s.hot.push(at);if(spec.type==='tank')g.tankView?.(w,item);
  }
}
export function shelves(g){
  if(!owner(g))return g.tell('Your deliveries are waiting at your house');
  const h=g.homeData();
  if(collectRepairs(h)){g.homeChanged();g.save();}
  const p=g.open('Garage shelves',{label:h.storage.length+' / 48'});
  if(h.setAside?.length)p.body.append(bodyText(h.setAside.length+' reboxed after a house update. Free a shelf and come back to collect.'));
  if(!h.storage.length)p.body.append(bodyText('Furniture and arcade prizes arrive here.'));
  p.body.append(...h.storage.map(item=>line(product[item.kind]?.name||item.kind,item.sealed===false?'Reboxed':'Sealed carton',()=>{
    g.close();beginPlacement(g,item,true);
  },'Carry')));
  if(g.s.parcels.length)p.footer.append(button('Stow parcels',()=>g.inventory(),'primary','bag'));
}
export function useFurniture(g,item){
  const spec=product[item.kind];
  if(spec.type==='sit')return g.sit('item:'+item.id,item.x,item.y,item.z,wrap(Math.PI-item.rot));
  if(spec.type==='light'||spec.category==='Lighting'){
    if(!owner(g))return g.net?.request('lamp',{id:item.id});
    item.on=item.on===false;g.sound.play('button');g.homeChanged();g.save();return;
  }
  if(spec.type==='arcade')return g.cabinet(0,item);
  if(spec.type==='tank')return g.aquarium(item);
  manageItem(g,item);
}
export function manageItem(g,item){
  const desc=product[item.kind],h=g.homeData(),p=g.open(desc.name,{label:'In your home'});
  const parent=item.parent&&h.items.find(b=>b.id===item.parent);
  if(parent)p.body.append(line(product[parent.kind].name,'Move the table and everything on it',()=>manageItem(g,parent),'Arrange'));
  p.body.append(line(owner(g)?'Move':'Suggest a move','Walk, aim and turn the preview',()=>{g.close();beginPlacement(g,item,false);}));
  if(!owner(g))return;
  p.body.append(line('Rebox','Return to the garage shelf',()=>{
    const linked=h.items.filter(b=>b.parent===item.id);
    if(h.storage.length+linked.length>=48)return g.tell('Make room in the garage');
    if(g.people('town').some(p=>p.seat==='item:'+item.id))return g.tell('The seat is in use');
    if(g.pixel?.sessions.has('repaired-'+item.id))return g.tell('The cabinet is in use');
    if(desc.type==='tank'&&tankFor(h,item).fish.length)return g.tell('Move the fish to your collection first');
    h.items=h.items.filter(b=>b.id!==item.id&&b.parent!==item.id);
    h.storage.push(...[item,...linked].map(b=>({id:b.id,kind:b.kind,sealed:false,...(b.aquarium?{aquarium:b.aquarium}:{})})));g.homeChanged();g.sound.play('drawer');g.save();g.close();
  }));
}
function aimPlacement(g,mode){
  const p=g.p,h=g.homeData(),spec=product[mode.item.kind];
  const y=p.y>2.6?3.26:.04,wall=spec.type==='wall';
  const start={...p,y:p.y+1.5},k=clamp((start.y-y)/Math.max(.1,Math.tan(-p.pitch)),1.19,3.15),end=offset(p,p.yaw,0,wall?3:k);
  let x=end.x,z=end.z,up=y,rot=mode.rot,parent;
  if(mode.drag&&(dist(start,mode.drag)>4.61||dist(p,mode.dragOrigin)>.776))mode.drag=null;
  if(mode.drag){x=mode.drag.x;z=mode.drag.z;}
  const snap=v=>mode.snap?Math.round(v*10)/10:v;
  x=snap(x);z=snap(z);
  if(wall){
    const q=g.world.homePlan.walls.filter(b=>b.y+b.h/2>y+1.934&&b.y-b.h/2<y+.85)
      .map(b=>({b,x:clamp(x,b.x-b.w/2,b.x+b.w/2),z:clamp(z,b.z-b.d/2,b.z+b.d/2)})).sort((a,b)=>dist(a,{x,z})-dist(b,{x,z}))[0];
    if(q&&dist(q,{x,z})<1.54){
      const side=q.b.w<q.b.d,sign=Math.sign((side?p.x:p.z)-(side?q.b.x:q.b.z))||1;
      if(side){x=q.b.x+sign*(q.b.w*.5+spec.d*.5+.016);z=clamp(z,q.b.z-Math.max(0,q.b.d-spec.w)/2,q.b.z+Math.max(0,q.b.d-spec.w)/2);}
      else{z=q.b.z+sign*(q.b.d*.5+spec.d*.5+.016);x=clamp(x,q.b.x-Math.max(0,q.b.w-spec.w)/2,q.b.x+Math.max(0,q.b.w-spec.w)/2);}
      rot=side?sign*H:sign>0?0:Math.PI;
    }
    up=y+1.056;
  }else if(spec.type==='small'){
    for(const base of h.items){
      if(product[base.kind].type!=='surface'||Math.abs(base.y-y)>.1)continue;
      const support=itemRect(base),level=base.y+support.h;
      const top=mode.drag?g.floorPoint(mode.dragSX,mode.dragSY,level):offset(p,p.yaw,0,clamp((start.y-level)/Math.max(.1,Math.tan(-p.pitch)),.69,3.32));
      const at=top&&within(top,support,.094)?top:within({x,z},support,.151)?{x,z}:null;
      if(!at)continue;
      const b=boxSize({...mode.item,rot}),ax=Math.max(0,(support.w-b.w)/2),az=Math.max(0,(support.d-b.d)/2);
      x=base.x+clamp(snap(at.x-base.x),-ax,ax);z=base.z+clamp(snap(at.z-base.z),-az,az);
      parent=base.id;up=level;break;
    }
  }
  const item={...mode.item,x,z,y:up,rot,parent};
  mode.next=item;
  const people=g.people('town'),plan=g.world.homePlan;
  mode.reason=placedValid(h,item,plan,people);
  const b=itemRect(item);mode.halo.scale.set(b.w,1,b.d);mode.halo.position.set(item.x,item.y+.041,item.z);
  if(!mode.reason&&g.world.sight(start,{x,z,y:up+Math.min(1.233,b.h+.072)},.003,'item:'+item.id)<.965)mode.reason='Choose a spot you can see';
  if(!mode.reason&&mode.attached.length){
    const changed={...h,items:moveSet(h.items,mode.item,item)};
    for(const o of changed.items)if(o.parent===item.id){
      const why=placedValid(changed,o,plan,people);
      if(why){mode.reason=product[o.kind].name+' · '+why;break;}
    }
  }
  mode.tint.color.set(mode.reason?'#f46557':'#63edab');
  if(mode.preview){mode.preview.position.set(item.x,item.y,item.z);mode.preview.rotation.y=rot;}
}
export function beginPlacement(g,item,boxed=false){
  if(g.pixel?.sessions.has('repaired-'+item.id))return g.tell('The cabinet is in use');
  const h=g.homeData(),itemObj=g.world.homeStuff.things[item.id];
  const root=group(g.world.dynamic),tint=new T.MeshBasicMaterial({color:0x76e2bd,depthTest:false,transparent:true,opacity:.76,depthWrite:false});
  const halo=group(root);
  for(const s of [-1,1]){
    box(halo,s*.5,0,0,.024,.021,1,tint).renderOrder=7;box(halo,0,0,s*.5,1,.021,.024,tint).renderOrder=7;
  }
  const held=boxed?bake(crate(g.avatar.rig,-.182,.72,.393,.591)):null;
  const preview=furniture(root,item.kind,0,0,0,0,item.on!==false,h,item);
  const attached=h.items.filter(b=>b.parent===item.id);
  if(attached.length){
    const local=moveSet([item,...attached],item,{...item,x:0,y:0,z:0,rot:0});
    for(const o of local.slice(1)){
      furniture(preview,o.kind,o.x,o.y,o.z,o.rot,o.on!==false,h,o);
      const obj=g.world.homeStuff.things[o.id];if(obj)obj.visible=false;
    }
  }
  bake(preview);
  if(itemObj)itemObj.visible=false;
  const mode={id:'place',blockUse:true,blockFocus:true,noPortal:true,editing:true,surface:true,item,boxed,root,rot:item.rot||0,halo,tint,snap:true,held,preview,attached,
    hands:boxed?[[-.381,.862,.41],[.031,.862,.41]]:null,
    tick(dt){
      if(g.homeData()!==h){
        g.endActivity();g.tell('The house changed. Pick up the item again.');return;
      }
      if(held){
        const raise=clamp(g.p.walk*1.18,0,1)*clamp((g.p.pitch+.639)*2.72,0,1);
        held.position.y=mix(held.position.y,.686+.222*raise,1-Math.exp(-12*dt));
        const side=-.223*(1-raise);
        held.position.x=side;
        for(const [i,hand] of mode.hands.entries()){hand[0]=side+(i?1:-1)*.203;hand[1]=held.position.y+.137;}
      }
      aimPlacement(g,mode);
    },
    hud(){return {title:boxed?'Unpack here':owner(g)?'Confirm':'Suggest',icon:'check',sub:product[item.kind].name,
      hint:mode.reason||(mode.next?.parent?'On table':attached.length?'Moving '+(1+attached.length)+' pieces':'Drag to position')+' · '+(mode.snap?'10 cm snap':'Free placement'),
      items:[action('main','Turn','rotate'),action('second',mode.snap?'Free':'Snap','aim'),action('alt','Cancel','close')]};},
    pointer(phase,p){
      if(phase==='down'){
        if(mode.grip)return false;
        const b=itemRect(mode.next);
        const onModel=[0,.5,.92].some(k=>{
          const v=g.floorPoint(p.x,p.y,mode.next.y+b.h*k);
          return v&&within(v,b,.415);
        });
        if(!onModel)return false;
        mode.grip=p;mode.beforeDrag=mode.drag;mode.dragOrigin={...g.p};
      }else if(phase==='move'&&mode.grip===p){
        const pt=g.floorPoint(p.x,p.y,g.p.y);
        if(pt&&dist(pt,g.p)<4.5){mode.drag=pt;mode.dragSX=p.x;mode.dragSY=p.y;}
      }else if(phase==='up'||phase==='cancel'){
        if(phase==='cancel')mode.drag=mode.beforeDrag;
        mode.grip=null;
      }
      return true;
    },
    act(key,phase){
      if(phase!=='down')return;
      if(key==='main')mode.rot=wrap(mode.rot+H);
      if(key==='second')mode.snap=!mode.snap;
      if(key==='alt')return g.endActivity();
      if(key!=='use')return;
      aimPlacement(g,mode);
      if(mode.reason)return g.tell(mode.reason);
      const items=boxed?h.items.concat(mode.next):moveSet(h.items,item,mode.next);
      const reason=validateLayout({...h,items},g.people('town'));
      if(reason)return g.tell(reason);
      if(!owner(g)){
        g.net.request('suggestMove',{item:mode.next},()=>g.tell('Sent to the homeowner'));
        g.endActivity();return;
      }
      if(boxed&&!h.storage.some(b=>b.id===item.id))return g.endActivity();
      h.items=items;h.storage=h.storage.filter(b=>b.id!==item.id);
      g.endActivity();g.homeChanged();g.save();g.tell(product[item.kind].name+' placed',1.55);g.sound.play('thud');g.sound.vibrate(17);
    },
    finish(){
      dispose(root);if(held)dispose(held);if(itemObj)itemObj.visible=true;
      for(const o of attached){
        const obj=g.world.homeStuff?.things[o.id];if(obj)obj.visible=true;
      }
    }
  };
  g.begin(mode);aimPlacement(g,mode);
}
