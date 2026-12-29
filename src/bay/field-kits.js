import {group,bake,box,soft,cyl,ring,blob,lit,glow,v3} from './kit.js';
import {gunArt} from './weapon-shapes.js';
import {range,damp} from './math.js';
import {loanKey} from './field-lockers.js';

const shell='#263442',trim='#a7ac9f',gold='#ecc27b',teal='#68f4dc',violet='#d692ff';
const leverColors=['#71dbff','#ffc969','#ef94b2'];

function locker(root,i){
  soft(root,0,.114,0,1.245,.211,.624,shell);
  box(root,0,.223,0,1.095,.013,.467,'#0c1a25');
  for(const x of [-.502,.502])box(root,x,.115,0,.083,.235,.636,trim);
  const lid=group(root,0,.231,-.283);
  soft(lid,0,0,.284,1.242,.073,.612,'#344e59');
  box(lid,0,.039,.286,.559,.014,.316,shell);
  for(const [idx,color] of leverColors.entries()){
    const x=.157*(idx-1);
    cyl(lid,x,.045,.294,.051,.019,lit(color),10);
    cyl(lid,x,.057,.294,.028,.017,shell,10);
  }
  for(const x of [-.502,.502])box(lid,x,.01,.289,.083,.098,.637,trim);
  bake(lid);lid.userData.mobile=true;i.lid=lid;i.lights=[];
  for(const x of [-.156,0,.156]){
    box(root,x,.109,.316,.122,.053,.01,lit('#c66b44'));
    const led=box(root,x,.109,.327,.122,.053,.01,lit(teal));
    led.userData.mobile=true;i.lights.push(led);
  }
  glow(root,0,.34,0,1.25,'#35dadd');
  ring(root,0,.024,0,.78,.013,lit('#59d7da'));
  i.open=0;
}
function radio(root,i){
  soft(root,0,.159,0,.66,.295,.403,'#536256');
  for(const x of [-.239,.239])box(root,x,.164,0,.028,.312,.411,shell);
  const front=group(root);
  for(let k=0;k<6;k++)box(front,-.166+k*.035,.139,.213,.018,.155,.012,shell);
  for(const x of [.107,.195])cyl(front,x,.135,.217,.037,.042,gold,10,1,Math.PI/2);
  box(front,0,.256,.217,.412,.031,.017,lit(teal));
  cyl(front,-.279,.583,-.094,.014,.655,trim,6);
  blob(front,-.279,.918,-.094,.036,.036,.036,lit(gold));
  for(let k=0;k<=i.questIndex;k++)box(front,-.139+k*.077,.317,.019,.042,.037,.133,lit('#fff2b7'));
  glow(front,-.279,.918,-.094,.602,'#ffc951');
  ring(front,0,.025,0,.544,.019,lit(teal));
  i.radio=front;
}
function pact(root,i){
  cyl(root,0,.063,0,.433,.112,shell,8,.95);
  for(let q=0;q<3;q++)ring(root,0,.126,0,.25+.064*q,.008,lit(violet),Math.PI/2,0,0,8);
  const gem=group(root,0,.518,0);
  for(let q=0;q<3;q++){
    const arm=group(gem,0,0,0,Math.PI*2*q/3);
    blob(arm,0,0,.113,.081,.173,.061,lit(q?'#c287f1':'#fff4e9'),true);
    ring(arm,0,0,0,.264,.013,gold,0);
  }
  glow(gem,0,0,0,1.46,'#cc69ff');i.gem=bake(gem);gem.userData.mobile=true;
}
export function mountKits(site){
  for(const i of site.kits){
    const {x,y,z}=i.pos;
    const root=group(site.root,x,y,z,Math.atan2(i.forward.x,i.forward.z));
    if(i.type==='locker')locker(root,i);
    else if(i.type==='curse')pact(root,i);
    else radio(root,i);
    i.model=bake(root);
    const hx=i.type==='locker'?.56:.28,hz=i.type==='locker'?.285:.24;
    // A walkable low base carries the feet. Leave aerials and projected
    // displays out of the path graph, as with the existing supply cases.
    const box={enabled:true,roomId:i.roomId,position:v3(x,y+.085,z),half:v3(hx,.12,hz),
      quaternion:root.quaternion.clone(),min:v3(x-hx,y-.035,z-hz),max:v3(x+hx,y+.205,z+hz)};
    i.colliders=[box];site.n.colliders.push(box);
  }
}
export function animateKits(site,dt,time,p){
  for(const i of site.kits){
    const drawn=site.n.rooms[i.roomId]?.opened&&range(p,i.pos)<48;
    i.model.visible=drawn;
    if(!drawn)continue;
    if(i.gem){i.gem.rotation.y=time*.91;i.gem.position.y=.516+.046*Math.sin(time*2.2);}
    if(!i.lid)continue;
    const open=i.wires===7;
    i.lights.forEach((light,k)=>light.visible=!!(i.wires&(1<<k)));
    i.open=damp(i.open,open?1:0,8,dt);
    i.lid.rotation.x=i.open*-1.779;
    if(!open)continue;
    if(!i.gun){
      const gun=gunArt(loanKey(i));
      gun.scale.setScalar(.81);gun.rotation.y=Math.PI/2;
      gun.position.x=gun.userData.barrel*.221;
      i.model.add(gun);i.gun=gun;
    }
    i.gun.visible=!site.run.local.t.borrowed?.includes(i.id)&&i.open>.48;
    i.gun.position.y=.231+.313*i.open+.016*Math.sin(time*2);
  }
}
