import {group,box,blob,cyl,ring,rod,lit,glass,bake,label,glow,join,v3} from './kit.js';
import {dist,TAU,clamp,damp,wrap} from './math.js';
import {rituals,roomById} from './bell-routes.js';
import {grateHot,grateOffsets,heatOK,clockHeat,jetOpen,prismGoal,bars,opLabel} from './bell-rituals.js';
import {H,slate,block,iron,pearl,bronze,honey,fire,blue,rose,pillar,arch,brazier,bell,emblem} from './bell-stone.js';
import {treasure} from './bell-chest.js';
import {clearGrip,gripPull,pullHeight} from './bell-contact.js';
const spark='#ffe37c',white='#fffce3';
function wheel(parent){
  const o=group(parent,0,1.171,.199);
  ring(o,0,0,0,.581,.076,bronze,0,0,0,16);
  for(let i=0;i<6;i++){
    const p=group(o);p.rotation.z=i*TAU/6;
    box(p,.311,0,0,.644,.086,.076,bronze);
    box(p,.614,0,0,.231,.093,.132,iron);
    if(i%3===0)cyl(p,.581,0,.142,.068,.299,honey,8,1,H);
  }
  cyl(o,0,0,0,.173,.239,iron,8,1,H);box(o,0,0,.144,.144,.144,.064,lit(spark),0,H/2);
  return bake(o);
}
function pit(parent){
  const m=group(parent);
  for(let i=0;i<5;i++){
    const shape=blob(m,(i%3-1)*.195,.246,Math.sin(i*4)*.196,.185,.517+(i%2)*.187,.121,lit(i%2?fire:honey),true);
    shape.rotation.z=.453*Math.sin(i*2);
  }
  return m;
}
export function pourBowl(parent){
  const a=group(parent);
  rod(a,[-.237,0,-.218],[.116,0,.097],.032,iron);
  cyl(a,.075,0,.103,.084,.142,bronze,9,1.93);
  cyl(a,.075,.073,.103,.157,.014,lit('#ffb52d'),9);
  return bake(a);
}
// Handles stay on the reach line while the swinging end of a chime moves
// away from it. The cord joins the two ends after every update.
function pullHandle(parent,type){
  const grip=group(parent);
  const radius=type==='chime'?.127:type==='rope'?.245:.189;
  const ink=type==='rope'?lit(spark):honey;
  ring(grip,0,.072,0,radius,.045,ink,0,0,0,16);
  cyl(grip,0,.09,0,.052,.328,'#693c2e',9);
  for(const y of [-.057,.241])cyl(grip,0,y,0,.071,.046,bronze,9);
  bake(grip);
  grip.name='Pull handle';
  grip.position.y=pullHeight(type,0);
  return grip;
}
function makeChime(active,n){
  const clapper=group(active,0,3.259,0);
  bell(clapper,0,-1.458,0,.814);
  // Repeat the gold sequence on the opposite face for walkers coming
  // back from the belfry. Match the angle of the tapered bronze casting.
  for(const side of [0,Math.PI])for(let j=0;j<n;j++){
    const inset=group(clapper,0,0,0,side+(j-(n-1)*.5)*.433);
    box(inset,0,-.79,.553,.143,.471,.115,lit(spark),0,0,-.219);
  }
  bake(clapper);clapper.name='Chime '+n;
  const grip=pullHandle(active,'chime');
  const cord=cyl(active,0,0,0,.035,1,bronze,7),top=v3(),base=v3();
  const light=ring(active,0,.079,0,.997,.038,lit(blue));
  return (time,bars,pull)=>{
    light.visible=bars>=n;
    const tilt=pull*.443+(light.visible?.086*Math.sin(time*4)*(1-pull):0);
    clapper.rotation.x=tilt;
    grip.position.y=pullHeight('chime',pull);
    top.set(0,3.259-1.521*Math.cos(tilt),-1.521*Math.sin(tilt));
    base.set(0,grip.position.y+.245,0);
    join(cord,top,base,.035);
  };
}
// The strike shares the host impact time with damage and the red ring.
// Gravity acts over the last 4.3 m. The winch then lifts the head clear.
export function forgeHeight(now,impact){
  if(!impact)return 4.3;
  const since=now-impact;
  if(since<0)return 4.3-4.905*Math.max(0,Math.sqrt(4.3/4.905)+since)**2;
  const rise=clamp((since-.181)/.748);
  return 4.3*rise**2*(3-2*rise);
}
function display(w,r,o,q,d){
  const b=w.g.bell,i=o.index,a=group(w.fixed,o.x,o.y,o.z,o.angle);
  const active=group(w.dynamic,o.x,o.y,o.z,o.angle);
  const getR=()=>b.route(r.key)||r;
  const state=()=>b.live(w.id)?.states?.[q.id]||{};
  const sol=()=>getR().solved[q.kind]||{};
  const time=()=>b.live(w.id)?.time||0;
  const pull=()=>{
    const h=b.live(w.id)?.heroes?.find(h=>h.channel===o.id&&!h.down);
    return h?gripPull(h.progress):0;
  };
  const opened=()=>o.type==='find'?w.g.s.bell.found.includes(r.id+'/'+o.id):getR().cleared.includes(q.id);
  const hide=()=>{
    if(sol().complete||opened()&&['cache','find','rope','drain','plate'].includes(o.type))return true;
    if(o.type==='hammer')return !!state().dropped;
    if(o.type==='wheel')return (sol().turns?.[i]||0)>=2;
    if(o.type==='drain')return !state().water||i!==(state().shining||0);
    return o.type==='rope'&&state().cool>time();
  };
  const title=()=>opLabel(o,q,getR(),state(),time(),b.me());
  const use=()=>o.type==='exit'?b.leave():b.use(o.id);
  const solid=(width,depth,height=1.25)=>w.solid(o.x,o.y+height/2,o.z,width,height,depth,{owner:o.id});
  const tick=[];
  let height=1.132;
  switch(o.type){
    case 'cache':
      treasure(w,o.id,o.x,o.y,o.z,0,opened,title,use,spark);active.removeFromParent();return;
    case 'find':{
      const m=group(active);
      cyl(m,0,.107,0,.177,.123,bronze,7,.646);
      blob(m,0,.25,0,.126,.24,.125,lit(spark),true);
      glow(m,0,.257,0,.387,spark);height=.671;
      tick.push((dt,t)=>{m.rotation.y=t;m.position.y=.129+.08*Math.sin(t*3.457);m.visible=!opened();});
      break;
    }
    case 'exit':
      arch(a,0,0,0,3.69,4.711,0,block,.449,.737);
      box(a,0,1.745,0,3.647,3.563,.196,d.cloth);
      for(let i=-4;i<=4;i++)box(a,i*.394,1.652,.119,.049,3.359,.066,bronze);
      for(const s of [-1,1])ring(a,s*.327,1.551,.213,.183,.067,bronze,0);
      label(a,r.key==='spire'?'Square':'Market',0,2.566,.24,2.782,.562,pearl,iron,0,'Headland');solid(3.724,.628,3.481);break;
    case 'font':{
      cyl(a,0,.149,0,.881,.271,block,8,.754);cyl(a,0,.536,0,.382,.539,slate,8);
      cyl(a,0,.818,0,.423,.374,bronze,12,1.703);cyl(a,0,1.021,0,.628,.059,lit(blue),12);
      const gem=blob(active,0,1.327,0,.159,.261,.144,lit(white),true);
      glow(a,0,1.35,0,.838,blue);
      tick.push((dt,t)=>{gem.rotation.y=t;gem.position.y=1.453+Math.sin(t*2)*.132;});
      solid(1.394,1.394);break;
    }
    case 'wheel':
    case 'drain':{
      const fight=o.type==='drain';
      cyl(a,0,.225,0,.454,.45,block,9,.637);
      box(a,0,.868,-.114,.421,1.477,.316,slate);
      const x=wheel(active);
      const shine=ring(active,0,1.168,.196,.793,.043,lit(spark),0);
      glow(shine,0,0,0,.793,spark);
      solid(.894,.768,1.643);
      const spray=group(active);
      const refuge=fight?ring(active,0,.17,0,2.523,.044,lit('#96f4f2'),H,0,0,28):null;
      if(!fight){
        arch(a,0,0,-.625,2.113,3.253,0,slate,.341,.637,false);
        cyl(a,0,2.353,-.476,.327,.518,bronze,9,1,H);
        for(let i=-2;i<=2;i++){
          const u=i*.181;rod(spray,[0,2.343,-.102],[u,1.591,2.486],.102,lit(i%2?blue:'#a5f0fe'),6,.76);
          rod(spray,[u,1.591,2.486],[u*2,0,5.114],.114,lit(i%2?blue:'#83bfee'),6,.429);
        }
        bake(spray);
        for(const t of [-1,1])box(a,t*.969,.066,2.349,.057,.063,5.215,bronze);
      }
      tick.push((dt,t,p,s)=>{
        const n=p.turns?.[i]||0;
        if(!fight){spray.visible=jetOpen(t,i)&&n<2;spray.scale.z=.963+.114*Math.sin(t*25);}
        if(refuge){
          refuge.visible=s.water>0&&!opened();
          refuge.position.y=.105+Math.max(0,(s.water||0)*.259-.08);
        }
        shine.visible=fight?s.water>0&&i===(s.shining||0):n<2;
        x.rotation.z=damp(x.rotation.z,fight?(s.shining||0)*H:n*2.217,7,dt);
        o.spin=x.rotation.z;
      });break;
    }
    case 'mirror':{
      cyl(a,0,.45,0,.386,.89,bronze,9,.539);
      const disk=group(active,0,1.444,0);
      cyl(disk,0,0,0,.663,.172,iron,12,1,H);
      for(const t of [-1,1])cyl(disk,0,0,t*.091,.557,.039,lit(t>0?white:blue),12,1,H);
      for(const s of [-1,1])rod(a,[0,.573,0],[s*.664,1.429,0],.071,bronze);
      bake(disk);
      const beam=cyl(active,0,0,0,.042,1,lit(spark),6);
      const good=cyl(active,0,0,0,.057,1,lit(blue),6);
      const yaw=-Math.atan2(-o.x+q.x,o.z-q.z+4.421);
      const match=prismGoal(q,i);
      box(a,0,.06,0,1.179,.092,1.167,d.wall);
      tick.push((dt,t,p)=>{
        const n=p.mirrors?.[i]||0;
        const goal=yaw+(n-match)*H;
        disk.rotation.y+=wrap(goal-disk.rotation.y)*clamp(dt*12);
        const pos=v3(-Math.sin(disk.rotation.y),0,-Math.cos(disk.rotation.y)).multiplyScalar(n===match?7.326:3.875);
        pos.y=1.443;
        beam.visible=n!==match;good.visible=!beam.visible;
        join(beam.visible?beam:good,v3(0,1.444,0),pos,beam.visible?.034:.059);
      });solid(1.267,.856,1.469);break;
    }
    case 'crystal':
      cyl(a,0,.431,0,.576,.872,bronze,8,.489);
      blob(a,0,1.44,0,.482,.826,.479,lit(blue),true);glow(a,0,1.479,0,.961,blue);solid(1.056,1.016,1.862);break;
    case 'soul':{
      emblem(a,0,.049,0,.827,bronze,6);
      const soul=group(active);
      blob(soul,0,0,0,.19,.284,.182,lit('#b2f7fb'),true);
      cyl(soul,0,-.411,0,.064,.614,lit(blue),7,3.187);glow(soul,0,-.173,0,.729,blue);
      ring(soul,0,.257,0,.208,.026,lit(pearl));
      tick.push((dt,t,p,s)=>{
        const goal=s.soul||p.soul||o;
        soul.position.set(goal.x-o.x,1.461+.162*Math.sin(t*4.2),goal.z-o.z);
        soul.visible=!p.complete;
      });break;
    }
    case 'light':{
      arch(a,0,0,0,3.179,4.264,0,block,.511,.43);
      for(const t of [-1,1]){
        box(a,t*1.344,1.177,0,.081,2.416,.082,lit(pearl));
        glow(a,t*1.342,1.389,0,.921,spark);
      }
      emblem(a,0,.027,0,1.51,pearl,7);break;
    }
    case 'anvil':{
      cyl(a,0,.316,0,.513,.624,'#673949',9,.857);
      box(a,0,.853,0,.626,.449,.454,iron);box(a,0,1.049,0,1.368,.184,.645,slate);
      rod(a,[-.633,.989,0],[-1.106,1.083,0],.167,slate,7,.09);
      box(a,0,1.181,0,.786,.081,.217,lit(fire));
      const metal=box(active,0,1.18,0,.794,.087,.222,lit(white));
      const line=box(active,0,1.783,0,1.161,.113,.103,lit(honey));
      const light=glow(active,0,1.239,0,.921,white);
      tick.push((dt,t,p)=>{metal.visible=heatOK(t)&&!p.complete;light.visible=metal.visible;line.visible=!p.complete;line.scale.x=.071+clockHeat(t)*1.3;});
      solid(1.746,.823);break;
    }
    case 'pot':{
      cyl(a,0,.528,0,.529,1.027,iron,10,1.31);cyl(a,0,1.043,0,.594,.057,lit(honey),10);
      for(const s of [-1,1])brazier(a,s*.993,0,-.183,fire,1.081);
      const ladle=pourBowl(active);
      ladle.position.set(0,1.126,.433);
      tick.push((dt,t,p)=>{
        ladle.visible=!b.live(w.id)?.heroes?.some(h=>h.carry===o.room)&&!p.complete;
      });
      for(let j=0;j<3;j++){
        const x=q.x-o.x,z=q.z-o.z+grateOffsets[j],length=q.w-.967;
        box(a,x,.065,z,length,.116,1.571,iron);
        for(let k=0;k<5;k++)box(a,x,.138,z-.641+.321*k,length,.068,.091,bronze);
        const flames=group(active,x,.151,z);
        for(let k=0;k<19;k++)pit(flames).position.set((k-9)*1.126,0,(k%2)*.664-.34);
        box(flames,0,.029,0,length,.069,1.432,lit(fire));bake(flames);
        tick.push((dt,t,p)=>{flames.visible=!p.complete&&grateHot(t,j);flames.scale.y=.853+.253*Math.sin(t*21.1);});
      }
      solid(1.383,1.37);break;
    }
    case 'mould':{
      box(a,0,.482,0,1.734,.961,1.102,block);
      box(a,0,.968,0,1.377,.08,.683,iron);
      const fill=box(active,0,1.022,0,1.263,.061,.612,lit(honey));
      tick.push((dt,t,p)=>{fill.visible=!!p.complete;});solid(1.784,1.203);break;
    }
    case 'hammer':{
      const grip=pullHandle(active,'hammer');
      const cable=rod(active,[0,1.294,0],[0,6.067,0],.048,bronze);
      for(const t of [-1,1]){
        pillar(a,q.x-o.x+t*4.94,0,q.z-o.z,6.112,.491,iron);
        w.solid(q.x+t*4.94,q.y+3.056,q.z,1.187,6.112,1.187);
      }
      box(a,q.x-o.x,6.067,q.z-o.z,10.141,.834,.761,iron);
      const weight=group(active,q.x-o.x,4.272,q.z-o.z);
      box(weight,0,.537,0,2.976,1.073,2.531,iron);
      box(weight,0,.176,0,3.037,.211,2.578,bronze);
      cyl(weight,0,3.468,0,.239,5.55,bronze,8);
      const ring1=ring(active,q.x-o.x,.054,q.z-o.z,4.316,.059,lit(rose));
      bake(weight);weight.name='Forge hammer';
      let impact=0;
      tick.push((dt,t,p,s)=>{
        grip.position.y=pullHeight('hammer',pull());
        cable.scale.y=6.067-(grip.position.y+.235);
        cable.position.y=6.067-cable.scale.y/2;
        cable.visible=grip.visible=!p.complete;
        if(s.dropped)impact=s.dropped;
        weight.position.y=forgeHeight(t,impact);
        ring1.visible=!p.complete;
      });break;
    }
    case 'chime':{
      arch(a,0,0,0,2.491,3.934,0,slate,.358,.474,false);
      for(const side of [-1,1])w.solid(o.x+side*1.4245,o.y+1.279,o.z,.423,2.558,.541);
      const swing=makeChime(active,bars(q)[i]);
      tick.push((dt,t,p)=>swing(t,p.bars,pull()));break;
    }
    case 'plate':{
      cyl(a,0,.023,0,1.793,.063,iron,12);ring(a,0,.086,0,1.76,.088,bronze);
      const litPlate=emblem(active,0,.112,0,1.519,lit(honey),7);bake(litPlate);
      const heat=ring(active,0,.107,0,1.666,.052,lit(fire),H,0,0,14);
      tick.push((dt,t,p,s)=>{
        const cooling=(s.cooldown?.[i]||0)-t;
        litPlate.visible=!opened()&&cooling<=0;
        heat.visible=!opened()&&cooling>0;
        if(heat.visible){const r=clamp(cooling/14.775,.035,1);heat.scale.setScalar(1.666*r);}
      });break;
    }
    case 'rope':{
      const rope=pullHandle(active,'rope');
      const cord=rod(active,[0,1.4,0],[0,11.885,0],.053,bronze);
      const metal=bell(active,q.x-o.x,9.119,q.z-o.z,2.863,bronze);bake(metal);
      const shield=ring(active,q.x-o.x,.114,q.z-o.z,2.853,.109,lit(blue));
      tick.push((dt,t,p,s)=>{
        shield.visible=s.bellUntil>t;
        const y=shield.visible?2.878:9.454;
        metal.position.y=damp(metal.position.y,y,shield.visible?12:3,dt);
        const tug=pull();rope.position.y=pullHeight('rope',tug);
        cord.scale.y=11.885-(rope.position.y+.258);cord.position.y=11.885-cord.scale.y/2;
        cord.visible=rope.visible=!opened()&&(!(s.cool>t)||tug>.076);
      });break;
    }
  }
  if(o.type==='cache')return;
  if(rituals[q.kind]&&!['crystal','light'].includes(o.type)){
    const jewel=group(active,0,2.611,0);
    box(jewel,0,0,0,.239,.239,.239,lit(spark),0,H*.5);
    tick.push((dt,t,p)=>{jewel.visible=!p.complete&&(o.type!=='wheel'||(p.turns?.[i]||0)<2);jewel.rotation.y=t;jewel.position.y=2.622+.084*Math.sin(t*3.229);});
  }
  if(o.type!=='plate'){
    const item=w.focus(o.id,o.x,o.y+height,o.z,title,use,{r:o.reach,size:o.type==='exit'?1.14:.833,hidden:hide,
      front:p=>clearGrip(w,p,o,o.focusPos||o),through:true,bias:-.14});
    if(o.type==='soul')tick.push((dt,t,p,s)=>{
      const pt=s.soul||p.soul||o;
      item.x=pt.x;item.z=pt.z;o.focusPos=pt===o?null:pt;
      w.hot.relocate(item,3);
    });
  }
  if(!tick.length&&!active.children.length)active.removeFromParent();
  if(tick.length){
    const update=(dt,pos)=>{
      active.visible=dist(pos,o)<42;
      if(!active.visible)return;
      const p=sol(),s=state(),t=time();
      for(const fn of tick)fn(dt,t,p,s);
    };
    w.update.push(update);update(.1,w.spawn);
  }
}
export function drawFixtures(w,r,d){
  for(const o of w.devices.values())display(w,r,o,roomById(r,o.room),d);
  if(r.key==='quay'){
    const q=r.layout.rooms.find(q=>q.kind==='guardian');
    const lake=box(w.dynamic,q.x,q.y-.065,q.z,q.w,.14,q.d,glass('#399bd1'));
    w.update.push(dt=>{
      const live=w.g.bell.live(w.id),state=live?.states?.[q.id],level=state?.water||0;
      lake.position.y=damp(lake.position.y,q.y-.1+level*.259,2,dt);lake.visible=lake.position.y>q.y-.04;
    });
  }
}
