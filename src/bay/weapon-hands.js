import * as T from 'three';
import {group,v3,box,mesh,soft,cyl,blob,bake,lit,paint,join} from './kit.js';
import {fragArt} from './field-effects.js';
import {elbow,skins} from './people.js';
import {clamp} from './math.js';
import {SURVIVOR as S} from '../player-native.js';

// Continuous tapered rings avoid flat, exposed caps at bent finger joints.
function curl(parent,rings,tone){
  const pos=[],tri=[],along=v3(),radial=v3(0,1,0),other=v3(),n=9;
  const centres=rings.map(([x,y,z])=>v3(x,y,z));
  for(let i=0;i<rings.length;i++){
    const c=centres[i],r=rings[i][3];
    along.subVectors(centres[i+1]||c,centres[i-1]||c).normalize();
    if(Math.abs(radial.dot(along))>.977)radial.set(0,0,1);
    other.crossVectors(along,radial).normalize();
    radial.crossVectors(other,along);
    for(let j=0;j<n;j++){
      const theta=Math.PI*2*j/n,rx=r*Math.cos(theta),ry=r*Math.sin(theta);
      pos.push(c.x+radial.x*rx+other.x*ry,c.y+radial.y*rx+other.y*ry,c.z+radial.z*rx+other.z*ry);
      if(i+1<rings.length){
        const a=i*n+j,b=i*n+(j+1)%n;
        tri.push(a,b,b+n,a,b+n,a+n);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(tri);
  geo.computeVertexNormals();mesh(parent,geo,tone,0,0,0,1,1,1);
}

// The hand is built around the handle. Coordinates on this rig follow the
// weapon convention (+X right, -Z muzzle). A wrist marker joins the sleeve
// after the camera moves, so a fast swipe doesn't leave a one-frame gap.
export function fingers(parent,rig,s){
  const tone=skins[rig.body.skin],root=group(parent),light=paint(tone,1.064);
  const palm=group(root),index=group(root,s*.031,.033,-.012);
  blob(palm,s*.032,-.001,.009,.027,.049,.056,tone);
  blob(palm,s*.027,.008,.034,.031,.041,.03,tone);
  blob(palm,s*.038,-.016,.047,.032,.039,.039,tone);
  blob(palm,s*.042,-.022,.064,.034,.033,.031,tone);
  for(let i=0;i<3;i++){
    const y=.012-i*.021,z=i*.004;
    curl(palm,[[s*.034,y,.018,.013],[s*.038,y,-.011,.014],[s*.033,y,z-.031,.0125],
      [s*.024,y,z-.038,.012],[0,y-.002,z-.041,.0117],[-s*.016,y-.003,z-.037,.011],
      [-s*.026,y-.004,z-.029,.009],[-s*.03,y-.004,z-.024,.006],[-s*.032,y-.004,z-.021,0]],tone);
  }
  // Thumb folds past the backstrap, leaving a clear opening at the trigger.
  curl(palm,[[s*.039,-.01,.051,.022],[s*.021,.002,.049,.026],[0,.01,.048,.024],
    [-s*.022,.018,.042,.019],[-s*.031,.027,.031,.017],[-s*.035,.032,.015,.015],
    [-s*.033,.03,.002,.014],[-s*.03,.029,-.011,.013],[-s*.029,.029,-.016,.01],[-s*.027,.028,-.023,0]],light);
  blob(palm,-s*.044,.032,-.004,.003,.008,.012,paint(tone,1.296));
  curl(index,[[0,0,.024,.012],[s*.004,.002,.006,.0127],[s*.003,.003,-.018,.0117],
    [0,.003,-.031,.011],[-s*.009,.004,-.041,.011],[-s*.02,.004,-.044,.01],
    [-s*.031,.003,-.04,.01],[-s*.038,0,-.033,.008],[-s*.043,0,-.027,0]],light);
  bake(palm);bake(index);
  const wrist=v3(s*.042,-.022,.065);
  return {root,index,wrist};
}

export function watch(rig,a,hand,elbow){
  const band=rig.clothes.wrist;
  if(!band)return;
  if(!a.cuff){
    const p=a.cuff=group(rig.rig);
    cyl(p,0,0,0,.054,band==='cord'?.012:.032,band==='cord'?'#d65343':'#c09556',12);
    if(band==='watch'){
      cyl(p,.053,0,0,.025,.01,'#ffe592',12,1,0,Math.PI/2);
      cyl(p,.059,0,0,.021,.005,'#222f36',12,1,0,Math.PI/2);
      box(p,.063,.008,0,.002,.015,.002,lit('#fff6cf'));
      box(p,.063,0,.006,.002,.002,.012,lit('#f7b976'));
    }
    bake(p);
  }
  a.cuff.visible=true;
  a.cuff.position.lerpVectors(hand,elbow,.151);a.cuff.quaternion.copy(a.low.quaternion);
}

export function armTo(rig,i,target,low=0,elevation=0){
  const a=rig.arms[i],s=a.s;
  a.hand.visible=false;a.top.visible=a.low.visible=true;
  // The crouched eye drops 63 cm while the hip drops just 38. Brace the
  // upper arms below the eyeline and slightly forward of the shirt.
  const shoulder=v3(s*rig.width*.236,1.349+rig.torso.position.y-.25*low,.018+.085*low);
  const mid=elbow(shoulder,target,s,.342,Math.max(elevation,0));
  if(elevation>0){
    // Roll the elbow out as the rifle lifts. A nearly straight support
    // arm otherwise sweeps through the lens at the top of a staircase.
    const s=Math.sin(elevation),c=Math.cos(elevation);
    const dy=mid.y-1.54+.63*low,dz=mid.z-.161-.085*low;
    const lift=Math.max(0,.094+.811*(dy*s+dz*c)+dy*c-dz*s)*smooth(0,.683,elevation);
    mid.y-=c*lift;mid.z+=s*lift;
  }
  const fore=target.clone().lerp(mid,.01);
  join(a.top,mid,shoulder,.073);join(a.low,fore,mid,.037);
  if(!a.knuckle)a.knuckle=blob(rig.rig,0,0,0,.037,.037,.037,a.low.material);
  a.knuckle.visible=true;a.knuckle.position.copy(fore);
  if(i===1)watch(rig,a,target,mid);
}
export function wristInRig(hand,root,rig){
  return hand.wrist.clone().applyQuaternion(hand.root.quaternion).add(hand.root.position)
    .applyQuaternion(root.quaternion).add(root.position).sub(rig.root.position)
    .applyQuaternion(rig.root.quaternion.clone().invert());
}

export function makeSupplies(root){
  const frag=fragArt(root,false),aid=group(root),strip=group(root),loader=group(root);
  soft(aid,0,0,0,.126,.085,.061,'#ba4645');
  box(aid,0,0,.031,.013,.047,.003,'#fff2cf');
  box(aid,0,0,.032,.046,.013,.003,'#fff2cf');
  box(aid,0,.022,-.031,.117,.012,.006,'#6a3437');
  cyl(strip,0,0,0,.026,.054,'#efe5c7',10);
  cyl(strip,0,.028,0,.012,.002,'#855d47',10);
  for(let i=0;i<6;i++){
    const x=Math.sin(i*1.047)*.014,y=Math.cos(i*1.047)*.014;
    cyl(loader,x,y,0,.006,.044,'#e0a451',8,1,Math.PI/2);
    cyl(loader,x,y,-.024,.006,.012,'#91704a',7,.2,Math.PI/2);
  }
  cyl(loader,0,0,.024,.023,.016,'#272727',12,1,Math.PI/2);
  for(const o of [frag,aid,strip,loader]){bake(o);o.visible=false;}
  return {frag,aid,strip,loader};
}
export const smooth=(a,b,t)=>{
  const k=clamp((t-a)/(b-a));return k*k*(3-2*k);
};
export const timed=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));
export const PHASE=Object.freeze({insert:S.magazineInsert,contact:S.knifeContact/S.knifeDuration,throw:.217/.5});
export function equipmentPhase(m,t=m.time){
  const phase=(end,length)=>end>t?clamp(1-(end-t)/length):0;
  return {
    reload:phase(m.reloadUntil,m.reloadUntil-m.reloadStart||1),
    slash:phase(m.swing,S.knifeDuration),inspect:phase(m.inspect,1.627),
    grenade:phase(m.grenading,.5),aid:phase(m.aidUntil,.524)
  };
}
export function handsBusy(m,t=m.time){return m.swing>t||m.aidUntil>t||m.grenading>t||m.reloadUntil>t||m.inspect>t;}

export function poseSupply(kit,grenade,aid){
  const {frag,strip,aid:pouch}=kit.items,main=kit.right.root,off=kit.left.root;
  frag.visible=grenade>0&&grenade<PHASE.throw;
  pouch.visible=strip.visible=!!aid;
  if(grenade){
    const lift=timed(grenade,0,.161,.211,PHASE.throw),cast=timed(grenade,.19,PHASE.throw,.53,1);
    const loose=smooth(PHASE.throw-.027,PHASE.throw+.046,grenade);
    main.position.set(.173+.065*lift-.132*cast,-.165+.109*lift+.161*cast,-.326+.033*lift-.122*cast);
    main.rotation.set(-.35+cast*.62,.32,.291+cast*.37);
    frag.position.copy(main.position);frag.quaternion.copy(main.quaternion);
    off.position.set(-.144+.285*lift,-.206+.226*lift,-.34);off.rotation.set(.12,.092,-.48);
    kit.right.index.rotation.y=-.537*loose;
  }else if(aid){
    const wrap=timed(aid,0,.294,.792,1);
    off.position.set(-.186+.103*wrap,-.264+.165*wrap,-.341);
    off.rotation.set(-.16,-.598,.216);
    pouch.position.copy(off.position);pouch.position.y+=.036;pouch.quaternion.copy(off.quaternion);
    main.position.set(.164-.185*wrap,-.223+.127*wrap+.039*Math.sin(aid*14)*wrap,-.284);
    main.rotation.set(.17,1.05,-.82);
    strip.position.copy(main.position);strip.quaternion.copy(main.quaternion);
  }
  return grenade||aid;
}
