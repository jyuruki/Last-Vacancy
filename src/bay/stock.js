import {ShelfStock,packageShape} from './stock-motion.js';
import {box,group,bake} from './kit.js';
import {crate,wine,pine,brass,cream,ink} from './props.js';
import {success,fail} from './net.js';
import {action} from './interface.js';
import {damp,dist} from './math.js';

const bands={pistol:'#517e85',rifle:'#a36431',shell:wine,cell:'#006888',heavy:'#6c514d',grenade:pine,vest:ink,aid:wine};
export function supplyCarton(parent,sku,size=.78){
  const a=crate(parent,0,0,0,size,false),color=bands[sku]||pine;
  box(a,.14,.486,0,.195,.016,.536,color);
  for(const side of [-1,1]){
    box(a,.14,.25,side*.271,.195,.46,.012,color);
    if(sku==='aid'){
      box(a,.14,.268,side*.282,.134,.049,.012,cream);
      box(a,.14,.268,side*.282,.049,.134,.012,cream);
    }else if(sku==='vest'||sku==='grenade'){
      box(a,.14,.272,side*.282,.13,.112,.012,cream);
      box(a,.14,.272,side*.294,.082,.065,.012,color);
    }else{
      const n=sku==='shell'?2:3;
      for(let j=0;j<n;j++){
        const x=.14+(j-(n-1)/2)*.051;
        box(a,x,.264,side*.282,.028,.121,.011,cream);
        box(a,x,.197,side*.282,.032,.019,.011,brass);
      }
    }
    box(a,-.172,.228,side*.27,.181,.14,.012,cream);
    for(let j=0;j<5;j++)box(a,-.229+j*.026,.228,side*.282,j%2?.021:.009,.079,.012,ink);
  }
  return a;
}

export function openDisplay(g,w,p,counter,base){
  const stock=w.stock=new ShelfStock(counter,base,b=>w.nearby(b.x,b.z,.341),(b,what)=>{
    if(g.world!==w||dist(g.p,b)>8)return;
    g.sound.play(what==='land'?'thud':'drawer',what==='land'?.721:.467);
  });
  const exhibits=[];
  function draw({b,root,hot},dt){
    const u=hot.hitbox;
    for(const key of ['x','y','z'])u[key]=hot[key]=g.net.guest&&b.loose?damp(hot[key],b[key],26,dt):b[key];
    root.position.set(hot.x,hot.y,hot.z);
    root.rotation.set(b.rock,b.yaw,0,'YXZ');
    w.hot.relocate(hot,hot.r);
  }
  let displayed=false;
  stock.render=dt=>{
    if(!displayed&&!stock.active)return;
    for(const o of exhibits)if(o.b.loose||o.hot.x!==o.b.x||o.hot.y!==o.b.y||o.hot.z!==o.b.z||o.root.rotation.y)draw(o,dt);
    displayed=stock.active;
  };
  return (x,z,item,hot)=>{
    const b=stock.add(x,z);
    const root=group(w.dynamic);
    supplyCarton(root,item.sku).position.y=-packageShape.h/2;
    bake(root);
    hot.stock=b.i;hot.cone=.119;hot.hitbox={...packageShape};
    const o={b,root,hot};
    exhibits.push(o);draw(o,1);
    w.update.push(()=>{root.visible=p.visible;});
  };
}

export function installShelfStock(g){
  const town=()=>g.travel.spaces.get('town');
  const focus=()=>!g.activity&&!g.seated&&g.world.id==='town'&&g.focus?.stock!==undefined;
  g.net.handle('nudge',(actor,data)=>{
    const w=town(),stock=w?.stock,box=stock?.boxes[data.i];
    if(!Number.isInteger(data.i)||!box||actor.space!=='town'||actor.seat||actor.held||
       w.sight({...actor,y:actor.y+1.59},box,.006)<.982)return fail('Step closer to the package');
    if(!stock.kick(box,actor,true))return fail('Wait for the package to settle');
    return success();
  });
  g.net.channel('boxes',{
    write:()=>town()?.stock?.snapshot()??null,
    read:frame=>town()?.stock?.receive(frame)
  });
  g.systems.push({
    tick(dt){
      const w=town(),stock=w?.stock;
      if(!stock)return;
      if(!g.net.guest){
        if(w===g.world&&!g.panel&&!g.seated&&!g.activity)stock.touch(g.p);
        for(const actor of g.net.actors.values())if(actor.space==='town'&&!actor.held)stock.touch(actor);
        stock.step(dt);
      }
      stock.render(dt);
    },
    hud(base){if(focus())base.items.push(action('main','Nudge','use'));},
    action(key){
      if(key!=='main'||!focus()||g.world.target(g.p,g.focus)!==g.focus)return;
      g.p.reach=.36;
      g.net.request('nudge',{i:g.focus.stock},()=>g.sound.vibrate(11));
    }
  });
}
