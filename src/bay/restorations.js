import {group,motile,box,soft,blob,rod,cyl,ring,canvasMat,print,lit,glow,bake} from './kit.js';
import {plant,wood,maple,ink,brass,wine,cream} from './props.js';
import {TAU} from './math.js';

const face=TAU/4,navy='#132438',jade='#198a83',coral='#de6247',butter='#ffdf94';
const bulb=(on,color,off='#626974')=>on?lit(color):off;

function sundown(a,on){
  soft(a,0,.345,0,1.62,.69,.091,'#652d36');
  box(a,0,.345,.041,1.575,.636,.012,navy);
  const sign=canvasMat(640,256,(ctx,W,H)=>{
    ctx.fillStyle=on?'#211e32':'#222335';ctx.fillRect(0,0,W,H);
    ctx.lineCap='round';ctx.lineJoin='round';ctx.textAlign='center';
    function tube(color,bright,draw,r=4){
      ctx.shadowColor=on?color:'transparent';
      ctx.lineWidth=r;ctx.strokeStyle=on?color:'#554d5c';
      ctx.shadowBlur=on?18:0;draw();
      if(!on)return;
      ctx.shadowBlur=6;draw();
      ctx.strokeStyle=bright;ctx.lineWidth=r*.42;draw();ctx.shadowBlur=0;
    }
    const beam=(x,y,u,v)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();};
    tube('#fb735b','#fff4c7',()=>{
      ctx.beginPath();ctx.arc(320,78,59,Math.PI,TAU);ctx.stroke();
      for(let j=0;j<3;j++)beam(276-j*5,53+11*j,364+j*5,53+11*j);
      for(const s of [-1,1]){
        beam(320+78*s,53,320+206*s,53);beam(320+86*s,72,320+260*s,72);
        beam(320+79*s,35,320+114*s,35);
      }
    });
    ctx.font='900 108px Bay, sans-serif';
    tube('#ff4d50','#fff7d6',()=>ctx.strokeText('SUNDOWN',320,174,580),4.8);
    const mint=on?'#9fffec':'#6a7478';
    tube('#40d4d0',mint,()=>{beam(29,216,135,216);beam(505,216,611,216);});
    ctx.font='900 33px Bay, sans-serif';ctx.fillStyle=mint;ctx.shadowColor=mint;
    ctx.shadowBlur=on?9:0;ctx.fillText('M O T O R   L O D G E',320,227,342);
  },{transparent:false,depthWrite:true});
  print(a,sign,0,.345,.049,1.562,.621);
  for(const s of [-1,1])for(const t of [-1,1])blob(a,.762*s,.345+.294*t,.053,.012,.012,.007,brass,true);
  if(on)for(const k of [-1,1])glow(a,k*.45,.383,.076,.406,'#b62d22').material.opacity=.22;
}
function blackwater(a,on){
  cyl(a,0,.047,0,.244,.094,navy,12,.94);
  cyl(a,0,.428,0,.195,.708,cream,12,.64);
  for(const j of [0,1])cyl(a,0,.24+j*.306,0,.185-j*.03,.154,wine,12,.92);
  box(a,0,.534,.154,.065,.122,.025,navy);
  cyl(a,0,.793,0,.214,.064,navy,12);
  cyl(a,0,.927,0,.135,.207,bulb(on,butter),12);
  for(let i=0;i<6;i++)cyl(a,.145*Math.cos(i*TAU/6),.927,.145*Math.sin(i*TAU/6),.009,.207,brass,6);
  cyl(a,0,1.066,0,.194,.094,wine,12,.17);
  blob(a,0,1.113,0,.034,.034,.034,brass);
  if(on){
    const lens=motile(a,0,.926,0);
    glow(lens,0,0,.146,.41,'#ffb355');
    a.userData.runTime=t=>{lens.rotation.y=TAU*t/6;};
  }
}
function timberline(a,on){
  cyl(a,0,.045,0,.239,.09,ink,12,.88);
  cyl(a,0,.703,-.149,.037,1.33,wood,9);
  rod(a,[0,1.35,-.151],[0,1.508,-.038],.036,wood);
  rod(a,[0,1.508,-.038],[0,1.508,.119],.036,wood);
  rod(a,[0,1.508,.119],[0,1.41,.119],.018,brass);
  ring(a,0,1.361,.119,.052,.012,brass,0);
  cyl(a,0,1.287,.097,.148,.083,'#2d6857',8,.32);
  cyl(a,0,1.096,.097,.102,.312,bulb(on,'#ffce76'),8,.76);
  cyl(a,0,.911,.097,.141,.068,ink,8);
  for(const k of [-1,1])rod(a,[.129*k,.903,.097],[.119*k,1.257,.097],.012,brass);
  ring(a,0,1.057,.097,.118,.008,brass);
  if(on)glow(a,0,1.085,.098,.53,'#ffac47');
}
function mirrorClock(a){
  const d=group(a,0,.62,0);
  cyl(d,0,0,0,.612,.072,navy,36,1,face);
  cyl(d,0,0,.037,.536,.008,'#586873',32,1,face);
  ring(d,0,0,.04,.583,.023,brass,0,0,0,40);
  ring(d,0,0,.045,.371,.006,'#dfca8c',0);
  for(let j=0;j<12;j++){
    const q=-j*TAU/12;
    box(d,-.464*Math.sin(q),.464*Math.cos(q),.044,j%3?.016:.049,j%3?.058:.094,.009,j%3?cream:butter,0,q);
  }
  const small=motile(d,0,0,.059),large=motile(d,0,0,.071);
  box(small,0,.116,0,.051,.367,.016,cream);
  box(large,0,.151,0,.025,.497,.012,lit(butter));
  blob(d,0,0,.086,.042,.042,.02,brass);
  a.userData.runTime=t=>{
    small.rotation.z=-TAU*(t%1080)/1080;large.rotation.z=-TAU*(t%90)/90;
  };
  a.userData.runTime(720);
}
function atrium(a){
  const x=group(a,0,1.302,0);
  rod(x,[-.52,0,0],[.52,0,0],.021,brass);
  for(const s of [-1,1])box(x,.47*s,0,0,.087,.101,.078,navy);
  const strings=[];
  for(let i=0;i<5;i++){
    const b=motile(x,(i-2)*.196,0,.034),len=[.37,.684,1.069,.83,.48][i];
    rod(b,[0,0,0],[0,-len,0],.004,brass,4);
    box(b,0,-len,0,.125,.125,.029,[jade,brass,coral,navy,maple][i],0,TAU/8);
    ring(b,0,-len,0,.103,.007,brass,0,0,0,16);
    strings.push(bake(b));
  }
  a.userData.runTime=t=>{for(let i=0;i<strings.length;i++)strings[i].rotation.z=.053*Math.sin(t*1.85+i*.71);};
}
function metro(a,on){
  soft(a,0,.405,0,1.55,.81,.104,navy);
  const plate=canvasMat(496,244,(c,w,h)=>{
    c.fillStyle=on?'#f6d892':'#858680';c.fillRect(0,0,w,h);
    c.fillStyle='#173348';c.fillRect(0,0,w,154);
    c.fillStyle=on?'#94e1d4':'#9fa6a4';c.beginPath();c.arc(78,77,57,0,TAU);c.fill();
    c.fillStyle='#143347';c.font='900 62px Bay,sans-serif';c.fillText('A1',37,98);
    c.fillStyle=on?'#fff5dc':'#acada1';c.font='900 88px Bay,sans-serif';c.fillText('METRO',160,108,304);
    c.strokeStyle='#193648';c.lineWidth=12;c.lineJoin='round';c.beginPath();c.moveTo(24,184);c.lineTo(206,184);
    c.lineTo(245,219);c.lineTo(472,219);c.stroke();
    for(const x of [47,128,202,252,338,429]){
      c.fillStyle=x===252?'#d5523c':'#193648';c.beginPath();c.arc(x,x<230?184:219,13,0,TAU);c.fill();
    }
  },{transparent:false,depthWrite:true});
  print(a,plate,0,.405,.054,1.46,.72);
}
export const restorations={
  neon:sundown,ferry:blackwater,nature:timberline,fold:mirrorClock,lift:atrium,rail:metro,
  mall(a){
    cyl(a,0,.194,0,.282,.388,jade,10,1.13);
    for(const y of [.057,.304,.393])cyl(a,0,y,0,.291+y*.085,.028,brass,10);
    plant(a,0,.26,0,.94,'#1e604f',true);
  }
};
