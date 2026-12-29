export const materialLimit=99;

// A receipt may contain more than the room left on a shelf. Keep that
// excess separate so a single trip can report which materials overflowed.
// Reuse a matching entry on later runs without discarding older batches.
export function addParts(p,parts){
  const stored={};
  for(const [kind,n] of Object.entries(parts)){
    if(!Object.hasOwn(p.parts,kind)||!Number.isSafeInteger(n)||n<=0)continue;
    const ready=Math.min(n,materialLimit-p.parts[kind]);
    p.parts[kind]+=ready;
    const amount=n-ready;
    if(!amount)continue;
    stored[kind]=amount;
    const row=p.lv.salvage.find(b=>b.kind===kind&&Number.isSafeInteger(b.amount+amount));
    if(row)row.amount+=amount;
    else p.lv.salvage.push({kind,amount});
  }
  return stored;
}

export function reserves(p){
  const stored={},fit={};let space=0;
  for(const {kind,amount} of p.lv.salvage){
    if(Object.hasOwn(p.parts,kind)&&amount>0)stored[kind]=(stored[kind]||0)+amount;
  }
  for(const [kind,amount] of Object.entries(stored)){
    const count=Math.min(materialLimit-p.parts[kind],amount);
    if(count>0){fit[kind]=count;space+=count;}
  }
  return {stored,fit,space};
}

export function refillMaterials(p){
  const moved={};
  for(const b of p.lv.salvage){
    const {kind,amount}=b,units=Math.min(materialLimit-p.parts[kind],amount);
    if(units>0){
      p.parts[kind]+=units;b.amount-=units;
      moved[kind]=(moved[kind]||0)+units;
    }
  }
  p.lv.salvage=p.lv.salvage.filter(b=>b.amount>0);
  return moved;
}
