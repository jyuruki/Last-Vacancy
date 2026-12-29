import {validSprints} from './plate-best.js';

const map=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const length=n=>Number.isFinite(n)&&n>=0;
const key=v=>typeof v==='string'&&!!v&&v.length<=250&&v!=='prototype'&&!Object.hasOwn(Object.prototype,v);

export const paymentKey=key;
export const paymentBody=v=>map(v)&&(v.cash==null||Number.isSafeInteger(v.cash))&&(v.xp==null||natural(v.xp));

// Check pending payments before selecting a bank. Clearing a broken queue
// would either lose money owed to a visitor or let a prize be claimed twice.
export function checkWallet(p){
  const stats=p.stats;
  if(!key(p.id)||!natural(p.cash)||!natural(p.earned)||!natural(p.xp)||!length(p.time)||
    !map(stats)||!validSprints(stats.sprints)||!natural(stats.pies)||!natural(stats.deliveries)||!natural(stats.shots)||
    !length(stats.distance)||!length(stats.longest)||stats.races!==undefined&&!natural(stats.races)||
    !Array.isArray(stats.recipes)||!stats.recipes.every(key)||!Array.isArray(stats.visits)||
    !Array.isArray(p.ledger)||!p.ledger.every(q=>map(q)&&Number.isSafeInteger(q.value)&&length(q.time))||
    !Array.isArray(p.reports)||!p.reports.every(map)||!map(p.finds))throw Error('Incomplete wallet or journal');
  if(!map(p.receipts)||!Object.entries(p.receipts).every(([k,v])=>key(k)&&natural(v)&&v>0)||
    !map(p.outbox)||!Object.entries(p.outbox).every(([k,v])=>key(k)&&map(v)&&key(v.to)&&paymentBody(v.body)))
    throw Error('Incomplete party payment');
}
