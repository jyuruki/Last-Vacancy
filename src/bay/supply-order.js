import {canBuy,ammoTypes} from './economy.js';
import {crateSlots,fieldManifest,gearLimit} from './packing.js';

// Quote one counter order. Keep paid parcels, the unpaid bag and stock at
// home separate. Only unpacked stock is ready for departure at the motel.
export function supplyOrder(profile,item,cart=[],direct=false,requested=1){
  const {sku,kind}=item,isAmmo=kind==='ammo';
  if(!isAmmo&&kind!=='gear')return null;
  const size=isAmmo?ammoTypes[sku]?.size:1,slots=isAmmo?crateSlots:gearLimit(sku);
  if(!size||!slots)return null;
  const manifest=fieldManifest(profile);
  const selected=!isAmmo||Object.hasOwn(manifest.ammo,sku);
  const capacity=slots*size;
  const boxes=list=>list.filter(a=>a.kind===kind&&a.sku===sku).length;
  const bag=direct?[]:cart;
  const incoming=(boxes(bag)+boxes(profile.parcels))*size;
  const stock=(isAmmo?profile.supply.ammo[sku]:profile.supply[sku])||0;
  const before=stock+(direct?0:incoming);
  const added=[];
  let reason='';
  // One tap on Max orders at most a departure's worth. Full validation
  // is repeated on commit, including every already paid parcel.
  while(added.length<slots){
    reason=canBuy(profile,item,[...bag,...added],direct);
    if(reason)break;
    added.push(item);
  }
  const max=added.length;
  const wanted=Number.isSafeInteger(requested)?requested:1;
  const count=Math.max(1,Math.min(max,wanted));
  const after=before+size*count;
  const packed=selected?Math.min(after,capacity):0;
  const held=selected?Math.min(before,capacity):0;
  const fill=Math.max(0,Math.min(max,Math.ceil((capacity-before)/size)));
  return {count,max,fill,reason,items:added.slice(0,count),stock,incoming,capacity,slots,size,
    selected,after,packed,held,boxed:after-packed,price:item.price*count,total:count*size};
}

// Combine adjacent, identical supply packages for the paper invoice only.
// The bag keeps its true order so Undo always removes just one package.
export function counterRows(cart){
  const rows=[];
  for(const item of cart){
    const last=rows.at(-1);
    if(last&&(item.kind==='ammo'||item.kind==='gear')&&last.kind===item.kind&&
       last.sku===item.sku&&last.name===item.name&&last.price===item.price)last.count++;
    else rows.push({...item,count:1});
  }
  return rows.map(({count,kind,sku,name,price,core})=>{
    const ammo=kind==='ammo'&&ammoTypes[sku];
    const label=ammo?ammo.name+' × '+(ammo.size*count):count>1?count+' × '+name:name;
    return {count,label,price,total:price*count,cores:(core||0)*count,destination:kind==='home'?'Garage':'Armoury'};
  });
}
