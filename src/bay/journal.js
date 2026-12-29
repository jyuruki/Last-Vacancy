import {group,box,ring,lit,bake} from './kit.js';
import {money} from './math.js';
import {button,line,title,bodyText,el,tabs} from './interface.js';
import {preview} from './studio.js';
import {schools} from './feeding.js';
import {decisionKey,storedTanks,unpackFish} from './fish-collection.js';
import {waters,shoal,presentations,species,measurement,tankSize,tanks,chooseCatch,rods} from './fish-data.js';
import {fishIcon,fishModel,rodModel} from './fish-art.js';

export function fishRow(s,caption,fn,mark,cls=''){
  const card=line(s.name,caption,fn,mark,'fish-card '+cls);
  card.prepend(el('i','fish-badge',fishIcon(s)));
  return card;
}
const catchBook=page=>page?('Caught '+page.count+' · Longest '+page.length.toFixed(1)+' cm'):'No catches yet';
function displayFish(g,f,opts={}){
  const s=species[f.kind],w=waters[s.habitat],v=preview(g,s.name,{plain:true,range:2.274,focus:0,yaw:-.126,pitch:.068,...opts});
  v.room.visible=false;v.scene.background.set(['#145860','#224955','#174566'][s.habitat]);
  const m=fishModel(null,f),d=group(v.scene),glint=lit(w.color);
  for(let j=0;j<21;j++){
    const z=-.42-.52*(j%5),x=Math.sin(5.35*j+3)*1.6;
    ring(d,x,Math.cos(7.16*j+.393)*1.22,z,.013+.008*(j%5),.0019,glint,0,0,0,11);
  }
  for(let j=-15;j<=15;j++){
    const l=j%5?.015:.036;
    box(d,j*.039,-.316+l/2,-.12,.003,l,.003,glint);
  }
  box(d,0,-.316,-.12,1.17,.003,.003,glint);bake(d);
  v.set(m.root);
  v.animate=()=>{m.swim(g.elapsed*5.27,.655);m.root.position.y=.024+.021*Math.sin(g.elapsed*1.93);};
  v.tag(f.id?measurement(f):w.name+' · Drag to rotate');
  return v;
}
function record(g,s,f,back,packed){
  const b=g.s.fish,page=b.book[s.key],w=waters[s.habitat],site=schools.find(q=>q.f===s&&q.place);
  const v=displayFish(g,f||{kind:s.key,mark:2184},{label:w.name,back});
  const p=v.panel;
  p.body.append(title(presentations[s.presentation]),bodyText(s.hint),line(catchBook(page),page?'Heaviest '+measurement(page).split(' · ')[1]:'Adult length '+s.min+'–'+s.max+' cm'));
  if(site)p.body.append(line(site.place,site.note));
  if(page)p.body.append(bodyText((page.keep||0)+' kept  ·  '+(page.release||0)+' released  ·  '+(page.sell||0)+' sold'));
  if(f)p.body.append(line(measurement(f),tanks[tankSize(f)-1]?.name+' aquarium or larger'));
  if(packed){
    p.body.append(bodyText('This aquarium is packed. You can move this fish to your collection before unpacking the cabinet.'));
    p.footer.append(button('Move to Kept',()=>{
      if(g.panel!==p||b!==g.s.fish||!unpackFish(g.s,packed.id,f.id))return;
      g.save();g.sound.play('water',.64);back();
    },'','fish'));
  }
  p.footer.append(button('Journal',back,'primary','book'));
}
export function installJournal(g,system){
  g.catchView=()=>{
    const b=g.s.fish,f=b.landing;if(!f)return;
    const s=species[f.kind],page=b.book[f.kind],size=tanks[tankSize(f)-1];
    const v=displayFish(g,f,{label:page?.count===1?'First catch':page?.best===f.id?'New best':'Landed',lock:true});
    const p=v.panel;
    p.body.append(line(measurement(f),waters[s.habitat].name+' · '+s.style+' fight'),
      bodyText(catchBook(page)),line('Keep for your aquarium',size.name+(size===tanks[2]?'':' or larger')+' · No upkeep'));
    function decide(choice){
      if(g.panel!==p||g.s.fish.landing?.id!==f.id)return;
      const key=decisionKey(f.id);
      g.store.reward(key,profile=>chooseCatch(profile,f.id,choice));
      if(g.s.fish.landing?.id===f.id)return g.tell('Could not save this choice',2.3,'warn');
      g.close();g.sound.play(choice==='sell'?'coin':choice==='release'&&!system.localLine?'water':'button');
      g.tell((choice==='sell'?'+'+money(f.price)+' · '+s.name:choice==='release'?'Returned to the bay':'Kept · '+s.name)+' · +3 XP',2.2,'reward');
      if(system.localLine?.phase==='land')g.activity?.command?.('next',choice==='release'?{release:f.id}:{});
      if(g.s.fish.landing)g.catchView();
    }
    p.footer.append(button('Release',()=>decide('release')),button('Sell '+money(f.price),()=>decide('sell')),button('Keep',()=>decide('keep'),'primary'));
  };
  g.fishJournal=(tab=system.localLine?.zone??0,scroll=0)=>{
    const b=g.s.fish;
    const p=g.open('Fish journal',{label:Object.keys(b.book).length+' / '+shoal.length});
    const back=()=>g.fishJournal(tab,p.body.scrollTop||scroll);
    function render(){
      p.body.replaceChildren(tabs(['Docks','Shallows','Open sea','Kept'],tab,i=>{tab=i;render();p.body.scrollTop=0;}));
      if(b.landing)p.body.append(fishRow(species[b.landing.kind],measurement(b.landing),()=>g.catchView(),'Decide','selected'));
      if(tab===3){
        const placed=g.s.home.items.filter(v=>v.kind==='tank').flatMap(v=>v.aquarium?.fish||[]).concat(g.s.home.tank?.fish||[]);
        p.body.append(bodyText('Open a glass aquarium at home to move fish in or out. The furniture shop sends tanks to your garage.'));
        for(const f of b.kept.concat(placed)){
          const s=species[f.kind];if(!s)continue;
          p.body.append(fishRow(s,measurement(f),()=>record(g,s,f,back),b.kept.includes(f)?tanks[tankSize(f)-1]?.name:'At home'));
        }
        const stored=storedTanks(g.s.home);
        for(const tank of stored)for(const f of tank.aquarium.fish){
          const s=species[f.kind];if(!s)continue;
          p.body.append(fishRow(s,measurement(f),()=>record(g,s,f,back,tank),'Packed'));
        }
        if(!b.kept.length&&!placed.length&&!stored.length)p.body.append(title('No fish kept yet'));
      }else{
        const w=waters[tab];
        p.body.append(title(w.name),bodyText(w.hint));
        for(const s of shoal.filter(f=>f.habitat===tab)){
          const page=b.book[s.key];
          p.body.append(fishRow(s,presentations[s.presentation]+(page?' · '+page.length.toFixed(1)+' cm':''),()=>{
            scroll=p.body.scrollTop;record(g,s,null,back);
          },page?'× '+page.count:'Find',page?'':'unseen'));
        }
      }
      p.footer.replaceChildren(button('How to fish',()=>guide(g,back),'','fishing'),button('Done',()=>g.close(),'primary'));
    }
    render();p.body.scrollTop=scroll;
  };
  g.tackle=(type=g.s.fish.rod)=>{
    const b=g.s.fish;
    if(!Object.hasOwn(rods,type))type='cane';
    const v=preview(g,'Saltglass',{label:money(g.s.cash),range:4.559,focus:1.082,yaw:-.641,pitch:.048});
    const p=v.panel;let zoomed=false;
    const show=()=>{
      const m=rods[type],owned=b.gear.includes(type);
      const rod=rodModel(null,type);rod.rotation.z=-.173;rod.position.set(-.135,.076,0);
      v.set(rod);v.tag(m.name);v.aim(zoomed?.336:m.length*.5+.08,zoomed?1.272:m.length*2.185);
      v.buttons.replaceChildren(button(zoomed?'Full rod':'Reel',()=>{zoomed=!zoomed;show();},'','view'));
      p.body.replaceChildren(title(m.name),bodyText(m.note),line('Cast '+m.range+' m','Retrieve '+m.wind.toFixed(1)+' m/s · Strength ×'+m.strength.toFixed(2)));
      for(const [k,r] of Object.entries(rods)){
        const entry=line(r.name,'',()=>{type=k;show();},k===b.rod?'Equipped':b.gear.includes(k)?'Owned':money(r.cost),k===type?'selected':'');
        const dot=el('i','fabric');dot.style.background=r.color;entry.prepend(dot);p.body.append(entry);
      }
      p.footer.replaceChildren(button('Journal',()=>g.fishJournal(),'','book'),button(owned?(b.rod===type?'Done':'Equip'):'Buy '+money(m.cost),()=>{
        if(p!==g.panel||m!==rods[type])return;
        if(!b.gear.includes(type)){
          if(!g.spend(m.cost,m.name))return;
          b.gear.push(type);
        }
        b.rod=type;g.save();g.close();g.tell(m.name+' equipped');
      },'primary',owned?'check':'bag'));
    };
    show();
  };
}
function guide(g,back){
  const p=g.open('On the water',{label:'Saltglass',back});
  p.body.append(line('1   Pick a stand','Find a rod on the wharf or fish from a seat with the anchor down. Drag to aim at ripples, kelp or pilings.'),
    line('2   Cast','Hold Cast to bend the rod. Release to send the lure. A quick upward flick adds distance.'),
    line('3   Let it settle','Wait, tap Twitch or hold Reel a moment. Small dips mean interest. Tap Lift when the float goes under.'),
    line('4   Play the fish','Push the stick against a sideways run. Push up for a deep pull or down for a jump. Ease off Reel when the line sings and take in slack when it fades.'),
    line('5   Net it','Tap Scoop when the fish comes close. A friend with free hands can help. Only the angler decides its fate.'));
  p.footer.append(button('Journal',back,'primary','book'));
}
