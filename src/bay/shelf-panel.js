import {shelfSlots,shelfName} from './shelf-grid.js';
import {product,shelfStatus,boxSize} from './catalogue.js';
import {tanks,themes,species} from './fish-guide.js';
import {furniturePreview} from './furniture-preview.js';
import {line,button,tabs,el,bodyText} from './interface.js';

export function cartonNote(item){
  const note=item.sealed===false?'Reboxed':'Sealed';
  const a=item.aquarium;
  if(item.kind==='tank'&&a)return [tanks[a.size-1].name,themes[a.theme].name,a.fish.length+' fish'].join(' · ');
  return [note,item.source==='Pixel Tide'?'Pixel Tide':product[item.kind].category].join(' · ');
}

export function shelfRowsFor(h,category,pointed){
  const slots=shelfSlots(h);
  const rows=h.storage.map((item,i)=>({item,slot:slots[i],prod:product[item.kind]}));
  // Preserve the compact starter order. On a busy rack, surface recent
  // deliveries first and keep a carton under the reticle pinned on top.
  if(rows.length>6)rows.reverse();
  const index=rows.findIndex(o=>o.slot===pointed);
  if(index>0)rows.unshift(...rows.splice(index,1));
  return category==='All'?rows:rows.filter(o=>o.prod.category===category);
}

export function shelfPanel(g,h,take){
  const pointed=g.focus?.slot;
  let category='All',scroll=0;
  function browse(){
    if(g.net.guest||g.homeData()!==h)return g.close();
    const p=g.open('Garage shelves',{label:shelfStatus(g.s),className:'rack'});
    const names=['All',...new Set(h.storage.map(item=>product[item.kind].category))];
    if(!names.includes(category))category='All';
    if(h.storage.length>6&&names.length>2){
      const nav=tabs(names,category,(_,name)=>{
        category=name;scroll=0;
        for(const b of nav.children)b.classList.toggle('selected',b.textContent===name);
        render();
      });
      p.header.after(nav);
    }
    function render(){
      p.body.replaceChildren();
      if(h.setAside?.length)p.body.append(bodyText(h.setAside.length+' reboxed after a house update. Free a shelf and come back to collect.'));
      if(!h.storage.length)p.body.append(bodyText('Furniture and arcade prizes arrive here.'));
      for(const {item,slot,prod} of shelfRowsFor(h,category,pointed)){
        const code=shelfName(slot);
        const piece=el('div','rack-piece');
        const carry=line(prod.name,cartonNote(item),()=>take(item),'Carry',pointed===slot?'selected':'');
        const tag=el('b','rack-tag',code);
        carry.prepend(tag);
        const see=button('',()=>{
          scroll=p.body.scrollTop;
          const v=furniturePreview(g,item,browse,code),q=v.panel;
          const {h:height}=boxSize(item);
          q.body.append(line(item.sealed===false?'Reboxed':'Sealed carton',
            height.toFixed(2)+' m high'));
          if(item.aquarium){
            q.body.append(bodyText(cartonNote(item)));
            for(const fish of item.aquarium.fish)q.body.append(line(species[fish.kind].name,'',null,fish.length+' cm'));
          }
          q.footer.append(button('Carry · '+code,()=>take(item),'primary','bag'));
        },'square','inspect');
        see.title='Preview '+code+' · '+prod.name;see.setAttribute('aria-label',see.title);
        piece.append(carry,see);p.body.append(piece);
      }
      p.body.scrollTop=scroll;
    }
    if(g.s.parcels.length)p.footer.append(button('Stow parcels',()=>g.inventory(),'primary','bag'));
    render();
  }
  browse();
}
