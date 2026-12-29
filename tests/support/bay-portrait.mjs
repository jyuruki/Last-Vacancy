// Only the soft floor shadow needs a canvas to build a Person in Node.
export function shadowCanvas(t){
  const prior=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
  t.after(()=>{if(prior)globalThis.document=prior;else delete globalThis.document;});
}
