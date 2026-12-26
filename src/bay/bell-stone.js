import * as T from 'three';
import {box,cyl,rod,ring,blob,soft,group,label,lit,glass,face,mesh,bake,dispose,shadow,glow,paint,v3,beam} from './kit.js';
import {rng,hash,pick,TAU,clamp,mix,offset,dist,wrap,damp} from './math.js';

export const H=Math.PI/2;
export const slate='#464958',block='#626576',iron='#282d3e',mortar='#282a3b',rim='#9998a0',pearl='#f1d498',bronze='#b18a59',honey='#ffb860',fire='#ff7c38',blue='#69d8fa',rose='#fe735b',wine='#732f4c',indigo='#313b62';
const vaultInk=['#686776','#585b70','#53586d','#5a5864','#626172'];
const bit=(x,y,z)=>[x,y,z];
export function atmosphere(w,type='city'){
  const g=w.g,scene=w.scene,hot=type==='ward',watery=type==='quay',tower=type==='spire';
  const fog=hot?'#633845':watery?'#244964':tower?'#484866':'#384b6a';
  scene.background=new T.Color(fog);scene.fog=new T.FogExp2(scene.background,type==='city'?.018:.027);
  const sky=new T.Mesh(new T.SphereGeometry(171,30,16),new T.ShaderMaterial({
    uniforms:{low:{value:new T.Color(hot?'#ff8054':watery?'#7fb7c3':'#d5948e')},mid:{value:new T.Color(fog)},high:{value:new T.Color(hot?'#211927':'#121932')},lightDir:{value:v3(.447,.449,-.876).normalize()}},
    vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform vec3 low,mid,high,lightDir;varying vec3 d;
      void main(){
        vec3 n=normalize(d);
        float h=clamp(n.y*2.9,0.,1.);
        vec3 col=mix(mix(low,mid,smoothstep(0.,.57,h)),high,smoothstep(.22,1.36,h));
        float arc=distance(lightDir,n);
        col+=vec3(.41,.52,.65)*pow(max(0.,1.-arc),10.);
        col=mix(col,vec3(1.,.94,.78),1.-smoothstep(.054,.056,arc));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,side:T.BackSide,depthWrite:false
  }));sky.renderOrder=-1000;sky.frustumCulled=false;scene.add(sky);
  const sun=w.lights.sun,hemi=w.lights.hemi;
  sun.position.set(-14,21,11);sun.color.set(hot?'#ffac7c':'#ffddad');sun.intensity=1.86;
  hemi.color.set(hot?'#d5a1a1':watery?'#bce7ff':'#c5d9ff');hemi.groundColor.set(hot?'#9a5452':'#806a91');hemi.intensity=1.795;
  const cool=new T.DirectionalLight(hot?0xff9945:0x788de4,1.927);cool.position.set(5,8,-19);scene.add(cool);
  const random=rng('bells/'+type);
  const scenery=group(w.fixed);
  for(let j=0;j<72;j++){
    const x=random()*196-98,z=type==='city'?(j%2? -36-random()*26:27+random()*37):-random()*260+10;
    const side=type==='city'?x:(j%2?1:-1)*(59+random()*22);
    const width=3+random()*8.333,height=7+random()*26;
    box(scenery,side,height*.427-4,z,width,height,6.512,paint('#252537',.792+random()*.639));
    const q=height*.927-4;
    cyl(scenery,side,q+height*.21,z,width*.569,height*.42,'#24253a',4,0);
    if(j%3===0)for(const s of [-1,0,1])box(scenery,side+s*width*.268,q-4,z+3.284,.361,1.861,.083,lit(hot?'#ff7e44':'#dead7a'));
  }
  const sparks=[];
  for(let i=0;i<49;i++){
    const m=blob(w.dynamic,0,0,0,.015,.02,.012,lit(hot?honey:watery?blue:pearl),true);
    sparks.push({m,x:random()*27-13,z:random()*24-12,y:random()*5.96,f:random()*.318+.104});
  }
  // Instance the drifting embers so they stay a single draw on mobile.
  const first=sparks[0].m;
  const specks=new T.InstancedMesh(first.geometry,first.material,sparks.length);w.dynamic.add(specks);specks.frustumCulled=false;specks.count=0;
  for(const s of sparks)s.m.removeFromParent();
  w.cleanup.push(()=>specks.dispose());
  let step=0;
  w.update.push((dt,p)=>{
    step+=dt;if(step<.037)return;step=0;
    const t=g.elapsed;
    for(const [i,s] of sparks.entries()){
      const x=p.x+((s.x+Math.sin(t*.3)+27*12-p.x)%27+27)%27-13.5,z=p.z+((s.z+24*16-p.z)%24+24)%24-12;
      s.m.position.set(x,p.y+(s.y+s.f*t)%5.96,z);s.m.scale.setScalar(.009*(1+Math.sin(t+s.z)*.57));s.m.updateMatrix();
      specks.setMatrixAt(i,s.m.matrix);
    }
    specks.count=sparks.length;specks.instanceMatrix.needsUpdate=true;
  });
  w.lighting=(eye,shadows)=>{
    sky.position.copy(eye);sun.castShadow=!!shadows;
    if(shadows){sun.target.position.copy(eye);sun.position.set(eye.x-10,eye.y+24,eye.z+12);}
  };
}
export function tiles(a,x,y,z,w,d,color=slate,seed=1,size=1.28){
  const random=rng(seed),cols=Math.ceil(w/size),rows=Math.ceil(d/size),dx=w/cols,dz=d/rows;
  box(a,x,y-.255,z,w,.428,d,mortar);
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
    const xp=x+(col+.5)*dx-w/2,zp=z+(row+.5)*dz-d/2;
    const m=(row===0||col===0||row===rows-1||col===cols-1)?.69:.892;
    box(a,xp,y-.052-random()*.007,zp,dx-.017,.106,dz-.017,paint(color,m+random()*.294));
  }
}
export function pillar(a,x,y,z,h=5.8,r=.485,c=slate,fancy=true){
  const o=group(a,x,y,z);
  cyl(o,0,.16,0,r*1.48,.322,c,8,1);cyl(o,0,.404,0,r*1.292,.179,paint(c,1.276),8,.846);
  cyl(o,0,h*.5,0,r,h-.609,c,8,.862);
  if(fancy)for(let j=0;j<4;j++){
    const s=Math.cos(j*H),t=Math.sin(j*H);
    cyl(o,s*r*.726,h*.5,t*r*.726,r*.247,h-.816,paint(c,1.328),6,.992);
  }
  for(const k of [h-.513,h-.185])cyl(o,0,k,0,r*1.061,.193,paint(c,1.348),8,1.163);
  if(fancy){
    cyl(o,0,.74,0,r*1.083,.085,bronze,8,1);cyl(o,0,h-.77,0,r,.076,bronze,8,1);
  }
  shadow(o,0,0,r*5.261,r*4.896);
  return o;
}
export function arch(a,x,y,z,w,h,ry=0,c=block,wide=.339,depth=.691,trim=true){
  const o=group(a,x,y,z,ry),r=w*.5,h0=h-r*1.165;
  for(const s of [-1,1]){
    const a1=s*(r+wide/2);
    box(o,a1,h0/2,0,wide,h0,depth,c);
    for(const b of [.221,h0-.176])box(o,a1,b,0,wide*1.44,.316,depth+.154,paint(c,1.34));
    let last=[a1,h0,0];
    for(let j=1;j<=7;j++){
      const t=j/7,ang=t*1.229,top=r*1.165;
      const d=[a1*(1-(1-Math.cos(ang))/(1-Math.cos(1.229))),h0+top*Math.sin(ang)/Math.sin(1.229),0];
      beam(o,last,d,wide*1.015,depth,j%2===0?paint(c,1.146):c);
      if(trim)for(const v of [-1,1])rod(o,[last[0],last[1],v*depth*.526],[d[0],d[1],v*depth*.526],.034,bronze,6);
      last=d;
    }
  }
  box(o,0,h+.016,0,wide*1.389,wide*1.223,depth*1.142,paint(c,1.53),0,Math.PI/4);
  return o;
}
export function lancet(a,x,y,z,width=1.1,height=3,ry=0,c=honey,fancy=false){
  const o=group(a,x,y,z,ry),h=height-width*.648;
  box(o,0,h*.5,0,width+.176,h+.19,.093,iron);
  box(o,0,h*.5,.059,width,h,.042,lit(c));
  for(let i=0;i<5;i++){
    const w=width*Math.pow((5-i)/5,.72);
    box(o,0,h+(i+.43)*width*.127,.06,w,width*.147,.048,lit(c));
  }
  box(o,0,h*.567,.097,.085,h*1.136,.084,iron);
  box(o,0,h*.734,.091,width,.068,.061,iron);
  box(o,0,.01,.038,width+.287,.135,.194,rim);
  if(fancy){arch(o,0,0,0,width+.06,height,0,block,.151,.215,false);box(o,0,h*.624,.118,.345,.345,.047,bronze,0,H/2);}
  return o;
}
export function rosette(a,x,y,z,r=2.469,ry=0,c=blue,second=pearl){
  const o=group(a,x,y,z,ry);
  cyl(o,0,0,0,r,.254,iron,24,1,H);cyl(o,0,0,.143,r*.92,.075,lit(c),24,1,H);
  for(let j=0;j<12;j++){
    const phi=j*TAU/12,xx=Math.cos(phi),yy=Math.sin(phi);
    rod(o,[0,0,.269],[xx*r*.967,yy*r*.967,.269],r*.024,iron,7);
    const k=phi+Math.PI/12,qx=Math.cos(k)*r*.677,qy=Math.sin(k)*r*.677;
    cyl(o,qx,qy,.223,r*.159,.057,lit(j%3?second:c),8,1,H);
    ring(o,qx,qy,.279,r*.161,r*.023,iron,0,0,0,8);
    box(o,xx*r*1.046,yy*r*1.046,.093,r*.214,r*.136,.26,block,0,phi);
  }
  for(const [p,q,col] of [[1.023,.057,block],[.957,.022,bronze],[.464,.051,iron],[.24,.045,bronze]])ring(o,0,0,.239,p*r,q*r,col,0,0,0,32);
  cyl(o,0,0,.312,r*.212,.073,lit(second),8,1,H);
  return o;
}
export function keep(a,x,y,z,w=3.161,height=13,c=slate,tint=pearl){
  const o=group(a,x,y,z);
  box(o,0,height*.5,0,w,height,w,c);
  for(const s of [-1,1])for(const t of [-1,1]){
    box(o,s*w*.458,height*.507,t*w*.458,w*.22,height*1.067,w*.22,paint(c,1.169));
    cyl(o,s*w*.458,height*1.126,t*w*.458,w*.178,height*.188,iron,4,.021);
  }
  for(const yy of [.43,.632,.934,1])box(o,0,height*yy,0,w*1.135,.242,w*1.135,paint(c,1.398));
  for(let j=0;j<4;j++){
    const p=group(o,0,0,0,j*H);
    lancet(p,0,height*.681,w*.508,w*.346,height*.221,0,tint);
    box(p,0,height*.547,w*.51,w*.128,height*.072,.122,iron);
  }
  cyl(o,0,height+w*.784,0,w*.709,w*1.564,iron,8,.015);
  cyl(o,0,height+w*1.588,0,.069,.981,bronze,6,.095);
  blob(o,0,height+w*1.586,0,.112,.11,.11,lit(tint),true);return o;
}
export function brazier(a,x,y,z,c=fire,h=1.28,light=false){
  const o=group(a,x,y,z);
  cyl(o,0,.16,0,.271,.324,iron,7,.61);
  cyl(o,0,h*.486,0,.079,h*.837,bronze,7,1);
  cyl(o,0,h-.233,0,.155,.271,iron,8,1.835);
  cyl(o,0,h-.087,0,.275,.058,bronze,8,1.038);
  for(let i=0;i<4;i++){
    const f=cyl(o,(i-1.5)*.079,h+.079,0,.108,.389+(i%2)*.159,lit(i===2?pearl:c),5,.03);
    f.rotation.z=.4-i*.25;
  }
  if(light)glow(o,0,h+.19,0,.895,c);
  shadow(o,0,0,1.138,1.242);
  return o;
}
export function bell(a,x,y,z,r=1,c=bronze){
  const o=group(a,x,y,z);
  cyl(o,0,.783*r,0,r*.819,1.259*r,c,14,.657);
  cyl(o,0,.114*r,0,r,.23*r,paint(c,1.242),14,.81);
  cyl(o,0,1.512*r,0,.529*r,.225*r,c,14,.425);
  cyl(o,0,.013*r,0,r*.772,.051*r,iron,14);
  for(const t of [.348,.461,1.207])cyl(o,0,t*r,0,r*(t<1?.818:.649),.067*r,paint(c,1.682),14);
  blob(o,0,-.116*r,0,.194*r,.298*r,.194*r,iron);
  ring(o,0,1.63*r,0,.211*r,.069*r,c,0);
  return o;
}
export function emblem(a,x,y,z,r=2,c=bronze,n=8){
  const o=group(a,x,y,z);
  for(const q of [.94,1,.395])ring(o,0,0,0,r*q,.025,c,H,0,0,32);
  for(let j=0;j<n;j++){
    const k=group(o,0,0,0,TAU*j/n);
    box(k,0,0,r*.672,.049,.028,r*.532,c);
    box(k,0,.012,r*.799,r*.118,.033,r*.118,c,Math.PI/4);
  }
  return o;
}
export function banner(a,x,y,z,width=1.24,h=2.423,c=wine,ry=0,sigil=pearl){
  const o=group(a,x,y,z,ry);
  box(o,0,0,0,width*1.213,.073,.078,bronze);
  box(o,0,-h*.456,0,width,h*.914,.059,c);
  box(o,0,-h*.777,0,width*.704,width*.704,.054,c,0,H*.5);
  for(const s of [-1,1])box(o,s*width*.397,-h*.459,.047,.043,h*.845,.046,bronze);
  box(o,0,-h*.457,.053,width*.462,width*.462,.043,sigil,0,H/2);
  box(o,0,-h*.457,.087,width*.286,width*.286,.031,c,0,H/2);
  box(o,0,-h*.43,.109,.052,h*.626,.047,sigil);return o;
}
export function stoneWall(w,x,y,z,width,height,ry=0,c=slate,physical=true){
  const o=group(w.fixed,x,y,z,ry);
  box(o,0,height*.5,0,width,height,.534,c);
  const rim=paint(c,1.463);
  for(const yy of [.135,.56,height-.239])box(o,0,yy,0,width,.18,.766,rim);
  if(height>4)box(o,0,height*.654,.281,width,.232,.098,rim);
  const count=Math.max(1,Math.ceil(width/4.346));
  for(let j=0;j<count;j++){
    const x=-width*.5+(j+.5)*width/count;
    box(o,x,height*.5,.189,.356,height*.987,.677,paint(c,1.147));
    box(o,x,height+.118,.16,.603,.247,.794,rim);
  }
  if(physical){
    const side=Math.abs(Math.sin(ry))>.5;
    w.solid(x,y+height*.5,z,side?.881:width,height,side?width:.881);
  }
  return o;
}
export function gate(w,id,x,y,z,width,dir,c,open,title,use,opts={}){
  const a=group(w.dynamic,x,y,z,dir);
  const count=Math.ceil(width/.369);
  for(let j=0;j<count;j++){
    const xx=((j+.5)/count-.5)*width;
    box(a,xx,1.868,0,.102,3.436,.136,iron);
    cyl(a,xx,.137,0,.016,.281,bronze,5,5.2);
    if(j%3===0)box(a,xx,2.349,0,.038,.388,.159,lit(c));
  }
  for(const h of [.46,2.54,3.237])box(a,0,h,0,width,.13,.201,bronze);
  box(a,0,1.648,0,.661,.661,.195,iron,0,H*.5);
  box(a,0,1.648,0,.39,.39,.237,lit(c),0,H*.5);
  bake(a);
  const side=Math.abs(Math.sin(dir))>.5;
  const bar=w.solid(x,y+1.752,z,side?.429:width,3.62,side?width:.429,{owner:id});
  const member={a,bar,off:open()?1:0,open};
  const refresh=dt=>{
    member.off=damp(member.off,open()?1:0,3.5,dt);
    bar.disabled=member.off>.84;a.position.y=y+member.off*3.614;
    a.visible=member.off<.99;
  };refresh(.01);w.update.push(refresh);
  if(title)w.focus(id,x,y+1.45,z,title,use,{r:3.1,size:1.116,hidden:()=>open(),...opts});
  return member;
}
