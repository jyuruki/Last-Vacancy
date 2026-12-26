import {clamp,dist,range,bearing,wrap,id,clone,esc} from './math.js';
import {line,button,bodyText,title,grid,row} from './interface.js';
import {dispose,group} from './kit.js';
import {success,fail,inRange} from './net.js';
import {knightLook,knightPose} from './bell-arms.js';
import {pourBowl} from './bell-devices.js';
import {bellCity} from './bell-city.js';
import {vault} from './bell-vault.js';
import {BellArena,packetHero} from './bell-fight.js';
import {ensureKnight,makeLoadout,readLoadout,awardBell,blueprint,rollFind,forge,legendaryChoice,choices,weapons,nameOf} from './bell-data.js';
import {routes,rituals,roomById,publicCity,expedition,recordClear,layoutOK,cityExit,bellOpen,checkpoint,isBell,keyFor,roomAt} from './bell-routes.js';
import {Knight} from './bell-mode.js';
import {openBook,inspectStall,expeditionDoor} from './bell-book.js';

export function installBell(g){
  const bell=g.bell=new Campaign(g);
  g.factories.bell=bellCity;
  for(const k in routes)g.factories['route:'+k]=vault;
  g.systems.push(bell);
}
const empty=()=>({time:0,heroes:[],foes:[],hazards:[],shots:[],states:{}});
const publicHero=h=>({items:h.look.map(([design,tier])=>({design,tier})),slot:h.slot});
export function ladle(rig,h){
  if(h?.carry&&!rig.bowl)rig.bowl=pourBowl(rig.rig);
  if(rig.bowl){rig.bowl.visible=!!h?.carry;rig.bowl.position.set(.037,1.054,.546);}
}
class Campaign{
  constructor(g){
    const n=g.net;this.g=g;ensureKnight(g.s.bell);
    this.zones=new Map();this.views={};this.crossings=new Map();this.dirty=false;this.retired=[];
    this.shared=null;this.local=readLoadout(makeLoadout(g.s.bell));this.blank=empty();
    this.io={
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
      write:()=>this.views,read:views=>{this.views=views||{};},
      leave:who=>{this.crossings.delete(who);const a=n.actors.get(who);if(a?.away)return;for(const z of this.zones.values())z.heroes.delete(who);},
      closed:wasGuest=>{if(wasGuest){this.shared=null;this.purge();}},
      outfit:a=>{const h=this.heroFor(a);return h?.look?knightLook(publicHero(h)):null;},
      pose:(a,rig)=>{
        const h=this.heroFor(a);if(!h)return;
        ladle(rig,h);return knightPose(rig,h,g.elapsed,a,publicHero(h));
      }
    });
  }
  get city(){return this.g.net.guest&&this.shared||this.g.s.bell;}
  get bookHero(){return this.g.s.bell;}
  route(key){return this.city.routes[key];}
  live(space=this.g.world?.id){return this.views[space]||this.blank;}
  heroFor(a){return isBell(a.space)?this.live(a.space).heroes.find(h=>h.id===a.id):null;}
  me(){return this.live().heroes.find(h=>h.id===this.g.s.id);}
  dress(w){w.outfit=()=>knightLook(this.local);}
  inArea(space){return this.g.net.roster().filter(a=>a.space===space);}
  busy(key){
    const now=performance.now();
    for(const [id,t] of this.crossings)if(t.until<now)this.crossings.delete(id);
    return this.inArea('route:'+key).length>0||[...this.crossings.values()].some(t=>t.key===key);
  }
  purge(){
    this.zones.clear();this.views={};this.crossings.clear();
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
  depart(a,{key,reset=false,resume=false}){
    if(!Object.hasOwn(routes,key)||a.space!=='bell')return fail('Enter Cathedral Square first');
    const g=this.g,c=this.city,z=this.zones.get('bell'),h=z?.heroes.get(a.id),s=routes[key].side;
    if(!h||h.down||h.carry||h.action||!h.safe)return fail('Reach a safe position');
    if(s?!c.districts[key]?.captain:!bellOpen(c))return fail('The approach is still sealed');
    const near=dist(a,s?{x:s*51.94,z:0}:{x:0,z:-11.053})<4.227;
    if(!near&&(!resume||!this.route(key)))return fail('Visit the expedition door');
    let r=this.route(key);
    if(r&&!layoutOK(r))return fail('This saved layout needs recovery. A fresh route has not replaced it.');
    if(reset){
      if(!r?.victory||a.id!==g.s.id||this.busy(key))return fail('The host can start a fresh route once everyone leaves');
      this.unload(key);delete c.routes[key];r=null;
    }
    if(!r){r=c.routes[key]=expedition(key);this.changeState();}
    this.crossings.set(a.id,{key,until:performance.now()+13000});
    const mate=this.inArea('route:'+key).find(p=>!p.away&&!p.down);
    const dest=checkpoint(r);
    const w=g.travel.spaces.get('route:'+key);
    if(mate&&w){
      for(const side of [-1,1])for(const shift of [1,-1]){
        const aim={x:mate.x+side*.832,y:mate.y,z:mate.z+shift*.51,yaw:mate.yaw,pitch:-.096};
        if(w.safe(aim)&&w.sight({...mate,y:mate.y+1},{...aim,y:aim.y+1},.185)>.971)Object.assign(dest,aim);
      }
    }
    return success({key,route:r.id,dest});
  }
  startRoute(key,reset=false,resume=false){
    const g=this.g;
    if(this.transition)return;
    this.transition=true;
    g.net.request('expedition',{key,reset,resume},async result=>{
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
      if(!g.net.guest){g.s.bell.location={area:w.id,route:w.routeId||'',time:Date.now()};g.save();}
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
