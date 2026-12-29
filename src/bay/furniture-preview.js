import {product,boxSize} from './catalogue.js';
import {preview} from './studio.js';
import {button,row} from './interface.js';
import {bake,box,group,mat,paint} from './kit.js';
import {furniture} from './furniture.js';

export function viewButtons(v,fn){
  const buttons=['Daylight','Evening','My home'].map((label,i)=>button(label,()=>{
    v.mode(i);buttons.forEach((b,j)=>b.classList.toggle('selected',j===i));fn?.();
  },i===0?'selected':''));
  v.buttons.append(...buttons);
}

// Bound the whole turntable, so rotating a wide piece never pumps the
// camera. Account for perspective, the lighting buttons and the phone's
// side panel. The studio shifts a full-height 34 degree camera into view.
export function turntableRange(w,h,d,width,height,screenHeight,pitch){
  const radius=Math.hypot(w,d)*.5,half=h*.5;
  const c=Math.cos(pitch),s=Math.sin(pitch);
  const f=screenHeight/Math.tan(17*Math.PI/180);
  const sx=f/Math.max(64,width-26),sy=f/Math.max(64,height-110);
  return Math.max(.67,
    Math.abs(s)*half+radius*Math.hypot(sx,c),
    Math.abs(s+c*sy)*half+Math.abs(c-s*sy)*radius,
    Math.abs(s-c*sy)*half+Math.abs(c+s*sy)*radius);
}

export function displayHeight(prod){
  return prod.type==='wall'?1.575-prod.h*.5:prod.type==='small'?product.table.h:0;
}

// Wall art shares a plane with its backing even at oblique angles. Before
// leaves the backing and the room in view, just as an empty table remains
// when comparing a small ornament. The installed piece alone is toggled.
function wallSample(v,d){
  const root=group(v.scene),z=-d*.5-.017;
  const upper=box(root,0,3.198,z-.035,16,4.525,.07,'#80a198');
  const lower=box(root,0,.47,z-.025,16,.94,.07,'#536d66');
  const trim=group(root);
  box(trim,0,.949,z+.023,16,.064,.057,'#dac7a0');
  box(trim,0,.057,z+.031,16,.114,.081,'#dcc8a3');
  for(let i=-18;i<=18;i++)box(trim,i*.476,.491,z+.017,.012,.854,.014,'#a89678');
  bake(trim);
  let seen=0;
  return ()=>{
    root.rotation.y=v.stand.rotation.y;
    if(v.light===seen)return;
    seen=v.light;
    const home=seen===2&&v.decor;
    upper.material=mat(home?home.wall:'#80a198');
    lower.material=mat(home?paint(home.wall,.79):'#536d66');
  };
}

// Preview the exact stored object, including fitted equipment and residents.
// Keep the turntable and light state while inspecting a fitting's switch.
export function furniturePreview(g,record,back,label,name){
  const {kind}=record,prod=product[kind],{w,h,d}=boxSize(record);
  const base=displayHeight(prod),wall=prod.type==='wall';
  const v=preview(g,name||prod.name,{label,back,focus:base+h*.5,
    pitch:wall?.037:prod.type==='rug'?.89:prod.type==='small'?.28:.165,
    bareWall:wall,turnLimit:wall?1.124:0,pitchLimit:wall?.523:1.09,plain:true,className:'side studio showroom'});
  v.stand.position.y=base;
  if(prod.type==='small')bake(furniture(v.scene,'table'));
  const wallView=wall?wallSample(v,d):null;
  v.fit=(area,pitch)=>turntableRange(w,h,d,area.width,area.height,innerHeight,pitch);
  v.tag((wall?'Wall · ':'')+w.toFixed(2)+' × '+(wall?h:d).toFixed(2)+' m');viewButtons(v);
  let on=record.on!==false,swim,clock=g.elapsed;
  function draw(){
    const model=furniture(null,kind,0,0,0,0,on,g.s.home,record);
    if(kind==='cabinet')g.homeScreen?.(null,record,model);
    v.set(bake(model));
    if(kind==='tank')swim=g.previewTank?.(model,record);
  }
  draw();
  v.animate=dt=>{
    wallView?.();
    if(!v.stand.visible)return;
    swim?.animate(clock+=dt);
    v.model.userData.runTime?.(g.clock());
  };
  const compare=button('Before',()=>{
    v.stand.visible=!v.stand.visible;
    compare.textContent=compare.title=v.stand.visible?'Before':'After';
    compare.classList.toggle('selected',!v.stand.visible);
    if(light)light.disabled=!v.stand.visible;
  });
  const light=prod.category==='Lighting'?button(on?'Switch off':'Switch on',()=>{
    on=!on;light.title=light.textContent=on?'Switch off':'Switch on';draw();
  }):null;
  v.panel.body.append(row(compare,light));
  return v;
}
