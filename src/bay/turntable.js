// Fit the entire turntable in the free part of the screen. Enclosing the
// model in a vertical cylinder keeps the camera still while the player spins
// it. The depth of the nearer end matters on landscape phones.
export function weaponDistance(radius,halfHeight,offset,pitch,width,height,top,viewportHeight,fov){
  const pixel=2*Math.tan(fov*Math.PI/360)/Math.max(1,viewportHeight);
  const left=Math.max(1,width*.5-11)*pixel;
  const up=Math.max(height*.2,height*.5-top-5,1)*pixel;
  const down=Math.max(1,height*.5-12)*pixel;
  const s=Math.sin(pitch),c=Math.cos(pitch);
  // A point at (x,y,z) projects to (x, y*c-z*s) / (distance-z*c-y*s).
  // Maximize each screen-edge inequality over x²+z² <= radius².
  const vertical=k=>radius*Math.abs(c-s*k)+offset*(s+c*k)+halfHeight*Math.abs(s+c*k);
  return Math.max(1.56,
    radius*Math.hypot(c,1/left)+offset*s+halfHeight*Math.abs(s),
    vertical(1/up),vertical(-1/down));
}
