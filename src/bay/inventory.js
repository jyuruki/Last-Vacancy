import {additions,product,reservedShelves} from './catalogue.js';
import {knownGun,optics} from './kit-state.js';
import {ammoTypes} from './field-data.js';
import {paymentKey} from './wallet-save.js';

const furniture=kind=>typeof kind==='string'&&kind!=='carton'&&Object.hasOwn(product,kind);
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const upgrades=new Set(additions.map(([key])=>key));

// Both the cash register and the save reader need a real destination
// for each purchase. A temporary floor carton is never a stock item.
export function knownItem(item){
  if(!record(item)||typeof item.sku!=='string')return false;
  const k=item.sku;
  switch(item.kind){
    case 'home':return furniture(k);
    case 'gun':return knownGun(k);
    case 'ammo':return Object.hasOwn(ammoTypes,k);
    case 'gear':return ['aid','grenade','vest'].includes(k);
    case 'sight':return k!=='Iron'&&optics.includes(k);
    default:return false;
  }
}
export function restoreInventory(p){
  const h=p.home,used=new Set();
  const claim=item=>{
    if(!paymentKey(item.id)||used.has(item.id))throw Error('Invalid or repeated item ID');
    used.add(item.id);
  };
  if(!Array.isArray(p.parcels)||p.parcels.length>12)throw Error('Invalid parcel bag');
  for(const parcel of p.parcels){
    if(!knownItem(parcel))throw Error('Unknown parcel');
    claim(parcel);
  }
  for(const list of [h.items,h.storage,h.setAside||[]])for(const item of list){
    const packed=item.kind==='carton'&&list===h.items;
    if(list===h.items&&!packed&&item.sealed)item.sealed=false;
    if(!furniture(packed?item.contents:item.kind))throw Error('Unknown household item');
    claim(item);
  }
  if(!h.additions.every(k=>upgrades.has(k))||!h.finishes.every(k=>typeof k==='string'))
    throw Error('Unknown house improvement');
  if(new Set(h.additions).size!==h.additions.length)h.additions=[...new Set(h.additions)];
  if(!record(h.lamps))h.lamps={};
  // Early saves could fill a promised space before the owner got home.
  // Keep every box and its contents, including fish and repaired variants.
  const limit=48-reservedShelves(p);
  if(h.storage.length>limit)h.setAside=h.storage.splice(limit).concat(h.setAside||[]);
}
