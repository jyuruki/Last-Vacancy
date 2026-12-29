import {Box3,Vector3} from 'three';
import {box,soft,cyl,rod,ring,blob,group,bake,dispose,lit,paint} from './kit.js';
import {clamp,dist,damp} from './math.js';
import {armModel} from './bell-arms.js';
import {H,bronze,iron} from './bell-stone.js';
import {blueprint,findId,rarityInk,weapons} from './bell-data.js';

const gold='#efd18c',pearl='#fff1c0';
const smooth=t=>clamp(t)**2*(3-2*clamp(t));

function keyModel(root,color){
  const tone=lit(color);
  for(const s of [-1,1]){
    ring(root,0,.21,s*.041,.167,.041,gold,0,0,0,10);
    rod(root,[-.161,.206,s*.041],[.161,.206,s*.041],.024,bronze);
  }
  blob(root,0,.207,0,.092,.136,.114,tone,true);
  cyl(root,0,-.141,0,.053,.509,gold,8);
  for(const y of [.011,-.196,-.375])cyl(root,0,y,0,.083,.038,bronze,8);
  box(root,.105,-.311,0,.149,.054,.084,gold);
  box(root,.076,-.247,0,.105,.046,.084,gold);
}

function armorModel(p,d,tier){
  const c=d.color,edge=paint(c,1.34),low=paint(c,.658),trim=tier>1?gold:bronze;
  if(d.slot==='helm'){
    cyl(p,0,0,0,.273,.392,c,10,.892);
    blob(p,0,.182,0,.257,.166,.263,c);
    box(p,0,.061,.246,.418,.06,.064,iron);
    for(let i=-2;i<=2;i++)box(p,i*.057,-.089,.258,.029,.111,.059,iron);
    box(p,0,.098,.273,.046,.246,.043,trim);
    for(const s of [-1,1])blob(p,s*.267,.063,0,.061,.096,.091,trim,true);
    if(d.n%2)blob(p,0,.31,-.043,.063,.103,.251,low,true);
  }else if(d.slot==='cuirass'){
    cyl(p,0,-.026,0,.237,.501,c,10,1.373);
    cyl(p,0,.234,0,.186,.065,trim,9);
    for(const s of [-1,1]){
      soft(p,s*.311,.188,0,.268,.188,.399,edge,0,-s*.152);
      box(p,s*.324,.118,0,.248,.042,.386,trim,0,-s*.152);
      rod(p,[s*.247,.18,.201],[0,.021,.326],.023,trim,5);
    }
    cyl(p,0,-.209,0,.266,.061,low,10);blob(p,0,.058,.322,.063,.089,.054,trim,true);
  }else if(d.slot==='cloak'){
    for(let i=-2;i<=2;i++){
      box(p,i*.111,0,-.029*Math.abs(i),.144,.643,.072,i%2?c:edge,0,i*.103);
      box(p,i*.144,-.305,-.029*Math.abs(i),.149,.037,.083,trim,0,i*.103);
    }
    cyl(p,0,.286,0,.174,.138,low,9);
    blob(p,0,.224,.124,.074,.072,.046,trim,true);
  }else{
    for(const s of [-1,1]){
      const q=group(p,s*.152,0,0,s*.292);
      soft(q,0,-.174,.063,.239,.179,.401,low);
      box(q,0,-.259,.067,.239,.052,.384,iron);
      cyl(q,0,.014,0,.119,.38,c,7,1.142);
      cyl(q,0,.207,0,.153,.072,edge,7);
      cyl(q,0,.149,0,.144,.034,trim,7);
      soft(q,0,-.09,.169,.227,.123,.148,trim);
    }
  }
}

export function prizeModel(item,c){
  const root=group(),model=group(root),d=item&&blueprint[item.design];
  root.name=d?'Found '+d.name:'Found market key';
  const ink=d?rarityInk[item.tier]:c;
  if(d&&weapons.includes(d.slot)){
    armModel(model,d.slot,d,item.tier);
    if(d.slot==='bow'){
      rod(model,[0,.721,-.214],[0,-.721,-.214],.011,pearl,5);
      model.rotation.y=H;
    }
    model.rotation.z=-.412;
  }else if(d)armorModel(model,d,item.tier);
  else keyModel(model,ink);
  bake(model);
  const bounds=new Box3().setFromObject(model);
  const size=bounds.getSize(new Vector3());
  const length=d&&weapons.includes(d.slot)?.927:.547;
  const scale=length/Math.max(size.x,size.y,size.z);
  model.position.copy(bounds.getCenter(new Vector3())).multiplyScalar(-scale);
  model.scale.setScalar(scale);
  const gleam=group(root);
  ring(gleam,0,-.396,0,.269,.011,lit(ink),H,0,0,12);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    blob(gleam,Math.sin(a)*.311,(i%3)*.178-.319,Math.cos(a)*.311,.013,.037,.013,lit(i%2?ink:pearl),true);
  }
  bake(gleam);
  return root;
}

// The server can mark a shared room cleared before the private grant
// arrives. Only show equipment already delivered to this local knight.
export function revealChest(w,o,color,actor){
  const g=w.g,key=o.type==='market';
  const receipt=w.routeId+'/'+o.room;
  const expected=key?null:findId(receipt,g.s.id);
  const personal=actor===g.s.id;
  let age=0,wait=0,model=null,high=personal&&!g.third?0:1,sideX=0,sideZ=0;
  return (dt,near=true)=>{
    if(!near||w!==g.world){dispose(model);return null;}
    wait+=dt;
    if(!model){
      if(wait>3.5)return null;
      if(wait<.225)return true;
      const item=key?null:g.s.receipts?.['bell/'+receipt]&&g.s.bell.items.find(i=>i.id===expected);
      if(!key&&!item)return true;
      model=prizeModel(item,color);
      // Bring the prize to the open side of the owner's shoulder. Lock
      // this direction at the lift so turning cannot spin it around.
      const viewer=g.camera?.position||g.p;
      if(viewer){
        const sign=g.opt?.southpaw?-1:1;
        const gap=.398*sign/Math.max(.284,dist(viewer,o));
        sideX=(viewer.z-o.z)*gap;
        sideZ=(o.x-viewer.x)*gap;
      }
      w.dynamic.add(model);
    }
    age+=dt;
    const end=key?1.143:1.619;
    if(age>=end){dispose(model);return null;}
    const rise=smooth(age/.43),sink=smooth((age-end+.349)/.349);
    const receiver=personal?g.p:g.net?.actor?.(actor);
    const share=receiver&&(personal||receiver.space===w.id)&&dist(receiver,o)<2.73?sink*.84:0;
    high=damp(high,personal&&!g.third?0:1,11.52,dt);
    const viewer=g.camera?.position||g.p||o;
    model.rotation.y=Math.atan2(viewer.x-o.x,viewer.z-o.z)+.661*Math.sin(age*3.46-.679);
    model.rotation.z=(key?.221:.022)+Math.sin(age*5)*.07;
    const x=o.x+(share?(receiver.x-o.x)*share:0),z=o.z+(share?(receiver.z-o.z)*share:0);
    const drift=high*rise*(1-sink);
    const low=clamp(1.534+(g.p?.pitch||0)*.754,1.202,1.573);
    const lift=low+(1.988-low)*high;
    model.position.set(x+sideX*drift,o.y+.794+(lift-.794)*rise+.04*Math.sin(age*7)-sink*(lift-1.125),z+sideZ*drift);
    model.scale.setScalar((.09+.91*rise)*(1-sink)*(.706+.294*high));
    return true;
  };
}
