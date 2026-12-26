import './screen.css';
import {button,bodyText,line,title,el,tabs} from '../interface.js';
import {dist,id,esc} from '../math.js';
import {preview} from '../studio.js';
import {furniture} from '../furniture.js';
import {product} from '../catalogue.js';
import {place} from '../geography.js';
import {makeHall,homeScreen,refreshScreens,counter} from './hall.js';
import {lineup,homeKey,publicKey,prizeList,redeem,high} from './lineup.js';
import {ArcadeFloor} from './rooms.js';
import {CabinetPlayer} from './play.js';
import {options,start} from './core.js';
import {paintScreen} from './art.js';

function sample(spec,opt=[],width=576){
  const canvas=el('canvas');
  canvas.width=width;canvas.height=width*9/16;canvas.setAttribute('aria-label',spec.name);
  const r=start(spec,Math.imul(spec.number,727),opt);
  spec.attract?.(r);paintScreen(canvas.getContext('2d'),spec,r,{cabinet:true});
  return canvas;
}
class PixelTide extends ArcadeFloor{
  play(spec,key,opt){
    const g=this.g;
    if(g.activity)return;
    const sheet=g.panel;
    if(this.busy&&this.busy===sheet)return;
    this.busy=sheet;
    g.net.request('tideStart',{game:spec.id,key,opt},o=>{
      this.busy=null;
      if(g.net.guest)this.sessions.set(o.key,o);
      const slot=this.sessions.get(o.key);
      if(!slot||slot.token!==o.token||sheet!==g.panel||g.activity){
        if(slot?.token===o.token)this.release(slot);
        return;
      }
      g.p.walk=g.p.vx=g.p.vz=0;
      g.begin(new CabinetPlayer(this,slot));
    },reason=>{this.busy=null;g.tell(reason);});
  }
  open(n,home){
    const g=this.g;if(g.activity)return;
    const spec=lineup.find(s=>s.number===n)||lineup[0];
    const key=home?homeKey(home.id):publicKey(spec);
    const o=this.sessions.get(key);
    if(o){
      if(o.who===g.s.id)return g.tell('Waiting for the previous round to close');
      g.begin(new CabinetPlayer(this,o,true));return;
    }
    if(!home)return this.select(spec,key);
    this.practice(key);
  }
  practice(key){
    const g=this.g,p=g.open('Home arcade',{className:'pixel-select',label:'Practice'});
    const list=el('div','pixel-home');
    p.body.append(bodyText('Play for personal bests. Tickets come from public games at the Regent.'),list);
    for(const spec of lineup){
      const btn=button('',()=>this.select(spec,key));
      btn.append(sample(spec,[],288),el('span','',esc(spec.name)),el('small','',esc(spec.blurb)));list.append(btn);
    }
  }
  select(spec,key,last){
    const g=this.g,home=this.monitor(key)?.practice,tag=home?'Home practice':'Regent · '+String(spec.number).padStart(2,'0');
    const p=g.open(spec.name,{className:'pixel-select',label:tag});
    const opt=options(spec,last||g.s.arcade.choice?.[spec.id]);
    const render=()=>{
      const screen=el('div'),text=el('div'),grid=el('div','pixel-menu');
      grid.style.setProperty('--arc',spec.colors[0]);
      const pb=high(g.s,spec,opt);
      const info=el('div','pixel-info','<span>'+(home?'Practice':g.s.tickets+' tickets')+'</span><b>'+(pb?'Best '+pb:'First play')+'</b>');
      screen.append(sample(spec,opt),info);
      text.append(title(spec.blurb),...spec.tips.map(bodyText));
      for(const [i,option] of (spec.options||[]).entries()){
        const choices=tabs(option.values,opt[i],v=>{opt[i]=v;render();});
        choices.setAttribute('aria-label',option.label);
        text.append(choices);
      }
      grid.append(screen,text);
      p.body.replaceChildren(grid);
      p.footer.replaceChildren(button(home?'Games':'Step away',()=>home?this.practice(key):g.close()));
      if(spec.configure)spec.configure(g,p,opt,()=>this.select(spec,key,opt));
      p.footer.append(button(home?'Practice':'Play free',()=>{
        if(p!==g.panel)return;
        (g.s.arcade.choice??={})[spec.id]=opt.slice();
        this.play(spec,key,opt);
      },'primary','right'));
    };
    render();
  }
  atBooth(){
    const g=this.g,l=place.arcade;
    return g.world.id==='town'&&g.p.y<1.3&&dist(g.p,{x:l.x+counter.x,z:l.z+counter.z})<4.489;
  }
  exchange(){
    const g=this.g,p=g.open('Ticket Exchange',{label:g.s.tickets+' tickets'});
    p.body.append(bodyText('Trade tickets for a prize delivered to your garage. Every cabinet is free to play.'));
    for(const [kind,n] of prizeList){
      const have=g.s.arcade.redeemed.includes(kind);
      p.body.append(line(product[kind].name,g.s.tickets<n?(n-g.s.tickets)+' more tickets needed':have?'Collect another':'Ready to redeem',()=>this.prize(kind),n+' tickets'));
    }
    const hall=g.s.arcade;
    p.body.append(title('Cabinet records'));
    if(!Object.values(hall.bests).some(Boolean))p.body.append(bodyText('Try a game on either floor to post a personal best.'));
    for(const spec of lineup){
      const best=Math.max(0,...Object.entries(hall.bests).filter(([k])=>k===spec.id||k.startsWith(spec.id+'-')).map(([,n])=>n));
      if(best)p.body.append(line(spec.name,hall.cleared?.[spec.id]?'Cleared at the Regent':'High score',null,String(best)));
    }
  }
  prize(kind){
    const g=this.g,back=()=>this.exchange(),prod=product[kind];
    const cost=prizeList.find(a=>a[0]===kind)?.[1];
    if(!cost||!this.atBooth())return g.tell('Visit the counter on the first floor');
    const v=preview(g,prod.name,{label:cost+' tickets',focus:prod.h*.48+.054,range:Math.max(1.02,prod.w*2.46,prod.h*2.55),pitch:.138,back});
    const p=v.panel;
    v.set(furniture(null,kind));v.tag('Pixel Tide · '+cost+' tickets');
    const enough=g.s.tickets>=cost,fits=g.s.home.storage.length<48;
    p.body.append(line('Ticket balance','',null,String(g.s.tickets)),line('Garage shelves','',null,g.s.home.storage.length+' / 48'),
      bodyText(!enough?'Win '+(cost-g.s.tickets)+' more tickets.':!fits?'Make room on the garage shelves.':'Collect your prize on the garage shelves at home.'),
      tabs(['Daylight','Evening','My home'],0,function change(i){v.mode(i);p.body.lastChild.replaceWith(tabs(['Daylight','Evening','My home'],i,change));}));
    const take=button('Redeem '+cost,()=>{
      if(p!==g.panel||!this.atBooth())return;
      const why=redeem(g.s,kind,id());if(why)return g.tell(why);
      g.close();g.save();g.homeChanged();g.sound.play('coin');g.sound.vibrate(18);g.tell(prod.name+' delivered · '+g.s.tickets+' tickets left',3,'reward');
    },'primary','check');
    take.disabled=!enough||!fits;
    p.footer.append(button('Prizes',back),take);
  }
}
export function installArcade(g){
  const hall=g.pixel=new PixelTide(g);
  g.cabinet=(n,home)=>hall.open(n,home);
  g.exchange=()=>hall.exchange();
  g.homeScreen=(w,item,body)=>homeScreen(g,w,item,body);
  g.systems.push({
    interior(w,l,p){return l.id==='arcade'&&makeHall(g,w,l,p);},
    tick(){hall.tick();},
    draw(){
      if(g.world.id==='town')refreshScreens(hall,g.world,g.camera.position,g.elapsed);
    }
  });
}
