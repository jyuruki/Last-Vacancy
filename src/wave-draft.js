export const WAVE_BUFFS = {
  Reserves: ['Reserves','Refill two magazines now. Future ammunition grants carry extra rounds.'],
  Fleet: ['Fleet Footed','Move 9% faster per stack, up to 55%.'],
  Stagger: ['Stagger','The final round in your magazine staggers its target.'],
  Bounty: ['Bounty','Earn 45 extra points per stack for a staggered kill.'],
  Heavy: ['Heavy Rounds','Increase firearm damage by 13% per stack.'],
  Leech: ['Blood Draw','Recover 8 health per stack for each credited kill.']
};

export function offerBuffs(random) {
  const pool=Object.keys(WAVE_BUFFS), choices=[];
  while(choices.length<3)choices.push(pool.splice(Math.floor(random()*pool.length),1)[0]);
  return choices;
}

export function takeBuff(game,id,magazine) {
  if(!game.draftOffer?.includes(id))return false;
  game.draftOffer=null;
  game.buffs[id]=(game.buffs[id]||0)+1;
  if(id==='Reserves'){
    const weapon=game.weapons[game.slot];
    weapon.reserve=Math.min(9999,weapon.reserve+2*magazine+3*game.buffs.Reserves);
  }
  return true;
}
