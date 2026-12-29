import {pages,atPlace,guideContext} from './guide-pages.js';
import {place} from './geography.js';
import {walkingDistances} from './wayfinding.js';
import {button,bodyText,el,line} from './interface.js';

export function walkingLink(g,to,distances=walkingDistances(g.world,g.p).lengths,withJob=true){
 const verb=g.guidance?.target.id===to.id?'Clear route to ':'Track ';
 return line(verb+to.name,withJob?to.job:'',()=>{
   g.close();g.track(to);
 },Math.round(distances.get(to))+' m');
}
export function fieldGuide(g,topic=guideContext(g)){
 const p=g.open('Field guide',{back:g.menu,pause:true,className:'pocket-guide'});
 const list=el('nav','guide-index'),read=el('div','guide-article'),body=el('div','guide-spread');
 list.setAttribute('aria-label','Guide topics');
 body.append(list,read);p.body.append(body);
 const count=el('small','badge');
 p.closeButton.replaceWith(count,button('Back to play',()=>g.close(),'primary','right'));
 let distances;
 function article(id,initial=false){
   const [key,name,places,...tips]=pages.find(t=>t[0]===id)||pages[0];
   count.textContent=(pages.findIndex(t=>t[0]===key)+1)+' / '+pages.length;
   for(const tab of list.children){
     const selected=tab.dataset.topic===key;
     tab.classList.toggle('selected',selected);
     tab.setAttribute('aria-pressed',selected);
     if(initial&&selected)list.scrollTop=tab.offsetTop-(list.clientHeight-tab.offsetHeight)/2;
   }
   const heading=el('h2');heading.textContent=name;
   read.replaceChildren(heading);
   for(const [label,text] of tips){
     const title=el('strong');title.textContent=label;
     read.append(title,bodyText(typeof text==='function'?text(g.opt):text));
   }
   if(g.world.id==='town'&&(!g.activity||g.activity.court)){
     for(const destination of places){
       const to=place[destination],near=atPlace(g.p,destination);
       const tracking=g.guidance?.target.id===destination;
       if(near&&!tracking)continue;
       distances??=walkingDistances(g.world,g.p).lengths;
       read.append(walkingLink(g,to,distances,false));
     }
   }
   read.scrollTop=0;
 }
 for(const [key,name] of pages){
   const tab=button(name,()=>article(key));tab.dataset.topic=key;
   list.append(tab);
 }
 article(topic,true);
 p.resize=()=>{
   const active=list.querySelector('.selected');
   if(active)list.scrollTop=active.offsetTop-(list.clientHeight-active.offsetHeight)/2;
 };
}
