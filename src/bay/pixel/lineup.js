import {options} from './core.js';
import {claw} from './claw.js';
import {freeShelves} from '../catalogue.js';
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
export function validResult(v){
  if(!v||typeof v.game!=='string'||!Object.hasOwn(byKey,v.game)||!Array.isArray(v.opt)||
     typeof v.practice!=='boolean'||typeof v.won!=='boolean'||!Number.isSafeInteger(v.score)||v.score<0||
     !Number.isSafeInteger(v.tickets)||v.tickets<0||v.tickets>120||v.practice&&v.tickets)return false;
  const opt=options(byKey[v.game],v.opt);
  return opt.length===v.opt.length&&opt.every((k,i)=>k===v.opt[i])&&v.board===[v.game,...opt].join('-');
}
function receipt(p,base){
  // Older guest awards include the household suffix. Look up either route
  // but store new results once per round, even when delivery is retried.
  const prior=base+'/'+p.id;
  return Object.hasOwn(p.receipts,prior)?prior:base;
}
export function collectResult(store,key,v){
  if(typeof key!=='string'||!v?.record||v.cash||v.xp||v.parts||!validResult(v))return false;
  const p=store.data,suffix='/'+p.id,base=key.endsWith(suffix)?key.slice(0,-suffix.length):key;
  if(!/^tide-[a-zA-Z0-9._-]{1,118}$/.test(base))return false;
  return store.reward(receipt(p,base),state=>bankResult(state,v));
}
export function resultState(store,token){
  const p=store.data,rev=p.receipts[receipt(p,'tide-'+token)];
  if(rev==null)return 'pending';
  return store.durable>=rev?'saved':store.issue?'blocked':'saving';
}
export function bankResult(p,v){
  if(!validResult(v)||!Number.isSafeInteger(p.tickets+v.tickets)||
    !Number.isSafeInteger((p.arcade.total||0)+v.tickets))return false;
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
  if(!freeShelves(p))return 'Free a garage shelf';
  if(typeof itemId!=='string'||!itemId||[...p.home.storage,...p.home.items,...(p.home.setAside||[])].some(o=>o.id===itemId))return 'Check the garage';
  p.home.storage.push({id:itemId,kind,source:'Pixel Tide',sealed:true});
  p.tickets-=price;
  if(!p.arcade.redeemed.includes(kind))p.arcade.redeemed.push(kind);
  return '';
}
