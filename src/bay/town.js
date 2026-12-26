import * as T from 'three';
import {Space} from './space.js';
import {house} from './home.js';
import {group,box,cyl,rod,label,lit,glass,ring,blob,shadow,bake,face,glow,paint,sky,print,canvasMat} from './kit.js';
import {art,tree,seat,plant,table,shelf,flowerBox,windowPane,roof,wood,oak,maple,pine,cream,brass,bone,wine,ink,computer} from './props.js';
import {X,Z,places,place,residences,paths,parks,townGround,segments,roadAt,bank,shoulder} from './geography.js';
import {TAU,rng,clamp,dist,wrap,within,mix} from './math.js';
import {Person} from './people.js';
const colors=[
 ['#e6b77f','#47695c','#a44937'],['#8cb8ad','#284e56','#ce854a'],['#eed3ac','#466c69','#ba7137'],
 ['#eebf7e','#86482f','#428181'],['#88a0a8','#384454','#d99243'],['#edce9b','#b53f35','#436660'],['#487185','#213c5e','#e56b67']
];
const H=Math.PI/2;
export function makeTown(g){
  const w=new Space(g,'town');w.land=townGround;w.bounds=[-133,480,-96,480];w.time=0;
  w.signs=[];w.dayLights=group(w.dynamic);w.interiors=[];
  shore(g,w);roads(w);house(g,w);
  for(const poi of places)if(poi.w&&!['home','court','dock','parcel','gull','commons','band','garden','orchard','bluff'].includes(poi.id))shopfront(g,w,poi);
  for(const [i,l] of residences.entries())residence(w,l,i);
  park(g,w);streetlife(g,w);
  g.extendTown?.(w);
  const garden=group(w.fixed);
  for(const {x,z,r,hue} of parks){
    tree(garden,x,z,r,hue);
    w.solid(x,1.35,z,.43,2.78,.43);
  }
  w.update.push((dt,eye)=>{
    w.time+=dt;if(w.time<.23)return;w.time=0;w.dayLights.visible=!!w.night;
    for(const a of w.signs)a.node.visible=dist(a,eye)<a.r;
    for(const a of w.interiors)a.root.visible=Math.abs(eye.x-a.x)<a.w/2+16&&Math.abs(eye.z-a.z)<a.d/2+16;
  });
  bake(w.dayLights,42);
  w.finish();
  const cells=[];
  w.fixed.traverse(o=>{
    if(!o.isMesh||!o.userData.batched)return;
    const b=o.geometry.boundingSphere;
    if(b.radius>52)return;
    const shadow=!!o.material.map;const range=shadow?49:b.center.x>124||b.center.z>123?218:154;
    cells.push({o,x:b.center.x,z:b.center.z,limit:range+b.radius,shadow});
  });
  let from=null;
  w.update.push((dt,p)=>{
    if(from&&dist(from,p)<3)return;from={x:p.x,z:p.z};
    const inside=Math.abs(p.x)<7&&Math.abs(p.z)<6;
    for(const c of cells)c.o.visible=dist(c,p)<(inside?Math.min(73,c.limit):c.limit)-(g.opt.power&&c.shadow?24:0);
    for(const d of w.doors)if(!d.portal)d.root.visible=dist(d,p)<(inside?43:78);
  });
  return w;
}
function shore(g,w){
  const a=w.fixed;
  box(a,-4,-.46,14,256,.912,218,'#739b65');
  box(a,-4,-1.312,14,256.41,2.536,218.382,'#b1a187');
  const material=new T.ShaderMaterial({
    transparent:true,uniforms:{clock:{value:0},night:{value:0},clearWater:{value:0}},
    vertexShader:'varying vec3 world; void main(){ world=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(world,1.); }',
    fragmentShader:`varying vec3 world;uniform float clock,night,clearWater;
      float hash(vec2 p){return fract(sin(dot(p,vec2(128.1,71.7)))*43123.123);}
      void main(){
        vec2 p=world.xz;float z=distance(world,cameraPosition);
        float streaks=.5+.5*sin(p.y*4.+sin(p.x*1.84-clock*.6)+clock*1.2);
        float waves=.5+.5*sin(p.y*1.7+sin(p.x*.37+clock*.7)+clock);
        vec3 col=mix(vec3(.023,.26,.34),vec3(.057,.502,.516),.28+.35*waves+.25*streaks);
        float stripe=step(.922,streaks)*smoothstep(.87,1.,waves);
        col+=vec3(.5,.57,.49)*stripe*(1.-smoothstep(40.,98.,z));
        col=mix(col,vec3(.48,.73,.75),smoothstep(30.,215.,z));
        gl_FragColor=vec4(mix(col,col*vec3(.11,.18,.29),night),mix(1.,.46,clearWater*(1.-smoothstep(15.,36.,z))));
        #include <colorspace_fragment>
      }`});
  const sea=new T.Mesh(new T.PlaneGeometry(1350,1350),material);sea.rotation.x=-H;sea.position.set(186,-.724,166);w.fixed.add(sea);w.sea=sea;
  // A submerged bed keeps the sky and the far side of the island out of
  // the clear patch below a hooked fish. Skip this pass when off the rod.
  const bed=new T.Mesh(sea.geometry,new T.ShaderMaterial({
    uniforms:material.uniforms,vertexShader:material.vertexShader,
    fragmentShader:`varying vec3 world;uniform float clock,night;
      void main(){
        vec2 p=world.xz;
        float bank=sin(p.x*.56+sin(p.y*.315))*cos(p.y*.673+sin(p.x*.24));
        float r=sin(p.x*2.+sin(p.y*1.96+clock))*.5+.5;
        vec3 base=mix(vec3(.013,.117,.155),vec3(.056,.317,.294),.35+.41*bank+.142*r);
        gl_FragColor=vec4(base*(1.-.828*night),1.);
        #include <colorspace_fragment>
      }`}));
  bed.rotation.x=-H;bed.position.set(186,-6.239,166);bed.visible=false;w.dynamic.add(bed);
  w.update.push(()=>{bed.visible=!!material.uniforms.clearWater.value;});
  const random=rng(5993);
  const clouds=group(w.dynamic);
  for(let i=0;i<22;i++){
    const angle=i*2.39,x=Math.cos(angle)*(.6+random()*.35),z=Math.sin(angle)*(.6+random()*.35),y=22+random()*41;
    for(let k=0;k<4;k++)blob(clouds,x*142+k*6,y+Math.sin(k)*3.5,z*142,9.1,2.4+random()*4.3,6.3,lit(k===0?'#efe2cb':'#fff4e3'),true);
  }
  bake(clouds);
  w.update.push((dt,eye)=>{
    material.uniforms.clock.value=g.elapsed;material.uniforms.night.value=1-w.dome.material.uniforms.day.value;
    clouds.position.set(eye.x+Math.sin(g.elapsed*.01)*17,0,eye.z);clouds.visible=!w.night;
  });
  for(let i=0;i<36;i++){
    const angle=TAU*i/36;
    const x=Math.sin(angle)*184-7,z=Math.cos(angle)*171;
    if(x>120&&z> -80||x> -61&&z>110)continue;
    const h=12+random()*47;
    cyl(a,x,h*.31-6,z,24+random()*22,h,random()<.5?'#6f9b8c':'#659284',7,.04);
  }
  for(const [x,z,len] of [[129.38,37,23.24],[126.02,-10,15.75]]){
    for(let i=0;i<Math.floor(len/.34);i++)box(a,x-len/2+i*.34,.011,z,.337,.091,6.18,i%4?oak:wood);
    for(let j=0;j<len;j+=3.52)for(const s of [-1,1])cyl(a,x-len/2+j,-.528,z+s*3,.14,2.064,wood,7);
  }
  for(let i=-46;i<60;i++){
    const z=i*2.32;
    if(z>119||z< -94||Math.abs(z-37)<6||Math.abs(z+10)<6||Math.abs(z-15)<11)continue;
    blob(a,124.543+random(),-.66,z,1+random()*1.133,.51+random()*.915,1.39,'#72898a',true);
  }
  // Split coast. Every cross-section is shared by the minimap and vehicle sampler.
  const roadmat='#52616a',edge='#c6ae83';
  const firstEnd=segments.find(s=>s.name==='end'),lastStart=segments.filter(s=>s.name==='start').at(-1);
  function slice(s,t){
    const p=t?s.b:s.a,near=segments[segments.indexOf(s)+(t?1:-1)],same=near?.name===s.name;
    const edge=!same&&(s.name==='ridge'||s.name==='narrows')?(t?firstEnd:lastStart):s;
    const dx=same?(s.dx+near.dx)/2:edge.dx,dz=same?(s.dz+near.dz)/2:edge.dz,f=Math.hypot(dx,dz);
    const k=same?(bank(s)+bank(near))/2:bank(s);
    return (r,y=.029)=>[p.x+r*dz/f,p.y+y+k*r,p.z-r*dx/f];
  }
  for(const s of segments){
    const u=slice(s,0),v=slice(s,1);
    const band=(l,r,y,c)=>face(a,[u(l,y),v(l,y),v(r,y),u(r,y)],c,[0,1,2,0,2,3]);
    // Tessellate the banked ribbons edge-to-edge. Full-width overlapping
    // quads intersect where both gradient and heading change.
    const bevel=s.name==='ridge'&&s.i>=17&&s.i<=29;
    const y=.028+(s.name==='ridge'?.009:0);
    band(-.077,.077,y,s.i%2?'#f5cb76':roadmat);
    for(const side of [-1,1]){
      const strip=(l,r,c)=>side===1?band(l,r,y,c):band(-r,-l,y,c);
      strip(.077,4.713,roadmat);
      if(!shoulder(s,side)){strip(4.713,7.16,roadmat);continue;}
      strip(4.713,4.827,cream);strip(4.827,5.122,roadmat);strip(5.122,7.16,edge);
      const off=side*6.948;
      if(s.a.x>128||s.a.z>129){
        rod(a,u(off,.792),v(off,.792),.087,s.bridge?wine:bone,5);
        rod(a,u(off,.381),v(off,.381),.039,s.bridge?wine:'#626b6d',5);
        rod(a,u(off,-.09),u(off,.931),.083,s.bridge?wine:ink,5);
      }
      if(bevel){
        const h=side*7.146;
        rod(a,u(h,-.426),v(h,-.426),.561,'#5e7e79',6);
        rod(a,u(h,-1.58),v(h,-1.58),.258,'#3c5759',6);
        rod(a,u(h,-.39),v(h,-1.58),.167,'#64847f',6);
        if(s.i===18||s.i===29){
          const pos=u(side*4.16,0);
          cyl(a,pos[0],pos[1]/2-1.3,pos[2],1.276,pos[1]+1.741,'#827c6e',8,.757);
          rod(a,[pos[0],pos[1]-6,pos[2]],u(side*6.32,-1.745),.441,'#827c6e',6);
        }
      }else if(!s.bridge){
        const c=side>0?'#76975d':'#698d64',index=side>0?[0,1,2,0,2,3]:[0,2,1,0,3,2];
        const layer=(at,i)=>{
          const phase=i*.39+side,hard=.731*Math.sin(i*8.6914),height=at(0,0)[1];
          const width=14.3+Math.sin(phase)*1.447+hard;
          const grass=at(side*width,-1.73+.56*Math.cos(phase*1.432));
          const ledge=at(side*(width+1.27+.581*hard),-2.65+.51*Math.cos(phase*1.432));
          const mid=at(side*(width+2.47+hard),-3.48-.395*height);
          const toe=at(side*(width+5.311+.63*hard),-height-2.673);
          return [at(side*7.151,.016),grass,ledge,mid,toe];
        };
        const left=layer(u,s.i),right=layer(v,s.i+1);
        const tint=1+Math.sin(s.i*3.5)*.089;
        for(const [i,color] of [c,'#839160','#9a8873','#7c776c'].entries()){
          face(a,[left[i],right[i],right[i+1],left[i+1]],i?paint(color,tint):color,index);
        }
        // Close bluff faces where solid ground yields to a bridge.
        if(s.name==='ridge'&&[16,30].includes(s.i)||s.name==='end'&&[37,78].includes(s.i)){
          const forward=s.i===16||s.i===37,edge=forward?right:left,point=forward?v:u;
          const a0=point(0,0),a1=[a0[0],-3,a0[2]];
          const profile=[a0,...edge,a1];
          for(let i=0;i<profile.length-2;i++)face(a,[a1,profile[i],profile[i+1]],'#867b68',forward===(side>0)?[0,2,1]:[0,1,2]);
        }
        const p=u(side*11.78,-1.24);
        const nearest=roadAt({x:p[0],z:p[2]},p[1]);
        if(s.i%3===0&&(p[0]>137||p[2]>147)&&nearest?.d>8.75)tree(a,p[0],p[2],1.426+random()*1.385,Math.floor(random()*3),p[1],true);
        if(s.i%4===2&&p[1]>3.3){
          const rock=left[4];
          blob(a,rock[0],-.832,rock[2],3.791,1.778+Math.sin(s.i*4.3),3.577,'#788284',true);
        }
      }else if(s.i%6===0){
        const pt=u(side*6.45,0);box(a,pt[0],pt[1]/2-1.8,pt[2],2.46,pt[1]+3,1.64,'#756e66');
      }
    }
    if(bevel||s.bridge){
      face(a,[u(-7.16,-.274),v(-7.16,-.274),v(7.16,-.274),u(7.16,-.274)],'#394e53',[0,2,1,0,3,2]);
      rod(a,u(-6.94,-.698),u(6.94,-.698),.329,'#576866',6);
    }
  }
  const bridge=segments.filter(s=>s.bridge);
  const piers=[bridge[Math.floor(bridge.length*.21)],bridge[Math.floor(bridge.length*.79)]];
  for(const {a:p} of piers){
    for(const side of [-1,1]){
      const z=p.z+side*7.687;
      box(a,p.x,p.y+9.1,z,1.426,45,1.4,wine);
      box(a,p.x,p.y+30.712,z,1.85,.974,1.763,cream);
      cyl(a,p.x,p.y+31.517,z,.402,.79,lit('#ff7851'),7);
    }
    for(let j=0;j<3;j++)box(a,p.x,p.y+14+j*7.05,p.z,1.325,1.305,14.9,wine);
    for(let i=0;i<2;i++)for(const s of [-1,1])rod(a,[p.x,p.y+14+i*7.05,p.z-7.39*s],[p.x,p.y+21.05+i*7.05,p.z+7.39*s],.249,wine,6);
  }
  for(const side of [-1,1]){
    let last;
    for(const [i,seg] of bridge.entries()){
      const p=seg.a,z=p.z+side*7.204,y=p.y+4+25*Math.pow(Math.abs(i/(bridge.length-1)-.5)*3.39,2);
      const high=[p.x,Math.min(p.y+30,y),z];
      if(last)rod(a,last,high,.118,wine,6);
      rod(a,[p.x,p.y+.74,z],high,.04,cream,5);last=high;
    }
  }
}
function roads(w){
  const a=w.fixed,road='#58636a',curb='#b3b2a4',paver='#d2c4a9';
  for(const x of X){
    box(a,x,.005,15,9,.024,184,road);
    for(let z=-77;z<106;z+=4.2)if(!Z.some(v=>Math.abs(z-v)<6.6))box(a,x,.024,z,.091,.012,2.13,'#edcf87');
    for(const s of [-1,1])for(let j=0;j<Z.length-1;j++){
      const z=(Z[j]+Z[j+1])/2,d=Z[j+1]-Z[j]-9;
      box(a,x+s*6,.04,z,3,.077,d,paver);box(a,x+s*4.628,.062,z,.249,.109,d,curb);
      for(let i=-d/2+.1;i<d/2;i+=2.23)box(a,x+s*6.023,.082,z+i,2.887,.009,.022,curb);
      box(a,x+s*3.988,.027,z,.077,.014,d-.43,bone);
    }
  }
  for(const z of Z){
    box(a,0,.014,z,225,.024,9,road);
    for(let x=-110;x<110;x+=4.2)if(!X.some(v=>Math.abs(x-v)<6.7))box(a,x,.032,z,2.182,.012,.091,'#edcf87');
    for(const s of [-1,1])for(let j=0;j<X.length-1;j++){
      const x=(X[j]+X[j+1])/2,d=X[j+1]-X[j]-9;
      box(a,x,.037,z+s*6,d,.081,3,paver);box(a,x,.058,z+s*4.628,d,.109,.249,curb);
      for(let i=-d/2+.1;i<d/2;i+=2.19)box(a,x+i,.083,z+s*6.023,.022,.008,2.89,curb);
      box(a,x,.036,z+s*3.988,d-.43,.014,.077,bone);
    }
  }
  for(const z of Z)for(const x of X){
    for(const s of [-1,1]){
      for(let n=-4;n<=4;n++){
        box(a,x+s*6.05,.049,z+n*.895,1.79,.012,.438,cream);
        box(a,x+n*.895,.052,z+s*6.05,.438,.012,1.79,cream);
      }
      const lx=x+s*8.6,lz=z+s*5.08;
      cyl(a,lx,1.631,lz,.08,3.262,ink,7,.67);cyl(a,lx,.305,lz,.158,.636,ink,8,.66);
      cyl(a,lx,3.251,lz,.306,.127,ink,8);cyl(a,lx,3.527,lz,.204,.526,bone,6,1.18);
      cyl(w.dayLights,lx,3.527,lz,.211,.53,lit('#ffce75'),6,1.2);
      cyl(a,lx,3.878,lz,.384,.249,ink,8,.14);
      w.solid(lx,1.65,lz,.201,3.31,.201);
    }
  }
}
function signal(w,node,x,z,r=64){w.signs.push({node,x,z,r});return node;}
function shopfront(g,w,l){
  if(l.id==='pizza'&&g.pizza)return g.pizza.build(w,l);
  const {id,x,z,w:width,d,front:f}=l,back=z-f*d/2,frontZ=l.door.z,faceYaw=f>0?0:Math.PI;
  const [stone,roofColor,accent]=colors[l.style];const a=group(w.fixed,x,0,z,faceYaw);
  const upstairs=id==='arcade',height=upstairs?7.1:3.96,stage=d/2;
  const walkIn=!['regent','palace','post','orchid'].includes(id);
  box(a,0,.021,0,width,.064,d,id==='pizza'?'#d9b38d':upstairs?'#38455a':'#bd976e');
  box(a,0,height,0,width+.51,.265,d+.52,cream);box(a,0,height+.25,0,width+.78,.28,d+.79,roofColor);
  if(['cafe','hearth','fish','lamp'].includes(id))roof(a,0,height+.44,0,width+.914,d+.82,roofColor,.156);
  for(const s of [-1,1]){
    box(a,s*width/2,height/2,0,.24,height,d,stone);
    w.solid(x+s*width/2,height/2,z,.24,height,d);
    box(a,s*(width/2-.192),height/2,stage,.421,height,.521,roofColor);
  }
  box(a,0,height*.5,-stage,width,height,.236,stone);w.solid(x,height*.5,back,width,height,.236);
  const opening=2.16;
  for(const s of [-1,1]){
    const span=(width-opening)/2,cx=s*(span/2+opening/2);
    box(a,cx,.429,stage,span,.866,.291,stone);
    box(a,cx,height/2+1.388,stage,span,height-2.776,.277,stone);
    box(a,cx,1.862,stage,span,2.036,.036,walkIn?glass('#84b0b3'):'#355264');
    w.solid(x+cx*f,height/2,frontZ,span,height,.246,{noSight:walkIn,owner:id+'Window'+s});
    for(let j=0;j<=Math.ceil(span/2.676);j++)box(a,cx-span/2+j*span/Math.ceil(span/2.676),1.83,stage,.107,2.07,.181,roofColor);
    for(let j=0;j<2;j++)box(a,cx,.852+j*1.899,stage,span,.139,.356,roofColor);
    if(!walkIn||upstairs)for(let j=0;j<4;j++)box(w.dayLights,x+cx*f+span*(j-1.5)/4,2,frontZ+f*.137,span/5,1.317,.046,lit('#ffdb91'));
    if(id!=='auto'){
      const count=Math.ceil(span/.55);
      for(let j=0;j<count;j++){
        const xx=cx-span/2+(j+.5)*span/count;
        box(a,xx,2.767,stage+.736,span/count+.007,.132,1.554,j%2===0?cream:accent,0,0,.257);
        box(a,xx,2.491,stage+1.429,span/count+.004,.213,.103,j%2===0?cream:accent);
      }
    }
    if(id==='cafe'||id==='lamp'||id==='hearth')flowerBox(a,cx,.78,stage+.323,span*.788);
  }
  box(a,0,height/2+1.366,stage,opening,height-2.732,.25,stone);
  if(walkIn){
    w.door(id+'Entry',x,.045,frontZ,f>0?0:Math.PI,{width:2.16,height:2.707,color:roofColor,auto:4,name:'Open · '+l.name});
  }else{
    box(a,0,1.38,stage,2.16,2.76,.263,roofColor);
    w.solid(x,1.38,frontZ,2.16,2.76,.263);
  }
  const sign=({west:'WEST END',arcade:'PIXEL TIDE',auto:'CEDAR MOTORS',pizza:'PIER PIZZA',fish:'FISH HALL',palace:'BRIAR PALACE'})[id]||l.name;
  const size=Math.min(width-.49,Math.max(4.2,sign.length*.66));
  const yy=upstairs?4.25:3.557;
  box(a,0,yy,stage+.278,size+.265,1.167,.247,roofColor);
  for(const s of [-1,1])box(a,0,yy+s*.547,stage+.43,size+.148,.042,.068,brass);
  signal(w,label(a,sign,0,yy,stage+.411,size,.98,id==='arcade'?'#6ee3eb':cream,null,0,id==='arcade'?'Bay':'Headland'),x,frontZ,92);
  if(upstairs)for(let j=-4;j<=4;j++){
    box(a,j*2.635,5.87,stage+.21,1.675,1.611,.235,roofColor);
    for(let k=0;k<3;k++)box(a,j*2.635,5.491+k*.35,stage+.353,1.32,.103,.061,lit(['#ff8e98','#fad47d','#79c8d4'][k]));
  }
  if(id==='palace'||id==='regent'){
    for(let j=0;j<3;j++)box(a,0,4.426+j*.421,stage+.508,5.58-j*1.136,.527,.577,accent);
    for(let j=0;j<21;j++)blob(a,-5.83+j*.583,3.05,stage+.583,.069,.069,.064,lit('#ffe393'),true);
  }
  const street=Z.reduce((a,b)=>Math.abs(a-frontZ)<Math.abs(b-frontZ)?a:b);
  const gap=Math.abs(street-frontZ)-7.08;
  if(gap>.01)box(a,0,.016,stage+gap*.5,Math.min(5,width),.042,gap,'#d4bea1');
  if(walkIn){
    const interior=group(w.dynamic,x,.052,z,faceYaw);l.roomHeight=height;
    w.interiors.push({...l,root:interior});
    if(g.shopInside?.(w,l,interior)!==true)shopRoom(g,w,l,interior,accent);
    if(!interior.userData.skipBake)bake(interior);
  }
}
function shopRoom(g,w,l,p,accent){
  const {x,z,w:width,d,front:f,id}=l,s=-d*.265;
  for(let k=-1;k<=1;k++){
    box(p,k*1.382,.56,s,1.372,1.134,1.034,accent);
    box(p,k*1.382,.512,s+.53,1.223,.771,.071,paint(accent,.745));
  }
  box(p,0,1.146,s,4.319,.113,1.137,bone);
  label(p,l.name,0,.58,s+.579,3.11,.411,cream);
  w.solid(x,.6,z+s*f,4.319,1.23,1.137,{owner:id+'Desk'});
  w.focus(id+'Desk',x,1.149,z+(s+.63)*f,l.name,()=>g.shop(id),{size:1.41,r:3.025});
  const clerk=new Person(p,{skin:l.style%5,hair:(l.style+1)%8},{top:'polo',bottom:'jeans'},'town',{apron:accent});
  clerk.root.position.set(.453,0,s-1.002);clerk.root.userData.mobile=true;
  w.update.push(()=>{if(p.visible)clerk.animate({t:g.elapsed,headYaw:Math.sin(g.elapsed*.897)*.41,wave:dist(g.p,l)<3&&g.elapsed%9<1?1:0});});
  for(const side of [-1,1]){
    plant(p,(width/2-.99)*side,0,d*.34,1.7,wood,true);
    for(let i=-1;i<=1;i++){
      const cx=(width/2-.57)*side,cz=i*d*.225;
      shelf(p,cx,cz,2.11,1.971,-side*H,false);
      w.solid(x+cx*f,.997,z+cz*f,.521,2.025,2.128,{owner:id+'Goods'+side+i});
      for(let k=0;k<3;k++)for(let j=0;j<3;j++){
        const c=[wine,pine,brass][(k+i+j+1)%3];
        box(p,cx-side*.075,.251+k*.372,cz+(j-1)*.537,.231,.253,.389,c);
        box(p,cx-side*.194,.26+k*.372,cz+(j-1)*.537,.017,.085,.237,cream);
      }
      w.focus(id+'Goods'+side+i,x+(cx-side*.283)*f,1.133,z+cz*f,'Browse · '+l.name,()=>g.shop(id),{r:2.426,size:.918});
    }
  }
  art(p,0,2.116,-d*.5+.17,3.481,1.735,0,l.style);
  if(id==='cafe')for(const side of [-1,1]){
    table(p,side*2.67,1.637,1.623,.77);seat(p,side*2.67,2.72,Math.PI,'bench');
    w.solid(x+side*2.67*f,.431,z+1.637*f,1.623,.861,.77);w.solid(x+side*2.67*f,.494,z+2.72*f,1.98,.982,.786);
    w.focus('cafeSeat'+side,x+side*2.67*f,.693,z+2.72*f,'Sit',()=>g.sit('cafeSeat'+side,x+side*2.67*f,.04,z+2.72*f,f>0?0:Math.PI));
  }
}
function residence(w,l,i){
  const [wall,roofColor,accent]=colors[l.style],p=group(w.fixed,l.x,0,l.z,l.front>0?0:Math.PI);
  box(p,0,1.866,0,l.w,3.732,l.d,wall);w.solid(l.x,1.866,l.z,l.w,3.732,l.d);
  roof(p,0,3.736,0,l.w+1.01,l.d+.92,roofColor);
  box(p,0,1.293,l.d/2+.079,1.764,2.588,.145,accent);
  box(p,0,2.751,l.d/2+.379,2.413,.129,1.331,roofColor);
  for(const j of [-1,1]){
    box(p,2.978*j,1.893,l.d/2+.079,2.418,1.605,.104,'#416177');
    box(w.dayLights,l.x+2.98*j,1.894,l.z+l.front*(l.d/2+.143),2.421,1.606,.026,lit('#ffd184'));
    box(p,2.978*j,1.893,l.d/2+.172,.087,1.62,.087,cream);
    box(p,2.978*j,1.893,l.d/2+.172,2.418,.094,.092,cream);
    box(p,2.978*j,1.066,l.d/2+.21,2.593,.128,.284,cream);
  }
  signal(w,label(p,''+(11+2*i),0,1.797,l.d/2+.159,.672,.416,cream,ink),l.x,l.z,35);
}
function park(g,w){
  const a=w.fixed;
  // Hand shafts rotate from the same 36 minute clock as traffic and daylight.
  const t=group(a,0,0,-53);
  w.solid(0,5,-53,5.683,10,5.684);
  for(let j=0;j<4;j++)box(t,0,.198+j*.38,0,6.12-j*.431,.442,6.12-j*.431,cream);
  box(t,0,5.556,0,4.491,9.02,4.49,'#b46445');
  for(const i of [-1,1])for(const j of [-1,1])box(t,i*2.163,5.714,j*2.162,.35,9.28,.349,cream);
  for(let j=0;j<2;j++)box(t,0,7.02+3.209*j,0,5.163,.39,5.16,cream);
  cyl(t,0,12.032,0,3.755,3.517,pine,4,.17).rotation.y=Math.PI/4;
  cyl(t,0,14.646,0,.151,2.25,brass,7,.6);blob(t,0,15.805,0,.271,.271,.271,brass);
  const hands=[];
  for(let s=0;s<4;s++){
    const face=group(w.dynamic,0,8.688,-53,s*H),rim=group(face,0,0,2.316);
    cyl(rim,0,0,0,1.344,.133,ink,24,1,H);cyl(rim,0,0,.085,1.201,.121,lit('#ffeab6'),24,1,H);
    for(let k=0;k<12;k++){const ang=k*Math.PI/6;box(rim,Math.sin(ang)*1.042,Math.cos(ang)*1.042,.153,.065,.176,.03,ink,0,-ang);}
    bake(rim);
    const hr=group(face,0,0,2.507),min=group(face,0,0,2.557);
    box(hr,0,.238,0,.116,.734,.044,ink);box(min,0,.406,0,.072,.997,.049,wine);
    hands.push([hr,min]);
  }
  w.update.push(()=>{const s=g.clock();for(const [h,m] of hands){h.rotation.z=-s*TAU/1080;m.rotation.z=-s*TAU/90;}});
  const pavilion=group(a,-11,0,-42);
  cyl(pavilion,0,.065,0,3.982,.185,oak,8);cyl(pavilion,0,3.567,0,4.423,1.923,pine,8,.081);
  for(let i=0;i<8;i++){
    const q=i*Math.PI/4,px=Math.cos(q)*3.554,pz=Math.sin(q)*3.554;
    cyl(pavilion,px,1.411,pz,.106,2.794,bone,7);w.solid(-11+px,1.447,-42+pz,.198,2.853,.198);
  }
  w.floor(-11,.163,-42,6.175,6.137);
  const board=group(a,6.31,0,-36.063);
  for(const s of [-1,1])box(board,s*1.159,1.357,0,.133,2.716,.136,wood);
  box(board,0,1.482,0,2.752,1.715,.122,oak);
  for(let i=0;i<4;i++)box(board,(i-1.5)*.611,1.43,.068,.475,.716,.031,[cream,'#f69872','#acc6ac',bone][i],0,i%2?.136:-.085);
  label(board,'The Commons',0,2.086,.091,2.423,.411,ink,null,0,'Headland');
  w.solid(6.31,1.282,-36.063,2.732,2.566,.157,{owner:'board'});
  w.focus('board',6.31,1.488,-35.94,'Community board',()=>g.board());
  for(const [i,[x,z,yaw]] of [[-11,-43,0],[6,-48,H],[4,32,0],[-5,43,Math.PI],[8,117,Math.PI],[-14,4,H],[113,45,-H]].entries()){
    seat(a,x,z,yaw,'bench',wood);const side=Math.abs(Math.sin(yaw))>.6;
    w.solid(x,.46,z,side?.812:1.942,.924,side?1.942:.82,{owner:'bench'+i});
    w.focus('bench'+i,x,.642,z,'Sit',()=>g.sit('bench'+i,x,z===-43?.155:0,z,Math.PI-yaw));
  }
  for(const [x,z] of [[0,38],[0,-41]]){
    cyl(a,x,.214,z,2.584,.428,bone,24);cyl(a,x,.439,z,2.216,.062,'#5fb0b4',24);
    ring(a,x,.45,z,2.414,.132,oak);cyl(a,x,.94,z,.432,1.43,cream,8,.66);cyl(a,x,1.571,z,1.052,.24,cream,18,1.24);
    cyl(a,x,1.92,z,.153,.611,'#94dfd7',7,.42);
    w.solid(x,.817,z,4.487,1.639,4.487);
  }
  const light=group(a,117,0,-47);
  cyl(light,0,5.5,0,2.664,11.01,cream,14,.63);cyl(light,0,6.04,0,2.307,3.92,wine,14,.837);
  cyl(light,0,11,0,2.21,.634,ink);cyl(light,0,12.151,0,1.411,1.894,lit('#ffed9b'));
  cyl(light,0,13.781,0,2.252,1.62,wine,12,.24);
  w.solid(117,5.5,-47,4.83,11,4.83);
  for(let j=0;j<10;j++)box(a,-12+j*2.59,.019,107.283,2.531,.071,.967,'#b6ad91');
}
function streetlife(g,w){
  const random=rng('streets');
  w.walkers=[];
  const routes=[[-105,-63,-69,15],[-63,-21,-27,15],[-21,21,-69,-27],[21,69,-27,15],[21,69,15,61],[69,105,15,61],[-21,21,15,61],[69,105,-27,15]];
  for(let i=0;i<16;i++){
    const [a,b,c,d]=routes[i%routes.length];
    const xs=[a+6.45,b-6.45],zs=[c+6.45,d-6.45];
    const loop=Array.from({length:4},(_,j)=>({x:xs[j===1||j===2?1:0],z:zs[j>=2?1:0]}));
    if(i>=8)loop.reverse();
    const rig=new Person(w.dynamic,{skin:i%6,dye:i%4,hair:i%9},{top:['salt','coral','polo','knit','sage'][i%5],bottom:i%2?'shorts':'jeans',outer:i%3?'':'jacket'});
    const at=Math.floor(random()*4),o={...loop[at],y:.089,yaw:0,loop,target:(at+1)%4,rig,phase:i,wait:random()*3};
    const hot=w.focus('local'+i,o.x,1.416,o.z,'Say hello',()=>{o.wait=5;g.neighbor?.(i);},{size:.51,r:2.147});
    o.hot=hot;w.walkers.push(o);
  }
  w.update.push((dt,eye)=>{
    for(const [i,o] of w.walkers.entries()){
      const near=dist(eye,o),day=g.clock()%2160;
      o.rig.root.visible=near<35&&(day>495&&day<1875||i%5===0);o.hot.disabled=!o.rig.root.visible;
      if(!o.rig.root.visible)continue;
      const goal=o.loop[o.target],len=dist(o,goal);let moving=0;
      if(o.wait>0||near<1.381){o.wait-=dt;o.yaw=Math.atan2(eye.x-o.x,o.z-eye.z);}
      else if(len<.19){o.target=(o.target+1)%4;o.wait=.73;}
      else{
        moving=1;o.yaw=Math.atan2(goal.x-o.x,o.z-goal.z);
        const speed=dt*(.88+.129*(i%5));o.x+=Math.sin(o.yaw)*speed;o.z-=Math.cos(o.yaw)*speed;o.phase+=speed*4.633;
        o.hot.x=o.x;o.hot.z=o.z;
        w.hot.relocate(o.hot,o.hot.r);
      }
      o.rig.place(o);o.rig.animate({t:g.elapsed,walk:moving*.68,phase:o.phase,wave:o.wait>3.5?1:0});
    }
  });
}
