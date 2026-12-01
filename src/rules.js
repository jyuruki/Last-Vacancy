import { WEAPON_BY_ID } from './data.js';

// Match balance depends only on the run. A profile, skin, rarity or knife shape
// is never an input to these functions.
export const WEAPON_SIGHTS = ['Iron','Reflex','Holographic','Magnified'];
export function makeWeapon(id = 'Pistol', random = null) {
 const spec = WEAPON_BY_ID[id];
 if (!spec) throw new Error(`Unknown weapon ${id}`);
 return {id,mag:spec.magazine,reserve:id==='Pistol'?96:spec.magazine*5,tier:0,evolution:'Stock',sight:random?WEAPON_SIGHTS[Math.min(3,Math.floor(random()*4))]:'Iron',shots:0,charge:0};
}
export function weaponStats(weapon,perks = new Set(),curse = '') {
 const spec = WEAPON_BY_ID[weapon.id];
 const packed = weapon.tier > 0;
 return {...spec,magazine:spec.magazine*(packed?2:1),damage:spec.damage*(packed?1.85:1)*(perks.has('DoubleTap')?2:1)*(curse==='Glass Heart'?1.6:curse==='Heavy Hand'?1.4:1),reload:spec.reload*(perks.has('Speed')?.57:1)*(curse==='Heavy Hand'?1.65:1)};
}
export function packPrice(weapon) { return 2500+1500*weapon.tier; }
export function upgradeWeapon(weapon,evolution) {
 if(weapon.tier>=3)return false;
 if(weapon.evolution==='Stock')weapon.evolution=evolution;
 weapon.tier++;
 const capacity=WEAPON_BY_ID[weapon.id].magazine*2;
 weapon.mag=capacity;weapon.reserve=Math.min(9999,weapon.reserve+capacity*3);
 return true;
}
export function maxHealth(perks,curse=''){return (perks.has('Jug')?200:100)*(curse==='Glass Heart'?.65:1);}
export function newRecord({id,venue,size,seed}) {return {id,venue,size,seed,startedAt:Date.now(),wave:1,completedWaves:0,kills:0,heads:0,specials:0,mutants:0,bosses:0,seconds:0,questComplete:false,weapons:{}};}
export function recordKill(record,enemy,context={}) {
 const special=enemy.type!=='normal',mutant=(enemy.mutations?.length||enemy.traits?.size||0)>0;
 record.kills++;record.heads+=Number(!!context.headshot);record.specials+=Number(special);record.mutants+=Number(mutant);record.bosses+=Number(enemy.type==='boss');
 const id=context.weaponId||'Environment';
 if(id==='Knife'||WEAPON_BY_ID[id]){const w=record.weapons[id] ||= {kills:0,heads:0,specials:0,mutants:0};w.kills++;w.heads+=Number(!!context.headshot);w.specials+=Number(special);w.mutants+=Number(mutant);}
}
