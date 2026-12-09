import * as THREE from 'three';

export function nativeMaterialName(path){return String(path||'').split('/').pop().split('.')[0];}

/** The original UE importer crops integer pixel bounds, not six mathematical
 * fractions. Keeping that crop avoids bleeding borders into the mural. */
export function nativeMuralRegion(name){
  const match=/^T_MetroMural([0-5])$/.exec(name||'');
  if(!match)return null;
  const theme=Number(match[1]),column=theme%2,row=Math.floor(theme/2),width=1774,height=887;
  return [(Math.round(column*width/2)+2)/width,(Math.round(row*height/3)+2)/height,
    (Math.round((column+1)*width/2)-2)/width,(Math.round((row+1)*height/3)-2)/height];
}

/** Emulate the small source material graphs used by the captured city.
 * This preserves source vertex colors, print UVs and grain without importing
 * Unreal shaders into WebGL. Lighting/postprocessing still use the browser. */
export function nativeCitySurfaceMaterial(grain){
  const material=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.86,vertexColors:true,
    side:THREE.DoubleSide,map:grain,emissive:0xffffff,emissiveIntensity:.86});
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        float nativeGrain = texture2D(map, vMapUv).r;
        diffuseColor.rgb *= mix(0.85, 1.15, nativeGrain);
      #endif
    `).replace('#include <emissivemap_fragment>','totalEmissiveRadiance = diffuseColor.rgb * 0.86;');
  };
  material.customProgramCacheKey=()=> 'native-pc39-city-grain-v1';
  return material;
}
