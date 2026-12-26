import {WEAPON_BY_ID} from '../data.js';
import {arms} from './economy.js';
import {group,box,soft,cyl,ring,lit,bake} from './kit.js';
import {ink,brass,wood} from './props.js';

export function gunArt(id='Pistol',sight='Iron',mechanism=false){
  const w=WEAPON_BY_ID[id],i=arms.findIndex(a=>a.sku===id),a=group(null);
  const short=['Pistol','Magnum','MachinePistol'].includes(id),special=w.kind!=='bullet',wooden=['Scattergun','Coach','Marksman'].includes(id);
  const base=wooden?'#844629':short?'#30313c':'#303c42',metal='#64707c',dark='#1b212b';
  const neon=lit(['#6ceaff','#ff8f61','#e495ea','#94fcbb'][i%4]);
  const barrel=short?.253:id==='SMG'?.461:id==='Marksman'?.886:.647+(i%4)*.044,thick=special?.059:short?.026:.043;
  soft(a,0,.044,-barrel*.264,thick*2,.087,barrel*.647,special?'#42375b':base);
  box(a,0,-.028,.016,.051,.121,.062,base,0,0,-.187);
  box(a,0,-.044,-.047,.043,.017,.095,metal);
  for(const x of (id==='Coach'?[-.025,.025]:[0])){
    cyl(a,x,.061,-barrel*.667,short?.017:.022,barrel*.647,dark,10,1,Math.PI/2);
    cyl(a,x,.061,-barrel,short?.02:.028,.045,metal,10,1,Math.PI/2);
  }
  box(a,0,.093,-.019,thick*1.93,.039,.096,metal);
  box(a,0,.118,-.024,.02,.021,.018,lit('#ffd578'));
  box(a,0,.104,-barrel*.837,.013,.047,.026,metal);
  if(id==='Magnum')cyl(a,0,.027,-.053,.056,.107,metal,10,1,Math.PI/2);
  if(!short){
    soft(a,0,.009,.188,.068,.114,.336,wooden?wood:dark);
    box(a,0,-.043,.354,.072,.194,.057,base);
    soft(a,0,.002,-barrel*.646,.088,.088,.24,base);
    if(id==='Drum')a.userData.magazine=cyl(a,0,-.062,-.146,.075,.094,ink,14,1,Math.PI/2);
    else if(!wooden&&!special)a.userData.magazine=box(a,0,-.053,-.144,.042,.149,.087,metal,0,0,.142);
    for(let j=0;j<5;j++)box(a,0,.097,-barrel*.361-.032*j,thick*1.8,.029,.012,metal);
  }
  if(mechanism){
    if(['Pistol','MachinePistol'].includes(id))a.userData.magazine=box(a,0,-.055,.018,.038,.103,.058,metal,0,0,-.16);
    if(a.userData.magazine)a.userData.magazine.userData.mobile=true;
  }else delete a.userData.magazine;
  if(special){
    for(let i=0;i<3;i++)ring(a,0,.059,-barrel*(.707+.061*i),.069,.011,neon,0);
    for(const s of [-1,1])box(a,s*.065,.046,-.187,.019,.036,.25,neon);
    if(id==='Blade')for(const s of [-1,1])box(a,s*.09,.05,-barrel+.069,.027,.021,.363,metal,s*.17);
  }
  if(sight!=='Iron'){
    cyl(a,0,.168,-.112,.048,sight==='Magnified'?.225:.061,dark,12,1,Math.PI/2);
    cyl(a,0,.168,sight==='Magnified'?.008:-.072,.041,.012,lit('#4c9ca7'),12,1,Math.PI/2);
  }
  a.userData.barrel=barrel;return bake(a);
}
export function knifeArt(){
  const o=group(null);
  cyl(o,0,0,0,.022,.171,wood,9);
  box(o,0,.081,0,.082,.019,.038,brass);
  box(o,0,.187,0,.048,.193,.016,'#aabac5');
  cyl(o,0,.311,0,.029,.084,'#dadee7',4,0);
  return bake(o);
}
