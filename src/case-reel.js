import { assetUrl } from './assets-manifest.js';
import { CASES, KNIFE_SHAPES, RARITIES, WEAPONS, WEAPON_BY_ID } from './data.js';
import { itemName, rollItem } from './profile.js';
import { REEL_COLORS, REEL_SHAPES } from './reel-geometry.js';

const TILE_W = 224, TILE_H = 102, CARD = 162, STEP = 170, HEIGHT = 168;
const MODELS = [...WEAPONS.map(w => w.id), ...KNIFE_SHAPES.map((_, i) => 'Knife' + i)];
const SPIN_MS = 3000, LANDED_MS = 750;
const keyFor = item => item.weaponId === 'Knife' ? 'Knife' + item.shape : item.weaponId;
const weaponName = item => item.weaponId === 'Knife' ? KNIFE_SHAPES[item.shape] : WEAPON_BY_ID[item.weaponId].name;

// The award has already been committed by ProfileStore. These unowned display
// items sample the same case pool, and never enter inventory or gameplay RNG.
export function caseStrip(winner, rng = Math.random) {
  const winnerIndex = 18;
  const cards = Array.from({length: winnerIndex + 4}, (_, i) => i === winnerIndex ? winner : rollItem(winner.caseIndex, rng));
  return {cards, winnerIndex};
}

export function reelPosition(elapsed, winnerIndex, reducedMotion = false) {
  const t = reducedMotion ? 1 : Math.min(1, Math.max(0, elapsed / SPIN_MS));
  return 1.5 + (winnerIndex - 1.5) * (1 - Math.pow(1 - t, 2.5));
}

async function imagePixels(filename) {
  const img = new Image(); img.src = assetUrl('assets/cases/' + filename);
  await img.decode();
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const ctx = c.getContext('2d', {willReadFrequently: true}); ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height);
}

let assets, preparation;
export function prepareCaseReel() {
  if (!preparation) {
    preparation = Promise.all([imagePixels('reel-geometry.png'), imagePixels('reel-finishes.webp')])
      .then(([geometry, finishes]) => { assets = {geometry, finishes}; })
      .catch(() => { preparation = null; }); // Authored silhouettes remain usable offline.
  }
  return preparation;
}

const paths = new Map();
function paintSilhouette(ctx, item, x, y, w, h) {
  const key = keyFor(item);
  if (!paths.has(key)) paths.set(key, new Path2D(REEL_SHAPES[key]));
  const colors = REEL_COLORS[item.caseIndex];
  ctx.save(); ctx.translate(x, y); ctx.scale(w / 66, h / 30);
  const ink = ctx.createLinearGradient(0, 25, 60, 0);
  colors.forEach((c, i) => ink.addColorStop(i / 2, c));
  ctx.fillStyle = ink; ctx.fill(paths.get(key)); ctx.restore();
}

// Pixel R/G are the original mesh's wrapped 2× UVs and B stores studio lighting.
// The stable UV offset, rarity and wear belong to this specific cosmetic instance.
function makeThumbnail(item) {
  const {geometry, finishes} = assets, index = MODELS.indexOf(keyFor(item));
  const gx = index % 6 * TILE_W, gy = Math.floor(index / 6) * TILE_H;
  const tx = item.caseIndex % 3 * 128, ty = Math.floor(item.caseIndex / 3) * 128;
  const offset = (item.pattern * .00061803399) % 1;
  const canvas = document.createElement('canvas'); canvas.width = TILE_W; canvas.height = TILE_H;
  const ctx = canvas.getContext('2d'), out = ctx.createImageData(TILE_W, TILE_H);
  const geometryPixels = geometry.data, paint = finishes.data;
  const wear = 1 - .22 * item.wear;
  for (let y = 0; y < TILE_H; y++) {
    let g = ((gy + y) * geometry.width + gx) * 4, p = y * TILE_W * 4;
    for (let x = 0; x < TILE_W; x++, g += 4, p += 4) {
      if (!geometryPixels[g + 3]) continue;
      const lightCode = geometryPixels[g + 2];
      if (lightCode >= 247) {
        // Fixed steel bevel, leather grip or brass fittings of the original knife.
        const color = lightCode === 247 ? [205,209,211] : lightCode === 248 ? [87,62,44] : [163,133,73];
        const shade = geometryPixels[g] / 191;
        for (let j = 0; j < 3; j++) out.data[p+j] = color[j] * shade;
      } else {
        const u = Math.floor(((geometryPixels[g] / 255 + offset) % 1) * 128);
        const v = Math.floor(geometryPixels[g+1] / 255 * 128) % 128;
        const src = ((ty + v) * finishes.width + tx + u) * 4;
        const light = lightCode / 176;
        const shine = Math.max(0, light - .77) * (34 + 8 * item.rarity) * (1 - .65 * item.wear);
        for (let j = 0; j < 3; j++) out.data[p+j] = paint[src+j] * light * wear + shine;
      }
      out.data[p+3] = 255;
    }
  }
  ctx.putImageData(out,0,0);
  return canvas;
}

// Keep the earned item's illustration visible while the interactive model loads.
export function showFinishIllustration(container, item) {
  if (!item || !CASES[item.caseIndex] || !REEL_SHAPES[keyFor(item)]) return false;
  const canvas = document.createElement('canvas');
  canvas.width = TILE_W * 2; canvas.height = TILE_H * 2;
  canvas.className = 'finish-preview'; canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', weaponName(item) + ' · ' + itemName(item));
  const ctx = canvas.getContext('2d');
  container.replaceChildren(canvas);
  const paint = () => {
    if (!canvas.isConnected) return;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    if (assets) ctx.drawImage(makeThumbnail(item),0,0,canvas.width,canvas.height);
    else paintSilhouette(ctx,item,0,0,canvas.width,canvas.height);
    canvas.dataset.painted = assets ? 'textured' : 'silhouette';
  };
  paint();
  if (!assets) prepareCaseReel().then(paint);
  return true;
}

export class CaseReel {
  constructor(canvas, winner, onLanded) {
    Object.assign(this, caseStrip(winner));
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.onLanded = onLanded;
    this.started = performance.now(); this.lastPaint = -Infinity; this.active = true; this.revision = 0;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.thumbnails = new Map();
    const advance = now => { this.paint(now); if (this.active) this.frame = requestAnimationFrame(advance); };
    this.paint(this.started); this.frame = requestAnimationFrame(advance);
    prepareCaseReel();
  }

  stop() { this.active = false; cancelAnimationFrame(this.frame); this.thumbnails.clear(); }

  paint(now) {
    if (!this.active || now - this.lastPaint < 1000 / 30) return;
    this.lastPaint = now; this.revision++;
    const elapsed = Math.max(0, now - this.started), pos = reelPosition(elapsed, this.winnerIndex, this.reduced);
    const width = Math.max(280, Math.min(690, this.canvas.clientWidth || 540));
    const pixelRatio = Math.max(1, Math.min(2, window.devicePixelRatio || 1)), w = Math.round(width * pixelRatio), h = Math.round(HEIGHT * pixelRatio);
    if (this.canvas.width !== w || this.canvas.height !== h) {this.canvas.width = w; this.canvas.height = h;}
    const ctx = this.ctx; ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
    ctx.clearRect(0,0,width,HEIGHT); ctx.fillStyle = '#09120f';ctx.fillRect(0,0,width,HEIGHT);
    const center = width / 2;
    const first = Math.max(0, Math.floor(pos - center / STEP) - 1);
    const last = Math.min(this.cards.length - 1, Math.ceil(pos + center / STEP) + 1);
    for (let i = first; i <= last; i++) {
      const x = center + (i - pos) * STEP - CARD / 2;
      this.drawCard(this.cards[i], x, i === this.winnerIndex && pos === this.winnerIndex);
    }
    ctx.fillStyle = '#ffe6ad';
    for (const [y,dy] of [[0,11],[HEIGHT,-11]]) {
      ctx.beginPath(); ctx.moveTo(center-7,y); ctx.lineTo(center+7,y); ctx.lineTo(center,y+dy); ctx.fill();
    }
    if (elapsed >= (this.reduced ? 0 : SPIN_MS) + LANDED_MS) {
      this.active = false;
      // XR may be painting the panel at this instant; finish after its draw.
      queueMicrotask(this.onLanded);
    }
  }

  drawCard(item, x, landed) {
    const ctx = this.ctx, rarity = RARITIES[item.rarity], top = 10;
    const gradient = ctx.createLinearGradient(x,top,x,HEIGHT-top);
    gradient.addColorStop(0,rarity.color+'3e');gradient.addColorStop(.72,'#14201b');gradient.addColorStop(1,'#101913');
    ctx.fillStyle=gradient;ctx.fillRect(x,top,CARD,HEIGHT-top*2);
    ctx.strokeStyle = landed ? '#ffe3a2' : rarity.color+'84'; ctx.lineWidth = landed ? 3 : 1;
    ctx.strokeRect(x+1,top+1,CARD-2,HEIGHT-top*2-2);
    ctx.fillStyle=rarity.color;ctx.fillRect(x+1,HEIGHT-top-5,CARD-2,4);
    ctx.textBaseline = 'top'; ctx.font = '600 11px system-ui,sans-serif';ctx.fillText(rarity.name.toUpperCase(),x+10,top+8);
    if (assets) {
      let art = this.thumbnails.get(item); if (!art) {art = makeThumbnail(item); this.thumbnails.set(item, art);}
      ctx.drawImage(art,x+8,top+26,CARD-16,69);
    } else paintSilhouette(ctx,item,x+8,top+26,CARD-16,69);
    ctx.fillStyle='#f3efe3';ctx.font='650 16px system-ui,sans-serif';ctx.fillText(itemName(item),x+10,top+98,CARD-20);
    ctx.fillStyle='#c5cec3';ctx.font='12px system-ui,sans-serif';ctx.fillText(weaponName(item),x+10,top+121,CARD-20);
  }
}
