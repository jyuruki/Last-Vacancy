// Rehearse a complete set of keys without having to start a wave, rent
// a boat or wait for a particular action to become available.
const keys=spec=>spec.split(' ').map((s,index)=>{
  const [key,label,icon]=s.split('/');
  return {key,label:label||key[0].toUpperCase()+key.slice(1),icon:icon||key,style:index===0&&key==='main'?'major':''};
});
const normal='map view/Camera menu';
const field='map/Chart list/Gear/bag menu';
const knight='book view/Camera menu';
const presets=[
  ['','Common','','main/Primary/aim second/Second/shield alt/Swap/rotate jump extra/Extra/plus tool/Tool/gear'],
  ['town','On foot','','tool/Arrange/gear bag sprint/Run wave/Wave/use net/Net/fish'],
  ['ride','Driving','ride','main/Gas/up second/Brake/brake alt/Slide/slide extra/Rev/down tool/Horn/horn toggle/Race/flag drop/Recover/rotate book/Door/home'],
  ['court','Basketball','court','main/Shoot/aim second/Layup/up alt/Dunk/jump extra/Fake/rotate toggle/Pass/party tool/Shield/shield drop/Drop/down jump/Block/jump sprint/Run','book/Scorecard map view/Camera menu'],
  ['fish','Fishing','fish','main/Reel/rotate second/Twitch/wave alt/Lift/up tool/Tackle/bag book/Journal net/Scoop'],
  ['helm','Boating','fish','main/Ahead/up second/Back/down alt/Anchor/anchor extra/Fish/fish toggle/Return/home tool/Seats/party net/Net/fish'],
  ['prep','Kitchen','prep','main/Toss/up second/Erase/brush alt/Clear/rotate extra/Stretch/use view/Return/down','book/Tickets view/Look menu/Leave/close'],
  ['pier','Serving','pier','main/Throw/up drop/Set/down second/Pass/party book/Tickets'],
  ['air','Drone','air','main/Climb/up second/Down/down alt/Brake/minus toggle/Boost/sprint extra/Goggles/view','book/Customer/pin drop/Recall/home menu/Close/close'],
  ['lv','Survival','lv','main/Fire/aim alt/Aim/view second/Reload/rotate knife/Knife/sword extra/Switch/right tool/More/more jump crouch/Duck/down',field],
  ['gear','Gear','lv','tool/Back/back draw/Draw/sword inspect/Inspect/view aid/Aid/plus grenade/Frag/sun power/Power/wave sprint list/Gear/bag',field],
  ['plates','Practice','plates','main/Fire/aim second/Aim/view extra/Reload/rotate alt/Leave/close','menu'],
  ['bell','Bellgrave','bell','main/Attack/sword second/Parry/shield jump/Evade/sprint alt/Swap/rotate tool/Flask/flask lock/Focus/aim',knight],
  ['swap','Weapons','bell','slot1/Sword/sword slot2/Staff/wave slot3/Axe/axe slot4/Bow/aim alt/Close/close',knight]
];
export const padPresets=presets.map(([pad,name,mode,items,top=normal])=>({
  pad,name,mode,items:keys(items),top:keys(top),balance:false,
  title:['air','swap','prep'].includes(pad)?'':'Interact'
}));
export function padScope({mode,pad}){
  if(pad!==undefined)return pad;
  if(!mode)return 'town';
  return padPresets.some(row=>row.pad===mode)?mode:'';
}
export function padKey(group,scope){
  return scope?group+'.'+scope:group;
}
