import {WEAPON_BY_ID} from '../data.js';
import {SIGHTS} from '../sights.js';
import {SURVIVOR} from '../player-native.js';
import {group,v3,blob,lit} from './kit.js';
import {clamp} from './math.js';
import {timed,PHASE,fingers,makeSupplies,poseSupply} from './weapon-hands.js';
import {rigWeapon,operate} from './weapon-parts.js';
import {gunArt,knifeArt} from './weapon-shapes.js';
import {finishFor,paintFor} from './career.js';
import {poseTonic,sipDuration,sipPhase} from './tonic.js';

// Public, cosmetic information only. Express the pose by its host-clock
// interval so a friend's fingers keep moving between the 15 Hz snapshots.
export function publicHands(m,t=m.time){
  if(m.readyFrag&&!m.transit?.riding&&m.health>0)return [0,-1,6];
  if(m.sipUntil>t&&sipPhase(m,t))return [0,-1,7,m.sipUntil,m.tonic];
  const k=m.aidUntil>t?5:m.grenading>t?4:m.swing>t?3:m.reloadUntil>t?2:m.inspect>t?1:0;
  const shooting=m.shotAt>t-.49;
  if(!m.aim&&!shooting&&!k)return;
  const a=[+!!m.aim,shooting?m.shotAt:-1];
  if(k){
    const end=[0,m.inspect,m.reloadUntil,m.swing,m.grenading,m.aidUntil][k];
    a.push(k,end,k===2?m.reloadStart:0);
  }
  return a;
}
export function heldWeapon(m,profile){
  const gun=m.t.guns[m.t.slot];
  if(m.transit?.riding)return 'lv/riding';
  const id=m.knife?'Knife':gun.id,paint=finishFor(profile,id),sight=m.knife?'Iron':gun.sight||'Iron';
  // Keep the original packet for factory finishes. Colour is an optional
  // token on the visible prop, independent of loadout and combat authority.
  return 'lv/'+id+(sight!=='Iron'||paint!=='default'?'/'+sight:'')+(paint==='default'?'':'/'+paint);
}
export function showGear(rig,a){
  if(!a.held?.startsWith('lv/'))return;
  const [,key,optic,token]=a.held.split('/'),finish=paintFor(token).key;
  if(key!=='Knife'&&!Object.hasOwn(WEAPON_BY_ID,key))return;
  const sight=SIGHTS.includes(optic)?optic:'Iron';
  const root=rig.prop=group(rig.rig);
  const gun=key==='Knife'?null:gunArt(key,sight,true,finish);
  if(gun)root.add(gun);
  const knife=knifeArt(key==='Knife'?finish:'default');root.add(knife);knife.rotation.x=-.818;
  const flash=group(root,0,.056,-(gun?.userData.barrel||.26)-.047);
  if(gun){flash.position.copy(gun.userData.muzzlePosition);flash.position.z-=.047;}
  blob(flash,0,0,0,.07,.043,.135,lit('#ffce7b'),true);
  const kit=rig.lvGear={key,root,gun,knife,flash,rig:gun?rigWeapon(gun,key):{},
    right:fingers(root,rig,1),left:fingers(root,rig,-1),items:makeSupplies(root)};
  root.name='Crew equipment';kit.flash.visible=false;
}
export function poseGear(rig,a,run){
  const kit=rig.lvGear;
  if(!kit||kit.root!==rig.prop)return;
  const {root,flash,key,gun,knife}=kit;
  root.visible=!a.down;
  if(!root.visible)return;
  const now=run.time;
  const packet=run.host?run.members.get(a.id):run.teammates?.find(c=>c.id===a.id);
  const play=run.host&&packet?publicHands(packet,now):packet?.gesture;
  const [aim=0,shot=-1,k,end=0,start=0]=play||[];
  const length=k===7?sipDuration:[0,1.627,end-start,SURVIVOR.knifeDuration,.5,.524][k]||1;
  const f=end>now?clamp(1-(end-now)/length):0;
  const reload=k===2?f:0,slash=k===3?f:0,inspect=k===1?f:0;
  const blade=slash>0||key==='Knife',age=now-shot;
  const cast=timed(slash,.082,.397,.513,1),wind=timed(slash,0,.097,.123,PHASE.contact);
  const turn=timed(reload,0,.219,.738,1),check=timed(inspect,0,.212,.705,1);
  kit.pump=timed(age,.07,.245,.28,.413);kit.kick=Math.max(0,.067-age);
  kit.id=blade?'Knife':key;
  operate(kit,reload,cast,check);
  const supply=poseSupply(kit,k===6?.224:k===4?f:0,k===5?f:0);
  const raise=!blade&&!supply&&!turn&&!check&&aim;
  if(gun)gun.visible=!blade&&!supply;
  knife.visible=blade&&!supply;flash.visible=!blade&&!supply&&age<.079;
  const eye=(a.duck?1.049:1.51);
  const pitch=clamp(a.pitch,-1.13,1.17);
  const reach=blade?.413+.173*cast:.395;
  if(supply){
    root.position.set(0,eye-.107,.071);root.rotation.set(pitch*.4,Math.PI,0,'YXZ');
  }else{
    const x=-.147+turn*.09-.102*wind+.384*cast;
    const y=eye-(raise?.08:.261)+Math.sin(pitch)*reach+turn*.067+check*.109;
    root.position.set(x,y,.113+Math.cos(pitch)*reach);
    root.rotation.set(pitch+kit.kick*1.826+turn*.22-.284*cast,Math.PI+turn*.626+check*.867+.92*cast,
      turn*.511+check*.312+cast*.81,'YXZ');
  }
  if(blade&&!supply){
    kit.left.root.position.copy(v3(.268,eye-.392,.324).sub(root.position)
      .applyQuaternion(root.quaternion.clone().invert()));
  }
  if(k===7||kit.bottle?.visible)poseTonic(kit,start,k===7?f:0,{eye,head:rig.head});
  const wrist=h=>h.wrist.clone().applyQuaternion(h.root.quaternion).add(h.root.position)
    .applyQuaternion(root.quaternion).add(root.position).toArray();
  return {hands:[wrist(kit.right),wrist(kit.left)],gripping:true};
}
