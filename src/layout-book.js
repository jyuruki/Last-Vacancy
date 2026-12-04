export const VENUE_IDS = ['Motel','Ferry','Mall','Nature','Inbetween','Vertigo','TerminalZero'];

export function standardSeed(venue, size, seed) {
  const slot = VENUE_IDS.indexOf(venue);
  if (slot < 0) throw new Error('Unknown location.');
  // Standard and procedural maps use adjacent tags. Keep the run entropy
  // for the opening and explicitly preserve a recorded facility seed.
  let salt = Number(seed);
  if (!Number.isSafeInteger(salt)) {
    salt = 0;
    for (const char of String(seed)) salt = Math.imul(salt,31)+char.charCodeAt(0);
  }
  return String(((0x20 + 2*slot)<<24) | ((size&3)<<22) | (salt&0x3fffff));
}

export function savedLayout(record, name) {
  const title = String(name??'').trim().slice(0,48);
  if (!title) throw new Error('Give the layout a name.');
  if (!VENUE_IDS.includes(record?.venue) || !String(record?.seed??'').length)
    throw new Error('The layout needs a location and seed.');
  const layout = {name:title, venue:record.venue, size:Math.max(0,Math.min(3,Number(record.size??1)|0)),
    seed:String(record.seed).slice(0,48), worldVersion:record.worldVersion||1};
  if (Number.isSafeInteger(record.facilitySeed)) layout.facilitySeed=record.facilitySeed;
  return layout;
}
