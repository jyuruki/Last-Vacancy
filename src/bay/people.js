import * as T from 'three';
import {group,soft,box,cyl,ring,blob,rod,bake,dispose,shadow,join,v3,lit,paint} from './kit.js';
import {facialFeatures} from './face-shape.js';
import {crests,embroider} from './heraldry.js';
import {downward} from './body-view.js';
import {clamp} from './math.js';
import {startBody,startClothes,skins,dyes,irises,garment,longSleeves} from './wardrobe.js';
export {faces,haircuts,builds,skins,dyes,irises,presets,facePreset,clothes,garment,slots,longSleeves,outfitSlots,outfitCopy} from './wardrobe.js';

const colour=(id,fallback='#304b63')=>garment[id]?.color||fallback;
function cargoPocket(parent,side,c,merge=true){
  // Normalized to a thigh unit cylinder so the pocket follows the joint.
  const patch=group(parent);
  box(patch,side*.96,-.069,.28,.283,.416,1.27,paint(c,.826));
  box(patch,side*1.036,.081,.28,.229,.119,1.39,paint(c,1.137));
  box(patch,side*1.181,.052,.28,.109,.049,.194,'#dac384');
  return merge?bake(patch):patch;
}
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
    if(o.outer==='hoodie'){
      blob(t,0,1.368,-.141,.225,.136,.17,outer);
      for(const s of [-1,1]){
        rod(t,[s*.094,1.379,.195],[s*.086,1.202,.185],.007,'#eedabb',6);
        cyl(t,s*.086,1.202,.185,.01,.029,'#e3b873',7);
      }
    }
    if(o.outer==='storm'){
      for(const s of [-1,1]){
        box(t,s*.146,1.251,.168,.164,.029,.021,'#f3e9b5');
        box(t,s*.146,.952,.157,.168,.047,.031,paint(outer,.627));
      }
      cyl(t,0,1.433,0,.161,.076,paint(outer,.7),12);
    }
    if(o.outer==='over')for(const s of [-1,1])box(t,.157*s,1.244,.164,.107,.089,.015,paint(outer,.8));
  }
  return coat;
}
export function displayGarment(parent,item){
  const p=group(parent);
  if(item.slot==='top'||item.slot==='outer'){
    const look={[item.slot]:item.id};
    torsoCloth(p,look);
    for(const s of [-1,1]){
      rod(p,[.306*s,1.102,0],[.229*s,1.345,0],.079,item.color,9,1.18);
      if(longSleeves(look))rod(p,[.332*s,.862,0],[.306*s,1.102,0],.063,item.color,9,1.31);
    }
    p.position.y=-1.14;
  }else if(item.slot==='bottom'){
    soft(p,0,.15,0,.423,.173,.248,item.color);
    box(p,0,.188,0,.426,.041,.267,'#443137');
    box(p,0,.187,.141,.064,.048,.015,'#e4ab58');
    for(const s of [-1,1]){
      const thigh=cyl(p,s*.115,-.065,0,.104,.414,item.color,9,1.14);
      if(item.id==='cargo'){
        const patch=cargoPocket(p,s,item.color,false);
        patch.position.copy(thigh.position);patch.scale.copy(thigh.scale);
      }
      if(item.id!=='shorts')cyl(p,s*.115,-.433,0,.084,.374,item.color,9,1.13);
    }
  }else if(item.slot==='shoes')for(const s of [-1,1])shoe(p,s*.115,0,0,item.id);
  else if(item.slot==='face')glasses(p,item.id);
  else wristBand(p,item.id);
  return bake(p);
}
function shoe(p,x,y,z,id){
  const c=colour(id,'#493931');
  soft(p,x,y+.08,z+.045,.173,.142,.307,c);
  box(p,x,y+.026,z+.05,.17,.046,.293,id==='boots'?'#30252a':'#f7e6bd');
  for(let j=0;j<2;j++)box(p,x,y+.153,z+.06*j,.11,.012,.018,'#eece9a');
  if(id==='boots'){
    cyl(p,x,y+.171,z,.09,.078,c,8);
    box(p,x,y+.178,z+.088,.079,.034,.017,'#eece9a');
  }
  if(id==='runner')for(const s of [-1,1])for(let j=0;j<2;j++)box(p,x+.086*s,y+.098,z+.067*j,.009,.061,.022,'#1f514e',0,0,-.31);
}
function wristBand(p,id){
  const c=colour(id),a=group(p);
  if(id==='watch'){
    for(let i=0;i<14;i++)box(a,.059*Math.cos(i*Math.PI/7),0,.059*Math.sin(i*Math.PI/7),.01,.039,.029,'#61382b',-i*Math.PI/7);
    cyl(a,.062,0,0,.034,.019,c,12,1,0,Math.PI/2);
    cyl(a,.073,0,0,.028,.006,'#163743',12,1,0,Math.PI/2);
    box(a,.077,.008,0,.003,.02,.003,'#f6e6b8');
    box(a,.077,0,.007,.003,.004,.016,c);
    cyl(a,.062,.036,0,.006,.009,c,6);
  }else{
    ring(a,0,-.009,0,.058,.01,c);ring(a,0,.009,0,.058,.01,'#f6dba1');
    blob(a,.061,0,.007,.015,.021,.019,c);
  }
  return a;
}
function glasses(p,id){
  for(const s of [-1,1]){
    ring(p,.075*s,0,0,.059,.008,colour(id),0,0,0,14);
    if(id==='shade')cyl(p,.075*s,0,0,.053,.012,colour(id),12,1,Math.PI/2);
    box(p,.137*s,.005,-.072,.01,.012,.165,colour(id));
  }
  box(p,0,.014,0,.054,.014,.014,colour(id));
}
export function makeHead(parent,b,o,edit){
  const skin=skins[b.skin],hair=dyes[b.dye],iris=irises[b.eyes];
  const p=group(parent,0,1.59,.006);
  facialFeatures(p,b,skin,hair,iris,edit);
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
    if(style===6){
      blob(p,0,-.037,-.119,.196,.172,.107,hair);
      for(const s of [-1,1]){
        blob(p,.15*s,-.034,-.064,.061,.163,.118,hair).rotation.z=-s*.045;
        blob(p,.161*s,-.03,.019,.048,.162,.064,hair).rotation.x=.124;
      }
    }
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
export function hand(p,side,b){
  const skin=skins[b.skin],a=group(p);
  soft(a,0,-.002,0,.078,.115,.089,skin);
  for(let i=0;i<4;i++)soft(a,0,-.069-i*.002,.03-i*.021,.056,.067,.02,skin);
  soft(a,-side*.039,-.023,.041,.04,.077,.04,skin,0,-side*.32);
  return bake(a);
}
export class Person{
  constructor(parent,body={},clothing={},kind='town',options={}){
    const b=this.body={...startBody,...body},o=this.clothes={...startClothes,...clothing};
    this.root=group(parent);this.kind=kind;
    this.rig=group(this.root);this.torso=group(this.rig);this.phase=0;
    this.shadow=shadow(this.root,0,.018,1.15,.76,.026);
    this.arms=[];this.legs=[];this.tools=[];
    const crest=crests[options.crest]?.color;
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
      box(this.torso,0,1.234,.192,.078,.078,.026,crest||(style[1]>=5?lit('#9fe3ff'):'#69344b'),0,Math.PI*.25);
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
      embroider(this.cape,options.crest,trim,mantle);
      bake(this.cape);
    }
    if(options.editableFace)this.edits={jaw:[],brow:[],nose:[]};
    bake(this.torso);this.head=makeHead(this.rig,b,o,this.edits);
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
        if(crest)ring(helm,0,.113,0,.216,.025,crest);
      }else{
        blob(helm,0,.31,-.061,.053,.079,.182,crest||options.cape||'#a4464e');
        blob(helm,0,.25,-.197,.043,.109,.099,crest||options.cape||'#a4464e');
      }
      for(const s of [-1,1])cyl(helm,s*.21,.036,0,.057,.046,gold,8,1,0,Math.PI/2);
      bake(helm);
    }
    for(const s of [-1,1]){
      const arm={s,top:cyl(this.rig,0,0,0,.1,1,knight?paint(steel,.664):coat,9,1.18),low:cyl(this.rig,0,0,0,.1,1,knight?steel:longSleeves(o)?coat:skin,9,1.31),hand:hand(this.rig,s,b)};
      if(s===1&&o.wrist&&!knight)arm.wrist=bake(wristBand(arm.low,o.wrist));
      this.arms.push(arm);this.tools.push(group(arm.hand));
      const leg={s,thigh:cyl(this.rig,0,0,0,.1,1,bottom,9,1.14),shin:cyl(this.rig,0,0,0,.08,1,knight?options.boots||steel:o.bottom==='shorts'?skin:bottom,9,1.13),foot:group(this.rig)};
      if(!knight&&o.bottom==='cargo')cargoPocket(leg.thigh,s,bottom);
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
  adjustFace(key,value){
    const callbacks=this.edits?.[key];
    if(!callbacks?.length||!Number.isFinite(value))return false;
    this.body[key]=value;
    for(const apply of callbacks)apply(value);
    return true;
  }
  animate(state){
    const {t=0,walk=0,phase=0,seat=false,first=false,pitch=0,wave=0,action=0,hands=null,lean=0,duck=0}=state;
    const m=Math.sin(phase),bob=Math.abs(m)*.041*walk+Math.sin(t*2.1)*.004,settle=(seat?.35*(state.sitFraction??1):duck*.38)+(state.kneeDip||0);
    const bend=state.bendForward||0,raise=1-Math.cos(bend),reach=Math.sin(bend);
    if(state.vehicleTilt||this.vehicleTilt)this.rig.rotation.set(...(state.vehicleTilt||[0,0,0]));
    this.vehicleTilt=!!state.vehicleTilt;
    this.head.visible=!first;this.neck.visible=!first;this.neck.position.set(0,1.44+bob-settle-.564*raise,.564*reach);
    this.torso.position.set(0,bob-settle+.876*raise,-.876*reach);this.torso.rotation.set(bend,0,lean*.075);
    this.head.position.set(0,1.59+bob-settle-.714*raise,.714*reach);
    const down=state.free?downward(pitch):0;
    if(down){
      this.head.position.y-=.021*down;this.head.position.z+=.093*down;
      this.neck.position.z+=.021*down;
    }
    this.head.rotation.set(-clamp(pitch,-.55-.313*down,.55),state.headYaw||0,0,'YXZ');
    const level=state.plants?this.rig.quaternion.clone().invert():null;
    if(this.cape){
      this.cape.rotation.set(.12+walk*.25+(state.cloak||0)+Math.sin(t*4)*.046,0,state.cloakSway||0);
      this.cape.position.y=1.43+bob-settle;
    }
    for(let i=0;i<2;i++){
      const a=this.arms[i],l=this.legs[i],s=a.s,ankle=v3(s*.116,.126,0),hip=v3(s*.117,.876+bob-settle,0);
      ankle.z=seat?.454*(state.sitFraction??1):s*m*.329*walk;ankle.y+=seat?0:Math.max(0,s*Math.cos(phase))*.162*walk;
      if(state.airTime){
        const tuck=Math.sin(Math.PI*state.airTime);
        ankle.z+=s*tuck*.251;ankle.y+=tuck*(s>0?.137:.211);
      }
      const sole=state.plants?.[i];
      if(sole)ankle.set(sole.x,.126+sole.lift,sole.z).sub(this.rig.position).applyQuaternion(level);
      const knee=v3().lerpVectors(ankle,hip,sole?.5:.51);
      const bend=Math.sqrt(Math.max(0,.399**2-hip.distanceToSquared(ankle)/4));
      if(sole){
        const axis=ankle.clone().sub(hip).normalize(),angle=sole.splay||0;
        const pole=v3(s*Math.sin(angle),0,Math.cos(angle)).applyQuaternion(level);
        pole.addScaledVector(axis,-pole.dot(axis)).normalize();
        knee.addScaledVector(pole,bend);
      }else if(state.squat){
        const angle=state.squat*.683;
        knee.z+=Math.cos(angle)*bend;
        knee.x+=s*Math.sin(angle)*bend;
      }else knee.z+=bend*(state.free&&!state.airTime?.36+.64*walk:1);
      if(!sole)knee.y+=Math.max(0,ankle.z)*.145;
      if(seat){
        const f=state.sitFraction??1;
        knee.y+=(.496-knee.y)*f;knee.z+=(.38-knee.z)*f;
        if(state.straddle){
          knee.x=s*.211;ankle.x=s*.189;ankle.z=.383;
          ankle.y-=state.boardSide&&state.boardSide!==s?.114:state.stepOver??.109;
        }
        if(state.deckSeat){
          ankle.x=s*.091;ankle.z=.238;knee.z=.327;ankle.y=.183;
        }
        if(state.carFeet){
          const pressed=s<0?state.carFeet.brake:0;
          ankle.x=s*(.137-.121*pressed);
          ankle.y+=f*(state.carFeet.floor-.009+.031*pressed);
          ankle.z=f*(.407+pressed*.039);
          knee.x+=(ankle.x-knee.x)*.744*f;knee.y+=.079*f;
        }
      }
      join(l.thigh,knee,hip,.104);join(l.shin,ankle,knee,.084);
      l.foot.rotation.set(0,sole?.turn??s*.063,0);
      if(sole){
        l.foot.quaternion.premultiply(level);
        l.foot.position.set(0,-.117,0).applyQuaternion(level).add(ankle);
      }else{
        l.foot.position.copy(ankle);l.foot.position.y-=.117;
      }
      const shoulder=v3(s*this.width*.236,1.349+bob-settle-.473*raise,.473*reach);
      const waving=s<0&&wave>0&&!hands?.[i]&&this.kind!=='bell';
      const onset=waving?clamp(Math.min(1.74-wave,wave)/.273):0;
      const greeting=onset*onset*(3-2*onset),swing=Math.sin((1.74-wave)*12.67);
      const palm=seat?v3(s*.164,.602,.284):v3(s*(.305+.013*down),.853+bob-settle+walk*.075+.036*down,.071+.121*down-s*m*.26*walk);
      if(hands?.[i])palm.set(...hands[i]);
      else if(state.resting){
        const f=state.sitFraction??1;
        palm.set(s*(.305-.169*f),.853+bob-.193*f,.071+.189*f);
      }
      else if(this.kind==='bell'){
        palm.set(s*.327,1.126+bob+(.17+action*.23)*-s,.31+action*.33);
      }
      if(waving)palm.lerp(v3(-.418+swing*.101,1.678-settle+.019*Math.cos(t*6),.348),greeting);
      else if(!hands?.[i]&&!state.resting&&this.kind!=='bell'&&s===-1&&action>0)palm.lerp(v3(-.134,1.21,.617),action);
      const mid=elbow(shoulder,palm,s,.293);
      join(a.top,mid,shoulder,.079);join(a.low,palm,mid,state.gripping?.043:.063);
      if(a.wrist){
        // The cuff sits on the forearm. The palm can twist or bend to a
        // grip without moving the band off the sleeve or stretching it.
        const {x:r,y:length}=a.low.scale;
        const distance=Math.min(.067,.31*length);
        const radius=(r*(1+.31*distance/length)+.002)/.059;
        a.wrist.position.y=distance/length-.5;
        a.wrist.scale.set(radius/r,1/length,radius/r);
        a.wrist.visible=!state.gripping;
      }
      a.hand.position.copy(palm);a.hand.quaternion.setFromUnitVectors(v3(0,-1,0),v3().subVectors(palm,mid).normalize());
      if(hands?.[i])a.hand.rotation.set(state.handTilt?.[i]??-Math.PI*.52,0,.1*s);
      else if(state.resting||waving){
        const rest=state.resting?-1.52*(state.sitFraction??1):0;
        a.hand.rotation.set(rest*(1-greeting)-2.944*greeting,0,.088*s-.278*swing*greeting);
      }
      a.hand.visible=!first||!!state.free||!!hands||!!state.showHands||wave>0||action>0;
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
