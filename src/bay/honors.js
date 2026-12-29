import {DUELISTS,DUEL_CUES} from '../boss-duels.js';

export const honors=DUELISTS.map(([name,...moves],i)=>({
  name,moves,hints:moves.map((_,j)=>DUEL_CUES[1+i+j*8].hint),
  title:['Last stop','The choir','The toll','After hours','The furnace','The split','Weightless','Signal green'][i],
  tint:['#ed684d','#7fbcf5','#efad36','#d77776','#ec6043','#ae90de','#66babc','#62c592'][i]
}));
// Eight public plinths and one chosen spotlight. Never send the journal, save,
// unplaced items or the visitor's own trophy list with the shared room.
export function honorState(lv){
  let mask=0;
  for(const [i,b] of honors.entries())if(lv.trophies.includes(b.name))mask|=1<<i;
  const selected=honors.findIndex(b=>b.name===lv.spotlight);
  return {mask,star:selected>=0&&mask&(1<<selected)?selected:-1};
}
export function sharedHonors(s){
  if(s.home.additions.includes('trophy'))return honorState(s.lv);
}
export function hallState(g){
  if(!g.net?.guest)return honorState(g.s.lv);
  const a=g.net.shared?.honors;
  const mask=Number.isInteger(a?.mask)?a.mask&255:0;
  const star=Number.isInteger(a?.star)&&a.star>=0&&a.star<8&&(mask&(1<<a.star))?a.star:-1;
  return {mask,star};
}
export function chooseHonor(g,i){
  const o=honors[i];
  if(!o||g.net?.guest||!g.s.home.additions.includes('trophy')||!g.s.lv.trophies.includes(o.name))return false;
  g.s.lv.spotlight=g.s.lv.spotlight===o.name?'':o.name;g.save();g.homeChanged();
  return true;
}
