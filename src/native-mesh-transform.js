import * as THREE from 'three';

/** B * R(Unreal) * B^-1, where B(X,Y,Z)=(X,Z,Y). The original GLBs use
 * metres; captured model scales are dimensionless and positions centimetres. */
export function nativeComponentMatrix(data) {
  const [pitch,yaw,roll]=(data.rotation||[0,0,0]).map(THREE.MathUtils.degToRad);
  const cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw),cr=Math.cos(roll),sr=Math.sin(roll);
  const [sx,syScale,sz]=data.scale||[1,1,1], [x,y,z]=data.position||[0,0,0];
  return new THREE.Matrix4().set(
    cp*cy*sx,(-cr*sp*cy-sr*sy)*sz,(sr*sp*cy-cr*sy)*syScale,x/100,
    sp*sx,cr*cp*sz,-sr*cp*syScale,z/100,
    cp*sy*sx,(cy*sr-cr*sp*sy)*sz,(sr*sp*sy+cr*cy)*syScale,y/100,
    0,0,0,1,
  );
}
