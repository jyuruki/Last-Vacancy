import * as T from 'three';
import {seatTarget} from './seating.js';
import {Space} from './space.js';
import {group,box,cyl,rod,label,soft,lit,dispose,blob} from './kit.js';
import {cream,ink,brass,wood,oak,rug,table,crate,computer,lamp,seat,plant} from './props.js';
import {gunWall} from './armory-hooks.js';
import {packingDesk} from './packing-desk.js';
import {showParts} from './economy.js';
import {plateBoard} from './plate-board.js';
import {officeBack} from './plate-round.js';
import {gunArt,rangeArt} from './arsenal.js';
import {poseGear,showGear} from './crew-weapons.js';
import {rng,esc,money,clone,id} from './math.js';
import {el,button,bodyText,row,line,tabs,slider} from './interface.js';
import {destinations,venueInfo,freshPlan,lockReason,settleTrip} from './survival-data.js';
import {success,fail} from './net.js';
import {knownPlan} from './field-data.js';
import {ticketKey,tripResult,verifiesTrip,coversProgress} from './settlement.js';
import {paintFor,displayGun} from './career.js';
import {viewReport} from './field-journal.js';
import {installGalleryRange} from './quarantine.js';
import {officeShell,rangeRooms} from './quarantine-room.js';

const H=Math.PI/2,red='#a33637',wine='#672e35',tile='#28414a',ivory='#ffe2ad';
const warming='Checking the route…';
const planKey=p=>p.venue+'/'+p.seed+'/'+Number(p.chaos);

function motel(g){
  const desk=g.motel,w=new Space(g,'motel'),a=w.fixed;
  w.bounds=[-10.12,12.89,-22.61,7.54];w.spawn={x:0,y:0,z:6.321,yaw:0,pitch:-.084};
  w.lights.hemi.intensity=1.542;w.lights.sun.intensity=1.18;
  const wall='#3b5151';
  for(let i=-7;i<=12;i++)for(let j=-7;j<=6;j++)box(a,i+.5,-.08,j+.5,.998,.16,.998,(i+j)%2?'#895a48':'#714536');
  box(a,2.8,3.686,0,20.18,.17,14.34,'#412e31');
  for(let i=-2;i<=2;i++){
    box(a,i*3+.3,3.489,0,.17,.221,13.94,wood);
    box(a,i*3+.3,3.36,.61,.086,.047,7.467,lit('#ffe4ba'));
  }
  officeShell(g,w,wall);
  rangeRooms(g,w);
  w.block(-7.035,1.8,0,.252,3.6,14.14,wall);
  w.block(12.772,1.8,0,.258,3.6,14.14,wall);
  for(const s of [-1,1]){
    w.block(5.292,1.788,s*5.346,.308,3.586,3.181,wall);
    box(a,5.173,1.268,s*5.346,.185,.087,3.091,oak);
  }
  const counter=group(a,3.217,0,1.579);
  w.solid(3.217,.531,1.579,3.494,1.048,.979);
  box(counter,0,.496,0,3.373,.99,.927,wine);
  for(let i=0;i<21;i++)box(counter,(i-10)*.154,.463,.468,.125,.847,.066,wood);
  soft(counter,0,1.012,0,3.543,.107,1.022,'#dfac77');
  for(const y of [.102,.872])box(counter,0,y,.51,3.325,.04,.03,brass);
  label(counter,'SUPPLIES',0,.56,.545,2.104,.412,ivory,wine);
  computer(counter,.577,1.065,-.048,-.159,'Sundown');
  lamp(counter,-1.19,1.065,.067,.68,brass,true,true);
  for(let i=0;i<3;i++)crate(counter,-.608,1.065+i*.141,-.147,.28);
  w.focus('counter',3.217,1.26,2.09,'Supply counter',()=>g.supply(true,1),{r:2.825,size:1.117});
  w.focus('counterRear',3.217,1.26,1.082,'Supply counter',()=>g.supply(true,1),{r:2.416,size:1.028});
  const board=group(a,-2.999,0,-3.27,-.0);
  for(const s of [-1,1]){box(board,s*1.265,1.427,0,.128,2.834,.165,wood);box(board,s*1.265,.08,0,.267,.15,1.21,oak);}
  soft(board,0,1.776,0,3.058,2.078,.189,brass);
  box(board,0,1.775,.103,2.926,1.97,.039,'#234347');
  box(board,0,1.438,.126,2.668,.951,.026,'#b1966d');
  const random=rng(13776),points=[];
  for(let i=0;i<7;i++){
    const x=(i-3)*.377,y=1.211+(i%2)*.375+random()*.11;points.push([x,y+.12,.225]);
    box(board,x,y,.158,.388,.34,.031,cream,0,random()*.33-.14);
    box(board,x,y+.006,.179,.315,.244,.008,['#bf5943','#57808c','#d4a35d','#597b5d','#98679c','#674873','#464960'][i]);
    label(board,''+(i+1),x,y,.187,.172,.159,cream);
    blob(board,x,y+.128,.21,.029,.029,.026,red,true);
    if(i)rod(board,points[i-1],points[i],.012,red,6);
  }
  label(board,'PLAN A TRIP',0,2.413,.143,2.457,.412,'#fbd098',null,0,'Headland');
  w.solid(-2.999,1.42,-3.27,2.977,2.852,.581,{owner:'planning'});
  w.focus('planning',-2.999,1.525,-2.988,'Planning board',()=>desk.board(),{r:3.039,size:1.24,sub:()=>desk.info().name});
  let placard,prev;
  w.update.push(()=>{
    const text=desk.info().name;
    if(text!==prev){prev=text;if(placard)dispose(placard);placard=label(w.dynamic,text,-2.999,.851,-3.11,2.62,.239,cream);}
  });
  for(let i=0;i<2;i++){
    const x=1.98+i*1.73,z=-5.904;
    table(a,x,z,1.633,.992,.94,oak);
    w.solid(x,.466,z,1.66,.964,1.002);
    const key=i?'optics':'tune',tag=i?'OPTICS':'TUNING';
    label(a,tag,x,1.855,-6.766,1.505,.382,ivory,wine);
    if(i){
      for(let j=0;j<3;j++){box(a,x-.502+j*.5,1.056,z,.245,.203,.155,ink);cyl(a,x-.502+j*.5,1.257,z,.11,.23+(j*.055),ink,10,1,H);cyl(a,x-.502+j*.5,1.257,z+.128+j*.0275,.083,.016,lit('#8bbdb5'),10,1,H);}
    }else{
      box(a,x,.955,z,1.383,.029,.66,tile);
      const gun=gunArt('Carbine');a.add(gun);gun.position.set(x+.032,1.046,z);gun.rotation.set(0,H,H,'ZXY');
      lamp(a,x-.612,.952,z-.257,.661);
    }
    w.focus(key,x,1.195,z+.41,i?'Optics shelf':'Tuning bench',i?()=>g.supply(true,2):()=>g.tune(),{r:2.542,size:.664});
  }
  packingDesk(g,w);
  for(const x of [2.482,3.528]){
    seat(a,x,5.967,Math.PI,'chair',wine);w.solid(x,.484,5.967,.853,1.02,.737,{owner:'wait'+x});
    seatTarget(g,w,'wait'+x,x,.838,5.699,'Sit',[x,0,5.951,0],{r:1.925});
  }
  plant(a,4.579,0,5.942,1.51);w.solid(4.579,.486,5.942,.69,1.12,.71);
  // Adjustable steel wall hooks display the actual equipped state.
  const rangeWall=group(a,officeBack,0,0,-H);
  rangeArt(w,rangeWall,officeBack,0,H,'motel');plateBoard(w,rangeWall);
  label(a,'PRACTICE',5.376,3.165,0,3.174,.481,ivory,wine,-H);
  w.focus('practiceWall',6.45,1.164,0,'Practice range',()=>g.pickRange(),{r:3.05,size:1.484,sub:()=>g.plateNotice('motel')});
  gunWall(g,w);
  rug(a,0,3.828,2.105,4.668,red);rug(a,0,-3.582,2.111,5.657,wine);
  for(let j=0;j<3;j++)for(const t of [-1,1])box(a,t*.121,.041,-1.548-j*1.286,.318,.018,.054,'#f8cf87',t*-.47);
  w.door('motelExit',0,0,6.816,Math.PI,{width:2.146,height:2.596,portal:'foyer',exit:{x:-3.04,y:0,z:-3.44,dir:Math.PI},name:'Back to Foyer',badge:'Foyer',color:red});
  const gate=w.gate=w.door('departure',0,0,-6.838,0,{width:2.146,height:2.596,portal:'survival',exit:{x:0,y:0,z:0,dir:0},
    name:'Open the back door',color:wine,badge:'Depart',trim:brass,auto:8,
    locked:()=>!desk.ready||desk.blocked(),before:()=>{
      if(desk.blocked()){g.tell('Waiting for the crew to return');return false;}
      if(desk.ready)return true;
      if(desk.error)desk.prepare();g.tell(desk.status);return false;
    }});
  gate.focus.sub=()=>desk.blocked()?'Waiting for the crew':desk.ready?desk.room:desk.status;
  label(a,'LAST VACANCY',0,3.121,-6.786,3.58,.416,'#ff9380',null,0,'Headland');
  for(const x of [-1.236,1.236])box(a,x,1.278,-6.688,.031,2.536,.045,lit('#ff7e5a'));
  for(const [x,y,z,c] of [[0,2.693,-5.77,'#ff694e'],[-4.595,2.827,1.05,'#ffbd69'],[4,2.998,1,'#ffc393']]){
    const bulb=new T.PointLight(c,8.67,5.88,1.72);bulb.position.set(x,y,z);w.scene.add(bulb);
  }
  return w.finish();
}
class Office{
  constructor(g){
    this.g=g;this.ready=false;this.preparing=null;this.room='';this.status=warming;this.error='';this.queued=new Map();
    this.plan=freshPlan();this.revision=0;this.session=id();this.releaseAt=0;
  }
  info(){return venueInfo[this.plan.venue];}
  blocked(){
    return this.g.net.guest&&!!this.g.s.receipts['lv/'+this.session+'-'+this.g.s.id];
  }
  configure(plan,remote=false,session=id()){
    const g=this.g;
    if(this.trip&&!this.trip.done)return;
    if(!remote){
      if(g.net.guest)return g.tell('The host is choosing our route');
      if(this.queued.size||g.net.host&&g.net.people('survival').length)return g.tell('Bring the group back to the office first');
      const reason=lockReason(g.s,plan.venue,plan.chaos);if(reason)return g.tell(reason);
    }
    if(g.activity?.id==='entry')g.activity.back();
    this.unload();this.plan=plan;this.session=session;
    if(this.visited())this.prepare();
    if(!remote)g.net.setup();
  }
  visited(){
    const g=this.g;return !this.blocked()&&(g.world.id==='motel'||g.world.id==='survival'||
      g.net.host&&(g.net.people('motel').length>0||g.net.people('survival').length>0));
  }
  unload(){
    this.revision++;this.abort?.abort();this.abort=null;this.preparing=null;
    this.ready=false;this.room='';this.status=warming;this.error='';this.g.travel.drop('survival');this.queued.clear();
  }
  prepare(){
    if(this.ready)return Promise.resolve(this.g.travel.spaces.get('survival'));
    if(this.preparing)return this.preparing;
    const rev=this.revision,abort=this.abort=new AbortController();
    const g=this.g,plan=clone(this.plan);
    this.status=warming;this.error='';
    const check=()=>rev===this.revision&&!abort.signal.aborted;
    this.preparing=(async()=>{
      try{
        const office=await g.travel.space('motel');
        const lib=await import('./trip.js');if(!check())return;
        this.status='Building the starting room…';
        const w=await lib.buildSite(g,plan,abort.signal,message=>{if(check())this.status=message;});
        if(!check()){w?.free();return;}
        const gate=office.gate;
        gate.exit={...w.spawn,dir:w.spawn.yaw};this.room=w.roomName;
        g.travel.spaces.set('survival',w);this.ready=true;this.status=this.room;this.module=lib;
        if(gate.open)g.prepareDoor(gate);
        this.g.refresh=0;
        return w;
      }catch(e){
        if(check()){
          this.preparing=null;this.error=e.message;this.status='Route interrupted · Tap to retry';
          console.error('Trip preparation failed',e);
        }
      }
    })();
    return this.preparing;
  }
  board(tab=0){
    const g=this.g,plan=this.plan,info=this.info(),s=g.s;
    const p=g.open('Departure board',{label:g.net.guest?'Host selects':plan.chaos?'Chaos':'Classic'});
    const sign=el('div','boarding'),txt=el('b','',esc(info.name)),status=el('span');
    sign.append(txt,status);p.body.append(sign);
    let last='';
    const refresh=()=>{
      if(plan!==this.plan)return this.board(tab);
      const statusText=(this.ready?'Start in '+this.room:this.status)+' · Seed '+plan.seed;
      if(last!==statusText){status.textContent=last=statusText;}
    };
    p.tick=refresh;refresh();
    p.body.append(tabs(['Destination','Mode','Seed book'],tab,this.board.bind(this)));
    if(tab===0){
      for(const d of destinations){
        const why=lockReason(s,d.id,plan.chaos);
        const best=(plan.chaos?s.lv.chaos:s.lv.best)[d.id]||0;
        p.body.append(line(d.name,why||d.hint,why||g.net.guest?null:()=>{
          if(d.id!==plan.venue)this.configure(freshPlan(d.id,plan.chaos));
          else g.close();
        },why?'Locked':best+' clear'+(best===1?'':'s'),d.id===plan.venue?'selected':''));
      }
    }else if(tab===1){
      for(const [i,k] of ['Classic','Chaos'].entries()){
        const why=lockReason(s,plan.venue,!!i);
        p.body.append(line(k,why||(i?'Escalating waves with a team draft after each clear.':'Fight, explore, improve and survive.'),g.net.guest||why?null:()=>{
          this.configure({...plan,chaos:!!i});
        },i===Number(plan.chaos)?'Selected':'',i===Number(plan.chaos)?'selected':''));
      }
      if(!g.net.guest)p.body.append(slider('Chase speed',g.opt.chase,.5,2,.1,n=>{g.opt.chase=n;g.store.options();}));
    }else{
      if(!g.net.guest){
        const input=el('input','baytext');input.type='text';input.placeholder='Enter a seed';input.maxLength=26;input.value=plan.seed;
        p.body.append(row(input,button('Replay',()=>{
          if(!/^[a-zA-Z0-9_-]{1,26}$/.test(input.value))return g.tell('Use 1–26 letters, digits, underscores or hyphens');
          this.configure(freshPlan(plan.venue,plan.chaos,input.value));
        })));
      }
      p.body.append(line('Save this seed',info.name+' · '+plan.seed,()=>{
        if(!s.lv.seeds.some(a=>planKey(a)===planKey(plan)))s.lv.seeds.unshift(clone(plan));
        g.save();this.board(2);
      },'Save'));
      for(const [i,record] of [s.lv.lastPlan,...s.lv.seeds].entries())if(record){
        p.body.append(line((i?'':'Last · ')+venueInfo[record.venue].name,record.seed+' · '+(record.chaos?'Chaos':'Classic'),g.net.guest?null:()=>this.configure(clone(record)),'Replay'));
      }
    }
    if(!g.net.guest)p.footer.append(button('Fresh layout',()=>this.configure(freshPlan(plan.venue,plan.chaos))));
    p.footer.append(button('Done',()=>g.close(),'primary'));
  }
  step(dt){
    if(!this.g.world)return;
    if(this.claimAt&&this.g.elapsed>=this.claimAt&&this.resume&&!this.returning){this.home(this.resume.t,'Connection lost');return;}
    for(const key of this.queued.keys())if(this.g.net.actor(key)?.space!=='survival')this.queued.delete(key);
    if(this.returning)return;
    if(this.visited()){
      this.releaseAt=this.g.elapsed+25;
      if(!this.preparing&&!this.error&&!this.ready)this.prepare();
    }else if(this.releaseAt&&this.g.elapsed>this.releaseAt&&!this.trip){
      this.unload();this.releaseAt=0;
    }
  }
  stage(t,final=false){
    const g=this.g,prior=g.s.lv.pending;
    if(!t||Object.hasOwn(g.s.receipts,ticketKey(t)))return false;
    const same=prior?.run===t.run;
    const ticket=this.trip?.ticket;
    if(ticket&&!verifiesTrip(t,ticket,g.s.id))return false;
    if(!ticket&&g.net.guest&&this.trip&&!verifiesTrip(t,this.trip.mine,g.s.id))return false;
    if(same&&(prior.completed&&!final||!coversProgress(t,prior)))return false;
    g.s.lv.pending=tripResult(t);
    const issued=ticket?.issued||(same&&prior.issued);
    if(issued)g.s.lv.pending.issued=issued;
    if(final)g.s.lv.pending.completed=true;
    return true;
  }
  checkpoint(t,final=false){
    if(this.stage(t,final))return this.g.save();
  }
  sendResult(member,reason){
    if(member.settled)return;
    member.settled=true;
    return this.g.net.deliver(member.id,ticketKey(member.t),{kind:'trip',t:tripResult(member.t),reason});
  }
  async accept(key,body){
    const g=this.g;
    if(!key.startsWith('lv/')||!body.t||key!==ticketKey(body.t)||!key.endsWith('-'+g.s.id))return false;
    if(Object.hasOwn(g.s.receipts,key))return g.store.reward(key,()=>false);
    const active=this.trip?.mine||this.resume?.t;
    const pending=g.s.lv.pending;
    const source=this.trip?.ticket?.run===body.t.run?this.trip.ticket:
      pending?.run===body.t.run?pending:active;
    if(!verifiesTrip(body.t,source,g.s.id)||!coversProgress(body.t,pending))return false;
    const reason=body.reason==='Crew down'?'Crew down':'Retreated';
    const t=tripResult(body.t);
    if(active?.run===t.run)return this.home(t,reason);
    return settleTrip(g.store,t,reason);
  }
  // Before all four cross, the group can reconsider without using a receipt
  // or completing a zero-wave game. Discard the unstarted simulation only.
  async withdraw(message){
    const g=this.g,trip=this.trip;
    if(!trip||this.returning)return;
    this.trip=null;trip.done=true;this.returning=true;
    await g.go('motel',{x:0,y:0,z:-4.36,yaw:Math.PI});
    this.unload();this.returning=false;
    if(this.upcoming)this.follow(this.upcoming);
    if(message)g.tell(message);
  }
  follow(route,initial=false){
    const g=this.g;
    if(!knownPlan(route?.plan)||typeof route.session!=='string'||!/^[a-zA-Z0-9_-]{1,76}$/.test(route.session))return;
    if(this.returning||this.trip&&this.session!==route.session){this.upcoming=route;return;}
    this.upcoming=null;
    if(initial||this.session!==route.session)this.configure(route.plan,true,route.session);
    if(!initial)return;
    const resume=this.resume,arrive=route.active&&!this.blocked()&&!route.settled;
    if(resume&&(!arrive||resume.session!==route.session)){
      this.upcoming=route;
      if(!route.settled)this.home(resume.t,'Connection lost');
      else this.claimAt=g.elapsed+4.5;
      return;
    }
    if(!arrive)return;
    g.close();g.tell(resume?'Rejoining the crew…':'Reaching the group…',4);
    this.prepare().then(w=>{
      if(!g.net.guest||this.session!==route.session||this.trip||this.returning||this.blocked())return;
      if(w)g.go('survival');
      else if(resume)this.resumeDialog();
      else g.tell('Enter the office to retry loading this trip.',4,'warn');
    });
  }
  interrupted(context){
    const g=this.g,trip=this.trip;
    if(this.returning)return;
    if(trip){
      trip.done=true;this.trip=null;
      if(trip.started||g.s.lv.pending?.run===trip.mine.run){
        const checkpoint=g.s.lv.pending;
        const latest=checkpoint?.run===trip.mine.run&&!coversProgress(trip.mine,checkpoint)?checkpoint:trip.mine;
        this.resume={t:tripResult(latest),...context,session:this.session};
      }
    }
    if(this.resume)context.handled=true;
    // Party.reset first takes the visitor out of the shared house and restores
    // their own town. Never dispose the combat scene while it is still current.
    queueMicrotask(()=>{
      if(g.net.guest||this.returning)return;
      this.configure(freshPlan());
      if(!this.resume)return;
      if(context.how==='lost')this.resumeDialog();
      else this.home(this.resume.t,context.how==='quit'?'Retreated':'Party closed');
    });
  }
  resumeDialog(){
    const {g,resume}=this;if(!resume)return;
    const p=g.open('Connection lost',{label:'Last Vacancy',pause:true,lock:true});
    const previous=g.net.status,status=bodyText('');
    p.body.append(line(venueInfo[resume.t.plan.venue].name,resume.t.cleared+' cleared · Room '+resume.code,null,money(resume.t.cash)),
      bodyText('Rejoin with this kit or end the trip and keep what you earned.'),status);
    const back=button('End trip',()=>{
      if(g.net.connecting)g.net.leave();
      this.home(resume.t,'Connection lost');
    });
    const join=button('Rejoin',()=>{
      if(g.net.guest)this.follow({plan:resume.t.plan,session:resume.session,active:true},true);
      else g.net.connect(resume.code,resume.host);
    },'primary','party');
    p.footer.append(back,join);
    p.tick=()=>{
      join.disabled=g.net.connecting;
      const info=g.net.connecting?'Connecting…':g.net.status===previous?'':g.net.status||'';
      if(status.textContent!==info)status.textContent=info;
      status.hidden=!info;
    };
  }
  async home(t,reason){
    const g=this.g;
    if(this.returning)return false;
    this.returning=true;this.resume=null;this.claimAt=0;
    this.checkpoint(t,true);
    const primary=this.trip;this.trip=null;
    if(primary)primary.done=true;
    if(g.world.id==='survival')await g.go('town');
    const saved=await settleTrip(g.store,t,reason);
    this.unload();
    if(!g.net.guest){
      this.plan=freshPlan(this.plan.venue,this.plan.chaos);this.session=id();
      if(t.trophies.length&&g.s.home.additions.includes('trophy'))g.homeChanged();
      else g.net.setup();
    }
    this.returning=false;
    if(this.upcoming&&g.net.guest)this.follow(this.upcoming);
    this.upcoming=null;
    const d=venueInfo[t.plan.venue],report=g.s.reports[0];
    const p=g.open(reason,{label:'Back in Briar Bay'});
    p.body.append(el('div','boarding','<b>'+esc(d.name)+'</b><span>'+t.cleared+(t.cleared===1?' wave':' waves')+' cleared · '+t.kills+(t.kills===1?' kill':' kills')+' · Seed '+esc(t.plan.seed)+'</span>'),
      line('Taken home',showParts(t.parts)||'Equipment checked',null,'+'+money(t.cash)));
    if(!saved)p.body.append(bodyText('Storage unavailable. Keep this tab open and export a backup.'));
    if(report?.unlock)p.body.append(line('Route available',report.unlock));
    if(report?.overflow)p.body.append(line('Overflow · Personal bag',showParts(report.overflow)));
    if(report?.newPlan)p.body.append(line('New plan · '+report.newPlan,'Rebuild at Second Tide in town'));
    if(t.trophies.length)p.body.append(line('Trophies',t.trophies.join(' · ')));
    if(report?.field){
      const f=report.field;
      if(f.marks.length)p.body.append(line('Achievements',f.marks.join(' · ')));
      if(f.unlocks.length)p.body.append(line('New finishes',f.unlocks.map(([key,k])=>paintFor(key).name+' · '+(k==='all'?'All equipment':displayGun(k))).join(' / '),()=>g.report(3),'Mastery'));
      p.body.append(line('Trip report',f.stats.headshots+' lethal headshots · '+f.stats.revives+' revivals',()=>viewReport(g,report),'Details'));
    }
    p.footer.append(button('Stay home',()=>g.close()),button('Back to the office',()=>g.go('motel'),'primary'));
    return saved;
  }
  enter(w,old,door){
    const g=this.g;
    g.renderer.toneMapping=w.native?T.ACESFilmicToneMapping:T.NoToneMapping;
    g.renderer.toneMappingExposure=w.native?1.19:1;
    if(w.id!=='survival')return;
    if(w.hasEntry&&old?.id==='motel'&&door===old.gate){
      g.begin(new this.module.EntryStep(g,this,w,old));return;
    }
    this.commit(w);
  }
  commit(w){
    const g=this.g;
    if(g.activity?.id==='entry')g.endActivity(true);
    const trip=this.trip=new this.module.Trip(g,w,this);
    g.begin(trip);
    if(!g.net.guest){
      for(const [k,v] of this.queued)trip.join(k,v);
      this.queued.clear();
    }
    g.net.announce();
  }
}
// Requests and the host's own step through the door can cross in flight.
// Resolve the guest against the current roster, never against a stale pose.
export function cancelWaiting(desk,actor,session){
  const trip=desk.trip;
  if(actor.space!=='survival'||session!==desk.session)return fail('The group has changed routes');
  if(trip?.started)return fail('The trip has begun · Leave from the field menu');
  if(trip?.myId===actor.id)return fail('Return with the crew');
  desk.queued.delete(actor.id);
  if(trip?.members.has(actor.id))trip.depart(actor.id);
  return success({office:true});
}
export function tripForPeer(frame,id){
  if(!frame?.roster?.some(a=>a.id===id))return;
  const roster=frame.roster.map(a=>{
    if(a.id===id)return a;
    const {health,maxHealth,revive,respawn,cardDue}=a.status;
    const view={id:a.id,status:{health,maxHealth,revive,respawn,cardDue}};
    if(a.gesture)view.gesture=a.gesture;
    return view;
  });
  return {...frame,roster};
}
export function installMotel(g){
  installGalleryRange(g);
  const desk=g.motel=new Office(g);
  g.factories.motel=motel;
  g.factories.survival=async()=>{
    const w=await desk.prepare();if(!w)throw Error('Could not prepare a room');return w;
  };
  const net=g.net;
  net.collect('trip',(key,body)=>desk.accept(key,body));
  net.channel('lv',{
    setup:to=>({plan:desk.plan,session:desk.session,active:!!desk.trip?.started,settled:!!desk.trip?.left.get(to)?.settled||
      !!to&&Object.values(g.s.outbox).some(o=>o.to===to&&o.body.kind==='trip')}),
    load:(v,initial)=>desk.follow(v,initial),
    write:()=>desk.trip?.snapshot(),
    forPeer:tripForPeer,
    awake:actor=>{if(actor.space==='survival')desk.trip?.restoreMember(actor);},
    intent:()=>desk.trip?.site?.travel.intent(),
    anchor:(actor,next,input)=>desk.trip?.site?.travel.anchor(actor,next,input),
    read:data=>desk.trip?.receive(data),
    leave:(k,how)=>{if(how!=='away')desk.queued.delete(k);desk.trip?.depart(k,how);},
    closed:(guest,context)=>{if(guest)desk.interrupted(context);},
    prop:showGear,
    previewPose:(a,rig)=>a.space==='survival'?poseGear(rig,a,desk.trip||{time:g.elapsed}):null,
    pose:(a,rig)=>{
      if(a.space!=='survival'||!a.held?.startsWith('lv/')||!desk.trip)return;
      const travel=desk.trip.site?.travel,boarding=travel?.pose(a.id,rig);if(boarding)return boarding;
      return {...poseGear(rig,a,desk.trip),pos:travel?.rail?.position(a.id)};
    }
  });
  net.handle('lvJoin',(a,data)=>{
    if(a.space!=='survival'||data.session!==desk.session)return fail('The group has changed routes');
    if(!desk.trip){desk.queued.set(a.id,data);return success({waiting:true});}
    return desk.trip.join(a.id,data);
  });
  net.handle('lvWait',(a,data)=>cancelWaiting(desk,a,data.session));
  net.handle('lv',(a,data)=>{
    if(!desk.trip||desk.trip.done||!desk.trip.members.has(a.id)||a.space!=='survival')return fail('Waiting for the crew');
    return desk.trip.request(a,data);
  });
  net.on('lvEvent',data=>{
    if(data.session!==desk.session)return;
    if(data.kind==='withdraw'&&g.net.guest&&g.activity?.id==='entry')g.activity.back();
    else desk.trip?.event(data);
  });
  g.systems.push({
    enter:(w,old,door)=>{
      if(old?.id==='practice'&&w!==old)g.travel.drop('practice');
      desk.enter(w,old,door);
      if(w.id==='practice')w.startDrill();
    },tick:dt=>desk.step(dt),
    loaded:async()=>{
      const pending=g.s.lv.pending;
      if(pending)await settleTrip(g.store,pending,'Recovered checkpoint').then(ok=>{if(ok)g.tell('Last checkpoint recovered · Check your journal',4);});
    }
  });
}
