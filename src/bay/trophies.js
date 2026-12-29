import {group,soft,box,cyl,blob,rod,ring,lit,bake,canvasMat,print} from './kit.js';
import {wood,oak,maple,cream,pine,ink,brass,wine} from './props.js';
import {button,line,bodyText,title} from './interface.js';
import {preview} from './studio.js';
import {honors,honorState,hallState,chooseHonor} from './honors.js';

const steel='#728086',gold='#e8b555',dark='#26303b',ivory='#ffedbb',teal='#2e6764',red='#a44135';
const H=Math.PI/2;
function locomotive(p,c){
  box(p,0,.092,0,.361,.051,.198,red);
  cyl(p,.052,.183,0,.083,.237,teal,12,1,0,H);
  box(p,-.117,.198,0,.118,.206,.176,teal);
  box(p,-.117,.307,0,.151,.027,.194,gold);
  for(const s of [-1,1]){
    box(p,-.117,.244,.089*s,.062,.071,.014,c);
    for(const x of [-.112,0,.112]){
      cyl(p,x,.061,s*.099,.05,.047,dark,10,1,H);
      cyl(p,x,.061,s*.125,.027,.01,gold,8,1,H);
    }
  }
  cyl(p,.109,.289,0,.034,.112,ink,9,1.37);
  cyl(p,.109,.351,0,.051,.027,gold);
  cyl(p,.171,.186,0,.066,.033,ink,12,1,0,H);
  blob(p,.193,.186,0,.012,.037,.037,c);
}
function organ(p,c){
  for(let j=-3;j<=3;j++){
    const h=.186+.051*Math.abs(j),x=.051*j;
    cyl(p,x,h/2+.082,-.039,.022,h,j%2?gold:ivory,8,1.06);
    cyl(p,x,h+.082,-.039,.017,.005,dark,8);
    box(p,x,h+.041,-.018,.024,.017,.007,ink);
  }
  soft(p,0,.084,0,.391,.156,.17,wood);
  for(let i=-5;i<=5;i++)box(p,.031*i,.14,.094,.028,.016,.081,cream);
  for(const i of [-4,-3,-1,0,1,3,4])box(p,.031*i+.012,.156,.083,.013,.013,.05,dark);
  ring(p,0,.259,.026,.071,.008,c,0);
  rod(p,[-.006,.225,.029],[-.006,.304,.029],.008,brass);
  blob(p,-.022,.228,.028,.021,.018,.015,gold);
}
function toll(p,c){
  for(const x of [-.146,.146]){
    cyl(p,x,.167,0,.019,.32,dark,8);
    blob(p,x,.343,0,.028,.026,.028,gold);
  }
  rod(p,[-.163,.317,0],[.163,.317,0],.018,wood);
  cyl(p,0,.205,0,.108,.186,brass,16,.61);
  blob(p,0,.274,0,.07,.045,.07,gold);
  cyl(p,0,.113,0,.131,.043,gold,16,.84);
  ring(p,0,.165,0,.097,.009,wine);
  ring(p,0,.24,0,.075,.007,cream);
  blob(p,0,.069,0,.033,.036,.033,c);
}
function audit(p,c){
  for(let i=0;i<2;i++){
    const ledger=group(p,0,.039+i*.058,0,i?.126:-.21);
    for(const y of [-.026,.026])box(ledger,0,y,0,.327,.012,.184,i?pine:wine);
    box(ledger,0,0,0,.31,.042,.174,cream);
    box(ledger,-.141,0,0,.026,.052,.182,brass);
  }
  ring(p,-.066,.334,0,.068,.019,gold,0);
  rod(p,[-.04,.27,0],[.102,.128,0],.019,brass);
  for(const x of [.014,.049])rod(p,[x,.23-x,0],[x+.055,.285-x,0],.016,gold);
  soft(p,-.079,.208,.069,.096,.128,.023,c,0,-.24);
  blob(p,-.066,.255,.085,.013,.013,.006,dark);
}
function spider(p,c){
  blob(p,0,.234,-.019,.093,.113,.101,dark,true);
  blob(p,0,.148,.031,.069,.056,.079,wine,true);
  box(p,0,.239,.076,.071,.071,.02,c,0,Math.PI*.25);
  for(const s of [-1,1]){
    blob(p,s*.027,.156,.106,.013,.014,.01,lit(ivory),true);
    for(let i=0;i<4;i++){
      const z=-.116+i*.069,knot=[s*(.141+.014*(i%2)),.34-.042*i,z];
      rod(p,[s*.063,.213-.011*i,z*.48],knot,.012,gold,5);
      rod(p,knot,[s*(.106+.012*Math.min(i,3-i)),.001,z],.011,brass,5,.35);
    }
  }
}
function mirror(p,c){
  for(const s of [-1,1]){
    const glass=group(p,s*.081,.207,0,-s*.343);
    box(glass,0,0,0,.164,.337,.027,brass);
    box(glass,0,0,.015,.142,.304,.012,'#476376');
    rod(glass,[s*.063,.134,.023],[-s*.066,.038,.023],.007,c);
    rod(glass,[-s*.066,.038,.023],[s*.043,-.122,.023],.005,cream);
    cyl(glass,0,-.18,0,.012,.071,gold);
  }
  ring(p,0,.417,0,.038,.008,gold,0);
}
function wings(p,c){
  cyl(p,0,.192,0,.026,.384,brass,8,.63);
  ring(p,0,.384,0,.091,.013,c);
  box(p,0,.219,.027,.074,.074,.038,c,0,Math.PI/4);
  for(const s of [-1,1])for(let j=0;j<4;j++){
    const a=group(p,s*(.042+j*.035),.145+.042*j,-.014*j);
    const feather=blob(a,0,0,0,.029,.089+.007*j,.029,j%2?ivory:gold,true);
    feather.rotation.z=-.47*s;
  }
}
function signal(p,c){
  for(const s of [-1,1]){
    rod(p,[s*.097,.014,0],[s*.042,.34,0],.016,steel);
    rod(p,[s*.1,.012,-.1],[s*.1,.012,.1],.016,brass);
  }
  soft(p,0,.26,0,.142,.317,.094,dark);
  for(let j=0;j<3;j++){
    const y=.166+.092*j;
    cyl(p,0,y,.064,.046,.033,brass,12,1,H);
    cyl(p,0,y,.086,.035,.018,[c,lit('#f6b844'),lit('#ee6147')][j],12,1,H);
    box(p,0,y+.039,.072,.103,.01,.068,ink);
  }
}
const pieces=[locomotive,organ,toll,audit,spider,mirror,wings,signal];

export function trophyModel(parent,i,won=true,featured=false){
  const a=group(parent),c=honors[i].tint;
  cyl(a,0,.045,0,.203,.086,won?dark:wood,16,.906);
  ring(a,0,.019,0,.203,.009,won?brass:oak,Math.PI/2,0,0,16);
  cyl(a,0,.095,0,.178,.022,featured?lit('#ffe190'):won?brass:ink,16);
  if(won){
    const o=group(a,0,.105,0);pieces[i](o,lit(c));
    if(i===1||i===3||i===4||i===5)box(a,0,.121,-.05,.037,.032,.038,gold);
    if(featured){
      ring(a,0,.319,-.15,.217,.011,lit(c),0);
      for(const s of [-1,1])box(a,.175*s,.506,-.143,.049,.049,.02,lit('#ffe191'),0,Math.PI*.25);
    }
  }else ring(a,0,.111,0,.079,.009,steel);
  return a;
}

const has=(state,i)=>!!(state.mask&(1<<i));
function plaques(a,state){
  const plate=canvasMat(1536,64,(ctx,w,h)=>{
    ctx.fillStyle='#1a2935';ctx.fillRect(0,0,w,h);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='800 26px Bay, sans-serif';
    for(const [i,b] of honors.entries()){
      const ready=has(state,i);
      ctx.fillStyle=state.star===i?'#fee08f':ready?'#fcf6d4':'#a5afae';
      ctx.fillText(b.name.replace(/^The /,''),96+192*i,35,172);
      ctx.fillStyle=ready?b.tint:'#3e525b';
      ctx.fillRect(i*192+15,3,162,5);
    }
  },{transparent:false,depthWrite:true});
  print(a,plate,0,.862,.388,4.416,.175);
}
export function mountHall(g,w,stuff){
  const state=hallState(g),a=group(stuff.root,-12.32,.04,-3,H);
  box(a,0,.471,0,4.489,.918,.716,pine);
  box(a,0,.074,0,4.521,.114,.766,wood);
  box(a,0,.953,0,4.521,.052,.776,oak);
  box(a,0,.872,.372,4.466,.207,.028,brass);
  for(const j of [-1.69,-.556,.556,1.69]){
    box(a,j,.449,.364,1.032,.506,.017,teal);
    for(const s of [-1,1])box(a,j+s*.093,.525,.389,.09,.026,.042,maple);
  }
  plaques(a,state);
  for(const [i,b] of honors.entries()){
    const x=(i-3.5)*.552,z=-3-x;
    const ready=has(state,i),star=state.star===i;
    const model=trophyModel(a,i,ready,star);
    model.position.set(x,.978,0);
    const key='honors/'+i;
    w.focus(key,-12.22,1.282,z,b.name,()=>gallery(g,i,true),{r:2.96,owner:'trophy',size:.164,
      hitbox:{x:-12.285,y:1.263,z,w:.574,h:.622,d:.467},sub:()=>!ready?'Empty plinth':star?'Featured':'Inspect trophy'});
    stuff.hot.push(key);
  }
  a.name='Trophy cabinet';a.userData.mask=state.mask;a.userData.star=state.star;
  stuff.hall=bake(a);
}
export function gallery(g,i=0,physical=false){
  const s=g.s,state=physical?hallState(g):honorState(s.lv),b=honors[i],own=has(state,i);
  const visitor=physical&&g.net.guest,star=state.star===i;
  const back=physical?null:()=>g.report(1);
  const v=preview(g,b.name,{label:(i+1)+' / 8',focus:.326,range:1.181,pitch:.13,yaw:-.272,back});
  const p=v.panel;
  const o=trophyModel(null,i,true,star);
  v.set(bake(o));v.tag(own?star?'Featured':visitor?'On display':'Earned':'Preview');
  p.body.append(title(b.title),bodyText(own?(visitor?'From the homeowner’s collection.':'Defeated in Last Vacancy.'):
    (visitor?'This plinth is empty.':'Defeat '+b.name+' on a real trip to keep this trophy. Practice is always free.')));
  for(const [j,move] of b.moves.entries())p.body.append(line(move,b.hints[j]));
  if(own&&!visitor&&!g.net.guest&&s.home.additions.includes('trophy')){
    p.body.prepend(button(star?'Remove spotlight':'Feature at home',()=>{
      if(g.panel!==p||!chooseHonor(g,i))return;
      g.sound.play('clank');gallery(g,i,physical);
    }));
  }
  p.footer.append(button('Previous',()=>gallery(g,(i+7)%8,physical)),button('Next',()=>gallery(g,(i+1)%8,physical)),button('Done',()=>g.close(),'primary'));
}
