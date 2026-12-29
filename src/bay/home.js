import * as T from 'three';
import {group,box,rod,cyl,soft,ring,blob,label,lit,bake,paint,dispose} from './kit.js';
import {table,seat,plant,lamp,art,books,shelf,rug,bed,computer,wood,oak,maple,pine,ink,cream,bone,brass,wine} from './props.js';
import {placedValid,validateLayout,itemRect,moveSet,doorZones,mountWall} from './plan.js';
import {seatTarget,houseOccupants} from './seating.js';
import {fixture} from './house-access.js';
import {addLightPools} from './home-light.js';
import {gardenPath} from './garden.js';
import {rackLabels,stockRack} from './parcel-rack.js';
import {takeShelfItem} from './shelf-grid.js';
import {carrySpace} from './carry-space.js';
import {carryDoor} from './carry-door.js';
import {installGate} from './garage-door.js';
import {installLayer} from './house-layer.js';
import {collectRepairs} from './construction.js';
import {houseShell} from './house-shell.js';
import {product,boxSize,freeShelves,reservedShelves,garageRecord,placedRecord,inCarton,unpacked} from './catalogue.js';
import {heldCarton,gripCarton,cartonTitle,parcelGuide,watchCarton,setVisible} from './cartons.js';
import {startLift,advanceLift,liftPose,gripTime} from './carton-lift.js';
import {releasePoint} from './unpack.js';
import {watchFurniture,cabinetInUse} from './moving-home.js';
import {pickFootprint,dropPoint,projectWall} from './furniture-drag.js';
import {furniture} from './furniture.js';
import {mountHall} from './trophies.js';
import {tankFor} from './fish-data.js';
import {clamp,offset,dist,within,wrap} from './math.js';
import {shelfPanel} from './shelf-panel.js';
import {action,line} from './interface.js';
const H=Math.PI/2;
const owner=g=>!g.net?.guest;
export function house(g,w){return installLayer(g,w,drawHouse);}
export function drawHouse(g,w){
  const h=g.homeData(),a=group(w.fixed),plan=houseShell(g,w,h,a),upper=plan.upper;
  for(const d of plan.doors){
    const odd=d.id==='impossible',entry=d.id==='front';
    w.door(d.id,d.x,d.y||.04,d.z,d.dir,{name:d.name,width:d.w,height:d.h||2.4,
      color:odd?'#30273c':entry?'#bb5638':'#467469',trim:odd?'#583f42':cream,
      portal:odd?'foyer':null,exit:odd?{x:0,y:0,z:5.75,dir:0}:null,reach:odd?2.68:2.45});
  }
  for(const b of plan.fixtures)if(b.id!=='stairs')w.solid(b.x,b.y,b.z,b.w,b.h,b.d,{owner:b.id});
  const room=group(a,0,.04,0);
  bed(room,-4.54,-4.43);rug(room,-4.12,-2.01,3.412,1.746,'#406d76');
  table(room,-6.23,-4.88,.88,.79,.76);lamp(room,-6.421,.76,-4.965,.74);
  box(room,-6.12,.78,-4.69,.318,.04,.253,cream,.1);box(room,-6.13,.802,-4.694,.202,.008,.042,pine,.1);
  fixture(w,'report','Bedside report',()=>g.report());
  const dresser=group(room,-2.26,0,-5.46);
  box(dresser,0,.51,0,1.702,.986,.692,wood);
  for(let i=0;i<3;i++)for(const s of [-1,1]){
    box(dresser,s*.407,.239+i*.289,.334,.778,.263,.078,oak);
    blob(dresser,s*.407,.246+i*.289,.396,.047,.044,.027,brass);
  }
  box(dresser,0,1.017,0,1.766,.093,.731,maple);plant(dresser,-.463,1.062,-.044,.529,pine);books(dresser,.122,1.069,.103,6);
  fixture(w,'dresser','Saved outfits',()=>g.mirror({tab:3}));
  const closet=group(room,-6.544,0,-1.1,H);
  box(closet,0,1.143,0,1.53,2.27,.68,wood);
  for(const s of [-1,1]){
    box(closet,s*.376,1.14,.34,.721,2.151,.106,oak);box(closet,s*.376,1.243,.403,.549,1.767,.031,wood);
    rod(closet,[.086*s,.967,.46],[.086*s,1.231,.46],.023,brass);
  }
  fixture(w,'wardrobe','Wardrobe',()=>g.mirror({tab:2}));
  const mirror=group(room,-4.47,0,-.154,Math.PI);
  soft(mirror,0,1.176,0,1.16,2.18,.085,brass);soft(mirror,0,1.18,.047,1.067,2.095,.039,ink);
  const mirrorMat=new T.MeshBasicMaterial({color:0xbbd7d9});
  w.mirror=box(mirror,0,1.18,.073,1.014,2.041,.016,mirrorMat);
  art(room,-2.374,1.711,-.121,1.28,.9,Math.PI,1);
  fixture(w,'mirror','Mirror',()=>g.mirror());
  const desk=table(room,-2.401,.527,2.06,.84,.79);computer(desk,0,.79,-.087);
  plant(desk,-.78,.79,.037,.37,cream);books(desk,.646,.79,-.131,4);
  art(room,-2.679,2.168,.108,1.733,.926,0,0);
  fixture(w,'desk','House computer',()=>g.computer());
  seat(room,-2.495,1.58,Math.PI,'chair','#855443');
  seatTarget(g,w,'stool',-2.49,.62,1.58,'Sit at desk',[-2.495,.04,1.57,0],{size:.315,bias:.22});
  shelf(room,-6.582,2.11,2.11,2.306,H);
  const hall=table(room,1.976,5.59,1.381,.55,.812);furniture(hall,'radio',0,.811,0,Math.PI);
  plant(hall,.478,.81,0,.29,cream);label(room,'B A Y   F M',1.98,1.236,5.349,.92,.117,ink,cream,Math.PI);
  fixture(w,'radio','Party radio',()=>g.radio());
  seat(room,4.19,.05,0,'sofa','#356769');rug(room,4.267,1.4,3.427,2.612);
  const coffee=table(room,4.28,1.63,1.54,.742,.51);plant(coffee,.411,.51,0,.363,cream);box(coffee,-.328,.529,0,.298,.041,.364,ink,-.24);
  lamp(room,upper?-3.811:5.87,0,upper?5.435:.13,1.68);art(room,upper?3.89:4.849,1.926,-1.805,upper?1.972:2.432,1.304,0,2);
  seatTarget(g,w,'couch',4.18,.708,.289,'Sit on sofa',[4.18,.04,.169,Math.PI],{size:.73});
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
  watchCarton(g,w);
  if(w.id==='town')watchFurniture(g,w);
  w.update.push((dt,eye)=>{
    const busy=w.homeStuff.moving;
    if(!busy.length||Math.abs(eye.x)>31||Math.abs(eye.z)>34)return;
    const time=g.clock();
    for(const a of busy)if(dist(eye,a.position)<10)a.userData.runTime(time);
  });
}
function setupGarage(g,w,a){
  rackLabels(a);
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
  fixture(w,'keyRack','Garage keys',()=>g.motors?.(true));
  const shelfTitle=()=>owner(g)?'Parcel shelf':'Garage shelves';
  fixture(w,'store',shelfTitle,()=>shelves(g));
  for(const z of [-4.75,-1.9,-.433,.96]){
    w.focus('store'+z,8.046,1.14,z,shelfTitle,()=>shelves(g),{r:2.34,size:.66,owner:'bays',bias:.116});
  }
  for(const i of [-1,1])box(a,10.9+i*2.056,.01,-.221,.08,.027,8.06,'#f2c665');
  installGate(g,w,a);
}
function extras(g,w,p,h){
  const garden=w.homePlan.garden;
  if(garden){
    const {bench,border,area,rails}=garden;
    w.gardenBulbs=[];
    w.floor(area.x,.04,area.z,area.w,area.d);
    box(p,area.x,-.141,area.z,area.w,.263,area.d,'#779c5c');
    for(const b of rails){
      box(p,b.x,.609,b.z,b.w-.04,1.22,b.d-.05,wood);
      box(p,b.x,1.267,b.z,b.w,.111,b.d,maple);
      const gap=Math.ceil(Math.max(b.w,b.d)/2.17);
      for(let i=0;i<=gap;i++){
        const f=i/gap-.5;
        const x=b.x+(b.w>1?f*(b.w-.157):0),z=b.z+(b.d>1?f*(b.d-.164):0);
        box(p,x,.679,z,.181,1.383,.181,oak);
        box(p,x,1.381,z,.208,.069,.206,cream);
        if(i%3===1){
          box(p,x,1.482,z,.113,.173,.112,lit('#fff1b4'));box(p,x,1.585,z,.198,.054,.191,ink);
          w.gardenBulbs.push({x:x-(b.w>1?0:Math.sign(x)*.204),y:1.522,z:z+(b.w>1?.201:0)});
        }
      }
    }
    box(p,border.x,.192,border.z,border.w,.385,border.d,oak);
    box(p,border.x,.395,border.z,border.w-.108,.025,border.d-.11,'#593c39');
    for(let i=0;i<9;i++){
      const x=-13.517+i*1.625;
      plant(p,x,.411,border.z,.818+(i%2)*.199,pine);
      for(let s=0;s<5;s++){
        const k=x+.487*Math.cos(s*1.256),z=border.z+.188*Math.sin(s*1.256);
        blob(p,k,.538,z,.219,.228,.201,'#38604a');
        blob(p,k,.756,z,.097,.076,.092,[wine,'#ffc563','#fff9df'][(i+s)%3]);
      }
    }
    for(const [i,b] of gardenPath(garden).entries())
      box(p,b.x,.004,b.z,b.w,.024,b.d,i%2?'#c3af8e':'#c7b294');
    seat(p,bench.x,bench.z,0,'bench',oak);
    seatTarget(g,w,'gardenSeat',bench.x,.642,bench.z+.157,'Garden bench',[bench.x,.04,bench.z+.173,Math.PI]);
  }
  if(h.additions.includes('dining')){
    table(p,8.727,-8.99,1.23,2.976,.81);
    for(let i=-1;i<=1;i++)for(const j of [-1,1]){
      const x=8.727+j*.952,z=-8.99+i*.978;
      seat(p,x,z,-H*j,'chair',pine);
      seatTarget(g,w,'dining'+i+j,x,.671,z,'Sit at table',[x,.04,z,-H*j],{owner:'dining'});
    }
  }
  if(h.additions.includes('workshop')){
    table(p,-12.304,3,.89,4.26,.93);fixture(w,'forge','Workbench',()=>g.shop('foundry'));
    for(let i=1;i<7;i++)box(p,-12.301,1.14,1.27+i*.439,.31,.292,.31,i%2?brass:ink);
  }
  if(h.additions.includes('research')){
    table(p,11,-17.26,4.832,.831,.89);computer(p,11,.89,-17.26,0,'Tideline');
    fixture(w,'lab','Field lab',()=>g.shop('tide'));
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
  const data=g.homeData(),s=w.homeStuff={root:group(w.dynamic),blocks:[],hot:[],things:{},moving:[]};
  if(data.additions.includes('trophy'))mountHall(g,w,s);
  const parcels=group(s.root);
  // Small starter accents yield their place to persistent furniture, custom
  // walls and the full arc of a new door, including on the upper floor.
  const plan=w.homePlan;
  const obstacles=[...doorZones(plan),...plan.partitions,...data.items.filter(o=>product[o.kind]?.type!=='rug').map(itemRect)];
  for(const [x,y,z,height,color,tall] of [[-5.529,.04,-.549,1.19,cream,true],[-5.96,.04,4.679,1.274],[1.096,3.26,4.688,1.154,cream,true]]){
    if(y>3&&!plan.upper)continue;
    if(!obstacles.some(b=>Math.abs(y-b.y)<1.749&&within({x,z},b,.353)))plant(parcels,x,y,z,height,color,tall);
  }
  stockRack(g,w,s,data,item=>beginPlacement(g,item,true),()=>shelves(g));
  bake(parcels);
  for(const item of data.items){
    const spec=product[item.kind];if(!spec)continue;
    const b=itemRect(item),at='item:'+item.id;
    const a=furniture(s.root,item.kind,item.x,item.y,item.z,item.rot,item.on!==false,data,item);
    if(spec.type==='arcade')g.homeScreen?.(w.id==='town'?w:null,item,a);
    s.things[item.id]=bake(a);
    if(a.userData.runTime)s.moving.push(a);
    if(spec.type!=='rug'&&spec.type!=='wall')s.blocks.push(w.solid(item.x,item.y+b.h/2,item.z,b.w,b.h,b.d,{owner:at}));
    w.focus(at,item.x,item.y+clamp(b.h*.7,.07,1.341),item.z,()=>spec.type==='carton'?cartonTitle(item):spec.type==='sit'?'Sit · '+spec.name:spec.category==='Lighting'?(item.on===false?'Turn on':'Turn off')+' · '+spec.name:spec.name,
      ()=>useFurniture(g,item),{size:Math.max(.244,Math.min(.773,b.w*.45)),r:2.313,bias:spec.type==='rug'?.412:0,edit:item,
        seat:spec.type==='sit'?{x:item.x,y:item.y,z:item.z,yaw:wrap(Math.PI-item.rot),pitch:-.087}:null,hitbox:{...b,y:item.y+b.h/2}});
    s.hot.push(at);if(spec.type==='tank')g.tankView?.(w,item);
  }
  addLightPools(w,s,data.items);
}
export function shelves(g){
  if(!owner(g))return g.tell('Your deliveries are waiting at your house');
  const h=g.homeData();
  if(collectRepairs(h,reservedShelves(g.s))){g.homeChanged();g.save();}
  shelfPanel(g,h,item=>{
    if(!owner(g)||g.homeData()!==h||!h.storage.includes(item)){g.close();return g.tell('Shelves updated');}
    g.close();beginPlacement(g,item,true);
  });
}
// A switch changes one fitting, keeping all other models, fish, previews
// and live arcade textures intact. Focus and collisions retain their IDs.
export function switchLamp(g,id,on){
  const town=g.travel.spaces.get('town'),stuff=town?.homeStuff;
  const item=town?.objects.get('item:'+id)?.edit;
  if(!item||product[item.kind]?.category!=='Lighting'||!stuff)return;
  if(g.activity?.id==='place'&&g.activity.source?.id===id){
    g.endActivity();g.tell('Someone used this lamp');
  }
  const before=stuff.things[id];
  if((item.on!==false)===on)return;
  item.on=on;
  const lamp=furniture(stuff.root,item.kind,item.x,item.y,item.z,item.rot,on,g.homeData(),item);
  if(before?.userData.runTime)stuff.moving=stuff.moving.filter(m=>m!==before);
  if(lamp.userData.runTime)stuff.moving.push(lamp);
  dispose(before);stuff.things[id]=bake(lamp);
  if(g.world===town&&dist(g.p,item)<7)g.sound.play('button');
  g.refresh=0;
}
export function useFurniture(g,item){
  const spec=product[item.kind];
  if(spec.type==='sit')return g.sit('item:'+item.id);
  if(spec.type==='light'||spec.category==='Lighting')return g.net.request('lamp',{id:item.id});
  if(spec.type==='arcade')return g.cabinet(0,item);
  if(spec.type==='tank')return g.aquarium(item);
  manageItem(g,item);
}
export function manageItem(g,item){
  const desc=product[item.kind],h=g.homeData(),boxed=item.kind==='carton';
  if(boxed&&!owner(g))return g.tell('The homeowner can unpack this carton');
  const p=g.open(boxed?cartonTitle(item):desc.name,{label:boxed?'Packed':'In your home'});
  const parent=item.parent&&h.items.find(b=>b.id===item.parent);
  if(parent)p.body.append(line(product[parent.kind].name,'Move the table and everything on it',()=>manageItem(g,parent),'Arrange'));
  p.body.append(line(boxed?'Pick up':owner(g)?'Move':'Suggest a move',boxed?'Carry, unpack or put the carton down':'Walk, aim and turn the preview',()=>{g.close();beginPlacement(g,item,false);}));
  if(!owner(g))return;
  p.body.append(line(boxed?'Return carton':'Rebox','Return to the garage shelf',()=>{
    if(g.panel!==p||!h.items.includes(item))return;
    const linked=h.items.filter(b=>b.parent===item.id);
    if(freeShelves(g.s)<1+linked.length)return g.tell('Make room in the garage');
    if(houseOccupants(g).some(p=>p.seat==='item:'+item.id))return g.tell('The seat is in use');
    if(cabinetInUse(g,item))return g.tell('The cabinet is in use');
    if(desc.type==='tank'&&tankFor(h,item).fish.length)return g.tell('Move the fish to your collection first');
    h.items=h.items.filter(b=>b.id!==item.id&&b.parent!==item.id);
    h.storage.push(...[item,...linked].map(garageRecord));g.homeChanged();g.sound.play('drawer');g.save();g.close();
  }));
}
function furniturePlan(h,mode){
  const next=placedRecord(mode.next);
  const items=mode.fromShelf?h.items.concat(next):moveSet(h.items,mode.source,next);
  return {...h,items};
}
function approachWarning(g,h,mode,confirm){
  const t=g.elapsed,a=mode.next,c=mode.checked;
  const same=c&&['kind','x','y','z','rot','parent'].every(k=>c.item[k]===a[k]);
  if(!confirm&&same&&t-c.time<(g.net.active?.38:1.7))return c.warning;
  // Body and footprint checks are immediate. Limit the connected-floor
  // survey during a drag and never reuse an earlier result for a purchase.
  if(!confirm&&c&&t-c.time<.098){
    mode.checking=true;return '';
  }
  const warning=validateLayout(furniturePlan(h,mode),houseOccupants(g),h);
  mode.checked={item:a,warning,time:t};
  return warning;
}
function aimPlacement(g,mode,confirm=false){
  const p=g.p,h=g.homeData(),spec=product[mode.item.kind];
  const y=p.y>2.6?3.26:.04,wall=spec.type==='wall';
  const start={...p,y:p.y+1.5},k=clamp((start.y-y)/Math.max(.1,Math.tan(-p.pitch)),1.19,3.15),end=offset(p,p.yaw,0,wall?3:k);
  let x=end.x,z=end.z,up=y,rot=mode.rot,parent;
  if(mode.drag&&!mode.grip){
    const from=mode.dragOrigin;
    if(dist(p,from)>.33||Math.abs(wrap(p.yaw-from.yaw))>.162||Math.abs(p.pitch-from.pitch)>.131)mode.drag=null;
  }
  if(mode.drag){x=mode.drag.x;z=mode.drag.z;}
  const snap=v=>mode.snap&&!mode.drag?.rest?Math.round(v*10)/10:v;
  x=snap(x);z=snap(z);
  if(wall){
    const mount=mountWall(g.world.homePlan,spec,p,{x,z},y);
    if(mount)({x,z,rot}=mount);
    const height=mode.drag?mode.drag.y-y:1.535-spec.h*.5;
    up=y+clamp(snap(height),.18,2.93-spec.h);
  }else if(spec.type==='small'){
    for(const base of h.items){
      if(product[base.kind].type!=='surface'||Math.abs(base.y-y)>.1)continue;
      const support=itemRect(base),level=base.y+support.h;
      const top=mode.drag?mode.drag.rest?mode.drag:g.floorPoint(mode.drag.sx,mode.drag.sy,level):offset(p,p.yaw,0,clamp((start.y-level)/Math.max(.1,Math.tan(-p.pitch)),.69,3.32));
      const at=top&&within(top,support,.094)?top:within({x,z},support,.151)?{x,z}:null;
      if(!at)continue;
      const b=boxSize({...mode.item,rot}),ax=Math.max(0,(support.w-b.w)/2),az=Math.max(0,(support.d-b.d)/2);
      x=base.x+clamp(snap(at.x-base.x),-ax,ax);z=base.z+clamp(snap(at.z-base.z),-az,az);
      parent=base.id;up=level;break;
    }
  }
  const item={...mode.item,x,z,y:up,rot,parent};
  if(!parent)delete item.parent;
  mode.next=item;
  const people=g.people('town'),plan=g.world.homePlan;
  mode.reason=placedValid(h,item,plan,people);
  const b=itemRect(item);
  if(wall){
    mode.halo.rotation.set(Math.PI/2,rot,0,'YXZ');mode.halo.scale.set(spec.w,1,spec.h);
    mode.halo.position.set(x+Math.sin(rot)*spec.d*.58,up+spec.h*.5,z+Math.cos(rot)*spec.d*.58);
  }else{mode.halo.rotation.set(0,0,0);mode.halo.scale.set(b.w,1,b.d);mode.halo.position.set(item.x,item.y+.041,item.z);}
  if(!mode.reason&&g.world.sight(start,{x,z,y:up+(wall?b.h*.5:Math.min(1.233,b.h+.072))},.003,'item:'+item.id)<.965)mode.reason='Choose a spot you can see';
  if(!mode.reason&&mode.attached.length){
    const changed={...h,items:moveSet(h.items,mode.item,item)};
    for(const o of changed.items)if(o.parent===item.id){
      const why=placedValid(changed,o,plan,people);
      if(why){mode.reason=product[o.kind].name+' · '+why;break;}
    }
  }
  mode.checking=false;
  if(!mode.reason)mode.reason=approachWarning(g,h,mode,confirm);
  mode.tint.color.set(mode.reason?'#f46557':mode.checking?'#fed585':'#63edab');
  if(mode.preview){mode.preview.position.set(item.x,item.y,item.z);mode.preview.rotation.y=rot;}
  const door=carryDoor(g.world,p,mode);
  if(door!==mode.door)g.refresh=0;
  mode.door=door;
  mode.halo.visible=mode.preview.visible=!door;
}
export function beginPlacement(g,source,fromShelf=false){
  const fromFloor=source.kind==='carton',boxed=fromShelf||fromFloor,item=unpacked(source);
  if(boxed&&!owner(g))return g.tell('The homeowner can unpack this carton');
  if(!product[item.kind])return g.tell('This item is unavailable');
  if(houseOccupants(g).some(a=>a.seat==='item:'+item.id))return g.tell('The seat is in use');
  if(cabinetInUse(g,item))return g.tell('The cabinet is in use');
  const h=g.homeData(),world=g.world,stuff=world.homeStuff,itemObj=stuff.things[item.id];
  let wall=product[item.kind].type==='wall';
  const root=group(g.world.dynamic),tint=new T.MeshBasicMaterial({color:0x76e2bd,depthTest:false,transparent:true,opacity:.76,depthWrite:false});
  const halo=group(root);
  for(const s of [-1,1]){
    box(halo,s*.5,0,0,.024,.021,1,tint).renderOrder=7;box(halo,0,0,s*.5,1,.021,.024,tint).renderOrder=7;
  }
  const held=boxed?heldCarton(g.avatar.rig):null;
  const preview=boxed?parcelGuide(root,item,h,tint):furniture(root,item.kind,0,0,0,0,item.on!==false,h,item);
  const attached=h.items.filter(b=>b.parent===item.id);
  if(attached.length){
    const local=moveSet([item,...attached],item,{...item,x:0,y:0,z:0,rot:0});
    for(const o of local.slice(1)){
      furniture(preview,o.kind,o.x,o.y,o.z,o.rot,o.on!==false,h,o);
      const obj=g.world.homeStuff.things[o.id];if(obj)obj.visible=false;
    }
  }
  if(!boxed&&item.kind==='cabinet')g.homeScreen?.(null,item,preview);
  if(!boxed)bake(preview);
  const display=!boxed&&item.kind==='tank'?g.previewTank?.(preview,item):null;
  if(itemObj)itemObj.visible=false;
  if(fromFloor)setVisible(world,item.id,false);
  const slot=fromShelf?stuff.rack?.slots[h.storage.indexOf(source)]:undefined;
  if(fromShelf)stuff.rack?.carry(slot);
  const lift=held?startLift(g.p,source,slot):null;
  if(lift)g.sound.play('drawer',.326,1.238);
  const mode={id:'place',slot,lift,blockUse:true,blockFocus:true,noPortal:true,editing:true,surface:true,item,source,fromShelf,boxed,root,rot:item.rot||0,halo,tint,snap:true,held,preview,attached,
    hands:held?gripCarton(held,g.p,1,lift):null,
    pose:()=>liftPose(lift)||g.carryLatch?.(held),
    netPose:()=>fromFloor?'box:'+item.id:fromShelf?'place':'arrange',
    look(){return !!mode.grip;},
    move(){return !!mode.grip;},
    afterWalk:held?(x,z,dt)=>carrySpace(world,g.p,x,z,dt,lift?.time<gripTime):null,
    tick(dt){
      if(g.homeData()!==h||world!==g.world||world.homeStuff!==stuff||(fromFloor&&!h.items.includes(source))){
        g.endActivity();g.tell('The house changed. Pick up the item again.');return;
      }
      if(cabinetInUse(g,item)){
        g.endActivity();g.tell('The cabinet is in use');return;
      }
      if(held){
        if(advanceLift(lift,dt)){g.sound.play('thud',.244,1.353);g.sound.vibrate(11);}
        gripCarton(held,g.p,dt,lift);
      }
      else if(mode.grip)g.p.reach=.18;
      if(display)display.animate(g.elapsed);
      aimPlacement(g,mode);
    },
    hud(){
      const door=mode.door;
      const offer=door?(door.open?door.stalled?'Clear doorway':'Opening':'Open door'):'';
      return {title:offer||(mode.packed?'Put down':boxed?'Unpack here':owner(g)?'Confirm':'Suggest'),
      icon:door?'use':'check',sub:product[item.kind].name,
      hint:door?'':mode.reason||(wall?'Drag on wall':mode.next?.parent?'On table':attached.length?'Moving '+(1+attached.length)+' pieces':'Drag to position')+' · '+(mode.snap?'10 cm snap':'Free placement'),
      items:[...(wall?[]:[action('main','Turn','rotate')]),action('second',mode.snap?'Free':'Snap','aim'),action('alt','Cancel','close'),
        ...(boxed?[action('tool',mode.packed?'Unpack':'Carton','bag')]:[])]};},
    pointer(phase,p){
      if(phase==='down'){
        if(mode.grip)return true;
        if(g.p.air||mode.door)return false;
        const b=itemRect(mode.next);
        if(wall){
          const pt=projectWall(g.camera,p,mode.next,innerWidth,innerHeight);
          if(!pt||!within(pt,b,.19)||pt.y<b.y-.16||pt.y>b.y+b.h+.16)return false;
          mode.face=mode.next;mode.offset=pt.sub(b);
        }else{
          mode.offset=pickFootprint(g.camera,p,b,innerWidth,innerHeight);
          if(!mode.offset)return false;
        }
        p.finalPoint=true;
        mode.grip=p;mode.beforeDrag=mode.drag;mode.dragOrigin={...g.p};
        Object.assign(g.p,{walk:0,vx:0,vz:0});g.sound.stop('step');
      }else if(phase==='move'&&mode.grip===p){
        const floor=g.p.y>2.6?3.26:.04;
        let pt=wall?projectWall(g.camera,p,mode.face,innerWidth,innerHeight)?.sub(mode.offset):
          dropPoint(g,p,mode.offset,floor);
        // A fingertip over a tabletop can project far beyond the table
        // on the floor. Keep the real top reachable even at a low angle.
        if(!wall&&product[mode.item.kind].type==='small'&&(!pt||dist(pt,g.p)>4.5)){
          for(const base of h.items){
            if(product[base.kind]?.type!=='surface'||Math.abs(base.y-floor)>.1)continue;
            const support=itemRect(base),at=dropPoint(g,p,mode.offset,base.y+support.h);
            if(at&&within(at,support,.094)){pt=at;break;}
          }
        }
        if(pt&&dist(pt,g.p)<4.5)mode.drag=pt;
      }else if((phase==='up'||phase==='cancel')&&mode.grip===p){
        if(phase==='cancel')mode.drag=mode.beforeDrag;
        mode.grip=null;
      }
      return true;
    },
    act(key,phase){
      if(phase!=='down')return;
      if(mode.grip&&['view','jump'].includes(key))return true;
      if(key==='tool'&&boxed){
        mode.packed=!mode.packed;
        mode.item=mode.packed?inCarton(item):item;
        wall=product[mode.item.kind].type==='wall';
        mode.drag=mode.grip=null;
        dispose(mode.preview);mode.preview=parcelGuide(root,mode.item,h,tint);
        aimPlacement(g,mode);g.sound.play('drawer',.62);return true;
      }
      if(key==='main')mode.rot=wrap(mode.rot+H);
      if(key==='second')mode.snap=!mode.snap;
      if(key==='alt')return g.endActivity();
      if(key!=='use')return;
      if(cabinetInUse(g,item)||world.homeStuff!==stuff||g.homeData()!==h){
        g.endActivity();g.tell(cabinetInUse(g,item)?'The cabinet is in use':'The house changed. Pick up the item again.');return;
      }
      const door=mode.door;
      aimPlacement(g,mode,true);
      if(door||mode.door){
        if(door&&door===mode.door&&!door.open){g.sound.vibrate(8);door.toggle();}
        return true;
      }
      if(mode.reason){
        g.sound.play('drawer',.36,.69);g.sound.vibrate(19);g.refresh=0;
        if(g.opt.shake)g.ui.focusbar.animate?.([{opacity:.54},{opacity:1}],{duration:204});
        return true;
      }
      const {items}=furniturePlan(h,mode);
      if(!owner(g)){
        g.net.request('suggestMove',{item:mode.next},()=>g.tell('Sent to the homeowner'));
        g.endActivity();return;
      }
      if(fromShelf?!h.storage.includes(source):!h.items.includes(source))return g.endActivity();
      const parcel=held&&releasePoint(held,item.id);
      h.items=items;if(fromShelf)takeShelfItem(h,source);
      g.endActivity();g.homeChanged();g.save();g.tell(product[item.kind].name+(mode.packed?' · Carton set down':' placed'),1.55);
      if(parcel){g.net.event('parcelDown',parcel);g.sound.play('drawer',.53,1.186);}
      else{g.sound.play('thud');g.sound.vibrate(17);}
    },
    finish(){
      dispose(root);if(held)dispose(held);if(itemObj)itemObj.visible=true;
      if(fromFloor)setVisible(world,item.id,true);
      if(fromShelf&&world.homeStuff===stuff)stuff.rack?.carry();
      for(const o of attached){
        const obj=stuff.things[o.id];if(obj)obj.visible=true;
      }
    }
  };
  if(!boxed){
    mode.drag={x:item.x,y:item.y,z:item.z,rest:true};
    mode.dragOrigin={...g.p};
  }
  g.begin(mode);aimPlacement(g,mode);
}
