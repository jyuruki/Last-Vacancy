import {claw} from './claw.js';
import {bank} from './bank.js';
import {drop} from './drop.js';
import {lock} from './lock.js';
import {pierCircuit} from './circuit.js';
import {thirdBell} from './third.js';
import {little} from './little.js';
import {lantern} from './deep.js';
import {signal} from './signal.js';
import {crossfade} from './crossfade.js';
import {bloom} from './bloom.js';
import {tug} from './tug.js';
import {airMail} from './mail.js';
import {skyStack} from './stack.js';
import {moonHopper} from './moon.js';
import {brickBlitz} from './brick.js';

export const lineup=[claw,bank,drop,lock,pierCircuit,thirdBell,little,lantern,signal,crossfade,bloom,tug,airMail,skyStack,moonHopper,brickBlitz];
export const byKey=Object.fromEntries(lineup.map(v=>[v.id,v]));
export const prizeList=[['shell',12],['bear',24],['ship',38],['cup',65]];
export const publicKey=spec=>'tide-'+spec.id;
export const homeKey=id=>'repaired-'+id;
export const high=(p,spec,indexes)=>p.arcade.bests[[spec.id,...indexes].join('-')]||0;
export function bankResult(p,v){
  if(!Object.hasOwn(byKey,v.game)||typeof v.board!=='string'||!Number.isSafeInteger(v.score)||v.score<0||
     !Number.isSafeInteger(v.tickets)||v.tickets<0||v.tickets>120||v.practice&&v.tickets)return false;
  const hall=p.arcade;
  hall.bests[v.board]=Math.max(hall.bests[v.board]||0,v.score);
  if(!v.practice){
    p.tickets+=v.tickets;hall.plays++;
    hall.total=(hall.total||0)+v.tickets;
    if(v.won)(hall.cleared??={})[v.game]=true;
  }
}
export function redeem(p,kind,itemId){
  const found=prizeList.find(pair=>pair[0]===kind);
  if(!found)return 'Choose a prize';
  const price=found[1];
  if(p.tickets<price)return 'Need '+(price-p.tickets)+' more tickets';
  if(p.home.storage.length>=48)return 'Free a garage shelf';
  if(!itemId||p.home.storage.some(o=>o.id===itemId)||p.home.items.some(o=>o.id===itemId))return 'Check the garage';
  p.home.storage.push({id:itemId,kind,source:'Pixel Tide',sealed:true});
  p.tickets-=price;
  if(!p.arcade.redeemed.includes(kind))p.arcade.redeemed.push(kind);
  return '';
}
