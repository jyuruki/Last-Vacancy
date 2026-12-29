import {ammoTypes} from './field-data.js';
import {line,title} from './interface.js';

const names={pistol:'Pistol rounds',rifle:'Rifle rounds',heavy:'Heavy rounds',vest:'Lined vest',grenade:'Grenades',aid:'First aid'};
export function supplyLines(rows,live=false){
  if(!rows?.length)return [];
  return [title('Personal supplies'),...rows.map(({key,used,unused,remaining})=>{
    const name=names[key]||ammoTypes[key]?.name||key;
    const details=[used+(ammoTypes[key]?' fired':' used')];
    if(unused)details.push(unused+(live?' unused':' returned'));
    return line(name,details.join(' · '),null,remaining+(live?' on return':' in stock'));
  })];
}
