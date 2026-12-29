import {clamp,dist} from './math.js';
import {cyl,lit} from './kit.js';
import {actorWindow} from './passage.js';
import {findLanding} from './bell-arrival.js';
import {keepEvade} from './bell-evade.js';
import {contact} from './bell-contact.js';
import {success,fail,inRange} from './net.js';
import {knightLook,knightPose} from './bell-arms.js';
import {pourBowl} from './bell-devices.js';
import {bellCity} from './bell-city.js';
import {vault} from './bell-vault.js';
import {BellArena,packetHero} from './bell-fight.js';
import {ensureKnight,makeLoadout,readLoadout,awardBell,rollFind,forge,legendaryChoice,weapons,nameOf} from './bell-data.js';
import {routes,rituals,publicCity,expedition,recordClear,layoutOK,cityExit,bellOpen,isBell,keyFor} from './bell-routes.js';
import {Knight} from './bell-mode.js';
import {openBook,inspectStall,expeditionDoor} from './bell-book.js';

export function installBell(g){
  const bell=g.bell=new Campaign(g);
  g.factories.bell=bellCity;
  for(const k in routes)g.factories['route:'+k]=vault;
  g.systems.push(bell);
}
const empty=()=>({time:0,heroes:[],foes:[],hazards:[],shots:[],states:{}});
export function visibleKnights(view){
  const out=empty();
  out.heroes=view.heroes.map(({id,look,slot,action,swing,progress,hit,guard,down,wait,rising,drawing,draw,nock,wide,full,clash,plant,dodgeYaw,lead,flight})=>
    ({id,look:look.map((item,i)=>i>=4||i===slot?item:[]),slot,action,swing,progress,hit,guard,down,wait,rising,drawing,draw,nock,wide:guard&&wide||undefined,full:guard&&full||undefined,
      clash,plant,dodgeYaw:action==='evade'?dodgeYaw:undefined,lead,flight:action==='evade'?flight:undefined}));
  return out;
}
const publicHero=h=>({items:h.look.map(([design,tier])=>({design,tier})),slot:h.slot});
export function ladle(rig,h,subject){
  const pour=subject?.type==='mould',take=subject?.type==='pot';
  const show=!!h?.carry||pour&&h.progress<.841;
  if(!show){if(rig.bowl){rig.bowl.visible=false;rig.brass.visible=false;}return;}
  if(!rig.bowl){
    rig.silhouette?.(false);
    rig.bowl=pourBowl(rig.rig);rig.brass=cyl(rig.rig,0,0,0,.034,.296,lit('#ffb32e'),7,.765);
  }
  const v=h.progress||0,tilt=pour?clamp((v-.182)*3.472)*clamp((.842-v)*4.124):0;
  const lift=pour?1:take?clamp((1-v)*2.324):0;
  rig.bowl.visible=true;rig.bowl.position.set(.037,1.054+lift*.223,.546+lift*.187);
  rig.bowl.rotation.x=tilt*1.037;
  rig.brass.visible=tilt>.482;
  if(rig.brass.visible){rig.brass.position.set(.119,1.13,.923);rig.brass.scale.y=.208*tilt;}
}
class Campaign{
  constructor(g){
    const n=g.net;this.g=g;ensureKnight(g.s.bell);
    this.zones=new Map();this.views={};this.crossings=new Map();this.dirty=false;this.retired=[];
    this.shared=null;this.local=readLoadout(makeLoadout(g.s.bell));this.blank=empty();
    this.io={
      remote:id=>id!==g.s.id,
      effect:(area,e)=>{if(!n.host){if(g.world?.id===area)this.effect(e);return;}
        for(const a of this.inArea(area))if(dist(a,e)<41)n.event('bfx',e,a.id);},
      hint:(who,text)=>n.event('bmsg',text,who),
      clear:(z,group)=>this.clear(z,group),
      respawn:(h,entry)=>{if(h.id!==g.s.id)Object.assign(h.p,entry);},
      save:reason=>{if(reason!=='effort')this.dirty=true;g.save();},
      marketChest:(h,o)=>this.chest(h,o),
      find:(z,h,o)=>this.find(z,h,o),
      exit:h=>n.event('bback',keyFor(h.p.space),h.id)
    };
    n.grant('bell',awardBell);
    n.on('bfx',e=>this.effect(e));n.on('bmsg',msg=>g.tell(msg,2.449));
    n.on('bback',k=>this.returnCity(k));
    n.on('bstate',state=>{if(n.guest)this.sync(state);});
    n.handle('bell',(a,d)=>this.command(a,d));
    n.handle('expedition',(a,d)=>this.depart(a,d));
    n.handle('claimBlade',(a,d)=>this.takeLegend(a,d));
    n.channel('bell',{
      setup:()=>publicCity(this.city),load:(p,initial)=>{if(initial)this.purge();this.sync(p);},
      write:()=>this.views,
      intent:()=>g.activity?.id==='knight'&&g.activity.evade?.pin?1:undefined,
      anchor:(a,next,rolling)=>keepEvade(this.zones.get(a.space)?.heroes.get(a.id),a,next,rolling),
      forPeer:(v,k)=>{
        const a=n.actors.get(k);
        if(!a||a.away)return {};
        if(v[a.space])return {[a.space]:v[a.space]};
        if(a.space==='foyer'&&v.bell){
          const w=g.travel.spaces.get('foyer');
          const heroes=w&&v.bell.heroes.filter(h=>actorWindow({world:w,p:a},n.actor(h.id)));
          if(heroes?.length)return {bell:visibleKnights({heroes})};
        }
        return {};
      },
      read:views=>{this.views=views||{};},
      leave:who=>{this.crossings.delete(who);const a=n.actors.get(who);if(a?.away)return;for(const z of this.zones.values())z.heroes.delete(who);},
      closed:wasGuest=>{
        if(wasGuest){this.shared=null;this.purge();}
        else if(g.avatar?.kind==='bell')g.makePlayer();
      },
      outfit:a=>{const h=this.heroFor(a);return h?.look?knightLook(publicHero(h),n.members.get(a.id)?.crest):null;},
      previewPose:(a,rig)=>{
        const h=this.heroFor(a);if(h?.look)return knightPose(rig,h,g.elapsed,{...a,...rig.loc},publicHero(h));
      },
      pose:(a,rig)=>{
        const h=this.heroFor(a);if(!h)return;
        const o=contact(g,h);ladle(rig,h,o);
        return knightPose(rig,h,g.elapsed,{...a,...rig.loc},publicHero(h),o);
      }
    });
  }
  get city(){return this.g.net.guest&&this.shared||this.g.s.bell;}
  get bookHero(){return this.g.s.bell;}
  route(key){return this.city.routes[key];}
  live(space=this.g.world?.id){return this.views[space]||this.blank;}
  heroFor(a){return isBell(a.space)?this.live(a.space).heroes.find(h=>h.id===a.id):null;}
  me(){return this.live().heroes.find(h=>h.id===this.g.s.id);}
  dress(w){w.outfit=()=>knightLook(this.local,this.g.net.members.get(this.g.s.id)?.crest);}
  inArea(space){return this.g.net.roster().filter(a=>a.space===space);}
  busy(key){
    const now=performance.now();
    for(const [id,t] of this.crossings)if(t.until<now)this.crossings.delete(id);
    return this.inArea('route:'+key).length>0||[...this.crossings.values()].some(t=>t.key===key);
  }
  purge(){
    this.bookmark='';this.zones.clear();this.views={};this.crossings.clear();
    for(const k of [...this.g.travel.spaces.keys()])if(isBell(k)&&this.g.world?.id!==k)this.g.travel.drop(k);
  }
  sync(s){
    if(!s)return;
    const prev=this.shared;this.shared=s;
    for(const key in routes)if(prev?.routes[key]?.id!==s.routes[key]?.id)this.unload(key);
    const city=this.g.travel.spaces.get('bell');
    if(city&&this.g.world!==city)city.tick(3,this.g.p);
    this.g.refresh=0;
  }
  changeState(){
    if(this.g.net.guest)return;
    this.dirty=false;
    if(this.g.net.host)this.g.net.event('bstate',publicCity(this.city));
    const city=this.g.travel.spaces.get('bell');
    if(city&&this.g.world!==city)city.tick(3,this.g.p);
    return this.g.save();
  }
  unload(key){
    const id='route:'+key;
    if(this.g.world?.id===id)return;
    this.zones.delete(id);delete this.views[id];this.g.travel.drop(id);
  }
  effect(e){
    const a=this.g.activity;if(a?.id==='knight')a.view.effect(e);
  }
  pay(who,key,body){
    return this.g.net.pay(who,'bell/'+key,{...body,kind:'bell',cash:0});
  }
  chest(h,o){
    const c=this.city,marks=c.claims[o.id]??={};
    if(marks[h.id]||!c.districts[o.side]?.done)return;
    const id=c.cityId+'/'+o.id;marks[h.id]=true;
    const ledger=c.ledger[h.id]??={keys:{},slots:[]};
    ledger.keys[o.side]=(ledger.keys[o.side]||0)+1;
    this.pay(h.id,id,{name:'Market key · '+routes[o.side].place,chest:{id,owner:c.cityId,side:o.side}});
  }
  find(z,h,o){
    const r=z.route,all=r.claimed[o.id]??={};
    if(all[h.id])return;all[h.id]=true;
    const mark=r.id+'/'+o.id,item=rollFind(mark,h.id,1);
    this.pay(h.id,mark,{name:nameOf(item)+' · +7 knight XP',item,heroXP:7,mark});
  }
  takeLegend(a,{key,index}){
    if(!['quay','ward'].includes(key)||!Number.isInteger(index)||!weapons[index])return fail('Unknown weapon');
    const c=this.city,market=c.ledger[a.id],slot=weapons[index],s=routes[key].side;
    if(!inRange(a,'bell',{x:s*(35.854+index*4.272),y:0,z:3.63},3.11))return fail('Move closer to the stall');
    const h=this.zones.get('bell')?.heroes.get(a.id);
    if(!h?.safe||h.down||!c.districts[key]?.done)return fail('The market is unsafe');
    if(!market?.keys[key]||market.slots.includes(slot))return fail('Open a strongbox or choose a different weapon');
    market.keys[key]--;market.slots.push(slot);
    const uid=c.cityId+'/stall/'+key+'/'+slot;
    const item=forge(legendaryChoice(slot,key),3,uid);
    this.pay(a.id,uid,{name:nameOf(item)+' · Legendary',item,market:{owner:c.cityId,side:key,slot}});
    return success();
  }
  clear(z,group){
    const state=z.route||this.city,key=group.key,city=this.city,q=group.where,route=z.route;
    const won=q.kind==='guardian',secret=q.kind==='treasury',major=key.endsWith('captain')||key==='watch';
    if(route){
      if(!recordClear(route,key))return;
      if(won){
        const d=city.districts[route.key]??={};
        d.done=true;d.times=(d.times||0)+1;d.seed=route.seed;
      }
    }else{
      if(city.cityCleared[key])return;
      city.cityCleared[key]=true;
      if(key==='watch')city.watch=true;
      if(key.endsWith('captain'))(city.districts[key.split('-')[0]]??={}).captain=true;
    }
    if(group.enemies.length||secret||rituals[q.kind]){
      const points=won?176:secret?27:major?73:rituals[q.kind]?47:key.endsWith('hunt')?46:22;
      const players=Object.keys(state.contributions[key]||{}),claimed=(route?route.claimed:city.claims)[key]??={};
      const receipt=(route?.id||city.cityId)+'/'+key;
      for(const who of players){
        if(claimed[who])continue;
        claimed[who]=true;
        const item=rollFind(receipt,who,won?3:secret||key.endsWith('captain')||q.kind==='lock'?2:1);
        this.pay(who,receipt,{heroXP:points,item,name:nameOf(item)+' · +'+points+' knight XP'});
      }
      const spot=q.kind==='city'?group.enemies[0]:q;
      z.fx('victory',spot,{key:group.key,won,major,secret,route:route?.key});
    }
    this.changeState();
  }
  zone(w){
    if(!this.zones.has(w.id))this.zones.set(w.id,new BellArena(w,this.city,this.io));
    return this.zones.get(w.id);
  }
  command(a,d){
    if(!isBell(a.space))return fail('');
    if(d.type==='arrive'){
      const key=keyFor(a.space);
      if(key&&(!this.route(key)||this.route(key).id!==d.route))return fail('This expedition has changed');
      const build=w=>{
        if(!w)return fail('');
        const z=this.zone(w),h=z.visit(a,d.load);
        this.crossings.delete(a.id);z.idle=0;
        this.views[a.space]=z.state();
        return success(packetHero(h));
      };
      const w=this.g.travel.spaces.get(a.space);
      return w?build(w):this.g.travel.space(a.space).then(build);
    }
    const z=this.zones.get(a.space);
    if(!z)return fail('');
    const outcome=z.command(a,d);
    if(outcome.ok)this.views[a.space]=z.state();
    return outcome;
  }
  depart(a,{key,reset=false,resume=false,expected}){
    if(!Object.hasOwn(routes,key)||a.space!=='bell')return fail('Enter Cathedral Square first');
    const g=this.g,c=this.city,z=this.zones.get('bell'),h=z?.heroes.get(a.id),s=routes[key].side;
    if(!h||h.down||h.carry||h.action||!h.safe)return fail('Reach a safe position');
    if(s?!c.districts[key]?.captain:!bellOpen(c))return fail('The approach is still sealed');
    const near=dist(a,s?{x:s*51.94,z:0}:{x:0,z:-11.053})<4.227;
    if(!near&&(!resume||!this.route(key)))return fail('Visit the expedition door');
    let r=this.route(key);
    if(expected!==undefined&&r?.id!==expected)return fail('The expedition has changed. Check the book again.');
    if(r&&!layoutOK(r))return fail('This saved layout needs recovery. A fresh route has not replaced it.');
    if(reset){
      if(!r?.victory||a.id!==g.s.id||this.busy(key))return fail('The host can start a fresh route once everyone leaves');
      this.unload(key);delete c.routes[key];r=null;
    }
    if(!r){r=c.routes[key]=expedition(key);this.changeState();}
    this.busy(key);
    const hold={key,until:performance.now()+13000},area='route:'+key;
    this.crossings.set(a.id,hold);
    const cancel=text=>{
      if(this.crossings.get(a.id)===hold)this.crossings.delete(a.id);
      return fail(text);
    };
    const prepare=w=>{
      if(!w||this.route(key)!==r||w.routeId!==r.id||this.crossings.get(a.id)!==hold||
        g.net.actor(a.id)?.space!=='bell')return cancel('The expedition has changed. Check the book again.');
      const reserved=[];
      for(const t of this.crossings.values())if(t.key===key&&t.dest)reserved.push(t.dest);
      const dest=findLanding(w,r,this.inArea(area),reserved,this.zones.get(area));
      if(!dest)return cancel('The landing is crowded. Wait for a clear space.');
      hold.dest=dest;
      return success({key,route:r.id,dest});
    };
    const loaded=g.travel.spaces.get(area);
    if(loaded)return prepare(loaded);
    return g.travel.space(area).then(prepare).catch(()=>cancel('Could not prepare the expedition. Your route is saved.'));
  }
  startRoute(key,reset=false,resume=false,expected=this.route(key)?.id){
    const g=this.g;
    if(this.transition)return;
    this.transition=true;
    g.net.request('expedition',{key,reset,resume,expected},async result=>{
      try{
        if(this.route(key)?.id!==result.route||g.world.id!=='bell')return g.tell('The route has changed. Open the door again.');
        g.close();await g.go('route:'+key,result.dest);
      }catch(e){console.error('Expedition',e);g.tell('Could not enter the expedition. Your route is saved.');}
      finally{this.transition=false;}
    },why=>{this.transition=false;g.tell(why);});
  }
  abandon(key){
    const g=this.g,r=this.route(key),name=routes[key].dungeon;
    const valid=()=>!g.net.guest&&r&&!r.victory&&r===this.route(key)&&!this.busy(key);
    if(!valid())return g.tell('Only the host can abandon an empty unfinished route.');
    g.confirm('Abandon '+name+'?', 'This removes this expedition’s rooms, checkpoint and unfinished seals. Keep your knight, finds and city victories.',()=>{
      g.confirm('Erase this route?', 'The route will be replaced on your next entry. This cannot be undone.',()=>{
        if(!valid())return g.tell('Someone entered the expedition. Kept the route.');
        this.unload(key);delete this.city.routes[key];this.changeState();g.tell(name+' abandoned');
      },'Erase route',()=>this.book('Journey'),true);
    },'Continue',()=>this.book('Journey'),true);
  }
  port(key){expeditionDoor(this,key);}
  book(tab='Equipment'){openBook(this,tab);}
  market(key,k){inspectStall(this,key,k);}
  leave(){
    const key=keyFor(this.g.world.id);
    if(key)this.returnCity(key);else this.toFoyer();
  }
  returnCity(key){this.g.go('bell',cityExit(key));}
  toFoyer(){this.g.go('foyer',{x:3.04,y:0,z:-1.971,yaw:Math.PI,pitch:-.051});}
  order(type,data={},ok,no){return this.g.net.request('bell',{type,...data},ok,no);}
  use(id){this.order('use',{id});}
  updateLoad(){
    const g=this.g;this.local=readLoadout(makeLoadout(g.s.bell));g.save();
    if(!isBell(g.world.id))return;
    g.makePlayer();
    this.order('load',{load:makeLoadout(g.s.bell)});
  }
  arrive(){
    const g=this.g,t=g.world.id;
    this.order('arrive',{route:this.route(keyFor(t))?.id,load:makeLoadout(g.s.bell)},h=>{
      if(t!==g.world.id||!h)return;
      const view=this.views[t]??=empty();view.heroes=view.heroes.filter(a=>a.id!==h.id);view.heroes.push(h);
      g.refresh=0;
    });
  }
  enter(w,prev,door){
    const g=this.g;
    if(isBell(w.id)){
      this.local=readLoadout(makeLoadout(ensureKnight(g.s.bell)));
      this.arrive();
      const mode=new Knight(this,w);
      g.p.pitch=clamp(g.p.pitch,-.421,.28);
      if(door)g.p.pitch=-.073;
      g.begin(mode);
      if(w.routeId)this.bookmark=w.routeId;
      if(!g.net.guest){
        const book=g.s.bell;
        book.bookmark=w.routeId||book.bookmark||book.location?.route||'';
        book.location={area:w.id,route:w.routeId||'',time:Date.now()};g.save();
      }
    }
    if(prev&&isBell(prev.id)&&w!==prev){
      const z=this.zones.get(prev.id);z?.heroes.delete(g.s.id);
      const vv=this.views[prev.id];if(vv)vv.heroes=vv.heroes.filter(h=>h.id!==g.s.id);
      if(g.net.guest&&keyFor(prev.id)&&prev.id!=='bell')g.travel.drop(prev.id);
    }
  }
  tick(dt){
    const g=this.g;
    if(g.net.guest||!this.zones.size)return;
    const players=g.net.roster();
    for(const [id,z] of this.zones){
      const list=players.filter(a=>a.space===id);
      if(!list.length){
        z.idle=(z.idle||0)+dt;
        if(z.idle>.56){
          this.zones.delete(id);delete this.views[id];
          if(id!=='bell'&&g.world.id!==id)g.travel.drop(id);
        }
        continue;
      }
      z.idle=0;
      if(z.w!==g.world&&z.w!==g.travel.spaces.get(id)){this.zones.delete(id);delete this.views[id];continue;}
      z.tick(dt,list);
      if(g.world.id!==id&&z.time>=(z.nextVisual||0)){
        z.nextVisual=z.time+.248;
        z.w.tick(.248,list[0]);
      }
      this.views[id]=z.state();
    }
    if(this.dirty)this.changeState();
  }
}
