import * as T from 'three';
import {group,box,cyl,ring,shadow,bake,dispose,paint} from './kit.js';
import {clamp,clone,wrap,damp,money} from './math.js';
import {el,button,row,slider,tabs,title,line,bodyText} from './interface.js';
import {Person,faces,facePreset,builds,haircuts,dyes,skins,irises,slots,clothes,garment,displayGarment,outfitCopy,outfitSlots} from './people.js';
import {art,plant,cream,wood,pine,bone,brass} from './props.js';
import {finishes} from './catalogue.js';
import {shellPlan} from './plan.js';
import {survey,lampStyles} from './survey.js';

export function homePreview(h){
  const style=h.styles?.length?survey(shellPlan(h),h.styles).near(-3.5,3.4,.04)?.style||{}:{};
  return {wall:finishes.paint[style.paint||h.paint][1],floor:finishes.floor[style.floor||h.floor][1],lamp:lampStyles[style.light]||lampStyles.warm};
}

export function swatches(colors,current,fn,names=[]){
  const palette=row();palette.className='palette';
  colors.forEach((color,i)=>{
    const b=button('',()=>fn(i),'swatch'+(current===i?' picked':''),i===current?'check':'');
    b.style.setProperty('--swatch',color);b.setAttribute('aria-label',names[i]||'Colour '+(i+1));palette.append(b);
  });return palette;
}
export function choice(list,current,fn,style='grid'){
  const container=el('div',style);
  for(const [i,label] of list.entries())container.append(button(label,()=>fn(i),i===current?'selected':''));
  return container;
}
export function preview(g,name,opts={}){
  const panel=g.open(name,{className:'side studio',renderOnly:true,...opts});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.027,90);
  const hemi=new T.HemisphereLight(0xfff9ef,0xe1bfab,2.125),key=new T.DirectionalLight(0xffedcc,2.27),rim=new T.DirectionalLight(0xbde7ff,1.25);
  key.position.set(2.83,4.46,3.412);rim.position.set(-1.5,2.28,-2.2);scene.add(hemi,key,rim);
  const room=group(scene),stand=group(scene);
  let backdrop=null,lighting=null;
  scene.background=new T.Color('#496567');
  box(room,0,-.105,0,16,.1,13,'#b68b5c');
  for(let i=-11;i<12;i++)box(room,0,-.047,i*.388,16,.07,.384,paint('#b5885a',1+Math.sin(i)*.086));
  box(room,0,2.647,-3.33,16,5.566,.074,'#6e9894');
  box(room,0,.63,-3.272,13,1.289,.059,'#436764');
  for(let i=-16;i<=16;i++)box(room,i*.388,.636,-3.194,.03,1.272,.041,'#7ca190');
  box(room,0,1.273,-3.181,14,.078,.128,bone);box(room,0,.045,-3.148,14,.151,.177,bone);
  plant(room,-1.822,0,-1.729,1.572,cream,true);
  plant(room,1.891,0,-1.451,1.343,wood);
  if(!opts.bareWall)art(room,2.453,2.165,-3.203,1.872,1.244,0,0);
  if(!opts.plain){
    cyl(room,0,.014,0,1.047,.047,pine,44);
    ring(room,0,.047,0,.926,.013,brass,Math.PI/2,0,0,44);
    shadow(room,0,.07,1.448,.829,.064);stand.position.y=.061;
  }
  bake(room);
  const surface=el('div','preview-drag'),note=el('div','preview-note'),buttons=el('div','preview-buttons');
  surface.append(note,buttons);g.ui.panels.prepend(surface);
  let pitch=opts.pitch??.021,yaw=opts.yaw??-.263,focus=opts.focus??1.04,range=opts.range??3.931,currentRange=range,currentFocus=focus,currentX=0,currentZ=0,drag;
  const studio={panel,scene,camera,room,stand,note,buttons,surface,light:0,
    mode(i){
      studio.light=i;
      const evening=i===1||i===2&&(g.clock()%2160>1600||g.clock()%2160<525);
      hemi.color.set(evening?0xa6b7dd:0xfff9ef);hemi.intensity=evening?1.335:2.125;
      key.color.set(evening?0xffad62:0xffedcc);key.intensity=evening?1.72:2.27;
      rim.color.set(evening?0xeba568:0xbde7ff);rim.intensity=evening?.821:1.25;
      if(i===2){
        if(!backdrop){
          const decor=studio.decor=homePreview(g.s.home);
          lighting=decor.lamp;backdrop=group(scene);
          for(let j=-11;j<12;j++)box(backdrop,0,-.042,j*.388,16,.071,.384,paint(decor.floor,j%2?.938:1.037));
          box(backdrop,0,2.647,-3.276,16,5.567,.074,decor.wall);
          box(backdrop,0,.633,-3.239,14,1.29,.077,paint(decor.wall,.79));
          bake(backdrop);
        }
        key.color.set(lighting.color);key.intensity=(evening?1.935:1.14)*lighting.power;
        hemi.intensity=evening?.969:2.373;
      }
      if(backdrop)backdrop.visible=i===2;
    },
    set(model){
      const old=studio.model;
      if(old)dispose(old);
      stand.add(model);studio.model=model;
    },
    aim(y,d){focus=y;range=d;},
    face(on){studio.aim(on?1.664:.986,on?1.298:innerHeight<358?4.72:4.419);if(this.close!==on)pitch=on?.018:.046;this.close=on;},
    angle(a){yaw=a;},
    tag(text){note.textContent=text;}
  };
  // A native click can disappear after rotating a model. Give these
  // fixed controls the same release/cancel semantics as the game HUD.
  previewControls(surface);previewControls(panel.footer);previewControls(panel.header);
  surface.onpointerdown=e=>{
    if(e.target.closest('button'))return;surface.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  };
  surface.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const angle=yaw+(e.clientX-drag.x)*.014;
    yaw=opts.turnLimit?clamp(angle,-opts.turnLimit,opts.turnLimit):wrap(angle);
    pitch=clamp(pitch+(e.clientY-drag.y)*.004,-.159,opts.pitchLimit??1.09);
    drag.x=e.clientX;drag.y=e.clientY;
  };
  surface.onpointerup=surface.onpointercancel=surface.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null;};
  panel.render=dt=>{
    const area=surface.getBoundingClientRect();
    camera.aspect=innerWidth/innerHeight;
    camera.clearViewOffset();camera.setViewOffset(innerWidth,innerHeight,(innerWidth-area.width)*.5-area.x,(innerHeight-area.height)*.5-area.y,innerWidth,innerHeight);
    stand.rotation.y=yaw;studio.animate?.(dt,area);
    const follow=studio.follow?.();
    currentX=damp(currentX,follow?.x||0,12,dt);currentZ=damp(currentZ,follow?.z||0,12,dt);
    currentRange=damp(currentRange,range,14,dt);currentFocus=damp(currentFocus,follow?.y??focus,14,dt);
    const zoom=Math.max(1,innerHeight/Math.max(1,area.height),innerHeight/Math.max(1,area.width)*.82);
    const distance=studio.fit?.(area,pitch)??currentRange*zoom;
    camera.position.set(currentX,currentFocus+Math.sin(pitch)*distance,currentZ+Math.cos(pitch)*distance);
    camera.lookAt(currentX,currentFocus,currentZ);camera.updateProjectionMatrix();
    g.renderer.render(scene,camera);
  };
  panel.cleanup=()=>{dispose(scene);opts.cleanup?.();};
  studio.tag('Drag to rotate');return studio;
}
export function previewControls(surface){
  let press=null;
  surface.addEventListener('touchstart',e=>{
    if(e.cancelable&&e.target.closest('button'))e.preventDefault();
  },{passive:false});
  surface.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||!e.isPrimary)return;
    const b=e.target.closest('button');
    press=b?{b,id:e.pointerId,x:e.clientX,y:e.clientY}:null;
  });
  const moved=e=>Math.hypot(e.clientX-press.x,e.clientY-press.y)>13;
  surface.addEventListener('pointermove',e=>{
    if(press?.id===e.pointerId&&moved(e))press=null;
  });
  surface.addEventListener('pointerup',e=>{
    if(press?.id!==e.pointerId)return;
    const b=press.b,fire=!moved(e)&&b.isConnected&&e.target.closest('button')===b;
    press=null;
    if(fire)b.click();
  });
  for(const name of ['pointercancel','lostpointercapture'])surface.addEventListener(name,e=>{
    if(press?.id===e.pointerId)press=null;
  });
  surface.addEventListener('click',e=>{
    if(e.detail>0&&e.pointerType==='touch'){e.preventDefault();e.stopImmediatePropagation();}
  },true);
}

export function installIdentity(g){
  g.mirror=(settings={})=>{
    const fitting=!!settings.store;
    const temp={body:clone(g.s.body),clothes:outfitCopy(g.s.clothes)};
    const outfits=g.s.outfits.slice(0,outfitSlots).map(o=>o&&outfitCopy(o));
    let active=settings.tab??(fitting?2:0),zoomed=active<2,slot=settings.slot||'top',picked=settings.item||null,model,keptScroll=0;
    let before=false,isolate=false;
    const v=preview(g,fitting?'Fitting room':'Mirror',{label:fitting?money(g.s.cash):g.s.name});
    const p=v.panel;
    if(picked){
      slot=garment[picked].slot;temp.clothes[slot]=picked;
      zoomed=['face','shoes','wrist'].includes(slot);
    }
    const categories=['Face','Hair','Clothes','Outfits'];
    const lights=['Daylight','Evening','My home'];
    const light=button(lights[0],()=>{
      v.mode((v.light+1)%3);light.textContent=light.title=lights[v.light];
    },'studio-light');
    v.surface.classList.add('fitting');v.surface.append(light);
    function view(){
      const detail=active===2&&['wrist','shoes'].includes(slot)&&temp.clothes[slot];
      v.face(zoomed&&!(detail&&before&&!g.s.clothes[slot]));
      v.buttons.replaceChildren(button(zoomed?'Full length':detail?'Detail':'Face',()=>{zoomed=!zoomed;view();renderModel();},'','view'));
      if(active===2&&slot==='top'&&temp.clothes.outer&&!before)v.buttons.append(button(isolate?'With coat':'Top only',()=>{
        isolate=!isolate;view();renderModel();
      },isolate?'selected':''));
      v.buttons.append(button(before?'After':'Before',()=>{before=!before;view();render(true);},before?'selected':''));
    }
    function renderModel(){
      const current=before?g.s:temp;
      const look=outfitCopy(current.clothes);
      if(!before&&isolate&&active===2&&slot==='top')look.outer='';
      const selected=garment[look[slot]];
      if(zoomed&&active===2&&selected&&(slot==='wrist'||slot==='shoes')){
        const a=group(null),piece=displayGarment(a,selected);
        if(slot==='wrist'){piece.rotation.set(.26,-Math.PI/2,0);piece.position.y=.199;v.aim(.256,.427);}
        else {piece.rotation.x=.349;piece.position.y=.078;v.aim(.206,1.303);}
        v.animate=null;v.set(a);
      }else{
        model=new Person(null,current.body,look,'town',{editableFace:!before&&active<2});v.set(model.root);
        v.animate=()=>model.animate({free:true,t:g.elapsed+Math.sin(performance.now()/1200)*.25});
      }
      v.tag(before?'Current look':picked&&garment[picked]?garment[picked].name+(!g.s.closet.includes(picked)?' · '+money(garment[picked].price):''):'Drag to rotate');
    }
    function apply(){
      for(const k of Object.keys(slots)){
        const val=temp.clothes[k];
        if(val&&!g.s.closet.includes(val))return g.tell('Buy '+garment[val].name+' first');
      }
      if(g.panel!==p||before)return;
      if(!fitting)g.s.body=temp.body;
      g.s.clothes=outfitCopy(temp.clothes);g.s.outfits=outfits;
      g.close();g.makePlayer();g.save();g.net.announce();g.tell('Look saved');g.sound.play('button');
    }
    function shape(key,value){
      temp.body[key]=value;
      if(!model?.adjustFace(key,value))renderModel();
    }
    function selectBody(k,value){before=false;temp.body[k]=value;render(true);}
    function saveOutfit(i){
      if(Object.values(temp.clothes).some(x=>x&&!g.s.closet.includes(x)))return g.tell('Buy the previewed garment first');
      outfits[i]=outfitCopy(temp.clothes);render(true);
    }
    function clearPreview(){
      // Only one unowned piece is previewed, so the counter can never charge
      // for the wrong item or quietly purchase a previous selection.
      for(const key of Object.keys(slots)){
        const old=temp.clothes[key];if(old&&!g.s.closet.includes(old))temp.clothes[key]=g.s.clothes[key];
      }
      picked=null;before=isolate=false;
    }
    function tryOn(item){
      clearPreview();
      temp.clothes[slot]=item?.id||'';picked=item?.id||null;zoomed=!!item&&['face','shoes','wrist'].includes(slot);render(true);
    }
    function render(keep=false){
      const b=temp.body;keptScroll=keep?p.body.scrollTop:0;
      p.body.replaceChildren();p.footer.replaceChildren();
      view();renderModel();
      p.body.append(tabs(fitting?['Clothes','Outfits']:categories,active-(fitting?2:0),i=>{clearPreview();active=i+(fitting?2:0);zoomed=active<2;render();}));
      if(active===0){
        p.body.append(choice(faces,b.preset,i=>{Object.assign(b,facePreset(i));render(true);},'choices'),
          title('Skin'),swatches(skins,b.skin,i=>selectBody('skin',i)),title('Eyes'),swatches(irises,b.eyes,i=>selectBody('eyes',i)),
          slider('Jaw width',b.jaw,.78,1.22,.02,x=>shape('jaw',x)),
          slider('Nose bridge',b.nose,.7,1.3,.025,x=>shape('nose',x)),
          line('Freckles','',()=>selectBody('freckles',!b.freckles),b.freckles?'On':'Off'),
          title('Build'),choice(builds,b.build,i=>{zoomed=false;view();selectBody('build',i);},'choices'));
      }else if(active===1){
        p.body.append(choice(haircuts,b.hair,i=>selectBody('hair',i),'choices'),title('Hair colour'),swatches(dyes,b.dye,i=>selectBody('dye',i)),
          slider('Brows',b.brow,.6,1.4,.05,x=>shape('brow',x)),title('Facial hair'),choice(['Clean','Moustache','Beard'],b.beard,i=>selectBody('beard',i),'choices'));
      }else if(active===2){
        const list=Object.keys(slots);
        p.body.append(tabs(Object.values(slots),list.indexOf(slot),i=>{clearPreview();slot=list[i];zoomed=false;render();}));
        const items=clothes.filter(x=>x.slot===slot&&(fitting||g.s.closet.includes(x.id)));
        // A physical hanger or display goes first so the item and the price
        // are in view right away. Keep row order stable while trying clothes.
        const featured=items.find(item=>item.id===settings.item);
        const remove=['face','outer','wrist'].includes(slot)?line('None','',()=>tryOn(null),!temp.clothes[slot]?'Wearing':'Remove'):null;
        if(remove&&!featured)p.body.append(remove);
        for(const item of featured?[featured,...items.filter(x=>x!==featured)]:items){
          const owned=g.s.closet.includes(item.id),worn=temp.clothes[slot]===item.id;
          const l=line(item.name,'',()=>tryOn(item),worn&&!owned?'Try · '+money(item.price):worn?'Wearing':owned?'Owned':money(item.price),worn?'selected':'');
          l.prepend(el('i','fabric'));l.firstChild.style.background=item.color;
          p.body.append(l);
          if(item===featured&&remove)p.body.append(remove);
        }
        if(!items.length&&!fitting)p.body.append(bodyText('Look for these at West End Outfitters.'));
      }else{
        for(let i=0;i<outfitSlots;i++){
          const outfit=outfits[i];
          p.body.append(title('Outfit '+(i+1)));
          if(outfit)p.body.append(line(garment[outfit.outer||outfit.top]?.name,garment[outfit.bottom]?.name+' · '+garment[outfit.shoes]?.name,()=>{
            temp.clothes=outfitCopy(outfit);clearPreview();render(true);
          },'Wear'));
          p.body.append(button(outfit?'Replace with this look':'Save this look',()=>saveOutfit(i),outfit?'':'selected'));
        }
      }
      const unpaid=garment[picked]&&!g.s.closet.includes(picked);
      p.footer.append(button('Cancel',()=>g.close()));
      if(before)p.footer.append(button('Show preview',()=>{before=false;render(true);},'primary'));
      else if(unpaid){
        const item=garment[picked];
        const purchase=button('Buy '+money(item.price),()=>{
          if(g.panel!==p||before||g.s.closet.includes(item.id)||picked!==item.id||item.slot!==slot||temp.clothes[slot]!==item.id)return;
          if(!g.spend(item.price,item.name))return;
          g.s.closet.push(item.id);g.save();p.header.querySelector('.badge').textContent=money(g.s.cash);g.tell(item.name+' added to wardrobe');isolate=false;render(true);
        },'primary','bag');
        purchase.setAttribute('aria-label','Buy '+money(item.price)+' · '+item.name);
        if(g.s.cash<item.price){purchase.textContent='Need '+money(item.price-g.s.cash)+' more';purchase.disabled=true;}
        p.footer.append(purchase);
      }else p.footer.append(button('Apply',apply,'primary','check'));
      if(before)for(const button of p.body.querySelectorAll('button,input'))button.disabled=true;
      p.body.scrollTop=keptScroll;
    }
    render();
  };
}
