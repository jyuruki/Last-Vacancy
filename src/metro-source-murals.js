// Place the original PC v0.39.0 station mural atlas and Kasumi rail poster.
// Source assets: ArtSource/Atlas/MetroMurals.png and T_KasumiRail.png,
// exact image bytes verified in scripts/restore-metro-art.mjs.
// The PC atlas import splits 2 columns x 3 rows in theme order.
import {point,cm} from './metro-geometry.js';

function onPlatform(p,along,across,height){
  if(p.axis==='x')return point(p.x+along,p.y+height,p.z+across);
  return point(p.x-across,p.y+height,p.z+along);
}
function addImage(data,p,roomId,tag,texture,along,across,width,height,base,uv){
  const left=along-width/2,right=along+width/2,top=base+height;
  const vertices=[
    cm(onPlatform(p,left,across,base)),cm(onPlatform(p,right,across,base)),
    cm(onPlatform(p,right,across,top)),cm(onPlatform(p,left,across,top))
  ];
  const [u0,v0,u1,v1]=uv;
  const mesh={
    room:roomId,tag,texture,material:'PC39/Mural',color:[255,255,255],
    visible:true,solid:false,vertexCount:4,indexCount:6,
    positionArray:Float32Array.from(vertices.flat()),
    indexArray:new Uint32Array([0,1,2,0,2,3]),
    uvArray:new Float32Array([u0,v1,u1,v1,u1,v0,u0,v0]),
    colorArray:new Float32Array(0)
  };
  data.meshes.push(mesh);
}
function muralCell(theme){
  // A two-pixel crop at each edge mirrors the PC Unreal import script.
  // The original PC importer removes exactly 2 pixels from each 887x296 panel.
  const x=theme%2,y=Math.floor(theme/2),epsU=2/1774,epsV=2/887;
  return [x/2+epsU,y/3+epsV,(x+1)/2-epsU,(y+1)/3-epsV];
}
export function addSourceMetroMurals(data,plan){
  let count=0;
  for(const station of plan.stations){
    const uv=muralCell(station.theme);
    for(const p of station.platforms){
      for(const face of [-1,1]){
        const room=face>0?p.roomId:p.returnRoomId;
        const exterior=face>0?12.6:15.4;
        // The mural boards and framed rail map are against existing platform
        // masonry. Native collision and platform access remain unchanged.
        for(const direction of [-1,1]){
          addImage(data,p,room,'PC39/MetroMural/'+station.name+'/'+p.lineId+'/'+face+'/'+direction,
            '/Game/Motel/Atlas/MetroMurals',direction*p.halfAlong*.62,face*(exterior-.19),
            6.06,2.02,1.67,uv);
          count++;
        }
        addImage(data,p,room,'PC39/RailPoster/'+station.name+'/'+p.lineId+'/'+face,
          '/Game/Motel/Atlas/T_KasumiRail',0,face*(exterior-.185),
          1.67,1.12,1.88,[0,0,1,1]);
        count++;
      }
    }
  }
  return count;
}
