import * as T from 'three';
import {group,box,cyl,rod,beam,soft,ring,blob,print,canvasMat,label,lit,glass,shadow,bake,paint,glow,face} from './kit.js';
import {TAU,rng,clamp} from './math.js';
export const wood='#985936',oak='#c58952',maple='#efbe83',cream='#fff0cc',bone='#f8e0b5',pine='#245957',ink='#233043',brass='#e4a954',earth='#734035',wine='#a5483c';
export function legs(p,x,y,z,w,h,d,c=wood,r=.07){
  for(const i of [-1,1])for(const j of [-1,1])box(p,x+i*(w/2-r),y+h/2,z+j*(d/2-r),r,h,r,c);
}
export function table(p,x,z,w=1.5,d=.8,h=.79,c=oak){
  const a=group(p,x,0,z);
  legs(a,0,0,0,w-.12,h-.08,d-.1,wood,.091);
  box(a,0,h-.132,0,w-.21,.14,d-.17,wood);
  soft(a,0,h-.049,0,w,.098,d,c);
  box(a,0,h-.094,0,w-.04,.026,d-.04,maple);
  shadow(a,0,.04,w*1.55,d*1.65);return a;
}
export function seat(p,x,z,yaw=0,type='chair',c='#d18346'){
  const a=group(p,x,0,z,yaw),wide=type==='sofa',bench=type==='bench',w=wide?2.15:bench?1.96:.87;
  legs(a,0,0,0,w-.05,bench?.389:.29,.7,wood,.105);
  if(bench){
    for(let j=0;j<5;j++)box(a,0,.421,-.288+j*.144,w,.093,.128,c);
    for(let j=0;j<3;j++)box(a,0,.62+j*.156,-.38-.01*j,w,.12,.074,c);
    for(const s of [-1,1])box(a,s*.749,.52,-.411,.112,1,.1,ink);
  }else{
    soft(a,0,.269,0,w,.231,.821,c);
    for(const s of [-1,1]){
      soft(a,s*(w/2-.075),.491,.018,.159,.419,.867,c);
      soft(a,s*(w/2-.074),.696,.013,.172,.065,.881,paint(c,1.15));
    }
    const count=wide?3:1;
    for(let j=0;j<count;j++){
      const xx=(j-(count-1)/2)*(w-.29)/count;
      soft(a,xx,.403,.065,(w-.3)/count,.171,.658,paint(c,1.18));
      soft(a,xx,.69,-.318,(w-.301)/count,.65,.22,paint(c,.95),0,0,-.09);
      for(let k=-1;k<=1;k++)blob(a,xx+.13*k,.8,-.208,.018,.018,.014,paint(c,.63),true);
    }
    if(wide)for(const s of [-1,1])soft(a,s*.71,.668,-.049,.381,.361,.172,s>0?'#eeba61':'#e58562',-.19*s,-s*.235,-.11);
  }
  shadow(a,0,.044,w*1.62,1.44);return a;
}
export function plant(p,x,y,z,h=.9,pot='#c96949',tall=false){
  const a=group(p,x,y,z);a.scale.setScalar(h);
  cyl(a,0,.166,0,.148,.33,pot,11,1.28);cyl(a,0,.321,0,.204,.057,paint(pot,1.2),11);
  cyl(a,0,.348,0,.18,.025,'#4b3026',11);
  for(let i=0;i<12;i++){
    const t=i*2.399,sz=.8-(i%4)*.11,spread=(i%4)*.25;
    const leaf=group(a,0,.34,0,t);
    leaf.rotation.x=spread+(tall?.04:.41);
    blob(leaf,0,sz*.404,0,.078+(i%3)*.017,sz*.49,.049,['#327363','#599456','#839e48','#3b8565'][i%4],i%2===0);
    rod(leaf,[0,.01,.034],[0,sz*.72,.033],.009,'#9fb45c',4);
  }
  shadow(a,0,0,.7,.74);return a;
}
export function flowerBox(p,x,y,z,length){
  box(p,x,y,z,length,.204,.29,oak);box(p,x,y+.06,z,length+.03,.074,.32,wood);
  for(let i=0;i<length*7;i++){
    const xx=x-length/2+.07+i*.14;
    blob(p,xx,y+.16,z,.15,.127,.144,i%2?'#69864c':'#367451',true);
    blob(p,xx,y+.269,z+.05,.098,.078,.077,['#ef7451','#ffd35e','#ff998e'][i%3],true);
  }
}
export function tree(p,x,z,r=1.8,hue=0,y=0,simple=false){
  const a=group(p,x,y,z);a.scale.setScalar(r);
  cyl(a,0,.811,0,.139,1.676,'#704737',7,.61);
  const palette=[['#568354','#7b9b4c','#98b557'],['#317460','#518e54','#7da55d'],['#507850','#8caa50','#abc057'],['#a86333','#d78037','#f1b044'],['#8e5551','#c56b53','#ee9770']][hue%5];
  if(!simple)for(const s of [-1,1])rod(a,[0,.87,0],[.47*s,1.53,.145*s],.059,'#8e5941',6,.71);
  for(let j=0;j<(simple?3:6);j++){
    const t=j*2.399;
    blob(a,Math.cos(t)*(j===0?.05:.489),j===0?2.105:1.527+j*.058,Math.sin(t)*(j===0?.08:.48),j?.641:.787,j?.66:.866,j?.648:.815,palette[j?j%2:2],true).rotation.y=t;
  }
  shadow(a,0,.1,2.55,2.58);
  return a;
}
export function books(p,x,y,z,n=5,h=.24){
  for(let i=0;i<n;i++){
    const color=['#556997','#e5bd74','#9d4532','#46846a','#704a6e','#e49651'][i%6],bh=h*(.79+(i*7%5)*.06);
    box(p,x+i*.08,y+bh/2,z,.073,bh,.17,color);
    box(p,x+i*.08,y+bh*.73,z+.086,.055,.016,.006,cream);
  }
}
export function shelf(p,x,z,w=1.43,h=1.89,yaw=0,full=true){
  const a=group(p,x,0,z,yaw);
  box(a,0,h/2,-.142,w,h,.07,wood);
  for(const s of [-1,1])box(a,s*(w/2-.03),h/2,0,.061,h,.388,oak);
  const count=Math.round(h/.365);
  for(let i=0;i<=count;i++){
    const y=.064+i*(h-.12)/count;
    box(a,0,y,0,w+.022,.067,.398,i===count?maple:oak);
    if(i<count&&full){
      const n=Math.floor((w-.21)/.08);
      books(a,-w/2+.115,y+.036,.066,i%2?n:Math.ceil(n*.56));
      if(i%2===0)plant(a,w*.287,y+.034,.053,.269,i%4?cream:pine);
    }
  }
  shadow(a,0,0,w*1.4,.92);return a;
}
export function art(p,x,y,z,w=1.6,h=1,ry=0,theme=0){
  const a=group(p,x,y,z,ry);box(a,0,0,0,w+.111,h+.111,.067,wood);box(a,0,0,.034,w+.053,h+.053,.015,cream);
  const m=canvasMat(520,320,(c,W,H)=>{
    const hues=[['#f7c984','#ee7f58','#58776b','#32555c','#183b44'],['#ffe4ad','#eba35a','#83acb8','#4c8c9b','#29526b'],['#e2b0ac','#eb724a','#9d7180','#654760','#382d4a']][theme%3];
    const rect=(col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
    rect(hues[0],0,0,W,H);c.fillStyle=hues[1];c.beginPath();c.arc(343,105,67,0,TAU);c.fill();
    for(let j=0;j<3;j++){
      c.fillStyle=hues[j+2];c.beginPath();c.moveTo(0,H);
      for(let i=0;i<=W;i+=4)c.lineTo(i,139+j*52+27*Math.sin(i/72+j*1.48)+15*Math.cos(i/44+j));
      c.lineTo(W,H);c.fill();
    }
    for(let i=0;i<7;i++){c.fillStyle=hues[4];c.beginPath();const xx=i*47-16;c.moveTo(xx,320);c.lineTo(xx+41,90+i*20);c.lineTo(xx+78,320);c.fill();}
    c.strokeStyle=hues[4];c.lineWidth=4;for(let i=0;i<3;i++){const xx=205+33*i,yy=72-i%2*21;c.beginPath();c.moveTo(xx-12,yy);c.quadraticCurveTo(xx-4,yy,xx,yy+6);c.quadraticCurveTo(xx+6,yy,xx+12,yy);c.stroke();}
  },{transparent:false,depthWrite:true});
  print(a,m,0,0,.048,w,h);
  return a;
}
export function rug(p,x,z,w,d,c='#bb583f',yaw=0,y=.019){
  const a=group(p,x,y,z,yaw);box(a,0,0,0,w,.014,d,c);
  for(const s of [-1,1]){
    for(const [m,g] of [[.088,.036],[.134,.015]]){
      box(a,0,.009,s*(d/2-m),w-.11,.006,g,bone);
      box(a,s*(w/2-m),.009,0,g,.006,d-.11,bone);
    }
    for(let j=0;j<Math.floor(w/.117);j++)box(a,-w*.5+.07+j*.117,.003,s*(d/2+.044),.062,.014,.116,bone);
  }
  for(let i=-1;i<=1;i++){
    const s=Math.min(w/5,d/3)*.64;
    box(a,i*w*.25,.012,0,s,.008,s,'#e9ae68',Math.PI/4);
    box(a,i*w*.25,.018,0,s*.76,.008,s*.76,'#694642',Math.PI/4);
    box(a,i*w*.25,.024,0,s*.4,.008,s*.4,cream,Math.PI/4);
  }
  return a;
}
export function lamp(p,x,y,z,h=1.57,c=brass,on=true,beacon=false){
  const a=group(p,x,y,z);cyl(a,0,.031,0,.21,.062,ink,12,.83);cyl(a,0,h*.417,0,.031,h*.84,c,8);
  const low=h*.82;
  if(beacon){
    cyl(a,0,h*.45,0,.16,h*.85,c,10,.57);
    for(let i=0;i<3;i++)cyl(a,0,h*(.21+i*.21),0,.148-i*.016,.071,cream,10);
    cyl(a,0,h,0,.17,.13,c,8,0);
  }
  const light=cyl(a,0,low,0,beacon?.128:Math.min(.286,h*.271),h*.238,on?lit('#ffdc93'):cream,12,beacon?1:.67);
  if(on)glow(a,0,low,0,h*.5,'#ffb359');
  return {a,light};
}
export function bed(p,x,z,yaw=0){
  const a=group(p,x,0,z,yaw);
  legs(a,0,0,0,2.14,.31,2.33,wood,.108);
  soft(a,0,.294,0,2.176,.231,2.388,wood);
  soft(a,0,.511,0,2.13,.28,2.32,cream);
  soft(a,0,.616,-1.156,2.248,1.134,.144,oak);
  for(let i=0;i<11;i++)box(a,-.94+i*.188,.775,-1.078,.159,.692,.025,wood);
  box(a,0,1.204,-1.148,2.304,.07,.217,maple);
  for(const s of [-1,1]){
    soft(a,s*.508,.76,-.749,.938,.232,.544,'#fff2d6',s*.03,0,-.14);
    soft(a,s*.586,.8,-.489,.557,.327,.246,s>0?'#d87551':'#eeb350',s*.11,-s*.14,-.117);
  }
  soft(a,0,.649,.433,2.194,.201,1.534,'#397476');
  for(let i=0;i<4;i++)box(a,0,.753,.759+i*.111,2.14,.01,.036,'#8fbdb0');
  soft(a,0,.746,-.197,2.198,.092,.32,'#87b2a0');shadow(a,0,0,3.65,3.72);return a;
}
export function windowPane(p,x,y,z,w,h,dir=0,curtains=false){
  const a=group(p,x,y,z,dir);
  for(const s of [-1,1]){
    box(a,s*w/2,0,0,.088,h+.11,.236,bone);
    box(a,0,s*h/2,0,w+.124,.087,.226,bone);
  }
  box(a,0,-h/2-.035,0,w+.31,.09,.36,cream);
  box(a,0,0,0,.056,h,.078,bone);box(a,0,.071,0,w,.05,.078,bone);
  box(a,0,0,0,w,h,.014,glass('#98ddeb'));
  if(curtains){
    box(a,0,h*.5+.177,.184,w+.86,.048,.05,wood);
    for(const s of [-1,1])for(let i=0;i<5;i++){
      const xx=s*(w/2+.22-i*.092);
      box(a,xx,-.094,.201+i%2*.051,.113,h+.506,.084,i%2?'#dc8e57':'#f2b271');
      box(a,xx,-.342,.275,.11,.089,.04,earth);
    }
  }
  return a;
}
export function roof(p,x,y,z,w,d,color='#4b5a5d',pitch=.28){
  const a=group(p,x,y,z),len=d/2/Math.cos(pitch),rise=Math.sin(pitch)*len;
  for(const s of [-1,1]){
    box(a,0,rise/2,s*d/4,w,.162,len+.116,color,0,0,pitch*s);
    box(a,0,.003,s*d/2,w+.07,.218,.166,bone);
    for(let j=1;j<Math.round(len/.56);j++){
      const t=j/Math.round(len/.56);
      box(a,0,.075+t*rise,s*d/2*(1-t),w,.065,.132,paint(color,1.28),0,0,pitch*s);
    }
    const xx=w*.5*s;
    face(a,[[xx,0,-d/2],[xx,0,d/2],[xx,rise,0]],bone,s<0?[0,1,2]:[2,1,0]);
  }
  box(a,0,rise+.07,0,w,.119,.227,color);return a;
}
export function crate(p,x,y,z,size=1,mark=true){
  const a=group(p,x,y,z);a.scale.setScalar(size);
  box(a,0,.232,0,.674,.462,.516,'#c79156');
  box(a,0,.467,0,.688,.028,.53,'#dfae72');
  box(a,0,.486,0,.094,.012,.534,'#f3d295');
  for(const s of [-1,1]){
    box(a,0,.287,s*.267,.092,.396,.012,'#e9bd7e');
    box(a,s*.341,.31,0,.012,.047,.167,'#65472e');
    if(mark){box(a,.177,.169,s*.271,.194,.116,.008,'#f4e0b3');for(let j=0;j<4;j++)box(a,.123+j*.024,.171,s*.278,.012,.063,.008,ink);}
  }
  return a;
}
export function computer(p,x,y,z,ry=0,caption='Briar Bay'){
  const a=group(p,x,y,z,ry);
  soft(a,0,.028,0,.411,.048,.264,ink);box(a,0,.171,0,.123,.331,.062,ink);
  soft(a,0,.473,0,.961,.589,.083,'#202f39');
  box(a,0,.478,.046,.901,.521,.012,lit('#337780'));
  cyl(a,-.217,.538,.06,.126,.01,lit('#ffcb74'),20,1,Math.PI/2);
  for(let j=0;j<4;j++)box(a,0,.285+j*.027,.068,.882,.019,.009,lit(j%2?'#58a6a3':'#68b6a3'));
  label(a,caption,.086,.506,.081,.673,.193,cream,null,0,'Headland');
  soft(a,0,.029,.352,.637,.04,.211,ink);
  for(let i=0;i<10;i++)for(let j=0;j<3;j++)box(a,-.265+i*.059,.054,.298+j*.053,.046,.011,.041,j===2?'#768888':'#a6b6b6');
  blob(a,.431,.036,.347,.057,.036,.076,ink);
  return a;
}
