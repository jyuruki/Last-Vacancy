import {dist,damp} from './math.js';
import {box,cyl,blob,ring,group,label,lit,bake,shadow,glow} from './kit.js';
import {H,iron,slate,rim,bronze,honey,indigo} from './bell-stone.js';
import {routes,bellOpen,roomById} from './bell-routes.js';

export function bookmarked(city,last,party=[]){
  if(!city?.watch)return null;
  let selected=null;
  for(const key of Object.keys(routes)){
    const r=city.routes[key];
    if(!r||r.victory||!(key==='spire'?bellOpen(city):city.districts[key]?.captain))continue;
    const friends=party.filter(p=>p.space==='route:'+key&&!p.away&&!p.down);
    const score=(friends.length?2:0)+(last===r.id?1:0);
    if(!selected||score>selected.score)selected={r,score,friends};
  }
  return selected;
}

function leaves(p,side){
  const cover=group(p);
  box(cover,side*.243,0,0,.491,.044,.694,indigo);
  box(cover,side*.245,.041,0,.456,.063,.651,'#c6aa78');
  box(cover,side*.245,.079,0,.447,.018,.641,lit('#f0deb3'));
  for(const sign of [-1,1])box(cover,side*.252,.091,sign*.271,.382,.011,.009,bronze);
  for(let i=0;i<8;i++){
    const w=.199+(i*7%5)*.032;
    box(cover,side*.236,.093,-.147+i*.048,w,.008,.014,i%3?'#9b785e':'#674552');
  }
  box(cover,side*.242,.093,-.212,.087,.011,.087,bronze,H*.5);
  if(side<0)box(cover,-.116,.102,.116,.046,.014,.621,'#c34d42');
  bake(cover);return cover;
}

function lectern(parent,x,z){
  const root=group(parent,x,0,z,-.432),stand=group(root);
  shadow(stand,0,0,2.3,1.784);
  for(const [y,r,h,c] of [[.106,.545,.212,slate],[.239,.448,.084,bronze],[.323,.402,.104,rim],
    [.618,.311,.507,slate],[.884,.389,.079,bronze],[.966,.466,.112,iron]]){
    cyl(stand,0,y,0,r,h,c,8);
  }
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4;
    cyl(stand,Math.sin(a)*.283,.632,Math.cos(a)*.283,.043,.541,bronze,5);
  }
  const desk=group(stand,0,1.083,0);desk.rotation.x=.381;
  box(desk,0,0,0,1.26,.112,.943,iron);box(desk,0,.061,0,1.229,.025,.897,bronze);
  for(const s of [-1,1])box(desk,s*.573,.094,0,.039,.052,.879,lit(honey));
  bake(stand);
  const book=group(root,0,1.174,.037);book.rotation.x=.381;
  const left=leaves(book,-1),right=leaves(book,1);left.rotation.z=-.116;
  right.rotation.z=2.732;
  const marks={};
  for(const [key,d] of Object.entries(routes)){
    const pole=group(root,0,1.902,-.194);
    ring(pole,0,.106,0,.152,.022,lit(d.color),0);
    blob(pole,0,.113,0,.076,.12,.071,lit('#fff8d9'),true);
    glow(pole,0,.113,0,.346,d.color);
    label(pole,d.dungeon,0,-.164,.021,1.437,.272,'#fff1c7','#172338',0,'Headland');
    marks[key]=pole;
  }
  return {root,right,marks};
}

export function bookmarkStand(w){
  const g=w.g,b=g.bell,x=1.928,z=5.686,id='waybook';
  let entry=null,art=null,wait=0;
  const stand=w.solid(x,.603,z,.987,1.208,.817,{owner:id,disabled:true});
  const title=()=>entry?(entry.friends.length?'Join ':'Resume ')+routes[entry.r.key].dungeon:'';
  const sub=()=>{
    if(!entry)return '';
    const {r,friends}=entry;
    if(friends.length)return friends.length+' inside · Join at their side';
    const room=roomById(r,r.checkpoint);
    return 'Checkpoint '+room.number+' · '+r.cleared.length+' of '+r.layout.rooms.length+' clear';
  };
  w.focus(id,x,1.326,z,title,()=>{
    if(!entry)return;
    const {key,id}=entry.r;
    if(b.route(key)?.id!==id)return g.tell('The expedition changed. Check the book again.');
    b.startRoute(key,false,true,id);
  },{hidden:()=>!entry,r:4.156,size:.942,sub});
  const update=(dt,p=g.p)=>{
    if((wait-=dt)<=0){
      wait=.196;
      const last=b.bookmark||g.s.bell.bookmark||g.s.bell.location?.route;
      entry=bookmarked(b.city,last,g.net?.active?g.net.roster():[]);
      // Avoid creating a solid around someone already standing here.
      if(entry&&stand.disabled&&p&&dist(p,stand)<1.02)entry=null;
      if(entry&&!art)art=lectern(w.dynamic,x,z);
      stand.disabled=!entry;
      if(art){
        art.root.visible=!!entry;
        for(const k in art.marks)art.marks[k].visible=entry?.r.key===k;
      }
    }
    if(!entry||!p||!art)return;
    const near=dist(stand,p)<4.634;
    art.right.rotation.z=damp(art.right.rotation.z,near?.116:2.732,6.8,dt);
    art.marks[entry.r.key].position.y=1.866+.043*Math.sin(g.elapsed*2);
  };
  update(0);w.update.push(update);
}
