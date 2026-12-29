import {button,el} from './interface.js';
import {sockets,loanName} from './field-lockers.js';
import {range,clamp} from './math.js';

const colors=['#6dd6ff','#ffc966','#ff8ba1'];
const signs=['M3 12H8L10 4L14 20L16 12H21','M3 12Q8 2 12 12T21 12','M5 12H19M12 5V19'];
const names=['Pulse','Wave','Cross'];
const y=k=>18+32*k;
const trace=(i,x,endY)=>{
  const start=y(i),slack=Math.min(26,Math.max(8,(x-13)*.17));
  const side=Math.min((x-11)*.41,22);
  return 'M11 '+start+' C'+(11+side)+' '+(start+slack)+' '+(x-side)+' '+(endY+slack)+' '+x+' '+endY;
};
function jack(tone,left,index){
  const b=button('',null,'jack '+(left?'lead':'socket'));
  b.style.setProperty('--tint',colors[tone]);b.style.top=y(index)+'%';
  b.dataset[left?'lead':'socket']=index;
  b.setAttribute('aria-label',names[tone]+(left?' lead':' socket'));
  b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+signs[tone]+'"/></svg>';
  return b;
}

export function openCircuit(site,i){
  const g=site.g,r=site.run,m=r.local;
  const p=g.open('Test circuit',{className:'wiring',pause:true,label:g.net.active?'Crew live':'Loan case'});
  const order=sockets(i),leads=[],ports=[],cables=[];
  const panel=el('div','patch-board');
  const tracks=el('div','loom','<svg viewBox="0 0 100 100" preserveAspectRatio="none">'+
    colors.map(color=>'<g style="--tint:'+color+'"><path/><path/><path/></g>').join('')+'</svg>');
  panel.append(tracks);
  const tip=el('div','patch-tip');
  tip.setAttribute('aria-live','polite');
  const take=button('Borrow',()=>{g.close();r.command('use',{id:i.id,borrow:true});},'primary');
  take.hidden=true;
  p.body.append(panel);
  p.footer.append(tip,take);
  let drag=null,selected=-1,mask=-1,last=0,failUntil=0;
  const plugged=k=>!!(i.wires&(1<<k));
  function draw(k,x,end){
    const d=trace(k,x,end);
    for(const path of cables[k].children)path.setAttribute('d',d);
  }
  function display(){
    mask=i.wires;
    if(selected>=0&&plugged(selected))selected=-1;
    for(let k=0;k<3;k++){
      if(drag?.lead===k&&plugged(k))drag=null;
      leads[k].disabled=plugged(k);ports[k].disabled=plugged(order[k]);
      leads[k].classList.toggle('chosen',selected===k);
      leads[k].setAttribute('aria-pressed',String(selected===k));
      cables[k].classList.toggle('lit',plugged(k)||selected===k);
      if(drag?.lead!==k)draw(k,plugged(k)?89:27,plugged(k)?y(order.indexOf(k)):y(k));
    }
    const ready=mask===7;
    take.hidden=!ready;
    if(ready){tip.textContent=loanName(i)+' · This trip only';return;}
    tip.textContent=selected===-1?'Drag each lead to the matching socket.':names[selected]+' selected · Tap its socket';
  }
  function connect(lead,socket){
    selected=-1;
    if(plugged(lead))return display();
    if(order[socket]!==lead){
      display();failUntil=performance.now()+700;tip.textContent='Different symbol · Try another socket';
      ports[socket].classList.add('miss');g.sound.play('clank',.31,.77);
      return;
    }
    r.command('use',{id:i.id,lead,socket});g.sound.vibrate(11);display();
  }
  function choose(k){
    if(plugged(k))return;
    selected=selected===k?-1:k;display();
  }
  function at(ev){
    const b=panel.getBoundingClientRect();
    return {x:(ev.clientX-b.x)*100/b.width,y:(ev.clientY-b.y)*100/b.height};
  }
  function move(ev){
    if(!drag||drag.id!==ev.pointerId)return;
    const pos=at(ev);
    if(!drag.moved&&Math.hypot(pos.x-drag.x,pos.y-drag.y)<3)return;
    drag.moved=true;
    draw(drag.lead,clamp(pos.x,11,96),clamp(pos.y,4,94));
    for(let i=0;i<3;i++)ports[i].classList.toggle('hover',pos.x>73&&Math.abs(pos.y-y(i))<15.5);
  }
  function cancel(){
    drag=null;selected=-1;
    for(const b of ports)b.classList.remove('hover');
    display();
  }
  function start(ev,k,b){
    if(drag||ev.button!==0||plugged(k))return;
    ev.preventDefault();
    b.setPointerCapture(ev.pointerId);
    drag={...at(ev),lead:k,id:ev.pointerId,selected};
    selected=k;display();
  }
  function release(ev){
    if(!drag||drag.id!==ev.pointerId)return;
    move(ev);
    const {lead,moved,selected:prior}=drag,pos=at(ev);
    cancel();
    if(!moved){selected=prior;choose(lead);return;}
    const k=Math.round((pos.y-18)/32);
    if(pos.x>72&&pos.x<105&&k>=0&&k<3&&Math.abs(pos.y-y(k))<16)connect(lead,k);
  }
  for(let k=0;k<3;k++){
    const lead=jack(k,true,k),port=jack(order[k],false,k);
    panel.append(lead,port);
    leads.push(lead);ports.push(port);cables.push(tracks.firstChild.children[k]);
    lead.onpointerdown=e=>start(e,k,lead);
    lead.onpointermove=move;lead.onpointerup=release;
    lead.onpointercancel=lead.onlostpointercapture=e=>{if(drag?.id===e.pointerId)cancel();};
    lead.onclick=e=>{if(e.detail===0)choose(k);};
    port.onclick=()=>{if(selected>=0)connect(selected,k);else choose(order[k]);};
  }
  // Adaptive pixel density also calls resize. Only interrupt the drag
  // when the touch targets have actually moved on the screen.
  let width=innerWidth,height=innerHeight;
  p.suspend=cancel;
  p.resize=()=>{
    if(width===innerWidth&&height===innerHeight)return;
    width=innerWidth;height=innerHeight;cancel();
  };
  p.tick=(_dt,stamp)=>{
    if(m.health<=0||r.done||r.dying||r.remoteDefeat||range(m.position,i.pos)>3.42){g.close();return;}
    if(i.wires!==mask||failUntil&&performance.now()>=failUntil){
      for(const b of ports)b.classList.remove('miss');
      failUntil=0;display();
    }
    if(stamp-last>320){last=stamp;if(g.net.active)p.header.querySelector('small').textContent=Math.ceil(m.health)+' HP · Live';}
  };
  display();
}
