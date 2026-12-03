import * as THREE from 'three';

// All menu actions use the live UI's handlers. This keeps purchases, option changes,
// case rewards and the career save in the same transaction as the flat-screen game.
const W = 1024, H = 752, MARGIN = 42;
const SURFACE = '#14231f', INK = '#f3ecda', MUTED = '#acbdb0', ACCENT = '#efb478';
const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const copy = node => clean(node?.textContent);
const textOfChildren = node => [...(node?.childNodes || [])].map(n => n.nodeType === 3 ? n.textContent : textOfChildren(n)).map(clean).filter(Boolean).join(' ');
const visible = el => !el.closest('[hidden],.hidden,[aria-hidden="true"]');
const optionLabel = el => clean(el.selectedOptions?.[0]?.textContent || el.value);
const fieldLabel = el => clean(el.getAttribute('aria-label') || el.labels?.[0]?.querySelector('span')?.textContent || el.labels?.[0]?.textContent?.split(el.options?.[0]?.textContent || '\0')[0] || el.id.replace(/^(setting-|filter-)/, ''));
const notify = (el, type) => el.dispatchEvent(new Event(type, {bubbles: true}));

function lines(ctx, text, maxWidth, maxLines = Infinity) {
  const result = [];
  let line = '';
  for (const word of clean(text).split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) { result.push(line); line = word; }
    else line = next;
  }
  if (line) result.push(line);
  if (result.length > maxLines) {
    result.length = maxLines;
    let last = result[maxLines - 1];
    while (last.length && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    result[maxLines - 1] = last + '…';
  }
  return result;
}

function font(ctx, size, weight = 500) { ctx.font = `${weight} ${size}px system-ui, sans-serif`; }
function write(ctx, value, x, y, width, size, color = INK, maxLines = 1, weight = 500) {
  font(ctx, size, weight); ctx.fillStyle = color;
  const wrapped = lines(ctx, value, width, maxLines);
  wrapped.forEach((line, i) => ctx.fillText(line, x, y + i * (size + 5), width));
  return wrapped.length;
}

function makeSurface(scene, width, height, physicalWidth, order) {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.generateMipmaps = false; texture.minFilter = THREE.LinearFilter;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(physicalWidth, physicalWidth * height / width),
    new THREE.MeshBasicMaterial({map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false}));
  mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh);
  return {canvas, ctx: canvas.getContext('2d'), texture, mesh};
}

function buttonInfo(el) {
  if (el.matches('select,input')) return {title: fieldLabel(el), detail: el.matches('select') ? optionLabel(el) : el.value};
  if (el.dataset.record) {
    const cells = el.closest('tr').cells;
    return {title: textOfChildren(cells[0]), detail: `Wave ${copy(cells[1])} · ${copy(cells[2])} kills · ${copy(cells[3])}`};
  }
  if (el.getAttribute('role') === 'switch') return {title: fieldLabel(el), detail: copy(el)};
  const title = el.querySelector('h3,strong') || el.querySelector('span:not(.small)');
  const detail = [...el.querySelectorAll('p,small')].map(copy).filter(Boolean).join(' · ');
  return {title: clean(title ? title.textContent : el.getAttribute('aria-label') || textOfChildren(el)), detail};
}

function detailsFrom(root) {
  const selectors = ['p','.stat','.item-meta','.empty','.map-legend','.pause-stats','.result-xp','.cases-odds','.size-detail','.level','li','.result-hero strong'];
  return [...root.querySelectorAll(selectors.join(','))]
    .filter(el => visible(el) && !el.closest('button,footer,.portrait-note') && !el.parentElement.closest(selectors.join(',')))
    .map(textOfChildren).filter(Boolean);
}

const controlsGuide = [
  'Point either controller at a menu and pull its trigger to choose. Move a stick up or down to change pages. B goes back. Click either stick or press Y to bring the menu back in front of you.',
  'Left stick moves in the direction you are looking. Click it to toggle sprint. Right stick turns in 30° steps. Click it to toggle crouch.',
  'Point the right controller to aim. Right trigger fires, right grip uses the knife, A interacts, and B reloads. Auto-fire uses the same aim ray.',
  'Left trigger aims, left grip changes weapon, X jumps, and Y pauses the game.'
];

export class VRPanel {
  constructor(scene, ui) {
    this.ui = ui;
    this.root = document.getElementById('menu');
    this.surface = makeSurface(scene, W, H, 1.48, 1000);
    this.hud = makeSurface(scene, 816, 320, .77, 990);
    this.display = new THREE.Group();
    this.display.name = 'VR inspection turntable'; this.surface.mesh.add(this.display);
    this.display.position.set(-.35, .01, .14);
    this.modelLight = new THREE.PointLight(0xffeed9, .9, 1.5);
    this.modelLight.position.set(-.25, .28, .6);
    this.surface.mesh.name = 'VR menu terminal'; this.hud.mesh.name = 'VR survival HUD';
    this.visor = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({transparent:true, depthTest:false, depthWrite:false, toneMapped:false}));
    this.visor.name = 'VR transit and damage fade'; this.visor.frustumCulled = false; this.visor.renderOrder = 980; scene.add(this.visor);
    this.cursor = new THREE.Mesh(new THREE.RingGeometry(.007, .011, 24), new THREE.MeshBasicMaterial({color: 0xffdfa7, depthTest: false, depthWrite: false, toneMapped: false}));
    this.cursor.renderOrder = 1001; this.cursor.visible = false; this.surface.mesh.add(this.cursor);
    this.localRay = new THREE.Ray(); this.panelInverse = new THREE.Matrix4(); this.contact = new THREE.Vector3();
    this.position = new THREE.Vector3(); this.forward = new THREE.Vector3(); this.rot = new THREE.Quaternion();
    this.observer = new MutationObserver(() => { this.dirty = true; });
    this.observer.observe(this.root, {childList: true, subtree: true, characterData: true, attributes: true});
    this.reset();
  }

  get menuOpen() { return !!document.getElementById('lv-loading') || !this.root.classList.contains('hidden'); }

  reset() {
    this.surface.mesh.visible = this.hud.mesh.visible = this.cursor.visible = this.visor.visible = false;
    this.display.clear(); this.modelLight.removeFromParent(); this.previewModel = null;
    this.page = 0; this.pages = 1; this.sub = null; this.actions = []; this.hover = -1;
    this.lastHud = -Infinity; this.lastLoading = ''; this.lastToast = ''; this.lastScreen = null; this.dirty = true;
  }

  dispose() {
    this.observer.disconnect();
    for (const {mesh, texture} of [this.surface,this.hud]) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); texture.dispose(); }
    this.cursor.geometry.dispose(); this.cursor.material.dispose();
    this.visor.removeFromParent(); this.visor.geometry.dispose(); this.visor.material.dispose();
  }

  recenter() { this.surface.mesh.visible = false; }

  pageBy(delta) {
    if (!this.menuOpen) return false;
    this.page = THREE.MathUtils.clamp(this.page + Math.sign(delta), 0, this.pages - 1);
    this.hover = -1; this.dirty = true; return true;
  }

  back() {
    if (!this.menuOpen) return false;
    if (this.sub) { this.closeSub(); return true; }
    const target = this.root.querySelector('[data-modal-close],[data-back]') || [...this.root.querySelectorAll('[data-modal-action]')].find(el => /^(back|cancel|resume|keep playing|got it|walk away|later)/i.test(copy(el)));
    target?.click(); return true;
  }

  openSub(kind, props = {}) { this.sub = {kind, previous: this.page, ...props}; this.page = 0; this.hover = -1; this.dirty = true; }
  closeSub() { this.page = this.sub?.previous || 0; this.sub = null; this.hover = -1; this.dirty = true; }

  edit(el) {
    if (el.tagName === 'SELECT') this.openSub('options', {el, title: fieldLabel(el)});
    else if (el.type === 'range') this.openSub('slider', {el, title: fieldLabel(el)});
    else if (el.tagName === 'INPUT') this.openSub('keyboard', {el, title: fieldLabel(el), value: el.value, upper: true});
    else el.click();
  }

  entry(el, title, detail) {
    const label = buttonInfo(el);
    return {title: title || label.title, detail: detail ?? label.detail, disabled: el.disabled,
      selected: el.matches('.selected,[aria-pressed="true"]'), primary: el.matches('.primary,.start'), action: () => this.edit(el)};
  }

  model() {
    const menu = this.root, q = selector => menu.querySelector(selector);
    if (this.sub?.kind === 'options') {
      const {el, title} = this.sub;
      return {title, kicker: 'CHOOSE AN OPTION', entries: [...el.options].map(opt => ({title: copy(opt), selected: opt.selected, disabled: opt.disabled, action: () => {el.value = opt.value; this.closeSub(); notify(el, 'change');}}))};
    }
    if (this.sub?.kind === 'sizes') return {title:'Map size', kicker:'SURVIVAL SETUP', entries:[...menu.querySelectorAll('[data-size]')].map(el => ({...this.entry(el), action: () => {this.closeSub(); el.click();}}))};
    if (this.sub) return {title: this.sub.title || 'Headset controls', kicker: this.sub.kind === 'guide' ? 'FIELD MANUAL' : 'LAST VACANCY', entries: []};
    if (q('#start-run')) {
      const size = q('[data-size].selected'), venue = q('#venue');
      const entries = [this.entry(q('#start-run'), 'Check in', 'Begin survival'), this.entry(venue, 'Location'),
        {title:'Map size',detail:`${copy(size)} · ${copy(q('#space-estimate'))}`,action:()=>this.openSub('sizes')},
        this.entry(q('#seed'), 'Layout seed'), this.entry(q('#random-seed'), 'Roll a new seed'),
        this.entry(q('[data-nav="range"]')), this.entry(q('[data-nav="collection"]')), this.entry(q('[data-nav="career"]')),
        this.entry(q('[data-nav="headquarters"]')), this.entry(q('[data-nav="settings"]')), this.entry(q('#preview-location'))];
      for (const el of menu.querySelectorAll('[data-pending],[data-help],[data-vr-entry]')) entries.push(this.entry(el));
      entries.push({title:'Headset controls',action:()=>this.openSub('guide')});
      return {title:'Last Vacancy',kicker:'SURVIVAL',subtitle:`${optionLabel(venue)} · ${copy(size)} · ${copy(q('#scale-estimate'))}`,entries};
    }
    const scope = q('.modal') || q('.screen') || menu;
    const title = copy(scope.querySelector('.screen-heading h1,h1')) || copy(scope.querySelector('h2')) || 'Last Vacancy';
    const elements = [...scope.querySelectorAll('button,select,input:not([type="file"])')].filter(el => visible(el) && !el.matches('[data-back],[data-modal-close]'));
    const doc = detailsFrom(scope);
    const entries = elements.map(el => this.entry(el));
    if (/controls|your first watch|settings/i.test(title)) entries.unshift({title:'Headset controls',action:()=>this.openSub('guide')});
    return {title, kicker:copy(scope.querySelector('.eyebrow')), subtitle:doc[0] || '', docs:doc, map:q('#full-map'), preview:this.ui?.preview?.immersive,
      back:!!q('[data-modal-close],[data-back]'), reel:this.ui?.caseReel, illustration:q('.finish-preview'), entries};
  }

  hit(x,y) { return this.actions.findIndex(box => !box.disabled && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h); }

  point(ray) {
    if (!ray || !this.surface.mesh.visible) { this.cursor.visible = false; return -1; }
    if (ray.isObject3D) {
      ray.getWorldPosition(this.localRay.origin); ray.getWorldQuaternion(this.rot);
      this.localRay.direction.set(0,0,-1).applyQuaternion(this.rot);
    } else this.localRay.copy(ray);
    this.localRay.applyMatrix4(this.panelInverse.copy(this.surface.mesh.matrixWorld).invert());
    const {origin,direction}=this.localRay;
    this.cursor.visible=false;
    if(origin.z<0 || direction.z>=-.00001) return -1;
    this.localRay.at(-origin.z/direction.z,this.contact);
    const x = W/2 + this.contact.x * W/1.48, y = H/2 - this.contact.y * W/1.48;
    if (x<0 || x>W || y<0 || y>H) return -1;
    this.cursor.visible = true; this.cursor.position.set(this.contact.x,this.contact.y,.002);
    return this.hit(x,y);
  }

  select(ray) {
    if (!this.menuOpen) return false;
    if (!this.surface.mesh.visible || document.getElementById('lv-loading')) return true;
    // UI callbacks can synchronously swap the DOM between XR animation frames.
    if (this.dirty || this.observer.takeRecords().length) this.drawMenu();
    const i = ray ? this.point(ray) : this.hover;
    if (i >= 0) {this.actions[i]?.action?.(); this.dirty = true;}
    return true;
  }

  card(x, y, w, h, entry) {
    const ctx = this.surface.ctx, idx = this.actions.length;
    this.actions.push({x,y,w,h,disabled:entry.disabled,action:entry.action});
    const hot = idx === this.hover && !entry.disabled;
    ctx.fillStyle = hot ? '#45604a' : entry.disabled ? '#1c2924' : entry.primary ? '#674b30' : SURFACE;
    ctx.fillRect(x,y,w,h); ctx.strokeStyle = hot || entry.selected ? ACCENT : '#42554a'; ctx.lineWidth = hot ? 3 : 1; ctx.strokeRect(x+1,y+1,w-2,h-2);
    if (entry.selected || entry.primary) {ctx.fillStyle = ACCENT; ctx.fillRect(x+1,y+1,5,h-2);}
    const color = entry.disabled ? '#78867c' : INK;
    const compact = h < 70, size = compact ? 23 : 28;
    const detail = clean(entry.detail);
    const count = write(ctx,entry.title,x+15,y+(compact ? 13 : 12),w-30,size,color,detail ? 1 : compact ? 1 : 2,650);
    if (detail) write(ctx,detail,x+15,y+15+count*(size+5),w-30,21,entry.disabled?'#78867c':MUTED,2);
  }

  drawMenu() {
    const {ctx,texture} = this.surface, loading = document.getElementById('lv-loading');
    this.dirty = false; this.actions = [];
    const screen = this.root.firstElementChild;
    if (this.lastScreen !== screen) {this.lastScreen = screen; this.sub = null; this.page = 0; this.hover = -1;}
    ctx.clearRect(0,0,W,H); ctx.fillStyle = '#0c1714'; ctx.fillRect(0,0,W,H);
    ctx.fillStyle = ACCENT; ctx.fillRect(0,0,W,6); ctx.textBaseline = 'top';
    if (loading) {
      write(ctx,'LAST VACANCY',MARGIN,220,900,25,ACCENT); write(ctx,copy(loading.querySelector('p')) || 'Loading…',MARGIN,283,925,43,INK,3,650);
      ctx.fillStyle = SURFACE; ctx.fillRect(MARGIN,468,940,10); ctx.fillStyle = ACCENT;
      ctx.fillRect(MARGIN,468,940*(parseFloat(loading.querySelector('i')?.style.width)||0)/100,10); texture.needsUpdate = true; return;
    }
    const model = this.model();
    write(ctx,model.kicker || 'LAST VACANCY',MARGIN,27,900,18,ACCENT,1,700);
    write(ctx,model.title,MARGIN,58,940,43,INK,1,700);
    write(ctx,model.subtitle || '',MARGIN,124,940,23,MUTED,2);
    this.pages = 1;
    if (model.reel) {
      const canvas=model.reel.canvas;
      const height=Math.min(338,940*canvas.height/canvas.width),width=height*canvas.width/canvas.height;
      ctx.drawImage(canvas,(W-width)/2,210,width,height);
      if(model.entries[0])this.card(MARGIN,552,940,84,model.entries[0]);
    } else if (model.preview || model.illustration) {
      if(model.illustration)ctx.drawImage(model.illustration,MARGIN,267,451,205);
      this.pages = Math.max(1,Math.ceil(model.entries.length/4)); this.page=Math.min(this.page,this.pages-1);
      model.entries.slice(this.page*4,this.page*4+4).forEach((entry,i)=>this.card(520,196+i*113,462,101,entry));
      if(model.preview){
        this.card(MARGIN,549,216,77,{title:'‹ Rotate',action:()=>{this.display.rotation.y-=Math.PI/6;}});
        this.card(273,549,216,77,{title:'Rotate ›',action:()=>{this.display.rotation.y+=Math.PI/6;}});
      }
    } else if (model.map) {
      const map = model.map, scale = Math.min(920/map.width, 400/map.height);
      ctx.drawImage(map,(W-map.width*scale)/2,176,map.width*scale,map.height*scale);
      if(model.entries.length) this.card(MARGIN,597,940,61,model.entries[0]);
    } else if (this.sub?.kind === 'guide' || this.sub?.kind === 'details') {
      const paragraphs = this.sub.kind === 'guide' ? controlsGuide : this.sub.docs;
      font(ctx,26); const all = paragraphs.flatMap(p => [...lines(ctx,p,926), '']);
      this.pages = Math.max(1,Math.ceil(all.length/13)); this.page=Math.min(this.page,this.pages-1);
      all.slice(this.page*13,this.page*13+13).forEach((line,i)=>write(ctx,line,MARGIN,172+35*i,940,26));
    } else if (this.sub?.kind === 'keyboard') this.keyboard();
    else if (this.sub?.kind === 'slider') this.slider();
    else {
      this.pages = Math.max(1,Math.ceil(model.entries.length/8)); this.page=Math.min(this.page,this.pages-1);
      model.entries.slice(this.page*8,this.page*8+8).forEach((entry,i) => this.card(MARGIN+(i%2)*477,196+Math.floor(i/2)*113,463,101,entry));
    }
    const footer = [];
    if (this.sub || model.back) footer.push({title:'‹ Back',action:()=>this.back()});
    if (!this.sub && model.docs?.length) footer.push({title:'Read details',action:()=>this.openSub('details',{title:model.title,docs:model.docs})});
    if (this.pages>1) footer.push({title:'‹ Previous',disabled:this.page===0,action:()=>this.pageBy(-1)}, {title:`Next ›  ${this.page+1}/${this.pages}`,disabled:this.page>=this.pages-1,action:()=>this.pageBy(1)});
    if (footer.length) {
      const width = (940-(footer.length-1)*12)/footer.length;
      footer.forEach((entry,i)=>this.card(MARGIN+i*(width+12),674,width,55,entry));
    }
    const toast = this.lastToast;
    if(toast){ctx.fillStyle='#304234';ctx.fillRect(36,143,952,47);write(ctx,toast,50,150,920,24,INK);}
    texture.needsUpdate = true;
  }

  slider() {
    const {el} = this.sub, min = Number(el.min), max = Number(el.max), step = Number(el.step)||1;
    const change = value => {el.value = String(Math.min(max,Math.max(min,Number(value.toFixed(4))))); notify(el,'input');notify(el,'change');this.dirty=true;};
    write(this.surface.ctx,el.nextElementSibling?.textContent || el.value,MARGIN,182,900,50,ACCENT);
    this.card(MARGIN,283,458,83,{title:`− ${step}`,action:()=>change(+el.value-step)});
    this.card(520,283,462,83,{title:`+ ${step}`,action:()=>change(+el.value+step)});
    this.card(MARGIN,389,458,83,{title:'Minimum',action:()=>change(min)});
    this.card(520,389,462,83,{title:'Maximum',action:()=>change(max)});
    this.card(MARGIN,495,940,83,{title:'Done',primary:true,action:()=>this.closeSub()});
  }

  keyboard() {
    const sub=this.sub, ctx=this.surface.ctx;
    write(ctx,sub.value || 'Enter seed',MARGIN,142,940,32,ACCENT);
    const rows = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL-', 'ZXCVBNM_./'];
    rows.forEach((row,r)=>[...row].forEach((key,c)=>{
      const k=sub.upper ? key : key.toLowerCase(); this.card(MARGIN+c*94.4,219+r*78,86,62,{title:k,action:()=>{if(sub.value.length<(sub.el.maxLength>0?sub.el.maxLength:48))sub.value+=k;}});
    }));
    const ops = [{title:'Clear',action:()=>{sub.value='';}},{title:'⌫ Delete',action:()=>{sub.value=sub.value.slice(0,-1);}},{title:sub.upper?'abc':'ABC',action:()=>{sub.upper=!sub.upper;}},{title:'Use seed',primary:true,action:()=>{sub.el.value=sub.value;this.closeSub();notify(sub.el,'change');}}];
    ops.forEach((entry,i)=>this.card(MARGIN+i*237,558,225,70,entry));
  }

  syncPreview() {
    const source = this.ui?.preview;
    const model = !this.sub && source?.immersive && !document.getElementById('lv-loading') ? source.model : null;
    this.display.visible = !!model;
    if (!model) {
      this.modelLight.removeFromParent();
      if (!source?.immersive) { this.display.clear(); this.previewModel=null; }
      return;
    }
    if (!this.modelLight.parent) this.surface.mesh.add(this.modelLight);
    if (this.previewModel === model) return;
    this.display.clear(); this.previewModel = model; model.removeFromParent();
    const bounds = new THREE.Box3().setFromObject(model), extent = bounds.getSize(new THREE.Vector3());
    const pivot = this.display;
    model.position.sub(bounds.getCenter(new THREE.Vector3()));
    pivot.scale.setScalar(.52/Math.max(.01,extent.x,extent.y,extent.z)); pivot.rotation.set(-.12,1.05,.05); pivot.add(model);
    // Use a small layer of the depth buffer in front of the world so a wall behind
    // the floating terminal cannot hide the model. Preserve the mesh's own depth.
    model.traverse(node => {
      if (!node.isMesh) return;
      node.renderOrder = 1002; node.frustumCulled = false;
      for (const material of Array.isArray(node.material)?node.material:[node.material]) {
        if (material.userData.vrInspection) continue;
        material.userData.vrInspection = true;
        const previous = material.onBeforeCompile.bind(material), key=material.customProgramCacheKey();
        material.onBeforeCompile = (shader,renderer) => {
          previous(shader,renderer);
          shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n gl_Position.z = gl_Position.z * 0.001 - gl_Position.w * 0.999;');
        };
        material.customProgramCacheKey=()=>key+'-vr-inspect';
        material.transparent=true; material.depthTest=true; material.depthWrite=true; material.needsUpdate=true;
      }
    });
  }

  drawHud() {
    const {ctx,texture} = this.hud, get=id=>document.getElementById(id), text=id=>copy(get(id));
    ctx.clearRect(0,0,816,320); ctx.textBaseline='top'; ctx.fillStyle='rgba(8,20,16,.88)';ctx.fillRect(0,0,816,320);
    ctx.fillStyle=ACCENT;ctx.fillRect(0,0,5,320);
    const map=get('minimap'); if(map)ctx.drawImage(map,12,14,170,170);
    write(ctx,`${text('wave-label')} ${text('wave')}  ·  ${text('remaining')}`,197,14,600,23,ACCENT,1,700);
    write(ctx,`${text('health')}  ·  ${text('points')}`,197,48,600,26,INK,1,650);
    write(ctx,`${text('weapon-name')}   ${text('ammo')}`,197,87,600,27,INK,1,650);
    const boss=get('boss-hud'), reload=get('reload-meter');
    const status=boss&&!boss.classList.contains('hidden')?`${text('boss-name')}  ${Math.ceil(parseFloat(get('boss-bar').style.width)||0)}%` : reload?.style.display==='block'?'Reloading…':text('powerups') || text('build-tag');
    write(ctx,status,197,126,600,22,MUTED);
    const perks=[...(get('perks')?.children||[])].map(el=>el.title).join(' · ');
    write(ctx,get('hitmarker')?.classList.contains('flash')?'HIT':perks || text('location'),197,156,600,20,MUTED);
    const prompt=get('interaction'), notice=get('notice');
    const interact=prompt&&!prompt.classList.contains('hidden')?[...prompt.childNodes].filter(n=>n.nodeName!=='KBD').map(n=>n.textContent).join(' '):'';
    write(ctx,interact?`A  ·  ${clean(interact)}`:text('objective'),18,195,778,27,interact?ACCENT:INK,2,650);
    const info=this.lastToast || (notice?.classList.contains('show')?copy(notice):'');
    write(ctx,info,18,268,778,23,MUTED,1);
    texture.needsUpdate=true;
  }

  update(head, ray, timeMs=performance.now()) {
    if (!head) return;
    head.getWorldPosition(this.position);head.getWorldQuaternion(this.rot);
    this.forward.set(0,0,-1).applyQuaternion(this.rot);this.forward.y=0;
    if(this.forward.lengthSq()<.0001)this.forward.set(0,0,-1);this.forward.normalize();
    const loading=document.getElementById('lv-loading');
    const loadingText=loading?`${copy(loading.querySelector('p'))} ${loading.querySelector('i')?.style.width}`:'';
    const toast=copy(document.getElementById('lv-toast'));
    if(loadingText!==this.lastLoading || toast!==this.lastToast){this.dirty=true;this.lastLoading=loadingText;this.lastToast=toast;}
    const menu=this.surface.mesh, hud=this.hud.mesh;
    if(this.menuOpen){
      hud.visible=this.visor.visible=false;
      // The terminal stays where it was opened so aiming does not move the target.
      if(!menu.visible || menu.position.distanceToSquared(this.position)>16){menu.position.copy(this.position).addScaledVector(this.forward,1.48);menu.position.y-=.08;menu.lookAt(this.position);menu.visible=true;this.dirty=true;}
      menu.updateMatrixWorld(true);
      const reel=this.ui?.caseReel;
      if(reel){
        // Headsets may suspend ordinary window RAF while the XR session is live.
        reel.paint(timeMs);
        if(this.lastReelRevision!==reel.revision){this.lastReelRevision=reel.revision;this.dirty=true;}
      }else this.lastReelRevision=-1;
      if(this.dirty)this.drawMenu();
      this.syncPreview();
      const hovered=this.point(ray);
      if(hovered!==this.hover){this.hover=hovered;this.drawMenu();}
    } else {
      menu.visible=this.cursor.visible=false;
      hud.visible=!document.getElementById('hud')?.classList.contains('hidden');
      if(!hud.visible){this.visor.visible=false;return;}
      const transit=document.getElementById('travel-screen'), fade=Number(transit?.style.opacity)||0;
      const hurt=(Number(document.getElementById('hurt')?.style.opacity)||0)*.28;
      this.visor.visible=fade>0 || hurt>.01;
      if(this.visor.visible){
        this.visor.position.set(0,0,-.42).applyQuaternion(this.rot).add(this.position);
        this.visor.quaternion.copy(this.rot);
        this.visor.material.color.set(fade>0 ? transit.style.backgroundColor || '#111c24' : '#9b2521');
        this.visor.material.opacity=fade>0?fade:hurt;
      }
      hud.position.copy(this.position).addScaledVector(this.forward,1.3);hud.position.y-=.52;hud.lookAt(this.position);
      if(timeMs-this.lastHud>=125){this.lastHud=timeMs;this.drawHud();}
    }
  }
}
