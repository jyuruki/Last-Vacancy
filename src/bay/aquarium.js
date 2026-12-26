import {dist,money,hash,TAU} from './math.js';
import {motile,lit,blob,bake,group} from './kit.js';
import {tankShape,tankFor,tanks,themes,stockFish,refitTank,species,measurement,tankSize} from './fish-data.js';
import {fishModel} from './fish-art.js';
import {fishRow} from './journal.js';
import {preview} from './studio.js';
import {button,bodyText,line,title,tabs} from './interface.js';
import {furniture} from './furniture.js';
import {manageItem} from './home.js';
import {validateLayout} from './plan.js';

function swimmers(root,a){
  const scale=tankShape(a),school=motile(root);
  const fish=a.fish.filter(f=>species[f.kind]).map((f,i)=>{
    const m=fishModel(school,f,false),seed=hash(f.id)%1543;
    const l=f.length*.01;
    m.root.scale.setScalar(l);
    // The radius shortens by half this individual fish's length so both
    // nose and tail stay inside at the ends and throughout a turn.
    const radX=.874*scale.x-l*.543,radZ=.348*scale.z-l*.511;
    const y=f.kind==='flat'?.947:1.011+.206*((i*7+seed)%23/23);
    const sway=Math.min(.089,Math.max(.018,.183-l*species[f.kind].depth*.587));
    const speed=(.341+(seed%63)*.0063)/scale.x;
    const direction=i%2===0?1:-1,phase=seed*.021+TAU*i/a.fish.length;
    return t=>{
      const u=t*speed*direction+phase;
      const v=Math.cos(u),w=Math.sin(u);
      m.root.position.set(radX*w,(y+.159*(1.107-y)+sway*Math.sin(u*1.87+phase))*scale.y,.036*scale.z+radZ*v*.877);
      m.root.rotation.y=Math.atan2(direction*w*Math.max(.127,radZ),direction*v*radX);
      m.root.rotation.z=Math.cos(u*1.87+phase)*.041;
      m.swim(phase+t*(5.05+speed*4.534),.752-.16*Math.abs(v));
    };
  });
  const bubble=group(school);
  for(let i=0;i<13;i++){
    const r=.004+(i%4)*.002;
    blob(bubble,.782*scale.x+.028*Math.sin(59*i),i*.057*scale.y,-.192*scale.z,r,r,r,lit('#c4f1ea'),true);
  }
  bake(bubble);
  const animate=t=>{
    bubble.position.y=(.807+.057*(t*3.38%1))*scale.y;
    fish.forEach(step=>step(t));
  };
  return {school,animate};
}
export function installTanks(g){
  g.tankView=(w,item)=>{
    const tank=tankFor(g.homeData(),item);
    const swim=swimmers(w.homeStuff.things[item.id],tank);
    (w.tanks??=[]).push({tick(dt,eye){
      swim.school.visible=dist(eye,item)<9.42;
      if(swim.school.visible)swim.animate(g.elapsed);
    }});
  };
  g.aquarium=(v,initial=0)=>{
    const id=v.id,h=g.homeData(),owner=!g.net.guest,item=h.items.find(o=>o.id===id);
    if(!item||item.kind!=='tank')return;
    let a=tankFor(h,item),tab=initial,size=a.size,theme=a.theme,layout=a.layout||0,light=a.light!==false;
    const studio=preview(g,'Aquarium',{label:owner?money(g.s.cash):'Visiting',plain:true,yaw:.161,focus:1.097,pitch:.027,range:3.287*tankShape(a).x});
    const p=studio.panel;
    function show(exhibit){
      const r=tankShape(exhibit),obj=bake(furniture(null,'tank',0,0,0,0,true,h,{...item,aquarium:exhibit}));
      studio.set(obj);studio.aim(1.028*r.y,3.326*r.x);
      studio.animate=()=>{};
      const swim=swimmers(obj,exhibit);
      studio.animate=()=>swim.animate(g.elapsed);
      const model=tanks[exhibit.size-1];
      studio.tag(model.name+' · '+exhibit.fish.length+' / '+model.spots+' fish · Up to '+model.max+' cm');
    }
    function canEdit(){
      return owner&&g.panel===p&&!g.net.guest&&g.homeData()===h&&h.items.includes(item);
    }
    function transfer(f,into){
      if(!canEdit())return;
      if(!stockFish(g.s,id,f.id,into)){
        const required=tanks[tankSize(f)-1];
        return g.tell(a.fish.length>=tanks[a.size-1].spots?'Aquarium is full':'Needs '+required.name+' or larger');
      }
      a=tankFor(h,item);g.sound.play('water',.641);g.homeChanged();g.save();render();
    }
    function apply(){
      if(!canEdit())return;
      const {next,cost,error}=refitTank(a,size,theme,layout,light);
      if(error)return g.tell(error);
      if(size!==a.size){
        const reason=validateLayout({...h,items:h.items.map(v=>v===item?{...v,aquarium:next}:v)},g.people('town'));
        if(reason)return g.tell(reason,3.08,'warn');
      }
      if(cost&&!g.spend(cost,tanks[size-1].name+' aquarium'))return;
      if(a===h.tank)h.tank={size:1,theme:0,fish:[]};
      item.aquarium=next;g.homeChanged();g.save();g.close();g.tell('Aquarium updated');
    }
    function render(keep=false){
      const scroll=keep?p.body.scrollTop:0;
      const {cost,error}=refitTank(a,size,theme,layout,light);
      show(tab===2?{...a,size,theme,layout,light}:a);
      p.body.replaceChildren();p.footer.replaceChildren();
      if(owner)p.body.append(tabs(['Swimming','Kept','Design'],tab,i=>{tab=i;render();}));
      if(tab===2){
        const t=tanks[size-1],r=tankShape({size});
        p.body.append(title('Cabinet'),tabs(tanks.map(x=>x.name),size-1,i=>{size=i+1;render(true);}),
          bodyText((1.88*r.x).toFixed(2)+' × '+(.83*r.z).toFixed(2)+' m · '+t.spots+' fish up to '+t.max+' cm'),
          title('Scenery'),tabs(themes.map(q=>q.name),theme,i=>{theme=i;render(true);}),
          tabs(['Meadow','Corners','Island'],layout,i=>{layout=i;render(true);}),
          line('Reef light','',()=>{light=!light;render(true);},light?'On':'Off'));
        if(error)p.body.append(bodyText(error));
        p.footer.append(button('Cancel',()=>g.close()),button(cost?'Upgrade '+money(cost):'Apply',apply,'primary','check'));
      }else{
        const list=tab===0?a.fish:g.s.fish.kept;
        if(!list.length)p.body.append(bodyText(tab===1?'Keep your catch at Saltglass, then choose it here.':owner?'Choose Kept to add a fish from your journal.':'No fish swimming here yet.'));
        for(const f of list){
          const s=species[f.kind];if(!s)continue;
          const move=owner?()=>transfer(f,tab===1):null;
          p.body.append(fishRow(s,measurement(f),move,!owner?'':tab===0?'Take out':f.length>tanks[a.size-1].max?tanks[tankSize(f)-1]?.name:'Add'));
        }
        if(owner)p.footer.append(button('Furniture',()=>manageItem(g,item),'','home'));
        p.footer.append(button('Done',()=>g.close(),'primary'));
      }
      p.body.scrollTop=scroll;
    }
    render();
  };
}
