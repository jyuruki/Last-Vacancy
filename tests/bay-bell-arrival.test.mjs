import test from 'node:test';
import assert from 'node:assert/strict';
import {blank} from '../src/bay/save.js';
import {ensureKnight} from '../src/bay/bell-data.js';
import {expedition,checkpoint} from '../src/bay/bell-routes.js';
import {vault} from '../src/bay/bell-vault.js';
import {Space} from '../src/bay/space.js';
import {dist} from '../src/bay/math.js';
import {findLanding} from '../src/bay/bell-arrival.js';

const ctx={fillRect(){},fillText(){},createRadialGradient(){return {addColorStop(){}};}};
globalThis.document={createElement(){return {getContext(){return ctx;}};}};
function scene(key,seed){
 const s=blank(),city=ensureKnight(s.bell),r=city.routes[key]=expedition(key,seed);
 const g={s,opt:{power:true},elapsed:0,bell:{city,route:key=>city.routes[key],dress(){},me(){},live(){}}};
 return {r,w:vault(g,'route:'+key)};
}
for(const key of ['quay','ward','spire'])test('four simultaneous arrivals at each legal '+key+' checkpoint',()=>{
 for(const seed of ['bell','four','ruby']){
  const {r,w}=scene(key,seed);
  try{
   for(const q of r.layout.rooms){
    if(!q.primary||q.kind==='guardian')continue;
    r.checkpoint=q.id;
    const spots=[];
    for(let j=0;j<4;j++){
     const p=findLanding(w,r,[],spots);
     assert.ok(p,'No room at '+q.id+' '+q.kind+' for arrival '+(j+1));
     assert.ok(w.safe(p)&&dist(p,checkpoint(r))<2.48);
     assert.ok(spots.every(o=>dist(o,p)>=.823));
     spots.push(p);
    }
   }
  }finally{w.free();}
 }
});
test('a friend on a narrow stair never beckons the guest through a railing or off the floor',()=>{
 const w=new Space({},'bell'),r=expedition('quay',1);
 const friend={x:0,y:3,z:-7,yaw:0};w.land=()=>-18;
 w.floor(0,3,-7,1.2,2.543);w.solid(0,3.457,-7.557,1.6,.916,.09);
 const p=findLanding(w,r,[friend]);assert.ok(p&&p.y===3&&p.z>friend.z&&Math.abs(p.x)<.62);
});
test('a rush warning and a live pool force the shared arrival back to a clear checkpoint',()=>{
 const w=new Space({},'bell'),r=expedition('quay',1);
 const mate={id:'go',x:0,y:0,z:-7,yaw:0},hazard={...mate,r:2.7,life:3};
 const z={foes:new Map(),heroes:new Map(),hazards:[hazard]};
 const land=()=>findLanding(w,r,[mate],[],z);
 assert.deepEqual(land(),checkpoint(r));hazard.life=0;
 assert.ok(dist(land(),mate)<1.1);
 const e={x:0,y:0,z:-4,r:.66,hp:12};
 e.attack={...e,type:'line',key:'crush',r:8,w:3,yaw:0};
 z.foes.set('danger',e);assert.deepEqual(land(),checkpoint(r));
 z.foes.clear();z.heroes.set('go',{down:true});assert.deepEqual(land(),checkpoint(r));
 z.heroes.clear();mate.away=true;assert.deepEqual(land(),checkpoint(r));
});
