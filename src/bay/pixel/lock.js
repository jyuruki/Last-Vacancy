import {wrap} from '../math.js';
import {difficulty,pressed,rand,add,end,cue,label,burst,TAU} from './core.js';
import {paper,ink,mint,ice,pink,yellow,arc,disc,line,rect,grad,star,shine,top,txt,bar} from './art.js';

function init(r){
  Object.assign(r,{mark:-Math.PI/2,dial:.918,dir:-1,speed:.038,span:.265,chain:0,maxChain:0,hits:0,centres:0,tries:3,
    life:0,freeze:0,miss:false,flip:false,stage:1});
  cycle(r,true);
}
function cycle(r,first=false){
  const hard=r.opt[0],newDir=(first?false:rand(r)<(hard?.625:.404));
  r.flip=newDir;
  if(newDir)r.dir*=-1;
  r.mark=wrap(r.dial+r.dir*(first?2.472:rand(r,1.67,5.39)));
  r.speed=(hard?.044:.0326)+Math.min(.041,r.hits*.00228);
  r.span=(hard?.241:.324)-Math.min(hard?.102:.145,r.hits*.00845);
  r.life=0;r.miss=false;r.stage=1+Math.floor(r.hits/5);
}
function step(r,u){
  if(r.freeze>0){
    if(--r.freeze<=0){
      if(!r.tries||r.hits>=20){
        const won=r.hits>=20;
        end(r,won,won?'Lock opened':'Lock reset',r.hits+' pins · '+r.centres+' perfect · Chain '+r.maxChain,
          Math.ceil((r.hits+r.centres*.68)*(r.opt[0]?1.68:1.07)));
      }else cycle(r);
    }
    return;
  }
  r.life++;r.dial=wrap(r.dial+r.speed*r.dir);
  if(pressed(u,'main')||r.life>=226){
    const dist=Math.abs(wrap(r.dial-r.mark)),x=480+Math.cos(r.dial)*159,y=291+Math.sin(r.dial)*159;
    if(r.life<226&&dist<=r.span){
      const perfect=dist<r.span*.314;
      r.chain++;r.hits++;r.maxChain=Math.max(r.maxChain,r.chain);
      if(perfect){r.centres++;if(r.centres%4===0&&r.tries<3){r.tries++;label(r,'+1 heart',628,127,pink);}}
      add(r,(perfect?230:100)+Math.min(10,r.chain-1)*21,x,y);cue(r,perfect?'coin':'clank',.61,1+r.hits*.024,7);
      r.freeze=16;r.grade=perfect?'PERFECT':'CLICK';burst(r,x,y,perfect?yellow:mint,18);
    }else{
      r.tries--;r.chain=0;r.freeze=33;r.miss=true;r.grade=r.life>=226?'TIME':wrap(r.dial-r.mark)*r.dir>0?'LATE':'EARLY';
      cue(r,'thud',.65,.86,20);burst(r,x,y,pink);
    }
  }
}
function draw(c,r){
  const ox=480,oy=291,a=r.dial,m=r.mark;
  const col=r.freeze?r.miss?pink:mint:'#f9c07e';
  rect(c,0,0,960,540,grad(c,'#221438','#17293e'));
  for(let i=-1;i<16;i++){
    line(c,0,13+i*45,960,13+i*45,'#73528d30',1.4);
    line(c,i*77,0,i*77,540,'#73528d30',1.6);
  }
  for(const side of [-1,1]){
    for(let j=-3;j<4;j++){
      const y=oy+j*47,x=ox+side*(261-4*Math.abs(j));
      line(c,x,y,x+side*32,y,'#5b4a77',3);line(c,x+side*32,y,x+side*58,y+side*21,'#5b4a77',3);
      line(c,x+side*58,y+side*21,x+side*91,y+side*21,'#5b4a77',3);disc(c,x+side*91,y+side*21,4.1,ice);
    }
  }
  shine(c,ox,oy,287,'#a878ff',.52);
  disc(c,ox,oy,214,'#162038','#8878d3',6);
  disc(c,ox,oy,197,'#0b1221','#292f48',11);
  for(let i=0;i<64;i++){
    const t=TAU*i/64,p=i%4?183:176;
    line(c,ox+p*Math.cos(t),oy+p*Math.sin(t),ox+189*Math.cos(t),oy+189*Math.sin(t),i%4?'#55536e':'#d9c2eb',i%4?2:4);
  }
  disc(c,ox,oy,152,null,'#282b45',25);
  arc(c,ox,oy,152,m-r.span,m+r.span,mint,32);
  arc(c,ox,oy,152,m-r.span*.314,m+r.span*.314,paper,32);
  const tx=ox+152*Math.cos(a),ty=oy+152*Math.sin(a);
  for(let j=0;j<8;j++){
    const b=a-r.dir*j*.084;
    disc(c,ox+152*Math.cos(b),oy+152*Math.sin(b),12-j*1.25,'#fdb65d7d');
  }
  shine(c,tx,ty,48,col,.5);disc(c,tx,ty,15,col,ink,4);disc(c,tx,ty,6,paper);
  const progress=r.hits%5;
  for(let i=0;i<5;i++){
    const lit=i<progress||r.hits===20;
    disc(c,ox-52+26*i,oy-70,8,lit?mint:'#373954',lit?paper:'#6e6a88',1.86);
  }
  txt(c,r.freeze?r.grade:r.flip&&r.life<37?'REVERSE':'PIN '+(1+r.hits),ox,oy-26,r.freeze?32:29,r.freeze?col:paper);
  txt(c,r.dir===1?'↻':'↺',ox,oy+27,64,r.flip&&r.life<37?pink:ice,'center',800);
  bar(c,ox-67,oy+72,134,10,1-r.life/226,mint);
  for(let i=0;i<3;i++)star(c,877-44*i,99,14,i<r.tries?pink:'#594068',4,.56);
  top(c,lock,r,'Dial '+Math.min(4,r.stage),'Chain × '+r.chain);
}
export const lock={
  id:'lock',number:4,name:'Snap Lock',colors:['#c1a0ff',mint,'#3c255e'],control:'tap',options:[difficulty('Latch','Deadbolt')],
  blurb:'Open a twenty-pin vault. You have three chances to miss.',
  tips:['Tap when the orange light crosses the green arc. The dial can reverse after a hit.','The middle stripe awards a perfect. Four perfect hits restore one lost chance.'],
  keys:()=>[['main','Snap','aim']],init,step,draw
};
