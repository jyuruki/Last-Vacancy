import * as THREE from 'three';
import { along, across, LINE_COLORS, scheduledArrival } from './metro-rail.js';

function sign(scene) {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=112;
  const ctx=canvas.getContext('2d');
  if (!ctx) return null;
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshBasicMaterial({map:texture});
  const geometry=new THREE.PlaneGeometry(4.2,.92), root=new THREE.Group();
  const front=new THREE.Mesh(geometry,material), back=new THREE.Mesh(geometry,material);
  back.rotation.y=Math.PI; root.add(front,back); scene.add(root);
  return {root,geometry,texture,material,ctx,key:null};
}

// A small, reusable pool covers the closest visible platforms. Only refresh
// a display's canvas when the printed countdown or destination changes.
export class MetroBoards {
  constructor(scene) { this.scene=scene; this.signs=[]; this.nextCheck=-Infinity; }

  update(lines,player,clock) {
    if (clock<this.nextCheck) return;
    this.nextCheck=clock+.2;
    const candidates=[];
    for (const line of lines) for (const [index,stop] of line.stops.entries()) {
      if (Math.abs(player.y-stop.y)>8) continue;
      const du=along(line,player)-along(line,stop), dv=across(line,player)-across(line,stop);
      if (Math.abs(du)>92 || Math.abs(dv)>32) continue;
      candidates.push({line,index,stop,distance:Math.hypot(du,dv)});
    }
    candidates.sort((a,b)=>a.distance-b.distance);
    let used=0;
    for (const {line,index,stop} of candidates.slice(0,3)) for (const face of [-1,1]) {
      const board=this.signs[used]??sign(this.scene);
      if (!board) continue;
      this.signs[used++]=board;
      board.root.visible=true;
      const cross=face*6, alongOffset=face*4.8;
      board.root.position.set(stop.x+(line.axis==='z'?-cross:alongOffset),stop.y+2.85,
        stop.z+(line.axis==='z'?alongOffset:cross));
      board.root.rotation.y=(line.axis==='z'?-Math.PI/2:0)+(face<0?Math.PI:0);
      const eta=scheduledArrival(line,index,face,clock);
      const end=face>0?line.stops.length-1:0;
      const destination=end===index?'TURNBACK':line.stops[end].name.toUpperCase();
      const key=[line.id,index,face,eta].join('/');
      if (key===board.key) continue;
      board.key=key;
      const ctx=board.ctx, color='#'+LINE_COLORS[line.id%5].toString(16).padStart(6,'0');
      ctx.fillStyle='#10191c'; ctx.fillRect(0,0,512,112);
      ctx.fillStyle=color; ctx.fillRect(0,0,12,112);
      ctx.fillStyle='#e5e9dc'; ctx.font='bold 26px sans-serif';
      ctx.fillText(line.name.toUpperCase()+' LINE  ·  PLATFORM '+(1+2*line.id+Number(face<0)),24,36,475);
      ctx.fillStyle='#ffc16d'; ctx.font='bold 31px sans-serif';
      ctx.fillText(destination,24,86,305);
      ctx.textAlign='right'; ctx.fillText(eta?eta+' s':'AT PLATFORM',494,86,145); ctx.textAlign='left';
      board.texture.needsUpdate=true;
    }
    for (let i=used;i<this.signs.length;i++) this.signs[i].root.visible=false;
  }

  dispose() {
    for (const s of this.signs) {
      this.scene.remove(s.root); s.geometry.dispose(); s.texture.dispose(); s.material.dispose();
    }
  }
}
