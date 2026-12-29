import {cabinetWarning} from './moving-home.js';
import {houseOccupants} from './seating.js';
import {el,icon,button,bodyText,line,action} from './interface.js';
import {id,clone,dist,clamp,wrap,esc,money,within,offset} from './math.js';
import {itemRect,shellPlan,wallValid,validateLayout} from './plan.js';
import {design,revision,Draft,quote,settlePlan,transition,wallKinds,wallPrice,refitHome} from './construction.js';
import {ArchitectStage,snapEndpoints} from './architect-view.js';
import {roomMenu,segmentMenu,additionsMenu,extensionMenu} from './builder-tools.js';
import {fail,success} from './net.js';
import {place} from './geography.js';
import {gripWall,dragWall} from './wall-grip.js';

function editingHome(a){
  return a.space==='town'&&(Math.abs(a.x)<16&&a.z>-19&&a.z<8||within(a,place.hearth,3));
}
export function installArchitect(g){
  const net=g.net;
  let repair=null;
  g.systems.push({
    start(){repair=refitHome(g.s);if(repair)g.save();},
    loaded(){
      if(!repair)return;
      const message=[repair.packed?repair.packed+' reboxed at the garage':'',repair.credit?money(repair.credit)+' returned':''].filter(Boolean);
      g.tell('House refitted'+(message.length?' · '+message.join(' · '):''),6.5);
    }
  });
  net.handle('suggestPlan',(a,msg)=>{
    if(!editingHome(a)||!net.host||a.id===g.s.id)return fail('Use the house computer or Hearth & Hem');
    const base=g.s.home;
    if(revision(base)!==msg.rev)return fail('A newer design was built');
    const q=quote(base,msg.plan,houseOccupants(g),true);
    if(q.error||!q.pay.length)return fail(q.error||'No changes');
    net.suggest(a,q.pay[0].name+(q.pay.length>1?' + '+(q.pay.length-1):''),q.h,q.cost,'architecture');
    return success();
  });
  net.on('planReply',o=>g.tell(o.ok?'Your house suggestion was accepted':'Suggestion dismissed',2.5,o.ok?'reward':''));
  g.builder=(offer=null,key='')=>{
    if(g.world.id!=='town'||g.activity)return g.tell('Finish what you are doing first');
    if(offer&&(!net.host||!net.decisions.includes(offer)))return;
    if(offer&&offer.rev!==JSON.stringify(g.s.home)){
      net.decisions=net.decisions.filter(x=>x!==offer);g.close();return g.tell('That plan predates a house change. Ask for a new suggestion.');
    }
    const mode=new Builder(g,offer,key);
    g.begin(mode);
  };
  g.purchaseAddition=key=>g.builder(null,key);
}

const keyBtn=(name,label,ic,cls='',hide=false)=>'<button type="button" data-action="arch-'+name+'" class="'+cls+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+(ic?icon(ic):'')+(hide?'':'<span>'+esc(label)+'</span>')+'</button>';
const btnIcon=(name,label,ic,cls='')=>keyBtn(name,label,ic,'icon-only '+cls,true);
function nearestLine(point,wall){
  const [a,b]=snapEndpoints(wall);
  return dist(point,{x:clamp(point.x,a.x,b.x),z:clamp(point.z,a.z,b.z)});
}
const segment=(start,end,vertical,kind={})=>{
  const len=Math.max(.25,Math.abs(vertical?end.z-start.z:end.x-start.x));
  return {...kind,x:vertical?start.x:(start.x+end.x)*.5,z:vertical?(start.z+end.z)*.5:start.z,vertical,len};
};
const tips={
 wall:'Drag from one end of the wall to the other',door:'Drag a wall with a hinged door',window:'Drag a wall with a window',
 finish:'Tap inside a room',select:'Drag to pan · Pinch to zoom · Tap a room'
};
export class Builder{
  constructor(g,offer,key){
    this.id='architect';this.g=g;this.directAim=true;this.offer=offer;this.key=key;this.visitor=g.net.guest;
    this.lockMove=this.noRescue=this.blockUse=this.blockFocus=this.noOrbit=this.noPortal=true;
    this.draft=new Draft(g.homeData());
    this.walk=false;this.level=g.p.y>3.08?1:0;this.light=0;
    this.snap=.25;this.pending=null;this.selected='select';this.before=false;this.issue='';this.pointers=new Map();this.since=0;
    if(offer){
      this.itemOffer=offer.kind!=='architecture';
      if(!this.itemOffer)this.draft.push(design(offer.plan));
    }
  }
  start(){
    const g=this.g;
    this.stage=new ArchitectStage(this);this.bar=el('div','architect');
    g.ui.hud.append(this.bar);this.load();
    if(g.world.homePlan.rooms.some(v=>within(g.p,v)))this.stage.placeWalker({...g.p});
    if(this.key)requestAnimationFrame(()=>{if(g.activity===this)this.openAdditions(this.key);});
    this.g.sound.play('drawer',.459,1.21);
  }
  get surface(){return !this.walk;}
  get wallTool(){return Object.hasOwn(wallKinds,this.selected);}
  netPose(){return 'architect';}
  current(){return this.before?this.draft.base:this.itemOffer?this.offer.plan:this.draft.home;}
  viewState(){const s=this.stage;return {cx:s.cx,cz:s.cz,scale:s.scale,level:this.level,walk:this.walk};}
  restoreView(o){Object.assign(this.stage,{cx:o.cx,cz:o.cz,scale:o.scale});this.level=o.level;this.walk=o.walk;}
  previewDelta(){
    if(this.delta)return this.delta;
    if(this.before||!this.itemOffer)return null;
    const a=this.offer.plan.items.find(o=>{const b=this.draft.base.items.find(v=>v.id===o.id);return b&&(dist(o,b)>.001||o.rot!==b.rot);});
    return a?itemRect(a):null;
  }
  totals(){
    if(this.itemOffer)return {pay:[{name:'Move '+this.offer.name,cost:0}],cost:0,error:cabinetWarning(this.g,this.offer.plan)||validateLayout(this.offer.plan,houseOccupants(this.g),this.g.s.home)};
    return quote(this.draft.base,this.draft.data,houseOccupants(this.g),this.visitor||!!this.offer);
  }
  load(){
    if(!this.stage)return;
    const h=this.current();
    if(!h.additions.includes('upper'))this.level=0;
    this.stage.load(h);
    this.q=this.totals();this.since=this.g.elapsed;
    this.controls(true);this.g.refresh=0;
  }
  testHome(h,info){
    const q=quote(this.draft.base,design(h),houseOccupants(this.g),this.visitor);
    this.stage.load(h);this.stage.dirty=true;
    info.replaceChildren(q.error?line(q.error,'',null,'Check','bad'):line('Plan total','',null,money(q.cost)));
    return q.error;
  }
  controls(force=false){
    const t=performance.now();
    if(!force&&t<(this.nextUi||0))return;this.nextUi=t+95;
    const w=this.stage.w,area=this.walk?w.rooms.near(this.stage.walker.x,this.stage.walker.z,this.level?3.26:.04):null;
    const q=this.q,a=this.pending,now=this.before?this.draft.base:this.itemOffer?this.offer.plan:this.draft.data;
    const upper=now.additions.includes('upper');
    const small=innerWidth<680;
    const count=w.rooms.areas.filter(v=>v.level===this.level).length;
    const readOnly=this.offer||this.before;
    const guide=this.walk&&a?a.len.toFixed(2)+' m · '+(this.grip?'Aim or walk · Release to set':'Hold Move and drag'):'Drag the ends or body';
    const hint=this.before?'Original house':this.issue||q.error||(a?guide:this.offer?'Proposed by '+this.offer.by:this.walk?area?.name||'Walk through the design':tips[this.selected]);
    const plan=keyBtn('review',(this.visitor?'Send':'Review')+' '+money(a?this.pendingPrice:q.cost),'check','review');
    const head='<div class="arch-head"><div class="arch-caps">'+
      btnIcon('close','Exit architect','close')+
      (this.offer?'':btnIcon('undo','Undo','undo',this.draft.past.length||a?'':'faint')+btnIcon('redo','Redo','redo',this.draft.future.length?'':'faint'))+
      keyBtn('compare',this.before?'After':'Before','compare',this.before?'on':'',small)+
      (upper?keyBtn('level',this.level?'Loft':'Ground','layers'):!small?'<strong>'+count+' rooms</strong>':'')+'</div>'+
      '<div class="arch-caps">'+keyBtn('walk',this.walk?'Plan':'Walk',this.walk?'map':'sprint','switch')+plan+'</div></div>';
    const viewport=this.walk?'':'<div class="arch-zoom">'+btnIcon('in','Zoom in','plus')+btnIcon('fit','Fit house','aim')+btnIcon('out','Zoom out','minus')+'</div>';
    const tool=(id,t,ic)=>keyBtn(id,t,ic,'tool'+(this.selected===id?' on':''));
    const tray=readOnly?(this.offer?keyBtn('dismiss','Dismiss','close','dismiss'):''):(a?
      btnIcon('cancel','Cancel segment','close')+tool('turn','Turn','rotate')+tool('edit','Adjust','gear')+
      keyBtn('snap',this.snap===.25?'25 cm':this.snap===.5?'50 cm':'Fine','grid','tool')+
      keyBtn('apply','Place','check','adopt'+(this.issue?' invalid':'')):
      (this.walk?'':tool('select','Select','aim'))+tool('wall','Wall','wall')+tool('door','Door','door')+tool('window','Window','pane')+
      tool('finish','Finish','brush')+
      (this.walk?'':tool('extend','Extend','extend')+tool('rooms','Additions','home')));
    const help=hint?'<span class="arch-hint '+(this.issue||q.error?'error':'')+'">'+esc(hint)+'</span>':'';
    const foot='<div class="arch-foot">'+help+(tray?'<div class="arch-tray">'+tray+'</div>':'')+'</div>';
    const markup=head+viewport+foot;
    if(this.lastBar!==markup){this.bar.innerHTML=markup;this.lastBar=markup;}
    this.bar.classList.toggle('walking',this.walk);
  }
  hud(){
    const w=this.walk,s=this.stage,focus=w&&s.focus;
    const hint=focus?typeof focus.title==='function'?focus.title():focus.title:'';
    const moving=w&&this.pending&&!this.before&&!this.offer;
    return {mode:w?'architect-walk':'architect',top:[],items:moving?[action('main','Move','aim','major',true)]:[],
      reticle:w,balance:false,title:moving?'':hint||'',icon:'use'};
  }
  look(u){
    if(this.walk){
      const p=this.stage.walker;p.yaw=wrap(p.yaw+u.dx);p.pitch=clamp(p.pitch+u.dy,-1.276,1.137);
    }
    return true;
  }
  tick(dt,u){
    this.stage.step(dt,u);
    if(this.grip)this.moveGrip();
    this.controls();
    if(!this.g.panel&&this.g.elapsed-this.since>1.21){
      this.q=this.totals();this.since=this.g.elapsed;
    }
  }
  drawScene(dt){this.stage.draw(dt);}
  keyMap(code){return {KeyZ:'arch-undo',KeyY:'arch-redo',Delete:'arch-erase',Backspace:'arch-erase',Enter:'arch-apply',KeyR:'arch-turn',KeyC:'arch-walk'}[code];}
  scroll(delta){if(!this.walk)this.stage.zoom(delta<0?1.197:.837);}
  moveGrip(){
    const next=dragWall(this.grip,this.stage.walker,p=>this.snapped(p));
    if(next.x!==this.pending.x||next.z!==this.pending.z)this.pick(next);
  }
  stopGrip(cancel){
    const hold=this.grip;
    if(!hold)return;
    if(!cancel){
      const input=this.g.input;
      if(input.turnX||input.turnY)this.look(input.takeLook());
      this.moveGrip();
    }
    this.grip=null;
    this.pick(cancel?hold.original:this.pending);
    this.checkPick(!cancel);
    this.g.refresh=0;
  }
  inputReset(){this.stopGrip(true);}
  act(key,phase){
    if(key==='main'&&this.walk&&this.pending&&!this.before&&!this.offer){
      if(phase==='down'){
        this.grip=gripWall(this.pending,this.stage.walker);this.controls(true);
      }else this.stopGrip(phase==='cancel');
      return true;
    }
    if(phase!=='down')return true;
    if(this.grip){
      if(key==='menu'||key==='pause')this.stopGrip(true);
      else return true;
    }
    const v=this.stage;
    const k=key.startsWith('arch-')?key.slice(5):key;
    if(k==='menu'||k==='close'||k==='pause'){this.exit();return true;}
    if(k==='use'&&this.walk){if(!this.pending)v.focus?.use();return true;}
    if(k==='walk'||k==='view'||k==='map'){this.changeView();return true;}
    if(k==='in'||k==='out'){v.zoom(k==='in'?1.33:.752);return true;}
    if(k==='fit'){v.fit();return true;}
    if(k==='level'){
      this.cancelPick();this.level=this.level?0:1;this.areaId=0;
      if(this.walk)v.placeWalker();else v.fit();this.controls(true);return true;
    }
    if(k==='review'){this.review();return true;}
    if(k==='dismiss'){this.dismiss();return true;}
    if(k==='compare'){
      if(this.pending)return this.notice('Place or cancel this segment first');
      this.before=!this.before;this.load();this.controls(true);return true;
    }
    if(this.offer||this.before)return true;
    if(k==='undo'||k==='redo'){
      if(this.pending)this.cancelPick();
      else if(this.draft[k]()){this.g.sound.play('button');this.load();}
    }else if(k==='select'||k==='cancel')this.cancelPick();
    else if(k==='turn'&&this.pending){
      this.pick({...this.pending,vertical:!this.pending.vertical});
    }else if(k==='snap'){
      this.snap=this.snap===.25?.5:this.snap===.5?.05:.25;this.controls(true);
    }else if(k==='apply'&&this.pending)this.applySegment();
    else if(k==='erase')this.erase();
    else if(k==='edit'&&this.pending)segmentMenu(this);
    else if(k==='rooms')this.openAdditions();
    else if(k==='extend'){this.level=0;extensionMenu(this);}
    else if(k==='finish'){
      if(this.walk){
        const p=v.walker;roomMenu(this,v.w.rooms.near(p.x,p.z,p.y));
      }else{
        const a=v.w.rooms.areas.find(b=>b.id===this.areaId&&b.level===this.level);
        if(a||this.selected==='finish')roomMenu(this,a);else this.selected='finish';
      }
    }else if(Object.hasOwn(wallKinds,k)){
      this.selected=k;this.areaId=0;v.dirty=true;
      if(this.walk){
        const p=v.walker,t=this.snapped(v.aim()),wall=this.nearWall(t,1.466);
        this.pick(wall?{...wall,kind:k}:this.create(t,Math.abs(Math.sin(p.yaw))>.7));
      }
    }
    this.controls(true);return true;
  }
  changeView(){
    const v=this.stage;
    this.walk=!this.walk;this.pointers.clear();this.drag=null;this.pinch=null;
    this.g.input.reset();this.g.refresh=0;v.dirty=true;v.focus=null;
    if(this.walk){
      if(this.pending){
        const a=this.pending,y=this.level?3.26:.04;
        outer:for(const back of [2.832,2.18,1.506,1.129]){
          for(const angle of [a.vertical?Math.PI/2:0,a.vertical?-Math.PI/2:Math.PI]){
            const p={...offset(a,angle,0,-back),y,yaw:angle,pitch:-.164};
            const start={...p,y:p.y+1.586},end={...a,y:y+1.48};
            if(v.w.safe(p)&&v.w.sight(start,end)>.91){
              Object.assign(v.walker,p,{vx:0,vz:0});break outer;
            }
          }
        }
      }else if(this.areaId){
        const a=v.w.rooms.areas.find(b=>b.id===this.areaId);
        v.placeWalker(a?.center);
      }else v.placeWalker();
    }
    v.updateGhost();this.controls(true);
  }
  openAdditions(key){
    this.key='';this.level=0;additionsMenu(this,key);
  }
  notice(message){
    this.g.tell(message,2.15,'warn');return true;
  }
  snapped(p){
    const s=this.snap,b=v=>+(Math.round(v/s)*s).toFixed(3);
    let x=b(p.x),z=b(p.z),bestX=Math.min(.207,s*.69),bestZ=bestX;
    for(const o of this.stage.w.homePlan.walls){
      if(o.custom&&o.custom===this.pending?.id||Math.abs(o.y-(this.level?4.781:1.567))>1.561)continue;
      if(o.d>o.w&&Math.abs(p.z-o.z)<o.d*.5+.153&&Math.abs(o.x-p.x)<bestX){bestX=Math.abs(o.x-p.x);x=o.x;}
      if(o.d<o.w&&Math.abs(p.x-o.x)<o.w*.5+.153&&Math.abs(o.z-p.z)<bestZ){bestZ=Math.abs(o.z-p.z);z=o.z;}
    }
    return {x,z};
  }
  create(t,vertical){
    return {id:'stud-'+id(),x:t.x,z:t.z,y:this.level?3.22:0,vertical,len:3,kind:this.selected,offset:0};
  }
  nearWall(at,max=Math.max(.179,13/this.stage.scale)){
    const walls=this.draft.data.walls.filter(a=>a.y===(this.level?3.22:0)&&nearestLine(at,a)<=max);
    return walls.sort((a,b)=>nearestLine(at,a)-nearestLine(at,b))[0];
  }
  cancelPick(){
    this.pending=null;this.selected='select';this.issue='';this.drag=null;this.areaId=0;
    this.stage.updateGhost();this.controls(true);
  }
  nextWall(h,a){
    h.walls=h.walls.filter(b=>b.id!==a.id);h.walls.push(a);
  }
  pick(a){
    this.pending={...a};this.selected=a.kind;
    const h=this.draft.home;this.nextWall(h,this.pending);
    const old=this.draft.base.walls.find(b=>b.id===a.id),existing=this.draft.data.walls.find(b=>b.id===a.id);
    const fee=o=>o?Math.max(0,wallPrice(o)-(old?wallPrice(old):0)):0;
    this.pendingPrice=this.q.cost+fee(a)-fee(existing);
    this.issue=wallValid(h,a,shellPlan(h),houseOccupants(this.g));
    this.stage.updateGhost();this.controls(true);
  }
  applySegment(){
    const a=this.pending;if(!a)return false;
    this.pick(a);if(this.issue){this.g.sound.play('thud',.64,.6);return false;}
    const h=this.draft.home;this.nextWall(h,a);
    const problem=quote(this.draft.base,design(h),houseOccupants(this.g),this.visitor).error;
    if(problem){this.issue=problem;this.stage.updateGhost();this.controls(true);return false;}
    this.cancelPick();this.applyEdit(h=>this.nextWall(h,a));return true;
  }
  erase(){
    if(!this.pending)return;
    const a=this.pending;
    if(this.visitor&&this.draft.base.walls.some(b=>b.id===a.id))return this.notice('Only the owner can remove this wall');
    this.cancelPick();this.applyEdit(h=>{h.walls=h.walls.filter(b=>b.id!==a.id);});
  }
  applyEdit(fn){
    if(this.before||this.offer)return;
    if(this.draft.edit(fn)){this.g.sound.play('thud',.572,1.46);this.g.sound.vibrate(9);}
    this.issue='';this.load();
  }
  pointer(phase,p,event){
    if(this.walk)return false;
    const v=this.stage,loc=v.onFloor(p.x,p.y),pt=this.snapped(loc);
    if(phase==='down'){
      this.pointers.set(p,p);
      if(this.pointers.size>=2){
        if(this.drag&&this.drag.mode!=='pan'){
          if(this.drag.old)this.pick(this.drag.old);
          else{this.pending=null;this.issue='';v.updateGhost();this.controls(true);}
        }
        const [a,b]=this.pointers.values();
        this.pinch={d:Math.max(9,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)*.5,y:(a.y+b.y)*.5};
        this.drag=null;return true;
      }
      let mode='pan',old=this.pending;
      if(!this.offer&&!this.before){
        if(old){
          const ends=snapEndpoints(old);
          const hit=ends.findIndex(o=>dist(o,loc)*v.scale<22);
          if(hit>=0)mode='end'+hit;
          else if(nearestLine(loc,old)*v.scale<=22)mode='move';
        }else if(this.wallTool)mode='new';
      }
      this.drag={p,at:pt,mode,old,cx:v.cx,cz:v.cz,start:loc};
      if(mode==='new')this.pick(this.create(pt,false));
      return true;
    }
    if(phase==='move'){
      if(this.pinch&&this.pointers.size>=2){
        const [a,b]=this.pointers.values(),d=Math.max(9,Math.hypot(a.x-b.x,a.y-b.y)),x=(a.x+b.x)*.5,y=(a.y+b.y)*.5;
        v.zoom(d/this.pinch.d,x,y);v.pan(v.cx-(x-this.pinch.x)/v.scale,v.cz-(y-this.pinch.y)/v.scale);
        this.pinch={d,x,y};return true;
      }
      const m=this.drag;if(!m||m.p!==p)return true;
      if(m.mode==='pan'){
        if(p.max>6)v.pan(m.cx-(p.x-p.x0)/v.scale,m.cz-(p.y-p.y0)/v.scale);
      }else if(m.mode==='new'){
        if(p.max>10){
          const vertical=Math.abs(pt.z-m.at.z)>Math.abs(pt.x-m.at.x);
          this.pick(segment(m.at,pt,vertical,this.pending));
        }
      }else if(m.mode==='move'){
        const x=m.old.x+(loc.x-m.start.x),z=m.old.z+(loc.z-m.start.z);
        this.pick({...m.old,...this.snapped({x,z})});
      }else{
        const other=snapEndpoints(m.old)[m.mode==='end0'?1:0];
        this.pick(segment(other,pt,m.old.vertical,m.old));
      }
      return true;
    }
    this.pointers.delete(p);
    if(this.pointers.size<2)this.pinch=null;
    const m=this.drag;if(!m||m.p!==p)return true;
    this.drag=null;
    if(phase==='cancel'){
      if(m.mode!=='pan'){if(m.old)this.pick(m.old);else{this.pending=null;this.issue='';}}
      v.updateGhost();this.controls(true);return true;
    }
    if(!this.before&&!this.offer&&m.mode==='pan'&&p.max<9&&!this.pending){
      const a=v.w.rooms.near(loc.x,loc.z,loc.y),wall=this.nearWall(loc);
      if(wall&&this.selected!=='finish')this.pick(wall);
      else if(a){
        this.areaId=a.id;
        if(this.selected==='finish'){this.selected='select';roomMenu(this,a);}
      }else{
        const zone=this.draft.data.zones.find(o=>within(loc,o,.247));
        if(zone)extensionMenu(this,zone.bay);
        else this.areaId=0;
      }
    }
    if(this.pending)this.checkPick(true);
    v.dirty=true;this.controls(true);return true;
  }
  checkPick(audible){
    if(!this.issue){
      const h=this.draft.home;this.nextWall(h,this.pending);
      this.issue=quote(this.draft.base,design(h),houseOccupants(this.g),this.visitor).error;
      if(this.issue){this.stage.updateGhost();this.controls(true);}
    }
    if(audible)this.g.sound.play(this.issue?'thud':'button',.424,1.14);
  }
  exit(){
    if(this.offer||!this.draft.changed&&!this.pending)return this.g.endActivity();
    this.g.confirm('Leave the architect?','This unbuilt plan will be discarded.',()=>this.g.endActivity(),'Discard',null,true);
  }
  dismiss(){
    if(this.offer){
      this.reply(false);this.g.endActivity();this.g.tell('Suggestion dismissed');
    }
  }
  reply(ok){
    const n=this.g.net;
    if(!this.offer)return;
    n.decisions=n.decisions.filter(s=>s!==this.offer);
    if(this.offer.who&&n.members.has(this.offer.who))n.event('planReply',{ok},this.offer.who);
  }
  review(){
    if(this.pending&&!this.applySegment())return;
    const g=this.g,net=g.net;
    if(this.before){this.before=false;this.load();}
    const q=this.q=this.totals();
    if(!q.pay.length&&!q.error)return g.tell('Start with a wall, a finish or a room');
    const p=g.open(this.visitor?'Suggest this plan?':'Review the work',{label:this.visitor?'Owner pays':money(g.s.cash)});
    const canBuild=()=>this.visitor||!g.store.blocked&&!g.store.replacing&&g.store.checkCurrent();
    const current=canBuild(),outdated='Open Backup to load the latest save';
    if(this.offer)p.body.append(bodyText('Proposed by '+this.offer.by));
    for(const o of q.pay)p.body.append(line(o.name,'',null,money(o.cost)));
    if(q.error)p.body.append(line('Check the plan',q.error,null,'Blocked','bad'));
    else if(!current)p.body.append(line('Household changed',outdated,null,'Paused','bad'));
    else if(!this.visitor&&g.s.cash<q.cost)p.body.append(line('Not enough cash','This draft stays open',null,money(q.cost-g.s.cash)+' short','bad'));
    if(!q.error)p.body.append(line('Total',this.visitor?'The homeowner reviews and pays':'Applied to the house immediately',null,money(q.cost),'selected'));
    const confirm=()=>{
      if(g.panel!==p||g.activity!==this)return;
      if(this.visitor){
        if(!net.guest)return this.notice('Rejoin the homeowner to send a plan');
        net.request('suggestPlan',{rev:this.draft.start,plan:this.draft.data},()=>{
          if(g.activity===this){g.close();g.endActivity();g.tell('Sent to the house computer');}
        });
        return;
      }
      if(!canBuild())return this.notice(outdated);
      if(net.guest||this.offer&&!net.decisions.includes(this.offer))return this.notice('That plan is no longer available');
      if(revision(g.s.home)!==this.draft.start||this.offer&&this.offer.rev!==JSON.stringify(g.s.home))return this.notice('The house changed. Reopen the architect.');
      const check=this.totals();
      if(check.error||q.cost!==check.cost)return this.notice(check.error||'Check the new price');
      if(this.itemOffer){
        const why=transition(g.s.home,this.offer.plan,houseOccupants(g));if(why)return this.notice(why);
        g.s.home.items=clone(this.offer.plan.items);
      }else{
        const receipt=settlePlan(g.s,this.draft.start,this.draft.data,houseOccupants(g),!!this.offer);
        if(receipt.error)return this.notice(receipt.error);
      }
      this.reply(true);g.close();g.endActivity();
      g.save();g.homeChanged(!this.itemOffer);g.sound.play('coin');g.sound.vibrate([9,30,15]);g.tell('House updated'+(q.cost?' · −'+money(q.cost):''),2.47,'reward');
    };
    p.footer.append(button('Back',()=>g.close()));
    if(this.offer)p.footer.append(button('Dismiss',()=>{g.close();this.dismiss();},'danger'));
    if(!q.error){
      const primary=button(this.visitor?'Send plan':q.cost?'Build '+money(q.cost):'Apply',confirm,'primary','check');
      primary.disabled=!current||!this.visitor&&g.s.cash<q.cost;p.footer.append(primary);
    }
  }
  finish(){
    this.pointers.clear();this.bar?.remove();this.stage?.dispose();this.stage=null;
    this.g.camReset=true;this.g.refresh=0;
  }
}
