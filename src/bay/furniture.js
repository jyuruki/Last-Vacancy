import {group,box,cyl,rod,soft,ring,blob,lit,glass,shadow,bake,paint,label,glow} from './kit.js';
import {table,seat,plant,lamp,art,books,shelf,rug,wood,oak,maple,pine,ink,cream,brass,wine} from './props.js';
import {product} from './catalogue.js';
import {tankShape,tankFor,themes} from './fish-data.js';
export function furniture(parent,kind,x=0,y=0,z=0,rot=0,on=true,home=null,item=null){
  const a=group(parent,x,y,z,rot),spec=product[kind];
  if(!spec)throw Error('Unknown product '+kind);
  const {w,h,d}=spec;
  switch(kind){
    case 'chair':case 'vintage':seat(a,0,0,0,'chair',kind==='vintage'?'#82618a':'#c57b39');break;
    case 'sofa':seat(a,0,0,0,'sofa','#398183');break;
    case 'table':case 'desk':table(a,0,0,w,d,h,kind==='desk'?wood:oak);break;
    case 'fern':case 'succulent':case 'mall':plant(a,0,0,0,h,kind==='fern'?'#bf6044':cream,kind==='mall');break;
    case 'bookcase':case 'estate':shelf(a,0,0,w,h);break;
    case 'print':art(a,0,h/2,0,w-.11,h-.11,0,1);break;
    case 'lamp':case 'beacon':case 'ferry':case 'nature':lamp(a,0,0,0,h,kind==='ferry'?wine:brass,on,kind!=='lamp');break;
    case 'rug':case 'quilt':rug(a,0,0,w,d,kind==='rug'?wine:pine);break;
    case 'records':
      box(a,0,.451,0,1.36,.823,.51,wood);box(a,0,h-.04,0,1.423,.08,.58,oak);
      for(let i=0;i<24;i++)box(a,-.581+i*.051,.408,.249,.046,.632,.097,[pine,cream,ink,wine,brass][i%5]);
      for(let i=0;i<3;i++)box(a,-.308+i*.308,.431,.274,.035,.784,.071,oak);break;
    case 'radio':
      soft(a,0,.118,0,w,h,d,pine);cyl(a,-.063,.124,.106,.073,.014,brass,12,1,Math.PI/2);
      for(let i=0;i<4;i++)box(a,-.066,.091+i*.022,.117,.126,.006,.008,ink);
      cyl(a,.076,.123,.103,.043,.024,cream,10,1,Math.PI/2);break;
    case 'vase':cyl(a,0,.146,0,.107,.292,wine,10,1.14);cyl(a,0,.35,0,.123,.12,oak,10,.49);ring(a,0,.41,0,.061,.012,brass);break;
    case 'tank':{
      const tank=tankFor(home,item||{}),r=tankShape(tank),decor=group(a),bright=tank.light!==false;
      const {frame,back,sand,weed}=themes[tank.theme]||themes[0];
      decor.scale.set(r.x,r.y,r.z);
      box(decor,0,.362,0,w,.724,d,frame);
      for(const s of [-1,1]){
        box(decor,s*.436,.365,.402,.843,.577,.017,oak);
        box(decor,s*.097,.454,.415,.106,.023,.024,brass);
        for(const t of [-1,1])box(decor,s*(w/2-.026),1.091,t*(d/2-.025),.045,.749,.045,frame);
      }
      box(decor,0,h-.029,0,w,.058,d,frame);box(decor,0,.744,0,w,.058,d,frame);
      box(decor,0,.786,0,w-.069,.044,d-.058,sand);
      box(decor,0,1.421,0,w-.054,.016,d-.079,bright?lit('#bcfaff'):frame);
      box(decor,0,1.108,0,w-.04,.654,d-.031,glass(bright?'#5ac8d1':'#17516c'));
      box(decor,0,1.091,-d*.48,w-.05,.677,.027,bright?lit(back):back);
      for(let i=0;i<18;i++){
        const x=-.812+.096*i,z=Math.sin(i*12)*.253;
        blob(decor,x,.811,z,.057,.014+.012*(i%3),.065,i%2?maple:cream,true);
        const clump=tank.layout===1?i===1||i===16:tank.layout===2?i>6&&i<11:i%6===2;
        if(!clump)continue;
        blob(decor,x,.84,-.246,.131,.11,.129,themeRock(tank.theme),true);
        for(let j=-2;j<=2;j++){
          const len=.096+.116*(1+Math.sin(i*24+j*.684));
          const blade=blob(decor,x+j*.031,.855+len*.55,-.289+Math.sin(i*11+j*7)*.038,.021,len*.683,.016,paint(weed,1+j*.131),true);
          blade.rotation.z=-.126*j;
        }
      }
      shadow(decor,0,0,w*1.35,d*1.4);
      return a;
    }
    case 'cabinet':
      box(a,0,.462,0,.92,.924,.714,pine);box(a,0,1.322,-.012,.935,.762,.821,ink);
      box(a,0,1.319,.399,.828,.466,.016,lit('#2e6275'));box(a,0,.905,.253,w,.117,.476,brass);
      box(a,0,1.746,.01,1.023,.297,.73,wine);label(a,'PIXEL TIDE',0,1.75,.381,.914,.201,cream);
      cyl(a,-.29,1.011,.439,.022,.191,ink);blob(a,-.29,1.101,.439,.056,.056,.056,wine);
      for(let i=0;i<3;i++)cyl(a,.071+i*.123,.979,.436,.043,.038,[wine,pine,ink][i]);break;
    case 'bear':
      for(const s of [-1,1]){
        blob(a,.122*s,.422,0,.07,.069,.043,oak);blob(a,.124*s,.085,.086,.066,.067,.083,oak);
      }
      blob(a,0,.189,0,.145,.171,.129,oak);blob(a,0,.346,0,.163,.141,.14,oak);
      for(const s of [-1,1])blob(a,s*.066,.365,.125,.016,.016,.018,ink);
      blob(a,0,.312,.136,.063,.045,.036,cream);blob(a,0,.338,.167,.024,.013,.014,ink);break;
    case 'cup':cyl(a,0,.04,0,.125,.08,wood);cyl(a,0,.188,0,.039,.252,brass,10);blob(a,0,.313,0,.077,.077,.077,'#ffe081');break;
    case 'ship':soft(a,0,.076,0,.551,.142,.247,wine);box(a,0,.189,0,.287,.161,.196,cream);cyl(a,-.107,.291,0,.034,.1,ink);break;
    case 'shell':for(let i=-3;i<=3;i++)blob(a,i*.031,.134,0,.039,.141,.06,paint('#ecab93',1+i*.058)).rotation.z=-i*.262;break;
    default:
      box(a,0,h/2,0,w,h,.093,ink);box(a,0,h/2,.055,w-.052,h-.046,.025,'#274453');
      label(a,({rail:'A1   METRO',neon:'SUNDOWN',fold:'XII  •  VI',lift:'VERTIGO'})[kind]||spec.name,0,h/2,.08,w*.965,h*.55,on?'#ffd479':'#7e8188');
      if(on)glow(a,0,h/2,.1,w*.44,'#ef765d');
  }
  if(!['wall','rug'].includes(spec.type))shadow(a,0,0,w*1.35,d*1.4);
  return a;
}
function themeRock(theme){return ['#486361','#804457','#406595'][theme]||ink;}
