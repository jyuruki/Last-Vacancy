import * as T from 'three';
import {mesh,adjustable,blob,box,rod,paint} from './kit.js';

// From chin to crown. Keep the cheekbones and eye line fixed while the
// lower jaw tapers. Each section gives height, half width, front, back
// and the fraction of the jaw slider that reaches that ring.
const shape=[
  [-.169,.055,.118,-.039,.91],
  [-.148,.105,.139,-.078,1],
  [-.113,.135,.149,-.099,1],
  [-.076,.151,.151,-.124,.667],
  [-.043,.161,.155,-.139,.192],
  [-.018,.166,.158,-.149,0],
  [.026,.169,.158,-.157,0],
  [.069,.17,.154,-.162,0],
  [.126,.155,.137,-.155,0],
  [.169,.133,.109,-.129,0],
  [.203,.081,.069,-.093,0],
  [.217,.032,.023,-.052,0]
];
const segments=20;
const rounded=n=>Math.sign(n)*Math.abs(n)**.824;
const ring=Array.from({length:segments},(_,i)=>[rounded(Math.sin(i*Math.PI*2/segments)),rounded(Math.cos(i*Math.PI*2/segments))]);
function faceLayer(parent,colour,b,beard,edit){
  const heights=beard?5:shape.length,vertices=heights*segments;
  const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array((vertices+2)*3),3);
  const index=[],base=edit&&new Float32Array(vertices),delta=edit&&new Float32Array(vertices);
  for(let row=0;row<heights;row++)for(let i=0;i<segments;i++){
    const [u,v]=ring[i];
    let [y,x,front,back,weight]=shape[row];
    if(beard){
      // The beard wraps around the chin and climbs the sides. Leave a
      // clean curved edge below the lips for any jaw width.
      const side=(1-Math.max(v,0)**3);
      if(row===0){x=.072;y=-.191;front=.127;}
      if(row===1){x=.116;y=-.161;front=.149;}
      if(row===2){x=.144;y=-.129;front=.156;}
      if(row===3){x=.147+.013*side;y=-.114+.036*side;front=.157;weight=1-.329*side;}
      if(row===4){x=.147+.023*side;y=-.103+.077*side;front=.158;weight=1-.944*side;}
    }
    const k=row*segments+i,j=row*segments+(i+1)%segments;
    const width=Math.fround(u*x),change=Math.fround(width*weight);
    if(edit){base[k]=width;delta[k]=change;}
    pos.setXYZ(k,width+change*(b.jaw-1),y,(front+back+(front-back)*v)*.5);
    if(row<heights-1)index.push(k,j,k+segments,j,j+segments,k+segments);
    if(row===0)index.push(vertices,j,k);
    if(row===heights-1&&!beard)index.push(vertices+1,k,j);
  }
  pos.setXYZ(vertices,0,beard?-.199:-.174,.048);
  pos.setXYZ(vertices+1,0,beard?-.121:.221,-.016);
  geo.setAttribute('position',pos);geo.setIndex(index);geo.computeVertexNormals();
  const layer=mesh(parent,geo,colour,0,0,0);
  if(edit){
    const upload=adjustable(layer,.074);
    edit.jaw.push(value=>{
      for(let i=0;i<segments*5;i++)pos.setX(i,base[i]+delta[i]*(value-1));
      geo.computeVertexNormals();upload();
    });
  }
}
function flexible(object,actions,apply){
  if(!actions)return;
  const upload=adjustable(object,.034);
  actions.push(n=>{apply(n);upload();});
}
export function facialFeatures(p,b,skin,hair,iris,edit){
  faceLayer(p,skin,b,false,edit);
  const lips=['#944a42','#894138','#773930','#693429','#54241f','#421b1e','#281316'][b.skin]||'#7f4339';
  const freckles=paint(skin,.493);
  for(const s of [-1,1]){
    blob(p,.168*s,-.014,.002,.031,.049,.026,skin);
    blob(p,.179*s,-.014,.016,.016,.029,.011,paint(skin,.806),true);
    const white=blob(p,.067*s,.003,.15,.035,.026,.012,'#fff4e3');
    white.rotation.y=s*.241;
    const eye=blob(p,.066*s,.004,.16,.0184,.021,.008,iris);
    eye.rotation.y=s*.241;
    blob(p,.066*s,.004,.167,.01,.014,.004,'#211923',true);
    blob(p,.066*s-.005,.013,.172,.004,.0048,.002,'#fffefc',true);
    const brow=box(p,.068*s,.052,.15,.079,.014*b.brow,.014,hair,s*.282,-s*.087);
    flexible(brow,edit?.brow,n=>{brow.scale.y=.014*n;});
    if(b.freckles)for(const [x,y,z] of [[.046,-.035,.153],[.063,-.028,.151],[.077,-.045,.147],[.089,-.029,.144],[.101,-.039,.139]]){
      blob(p,x*s,y,z,.0038,.0035,.004,freckles,true);
    }
    rod(p,[0,-.088,.153],[.025*s,-.086,.152],.0057,lips,7);
    rod(p,[.024*s,-.086,.152],[.043*s,-.078,.151],.0056,lips,7,.74);
    if(b.beard)box(p,s*.026,-.064,.157,.056,.015,.012,hair,s*.12,-s*.184);
  }
  const bridge=blob(p,0,-.013,.154,.014,.036,.014*b.nose,paint(skin,.959));
  const tip=blob(p,0,-.035,.156,.023,.02,.025*b.nose,paint(skin,.869));
  flexible(bridge,edit?.nose,n=>{bridge.scale.z=.014*n;});
  flexible(tip,edit?.nose,n=>{tip.scale.z=.025*n;});
  if(b.beard>1)faceLayer(p,hair,b,true,edit);
}
