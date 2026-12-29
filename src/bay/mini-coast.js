import {segments,roadSection,coastalBluff,headlandTree,shoulder,coastCrossing} from './geography.js';
import {rng} from './math.js';
const road='#60757e',sand='#edd4a0',cream='#fff3c6',bridgeRed='#d55743';

export function coastModel(t){
  const random=rng(7212);
  // Narrow headlands below the road. Keep open water and the Narrows
  // visible under the two raised spans.
  for(const s of segments){
    const a=roadSection(s,0),b=roadSection(s,1);
    const band=(l,r,y,color)=>t.face([a(l,y),b(l,y),b(r,y),a(r,y)],color);
    const high=s.name==='ridge'&&s.i>=17&&s.i<=29;
    if(!high&&!s.bridge){
      for(const side of [-1,1]){
        const left=coastalBluff(a,s.i,side),right=coastalBluff(b,s.i+1,side);
        left[4][1]=right[4][1]=-.47;
        const tint=1+Math.sin(s.i*3.5)*.078;
        for(const [i,color] of [side>0?'#619479':'#86ad76','#9aaf70','#af9671',sand].entries()){
          t.face([left[i],right[i],right[i+1],left[i+1]],color,i?tint:1);
        }
        const shoreA=a(side*23),shoreB=b(side*23);
        shoreA[1]=shoreB[1]=-.58;
        t.face([left[4],right[4],shoreB,shoreA],'#83c6b7');
        const p=headlandTree(s,a,side);
        if(p){
          const r=1.08+random()*1.014;
          t.drum(p[0],p[2],r,p[1]-.62,2.08,'#4e806f',6,.91*r);
          t.drum(p[0],p[2],r*.94,p[1]+1.46,1.42,'#75a161',6,.37*r);
        }
        const sideA=s.i===16&&s.name==='ridge'||s.i===37&&s.name==='end';
        const sideB=s.i===30&&s.name==='ridge'||s.i===78&&s.name==='end';
        if(sideA||sideB){
          const edge=sideA?right:left,center=(sideA?b:a)(0);
          const low=[center[0],-.51,center[2]],profile=[center,...edge];
          for(let j=1;j<profile.length;j++)t.face([low,profile[j-1],profile[j]],'#977f60');
        }
      }
    }
    const y=.128+(s.name==='ridge'?.012:0);
    band(-.077,.077,y,s.i%2?'#ffdc79':road);
    for(const side of [-1,1]){
      const stripe=(l,r,color)=>side>0?band(l,r,y,color):band(-r,-l,y,color);
      stripe(.077,4.713,road);
      if(!shoulder(s,side)){stripe(4.713,7.16,road);continue;}
      stripe(4.713,4.827,cream);stripe(4.827,5.122,road);stripe(5.122,7.16,s.bridge?'#f2ab84':'#e9c38c');
      if(high||s.bridge){
        const sideX=side*7.16;
        t.face([a(sideX,y),b(sideX,y),b(sideX,-1.07),a(sideX,-1.07)],s.bridge?bridgeRed:'#53596a');
        t.cable(a(sideX,.94),b(sideX,.94),.28,s.bridge?bridgeRed:'#fff0cd');
      }
    }
    if(coastCrossing(s))for(let j=-4;j<=4;j++){
      const shift=(x,k)=>{
        const q=a(x,y+.033);
        return [q[0]+s.dx*.791*k,q[1]+(s.b.y-s.a.y)*.791*k/s.length,q[2]+s.dz*.791*k];
      };
      t.face([shift(j-.243,-1),shift(j-.243,1),shift(j+.243,1),shift(j+.243,-1)],cream);
    }
    if(high&&(s.i===18||s.i===29))for(const side of [-1,1]){
      const p=a(side*4.16);
      t.drum(p[0],p[2],1.15,-.708,p[1]+.474,'#738386',6,.89);
    }
  }
  const bridge=segments.filter(s=>s.bridge);
  for(const u of [.21,.79]){
    const p=bridge[Math.floor(bridge.length*u)].a;
    for(const side of [-1,1]){
      t.box(p.x,p.z+side*7.687,1.833,1.755,-.69,p.y+32.23,bridgeRed);
      t.box(p.x,p.z+side*7.687,2.286,2.285,p.y+30.215,1.092,cream);
    }
    for(let j=0;j<3;j++)t.box(p.x,p.z,1.576,14.96,p.y+13.33+7.05*j,1.451,bridgeRed);
  }
  for(const side of [-1,1]){
    let last;
    for(const [i,s] of bridge.entries()){
      const p=s.a,z=p.z+side*7.204;
      const y=Math.min(p.y+30,p.y+4+25*Math.pow(Math.abs(i/(bridge.length-1)-.5)*3.39,2));
      const pt=[p.x,y,z];
      if(last)t.cable(last,pt,.41,bridgeRed);
      t.box(p.x,z,.166,.193,p.y+.34,y-p.y-.21,cream);
      last=pt;
    }
  }
}
