import {readFileSync} from 'node:fs';
import {Scene} from 'three';
import {generateNativeWorld,loadNativeRuntime} from '../../src/native-runtime.js';
import {NativeWorld} from '../../src/native-world.js';
import {hash} from '../../src/bay/math.js';
import {freshPlan} from '../../src/bay/survival-data.js';
import {Site} from '../../src/bay/trip-site.js';
import {markLockers} from '../../src/bay/field-lockers.js';
import {joinShopFloors,joinUpperLandings} from '../../src/bay/station-floors.js';
import {extendAtrium} from '../../src/bay/atrium-plan.js';
import {setupMember} from '../../src/bay/trip-fight.js';
import {packStand,packTrails} from '../../src/bay/trail-pack.js';
import {FieldView} from '../../src/bay/field-view.js';
import {faceTrailBoards} from '../../src/bay/field-art.js';

const asset=name=>readFileSync(new URL('../../public/assets/native/'+name+'.wasm',import.meta.url));
await loadNativeRuntime(asset('motel-world'));
export async function prepareMetro(){
  await loadNativeRuntime(asset('terminal-zero-v39'),{venue:'TerminalZero',worldVersion:5});
}

// Exercise the actual generated layout, collision bins, mobile reach,
// room flags and expedition objects without requiring WebGL or saving.
export function fixture(t,venue,host=true,seed='6789123'){
  const spec={...freshPlan(venue,false,seed),facilitySeed:hash('facilities/'+venue+'/'+seed)};
  const trail=venue==='Nature';
  const nativeData=generateNativeWorld(spec,trail?packStand:undefined);
  if(trail){packTrails(nativeData);faceTrailBoards(nativeData);}
  nativeData.stations=nativeData.stations.filter(raw=>![3,4,6].includes(raw.kind));
  if(venue==='TerminalZero'){joinShopFloors(nativeData);joinUpperLandings(nativeData);}
  const gallery=extendAtrium(nativeData);
  const scene=new Scene(),n=new NativeWorld(scene,{...spec,nativeData,mobileView:trail?new FieldView({}):null}),g={sound:{play(){}}};
  if(gallery)n.gallery=gallery;
  markLockers(n,seed);
  const local=setupMember('profile',{stock:{},cards:{}},{...n.spawn,yaw:0,pitch:0},{enemies:[]},1.3);
  const run={g,w:{scene},world:n,local,host,members:new Map([[local.id,local]]),opened:[],power:false,message(){},signal(){}};
  const site=run.site=Object.assign(Object.create(Site.prototype),{n,g,run,quest:{},spots:[],drops:[],
    things:n.interactables,byId:new Map(n.interactables.map(i=>[i.id,i]))});
  site.fitDevices();
  t.after(()=>{site.dispose();n.dispose();});
  const open=()=>{
    let progress;
    do{
      progress=false;
      for(const gate of n.doors)if(n.unlock(gate.id)){run.opened.push(gate.id);progress=true;}
    }while(progress);
    n.update(1,2,n.spawn);
    local.time=2;
  };
  return {n,g,site,local,run,open};
}
export function face(item,m,r=1.4){
  m.position.copy(item.stationPosition).addScaledVector(item.forward,r);
  const to=item.usePosition.clone().sub(m.position);
  m.yaw=-Math.atan2(to.x,-to.z);
  m.pitch=Math.atan2(to.y-1.62,Math.hypot(to.x,to.z));
  return m;
}
export const packet=site=>JSON.parse(JSON.stringify(site.snapshot()));
