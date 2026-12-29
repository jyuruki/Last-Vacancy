// Looking west, column 1 is on the left. Fill the easiest rows and
// columns first, leaving room above and below for later deliveries.
export const shelfRows=[2,3,1,4,0,5];
export const shelfOrder=shelfRows.flatMap(row=>[3,4,2,5,1,6,0,7].map(col=>row*8+col));
export const shelfName=slot=>'ABCDEF'[slot>>3]+(slot%8+1);
export const shelfCell=slot=>({x:7.761,y:.197+(5-(slot>>3))*.397,z:-2.16+(3.5-slot%8)*.748});

// Old households only saved the ordered stock list. Slot numbers are a
// display preference, never a second inventory or a reason to drop a box.
export function shelfSlots(h){
  const reserved=new Map(),slots=h.storage.map(()=>-1);
  if(Array.isArray(h.shelves)){
    for(let i=0;i<Math.min(48,h.shelves.length);i++){
      const id=h.shelves[i];
      if(typeof id==='string'&&!reserved.has(id))reserved.set(id,i);
    }
  }
  const free=new Set(shelfOrder);
  h.storage.forEach(({id},i)=>{
    const slot=reserved.get(id);
    if(free.delete(slot))slots[i]=slot;
  });
  const next=free.values();
  return slots.map(s=>s===-1?next.next().value:s);
}

// Appends fill the next empty cell deterministically. At removal, remember
// where the remaining boxes were, without carrying coordinates into a room.
export function takeShelfItem(h,item){
  const index=h.storage.indexOf(item);
  if(index<0)return false;
  const slots=shelfSlots(h),shelves=Array(48).fill(null);
  h.storage.forEach((other,i)=>{if(i!==index)shelves[slots[i]]=other.id;});
  h.storage.splice(index,1);h.shelves=shelves;
  return true;
}

export function visitingSlots(shared){
  const n=Math.min(48,Math.max(0,shared?.shelfCount|0)),slots=shared?.shelfSlots;
  return Array.isArray(slots)&&slots.length===n&&new Set(slots).size===n&&
    slots.every(i=>Number.isInteger(i)&&i>=0&&i<48)?slots:shelfOrder.slice(0,n);
}

// One analytic ray test covers all 48 boxes. Only the exposed face of a
// stocked cell is a direct pickup. Board edges and gaps still open the list.
export function rackHit(targets,eye,ax,ay,az,last){
  if(ax>-.035||eye.x<=7.93)return;
  const at=(7.93-eye.x)/ax;
  if(at>3.17||(ax*ax+az*az)*at*at>2.34**2)return;
  const y=eye.y+ay*at,z=eye.z+az*at;
  const col=Math.round(3.5-(z+2.16)/.748),row=5-Math.round((y-.347)/.397);
  if(col<0||col>7||row<0||row>5)return;
  const o=targets[row*8+col];
  if(!o)return;
  const pad=last===o?.036:0;
  if(Math.abs(z-o.z)>.219+pad||Math.abs(y-o.y)>.151+pad)return;
  return {o,at,x:7.93,y,z};
}
