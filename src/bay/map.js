import {group,box,cyl,rod,lit,dispose,bake} from './kit.js';
import {X,Z,paths,coast,places,place,parks,residences,lengths,townGround,mapHeight,segments} from './geography.js';
import {clamp,dist,wrap,bearing,project,mix,esc,within,TAU} from './math.js';
import {el,row,line,button,icon,tabs,bodyText} from './interface.js';

const colors={Shops:'#dc7442',Activities:'#27736d',Sights:'#7164a1'};
const categories=Object.keys(colors);
const routeDay='#ffb443',routeInk='#673f26';
const markColors=['#b75848','#169985','#d5a34e','#8676c1'];
const toScreen=(view,p,w,h)=>{
  const dx=p.x-view.x,dz=p.z-view.z,c=Math.cos(view.turn),s=Math.sin(view.turn);
  return {x:w/2+(dx*c-dz*s)*view.k,z:h/2+(dx*s+dz*c)*view.k};
};
export function mapWorld(view,p,w,h){
  const dx=(p.x-w/2)/view.k,dz=(p.z-h/2)/view.k,c=Math.cos(view.turn),s=Math.sin(view.turn);
  const x=view.x+dx*c+dz*s,z=view.z-dx*s+dz*c;
  return {x,z,y:mapHeight(x,z)};
}
export function densify(points,step=2.34){
  const dots=[];let skip=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],len=dist(a,b);
    if(len<.02)continue;
    for(;skip<len;skip+=step){
      const t=skip/len;
      dots.push({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t),yaw:bearing(a,b)});
    }
    skip-=len;
  }
  return dots;
}
function updateRoute(g,next){
  const reuse=next&&g.guidance?.root.parent===g.world?.dynamic?g.guidance:null;
  if(g.guidance&&!reuse)dispose(g.guidance.root);
  g.guidance=null;
  if(!next||g.world.id!=='town')return;
  const p=g.activity?.eye||g.p,goal=next.enter||paths.nearest(next);
  const points=paths.route(p,goal);
  const dots=densify(points),root=reuse?.root||group(g.world.dynamic);
  const meshes=reuse?.meshes||[];
  for(let i=meshes.length;i<20;i++){
    const a=group(root);a.visible=false;
    for(const s of [-1,1]){
      box(a,s*.114,.013,0,.105,.028,.382,lit('#f8c263'),s*-.748);
      box(a,s*.114,0,.023,.153,.019,.425,'#744f28',s*-.748);
    }
    bake(Object.assign(a,{visible:true}));a.visible=false;meshes.push(a);
  }
  g.guidance={target:next,goal,points,dots,meshes,root,source:{x:p.x,z:p.z},check:0,length:lengths(points)};
}
export function installMap(g){
  g.track=(goal,notify=true)=>{
    const same=g.guidance&&goal&&((goal.id&&goal.id===g.guidance.target.id)||dist(g.guidance.goal,goal.enter||goal)<1.42);
    updateRoute(g,same?null:goal);
    if(notify&&goal)g.tell(same?'Route cleared':'Brass arrows · '+(goal.name||'Map pin'),1.74);
  };
  g.map=()=>{
    if(g.world.map)return g.world.map();
    if(g.world.id==='town'&&!g.input.configuring)return showMap(g);
  };
  g.systems.push({
    enter(w){if(w.id!=='town')updateRoute(g,null);},
    tick(dt){
      const r=g.guidance;if(!r||g.world.id!=='town')return;
      r.check-=dt;if(r.check>0)return;r.check=.25;
      const p=g.activity?.eye||g.p;
      if(Math.abs(p.y-r.goal.y)<2.53&&(dist(p,r.goal)<1.889||r.target.door&&dist(p,r.target.door)<1.94)){updateRoute(g,null);return;}
      if(dist(p,r.source)>4.797){updateRoute(g,r.target);return;}
      const near=r.dots.filter(q=>dist(q,p)<31);
      for(const [i,a] of r.meshes.entries()){
        const b=near[i];a.visible=!!b;
        if(b){
          const y=townGround(b.x,b.z,b.y);
          a.position.set(b.x,(y< -1?b.y:y)+.145,b.z);a.rotation.y=-b.yaw;
        }
      }
    }
  });
}
function showMap(g){
  const player=()=>g.activity?.eye||g.p;
  const p=g.open('Town map',{className:'full map-screen',live:true});
  p.header.hidden=true;
  const panel=el('div','map-layout'),draw=el('div','map-draw'),canvas=el('canvas'),info=el('aside','map-side');
  const hud=el('div','map-head'),legend=el('div','map-key'),list=el('div','map-list'),bar=el('div','map-bar'),foot=el('div','map-foot');
  draw.append(canvas,hud,bar,legend);panel.append(draw,info);p.body.append(panel);
  const context=canvas.getContext('2d'),ptr=new Map(),view={x:0,z:0,k:3,turn:0};
  let w,h,active=g.guidance?.target||null,category=Math.max(0,categories.indexOf(active?.type)),dirty=true,next=0,last=null,markers=[];
  function mapPoint(x,z){return toScreen(view,{x,z},w,h);}
  function refresh(){
    const dpr=Math.min(2,devicePixelRatio),r=draw.getBoundingClientRect();
    w=r.width;h=r.height;canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));context.setTransform(dpr,0,0,dpr,0,0);dirty=true;
  }
  function home(){
    const pos=player();view.x=pos.x;view.z=pos.z;view.k=Math.min(w/138,h/93);view.turn=0;dirty=true;
  }
  function fit(){
    const v=g.guidance?.points||[{x:-126,z:-93},{x:125,z:123}];
    const xs=v.map(a=>a.x),zs=v.map(a=>a.z);xs.push(player().x);zs.push(player().z);
    view.x=(Math.min(...xs)+Math.max(...xs))/2;view.z=(Math.min(...zs)+Math.max(...zs))/2;
    view.k=clamp(Math.min((w-110)/(Math.max(...xs)-Math.min(...xs)+18),(h-90)/(Math.max(...zs)-Math.min(...zs)+18)),.23,10);
    view.turn=0;dirty=true;
  }
  function select(item,center=true){
    active=item;category=categories.indexOf(item.type);if(category<0)category=1;
    if(center){view.x=item.x;view.z=item.z;view.k=clamp(view.k,2.54,6.3);}
    populate();dirty=true;
  }
  function controls(){
    foot.replaceChildren();
    if(active){
      const same=g.guidance?.target.id===active.id&&!!g.guidance;
      foot.append(button(same?'Clear route':'Track '+(active.name||'pin'),()=>{g.track(active,false);if(g.guidance)fit();else active=null;populate();},same?'':'primary',same?'close':'pin'));
    }else if(g.guidance)foot.append(button('Clear route',()=>{g.track(null);active=null;populate();dirty=true;},'','close'));
    else foot.append(bodyText('Double-tap a spot to set a route.'));
    legend.textContent=g.guidance?(g.guidance.target.name||'Map pin')+' · '+Math.round(g.guidance.length)+' m':'Drag · Pinch · Rotate';
  }
  function populate(){
    const top=el('div','map-title');top.append(el('h2','','Briar Bay'),button('',()=>g.close(),'square','close'));top.lastChild.setAttribute('aria-label','Close map');
    const cat=tabs(categories,category,i=>{category=i;populate();dirty=true;});
    info.replaceChildren(top,cat,list,foot);
    list.replaceChildren();
    const sorted=places.filter(a=>a.type===categories[category]).sort((a,b)=>dist(player(),a)-dist(player(),b));
    for(const l of sorted){
      const b=line(l.name,l.job,()=>select(l),Math.round(dist(l.enter,player()))+' m',active===l?'selected':'');
      b.style.setProperty('--mark',colors[l.type]);list.append(b);
    }
    if(active&&active.type===categories[category])list.querySelector('.selected')?.scrollIntoView({block:'nearest'});
    controls();
  }
  const round=(name,which,fn)=>{const b=button('',fn,'square',which);b.setAttribute('aria-label',name);return b;};
  hud.append(round('Centre on me','aim',home),round('Fit route','map',fit),round('Face north','up',()=>{view.turn=0;dirty=true;}));
  bar.append(round('Zoom in','plus',()=>{view.k=clamp(view.k*1.42,.22,14);dirty=true;}),round('Zoom out','minus',()=>{view.k=clamp(view.k/1.42,.22,14);dirty=true;}));
  refresh();home();populate();
  function xy(e){const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,z:e.clientY-r.top};}
  const pair=()=>{
    const [a,b]=[...ptr.values()];
    return b?{x:(a.x+b.x)*.5,z:(a.z+b.z)*.5,len:dist(a,b),ang:bearing(a,b)}:a?{x:a.x,z:a.z}:null;
  };
  canvas.onpointerdown=e=>{
    e.preventDefault();canvas.setPointerCapture(e.pointerId);
    const q=xy(e);ptr.set(e.pointerId,{...q,start:q,time:performance.now(),multi:ptr.size>0});if(ptr.size>1)for(const a of ptr.values())a.multi=true;
  };
  canvas.onpointermove=e=>{
    if(!ptr.has(e.pointerId))return;
    const a=pair(),before=mapWorld(view,a,w,h);
    Object.assign(ptr.get(e.pointerId),xy(e));const b=pair();
    if(a.len&&b.len){view.k=clamp(view.k*b.len/a.len,.22,14);view.turn=wrap(view.turn+b.ang-a.ang);}
    const after=mapWorld(view,b,w,h);view.x+=before.x-after.x;view.z+=before.z-after.z;dirty=true;
  };
  canvas.onpointerup=e=>{
    const a=ptr.get(e.pointerId);ptr.delete(e.pointerId);
    if(!a||a.multi||dist(a,a.start)>9||performance.now()-a.time>401)return;
    const tap=xy(e),point=mapWorld(view,tap,w,h),now=performance.now();
    const mark=markers.filter(m=>dist(tap,m)<16).sort((a,b)=>dist(tap,a)-dist(tap,b))[0];
    if(last&&now-last.at<360&&dist(tap,last)<24){
      const item=mark?.place||places.find(a=>a.w&&within(point,a))||{...point,name:'Map pin',id:'pin-'+Math.round(point.x)+'-'+Math.round(point.z),type:'Activities'};
      g.track(item,false);active=g.guidance?.target||null;
      if(active)category=categories.indexOf(active.type);populate();dirty=true;last=null;return;
    }
    last={...tap,at:now};if(mark)select(mark.place,false);
  };
  canvas.onpointercancel=e=>ptr.delete(e.pointerId);
  canvas.onlostpointercapture=e=>ptr.delete(e.pointerId);
  canvas.onwheel=e=>{e.preventDefault();const t=xy(e),a=mapWorld(view,t,w,h);view.k=clamp(view.k*Math.exp(-e.deltaY*.002),.22,14);const b=mapWorld(view,t,w,h);view.x+=a.x-b.x;view.z+=a.z-b.z;dirty=true;};
  function render(){
    const c=context,k=view.k;
    const rect=(x,z,w,d,fill)=>{c.fillStyle=fill;c.fillRect(x-w/2,z-d/2,w,d);};
    const dot=(x,z,r,fill)=>{c.fillStyle=fill;c.beginPath();c.arc(x,z,r,0,TAU);c.fill();};
    const path=(list,color,width)=>{
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();for(const [i,a] of list.entries())i?c.lineTo(a.x,a.z):c.moveTo(a.x,a.z);c.stroke();
    };
    c.fillStyle='#5ba8b0';c.fillRect(0,0,w,h);c.save();c.translate(w/2,h/2);c.scale(k,k);c.rotate(view.turn);c.translate(-view.x,-view.z);
    c.lineJoin='round';c.lineCap='round';
    for(let j=0;j<46;j++){
      const x=Math.cos(j*11)*224+167,z=Math.sin(j*4)*248+211;rect(x,z,6+j%3*4,.85,'#8dc1c5');
    }
    rect(-4,14,267,229,'#87bfba');rect(-4,14,259,221,'#ecd5a9');rect(-4,14,256,218,'#9ec68e');
    for(const z of Z)rect(0,z,225,14.85,'#eadbb9');
    for(const x of X)rect(x,15,14.85,184,'#eadbb9');
    for(const z of Z)rect(0,z,225,9,'#63747a');
    for(const x of X)rect(x,15,9,184,'#63747a');
    if(k>.9)for(const x of X)for(const z of Z)for(const s of [-1,1])for(let j=-3;j<=3;j++){
      rect(x+s*6,z+j,1.71,.433,'#f6e8c8');rect(x+j,z+s*6,.433,1.71,'#f6e8c8');
    }
    for(const list of [coast.start,coast.narrows,coast.ridge,coast.end]){
      path(list,'#86bdb4',34);path(list,'#91b476',24);path(list,'#e2cb99',14.3);path(list,'#5b6c75',10);
      c.setLineDash([2,3]);path(list,'#efcf81',.46);c.setLineDash([]);
    }
    const bridge=segments.filter(s=>s.bridge).map(s=>s.a);
    path(bridge,'#bd5c43',15.6);path(bridge,'#596e78',10);
    for(const j of [.21,.79]){const q=bridge[Math.floor(bridge.length*j)];rect(q.x,q.z,2.32,19.47,'#9f4336');}
    rect(132,37,18,6.18,'#ba8559');rect(129,-10,11,6.18,'#ba8559');
    for(const [a,b] of paths.edges)if(dist(a,b)<23&&Math.abs(a.x)<120&&a.z<122)path([a,b],'#fff9d446',.489);
    if(g.guidance){
      const dots=g.guidance.dots,every=Math.max(1,Math.floor(3.2/k));
      for(let i=0;i<dots.length;i+=every){const b=dots[i];dot(b.x,b.z,Math.max(.62,2.88/k),routeInk);dot(b.x,b.z,Math.max(.443,1.956/k),routeDay);}
    }
    for(const l of [...residences,...places]){
      if(!l.w||['dock','parcel'].includes(l.id))continue;
      const {x,z,w,d}=l;
      if(l.id==='court'){
        rect(x,z,w,d,'#a55340');rect(x,z,15,28,'#448482');rect(x,z,15,.176,'#ffdbac');dot(x,z,2.08,'#ffefd7');dot(x,z,1.862,'#448482');continue;
      }
      if(l.id==='garden'||l.id==='band'||l.id==='orchard'||l.id==='bluff'){dot(x,z,3,l.id==='garden'?'#70c2c7':'#75a370');continue;}
      rect(x+1.52,z+1.68,w,d,'#4675646e');
      const fill=['#41837a','#4a6476','#bf755b','#ce9149','#5f6b7a','#be5848','#4f527b'][l.style];
      rect(x,z,w,d,'#ffe9c0');rect(x,z,w-.77,d-.77,fill);rect(x,z-d/4,w-.77,d*.47,'#ffffff23');rect(x,z,w-.83,.379,'#142b343b');
      if(l.id==='home'){rect(10.93,0,7.71,12,'#436860');rect(10.93,-2.91,7.71,6,'#538275');}
      rect(l.enter.x,l.enter.z,1.624,1.047,'#fff4c8');
    }
    for(const tree of parks){dot(tree.x+.446,tree.z+.484,tree.r,'#436b54');dot(tree.x,tree.z,tree.r,['#699a59','#477f5a','#7aa34e','#d79540','#ba6b49'][tree.hue]);}
    c.restore();markers=[];
    const pinned=active||g.guidance?.target;
    const spots=[...places.filter(l=>l!==pinned&&l.type===categories[category]),...(pinned?[pinned]:[])];
    for(const l of spots){
      const q=mapPoint(l.x,l.z);if(q.x<-10||q.z<-10||q.x>w+20||q.z>h+20)continue;
      const chosen=l===pinned,color=colors[l.type]||'#a54c3e';markers.push({...q,place:l});
      dot(q.x,q.z,chosen?12.5:8.2,chosen?'#ffcc69':'#fff8e7');dot(q.x,q.z,chosen?9.4:5.9,color);
      if(chosen||k>3.72){
        c.font='850 12px Bay';const m=c.measureText(l.name).width+17;
        const x=clamp(q.x,m/2+3,w-m/2-3),z=q.z-23<12?q.z+23:q.z-23;
        c.fillStyle=chosen?'#ffcd79':'#15363dee';c.beginPath();c.roundRect(x-m/2,z-10,m,20,10);c.fill();
        c.fillStyle=chosen?'#352e28':'#fff8dd';c.textAlign='center';c.textBaseline='middle';c.fillText(l.name,x,z+.56);
      }
    }
    const group=[player(),...g.people('town').filter(a=>a!==g.p)];
    group.forEach((o,i)=>{
      const q=mapPoint(o.x,o.z);c.save();c.translate(q.x,q.z);c.rotate((o.yaw||0)+view.turn);
      dot(0,0,10,'#fffbea');dot(0,0,8,i?markColors[i]:'#124057');
      c.fillStyle=i?'#fff9cc':'#77ead5';c.beginPath();c.moveTo(0,-15);c.lineTo(6,5);c.lineTo(0,2);c.lineTo(-6,5);c.fill();c.restore();
    });
    hud.lastChild.style.transform='rotate('+view.turn+'rad)';
  }
  p.resize=refresh;p.tick=dt=>{next-=dt;if(dirty||next<=0){render();dirty=false;next=.28;}};
  render();
}
