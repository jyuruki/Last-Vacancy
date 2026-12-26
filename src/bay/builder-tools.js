import {grid,button,title,line,bodyText,tabs,el,slider} from './interface.js';
import {clone,money,clamp} from './math.js';
import {finishes,additions} from './catalogue.js';
import {finishRoom,roomCost,wingPrice,wallKinds} from './construction.js';
import {extensionBays,extension} from './plan.js';
import {lampStyles} from './survey.js';
import {swatches} from './studio.js';

function sheet(e,name,label,back){
  const p=e.g.open(name,{className:'side architect-sheet',label,back});
  const v=e.stage,previous=e.viewState();
  p.workArea=()=>innerWidth>innerHeight?
    {w:p.frame.offsetLeft,h:innerHeight}:{w:innerWidth,h:p.frame.offsetTop};
  p.inspect=(x,z,w,d=w)=>{
    p.fitTarget=()=>{
      const room=p.workArea();
      v.scale=clamp(Math.min((room.w-32)/w,(room.h-33)/d),5,82);
      const frame=v.limits();
      v.cx=x+(frame.x-room.w*.5)/v.scale;
      v.cz=z+(frame.y-room.h*.5)/v.scale;
      v.dirty=true;
    };
    p.fitTarget();
  };
  p.cleanup=()=>{if(e.stage){e.restoreView(previous);v.dirty=true;}};
  p.commit=()=>{p.accepted=true;e.g.close();};
  return p;
}
export function extensionMenu(e,bay=null){
  const g=e.g,base=e.draft.home,h=e.draft.home;
  const p=sheet(e,'Extensions','Three sites');
  let target=bay||h.zones[0]?.bay||'west',proposed=null;
  const clear=p.cleanup;
  p.cleanup=()=>{clear();if(!p.accepted&&e.stage?.w&&g.activity===e)e.load();};
  function render(){
    const b=extensionBays[target],exists=base.zones.find(v=>v.bay===target),original=e.draft.base.zones.find(v=>v.bay===target);
    let w=exists?.w??4.5,d=exists?.d??5;
    const conflict=h.additions.includes(b.conflict),info=el('div','wing-terms');
    const change=()=>{
      proposed=extension(target,w,d);
      const cost=Math.max(0,wingPrice(proposed)-(original?wingPrice(original):0));
      h.zones=base.zones.filter(v=>v.bay!==target);h.zones.push(proposed);
      e.testHome(h,info);e.delta=proposed;
      info.prepend(line((w*d).toFixed(1)+' m² footprint',target==='garden'?'Door from the kitchen and into the yard':'Interior door and two windows',null,money(cost)));
      p.inspect(proposed.x,proposed.z,w+5.2,d+3.87);
    };
    p.body.replaceChildren(tabs(['West','Southwest','Garden'],Object.keys(extensionBays).indexOf(target),i=>{target=Object.keys(extensionBays)[i];render();}),title(b.name));
    p.footer.replaceChildren(button('Back',()=>g.close()));
    if(conflict){
      const name=additions.find(a=>a[0]===b.conflict)?.[1];
      p.body.append(bodyText('The '+name.toLowerCase()+' already occupies this site. Choose another side.'));
      e.load();return;
    }
    p.body.append(slider('Width · m',w,b.w[0],b.w[1],.5,v=>{w=v;change();}),
      slider('Depth · m',d,b.d[0],b.d[1],.5,v=>{d=v;change();}),info);
    if(exists&&(!e.visitor||!original))p.body.append(button('Remove from plan',()=>{
      p.commit();e.applyEdit(h=>{h.zones=h.zones.filter(r=>r.bay!==target);});
    },'danger'));
    p.footer.append(button(exists?'Update':'Add to plan',()=>{p.commit();e.applyEdit(h=>{h.zones=h.zones.filter(r=>r.bay!==target);h.zones.push(proposed);});},'primary','check'));
    change();
  }
  const clean=p.cleanup;p.cleanup=()=>{e.delta=null;clean();};
  render();
}
export function additionsMenu(e,key=''){
  const g=e.g,b=e.draft.base;
  let i=Math.max(0,additions.findIndex(v=>v[0]===key));
  const p=sheet(e,'Additions',money(g.s.cash));
  const cleanup=p.cleanup;p.cleanup=()=>{cleanup();e.delta=null;if(!p.accepted&&g.activity===e)e.load();};
  function render(){
    const [k,name,cost,desc]=additions[i],h=e.draft.home;
    const exists=h.additions.includes(k),built=b.additions.includes(k);
    const blocked=h.zones.find(z=>extensionBays[z.bay].conflict===k);
    const info=el('div','wing-terms');
    p.body.replaceChildren(tabs(['Garden','Dining','Trophy','Shop','Lab','Loft'],i,v=>{i=v;render();}),
      title(name),bodyText(desc),info);
    p.footer.replaceChildren(button('Back',()=>g.close()));
    if(blocked){
      p.body.append(bodyText('Your '+extensionBays[blocked.bay].name.toLowerCase()+' occupies this site.'));
      e.load();return;
    }
    e.level=k==='upper'?1:0;
    if(!exists)h.additions.push(k);
    const anchors={yard:[0,-11.5,23],dining:[10.87,-8.7,13],trophy:[-9.75,-3,12],workshop:[-9.756,3,12],research:[10.8,-13.2,14],upper:[0,0,14]};
    const [x,z,w]=anchors[k];
    p.inspect(x,z,w+1.4,k==='yard'?18:Math.min(14.5,w));
    e.testHome(h,info);info.prepend(line(built?'Built':exists?'In plan':name,'',null,built?'Owned':money(cost)));
    if(!built)p.footer.append(button(exists?'Remove':'Add to plan',()=>{
      p.commit();e.level=k==='upper'&&!exists?1:0;
      e.applyEdit(h=>{if(exists)h.additions=h.additions.filter(v=>v!==k);else h.additions.push(k);});
      e.stage.fit(k==='yard');
    },exists?'':'primary',exists?'minus':'plus'));
    p.body.append(bodyText(k==='upper'?'Adds real stairs beside the lounge. The floor lamp moves to the front and the kitchen narrows.':k==='research'?'Includes a connecting gallery if you have no dining room. A garden door opens on the west.':'Use Walk to check the layout before paying.'));
  }
  render();
}
export function roomMenu(e,initial){
  const g=e.g,a=initial||e.stage.w.rooms.areas.find(v=>v.id===e.areaId)||e.stage.w.rooms.areas.find(v=>v.level===e.level);
  if(!a)return g.tell('Choose an indoor floor');
  const h=e.draft.home,opts=e.stage.w.rooms.areas.filter(q=>q.level===e.level);
  const p=sheet(e,'Room finishes',a.area.toFixed(1)+' m²');
  let slot='paint',room=a;
  const cleanup=p.cleanup;
  p.cleanup=()=>{cleanup();if(!p.accepted&&g.activity===e)e.load();};
  const info=el('div','wing-terms');
  function render(){
    e.areaId=room.id;
    const data=slot==='light'?lampStyles:finishes[slot],keys=Object.keys(data);
    const selected=room.style[slot]||h[slot]||'warm';
    const use=k=>{
      if(!finishRoom(h,room,slot,k))return;
      const w=e.stage;
      e.testHome(h,info);
      room=w.w.rooms.at(room.center.x,room.center.z,room.center.y)||room;
      render();
    };
    const names=keys.map(key=>slot==='light'?data[key].name:data[key][0]);
    const colors=keys.map(key=>slot==='light'?data[key].color:data[key][1]);
    const cost=slot==='light'?0:roomCost(h,slot,selected);
    const heading=slot==='light'?data[selected].name:data[selected][0];
    const focusRoom=()=>{
      if(e.walk)return;
      const r=Math.sqrt(room.area)*1.56;
      p.inspect(room.center.x,room.center.z,r+1.2,r+.5);
    };
    focusRoom();
    p.header.querySelector('.badge').textContent=room.area.toFixed(1)+' m²';
    p.body.replaceChildren(tabs(opts.map(o=>o.name),opts.findIndex(o=>o.id===room.id),i=>{
      const a=opts[i];room=e.stage.w.rooms.at(a.center.x,a.center.z,a.center.y)||a;render();
    }),tabs(['Walls','Floor','Light'],['paint','floor','light'].indexOf(slot),i=>{slot=['paint','floor','light'][i];render();}),
      swatches(colors,keys.indexOf(selected),i=>use(keys[i]),names),
      line(heading,slot==='light'?'Ceiling lights':cost?'Unlocks this finish for all rooms':'Available',null,cost?money(cost):'Free'),
      tabs(['Daylight','Evening','My home'],e.stage.light,i=>{e.stage.light=i;render();}),
      button('Restore house default',()=>use(null)));
    if(info.children.length)p.body.append(info);
    p.footer.replaceChildren(button('Cancel',()=>g.close()),button('Add to plan',()=>{p.commit();e.applyEdit(v=>{v.styles=h.styles;});},'primary','check'));
  }
  render();
}
export function segmentMenu(e){
  const s=e.pending;if(!s)return;
  const g=e.g,initial=clone(s),p=sheet(e,'Edit segment',wallKinds[s.kind]);
  let current=clone(s);
  const clean=p.cleanup;
  p.cleanup=()=>{clean();if(e.stage)e.pick(initial);};
  const shift=()=>Math.max(0,Math.floor(8*(current.len*.5-(current.kind==='door'?.958:1.248)))/8);
  const change=()=>{
    const margin=shift();
    current.offset=clamp(current.offset||0,-margin,margin);e.pick({...current});
    const shiftBar=p.body.querySelector('.offset input');
    if(shiftBar){
      Object.assign(shiftBar,{min:-margin,max:margin,value:current.offset,disabled:!margin});
      shiftBar.nextSibling.textContent=current.offset;
    }
    if(!e.walk)p.inspect(current.x,current.z,current.vertical?5:current.len+2,current.vertical?current.len+2:5);
  };
  function show(){
    const v=current;
    p.body.replaceChildren(tabs(['Wall','Door','Window'],Object.keys(wallKinds).indexOf(v.kind),i=>{
      v.kind=Object.keys(wallKinds)[i];v.len=Math.max(v.len,v.kind==='door'?2:v.kind==='window'?1.5:.75);change();show();
    }),slider('Length · m',v.len,.75,12,.125,n=>{v.len=n;change();}),
    grid(button('Turn',()=>{current.vertical=!v.vertical;change();},'','rotate'),button('Centre opening',()=>{v.offset=0;change();show();})));
    if(v.kind!=='wall'){
      const control=slider('Shift · m',v.offset,-shift(),shift(),.125,n=>{v.offset=n;change();});
      control.classList.add('offset');p.body.append(control);
    }
    p.body.append(title('Nudge'),grid(...[['West',-1,0],['East',1,0],['North',0,-1],['South',0,1]].map(([name,x,z])=>
      button(name,()=>{v.x+=x*e.snap;v.z+=z*e.snap;change();}))));
    const exists=e.draft.data.walls.some(w=>w.id===s.id);
    if(exists&&(!e.visitor||!e.draft.base.walls.some(w=>w.id===s.id)))p.body.append(button('Remove segment',()=>{g.close();e.erase();},'danger'));
    p.footer.replaceChildren(button('Cancel',()=>g.close()),button('Use this',()=>{g.close();e.pick(current);},'primary','check'));
    change();
  }
  show();
}
