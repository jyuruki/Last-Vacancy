// Local +Z points out of the shop towards the street. The bench front,
// hands and first-person work camera use the same axes as the shop mesh.
import {place} from './geography.js';
import {daily,recipes,craftReason} from './economy.js';

// Ada always has a demonstration panel. A personal purchase is only
// offered against this day's actual unsold lot, at the counter price.
export function cabinetLot(today){
 const r=daily(null,today).find(r=>r.home==='cabinet');
 return r?{...r,shop:'second'}:null;
}
export function cabinetOffer(s,today){
 const recipe=cabinetLot(today);
 const why=recipe?craftReason(s,recipe,today):'No cabinet today';
 return {recipe,why,practice:!!why};
}
export const workshopSpecs={
 foundry:{id:'press',name:'Copper press',u:3.64,v:1.18,item:'bars',width:2.75},
 tide:{id:'pool',name:'Field practice',u:2.813,v:-.55,item:'Overdrive',width:2.623},
 second:{id:'deck',name:'Arcade repair',u:3.541,v:-4.817,item:'cabinet',width:2.039},
 lamp:{id:'jig',name:'Beacon bench',u:2.59,v:.641,item:'beacon',width:2.14}
};
export function benchAt(shop){
 const l=place[shop],b=workshopSpecs[shop];
 const front=l.front,x=l.x+front*b.u,z=l.z+front*b.v,y=.052;
 const yaw=front>0?0:Math.PI,local=(u,h,v)=>({x:x+front*u,y:y+h,z:z+front*v});
 const recipe=shop==='second'?cabinetLot(1):recipes.find(r=>r.shop===shop&&(r.home===b.item||r.gear===b.item||r.out?.[b.item]));
 return {...b,x,y,z,yaw,shop,front,local,recipe,stand:{...local(0,0,1.081),yaw},point:local(0,1.155,.472)};
}
export const workshops=Object.values(workshopSpecs).map(b=>b.id);
export const benches=Object.fromEntries(Object.keys(workshopSpecs).map(shop=>{
 const b=benchAt(shop);return [b.id,b];
}));
