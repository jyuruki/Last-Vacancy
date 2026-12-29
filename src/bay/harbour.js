import {group,box,join,cyl,soft,blob,ring,face,rod,bake,lit,label,paint} from './kit.js';
import {clamp,dist,damp,offset,TAU} from './math.js';
import {cream,bone,ink,brass,pine,wood,art,plant} from './props.js';
import {Person} from './people.js';
import {SEA,stations,rocks,rockBeds,rods} from './fish-data.js';
import {fishModel,rodModel} from './fish-art.js';
import {SeaLife} from './sea-life.js';
import {Wake} from './wake.js';
import {deckFrame,helm,onDeck,wheelTurn} from './boat-fit.js';
import {PuffinPanel} from './puffin-panel.js';
import {markers} from './hull-fit.js';
import {wharf,atPier,handrails,hullSections} from './boating.js';


const H=Math.PI/2,deck='#d5a474',deep='#24576b',orange='#e47733',white='#ecf0e8';
function buoy(p,x,z,c,size=1){
  const a=group(p,x,SEA,z);
  cyl(a,0,.142,0,.394,.421,c,10,.819);cyl(a,0,.314,0,.336,.067,white,10);
  cyl(a,0,.446,0,.27,.177,c,10,.789);cyl(a,0,.557,0,.051,1.136,ink,8);
  cyl(a,0,1.128,0,.127,.174,lit('#fff5b5'),7);
  a.scale.setScalar(size);return a;
}
export function makeHarbour(system,w){
  const g=w.g,p=w.fixed;
  for(const [i,r] of rocks.entries()){
    blob(p,r.x,SEA-.388,r.z,r.r,r.h+1.047,r.r*.938,i%2?'#6b7c79':'#767778',true);
    for(let j=0;j<4;j++){
      const a=i*8.327+j*1.58;
      blob(p,r.x+Math.cos(a)*r.r*.876,SEA-.036,r.z+Math.sin(a)*r.r*.882,.681,.341,.331,'#708b5f',true);
    }
  }
  for(const q of rockBeds)for(let j=0;j<9;j++){
    const k=q.r*(.73+.243*Math.sin(7*j)),x=q.x+Math.sin(j*2.467)*k,z=q.z+Math.cos(j*2.467)*k;
    for(let n=0;n<3;n++)blob(p,x+Math.sin(n)*.515,SEA+.008,z+Math.cos(n)*.641,.526,.026,.162,n%2?'#82a254':'#77935a',true).rotation.y=j+n;
  }
  for(const [x,z,r] of markers){
    buoy(p,x,z,r>1.15?'#39a378':orange,r);
  }
  const life=new SeaLife(w);
  const holders=[];
  for(const [i,spot] of stations.entries()){
    const a=group(p,spot.x,spot.y,spot.z,-spot.yaw);
    const sign=i===0?-1:1,side=.701*sign;
    box(a,side,.39,.091,.124,.796,.124,wood);
    const mount=rodModel(group(w.dynamic,spot.x,spot.y,spot.z,-spot.yaw),'cane');holders.push({mount,spot});mount.position.set(side,.614,.069);mount.rotation.x=-.373;
    cyl(a,side,.728,.02,.083,.279,deep,9);
    cyl(a,side,.846,.018,.087,.029,brass,9);
    box(a,side,.576,.173,.472,.23,.057,pine);
    label(a,'FISH',side,.578,.208,.394,.151,cream);
    const at=offset(spot,spot.yaw,side,-.076,.964);
    w.solid(at.x,spot.y+.427,at.z,.187,.85,.187,{owner:'rod'+spot.id});
    w.focus('rod'+spot.id,at.x,at.y,at.z,'Fish · '+spot.name,()=>system.shoreside(spot.id),
      {size:.66,r:2.47,owner:'rod'+spot.id,sub:()=>system.occupied(spot.id)?'Angler here':'Choose a cast'});
  }
  const landing=group(p,wharf.x,0,wharf.z);
  for(let i=-3;i<=3;i++){
    box(landing,i*.384,.058,.352,.371,.064,.446,white);
    if(Math.abs(i)===3)cyl(landing,i*.384,.302,.433,.123,.537,ink,10);
  }
  box(landing,-1.722,.551,.173,.156,1.057,.163,deep);
  ring(landing,-1.722,.937,.053,.317,.089,orange,0);
  for(let n=0;n<4;n++)box(landing,-1.722+Math.cos(n*H)*.327,.937+Math.sin(n*H)*.327,.053,.155,.139,.139,white,0,n*H);
  box(landing,-1.72,1.584,.166,1.637,.523,.106,deep);
  label(landing,'LAUNCH',-1.72,1.585,.102,1.541,.429,cream,null,Math.PI);
  w.solid(wharf.x-1.724,.883,wharf.z+.173,.191,1.761,.186,{owner:'launchPost'});
  w.focus('launchPost',wharf.x-.48,1.038,wharf.z+.529,()=>atPier(system.boat)?'Board Puffin':'Call launch',
    ()=>system.board(),{r:3.148,size:1.33,owner:'launchPost',sub:()=>system.boat.seats.filter(Boolean).length+' / 4 aboard'});
  const art=new BoatArt(w.dynamic);
  system.boatArt=art;
  let timer=0;w.update.push((dt,eye)=>{
    timer-=dt;if(timer>0)return;timer=1/24;
    for(const {mount,spot} of holders)mount.visible=dist(eye,spot)<42&&!system.occupied(spot.id);
    life.tick(g.elapsed,eye,system.boat);
    const uniforms=w.sea?.material.uniforms;
    if(uniforms?.clearWater){
      let watching=false;
      for(const s of system.lines.values())if(dist(eye,s.spot)<6){watching=true;break;}
      uniforms.clearWater.value=damp(uniforms.clearWater.value,watching?1:0,8.466,1/24);
      if(!watching&&uniforms.clearWater.value<.015)uniforms.clearWater.value=0;
    }
  });
  w.cleanup.push(()=>{if(system.boatArt===art)system.boatArt=null;});
}
export function outfitter(system,w,l,p){
  if(l.id!=='fish')return;
  const g=w.g;
  box(p,0,.007,0,l.w-.4,.021,l.d-.4,'#ba956b');
  for(let i=-19;i<=19;i++)box(p,0,.027,i*.422,20.592,.034,.414,paint('#b7916b',.941+Math.sin(i*7)*.113));
  for(const s of [-1,1])for(let j=-1;j<=1;j++){
    const x=s*10.283,z=j*5.346;
    box(p,x,1.824,z,.111,3.671,.133,pine);
    if(j!==0)art(p,x-s*.107,1.614,z,2.606,1.434,-s*H,j===1?0:2);
  }
  box(p,0,1.697,-8.173,12.807,3.462,.126,deep);
  label(p,'SALTGLASS',0,2.421,-8.088,6.96,1.057,bone,null,0,'Headland');
  label(p,'RODS  ·  REELS  ·  CHARTS',0,1.524,-8.074,5.36,.382,cream);
  for(const s of [-1,1]){
    plant(p,s*8.79,0,-6.65,1.466,orange);
    for(let i=0;i<4;i++){
      const x=s*(8.32-i*1.04);
      ring(p,x,3.05,-.377,.367,.072,orange,0);rod(p,[x,3.19,-.377],[x,3.734,-.377],.025,bone);
    }
  }
  const desk=-4.326;
  box(p,0,.594,desk,7.244,1.124,1.347,pine);
  for(let i=-4;i<=4;i++)box(p,i*.787,.588,desk+.687,.76,.909,.042,wood);
  box(p,0,1.137,desk,7.366,.124,1.429,cream);
  label(p,'TACKLE',0,.628,desk+.719,2.196,.556,bone);
  const clerk=new Person(p,{skin:4,hair:1,beard:2},{top:'polo',bottom:'jeans'},'town',{apron:'#304963'});
  clerk.root.position.set(0,.072,desk-1.146);clerk.root.userData.mobile=true;
  w.solid(l.x,.643,l.z-desk,7.367,1.205,1.42,{owner:'fishDesk'});
  w.focus('fishDesk',l.x,1.209,l.z-desk-.861,'Fish Hall · Tackle',()=>g.tackle(),{r:3.107,size:1.52,owner:'fishDesk'});
  for(const [i,type] of Object.keys(rods).entries()){
    const x=(i-1.5)*3.795,z=.472,q=group(p,x,0,z);
    box(q,0,.361,0,2.68,.662,1.284,deep);
    box(q,0,.672,0,2.74,.104,1.375,bone);
    for(let j=-2;j<=2;j++){
      const a=rodModel(q,type);a.position.set(j*.374,.863,-.072);a.rotation.z=j*.076;a.rotation.x=-.109;
      cyl(q,j*.374,.783,-.057,.103,.166,pine,9);
    }
    label(q,rods[type].name,0,.382,.653,2.328,.337,cream);
    const key='tackle'+i;
    w.solid(l.x-x,.412,l.z-z,2.74,.822,1.375,{owner:key});
    for(let j=0;j<2;j++)w.focus(key+'edge'+j,l.x-x,1.181,l.z-z+.614*(j?-1:1),'Inspect '+rods[type].name,()=>g.tackle(type),
      {size:1.224,r:2.683,owner:key,sub:()=>g.s.fish.gear.includes(type)?'Owned':'$'+rods[type].cost});
  }
  for(const side of [-1,1]){
    const x=8.234*side,z=4.611,a=group(p,x,0,z);
    box(a,0,.887,0,2.449,1.731,.671,pine);
    box(a,0,1.278,.361,2.316,.756,.106,'#366983');
    const fish=fishModel(a,{kind:side<0?'scup':'tunny',mark:724});
    fish.root.position.set(0,1.321,.431);fish.root.scale.setScalar(1.38);
    label(a,'FIELD JOURNAL',0,.671,.361,2.08,.264,cream);
    w.solid(l.x-x,.941,l.z-z,2.482,1.79,.924,{owner:'fishBook'+side});
    w.focus('fishBook'+side,l.x-x,1.219,l.z-z-.534,'Fish journal',()=>g.fishJournal(),{r:2.433,size:.916});
  }
  return true;
}
export class BoatArt{
  constructor(p){
    const a=this.root=group(p),hull=this.hull=group(a);
    const points=hullSections;
    for(let i=1;i<points.length;i++){
      const [u,l]=points[i-1],[v,r]=points[i];
      for(const s of [-1,1]){
        const q=(x,z,y,k=1)=>[s*x*k,y,-z],index=s>0?[0,1,2,0,2,3]:[0,2,1,0,3,2];
        face(hull,[q(l,u,.662),q(r,v,.662),q(r,v,.662,0),q(l,u,.662,0)],deck,index);
        face(hull,[q(l,u,-.34,.816),q(r,v,-.34,.816),q(r,v,.624),q(l,u,.624)],deep,index);
        face(hull,[q(l,u,.556),q(r,v,.556),q(r,v,.829),q(l,u,.829)],cream,index);
        face(hull,[q(l,u,.321,.943),q(r,v,.321,.943),q(r,v,.449,.971),q(l,u,.449,.971)],orange,index);
        rod(hull,q(l,u,.839),q(r,v,.839),.067,white);
        if(i>=3){
          rod(hull,q(l,u,1.224),q(r,v,1.224),.023,ink);
          rod(hull,q(l,u,.822),q(l,u,1.224),.024,ink);
        }
      }
    }
    for(let i=-5;i<=4;i++)box(hull,0,.665,i*.406,2.006,.026,.017,wood);
    box(hull,0,.329,2.957,1.973,.967,.121,deep);
    box(hull,0,.818,2.964,2.082,.096,.161,white);
    label(hull,'PUFFIN',0,.51,3.023,1.688,.209,cream);
    for(const [i,[x,z]] of handrails.entries()){
      const b=group(hull,x,0,-z);
      box(b,0,.842,0,.694,.333,.514,cream);
      soft(b,0,1.014,0,.706,.121,.542,i===0?orange:'#397675');
      if(i===0){soft(b,0,1.262,.277,.691,.534,.156,cream);soft(b,0,1.268,.183,.642,.422,.088,'#397675');}
    }
    box(hull,-.512,1.04,-1.381,.788,.737,.449,cream);
    box(hull,-.512,1.417,-1.346,.824,.143,.563,ink);
    this.panel=new PuffinPanel(a);
    cyl(hull,helm.x,helm.y,-1.089,.052,.259,brass,12,1,H);
    this.steering=group(a,helm.x,helm.y,helm.z);
    ring(this.steering,0,0,0,helm.r,.022,ink,0);
    for(let j=0;j<3;j++)rod(this.steering,[0,0,0],[Math.cos(j*TAU/3)*.181,Math.sin(j*TAU/3)*.181,0],.018,white);
    cyl(this.steering,0,0,0,.043,.131,brass,9,1,H);
    bake(this.steering);
    for(const s of [-1,1]){
      box(hull,s*1.193,.913,.349,.171,.107,.146,lit(s>0?'#49ffb2':'#f65845'));
      for(let i=0;i<3;i++){
        const z=.281+i*.454;
        cyl(hull,s*1.24,.365,z,.114,.553,cream,9);
        rod(hull,[s*1.179,.796,z],[s*1.24,.516,z],.014,wood,5);
      }
    }
    ring(hull,.361,.796,.228,.333,.087,orange,H);
    for(let i=0;i<4;i++)box(hull,.361+Math.cos(i*H)*.333,.801,.228+Math.sin(i*H)*.333,.149,.18,.148,cream);
    this.motor=group(a,0,.586,3.022);
    soft(this.motor,0,.284,.061,.644,.518,.481,ink);box(this.motor,0,.236,.301,.65,.086,.031,orange);
    box(this.motor,0,-.332,.094,.336,.927,.244,ink);
    rod(hull,[-.061,1.224,-3.163],[.061,1.224,-3.163],.023,ink);
    box(hull,0,.814,-3.122,.175,.126,.586,ink);
    cyl(hull,0,.932,-2.772,.097,.237,brass,10);
    cyl(hull,0,1.052,-2.772,.117,.073,white,10);
    rod(hull,[0,.976,-2.772],[0,.893,-3.414],.016,cream);
    bake(this.motor);bake(hull);
    this.wake=new Wake(p);
    this.cable=cyl(p,0,0,0,.017,1,cream,7);
    const hook=this.anchor=group(p);
    ring(hook,0,0,0,.061,.014,brass,0);
    rod(hook,[0,0,0],[0,-.303,0],.026,ink);
    rod(hook,[-.112,-.119,0],[.112,-.119,0],.021,ink);
    for(const s of [-1,1]){
      rod(hook,[0,-.304,0],[s*.182,-.214,0],.028,ink);
      rod(hook,[s*.177,-.239,0],[s*.198,-.133,0],.057,ink,5,.056);
    }
    bake(hook);
  }
  render(b,t,eye){
    const a=this.root;
    const n=dist(eye,b);a.visible=n<116;
    this.wake.render(b,t,eye);this.cable.visible=this.anchor.visible=n<48;
    if(!a.visible)return;
    const frame=deckFrame(b,t);
    a.position.copy(frame);
    a.rotation.set(frame.pitch,-frame.yaw,frame.roll,'YXZ');
    this.panel.show(b,n<6.6);
    this.motor.rotation.y=b.steer*.598;this.steering.rotation.z=wheelTurn(b.steer);
    if(this.cable.visible){
      const top=onDeck(frame,0,.886,-3.391);
      const dt=Math.max(0,t-(this.last??-9));this.last=t;
      if(dt>1||this.serial!==b.serial)this.drop=+b.anchor;
      this.serial=b.serial;
      this.drop=clamp(this.drop+dt*(b.anchor?.879:-1.371));
      const depth=this.drop**1.756;
      const end=offset(top,b.yaw,0,-Math.min(.946,Math.abs(b.v)*.152)*depth,-.187-depth*(top.y-SEA+4.993));
      this.anchor.position.copy(end);this.anchor.rotation.y=-b.yaw;
      join(this.cable,top,end,.015);
    }
  }
}
