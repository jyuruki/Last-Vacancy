import {button,el} from './interface.js';
import {group,box,blob,bake} from './kit.js';
import {money} from './math.js';
import {ink,pine} from './props.js';
import {previewControls} from './studio.js';
import {supplyCarton} from './stock.js';
import {supplyOrder} from './supply-order.js';

function stack(view,sku,count){
  const model=group(null),grenade=sku==='grenade';
  const cols=count<=1?1:count<=4?2:3,rows=Math.ceil(count/cols);
  const dx=grenade?.264:.578,dy=grenade?.256:.391;
  for(let i=0;i<count;i++){
    const row=Math.floor(i/cols),width=Math.min(cols,count-row*cols);
    const o=group(model,(i%cols-(width-1)/2)*dx,dy*row,0);
    if(grenade){
      blob(o,0,.123,0,.091,.131,.091,pine);
      box(o,0,.262,0,.123,.063,.041,ink);
    }else supplyCarton(o,sku);
  }
  view.set(bake(model));
  view.aim(rows*dy*.48,Math.max(grenade?.94:1.6,cols*dx*2.19,rows*dy*2.36));
}

export function supplyPicker(g,view,item,direct,order){
  const p=view.panel,isAmmo=item.kind==='ammo';
  const orderRow=el('div','supply-picker'),units=el('strong'),info=el('div','supply-stock');
  const amount=el('b'),track=el('div','supply-track'),hint=el('small');
  info.append(amount,track,hint);
  const quote=n=>supplyOrder(g.s,item,g.cart,direct,n);
  let current;
  const buttonFor=(label,fn,name=label)=>{
    const b=button(label,fn);b.setAttribute('aria-label',name);return b;
  };
  const minus=buttonFor('−',()=>choose(current.count-1),'One fewer');
  const plus=buttonFor('+',()=>choose(current.count+1),'One more');
  const quick=button('Max',()=>choose(current.fill>current.count?current.fill:current.max));
  const send=button(direct?'Buy':'Put in bag',()=>{
    if(g.panel!==p)return;
    const check=quote(current.count);
    if(!check.max||check.count!==current.count){
      g.tell(check.reason||'Order changed');choose(check.count);return;
    }
    order(check.items);
  },'primary','bag');
  orderRow.append(minus,units,plus,quick);
  units.setAttribute('aria-live','polite');
  previewControls(orderRow);
  p.body.append(orderRow,info);p.footer.append(send);
  function choose(n){
    if(g.panel!==p)return;
    const q=quote(n),count=q.count;
    if(current&&current.count!==count)g.sound.play('drawer',.48,count>current.count?1.11:.93);
    if(!current||current.count!==count)stack(view,item.sku,count);
    current=q;
    const cost=money(q.price),debit=direct?0:g.cart.reduce((a,b)=>a+b.price,0);
    units.textContent=count+(isAmmo||item.sku!=='grenade'?count===1?' box':' boxes':count===1?' charge':' charges');
    minus.disabled=count<=1;plus.disabled=count>=q.max;
    quick.textContent=q.fill>count&&q.fill<q.max?'Fill · '+q.fill:'Max · '+q.max;
    quick.disabled=count>=q.max;
    if(q.slots===1)orderRow.hidden=true;
    send.disabled=!q.max;
    p.header.querySelector('.badge').textContent=cost;
    const unit=isAmmo?' rounds':item.sku==='grenade'?(count===1?' grenade':' grenades'):(count===1?' item':' items');
    const available=g.s.cash-debit;
    view.tag(q.total+unit+' · '+money(available)+(q.max?' → '+money(available-q.price):' available'));
    amount.textContent=!q.max?q.stock+' in stock':!q.selected?q.after+' in storage':
      (direct?'Next trip':'Once unpacked')+' · '+q.packed+' / '+q.capacity;
    hint.textContent=!q.max?q.reason:!q.selected?'Equip a matching gun to pack these rounds.':
      q.boxed?q.boxed+(q.boxed===1?' stays':' stay')+' in storage':q.held+' ready + '+q.total+' new';
    track.replaceChildren();track.hidden=!q.max||!q.selected;
    if(!track.hidden)for(let i=0;i<q.slots;i++){
      const cell=el('i'),part=n=>Math.max(0,Math.min(1,n/q.size-i))*100+'%';
      cell.style.setProperty('--before',part(q.held));cell.style.setProperty('--ready',part(q.packed));
      track.append(cell);
    }
  }
  choose(1);
}
