import {tankShape} from './fish-guide.js';
export const PRODUCTS=[
 ['chair','Reading chair',95,.92,.92,1,'Furniture','sit'],
 ['table','Low table',80,1.36,.75,.48,'Furniture','surface'],
 ['fern','Potted fern',52,.59,.59,.81,'Décor','small'],
 ['lamp','Floor lamp',122,.56,.56,1.61,'Lighting','light'],
 ['rug','Kilim rug',110,2.3,1.6,.045,'Décor','rug'],
 ['sofa','Harbour sofa',250,2.19,.91,1,'Furniture','sit'],
 ['bookcase','Alder bookcase',184,1.45,.44,1.89,'Furniture','shelf'],
 ['records','Record cabinet',195,1.42,.58,.89,'Furniture','surface'],
 ['desk','Writing desk',152,1.74,.84,.79,'Furniture','surface'],
 ['print','Harbour print',47,1.45,.11,.96,'Décor','wall'],
 ['radio','Pocket radio',41,.34,.19,.245,'Décor','small'],
 ['succulent','Succulent',25,.24,.24,.28,'Décor','small'],
 ['vase','Clay bottle',33,.26,.26,.42,'Décor','small'],
 ['beacon','Beacon lamp',0,.54,.54,1.33,'Lighting','light'],
 ['neon','Sundown neon',0,1.62,.1,.69,'Lighting','wall'],
 ['ferry','Blackwater beacon',0,.49,.49,1.15,'Lighting','light'],
 ['cabinet','Reclaimed arcade',0,1.07,.89,1.92,'Furniture','arcade'],
 ['bear','Cove bear',0,.41,.41,.5,'Décor','small'],
 ['ship','Model tugboat',0,.55,.3,.35,'Décor','small'],
 ['cup','Golden joystick',0,.26,.26,.39,'Décor','small'],
 ['shell','Moon shell',0,.28,.26,.3,'Décor','small'],
 ['vintage','Estate armchair',0,.92,.92,1,'Furniture','sit'],
 ['estate','Regent cabinet',0,1.48,.52,1.51,'Furniture','shelf'],
 ['tank','Glass aquarium',215,1.88,.83,1.48,'Furniture','tank'],
 ['quilt','Estate rug',0,2.43,1.77,.045,'Décor','rug'],
 ['mall','Palm Court palms',0,.69,.69,1.2,'Décor','plant'],
 ['nature','Reserve lantern',0,.5,.5,1.55,'Lighting','light'],
 ['fold','Mirror clock',0,1.24,.11,1.24,'Décor','wall'],
 ['lift','Atrium mobile',0,1.14,.12,1.36,'Décor','wall'],
 ['rail','Metro lightbox',0,1.55,.11,.81,'Lighting','wall']
].map(([id,name,price,w,d,h,category,type])=>({id,name,price,w,d,h,category,type}));
export const product=Object.fromEntries(PRODUCTS.map(o=>[o.id,o]));
// A temporarily set-down carton is a physical object. It is never a SKU.
export const cartonScale=.614;
product.carton={id:'carton',name:'Carton',price:0,w:.694*cartonScale,d:.56*cartonScale,h:.492*cartonScale,type:'carton'};
export function inCarton(item){
  return item.kind==='carton'?item:{...item,kind:'carton',contents:item.kind};
}
export function unpacked(item){
  if(item.kind!=='carton')return item;
  const {contents,...piece}=item;
  return {...piece,kind:contents};
}
// Drag previews share the original purchase. Only the piece actually
// installed in the room has broken its seal. A set-down carton stays closed.
export const placedRecord=item=>item.sealed&&item.kind!=='carton'?{...item,sealed:false}:item;
export function garageRecord(item){
  const box={...unpacked(item)};
  for(const key of ['x','y','z','rot','parent'])delete box[key];
  if(item.kind!=='carton')box.sealed=false;
  return box;
}
export const finishes={
  paint:{linen:['Warm linen','#ead5af',0],sage:['Sage','#a9b99f',65],cloud:['Morning mist','#b8cbd3',70],terra:['Clay','#d29e7b',75],ink:['Ink','#405b6a',85],rose:['Blossom','#efc3b3',70]},
  floor:{honey:['Honey oak','#ba8251',0],ash:['Silver ash','#ad9c84',110],walnut:['Walnut','#85553d',125],white:['Limewash','#dfd1ac',145]},
  outside:{spruce:['Spruce','#33766c',0],wave:['Gull blue','#487488',160],pear:['Pear','#b5bd6d',130],apricot:['Apricot','#de8959',165],pearl:['Sea salt','#eee0bd',145]}
};
export const additions=[
 ['yard','Back garden',440,'Bench, path and flower beds. Furnish the lawn with pieces from your garage.'],
 ['dining','Garden dining room',1550,'A glass dining nook for six'],
 ['trophy','Trophy room',1650,'Display cases for your wins'],
 ['workshop','Workshop',1900,'A second refinement bench'],
 ['research','Research room',2350,'Field powers at home'],
 ['upper','Upper floor',3150,'Stairs, loft, study and guest suite']
];
export const availableSpace=h=>Math.max(0,48-h.storage.length);
// A paid parcel is already promised a shelf, even while the owner carries it.
export const reservedShelves=p=>p.parcels?.filter(a=>a.kind==='home').length||0;
export const freeShelves=p=>Math.max(0,availableSpace(p.home)-reservedShelves(p));
export const shelfStatus=p=>p.home.storage.length+' / 48'+(reservedShelves(p)?' · '+reservedShelves(p)+' reserved':'');
export const hasRoom=(p,n=1)=>p.parcels.length+n<=12;
export function boxSize(o){
  const prod=product[o.kind],swap=Math.abs(Math.sin(o.rot||0))>.7;
  const scale=prod.type==='tank'?tankShape(o.aquarium):{x:1,y:1,z:1};
  return {w:(swap?prod.d:prod.w)*scale.x,d:(swap?prod.w:prod.d)*scale.z,h:prod.h*scale.y};
}
