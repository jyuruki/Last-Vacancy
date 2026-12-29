import {box} from './kit.js';

export const crests=[
  {glyph:'◆',name:'Diamond',color:'#ffc052'},
  {glyph:'✕',name:'Saltire',color:'#6fe2ff'},
  {glyph:'⌃',name:'Chevron',color:'#66f5a2'},
  {glyph:'✦',name:'Star',color:'#e9a4ff'}
];

// Work in cape coordinates so the heraldry bakes into the cloth and moves
// with it. Shape as well as hue distinguishes each member at arm's length.
export function embroider(cape,crest,trim,mantle){
  const color=crests[crest]?.color;
  const border=color||trim;
  for(const s of [-1,1])box(cape,.191*s,-.398,-.074,color?.029:.019,.716,.036,border,0,s*.093);
  if(!color){
    box(cape,0,-.321,-.086,.206,.206,.034,trim,0,Math.PI*.25);
    box(cape,0,-.321,-.104,.131,.131,.024,mantle,0,Math.PI*.25);
    box(cape,0,-.353,-.117,.023,.434,.021,trim);
    return;
  }
  const stitch=(x,y,w,h,angle,c=color,z=-.115)=>box(cape,x,y,z,w,h,.023,c,0,angle);
  stitch(0,-.322,.231,.231,Math.PI*.25,'#392338',-.086);
  if(crest===0){
    stitch(0,-.322,.185,.185,Math.PI*.25);
    stitch(0,-.322,.089,.089,Math.PI*.25,mantle,-.13);
    stitch(0,-.362,.027,.423,0,color,-.147);
  }else if(crest===1){
    for(const s of [-1,1])stitch(0,-.322,.063,.307,s*.785);
  }else if(crest===2){
    for(const y of [-.302,-.426])for(const s of [-1,1])stitch(s*.064,y,.19,.051,-s*.664);
  }else{
    for(let i=0;i<4;i++)stitch(0,-.322,.045,i%2?.217:.334,i*.785);
    stitch(0,-.322,.074,.074,.785,'#fff2ce',-.133);
  }
}
