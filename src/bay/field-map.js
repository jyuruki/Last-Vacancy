import {dist,clamp} from './math.js';
import {atrium as A} from './atrium-plan.js';
import {el,button} from './interface.js';
import {venueInfo} from './survival-data.js';
import {deckList,surveyed,mapFit,zoomAt} from './field-survey.js';
import {pinTarget,surveyedFind,trackSignal} from './dispatch.js';
import {lineStrip} from './rail-guide.js';

const paper='#0e202c',ink='#081820',light='#ffe19c',cream='#fff5db',mint='#80e0cc',rose='#ff806a',blue='#89c8ff',pink='#efbcff';
const symbol={
  power:['ϟ','Power',light],perk:['+','Perk',mint],quest:['◆','Dispatch',pink],transit:['⇄','Transit',blue],
  zipline:['↗','Rescue line',blue],device:['●','Device',blue],trap:['!','Trap',rose],case:['▤','Salvage',light],
  vault:['▤','Cache',light],anomaly:['◎','Aperture',pink],lab:['×','Prototype',pink],anchor:['◇','Anchor',pink],
  locker:['⌁','Test case',mint],curse:['?','Pact',pink],hunt:['!','Hunt',rose],enemy:['✦','Last enemy',rose],ally:['◆','Crew',blue],converted:['◇','Charmed',mint],door:['▬','Gate','#ff9f72']
};
const line=(c,color,thick)=>{
  c.lineWidth=thick;c.strokeStyle=color;c.lineCap='round';c.lineJoin='round';c.stroke();
};
function move(c,p,view,first){
  c[first?'moveTo':'lineTo'](view.X(p.x),view.Z(p.z));
}
function path(c,points,v,color,t){
  if(!points?.length)return;
  c.beginPath();for(let i=0;i<points.length;i++)move(c,points[i],v,!i);line(c,color,t);
}
function ring(c,x,y,r,tone,fill=true,t=1){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);
  if(fill){c.fillStyle=tone;c.fill();}else line(c,tone,t);
}
function strokeText(c,text,x,y,color,width=163,size=12){
  c.font='820 '+size+'px Bay';
  c.textAlign='center';c.textBaseline='middle';c.lineWidth=3.6;c.lineJoin='round';
  c.strokeStyle=ink;c.strokeText(text,x,y,width);
  c.fillStyle=color;c.fillText(text,x,y,width);
}
function clipGround(c,v,chart){
  const {X,Z,k,w,h}=v;
  c.beginPath();
  for(const [row,cells] of chart.rows){
    const y=Z(3*row);if(y>h||y+3*k<0)continue;
    for(const i of cells){
      if(cells.has(i-1))continue;
      let to=i+1;while(cells.has(to))to++;
      const x=X(i*3),right=X(3*to);
      if(x<w&&right>0)c.rect(x-.25,y-.25,right-x+.5,3*k+.5);
    }
  }
  c.clip();
}
function background(c,v){
  const {w,h,X,Z,k}=v;
  c.fillStyle=paper;c.fillRect(0,0,w,h);
  const unit=[1,2,5,10,25,50,100,200,500,1000].find(n=>n*k>=42)||2000;
  v.scale=unit;
  const cell=unit*k;
  c.beginPath();
  for(let x=X(0)%cell;x<w;x+=cell){c.moveTo(x,0);c.lineTo(x,h);}
  for(let y=Z(0)%cell;y<h;y+=cell){c.moveTo(0,y);c.lineTo(w,y);}
  line(c,'#1e313b',1);
  c.fillStyle='#30454d';
  for(let x=X(0)%cell;x<w;x+=cell)for(let y=Z(0)%cell;y<h;y+=cell)c.fillRect(x-1,y-1,2,2);
}
function reserve(c,v,deck){
  const {X,Z,k,w,h}=v;
  c.fillStyle='#25443f';c.fillRect(0,0,w,h);
  const cells=deck.cells;
  for(const {x,y,z} of cells.values()){
    const u=X(x),l=Z(z);if(u>w||u+3*k<0||l>h||l+3*k<0)continue;
    const band=Math.floor(y/6),a=clamp(y/150);
    c.fillStyle='hsl('+(161-a*31)+' 23% '+(25+a*19)+'%)';
    c.fillRect(u,l,3*k+1,3*k+1);
    const i=Math.round(x/3),j=Math.round(z/3);
    c.beginPath();
    const right=cells.get((i+1)+','+j),below=cells.get(i+','+(j+1));
    if(right&&Math.floor(right.y/6)!==band){c.moveTo(u+3*k,l);c.lineTo(u+3*k,l+3*k);}
    if(below&&Math.floor(below.y/6)!==band){c.moveTo(u,l+3*k);c.lineTo(u+3*k,l+3*k);}
    line(c,'#779477',.91);
  }
}
function stairs(c,v,a){
  if(!a.path||a.path.length<2)return;
  const width=clamp((a.width||1.65)*v.k,2,52);
  c.save();c.beginPath();
  for(let i=0;i<a.path.length;i++)move(c,a.path[i],v,!i);
  c.lineCap='butt';c.lineJoin='bevel';
  c.strokeStyle='#152934';c.lineWidth=width+2;c.stroke();
  c.strokeStyle='#c5ac76';c.lineWidth=width;c.stroke();
  if(width>5){
    c.strokeStyle='#263739';c.lineWidth=width-3.4;c.setLineDash([1.8,clamp(v.k*.219,1.8,5.1)]);c.stroke();
  }
  c.restore();
}
function drawGeometry(c,v,survey,deck,mini,avoid=[]){
  const {k,w,h,X,Z,x,z}=v,n=survey.world;
  const trail=deck.key==='reserve';
  const attic=deck.key==='upper'||deck.key==='bridge';
  const drawn=new Set();
  c.save();clipGround(c,v,deck.chart);
  if(trail)reserve(c,v,deck);
  else{
    c.fillStyle=ink;c.fillRect(0,0,w,h);
    for(const [id] of deck.rooms){
      const r=n.rooms[id],xx=X(r.x-r.w/2),yy=Z(r.z-r.d/2);
      if(xx>w||xx+r.w*k<0||yy>h||yy+r.d*k<0)continue;
      const active=id===deck.last.room;
      const high=attic&&r.y<1.2,shape=n.physics.interiors.get(id);
      c.fillStyle=high?'#1e323a':active?'#34645e':'#304a59';
      c.strokeStyle=high?'#294650':'#63848b';c.lineWidth=1.5;
      c.fillRect(xx,yy,r.w*k,r.d*k);
      if(r.atrium){
        c.fillStyle=ink;c.fillRect(X(A.left),Z(A.far),(A.right-A.left)*k,(A.near-A.far)*k);
      }
      if(r.metroKind!=='street')c.strokeRect(xx,yy,r.w*k,r.d*k);
      if(high&&shape)for(const {min:a,max:b} of shape.platforms){
        c.fillStyle=active?'#52877d':'#507081';
        c.fillRect(X(a.x),Z(a.z),(b.x-a.x)*k,(b.z-a.z)*k);
      }
    }
  }
  for(const gate of n.doors){
    if(!deck.rooms.has(gate.a)&&!deck.rooms.has(gate.b))continue;
    if(gate.navigationOnly&&!gate.atriumFlight||!gate.path?.length)continue;
    const thick=clamp(gate.width*k,1,32*k);
    if(!trail){
      path(c,gate.path,v,'#7d918d',thick+2);
      path(c,gate.path,v,'#47616b',thick);
    }
    if(Math.abs(n.rooms[gate.a].y-n.rooms[gate.b].y)>1&&!trail)stairs(c,v,{path:gate.path,width:gate.width});
  }
  if(trail){
    for(const line of n.nativeData.ziplines||[]){
      const points=line.cable.map(([x,z])=>({x:x/100,z:z/100}));
      c.setLineDash([5,4]);path(c,points,v,blue,1.5);c.setLineDash([]);
    }
  }else{
    const shapes=survey.nearbyShapes(deck,x,z,w/k*.5,h/k*.5);
    for(const wall of [false,true]){
      c.fillStyle=wall?'#b7c2ae':'#142a32';
      c.beginPath();
      for(const record of shapes){
        if(record.wall!==wall)continue;
        const {position:p,half:a,quaternion:q,type}=record.s,xx=X(p.x),yy=Z(p.z);
        const sx=Math.max(.8,a.x*k),sy=Math.max(.8,a.z*k);
        if(!wall&&Math.max(sx,sy)<1.24)continue;
        if(type===1||type===2){c.moveTo(xx+sx,yy);c.ellipse(xx,yy,sx,sy,0,0,Math.PI*2);continue;}
        if(Math.abs(q.y)<.0001){c.rect(xx-sx,yy-sy,sx*2,sy*2);continue;}
        const co=1-2*(q.y*q.y+q.z*q.z),sn=2*(q.x*q.z-q.w*q.y);
        const ax=co*sx,ay=sn*sx,bx=-sn*sy,by=co*sy;
        c.moveTo(xx-ax-bx,yy-ay-by);c.lineTo(xx+ax-bx,yy+ay-by);
        c.lineTo(xx+ax+bx,yy+ay+by);c.lineTo(xx-ax+bx,yy-ay+by);c.closePath();
      }
      c.fill();
    }
    for(const [id] of deck.rooms){
      const shape=n.physics.interiors.get(id);
      if(!shape)continue;
      for(const a of shape.stairs)stairs(c,v,a);
    }
  }
  if(deck.track.length>1){
    c.beginPath();for(const pt of deck.track)move(c,pt,v,!pt.from);
    c.setLineDash([1,5]);line(c,'#b9e2ce9e',2.3);c.setLineDash([]);
  }
  c.restore();
  if(mini)return;
  const places=avoid;
  for(const [id] of deck.rooms){
    const r=n.rooms[id],xx=X(r.x),yy=Z(r.z);
    if(xx<0||xx>w||yy<0||yy>h||k*r.w<61||!surveyed(deck.chart,r)||drawn.has(r.name))continue;
    const name=r.name.replace(/^B\d+\s+\/\s+/,'');
    const width=Math.min(170,Math.max(55,k*r.w-6),name.length*7.1);
    const dy=clamp(k*r.d*.28,16,43);
    const y=[yy-dy,yy+dy,yy,yy-dy-21,yy+dy+21].find(ty=>
      ty>10&&ty<h-12&&Math.abs(ty-yy)<k*r.d*.54&&xx>width*.5+4&&xx<w-width*.5-4&&
      surveyed(deck.chart,{x:r.x,z:r.z+(ty-yy)/k})&&
      !places.some(a=>Math.abs(a.x-xx)<(a.width+width)*.5+6&&Math.abs(a.y-ty)<22));
    if(y===undefined)continue;
    places.push({x:xx,y,width});drawn.add(r.name);
    strokeText(c,name,xx,y,cream,width);
  }
}

function markers(run,deck){
  const {world:n,site,local:m}=run,survey=m.survey;
  const list=[];
  for(const a of n.doors){
    if(a.navigationOnly||!a.interactable||(!deck.rooms.has(a.a)&&!deck.rooms.has(a.b))||!surveyed(deck.chart,a.pos))continue;
    const name=a.opened?'Open passage':'Closed gate';
    list.push({type:'door',pos:a.pos,name,id:'gate/'+a.id,axis:a.axis,open:a.opened});
  }
  for(const a of [...site.things,...site.spots.filter(o=>o.type==='hunt')]){
    if(a.type==='door'||a.done||!symbol[a.type])continue;
    const room=n.rooms[a.roomId],p=a.stationPosition||a.pos;
    if(a.type==='case'||a.type==='hunt'){
      if(!surveyedFind(run,a,deck))continue;
    }else if(!survey.onDeck(deck,room,p))continue;
    const active=a.type==='perk'&&m.perks.has(a.perkId)||a.type==='power'&&m.power||a.type==='curse'&&m.t.curse||a.type==='locker'&&m.t.borrowed?.includes(a.id);
    const tag=a.type==='perk'?({Jug:'+',Speed:'R',DoubleTap:'×2',Revive:'♥'}[a.perkId]):a.type==='device'?({Washdown:'≈',ServicePhone:'☎',ShopShutter:'≡'}[a.nativeItem]):'';
    const name=a.type==='hunt'?a.guardian?'Guardian':'Sentry':a.type==='power'?'Mains power':a.type==='perk'?a.label:site.prompt(a,m);
    list.push({type:a.type,pos:p,name:name+(active?' · Active':''),id:a.id,tag,active});
  }
  const enemy=run.lastEnemy;
  for(const e of run.director?.enemies||[])if(e.alive&&e.convertedUntil>run.time&&survey.onDeck(deck,n.roomAt(e.position),e.position))
    list.push({type:'converted',pos:e.position,id:'charm-'+(e.remoteKey??e.id),name:'Ally · '+Math.ceil(e.convertedUntil-run.time)+'s'});
  if(enemy&&!(enemy.convertedUntil>run.time)&&survey.onDeck(deck,n.roomAt(enemy.position),enemy.position))
    list.push({type:'enemy',pos:enemy.position,id:'enemy',name:'Last enemy'});
  for(const a of run.g.net.people('survival')){
    if(survey.onDeck(deck,n.roomAt(a),a))list.push({type:'ally',pos:a,name:a.name+(a.down?' · Down':''),id:a.id});
  }
  return list;
}
function drawMarks(c,v,run,deck,selected,mini=false){
  const hits=[],{k,X,Z,w,h}=v;
  c.font='900 14px Bay';c.textAlign='center';c.textBaseline='middle';
  for(const mark of markers(run,deck)){
    const px=X(mark.pos.x),py=Z(mark.pos.z);
    let x=px,y=py;
    if(x< -16||y< -16||x>w+16||y>h+16)continue;
    const [glyph,,tone]=symbol[mark.type],color=mark.open?'#84dec0':mark.active?'#90b8ae':tone;
    if(k>1.34&&mark.type!=='door'&&run.local.survey.deck===deck&&!run.local.metro?.rider&&!run.local.transit?.riding){
      const me=run.local.position,dx=x-X(me.x),dy=y-Z(me.z),d=Math.hypot(dx,dy);
      if(d<26){
        const dir=d<.1?-Math.PI/2:Math.atan2(dy,dx);
        x=X(me.x)+27*Math.cos(dir);y=Z(me.z)+27*Math.sin(dir);
        c.beginPath();c.moveTo(px,py);c.lineTo(x,y);line(c,color,1.35);
      }
    }
    hits.push({x,y,px,py,mark});
    if(mark.id===selected)ring(c,x,y,15,cream,false,1.4);
    if(run.tracked&&mark.id===run.tracked.id)ring(c,x,y,18,mint,false,2.3);
    if(mark.type==='door'){
      c.save();c.translate(x,y);
      if(mark.axis==='x')c.rotate(Math.PI/2);
      const a=clamp(k*1.59,8,18)*.5;
      c.fillStyle=ink;c.fillRect(-a-1,-3,a*2+2,6);
      c.fillStyle=color;c.fillRect(-a,-2,mark.open?a*.42:a*2,4);
      if(mark.open)c.fillRect(.58*a,-2,.42*a,4);
      c.restore();continue;
    }
    const alert=mark.type==='enemy'||mark.type==='power'&&!mark.active;
    if(mini||k<1.34&&!alert){
      ring(c,x,y,3,ink);ring(c,x,y,2.3,color);continue;
    }
    ring(c,x,y,11,ink);ring(c,x,y,10,color,false,1.26);
    if(alert)ring(c,x,y,13.8,color,false,1.183);
    c.fillStyle=color;
    c.fillText(mark.tag||glyph,x,y+.5,16);
    if(mark.active){ring(c,x+7,y-8,4,ink);ring(c,x+7,y-8,2.3,mint);}
  }
  const player=run.local;
  if(player.survey.deck===deck&&!player.metro?.rider&&!player.transit?.riding){
    const x=X(player.position.x),y=Z(player.position.z);
    c.save();c.translate(x,y);c.rotate(run.g.p.yaw);
    c.beginPath();c.moveTo(0,0);c.arc(0,0,mini?15:38,-2.12,-1.02);c.closePath();c.fillStyle='#ffe7a12b';c.fill();
    c.beginPath();c.moveTo(0,-12);c.lineTo(8,9);c.lineTo(0,5);c.lineTo(-8,9);c.closePath();
    line(c,ink,3.6);c.fillStyle=light;c.fill();c.restore();
  }
  return hits;
}
function compass(c,v){
  const {scale,k,h}=v,span=k*scale;
  c.save();c.translate(31,32);ring(c,0,0,20,'#081820d9');
  strokeText(c,'N',0,-8,light,18,11);
  c.beginPath();c.moveTo(0,-2);c.lineTo(6,12);c.lineTo(0,9);c.lineTo(-6,12);c.closePath();
  c.fillStyle=light;c.fill();c.restore();
  const x=17;c.beginPath();c.moveTo(x,h-21);c.lineTo(x,h-16);c.lineTo(x+span,h-16);c.lineTo(x+span,h-21);
  line(c,ink,4);line(c,cream,1.7);strokeText(c,scale+' m',x+span*.5,h-29,cream,75,11);
}
function project(view,w,h){
  const {x,z,k}=view;
  return {...view,w,h,X:n=>w/2+(n-x)*k,Z:n=>h/2+(n-z)*k};
}
function ctrl(text,fn,ic){
  const b=button('',fn,'square',ic);b.title=text;b.setAttribute('aria-label',text);return b;
}
function legend(){
  const card=el('div','survey-key');
  const content=['power','perk','quest','door','transit','trap','case','enemy','ally','converted','hunt','zipline','device','locker','curse'];
  for(const k of content){
    const [mark,name,tone]=symbol[k];
    card.append(el('span','', '<i style="color:'+tone+'">'+mark+'</i>'+name));
  }
  return card;
}

export function chartView(run,pin){
  const {g,world,local:m}=run,s=m.survey;
  if(!s.deck)s.observe(m.position,world.roomAt(m.position));
  if(!s.deck)return g.tell('Reach a landing to survey this area');
  const p=g.open('Survey',{className:'full chart-view',label:venueInfo[run.plan.venue].name,pause:true,renderOnly:true});
  g.ui.toast.hidden=true;
  const canvas=el('canvas','chart-board'),key=legend(),detail=el('div','survey-detail');
  key.hidden=detail.hidden=true;
  p.body.append(canvas,key,detail);
  canvas.setAttribute('aria-label','Surveyed ground. Drag to move, pinch to zoom, tap a symbol to inspect or track a find.');
  const toggle=button('Key',()=>{key.hidden=!key.hidden;detail.hidden=true;toggle.classList.toggle('selected',!key.hidden);});
  p.header.insertBefore(toggle,p.closeButton);
  const guide=run.site.travel?.guide;
  const rail=guide?lineStrip(p,guide):null;
  if(rail){
    const lines=button('Lines',()=>switchView(rail.art.hidden));
    p.header.insertBefore(lines,toggle);
    const switchView=railOpen=>{
      key.hidden=detail.hidden=true;toggle.hidden=canvas.hidden=railOpen;
      toggle.classList.remove('selected');
      lines.textContent=railOpen?'Survey':'Lines';
      lines.classList.toggle('selected',railOpen);
      p.header.querySelector('h2').textContent=railOpen?'Metro':'Survey';
      rail.show(railOpen);
    };
    if(m.metro.rider&&!pin)switchView(true);
  }
  const ctx=canvas.getContext('2d',{alpha:false});
  const bg=el('canvas'),paperCtx=bg.getContext('2d',{alpha:false});
  const view={x:0,z:0,k:10},base=world.venue==='Nature'?6.8:world.venue==='TerminalZero'?5:12;
  let deck=s.deck,follow=true,hits=[],selected='',prev='',scale=5,next=0;
  let picked;
  const inspect=(text,id)=>{
    detail.textContent=text;
    picked=pinTarget(run,id,deck);
    if(picked){
      const pinned=run.tracked===picked;
      detail.append(button(pinned?'Clear':'Track',()=>{
        if(!picked||picked!==pinTarget(run,id,deck))return;
        trackSignal(run,pinned?null:picked);
        g.close();
      },'primary','pin'));
    }
    detail.hidden=false;
  };
  const badge=el('strong','chart-level');
  const focus=(place,mine=false)=>{
    deck=place;follow=mine;selected='';
    detail.hidden=true;key.hidden=true;toggle.classList.remove('selected');
    const loc=mine&&!m.metro?.rider&&!m.transit?.riding?m.position:deck.last;
    Object.assign(view,{x:loc.x,z:loc.z,k:base});next=0;
  };
  const fit=()=>{
    follow=false;next=0;selected='';key.hidden=detail.hidden=true;toggle.classList.remove('selected');
    Object.assign(view,mapFit(deck.chart,canvas.clientWidth,canvas.clientHeight));
  };
  const change=step=>{
    const order=deckList(s);
    focus(order[clamp(order.indexOf(deck)+step,0,order.length-1)]);
  };
  const lower=ctrl('Lower floor',()=>change(-1),'down'),higher=ctrl('Higher floor',()=>change(1),'up');
  const zoom=factor=>{zoomAt(view,factor,0,0);next=0;};
  const plus=ctrl('Zoom in',()=>zoom(1.42),'plus'),minus=ctrl('Zoom out',()=>zoom(1/1.42),'minus');
  const all=button('Fit',fit),me=button('Me',()=>focus(s.deck,true),'primary','pin');
  p.footer.append(lower,badge,higher,minus,plus,all,me);
  focus(deck,true);
  if(pin&&s.onDeck(pin.deck,world.rooms[pin.place.roomId],pin.point)){
    focus(pin.deck);
    view.x=pin.point.x;view.z=pin.point.z;selected=pin.place.id;
    inspect(pin.name+' · '+world.rooms[pin.place.roomId].name,selected);
  }
  const pointers=new Map();
  const here=e=>{
    const b=canvas.getBoundingClientRect();
    return {x:e.clientX-b.left,z:e.clientY-b.top};
  };
  const down=e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    const pos=here(e);canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{...pos,from:pos,tap:true});
    if(pointers.size>1)for(const q of pointers.values())q.tap=false;
  };
  canvas.onpointerdown=down;
  canvas.onpointermove=e=>{
    const old=pointers.get(e.pointerId);if(!old)return;
    const b=here(e);
    if(dist(old.from,b)>6)old.tap=false;
    const a=old;
    if(pointers.size===1){
      if(!old.tap){follow=false;view.x-=(b.x-a.x)/view.k;view.z-=(b.z-a.z)/view.k;}
    }else if(pointers.size===2){
      const [,other]=[...pointers].find(([id])=>id!==e.pointerId);
      const n=dist(other,a);
      follow=false;
      if(n>3)zoomAt(view,clamp(dist(other,b)/n,.42,2.25),(a.x+other.x-canvas.clientWidth)*.5,(a.z+other.z-canvas.clientHeight)*.5);
      view.x-=(b.x-a.x)/(2*view.k);view.z-=(b.z-a.z)/(2*view.k);
    }
    Object.assign(old,b);next=0;
  };
  const end=e=>{
    const old=pointers.get(e.pointerId);pointers.delete(e.pointerId);
    if(!old?.tap||e.type!=='pointerup')return;
    key.hidden=true;toggle.classList.remove('selected');
    const point=here(e);let best=null,radius=24;
    for(const a of hits){
      const d=Math.min(Math.hypot(a.x-point.x,a.y-point.z),Math.hypot(a.px-point.x,a.py-point.z)+4);
      if(d<radius){best=a.mark;radius=d;}
    }
    selected=selected!==best?.id?best?.id||'':'';
    if(selected){
      inspect(best.name+'  ·  '+Math.round(dist(best.pos,m.position))+' m',selected);
    }else detail.hidden=true;
    next=0;
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=end;
  canvas.onwheel=e=>{
    e.preventDefault();follow=false;const pt=here(e);
    zoomAt(view,e.deltaY>0?.825:1.215,pt.x-canvas.clientWidth/2,pt.z-canvas.clientHeight/2);next=0;
  };
  p.cleanup=()=>{pointers.clear();canvas.width=bg.width=1;canvas.height=bg.height=1;};
  p.render=()=>{
    if(rail&&!rail.art.hidden)return rail.refresh();
    const now=performance.now();if(now<next)return;next=now+59;
    if(follow&&s.deck!==deck)focus(s.deck,true);
    if(!detail.hidden&&picked&&picked!==pinTarget(run,selected,deck)){
      detail.hidden=true;picked=null;selected='';
    }
    const riding=m.metro?.rider||m.transit?.riding;
    if(follow&&!riding){view.x=m.position.x;view.z=m.position.z;}
    const order=deckList(s),d=order.indexOf(deck);
    lower.hidden=higher.hidden=order.length<2;lower.disabled=d===0;higher.disabled=d===order.length-1;
    const room=world.rooms[pin&&selected===pin.place.id?pin.place.roomId:deck.last.room];
    const position=deck.key==='reserve'?Math.round(deck.last.y)+' m':deck.name;
    const text=(riding&&follow?m.transit?.label||m.metro?.description(m.position)||'In transit':position+' · '+room.name);
    if(badge.textContent!==text)badge.textContent=text;
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,g.opt.power?1.1:1.75);
    if(w<1||h<1)return;
    const sig=[deck.key,deck.revision,w,h,dpr,view.x,view.z,view.k].join('_');
    const v=project(view,w,h);
    if(prev!==sig){
      if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
        canvas.width=bg.width=Math.round(w*dpr);canvas.height=bg.height=Math.round(h*dpr);
      }
      paperCtx.setTransform(dpr,0,0,dpr,0,0);
      const avoid=markers(run,deck).map(a=>({x:v.X(a.pos.x),y:v.Z(a.pos.z),width:28}));
      if(s.deck===deck)avoid.push({x:v.X(m.position.x),y:v.Z(m.position.z),width:42});
      background(paperCtx,v);drawGeometry(paperCtx,v,s,deck,false,avoid);
      scale=v.scale;prev=sig;
    }
    ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(bg,0,0);ctx.setTransform(dpr,0,0,dpr,0,0);
    hits=drawMarks(ctx,v,run,deck,selected);
    v.scale=scale;compass(ctx,v);
  };
}
