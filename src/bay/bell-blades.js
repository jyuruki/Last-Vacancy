import {clamp,mix} from './math.js';

// Animation and hit resolution share a fraction of the same action clock.
const sword=[[.492,.355],[.54,.362],[.719,.417]];
const axe=[[.871,.462],[1.066,.503]];
const thrust=[.564,.293],counter=[.781,.372],staff=[.676,.372];
export function attackTiming(slot,action,swing){
  if(action==='counter')return counter;
  if(action==='riposte')return thrust;
  return slot===0?sword[(swing||1)-1]:slot===2?axe[(swing||1)-1]:staff;
}
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export const haftExtension=.606;

export function strikePose(h){
  const {slot,action,swing}=h;
  const [duration,hit]=attackTiming(slot,action,swing);
  const t=clamp(h.progress||0);
  const axe=slot===2,stab=action==='riposte';
  const chop=axe?swing===2||action==='counter':swing===3;
  const side=swing===2?-1:1;
  const prep=hit-Math.min(.187/duration,hit*.519);
  const end=hit+Math.min(.18/duration,.267);
  const up=smooth(t/prep),into=smooth((t-prep)/(hit-prep));
  const through=smooth((t-hit-.027)/(end-hit-.027)),home=smooth((t-end)/(1-end));
  const pose=(base,raised,touch,across)=>mix(mix(mix(mix(base,raised,up),touch,into),across,through),base,home);
  const drive=pose(0,0,1,stab?.824:.481);
  const tilt=pose(0,-.326,0,.338)*side;
  const twist=chop||stab?0:tilt;
  const duck=pose(0,.131,stab?.453:axe?.461:.219,chop?.637:.318);
  const press=drive*(stab?.296:axe?.239:.173);
  const rx=pose(axe?.425:.824,chop?-.748:stab?.426:1.212,Math.PI/2+(chop?.082:0),chop?(axe?2.093:2.299):stab?1.574:1.787);
  const ry=pose(0,chop?-.114:stab?.112:-side*1.135,axe?.066:.098,chop?.095:stab?.098:side*1.239);
  const rz=pose(axe?-.81:.421,axe?-.141:.076,0,0);
  // For the axe this is the midpoint between two palms on the haft.
  // The shaft passes through both hands including through the overhead chop.
  const grip=axe?[
    pose(-.148,chop?.037:-side*.145,-.072,chop?-.048:side*.191),
    pose(1.164,chop?1.721:1.425,1.093,chop?.986:1.17),
    pose(.351,chop?.279:.331,.471,chop?.43:.355)
  ]:[
    pose(-.372,stab?-.389:chop?-.241:-side*.363,-.123,chop?-.103:stab?-.1:side*.281),
    pose(1.04,chop?1.768:stab?1.177:1.387,1.151,chop?.897:1.044),
    pose(.241,stab?.081:.288,stab?.643:.591,stab?.571:chop?.517:.412)
  ];
  const turn=chop?-Math.PI*.5*up*(1-home):0;
  return {rx,ry,rz,turn,grip,press,duck,twist,drive,lean:-twist,span:pose(.213,.169,.142,.163)};
}
