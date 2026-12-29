import {ModelBoard} from './model-board.js';
import {coastModel} from './mini-coast.js';
import {X,Z,paths,parks,places,residences,shopPalette,ROAD,townBounds} from './geography.js';
import {rng} from './math.js';
import {finishes} from './catalogue.js';

const cream='#ffedbd',dark='#244755',sun='#ffd071',wood='#aa6950',bay='#488479',glass='#85c5be';
const other=new Set(['dock','parcel','gull','commons','band','garden','orchard','bluff','court']);
const trees=['#75a555','#34775e','#81af52','#e5a749','#c5694e'];
export function roofHeight(l){
  if(l.id==='commons')return 15.81;
  if(l.id==='gull')return 14.62;
  if(l.id==='arcade')return 7.8;
  if(l.id==='band')return 4.74;
  if(!l.w||other.has(l.id))return l.y||0;
  return ['home','fish','cafe','lamp','hearth'].includes(l.id)?5.82:4.41;
}
function harbor(t){
  const rnd=rng('shore');
  for(let i=0;i<687;i++){
    const x=-197+rnd()*718,z=-177+rnd()*708,r=rnd();
    t.rect(x,z,1.761+r*7,.238+r*.28,-.694,i%3?'#6ebfc5':'#97d5cc',Math.sin(z)*.07);
  }
  const [x0,x1,z0,z1]=townBounds,w=x1-x0,d=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2;
  t.rect(x,z,w+19,d+19,-.561,'#72beb7');
  t.rect(x,z,w+11,d+11,-.424,'#8fcbb8');
  t.rect(x,z,w+6.37,d+6.37,-.261,'#efcc8d');
  t.box(x,z,w,d,-.33,.33,'#a9c87e');
  for(const [x,z,len] of [[130,37,22],[126.5,-10,15]]){
    t.rect(x,z,len,6.23,.116,'#bd8656');
    for(let j=0;j<len;j++)t.rect(x-len/2+j,z,.102,6.17,.138,'#8c5d40');
    for(let i=0;i<5;i++)for(const s of [-1,1])t.drum(x-len/2+len*i*.25,z+s*3.03,.194,0,.85,dark,6);
  }
  for(let j=0;j<3;j++){
    const x=127.513+j*5.27;
    t.drum(x,42,1.716,-.447,.84,['#bd5649','#358b7c','#eaa546'][j],6,1.921);
    t.rect(x,42,2.431,5.774,.434,cream);
    t.box(x,42,1.784,2.16,.448,.713,dark);
    t.box(x,42,1.95,2.216,1.161,.337,cream);
  }
}
function roads(t){
  const asphalt='#61757a',pale='#e9d8b0';
  for(const z of Z)t.rect(0,z,225,15,.022,pale);
  for(const x of X)t.rect(x,15,15,183,.025,pale);
  for(const z of Z)t.rect(0,z,225,ROAD,.044,asphalt);
  for(const x of X)t.rect(x,15,ROAD,183,.045,asphalt);
  for(const z of Z)for(let x=-110;x<111;x+=4.2)if(!X.some(a=>Math.abs(a-x)<6.7))t.rect(x,z,2.12,.168,.071,sun);
  for(const x of X)for(let z=-74;z<106;z+=4.2)if(!Z.some(a=>Math.abs(a-z)<6.7))t.rect(x,z,.168,2.12,.071,sun);
  for(const x of X)for(const z of Z)for(const s of [-1,1])for(let n=-4;n<=4;n++){
    t.rect(x+s*6.05,z+n*.895,1.79,.438,.079,cream);
    t.rect(x+n*.895,z+s*6.05,.438,1.79,.081,cream);
  }
  for(const [a,b] of paths.edges){
    if(a.y||b.y||a.x>119||a.z>119||b.x>119||b.z>119)continue;
    if([a,b].every(p=>X.some(x=>Math.abs(x-p.x)<7.5)||Z.some(z=>Math.abs(z-p.z)<7.5)))continue;
    t.strip(a,b,1.717,.031,'#f2cd94');
  }
}
function building(t,l){
  const {x,z,w,d,front:f,id}=l,house=l.type==='Homes',back=z-f*d/2,front=z+f*d/2;
  const [body,roof,accent]=shopPalette[l.style];
  const h=house?3.732:id==='arcade'?7.1:3.96;
  const pitched=house||['cafe','hearth','lamp','fish'].includes(id);
  t.rect(x+1.28,z+1.25,w+1.754,d+1.414,.066,'#799865');
  t.box(x,z,w,d,.063,h,body);
  t.box(x,z,w+.44,d+.44,h,.27,cream);
  if(pitched)t.roof(x,z,w+.96,d+.94,h+.268,Math.min(2.411,d*.144),roof);
  else{
    t.box(x,z,w+.825,d+.783,h+.193,.343,roof);
    t.rect(x,z,w-1.09,d-1.213,h+.55,dark);
    t.rect(x,z,w-1.48,d-1.68,h+.583,roof);
    for(let j=0;j<2;j++){
      const sx=x-w*.321+j*2.352;
      t.box(sx,back+f*2.487,1.94,1.673,h+.562,.401,'#9db3ab');
      t.disc(sx,back+f*2.487,.547,h+1,dark,8);
    }
  }
  t.box(x,front,2.021,.39,.051,2.672,dark);
  for(const s of [-1,1]){
    const cw=house?2.46:w*.289;
    t.box(x+s*w*.274,front,cw,.267,.965,1.672,cream);
    t.box(x+s*w*.274,front+f*.122,cw-.22,.204,1.081,1.402,'#4c8396');
    t.box(x+s*w*.274,front+f*.228,.111,.139,1.061,1.416,cream);
  }
  if(house){
    t.box(x,front+.475*f,2.851,1.34,2.649,.23,accent);
    t.box(x+w*.255,z-1.334,1.09,1.15,h+1.11,1.579,'#c96d4a');
    return;
  }
  const canopy=Math.min(w*.78,14);
  for(let i=-4;i<=4;i++)t.box(x+i*canopy/9,front+f*.724,canopy/9,1.67,2.815,.429,i%2?accent:cream);
  if(id==='arcade'){
    for(let i=-3;i<=3;i++)for(let j=0;j<3;j++)t.box(x+i*3.2,front+.2,2.561,.21,5.096+.537*j,.263,['#63e0cc','#ffcd66','#fb7063'][j]);
    for(let j=-1;j<=1;j++)t.box(x+j*4.376,z,3.476,3.429,h+.63,.453,['#66ccc9','#e67760','#fbd470'][j+1]);
  }
  if(id==='pizza'){
    t.drum(x,z,4.34,h+.61,.411,'#c9734a',16);
    t.disc(x,z,3.741,h+1.041,sun,16);
    for(let i=0;i<6;i++)t.disc(x+2.447*Math.cos(i*Math.PI/3),z+2.447*Math.sin(i*Math.PI/3),.709,h+1.065,'#b44839',7);
  }
  if(id==='auto'){
    for(let j=-1;j<=1;j++)for(let i=-2;i<=2;i++)if((j+i)%2)t.rect(x+i*2.22,z+j*2.22,2.247,2.247,h+.65,cream);
  }
  if(id==='palace'||id==='regent'){
    for(let j=0;j<3;j++)t.box(x,front+f*.81,8.924-j*1.729,2.358,h+j*.829,.895,j%2?sun:accent);
  }
  if(id==='west'){
    t.disc(x,z,4.27,h+.63,cream);t.disc(x,z,3.43,h+.65,'#c65845');
    t.disc(x,z,2.451,h+.67,cream);t.disc(x,z,1.165,h+.69,'#c65845');
  }
}
function home(t,h,plan){
  const color=finishes.outside[h.outside]?.[1]||bay;
  for(const a of plan.rooms){
    if(a.y>1)continue;
    const {x,z,w,d}=a,main=!a.id,height=main&&plan.upper?6.2:3.21;
    t.rect(x+.731,z+1.129,w+.752,d+.946,.089,'#779760');
    t.box(x,z,w+.177,d+.17,.084,height,color);
    t.box(x,z,w+.361,d+.492,height+.028,.246,cream);
    t.roof(x,z,w+.534,d+.52,height+.222,main?2.211:1.185,main?'#3b7870':'#455f64');
  }
  t.box(0,6.29,2.31,.421,.041,2.835,cream);
  t.box(0,6.52,1.89,.184,.041,2.676,'#9a4234');
  t.box(10.93,6.102,5.821,.411,.061,2.49,wood);
  for(const s of [-1,1])t.box(s*4.74,6.133,2.523,.311,.888,1.492,glass);
  t.box(-4.73,-1.433,1.13,1.158,plan.upper?7.24:4.27,1.71,'#bc6049');
  t.rect(10.9,7.72,6.1,3.328,.057,'#d8bf9b');
}
function gardens(t){
  t.rect(0,-48,22,26,.013,'#cbad80');
  t.rect(0,38,10.297,19,.013,'#d8b880');
  for(const [x,z] of [[0,-41],[0,38]]){
    t.drum(x,z,2.55,.053,.405,cream,14);
    t.disc(x,z,2.14,.466,'#4aa6bc',14);
    t.drum(x,z,.622,.48,1.15,cream,7,.342);
    t.drum(x,z,1.224,1.55,.25,cream,10);
  }
  for(const [a,b] of paths.trails)t.strip(a,b,1.689,.083,'#ffe2ad');
  // Clock tower and the octagonal bandstand
  t.box(0,-53,5.72,5.72,.077,1.58,cream);
  t.box(0,-53,4.69,4.69,1.623,8.715,'#b46445');
  for(const y of [7.146,10.222])t.box(0,-53,5.73,5.73,y,.48,cream);
  for(const s of [-1,1]){
    t.box(0,-53+2.37*s,2.54,.36,7.768,2.279,cream);
    t.box(2.37*s,-53,.36,2.54,7.768,2.279,cream);
    t.box(.253,-53+2.61*s,.893,.175,8.592,.292,dark);
    t.box(0,-53+2.61*s,.23,.167,8.612,1.023,dark);
  }
  t.drum(0,-53,3.84,10.695,3.84,'#30585a',4,.726);t.drum(0,-53,.312,14.52,1.427,sun,6,.111);
  t.drum(-11,-42,3.61,.071,.414,cream);
  for(let i=0;i<8;i++)t.drum(-11+Math.cos(i*.7854)*3,-42+Math.sin(i*.7854)*3,.165,.41,2.81,cream,5);
  t.drum(-11,-42,4.16,3.19,1.83,'#a95343',8,.513);
  for(const {x,z,r,hue} of parks){
    t.disc(x+.672,z+.418,r*.998,.062,'#789359',7);
    t.drum(x,z,.299,.051,1.465,wood,5);
    const h=r*1.221;
    t.drum(x,z,r*.488,1.153,h*.592,trees[hue],7,r);
    t.drum(x,z,r,1.153+h*.592,h*.945,trees[hue],7,r*.33);
  }
  // Gull Light
  for(let i=0;i<3;i++)t.drum(117,-47,2.606-i*.318,i*3.675,3.691,i===1?'#db6753':cream,12,2.288-i*.318);
  t.drum(117,-47,2.43,11.039,.832,dark);t.drum(117,-47,1.674,11.85,1.857,sun);
  t.drum(117,-47,2.436,13.7,1.578,'#d24e3b',8,.201);
  // Cedar Court
  t.rect(53,38,19,32,.075,'#ae633f');
  t.rect(53,38,15.6,28.6,.09,cream);
  t.rect(53,38,15,28,.115,'#338887');
  t.rect(53,38,15,.251,.141,cream);
  t.disc(53,38,2.16,.17,cream,16);
  t.disc(53,38,1.881,.189,'#338887',16);
  for(const side of [-1,1]){
    t.rect(53,38+side*11.439,4.836,5.339,.123,cream);
    t.rect(53,38+side*11.536,4.358,5.126,.136,'#d88658');
    t.drum(53,38+side*14.466,.166,0,3.338,dark,6);
    t.box(53,38+side*13.676,2.056,.269,2.953,1.13,cream);
    t.disc(53,38+side*13.254,.462,3.058,'#f16d42');
  }
}
export function townModel(h,plan){
  const board=new ModelBoard();
  harbor(board);roads(board);coastModel(board);gardens(board);
  for(const l of residences)building(board,l);
  for(const l of places)if(l.w&&l.id!=='home'&&!other.has(l.id))building(board,l);
  home(board,h,plan);
  return board.build();
}
