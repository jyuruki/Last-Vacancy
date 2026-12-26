import process from 'node:process';
import {pursue,venues,prepareMetro} from '../tests/support/bay-horde.mjs';

const all=process.argv.includes('--all'),hz=process.argv.includes('--half')?30:60;
const motion=all||process.argv.includes('--move');
const named=venues.filter(venue=>process.argv.includes(venue));
const chosen=named.length?named:venues;
if(chosen.includes('TerminalZero'))await prepareMetro();
const matrix=[];
if(all||!motion)for(const seed of [6789123,6789124,7939978]){
  for(const wave of [1,3,7,10])matrix.push({seed:String(seed),wave,expand:wave>1});
}
if(motion)for(const [i,wave] of [3,6,7,9,10,12].entries()){
  matrix.push({seed:String(6789123+i),wave,expand:true,motion:true});
}
let failures=0,total=0;
for(const scenario of matrix)for(const venue of chosen){
  const r=pursue({...scenario,venue,hz});
  console.log(JSON.stringify(r));
  if(r.missing||r.unsafe||r.closest<4.85||r.contacts!==r.expected)failures++;
  total+=r.contacts;
}
const count=matrix.length*chosen.length;
console.log('Seeded pursuit runs',count,'passed',count-failures,'windups',total);
if(failures)process.exitCode=1;
