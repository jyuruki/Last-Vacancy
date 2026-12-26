// In-house practice charts. Times are in milliseconds from the first
// count-in click. A hand never needs to hold a note and tap another lane.
export const laneX=[181,367,593,779,274,686,274,686];
export const sideOf=lane=>lane<4?Math.floor(lane*.5):lane%2;
export const tapY=363,fxTop=437;
export const tapLane=(x,y)=>y>=fxTop?(x<480?4:5):x<274?0:x<480?1:x<686?2:3;
export const dialX=(side,pos)=>side*412+117+314*pos;
export const dialPos=(side,x)=>Math.min(1,Math.max(0,(x-117-side*412)/314));
export function ribbonAt(note,t){
  const i=note.shape.length-1;
  const k=Math.max(0,Math.min(i,(t-note.at)/(note.until-note.at)*i));
  const j=Math.floor(k),f=k-j;
  return note.shape[j]+((note.shape[j+1]??note.shape[j])-note.shape[j])*f;
}
export function ribbonX(note,t){return dialX(note.side,ribbonAt(note,t));}
// Each four-beat figure is performed with the left, right or both hands.
// Lanes 0..3 are taps, 4 and 5 are wide effects. Two dials occupy 6 and 7.
const figures={
  tide:[[0,0],[1,2],[2,1],[3,3]],
  together:[[0,1],[0,2],[1,0],[2,3],[3,0],[3,3]],
  held:[[0,0,2.5],[1,2],[2,3],[3,1]],
  swung:[[0,1],[.5,2],[1.5,0],[2,3],[2.5,0],[3.5,2]],
  ferry:[[0,4],[1,5],[2,1],[2,2],[3,4],[3,5]],
  anchor:[[0,4,2.5],[.5,2],[1.5,3],[2.5,2],[3.5,1]],
  coast:[[0,6,3,[.15,.85]],[1,3],[2,2],[3,3]],
  ripple:[[0,6,3,[.85,.18,.7]],[.5,2],[1.5,5],[2.5,2],[3.5,3]],
  glow:[[0,1,2],[0,3,2],[3,4],[3,5]],
  twist:[[0,6,3,[.1,.8,.32]],[0,7,3,[.9,.2,.68]]],
  bridge:[[0,0],[.5,2],[1,1],[1.5,3],[2,4],[2.5,5],[3,1],[3.5,2]],
  dotted:[[0,4,1],[.5,3],[1.5,1],[2,2,1.5],[2.5,0],[3.5,1]],
  spring:[[0,0],[0,3],[.5,1],[1,2],[1.5,4],[2,1],[2,2],[3,4],[3,5]],
  wind:[[0,6,3,[.82,.12,.83,.4]],[0,5],[1,3],[1.5,2],[2.5,3],[3.5,2]],
  pier:[[0,6,3,[.08,.87,.65,.15]],[0,7,3,[.79,.14,.4,.87]],[3.5,1],[3.5,2]],
  moor:[[0,1,2],[0,7,2.5,[.12,.78,.38]],[2.5,0],[3,4],[3,5]],
  break:[[0,0],[.5,1],[1,3],[1.5,2],[2,0],[2.5,1],[3,2],[3.5,3]],
  signal:[[0,4,1.5],[0,5,1.5],[2,0],[2,3],[2.5,1],[3,2],[3.5,1]],
  surf:[[0,0],[0,3],[.5,1],[.5,2],[1,0],[1,3],[2,4],[2.5,5],[3,1],[3,2]],
  still:[[0,0,1.5],[.5,2,1.5],[2.5,4],[2.5,5]]
};
const scores=[
  ['Lilt',96,'tide ~tide together held ~held ferry coast ~coast glow swung ~swung anchor ~anchor twist together still'],
  ['Wake',120,'together swung held ~held ferry glow bridge ~bridge coast ~coast dotted ~dotted ripple ~ripple spring ~spring twist moor ~moor still'],
  ['Gale',138,'swung bridge ~bridge dotted ~dotted spring ~spring signal wind ~wind twist moor ~moor break ~break glow ripple ~ripple surf ~surf pier wind ~pier still']
];
const mirrored=[3,2,1,0,5,4,7,6];
function compose([name,bpm,sequence]){
  const beat=60000/bpm,notes=[],bars=sequence.split(' ');
  for(const [i,pattern] of bars.entries()){
    const flip=pattern.startsWith('~');
    for(const [start,key,duration=0,path] of figures[flip?pattern.slice(1):pattern]){
      const lane=flip?mirrored[key]:key;
      const at=beat*((1+i)*4+start);
      notes.push({at,lane,side:sideOf(lane),until:at+beat*duration,
        shape:path&&flip?path.map(n=>1-n):path,dial:!!path,hold:duration>0&&!path});
    }
  }
  notes.sort((a,b)=>a.at-b.at||a.lane-b.lane);
  const last=[0,0];
  for(const [id,q] of notes.entries()){
    if(q.at-last[q.side]<200)throw Error(name+' has conflicting notes at '+q.at);
    last[q.side]=q.until;q.id=id;
  }
  // A local, rights-cleared track can optionally supply an AudioBuffer
  // aligned to the first playable beat after the four-count.
  return {name,bpm,beat,notes,length:Math.ceil(beat*(4+bars.length*4)+630),lead:bpm===96?2110:bpm===120?1780:1575};
}
export const charts=scores.map(compose);
