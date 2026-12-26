import * as T from 'three';
import {group,soft,box,cyl,ring,blob,rod,bake,dispose,shadow,join,v3,lit,paint} from './kit.js';
import {clamp,mix,wrap,TAU} from './math.js';
import {startBody,startClothes} from './save.js';

export const faces=['Rowan','Mina','June','Ellis','Wren','Cove'];
export const haircuts=['Side sweep','Crop','Quiff','Coils','Top knot','Ponytail','Bob','Braids','Shaved'];
export const builds=['Classic','Tapered','Broad'];
export const skins=['#ffe2c0','#f6caa6','#d99b70','#bb7951','#905135','#6e392c','#4e2922'];
export const dyes=['#161b25','#452c24','#94543b','#d48e4f','#f9d186','#a9abb0','#416a70','#c06171'];
export const irises=['#362629','#845338','#59909a','#7c935a','#9d8cba'];
export const presets=[
  [2,1,1,1,true,0,1,1,0],[3,0,.86,.86,false,5,0,.83,0],[0,2,.93,.92,true,6,2,.8,0],
  [1,3,1.1,1.05,false,2,3,1.1,1],[5,1,.91,1,true,7,0,1.15,0],[4,2,1.06,1.13,false,3,1,1.07,2]
];
export function facePreset(index){
  const [skin,eyes,jaw,nose,freckles,hair,dye,brow,beard]=presets[index];
  return {preset:index,skin,eyes,jaw,nose,freckles,hair,dye,brow,beard};
}
export const clothes=[
 ['salt','Salt tee','top','#f4ecce',0],['coral','Sunset tee','top','#e66d54',0],['polo','Pier polo','top','#387d84',0],
 ['knit','Fisher knit','top','#f1b148',48],['sage','Sage knit','top','#8dab86',54],['stripe','Regatta tee','top','#bdd9d3',30],
 ['jacket','Deck jacket','outer','#296066',0],['hoodie','Heather hoodie','outer','#886f96',65],
 ['over','Harvest overshirt','outer','#be553c',59],['storm','Storm parka','outer','#e9a836',83],
 ['jeans','Indigo jeans','bottom','#344862',0],['shorts','Dune shorts','bottom','#d8b07c',0],
 ['cargo','Moss cargos','bottom','#637659',48],['black','Jet jeans','bottom','#282b37',42],
 ['deck','Deck shoes','shoes','#734b36',0],['runner','Mint runners','shoes','#6cc2ac',52],['boots','Buckled boots','shoes','#593534',68],
 ['round','Round frames','face','#412e2d',35],['shade','Sunglasses','face','#15253c',45],
 ['watch','Harbour watch','wrist','#dca55a',40],['cord','Sailor cord','wrist','#d25442',22]
].map(([id,name,slot,color,price])=>({id,name,slot,color,price}));
export const garment=Object.fromEntries(clothes.map(x=>[x.id,x]));
const colour=(id,fallback='#304b63')=>garment[id]?.color||fallback;
export const slots={top:'Top',outer:'Outerwear',bottom:'Bottoms',shoes:'Shoes',face:'Glasses',wrist:'Wrist'};
export function torsoCloth(parent,o={},scale=1){
  const top=colour(o.top,'#f5e3bd'),outer=o.outer&&colour(o.outer),coat=outer||top;
  const t=group(parent);t.scale.x=scale;
  soft(t,0,1.157,0,.446,.528,.267,top);
  cyl(t,0,1.41,0,.139,.048,paint(top,.8),12,.9);
  if(['knit','sage','stripe'].includes(o.top)){
    for(let i=0;i<6;i++)box(t,0,1.03+.062*i,.135,.423,.024,.008,o.top==='stripe'?'#275061':paint(top,.85));
  }
  if(o.top==='polo')for(const s of [-1,1])box(t,.062*s,1.363,.132,.09,.119,.025,paint(top,.55),0,-s*.51);
  if(outer){
    soft(t,0,1.156,-.067,.49,.555,.208,outer);
    for(const s of [-1,1]){
      soft(t,.146*s,1.15,.061,.193,.543,.197,outer);
      box(t,s*.055,1.153,.161,.016,.525,.014,paint(outer,.47));
      box(t,s*.153,1.075,.163,.113,.025,.014,paint(outer,.52),0,s*.3);
      box(t,s*.103,1.358,.154,.103,.154,.038,paint(outer,.74),0,s*.47);
    }
    for(let i=0;i<4;i++)cyl(t,.055,.995+.093*i,.175,.011,.012,'#e3b873',7,1,Math.PI/2);
    if(o.outer==='hoodie')blob(t,0,1.368,-.141,.225,.136,.17,outer);
    if(o.outer==='over')for(const s of [-1,1])box(t,.157*s,1.244,.164,.107,.089,.015,paint(outer,.8));
  }
  return coat;
}
export function displayGarment(parent,item){
  const p=group(parent);
  if(item.slot==='top'||item.slot==='outer'){
    torsoCloth(p,{[item.slot]:item.id});
    for(const s of [-1,1])rod(p,[.202*s,1.338,0],[.34*s,item.slot==='outer'?.918:1.173,0],.09,item.color,9,.79);
    p.position.y=-1.14;
  }else if(item.slot==='bottom'){
    soft(p,0,.15,0,.435,.173,.248,item.color);
    for(const s of [-1,1])soft(p,s*.117,-.122,0,.192,.57,.203,item.color);
  }else if(item.slot==='shoes')for(const s of [-1,1])shoe(p,s*.115,0,0,item.id);
  else if(item.slot==='face')glasses(p,item.id);
  else ring(p,0,0,0,.09,.025,item.color,0);
  return bake(p);
}
function shoe(p,x,y,z,id){
  const c=colour(id,'#493931');
  soft(p,x,y+.08,z+.045,.173,.142,.307,c);
  box(p,x,y+.026,z+.05,.17,.046,.293,id==='boots'?'#30252a':'#f7e6bd');
  for(let j=0;j<2;j++)box(p,x,y+.153,z+.06*j,.11,.012,.018,'#eece9a');
  if(id==='boots')cyl(p,x,y+.171,z,.09,.078,c,8);
}
function glasses(p,id){
  for(const s of [-1,1]){
    ring(p,.075*s,0,0,.059,.008,colour(id),0,0,0,14);
    if(id==='shade')cyl(p,.075*s,0,0,.053,.012,colour(id),12,1,Math.PI/2);
    box(p,.137*s,.005,-.072,.01,.012,.165,colour(id));
  }
  box(p,0,.014,0,.054,.014,.014,colour(id));
}
export function makeHead(parent,b,o){
  const skin=skins[b.skin],hair=dyes[b.dye],iris=irises[b.eyes];
  const p=group(parent,0,1.59,.006);
  blob(p,0,.022,0,.177,.2,.166,skin);
  soft(p,0,-.061,.009,.279*b.jaw,.207,.253,skin);
  blob(p,0,-.118,.044,.126*b.jaw,.075,.101,skin);
  for(const s of [-1,1]){
    blob(p,.169*s,-.013,.004,.035,.053,.029,skin);
    blob(p,.067*s,.003,.149,.035,.028,.015,'#fff4df');
    blob(p,.067*s,.003,.162,.019,.024,.011,iris);
    blob(p,.067*s,.003,.171,.011,.016,.005,'#201823',true);
    blob(p,.067*s-.006,.013,.177,.004,.005,.003,'#ffffff',true);
    box(p,.068*s,.052,.155,.08,.014*b.brow,.016,hair,s*.27,-s*.14);
    if(b.freckles)for(let i=0;i<5;i++)blob(p,s*(.043+.016*i),-.038+(i%2)*.012,.157-i*.004,.004,.0038,.004,'#9a573e',true);
  }
  blob(p,0,-.032,.154,.028,.048,.031*b.nose,paint(skin,.84),true);
  for(const s of [-1,1])rod(p,[0,-.087,.15],[s*.037,-.08,.146],.0065,'#7f4339',6);
  if(b.beard){
    if(b.beard>1)blob(p,0,-.137,.052,.145*b.jaw,.09,.105,hair);
    for(const s of [-1,1])box(p,s*.026,-.062,.161,.055,.016,.012,hair,0,-s*.18);
  }
  const style=b.hair;
  if(style!==8){
    blob(p,0,.117,-.028,.191,.131,.175,hair);
    blob(p,0,.035,-.099,.18,.166,.111,hair);
    for(const s of [-1,1])blob(p,.151*s,.069,-.012,.041,.091,.101,hair);
    if(style===0||style===6)blob(p,-.048,.139,.089,.156,.068,.113,hair).rotation.z=.31;
    if(style===2)for(let i=0;i<4;i++)blob(p,.073-i*.048,.185,.071,.071,.115-i*.01,.117,hair).rotation.z=-.51;
    if(style===3)for(let j=0;j<15;j++){
      let a=j*2.4,r=j<8?.166:.1;
      blob(p,Math.cos(a)*r,j<8?.122:.216,Math.sin(a)*r-.032,.086,.091,.087,paint(hair,1+(j%4)*.09));
    }
    if(style===4){cyl(p,0,.208,-.067,.068,.087,'#b18452',8);blob(p,0,.269,-.074,.101,.102,.099,hair);}
    if(style===5){blob(p,0,.071,-.19,.076,.065,.067,'#d8a43d');blob(p,0,-.052,-.232,.077,.179,.067,hair).rotation.x=.24;}
    if(style===6)for(const s of [-1,1])soft(p,.161*s,-.012,-.037,.09,.353,.237,hair);
    if(style===7)for(const s of [-1,1])for(let i=0;i<7;i++)blob(p,(.16+.007*(i%2))*s,.035-.047*i,-.083+.026*i,.048-i*.003,.054,.059,hair);
  }
  if(o.face){const f=group(p,0,.005,.19);glasses(f,o.face);}
  return bake(p);
}
export function elbow(a,b,side,dist=.32,elevation=0){
  const m=v3().lerpVectors(a,b,.5),axis=v3().subVectors(b,a),d=axis.length();
  axis.normalize();
  const hint=v3(side*.66,-.8,-.91);
  if(elevation)hint.applyAxisAngle(v3(1,0,0),-elevation);
  hint.addScaledVector(axis,-hint.dot(axis)).normalize();
  return m.addScaledVector(hint,Math.sqrt(Math.max(.0002,dist*dist-d*d*.25)));
}
export function hand(p,side,b,clothes){
  const skin=skins[b.skin],a=group(p);
  soft(a,0,-.002,0,.078,.115,.089,skin);
  for(let i=0;i<4;i++)soft(a,0,-.069-i*.002,.03-i*.021,.056,.067,.02,skin);
  soft(a,-side*.039,-.023,.041,.04,.077,.04,skin,0,-side*.32);
  if(side===1&&clothes.wrist){
    cyl(a,0,.066,0,.057,.039,colour(clothes.wrist),10);
    if(clothes.wrist==='watch')cyl(a,.052,.067,0,.024,.013,'#273638',10,1,0,Math.PI/2);
  }
  return bake(a);
}
export class Person{
  constructor(parent,body={},clothing={},kind='town',options={}){
    const b=this.body={...startBody,...body},o=this.clothes={...startClothes,...clothing};
    this.root=group(parent);this.kind=kind;
    this.rig=group(this.root);this.torso=group(this.rig);this.phase=0;
    this.shadow=shadow(this.root,0,.018,1.15,.76,.026);
    this.arms=[];this.legs=[];this.tools=[];
    const knight=kind==='bell',steel=options.armor||'#8c9caf',gold='#dea355';
    const style=options.style||[0,0,0,0],tier=options.tiers||[];
    const skin=skins[b.skin],bottom=knight?'#353546':colour(o.bottom),width=[1,.89,1.135][b.build]||1;
    this.width=width;
    const coat=torsoCloth(this.torso,o,width);
    this.neck=cyl(this.rig,0,1.44,0,.095,.166,skin);
    soft(this.torso,0,.892,0,.413*width,.174,.263,bottom);
    box(this.torso,0,.93,0,.426*width,.041,.267,'#443137');
    box(this.torso,0,.929,.141,.064,.048,.015,'#e4ab58');
    if(options.apron){box(this.torso,0,1.084,.152,.362,.49,.022,options.apron);}
    if(knight){
      const trim=tier[1]>=2?'#ffda73':gold;
      soft(this.torso,0,1.188,0,.546,.472,.327,steel);
      for(let j=0;j<3;j++)box(this.torso,0,1.118-.068*j,.066,.488,.061,.207,paint(steel,1.251-j*.207));
      box(this.torso,0,1.234,.172,.141,.141,.03,trim,0,Math.PI*.25);
      box(this.torso,0,1.234,.192,.078,.078,.026,style[1]>=5?lit('#9fe3ff'):'#69344b',0,Math.PI*.25);
      for(const s of [-1,1]){
        soft(this.torso,s*.29,1.364,0,.263,.202,.358,steel);
        box(this.torso,s*.297,1.315,.001,.247,.047,.372,trim,0,s*.077);
        box(this.torso,s*.15,1.29,.166,.19,.031,.026,trim,0,s*.422);
        if(style[1]>=3)for(let j=0;j<2;j++)cyl(this.torso,s*(.344-j*.052),1.466,.066-j*.141,.051,.176,trim,6,.043,0,-s*.508);
      }
      this.cape=group(this.rig,0,1.42,-.165);
      const mantle=options.cape||'#873750',length=style[2]%2?.706:.993;
      for(let j=-3;j<=3;j++){
        const edge=length-.011*j*j,shade=paint(mantle,1-(j%2)**2*.207);
        box(this.cape,j*.084,-edge/2,-.036+(j%2)**2*.019,.095,edge,.066,shade,0,j*.038);
        box(this.cape,j*.099,-edge+.042,-.067,.102,.045,.036,trim,0,j*.038);
      }
      for(const s of [-1,1])box(this.cape,.191*s,-.398,-.074,.019,.716,.036,trim,0,s*.093);
      box(this.cape,0,-.321,-.086,.206,.206,.034,trim,0,Math.PI*.25);
      box(this.cape,0,-.321,-.104,.131,.131,.024,mantle,0,Math.PI*.25);
      box(this.cape,0,-.353,-.117,.023,.434,.021,trim);
      bake(this.cape);
    }
    bake(this.torso);this.head=makeHead(this.rig,b,o);
    if(kind==='bell'){
      const helm=group(this.head);
      cyl(helm,0,.082,0,.219,.255,options.helm||'#8396a5',10,.89);
      cyl(helm,0,.244,0,.201,.112,options.helm||'#8396a5',10,.17);
      box(helm,0,-.013,.188,.315,.059,.055,'#171d2c');
      soft(helm,0,-.106,.128,.303,.13,.146,options.helm||'#8396a5');
      for(let j=-2;j<=2;j++)box(helm,j*.046,-.108,.205,.019,.078,.016,'#293440');
      box(helm,0,.062,.216,.027,.245,.021,'#efb856');
      if(style[0]===1||style[0]>=5){
        for(let j=0;j<8;j++)cyl(helm,Math.sin(j*Math.PI/4)*.172,.213,Math.cos(j*Math.PI/4)*.172,.047,.193+(j%2)*.079,gold,5,.048);
        ring(helm,0,.163,0,.21,.022,gold);
      }else{
        blob(helm,0,.31,-.061,.053,.079,.182,options.cape||'#a4464e');
        blob(helm,0,.25,-.197,.043,.109,.099,options.cape||'#a4464e');
      }
      for(const s of [-1,1])cyl(helm,s*.21,.036,0,.057,.046,gold,8,1,0,Math.PI/2);
      bake(helm);
    }
    for(const s of [-1,1]){
      const arm={s,top:cyl(this.rig,0,0,0,.1,1,knight?paint(steel,.664):coat,9,1.18),low:cyl(this.rig,0,0,0,.1,1,knight?steel:o.outer?coat:skin,9,1.31),hand:hand(this.rig,s,b,o)};
      this.arms.push(arm);this.tools.push(group(arm.hand));
      const leg={s,thigh:cyl(this.rig,0,0,0,.1,1,bottom,9,1.14),shin:cyl(this.rig,0,0,0,.08,1,knight?options.boots||steel:o.bottom==='shorts'?skin:bottom,9,1.13),foot:group(this.rig)};
      shoe(leg.foot,0,0,0,o.shoes);
      if(knight){
        soft(leg.foot,0,.116,.11,.199,.123,.245,options.boots||steel);
        box(leg.foot,0,.173,.114,.209,.026,.181,gold);
        if(style[3]>=4)box(leg.foot,0,.114,-.109,.11,.083,.164,gold,0,0,-.39);
      }
      bake(leg.foot);this.legs.push(leg);
    }
    this.animate({t:0});
  }
  animate(state){
    const {t=0,walk=0,phase=0,seat=false,first=false,pitch=0,wave=0,action=0,hands=null,lean=0,duck=0}=state;
    const m=Math.sin(phase),bob=Math.abs(m)*.041*walk+Math.sin(t*2.1)*.004,settle=seat?.35*(state.sitFraction??1):duck*.38;
    if(state.vehicleTilt||this.vehicleTilt)this.rig.rotation.set(...(state.vehicleTilt||[0,0,0]));
    this.vehicleTilt=!!state.vehicleTilt;
    this.head.visible=!first;this.neck.visible=!first;this.neck.position.y=1.44+bob-settle;
    this.torso.position.y=bob-settle;this.torso.rotation.z=lean*.075;
    this.head.position.y=1.59+bob-settle;
    this.head.rotation.x=-clamp(pitch,-.55,.55);this.head.rotation.y=state.headYaw||0;
    if(this.cape){this.cape.rotation.x=.12+walk*.25+Math.sin(t*4)*.046;this.cape.position.y=1.43+bob-settle;}
    for(let i=0;i<2;i++){
      const a=this.arms[i],l=this.legs[i],s=a.s,ankle=v3(s*.116,.126,0),hip=v3(s*.117,.876+bob-settle,0);
      ankle.z=seat?.454*(state.sitFraction??1):s*m*.329*walk;ankle.y+=seat?0:Math.max(0,s*Math.cos(phase))*.162*walk;
      if(state.airTime){
        const tuck=Math.sin(Math.PI*state.airTime);
        ankle.z+=s*tuck*.251;ankle.y+=tuck*(s>0?.137:.211);
      }
      const knee=v3().lerpVectors(ankle,hip,.51);
      const bend=Math.sqrt(Math.max(0,.399**2-hip.distanceToSquared(ankle)/4));
      if(state.squat){
        const angle=state.squat*.683;
        knee.z+=Math.cos(angle)*bend;
        knee.x+=s*Math.sin(angle)*bend;
      }else knee.z+=bend;
      knee.y+=Math.max(0,ankle.z)*.145;
      if(seat){
        const f=state.sitFraction??1;
        knee.y+=(.496-knee.y)*f;knee.z+=(.38-knee.z)*f;
        if(state.straddle){knee.x=s*.211;ankle.x=s*.189;ankle.z=.383;ankle.y-=state.stepOver||.109;}
      }
      join(l.thigh,knee,hip,.104);join(l.shin,ankle,knee,.084);
      l.foot.position.copy(ankle);l.foot.position.y-=.117;l.foot.rotation.y=s*.063;
      const shoulder=v3(s*this.width*.236,1.349+bob-settle,0);
      const palm=seat?v3(s*.164,.602,.284):v3(s*.305,.853+bob-settle+walk*.075,.071-s*m*.26*walk);
      if(hands?.[i])palm.set(...hands[i]);
      else if(this.kind==='bell'){
        palm.set(s*.327,1.126+bob+(.17+action*.23)*-s,.31+action*.33);
      }else if(s===-1&&wave>0)palm.set(-.475+Math.sin(t*14)*.113,1.761,.116);
      else if(s===-1&&action>0)palm.lerp(v3(-.134,1.21,.617),action);
      const mid=elbow(shoulder,palm,s,.293);
      join(a.top,mid,shoulder,.079);join(a.low,palm,mid,state.gripping?.043:.063);
      a.hand.position.copy(palm);a.hand.quaternion.setFromUnitVectors(v3(0,-1,0),v3().subVectors(palm,mid).normalize());
      if(hands?.[i])a.hand.rotation.set(-Math.PI*.52,0,.1*s);
      a.hand.visible=!first||!!hands||!!state.showHands||wave>0||action>0;
      a.top.visible=a.low.visible=a.hand.visible;
      if(state.gripping)a.hand.visible=false;
    }
    this.shadow.visible=!seat&&!state.noShadow;
    this.shadow.position.y=.026-(state.lift||0);
  }
  place(p,angle=p.yaw){
    this.root.position.set(p.x,p.y,p.z);this.root.rotation.y=Math.PI-angle;
  }
  // Do not lower opacity on materials shared by every person's clothes.
  // Detach the temporary silhouette before swapping props or freeing a rig.
  silhouette(show,dt=0){
    if(!this.fade&&!show)return;
    if(!this.fade){
      const material=new T.MeshBasicMaterial({color:0x84b6b7,transparent:true,depthWrite:false,opacity:.045});
      const pieces=[];
      this.rig.traverse(o=>{
        if(o.isMesh){pieces.push([o,o.material]);o.material=material;}
      });
      this.fade={pieces,material,hold:0};
    }
    const f=this.fade;
    f.hold=show?.123:f.hold-dt;
    if(!show&&(dt===0||f.hold<=0)){
      for(const [piece,original] of f.pieces)piece.material=original;
      f.material.dispose();this.fade=null;
    }else f.material.opacity=show?.048:.048+.15*clamp(1-f.hold/.123);
  }
  free(){this.silhouette(false);dispose(this.root);}
}
