import * as T from 'three';
import {CoachFleet} from '../metro-coaches.js';
import {RAIL,LINE_COLORS,carAt,carCenter,along,across} from '../metro-rail.js';
import {bake,group,box,ring,canvasMat} from './kit.js';

// One shared batch per carriage, repeated only in the section you can see
// from a window, a platform, or the next gangway. All 8 shells remain solid.
function handrails(){
  const art=group();
  for(const side of [-1,1]){
    const z=.792*side;
    for(const x of [-5.17,0,5.17]){
      const n=x?3:5;
      box(art,x,2.047,z,.478*n,.035,.035,'#414d54');
      for(const d of [-1,1])box(art,x+d*.167*n,2.134,z,.045,.212,.042,'#d0ba91');
      for(let i=0;i<n;i++){
        const u=x+.478*(i-(n-1)/2),accent=i===(n-1)/2;
        box(art,u,1.946,z,.042,.21,.018,accent?'#c25d39':'#4e5b63');
        ring(art,u,1.778,z,.079,.016,accent?'#ff835a':'#fff0ca',0,0,0,9);
      }
      box(art,x,.532,side*1.016,x?1.882:3.229,.021,.041,'#e7b779');
    }
    for(const door of [-1,1]){
      const u=door*RAIL.doorCenter;
      box(art,u,.007,side*1.296,2.37,.012,.144,'#ffc875');
      box(art,u,.011,side*1.26,2.37,.012,.018,'#6d4a36');
      for(const e of [-1,1]){
        box(art,u+e*1.221,1.031,side*1.331,.072,2.052,.076,'#324657');
        box(art,u+e*1.221,1.682,side*1.288,.047,.68,.014,'#ffc775');
      }
    }
    box(art,0,2.207,side*.43,12.375,.044,.066,'#fff3ce');
    box(art,0,.009,side*.574,12.709,.015,.028,'#a2bbbd');
    for(const e of [-1,1]){
      box(art,e*6.301,1.34,side*.78,.061,1.61,.047,'#d1a057');
      box(art,e*6.236,1.929,side*1.031,.043,.057,.391,'#324657');
    }
  }
  return bake(art).children[0].geometry;
}

export class CommuterFleet extends CoachFleet{
  constructor(scene){
    super(scene,3);
    this.geometry.rails=handrails();
    this.geometry.screen=new T.PlaneGeometry(2.326,.233);
  }
  make(){
    const model=super.make(),matrix=this.transform;
    const rails=model.rails=new T.InstancedMesh(this.geometry.rails,this.finish,3);
    for(let i=0;i<3;i++)rails.setMatrixAt(i,matrix.makeTranslation(RAIL.pitch*(i-1),0,0));
    rails.computeBoundingSphere();model.group.add(rails);
    if(typeof document!=='undefined'){
      const material=canvasMat(512,56,()=>{},{transparent:false,depthWrite:true});
      const signs=model.signs=new T.InstancedMesh(this.geometry.screen,material,4*RAIL.cars);
      let i=0;
      for(let k=0;k<RAIL.cars;k++)for(const end of [-1,1])for(const side of [-1,1]){
        matrix.makeRotationY(side>0?Math.PI:0);
        matrix.setPosition(carCenter(k)+end*RAIL.doorCenter,2.127,side*1.323);
        signs.setMatrixAt(i++,matrix);
      }
      signs.computeBoundingSphere();model.group.add(signs);
    }
    return model;
  }
  render(trains,p,rider){
    super.render(trains.filter(t=>t===rider||Math.abs(p.y-t.pose.y)<8.5||t.pose.y>8&&p.y>6));
    for(const {train:t,group,rails,signs} of this.models){
      if(!group.visible||!t)continue;
      const {pose,line}=t;
      const u=along(line,p)-along(line,pose),v=across(line,p)-across(line,pose);
      rails.visible=Math.abs(v)<21&&t.distance<26;
      if(rails.visible)rails.position.x=carCenter(Math.min(RAIL.cars-2,Math.max(1,carAt(u))));
      if(!signs)continue;
      signs.visible=t.distance<29;
      if(!signs.visible)continue;
      const name=line.stops[pose.docked?pose.here:pose.next].name;
      const message=(pose.turning?'Reverse':pose.docked?pose.open>.82?'At':'Stand clear':'Next')+' · '+name;
      const key=line.id+'/'+message;
      if(signs.userData.key===key)continue;
      signs.userData.key=key;
      const texture=signs.material.map,ctx=texture.image.getContext('2d');
      ctx.fillStyle='#0e232b';ctx.fillRect(0,0,512,56);
      ctx.fillStyle='#'+LINE_COLORS[line.id%5].toString(16).padStart(6,'0');
      ctx.fillRect(0,0,130,56);ctx.fillStyle='#fff8e5';
      ctx.font='900 32px Bay, sans-serif';ctx.textBaseline='middle';ctx.textAlign='center';
      ctx.fillText(line.name.toUpperCase(),65,30,114);
      ctx.fillStyle=pose.open>.82?'#8bf6c9':'#ffcf86';ctx.fillText(message,322,30,356);
      texture.needsUpdate=true;
    }
  }
  dispose(){
    for(const {signs} of this.models)if(signs){signs.material.map.dispose();signs.material.dispose();}
    super.dispose();
  }
}
