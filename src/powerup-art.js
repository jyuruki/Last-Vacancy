import * as THREE from 'three';

// MotelPowerup.cpp defines these as linear RGB colors. MotelPowerupArt.cpp
// stamps the symbols into a two-sided enamel badge, 46 cm across.
export const POWERUP_BADGES = Object.freeze({
  MaxAmmo:      {label:'MAX AMMO',      tint:[.40,.92,.55]},
  InfiniteAmmo: {label:'INFINITE AMMO', tint:[.29,.84,.98]},
  Nuke:         {label:'NUKE',          tint:[1,.70,.15]},
  InstaKill:    {label:'INSTA-KILL',    tint:[1,.28,.19]},
  DoublePoints: {label:'DOUBLE POINTS', tint:[.82,.40,1]}
});

const brass = new THREE.Color(.42,.24,.085);
const darkBrass = new THREE.Color(.16,.085,.027);
const rim = new THREE.Color(.63,.42,.18);
const enamel = new THREE.Color(.018,.033,.030);
const disk = (x,y,r,n=24) => Array.from({length:n},(_,i)=>{
  const a = i/n*Math.PI*2;
  return [x+r*Math.cos(a), y+r*Math.sin(a)];
});
const chamfer = (half,cut) => [
  [-half+cut,-half],[half-cut,-half],[half,-half+cut],[half,half-cut],
  [half-cut,half],[-half+cut,half],[-half,half-cut],[-half,-half+cut]
];

export function makePowerupBadge(type) {
  if (!Object.prototype.hasOwnProperty.call(POWERUP_BADGES, type)) return null;
  const def = POWERUP_BADGES[type];
  const ink = new THREE.Color(...def.tint);
  const positions = [], colors = [], indices = [];
  function vertex(x,y,z,color) {
    colors.push(color.r,color.g,color.b);
    positions.push(x/100,y/100,z/100);
    return positions.length/3-1;
  }
  // Draw the same readable artwork on each side, including the numeral.
  // Mirroring X and depth together rotates the back face 180°.
  function faces(points, depth, color) {
    for (const side of [1,-1]) {
      const start = positions.length/3;
      for (const [x,y] of points) vertex(x*side,y,depth*side,color);
      for (let i=1;i<points.length-1;i++) indices.push(start,start+i,start+i+1);
    }
  }
  function rectangle(x,y,w,h,z,c) {
    faces([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],z,c);
  }
  // Adjacent strokes share their corner vertices, keeping the enamel smooth
  // even when the infinity loop is viewed close up in a headset.
  function ribbon(points,width,z,closed=false) {
    const count=points.length;
    const side=(a,b)=>{
      const dx=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dx,dy);
      return [-dy/length,dx/length];
    };
    const edges=points.map((p,i)=>{
      const prev=points[(i+count-1)%count], next=points[(i+1)%count];
      const before=(!closed&&i===0)?side(p,next):side(prev,p);
      const after=(!closed&&i===count-1)?before:side(p,next);
      const nx=before[0]+after[0],ny=before[1]+after[1];
      const scale=width/(2*(nx*after[0]+ny*after[1]));
      return [[p[0]-nx*scale,p[1]-ny*scale],[p[0]+nx*scale,p[1]+ny*scale]];
    });
    for(let i=0;i<(closed?count:count-1);i++) {
      const a=edges[i],b=edges[(i+1)%count];
      faces([a[0],b[0],b[1],a[1]],z,ink);
    }
  }
  function stroke(a,b,width,z) { ribbon([a,b],width,z); }

  const shoulder = chamfer(23,9), bevel = chamfer(22.45,8.75);
  for (let i=0;i<shoulder.length;i++) {
    const j=(i+1)%shoulder.length;
    const a=shoulder[i], b=shoulder[j], c=bevel[j], d=bevel[i];
    const start=positions.length/3;
    vertex(...a,-2.2,darkBrass); vertex(...b,-2.2,darkBrass);
    vertex(...b,2.2,brass); vertex(...a,2.2,brass);
    indices.push(start,start+1,start+2,start,start+2,start+3);
    for (const side of [-1,1]) {
      const edge=positions.length/3;
      vertex(...a,side*2.2,brass); vertex(...b,side*2.2,brass);
      vertex(...c,side*2.8,rim); vertex(...d,side*2.8,rim);
      if (side===1) indices.push(edge,edge+1,edge+2,edge,edge+2,edge+3);
      else indices.push(edge,edge+2,edge+1,edge,edge+3,edge+2);
    }
  }
  faces(bevel,2.8,brass);
  faces(chamfer(21.4,8.1),2.86,enamel);
  for (const sign of [-1,1]) {
    stroke([-6,sign*18.2],[6,sign*18.2],1.05,3.2);
    faces(disk(sign*18.3,0,.85,8),3.25,rim);
  }
  const glyphDepth=3.65, detailDepth=4.1;
  switch (type) {
    case 'MaxAmmo':
      for (const x of [-7,0,7]) {
        faces([[x-2.3,-7],[x+2.3,-7],[x+2.3,5.6],[x,10],[x-2.3,5.6]],glyphDepth,ink);
        rectangle(x-2.35,-5.5,4.7,1.1,detailDepth,enamel);
      }
      rectangle(-11,-10.6,22,2.3,glyphDepth,ink);
      break;
    case 'InfiniteAmmo': {
      const loop = a => [13*Math.sin(a),7.7*Math.sin(2*a)];
      ribbon(Array.from({length:48},(_,i)=>loop(i*Math.PI/24)),3,glyphDepth,true);
      break;
    }
    case 'Nuke':
      faces(disk(0,0,2.8),glyphDepth,ink);
      for (let blade=0;blade<3;blade++) for (let i=0;i<8;i++) {
        const a=(blade*120+60+i*7.5)*Math.PI/180, b=a+Math.PI/24;
        const polar=(r,t)=>[r*Math.cos(t),r*Math.sin(t)];
        faces([polar(4.2,a),polar(13,a),polar(13,b),polar(4.2,b)],glyphDepth,ink);
      }
      break;
    case 'DoublePoints': {
      const points=[[-13,5],[-10,8],[-6,8],[-3,5],[-3,2],[-12,-7],[-2,-7]];
      ribbon(points,2.6,glyphDepth);
      stroke([3,3],[12,-6],2.8,glyphDepth); stroke([3,-6],[12,3],2.8,glyphDepth);
      break;
    }
    case 'InstaKill':
      faces(disk(0,2,10.1),glyphDepth,ink);
      rectangle(-5.9,-9.7,11.8,8.3,glyphDepth,ink);
      faces(disk(-4.5,2.1,2.7),detailDepth,enamel);
      faces(disk(4.5,2.1,2.7),detailDepth,enamel);
      faces([[-1.7,-3.6],[1.7,-3.6],[0,-.5]],detailDepth,enamel);
      for(const x of [-2.5,1.4]) rectangle(x,-9.8,1.15,3.25,detailDepth,enamel);
      break;
  }

  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  // Unlit enamel retains its intended contrast under every venue's fixtures
  // and exposure. All faces and the glyph are batched in one draw call.
  const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  mesh.name=def.label+' enamel badge';
  return mesh;
}

function makeCaption(definition) {
  const canvas=document.createElement('canvas');
  canvas.width=512; canvas.height=80;
  const ctx=canvas.getContext('2d');
  const hue='#'+new THREE.Color(...definition.tint).getHexString();
  ctx.font='bold 44px Arial, sans-serif';
  const width=Math.ceil(ctx.measureText(definition.label).width+32);
  const left=(canvas.width-width)/2;
  ctx.fillStyle='rgba(9,19,16,.90)';
  ctx.fillRect(left,9,width,62);
  ctx.fillStyle=hue;
  ctx.fillRect(left,9,4,62);
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(definition.label,canvas.width/2+2,41);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const caption=new THREE.Sprite(new THREE.SpriteMaterial({map,toneMapped:false,depthWrite:false}));
  caption.name=definition.label+' caption';
  caption.scale.set(.88,.1375,1);
  return caption;
}

export function createPowerupArt(type) {
  const badge=makePowerupBadge(type);
  if (!badge) return null;
  const group=new THREE.Group();
  const caption=makeCaption(POWERUP_BADGES[type]);
  group.name=POWERUP_BADGES[type].label;
  group.add(badge,caption);
  return {
    group,
    update(age,remaining,eye) {
      const bob=.04*Math.sin(age*2.9);
      badge.position.y=.53+bob;
      badge.rotation.y=age*THREE.MathUtils.degToRad(52);
      const reveal=THREE.MathUtils.smoothstep(age,0,.27);
      badge.scale.setScalar(reveal*(remaining<5 ? .92+.08*Math.cos(age*9) : 1));
      caption.position.y=badge.position.y+.34;
      caption.visible=reveal>.4 && (!eye || group.position.distanceToSquared(eye)<6.5**2);
    },
    dispose() {
      group.removeFromParent();
      badge.geometry.dispose(); badge.material.dispose();
      caption.material.map.dispose(); caption.material.dispose();
    }
  };
}
