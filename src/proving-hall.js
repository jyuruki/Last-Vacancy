import * as THREE from 'three';

const HEIGHT=6.1;
export class ProvingHall {
  constructor(scene,{venue,seed}) {
    this.scene=scene;this.seed=seed;this.venue=venue;this.layout={version:2};
    this.previousBackground=scene.background;this.previousFog=scene.fog;
    scene.background=new THREE.Color(0x101b1d);scene.fog=null;
    this.spawn=new THREE.Vector3(0,0,.22);this.bossSpawn=new THREE.Vector3(0,0,-7.16);
    this.spawnYaw=0;this.doors=[];this.spawnPoints=[];
    this.bounds=new THREE.Box3(new THREE.Vector3(-12,0,-11.5),new THREE.Vector3(12,HEIGHT,11.5));
    this.rooms=[{id:0,name:'The Proving Hall',address:'The Proving Hall',level:0,center:new THREE.Vector3(),opened:true,w:24,d:23}];
    this.interactables=[{type:'practice-console',label:'Change boss or leave practice',roomId:0,pos:new THREE.Vector3(0,0,11.2)}];
    this.group=new THREE.Group();
    const material=(color,glow=false)=>glow?new THREE.MeshBasicMaterial({color}):new THREE.MeshStandardMaterial({color,roughness:.8});
    const deck=material(0x323735),walls=material(0x354546),bronze=material(0x967451),warm=material(0xffdb9e,true),cold=material(0x9de1d2,true);
    const pieces=new Map();
    const panel=(finish,x,y,z,w,h,d)=>{
      if(!pieces.has(finish))pieces.set(finish,[]);
      pieces.get(finish).push(new THREE.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
    };
    panel(deck,0,-.12,0,24.4,.24,23.4);panel(walls,0,HEIGHT+.1,0,24.4,.2,23.4);
    for(const sign of [-1,1]){
      panel(walls,sign*12.1,HEIGHT/2,0,.2,HEIGHT,23);
      panel(walls,0,HEIGHT/2,sign*11.6,24.4,HEIGHT,.2);
      for(let i=-3;i<=3;i++){
        const t=i*3.18;
        panel(bronze,sign*11.97,1,t,.055,.055,2.94);panel(bronze,t,1,sign*11.47,2.94,.055,.055);
        panel(cold,sign*11.93,3.45,t,.09,1.35,.055);panel(warm,t,3.45,sign*11.43,.055,1.35,.09);
        panel(warm,sign*10.6,6.05,t,.18,.08,2.3);
      }
    }
    panel(bronze,0,1.45,11.4,2.7,1,.14);panel(cold,0,1.52,11.30,2.24,.065,.04);
    const unit=new THREE.BoxGeometry();
    for(const [finish,matrices] of pieces){
      const mesh=new THREE.InstancedMesh(unit,finish,matrices.length);
      matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));this.group.add(mesh);
    }
    for(const r of [4.1,8.05]){
      const ring=new THREE.Mesh(new THREE.RingGeometry(r-.025,r+.025,80),bronze);
      ring.rotation.x=-Math.PI/2;ring.position.y=.006;this.group.add(ring);
    }
    this.group.add(new THREE.HemisphereLight(0xffebc7,0x56756c,2.5));
    const key=new THREE.DirectionalLight(0xb7ded9,2.3);key.position.set(-3,6,3);this.group.add(key);scene.add(this.group);
  }
  roomAt(){return this.rooms[0];}
  groundY(){return 0;}
  canMove(x,z,y,radius=.28,height=1){return Math.abs(x)+radius<=12&&Math.abs(z)+radius<=11.5&&y>=-.01&&y+height<=HEIGHT+.001;}
  path(from,to){return [to.clone()];}
  raycastDistance(origin,direction,max,ignore,hitNormal){
    let distance=max;
    for(const axis of ['x','y','z']){
      const d=direction[axis];if(!d)continue;
      const side=d>0?this.bounds.max[axis]:this.bounds.min[axis];
      const t=(side-origin[axis])/d;if(t>=0&&t<distance){ distance=t; if(hitNormal){hitNormal.set(0,0,0);hitNormal[axis]=-Math.sign(d);} }
    }
    return distance;
  }
  update(){}
  dispose(){
    this.scene.remove(this.group);
    this.scene.background=this.previousBackground;this.scene.fog=this.previousFog;
    const geo=new Set(),mats=new Set();
    this.group.traverse(o=>{if(o.geometry)geo.add(o.geometry);if(o.material)mats.add(o.material);if(o.isInstancedMesh)o.dispose();});
    for(const g of geo)g.dispose();for(const m of mats)m.dispose();
  }
}
