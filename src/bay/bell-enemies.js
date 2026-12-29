import {group,box,blob,cyl,ring,shadow,rod,lit,bake,paint,v3,join} from './kit.js';
import {dist,TAU,clamp,damp,wrap} from './math.js';
import {H,slate,iron,pearl,bronze,honey,fire,blue,rose} from './bell-stone.js';
import {armModel} from './bell-arms.js';
import {elbow} from './people.js';
import {attackMotion} from './bell-motion.js';
import {enemyDef,isGuardian} from './bell-foes.js';
const voidInk='#1e182b',mask='#beb0a1',patina='#51878b';

function biped(a,kind){
  const dark=kind==='executioner',mage=kind==='cantor'||kind==='choir'||kind==='bellkeeper',ranger=kind==='lancer';
  const keeper=kind==='bellkeeper',leader=kind==='captain'||keeper||dark;
  const robe=kind==='choir'?'#e3bc72':keeper?'#814558':mage?'#4c4284':dark?'#372139':ranger?'#326179':'#7d293d';
  const shine=mage?blue:dark?fire:leader?honey:rose,mat=dark?'#4f4246':mage?'#464261':ranger?'#5c6276':'#4b4557';
  const main=group(a),chest=group(main,0,1.074,0),head=group(chest,0,.607,.012);
  const cape=group(main,0,1.411,-.184);
  for(let i=-3;i<=3;i++){
    const scale=(mage?1.383:1)-Math.abs(i)*.054;
    box(cape,i*.093,-scale/2,-.042-(i%2===0?.037:0),.15,scale,.061,paint(robe,i%2?.83:1),0,i*.071);
  }
  box(cape,0,-.302,-.12,.181,.181,.067,bronze,0,H*.5);bake(cape);
  cyl(chest,0,.103,0,.263,.579,mat,8,1.389).scale.z=.196;
  cyl(chest,0,-.122,0,.285,.103,bronze,8,1.027).scale.z=.213;
  cyl(chest,0,-.279,0,.376,.311,robe,10,.681).scale.z=.279;
  for(let j=-1;j<2;j++)box(chest,0,.076+j*.064,.209,.472,.048,.068,j===0?bronze:paint(mat,1.422));
  blob(chest,0,.189,.272,.089,.141,.067,lit(shine),true);
  box(chest,0,.297,.242,.332,.036,.062,bronze);
  for(const s of [-1,1]){
    blob(chest,s*.339,.311,0,leader?.249:.193,.193,.227,mat,true);
    cyl(chest,s*.352,.278,0,leader?.253:.191,.076,leader?bronze:mask,8,.95);
    if(leader)for(let j=0;j<2;j++)cyl(chest,s*(.419+j*.049),.478,-.093+j*.181,.067,.352,dark?iron:bronze,5,.039,0,-s*.39);
    box(chest,s*.181,.301,.221,.302,.055,.039,bronze,0,s*.527);
    if(leader)box(chest,s*.289,-.217,0,.138,.336,.345,mat,0,s*.244);
  }
  if(mage){
    cyl(chest,0,-.478,0,.466,.836,robe,12,.611);
    for(let i=0;i<8;i++){
      const k=group(chest,0,-.874,0,i*TAU/8);
      box(k,0,.411,.377,.047,.855,.037,bronze,0,0,-.189);
    }
    cyl(head,0,.016,0,.339,.496,robe,8,.637);
    cyl(head,0,.358,0,.224,.217,robe,8,.061);
    blob(head,0,0,.192,.206,.24,.137,voidInk,true);
    ring(head,0,.075,.065,.389,.029,bronze,0,0,0,12);
    for(let j=0;j<7;j++)box(head,Math.cos(j*TAU/7)*.394,.075+Math.sin(j*TAU/7)*.394,.074,.083,.083,.099,lit(shine),0,H/2);
  }else{
    cyl(head,0,.014,0,.241,.411,dark?voidInk:mat,9,.934);
    cyl(head,0,.245,0,.229,.138,mat,9,.321);
    box(head,0,.031,.209,.397,.115,.127,voidInk);
    box(head,0,-.104,.19,.301,.169,.163,paint(mat,1.359));
    for(let j=-2;j<=2;j++)box(head,j*.045,-.109,.278,.013,.123,.021,voidInk);
    box(head,0,.124,.253,.074,.285,.053,dark?bronze:mask);
    for(let s of [-1,1]){
      const horn=group(head,s*.191,.133,.024);
      rod(horn,[0,0,0],[s*.115,.101,-.058],.079,bronze,7,.647);
      rod(horn,[s*.115,.101,-.058],[s*.146,leader?.461:.288,-.143],.052,bronze,7,.074);
    }
    if(leader)cyl(head,0,.197,0,.267,.066,bronze,8,.952);
  }
  for(const s of [-1,1])box(head,s*.093,.044,mage?.302:.283,.113,.036,.059,lit(shine),0,s*.149);
  bake(head);bake(chest);
  const upper=[],lower=[],legs=[];
  for(const s of [-1,1]){
    const leg=group(main,s*.172,.87,0);
    cyl(leg,0,-.211,0,.144,.444,voidInk,8,1.103);
    cyl(leg,0,-.614,0,.123,.459,mat,9,1.155);
    box(leg,0,-.383,.108,.219,.238,.135,bronze,0,H*.5);
    box(leg,0,-.786,.092,.254,.186,.432,mat);bake(leg);legs.push(leg);leg.visible=!mage;
    upper.push(cyl(main,0,0,0,.121,1,mat,8,1.046));
    lower.push(cyl(main,0,0,0,.086,1,leader?bronze:mat,8,1.319));
  }
  const wings=[];
  if(keeper){
    for(const sign of [-1,1]){
      const wing=group(main,sign*.244,1.413,-.208);
      for(let j=0;j<9;j++){
        const length=1.536-j*.111;
        const feather=group(wing);feather.rotation.z=sign*(-.811-j*.168);
        cyl(feather,0,length*.5,-j*.023,.117,length,j%2?bronze:mask,5,.168);
        box(feather,0,length*.863,.041-j*.023,.043,.157,.025,lit(honey));
      }
      wings.push(bake(wing));
    }
    const halo=group(main,0,1.418,-.524);
    ring(halo,0,0,0,.926,.064,bronze,0);
    for(let i=0;i<12;i++)box(halo,Math.cos(i*TAU/12)*.928,Math.sin(i*TAU/12)*.929,0,.197,.036,.057,lit(pearl),0,i*TAU/12);
    bake(halo);
  }
  let tool,pike;
  if(dark){
    tool=group(main);cyl(tool,0,.269,0,.059,1.916,iron,8);
    box(tool,0,.854,0,.96,.453,.441,mat);
    for(const s of [-1,1]){
      box(tool,s*.403,.859,0,.173,.557,.559,bronze);
      box(tool,s*.356,.844,0,.043,.599,.584,lit(fire));
    }
    bake(tool);
  }else if(ranger){
    tool=group(main);pike=group(tool);
    cyl(pike,0,1.228,0,.043,3.974,bronze,7);
    cyl(pike,0,3.211,0,.072,.253,iron,8);
    cyl(pike,0,3.39,0,.117,.491,mask,5,.002);bake(pike);
  }else tool=armModel(main,mage?'staff':leader?'axe':'sword');
  const shield=mage||ranger||leader?null:armModel(main,'shield');
  tool.name='weapon';
  const fist=[-1,1].map(()=>blob(main,0,0,0,.102,.141,.113,voidInk,true));
  main.scale.setScalar(dark?1.593:keeper?1.572:leader?1.191:1);
  const motion=attackMotion();
  return (e,t,wind,hit)=>{
    const f=e.walk||0,wave=Math.sin(t*9+e.x)*f;
    const m=motion(e.attack,t,e.stun),slash=m?.type==='arc',thrust=m?.type==='line';
    const drive=m?.drive||0,raised=m?.lift||0,across=slash?m.sweep:0;
    const heavy=m?.heavy,slump=clamp(e.stun*3),impact=clamp(hit*7);
    const step=ranger&&thrust?drive*.372:drive*.216;
    main.position.z=ranger&&thrust?Math.sin(step)*.865:0;
    main.position.y=mage?.104+.074*Math.sin(t*2.393):Math.abs(wave)*.072-.858*(1-Math.cos(step));
    const lean=impact*-.479+slump*.761+.189*f+.171*drive;
    chest.position.z=.092*drive-.052*raised;
    chest.rotation.x=lean;
    chest.rotation.y=(slash?-.59:.108)*raised+(ranger||leader&&!mage?-.503:.389)*drive+.424*across;
    head.rotation.z=.054*Math.sin(t*2.607)+.139*slump;
    cape.rotation.x=.182+.38*f+.072*Math.sin(t*4)+.244*drive;
    for(const [j,l] of legs.entries())l.rotation.x=(j===0?1:-1)*(wave*.64+step-raised*.093)+slump*(j?-.79:.57);

    const right=v3(-.428+(thrust?.191:.306)*drive+.318*across-.059*raised,
      1.133+(thrust?.118:.604)*raised-slump*.4+.062*drive-.158*across,
      .27+(ranger?.03:.567)*drive-.171*raised-.217*across);
    if(ranger){
      right.x=-.236+.172*across;right.z=.234+.154*drive-.122*raised;
      pike.position.y=slash?-.99*(raised+drive):0;
    }else if(leader&&!mage){
      right.x+=.139*(1-drive);
      right.y-=.164*raised;
      right.z+=.131*raised;
    }
    const left=v3(.409,1.127+raised*.204-slump*.38,.312+raised*.178-drive*.146);
    tool.position.copy(right);
    const rx=ranger?1.087-.328*raised+.485*drive:mage?.148+.953*drive-.298*raised:
      .463-(heavy||dark?1.276:.79)*raised+(heavy||dark?1.206:1.082)*drive;
    const ry=(ranger?.065:.091)*drive+across*(heavy?.813:1.05);
    const rz=(slash&&!heavy?.96:dark?-.733:.241)*raised+(1-raised-drive)*(dark?-.733:.241)-.068*across;
    tool.rotation.set(rx,ry,ranger?-.023*(1-drive):rz,'YXZ');
    if(ranger)left.set(0,.389,0).applyQuaternion(tool.quaternion).add(right);
    else if(leader&&!mage){
      left.set(0,.016,0).applyQuaternion(tool.quaternion).add(tool.position);
      right.set(0,-.347,0).applyQuaternion(tool.quaternion).add(tool.position);
    }
    if(shield){shield.position.copy(left);shield.rotation.y=.473+.362*f+.448*drive;}
    for(let j=0;j<2;j++){
      const s=j?1:-1,palm=j?left:right;
      const joint=v3(s*.339,.311,.017).applyQuaternion(chest.quaternion).add(chest.position);
      const knee=elbow(joint,palm,s,.384);
      if(wings[j])wings[j].rotation.y=s*(.145+.262*Math.sin(t*2)+.548*raised);
      fist[j].position.copy(palm);join(upper[j],joint,knee,.123);join(lower[j],palm,knee,.098);
    }
  };
}
function leviathan(a){
  const body=group(a),chunks=[];
  for(let j=0;j<12;j++){
    const o=group(body),r=(1-j*.066)*.873;
    blob(o,0,0,0,r,r*.883,r*1.021,j%2?patina:'#316073',true);
    ring(o,0,0,-r*.238,r*.892,r*.052,j%2?bronze:lit(blue),0,0,0,9);
    cyl(o,0,r*.773,-.03,r*.247,r*.974,patina,5,.055,-.518);
    for(const s of [-1,1]){
      const wing=group(o,s*r*.733,-r*.29,0);wing.rotation.z=-s*1.151;
      cyl(wing,0,.267,0,.187,r*.933,lit('#6fbed3'),5,.066);
    }
    chunks.push(bake(o));
  }
  const head=group(body),jaw=group(head,0,-.282,.177);
  blob(head,0,0,0,1.061,.794,1.092,'#305767',true);
  blob(head,0,-.023,.792,.786,.398,.949,patina,true);
  for(let i=0;i<3;i++)box(head,0,.401-i*.07,.749+i*.336,.939-i*.14,.117,.124,bronze,0,0,.196);
  for(const s of [-1,1]){
    blob(head,s*.652,.216,.661,.238,.163,.294,lit('#ffcc61'),true);
    box(head,s*.695,.26,.874,.061,.243,.124,iron);
    box(head,s*.631,.441,.648,.626,.194,.342,bronze,0,s*.591);
    rod(head,[s*.653,.361,-.204],[s*1.124,1.116,-.983],.21,bronze,7,.018);
    for(let i=0;i<4;i++){
      cyl(head,s*(.56-i*.052),-.32,.694+i*.276,.024,.384,pearl,5,3.369);
      cyl(jaw,s*(.533-i*.041),.028,.527+i*.248,.103,.316,pearl,5,.094);
    }
    for(let j=0;j<3;j++)rod(head,[s*.713,.289-j*.166,-.301],[s*1.461,.643-j*.366,-1.294],.227,patina,4,.037);
  }
  blob(jaw,0,-.102,.814,.648,.221,.781,'#263e56',true);blob(jaw,0,.026,.854,.427,.083,.553,lit(rose),true);
  bake(jaw);bake(head);
  return (e,t,wind,hit)=>{
    const breach=e.attack?.key==='breach'&&wind<1;
    body.position.y=breach?-3.286*Math.sin(Math.PI*wind*.79):0;
    head.position.set(.164*Math.sin(t),2.387+.264*Math.sin(t*2.39)+wind*.423,.579);
    head.rotation.x=hit*2.053-.347*wind;
    jaw.rotation.x=.243+wind*.651+.081*Math.sin(t*4);
    for(let j=0;j<chunks.length;j++){
      const q=chunks[j],m=j/11;
      q.position.set(Math.sin(t*2-j*.381)*(.286+2.384*m),2.099/(1+j*.523)+.128*Math.sin(t*3-j*.197),-.419-.57*j);
      q.rotation.y=.772*Math.sin(t*1.572-j*.396);
    }
  };
}
function hound(a){
  const body=group(a),legs=[];
  blob(body,0,.581,0,.338,.307,.63,iron,true);blob(body,0,.676,.385,.368,.321,.396,slate,true);
  for(let i=-2;i<=2;i++)box(body,0,.745,i*.181,.434,.197,.081,bronze,0,0,.333);
  const head=group(body,0,.786,.53);
  blob(head,0,0,0,.322,.252,.335,voidInk,true);box(head,0,-.039,.24,.351,.232,.292,iron);
  for(const s of [-1,1]){
    cyl(head,s*.198,.207,-.064,.113,.383,iron,4,.04,-.28,-s*.277);
    box(head,s*.15,.077,.253,.134,.056,.084,lit(fire),0,s*.249);
    cyl(head,s*.144,-.167,.342,.013,.163,pearl,5,3.131);
    for(const z of [-1,1]){
      const foot=group(a,s*.211,.543,z*.389);
      rod(foot,[0,0,0],[0,-.244,-.096],.108,slate);
      rod(foot,[0,-.244,-.096],[0,-.496,.06],.084,iron);
      box(foot,0,-.476,.119,.149,.141,.236,iron);legs.push(bake(foot));
    }
  }
  rod(body,[0,.639,-.5],[0,.992,-1.104],.127,iron,7,.142);bake(head);bake(body);
  return (e,t,wind,hit)=>{
    body.rotation.x=wind*.281+hit;
    for(let j=0;j<4;j++)legs[j].rotation.x=(j===1||j===2?1:-1)*Math.sin(t*15)*.721*e.walk;
  };
}
export function enemyRig(parent,kind){
  const root=group(parent),a=group(root),boss=isGuardian(kind),height=enemyDef[kind][4];
  const fn=kind==='leviathan'?leviathan(a):kind==='hound'?hound(a):biped(a,kind);
  shadow(root,0,0,boss?4.064:1.881,boss?3.453:1.551,.063);
  const energy=group(root,0,height+.334,0);
  box(energy,0,0,0,1.121,.126,.041,lit('#2c1b2e'));
  const hp=box(energy,0,.016,.024,1.041,.057,.018,lit('#ff8b69'));
  const stun=box(energy,0,-.038,.023,1.049,.019,.017,lit(honey));
  const lock=box(energy,0,.239,0,.149,.149,.017,lit(pearl),0,H*.5);
  const shield=group(root);if(kind==='bellkeeper'){
    for(let j=0;j<3;j++)ring(shield,0,1.647,0,1.853,.039,lit(honey),H-.464,j*TAU/3);
    bake(shield);
  }
  return {root,seen:false,animate(e,t,dt,cam,focused){
    if(!this.seen||dist(root.position,e)>4){root.position.set(e.x,e.y,e.z);root.rotation.y=Math.PI-e.yaw;this.seen=true;}
    for(const k of ['x','y','z'])root.position[k]=damp(root.position[k],e[k],37,dt);
    root.rotation.y+=wrap(Math.PI-e.yaw-root.rotation.y)*clamp(dt*19);
    a.rotation.x=e.hp>0?0:(1-clamp((e.death||0)/.587))*1.537;
    const scale=e.hp>0?1:clamp((e.death||0)*4.73);a.scale.setScalar(scale);
    fn(e,t,e.wind||0,e.hit||0);
    shield.visible=!!e.shield;shield.rotation.y=t*.926;
    energy.visible=e.hp>0&&(!boss||focused)&&(focused||e.hp<e.max||e.kind==='choir');
    if(energy.visible){
      energy.rotation.y=Math.atan2(cam.position.x-e.x,cam.position.z-e.z)-root.rotation.y;
      energy.rotation.x=cam.rotation.x;
      hp.position.x=(hp.scale.x=clamp(e.hp/e.max)*1.041)*.5-.521;
      stun.position.x=(stun.scale.x=clamp(e.poise/e.balance)*1.041)*.5-.521;
      lock.visible=focused;lock.rotation.z=t*1.399;
    }
  }};
}
