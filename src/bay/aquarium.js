import {houseOccupants} from './seating.js';
import {tankWatch} from './tank-watch.js';
import {schoolMesh} from './tank-batch.js';
import {dist,money} from './math.js';
import {motile,lit,blob,bake,group} from './kit.js';
import {tankShape,tankFor,tanks,themes,stockFish,refitTank,species,measurement,tankSize} from './fish-data.js';
import {fishRow} from './journal.js';
import {preview} from './studio.js';
import {button,bodyText,line,title,tabs} from './interface.js';
import {furniture} from './furniture.js';
import {manageItem} from './home.js';
import {validateLayout} from './plan.js';

export function swimmers(root,a){
  const scale=tankShape(a),school=motile(root);
  const fish=schoolMesh(school,a);
  const bubble=group(school);
  for(let i=0;i<10;i++){
    const r=.004+(i%4)*.002;
    blob(bubble,.782*scale.x+.028*Math.sin(59*i),i*.054*scale.y,-.192*scale.z,r,r,r,lit('#c4f1ea'),true);
  }
  bake(bubble);
  const animate=t=>{
    bubble.position.y=(.837+.054*(t*3.38%1))*scale.y;
    bubble.position.x=.033*Math.sin(t*1.814);
    fish?.animate(t);
  };
  return {school,fish,animate};
}
export function installTanks(g){
  g.previewTank=(root,item)=>swimmers(root,tankFor(g.homeData(),item));
  g.tankView=(w,item)=>{
    const swim=g.previewTank(w.homeStuff.things[item.id],item);
    let since=1;
    (w.tanks??=[]).push({tick(dt,eye){
      const d=dist(eye,item);since+=dt;
      swim.school.visible=d<12.57;
      if(swim.school.visible&&swim.school.parent.visible&&!g.panel?.renderOnly&&since>=(d<4.8?0:d<8?.051:.126)){
        swim.animate(g.elapsed);since=0;
      }
    }});
  };
  g.aquarium=(v,initial=0)=>{
    const id=v.id,owner=!g.net.guest;
    let h=g.homeData(),item=h.items.find(o=>o.id===id);
    if(!item||item.kind!=='tank')return;
    let a=tankFor(h,item),tab=initial,size=a.size,theme=a.theme,layout=a.layout||0,light=a.light!==false;
    const studio=preview(g,'Aquarium',{label:owner?money(g.s.cash):'Visiting',plain:true,yaw:.161,focus:1.097,pitch:.027,range:3.287*tankShape(a).x});
    const p=studio.panel,watch=tankWatch(studio);
    function show(exhibit){
      const r=tankShape(exhibit),obj=bake(furniture(null,'tank',0,0,0,0,true,h,{...item,aquarium:exhibit}));
      studio.set(obj);
      const swim=swimmers(obj,exhibit);
      studio.animate=()=>swim.animate(g.elapsed);
      const model=tanks[exhibit.size-1];
      watch.set(tab===2?null:swim.fish,r,model.name+' · '+exhibit.fish.length+' / '+model.spots+' fish · Up to '+model.max+' cm');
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
        const reason=validateLayout({...h,items:h.items.map(v=>v===item?{...v,aquarium:next}:v)},houseOccupants(g));
        if(reason)return g.tell(reason,3.08,'warn');
      }
      if(cost&&!g.spend(cost,tanks[size-1].name+' aquarium'))return;
      if(a===h.tank)h.tank={size:1,theme:0,fish:[]};
      item.aquarium=next;g.homeChanged();g.save();g.close();g.tell('Aquarium updated');
    }
    function render(keep=false){
      const scroll=keep?p.body.scrollTop:0;
      const {cost,error}=refitTank(a,size,theme,layout,light);
      const limit=tanks[size-1];
      show(tab===2?{...a,size,theme,layout,light,fish:a.fish.filter(f=>f.length<=limit.max).slice(0,limit.spots)}:a);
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
          const move=owner?()=>transfer(f,tab===1):()=>watch.select(f.id);
          p.body.append(fishRow(s,measurement(f),move,!owner?'Watch':tab===0?'Take out':f.length>tanks[a.size-1].max?tanks[tankSize(f)-1]?.name:'Add'));
        }
        if(owner)p.footer.append(button('Furniture',()=>manageItem(g,item),'','home'));
        p.footer.append(button('Done',()=>g.close(),'primary'));
      }
      p.body.scrollTop=scroll;
    }
    if(!owner)p.tick=()=>{
      const home=g.homeData();
      if(g.net.guest&&home===h)return;
      const next=home.items.find(o=>o.id===id&&o.kind==='tank');
      if(!g.net.guest||!next||dist(next,g.p)>3.578){g.close();return;}
      h=home;item=next;
      const current=tankFor(home,item);
      if(JSON.stringify(current)===JSON.stringify(a))return;
      a=current;size=a.size;theme=a.theme;layout=a.layout||0;light=a.light!==false;render(true);
    };
    render();
  };
}
