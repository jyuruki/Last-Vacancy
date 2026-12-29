import {clamp} from './math.js';

export const startClothes={top:'salt',outer:'',bottom:'jeans',shoes:'deck',face:'',wrist:''};
export const startBody={preset:0,build:0,skin:2,eyes:1,jaw:1,nose:1,freckles:true,hair:0,dye:1,brow:1,beard:0};
export const starterCloset=['salt','coral','polo','jeans','shorts','deck','jacket'];
export const faces=['Rowan','Mina','June','Ellis','Wren','Cove'];
export const haircuts=['Side sweep','Crop','Quiff','Coils','Top knot','Ponytail','Bob','Braids','Shaved'];
export const builds=['Classic','Tapered','Broad'];
export const skins=['#ffe2c0','#f6caa6','#d99b70','#bb7951','#905135','#6e392c','#4e2922'];
export const dyes=['#161b25','#452c24','#94543b','#d48e4f','#f9d186','#a9abb0','#416a70','#c06171'];
export const irises=['#362629','#845338','#59909a','#7c935a','#9d8cba'];
export const presets=[
  [2,1,1,1,true,0,1,1,0],[3,0,.86,.86,false,5,0,.83,0],[0,2,.93,.92,true,6,2,.8,0],
  [1,3,1.1,1.05,false,2,3,1.1,1],[5,1,.91,1,true,7,0,1.15,0],[4,2,1.06,1.13,false,3,1,1.07,2]
];
export function facePreset(index){
  const [skin,eyes,jaw,nose,freckles,hair,dye,brow,beard]=presets[index];
  return {preset:index,skin,eyes,jaw,nose,freckles,hair,dye,brow,beard};
}
export const clothes=[
 ['salt','Salt tee','top','#f4ecce',0],['coral','Sunset tee','top','#e66d54',0],['polo','Pier polo','top','#387d84',0],
 ['knit','Fisher knit','top','#f1b148',48],['sage','Sage knit','top','#8dab86',54],['stripe','Regatta tee','top','#bdd9d3',30],
 ['jacket','Deck jacket','outer','#296066',0],['hoodie','Heather hoodie','outer','#886f96',65],
 ['over','Harvest overshirt','outer','#be553c',59],['storm','Storm parka','outer','#e9a836',83],
 ['jeans','Indigo jeans','bottom','#344862',0],['shorts','Dune shorts','bottom','#d8b07c',0],
 ['cargo','Moss cargos','bottom','#637659',48],['black','Jet jeans','bottom','#282b37',42],
 ['deck','Deck shoes','shoes','#734b36',0],['runner','Mint runners','shoes','#6cc2ac',52],['boots','Buckled boots','shoes','#593534',68],
 ['round','Round frames','face','#412e2d',35],['shade','Sunglasses','face','#15253c',45],
 ['watch','Harbour watch','wrist','#dca55a',40],['cord','Sailor cord','wrist','#d25442',22]
].map(([id,name,slot,color,price])=>({id,name,slot,color,price}));
export const garment=Object.fromEntries(clothes.map(x=>[x.id,x]));
export const slots={top:'Top',outer:'Outerwear',bottom:'Bottoms',shoes:'Shoes',face:'Glasses',wrist:'Wrist'};
export const longSleeves=o=>!!o.outer||o.top==='knit'||o.top==='sage';
export const outfitSlots=4;
const keys=Object.keys(slots);
function fits(id,k){return typeof id==='string'&&garment[id]?.slot===k;}
export function outfitCopy(o){
  return Object.fromEntries(keys.map(k=>[k,fits(o?.[k],k)?o[k]:startClothes[k]]));
}

const publicFields=['preset','build','skin','eyes','jaw','nose','freckles','hair','dye','brow','beard'];
const limits={preset:[0,5],build:[0,2],skin:[0,6],eyes:[0,4],jaw:[.76,1.24],nose:[.7,1.3],hair:[0,8],dye:[0,7],brow:[.6,1.4],beard:[0,2]};
const continuous=['jaw','brow','nose'];
export function publicLook(body,clothes){
  const b={};
  for(const k of publicFields){
    const raw=body?.[k],val=raw??startBody[k];
    if(k==='freckles')b[k]=val===true;
    else{
      const n=Number.isFinite(val)?clamp(val,...limits[k]):startBody[k];
      b[k]=continuous.includes(k)?n:Math.round(n);
    }
  }
  return {body:b,clothes:outfitCopy(clothes)};
}

const record=o=>o&&typeof o==='object'&&!Array.isArray(o);
export function restoreIdentity(p){
  if(typeof p.name!=='string'||!record(p.body)||!record(p.clothes)||
    !Array.isArray(p.closet)||!p.closet.every(x=>typeof x==='string'&&x)||
    !Array.isArray(p.outfits)||p.outfits.length>outfitSlots||!p.outfits.every(o=>o==null||record(o)))
    throw Error('Incomplete character or wardrobe');
  const look=publicLook(p.body,p.clothes);
  if(publicFields.some(k=>p.body[k]!==look.body[k]))throw Error('Invalid character settings');
  const owned=new Set([...starterCloset,...p.closet]);
  function restore(o){
    if(!o)return null;
    for(const k of keys){
      const id=o[k];
      if(id===undefined||id===''&&startClothes[k]==='')continue;
      if(!fits(id,k))throw Error('Invalid clothing slot');
      // Older households can have a saved look without a closet list.
      if(p.schema<3)owned.add(id);
      if(!owned.has(id))throw Error('Wardrobe item is missing');
    }
    return outfitCopy(o);
  }
  p.clothes=restore(p.clothes);p.outfits=p.outfits.map(restore);
  p.closet=[...owned];p.body=look.body;
}
