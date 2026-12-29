import {updateRoute,routeTick,walkingDistances,startPath,meeting,samePin} from './wayfinding.js';
import {crests} from './heraldry.js';
import {places} from './geography.js';
import {clamp,dist,bearing,range} from './math.js';
import {el,line,button,tabs,bodyText} from './interface.js';
import {tiltAngle,vertical,mapGesture,mapWorld,framePath} from './map-projection.js';
import {mapOverlay,hitPlace,pointPin,colors} from './map-overlay.js';
import {openMiniature} from './miniature.js';

export {densify} from './wayfinding.js';
export {mapWorld} from './map-projection.js';
const categories=Object.keys(colors);
const groupIndex=item=>item?.friend?-1:Math.max(0,categories.indexOf(item?.type));
export function installMap(g){
  g.track=(goal,notify=true)=>{
    const current=g.guidance;
    const same=current&&goal&&(samePin(goal,current.target)||!goal.friend&&!current.target.friend&&
      dist(current.goal,goal.enter||goal)<1.42&&Math.abs(current.goal.y-(goal.enter||goal).y)<2.6);
    updateRoute(g,same?null:goal);
    if(notify&&goal)g.tell(same?'Route cleared':'Brass arrows · '+(goal.name||'Map pin'),1.74);
  };
  g.map=()=>{
    if(g.world.map)return g.world.map();
    if(g.world.id==='town'&&!g.input.configuring)return showMap(g);
  };
  g.systems.push({
    enter(w){if(w.id!=='town')updateRoute(g,null);},
    tick(dt){routeTick(g,dt);}
  });
}
function showMap(g){
  const player=()=>g.activity?.eye||g.p;
  const p=g.open('Town map',{className:'full map-screen',live:true,renderOnly:true});
  const model=openMiniature(g);
  p.header.hidden=true;
  const panel=el('div','map-layout'),draw=el('div','map-draw'),canvas=el('canvas'),info=el('aside','map-side');
  const hud=el('div','map-head'),legend=el('div','map-key'),list=el('div','map-list'),bar=el('div','map-bar'),foot=el('div','map-foot');
  canvas.setAttribute('aria-label','Town miniature');
  draw.append(canvas,hud,bar,legend);panel.append(draw,info);p.body.append(panel);
  const context=canvas.getContext('2d'),ptr=new Map(),view={x:0,y:0,z:0,k:3,turn:0,pitch:tiltAngle};
  let w,h,cx,cy,level=0,active=g.guidance?.target||null,route=g.guidance;
  let category=groupIndex(active),dirty=true,next=0,last=null,markers=[],obstacles=[],rows=[];
  const contacts=new Map();
  let connected=false;
  function syncFriends(){
    const net=g.net;
    let changed=connected!==!!net.active;
    connected=!!net.active;
    for(const id of contacts.keys()){
      if(!connected||!net.members.has(id)){contacts.delete(id);changed=true;}
    }
    if(connected)for(const [id,member] of net.members){
      if(id===g.s.id)continue;
      const a=net.actors.get(id),available=a?.space==='town'&&!a.away;
      const contact=contacts.get(id)||{id:'crew-'+id,friend:id,type:'Crew'};
      const sign=crests[member.crest],name=member.name;
      if(contact.name!==name||contact.available!==available||contact.sign!==sign)changed=true;
      Object.assign(contact,{available,name,sign,job:net.location(id)});
      if(available)Object.assign(contact,{x:a.x,y:a.y,z:a.z,yaw:a.yaw});
      contacts.set(id,contact);
    }
    if(active?.friend)active=contacts.get(active.friend)?.available?contacts.get(active.friend):null;
    if(!connected&&category===-1)category=0;
    return changed;
  }
  if(g.lab){p.mapView=view;p.mapMarkers=()=>markers;}
  function measure(){
    const r=draw.getBoundingClientRect();
    w=r.width;h=r.height;cx=r.x+w/2;cy=r.y+h/2;
    obstacles=[hud,legend,bar].map(node=>{
      const {x,y,width,height}=node.getBoundingClientRect();
      return {x:x+width*.5-r.x,z:y+height*.5-r.y,w:width+6,d:height+6};
    });
    dirty=true;
  }
  function refresh(){
    const dpr=Math.min(2,devicePixelRatio),oldW=w,oldH=h;measure();
    // Adaptive resolution may call resize() between the two taps.
    if(w!==oldW||h!==oldH){ptr.clear();last=null;}
    const width=Math.max(1,Math.round(w*dpr)),height=Math.max(1,Math.round(h*dpr));
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;canvas.height=height;
    }
    context.setTransform(dpr,0,0,dpr,0,0);
  }
  function home(){
    const pos=player();view.x=pos.x;view.y=pos.y||0;view.z=pos.z;
    view.k=clamp(Math.min(w/130,h/84),2.15,7.7);view.turn=0;dirty=true;
  }
  function fit(){
    const route=g.guidance;
    framePath(view,route?[player(),...route.points,route.target]:[{x:-132,z:-95},{x:129,z:123}],w,h);
    dirty=true;
  }
  function select(item,center=true){
    active=item;
    if(item)category=groupIndex(item);
    if(item&&center){
      view.x=item.x;view.y=item.y||0;view.z=item.z;
      view.k=item.id==='bridge'?clamp(w/195,1.66,4.6):clamp(view.k,Math.min(w/77,h/46,6.1),9.6);
    }
    populate();dirty=true;
  }
  function track(item,frame=false){
    last=null;
    if(item?.friend){
      item=meeting(g.world,g.net.actors.get(item.friend));
      if(!item)return;
    }
    g.track(item,false);route=g.guidance;
    select(route?.target||null,false);if(frame&&route)fit();
  }
  function controls(){
    foot.replaceChildren();
    const same=samePin(route?.target,active);
    if(active&&!same)foot.append(button('Track '+active.name,()=>track(active,true),'primary','pin'));
    if(route){
      const cancel=button(same||!active?'Clear route':'',()=>track(null),same||!active?'':'square','close');
      cancel.setAttribute('aria-label','Clear route');foot.append(cancel);
    }else if(!active)foot.append(bodyText(category<0?'Tap a friend in town to meet up.':'Double-tap a spot to set a route.'));
    legend.textContent=route?route.target.name+' · '+Math.round(route.length)+' m':'Drag · Pinch · Rotate';
    measure();
  }
  let walking=walkingDistances(g.world,player());
  const metres=l=>samePin(route?.target,l)?route.length:l.friend?range(player(),l):walking.lengths.get(l);
  const distance=l=>Math.round(metres(l))+' m';
  function populate(){
    const top=el('div','map-title');top.append(el('h2','',category<0?'Friends':'Briar Bay'));
    if(connected){
      const friends=round('Find friends','party',()=>{
        category=-1;active=route?.target||null;populate();dirty=true;
      });
      friends.setAttribute('aria-pressed',category===-1);top.append(friends);
    }
    top.append(round('Close map','close',()=>g.close()));
    const cat=tabs(categories,category,i=>{category=i;active=route?.target||null;populate();dirty=true;});
    info.replaceChildren(top,cat,list,foot);list.replaceChildren();
    const sorted=category<0?[...contacts.values()]:places.filter(a=>a.type===categories[category]).sort((a,b)=>metres(a)-metres(b));
    if(!sorted.length)list.append(bodyText('Friends appear here when they join your room.'));
    rows=sorted.map(l=>{
      const selected=samePin(active,l),live=!l.friend||l.available;
      const b=line(l.name,l.job,live?()=>select(l):null,live?distance(l):'',selected?'selected':'');
      if(l.friend)b.classList.add('contact');
      if(l.sign){
        const crest=el('span','',l.sign.glyph+' ');
        crest.style.color=l.sign.color;crest.style.display='inline';crest.setAttribute('aria-label',l.sign.name);
        b.querySelector('strong').prepend(crest);
      }
      b.style.setProperty('--mark',l.sign?.color||colors[l.type]);
      if(live)b.setAttribute('aria-pressed',selected);
      list.append(b);return [l,b.querySelector('b'),l.friend?b.querySelector('small'):null];
    });
    controls();
    if(active&&groupIndex(active)===category)list.querySelector('.selected')?.scrollIntoView({block:'nearest'});
  }
  const round=(name,which,fn)=>{const b=button('',fn,'square',which);b.setAttribute('aria-label',name);return b;};
  const north=round('Face north','up',()=>{view.turn=0;dirty=true;});
  const tilt=button('2D',()=>{
    view.pitch=view.pitch===vertical?tiltAngle:vertical;tilt.textContent=view.pitch===vertical?'3D':'2D';dirty=true;
  },'square');
  tilt.setAttribute('aria-label','Switch map tilt');
  hud.append(round('Centre on me','aim',home),round('Fit route','map',fit),north,tilt);
  bar.append(round('Zoom in','plus',()=>{view.k=clamp(view.k*1.42,.19,16);dirty=true;}),round('Zoom out','minus',()=>{view.k=clamp(view.k/1.42,.19,16);dirty=true;}));
  refresh();home();view.turn=-.284;syncFriends();populate();
  function xy(e){const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,z:e.clientY-r.top};}
  const pair=()=>{
    const [a,b]=ptr.values();
    return b?{x:(a.x+b.x)*.5,z:(a.z+b.z)*.5,len:dist(a,b),ang:bearing(a,b)}:{x:a.x,z:a.z};
  };
  canvas.onpointerdown=e=>{
    e.preventDefault();if(ptr.size>=2)return;
    canvas.setPointerCapture(e.pointerId);
    const q=xy(e);ptr.set(e.pointerId,{...q,start:q,time:performance.now(),multi:ptr.size>0,drag:false});
    if(ptr.size>1){for(const a of ptr.values())a.multi=true;last=null;}
    level=mapWorld(view,pair(),w,h).y;
  };
  canvas.onpointermove=e=>{
    const finger=ptr.get(e.pointerId);if(!finger)return;
    const a=pair();Object.assign(finger,xy(e));
    if(dist(finger,finger.start)>8){last=null;finger.drag=true;}
    mapGesture(view,a,pair(),w,h,level);dirty=true;
  };
  canvas.onpointerup=e=>{
    const a=ptr.get(e.pointerId);ptr.delete(e.pointerId);
    const tap=xy(e),now=performance.now();
    if(!a||a.multi||a.drag||dist(tap,a.start)>9||now-a.time>401){last=null;return;}
    const mark=hitPlace(view,tap,w,h,markers);
    if(samePin(route?.target,mark)){track(null);return;}
    if(last&&now-last.at<360&&dist(tap,last)<24){
      track(mark||pointPin(view,tap,w,h));return;
    }
    last={...tap,at:now};
    if(mark)select(mark,false);
  };
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(ptr.delete(e.pointerId))last=null;};
  canvas.onwheel=e=>{
    e.preventDefault();const a=xy(e);
    mapGesture(view,{...a,len:1,ang:0},{...a,len:Math.exp(-e.deltaY*.002),ang:0},w,h,mapWorld(view,a,w,h).y);
    dirty=true;
  };
  p.resize=refresh;p.suspend=()=>{ptr.clear();last=null;};
  p.render=dt=>{
    model.draw(view,cx,cy);
    next-=dt;
    if(route!==g.guidance){
      const follow=samePin(active,route?.target);
      route=g.guidance;
      if(follow&&!samePin(active,route?.target))select(route?.target||null,false);
      else controls();
    }
    if(!dirty&&next>0)return;
    if(next<=0){
      if(syncFriends())populate();
      const here=player();
      if(range(walking,startPath(g.world,here))>3.75)walking=walkingDistances(g.world,here);
      for(const [l,cell,job] of rows){
        if(job&&job.textContent!==l.job)job.textContent=l.job;
        if(cell){const meter=distance(l);if(meter!==cell.textContent)cell.textContent=meter;}
      }
    }
    const group=[player(),...[...contacts.values()].filter(a=>a.available)];
    markers=mapOverlay(context,view,w,h,categories[category],active,route?.target,group,obstacles);
    north.firstChild.style.transform='rotate('+view.turn+'rad)';
    dirty=false;next=.16;
  };
}
