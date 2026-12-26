import * as T from 'three';
import {group,box,cyl,rod,soft,blob,ring,shadow,bake,dispose,paint,glow,lit} from './kit.js';
import {clamp,clone,mix,esc,wrap,damp,money} from './math.js';
import {el,button,row,grid,icon,slider,tabs,title,line,bodyText} from './interface.js';
import {Person,faces,presets,facePreset,builds,haircuts,dyes,skins,irises,slots,clothes,garment} from './people.js';
import {art,plant,cream,wood,oak,pine,bone,maple,brass} from './props.js';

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
  scene.background=new T.Color('#496567');
  box(room,0,-.105,0,16,.1,13,'#b68b5c');
  for(let i=-11;i<12;i++)box(room,0,-.047,i*.388,16,.07,.384,paint('#b5885a',1+Math.sin(i)*.086));
  box(room,0,2.647,-3.33,16,5.566,.074,'#6e9894');
  box(room,0,.63,-3.272,13,1.289,.059,'#436764');
  for(let i=-16;i<=16;i++)box(room,i*.388,.636,-3.194,.03,1.272,.041,'#7ca190');
  box(room,0,1.273,-3.181,14,.078,.128,bone);box(room,0,.045,-3.148,14,.151,.177,bone);
  plant(room,-1.822,0,-1.729,1.572,cream,true);
  plant(room,1.891,0,-1.451,1.343,wood);
  art(room,2.453,2.165,-3.203,1.872,1.244,0,0);
  if(!opts.plain){
    cyl(room,0,.014,0,1.047,.047,pine,44);
    ring(room,0,.047,0,.926,.013,brass,Math.PI/2,0,0,44);
    shadow(room,0,.07,1.448,.829,.064);stand.position.y=.061;
  }
  bake(room);
  const surface=el('div','preview-drag'),note=el('div','preview-note'),buttons=el('div','preview-buttons');
  surface.append(note,buttons);g.ui.panels.prepend(surface);
  let pitch=opts.pitch??.021,yaw=opts.yaw??-.263,focus=opts.focus??1.04,range=opts.range??3.931,currentRange=range,currentFocus=focus,drag;
  const studio={panel,scene,camera,room,stand,note,buttons,light:0,
    mode(i){
      studio.light=i;
      const evening=i===1||i===2&&(g.clock()%2160>1600||g.clock()%2160<525);
      hemi.color.set(evening?0xa6b7dd:0xfff9ef);hemi.intensity=evening?1.335:2.125;
      key.color.set(evening?0xffad62:0xffedcc);key.intensity=evening?1.72:2.27;
      rim.color.set(evening?0xeba568:0xbde7ff);rim.intensity=evening?.821:1.25;
    },
    set(model){
      const old=studio.model;
      if(old)dispose(old);
      stand.add(model);studio.model=model;
    },
    aim(y,d){focus=y;range=d;},
    face(on){studio.aim(on?1.664:1.04,on?1.298:3.974);pitch=on?.018:.046;},
    angle(a){yaw=a;},
    tag(text){note.textContent=text;}
  };
  surface.onpointerdown=e=>{
    if(e.target.closest('button'))return;surface.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  };
  surface.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    yaw=wrap(yaw+(e.clientX-drag.x)*.014);pitch=clamp(pitch+(e.clientY-drag.y)*.004,-.159,1.09);
    drag.x=e.clientX;drag.y=e.clientY;
  };
  surface.onpointerup=surface.onlostpointercapture=()=>{drag=null;};
  panel.render=dt=>{
    const area=surface.getBoundingClientRect();
    camera.aspect=innerWidth/innerHeight;
    camera.clearViewOffset();camera.setViewOffset(innerWidth,innerHeight,(innerWidth-area.width)*.5-area.x,(innerHeight-area.height)*.5-area.y,innerWidth,innerHeight);
    currentRange=damp(currentRange,range,14,dt);currentFocus=damp(currentFocus,focus,14,dt);
    const zoom=Math.max(1,innerHeight/Math.max(1,area.height),innerHeight/Math.max(1,area.width)*.82);
    camera.position.set(0,currentFocus+Math.sin(pitch)*currentRange*zoom,Math.cos(pitch)*currentRange*zoom);
    camera.lookAt(0,currentFocus,0);camera.updateProjectionMatrix();
    stand.rotation.y=yaw;
    studio.animate?.(dt);g.renderer.render(scene,camera);
  };
  panel.cleanup=()=>{dispose(scene);opts.cleanup?.();};
  studio.tag('Drag to rotate');return studio;
}
export function installIdentity(g){
  g.mirror=(settings={})=>{
    const fitting=!!settings.store;
    const temp={body:clone(g.s.body),clothes:clone(g.s.clothes)};
    let active=settings.tab??(fitting?2:0),zoomed=active<2,slot=settings.slot||'top',picked=settings.item||null,model,outfits=clone(g.s.outfits),keptScroll=0;
    const v=preview(g,fitting?'Fitting room':'Mirror',{label:fitting?money(g.s.cash):g.s.name});
    const p=v.panel;
    if(picked){slot=garment[picked].slot;temp.clothes[slot]=picked;}
    const categories=['Face','Hair','Clothes','Outfits'];
    const view=()=>{v.face(zoomed);v.buttons.replaceChildren(button(zoomed?'Full length':'Face',()=>{zoomed=!zoomed;view();},'','view'));};
    view();
    function renderModel(){
      model=new Person(null,temp.body,temp.clothes);v.set(model.root);v.animate=()=>model.animate({t:g.elapsed+Math.sin(performance.now()/1200)*.25});
      v.tag(picked&&garment[picked]?garment[picked].name:'Drag to rotate');
    }
    function apply(){
      for(const k of Object.keys(slots)){
        const val=temp.clothes[k];
        if(val&&!g.s.closet.includes(val))return g.tell('Buy '+garment[val].name+' first');
      }
      g.s.body=temp.body;g.s.clothes=temp.clothes;g.s.outfits=outfits;
      g.close();g.makePlayer();g.save();g.net.announce();g.tell('Look saved');g.sound.play('button');
    }
    function selectBody(k,value){temp.body[k]=value;render(true);}
    function saveOutfit(i){
      if(Object.values(temp.clothes).some(x=>x&&!g.s.closet.includes(x)))return g.tell('Buy the previewed garment first');
      outfits[i]={...temp.clothes};render(true);
    }
    function tryOn(item){
      // Only one unowned piece is previewed, so the counter can never charge
      // for the wrong item or quietly purchase a previous selection.
      for(const key of Object.keys(slots)){
        const old=temp.clothes[key];if(old&&!g.s.closet.includes(old))temp.clothes[key]=g.s.clothes[key];
      }
      temp.clothes[slot]=item?.id||'';picked=item?.id||null;zoomed=slot==='face';view();render(true);
    }
    function render(keep=false){
      const b=temp.body;keptScroll=keep?p.body.scrollTop:0;
      p.body.replaceChildren();p.footer.replaceChildren();
      renderModel();
      p.body.append(tabs(fitting?['Clothes','Outfits']:categories,active-(fitting?2:0),i=>{active=i+(fitting?2:0);zoomed=active<2;view();render();}));
      if(active===0){
        p.body.append(choice(faces,b.preset,i=>{Object.assign(b,facePreset(i));render(true);},'choices'),
          title('Skin'),swatches(skins,b.skin,i=>selectBody('skin',i)),title('Eyes'),swatches(irises,b.eyes,i=>selectBody('eyes',i)),
          slider('Jaw width',b.jaw,.78,1.22,.02,x=>{b.jaw=x;renderModel();}),
          slider('Nose bridge',b.nose,.7,1.3,.025,x=>{b.nose=x;renderModel();}),
          line('Freckles','',()=>selectBody('freckles',!b.freckles),b.freckles?'On':'Off'),
          title('Build'),choice(builds,b.build,i=>{zoomed=false;view();selectBody('build',i);},'choices'));
      }else if(active===1){
        p.body.append(choice(haircuts,b.hair,i=>selectBody('hair',i),'choices'),title('Hair colour'),swatches(dyes,b.dye,i=>selectBody('dye',i)),
          slider('Brows',b.brow,.6,1.4,.05,x=>{b.brow=x;renderModel();}),title('Facial hair'),choice(['Clean','Moustache','Beard'],b.beard,i=>selectBody('beard',i),'choices'));
      }else if(active===2){
        const list=Object.keys(slots);
        p.body.append(tabs(Object.values(slots),list.indexOf(slot),i=>{slot=list[i];render();}));
        const items=clothes.filter(x=>x.slot===slot&&(fitting||g.s.closet.includes(x.id)));
        if(['face','outer','wrist'].includes(slot))p.body.append(line('None','',()=>tryOn(null),!temp.clothes[slot]?'Wearing':'Remove'));
        for(const item of items){
          const owned=g.s.closet.includes(item.id),worn=temp.clothes[slot]===item.id;
          const l=line(item.name,'',()=>tryOn(item),worn&&!owned?'Try · '+money(item.price):worn?'Wearing':owned?'Owned':money(item.price),worn?'selected':'');
          l.prepend(el('i','fabric'));l.firstChild.style.background=item.color;
          p.body.append(l);
        }
        if(!items.length&&!fitting)p.body.append(bodyText('Look for these at West End Outfitters.'));
      }else{
        for(let i=0;i<4;i++){
          const outfit=outfits[i];
          p.body.append(title('Outfit '+(i+1)));
          if(outfit)p.body.append(line(garment[outfit.outer||outfit.top]?.name,garment[outfit.bottom]?.name+' · '+garment[outfit.shoes]?.name,()=>{
            temp.clothes=clone(outfit);picked=null;render(true);
          },'Wear'));
          p.body.append(button(outfit?'Replace with this look':'Save this look',()=>saveOutfit(i),outfit?'':'selected'));
        }
      }
      const unpaid=garment[picked]&&!g.s.closet.includes(picked);
      p.footer.append(button('Cancel',()=>g.close()));
      if(unpaid){
        const item=garment[picked];
        p.footer.append(button('Buy '+money(item.price),()=>{
          if(g.panel!==p||g.s.closet.includes(item.id)||picked!==item.id)return;
          if(!g.spend(item.price,item.name))return;
          g.s.closet.push(item.id);g.save();p.header.querySelector('.badge').textContent=money(g.s.cash);g.tell(item.name+' added to wardrobe');render(true);
        },'primary','bag'));
      }else p.footer.append(button('Apply',apply,'primary','check'));
      p.body.scrollTop=keptScroll;
    }
    render();
  };
}
