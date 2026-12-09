import releaseText from './pc-releases.md?raw';
import { WAVE_BUFFS } from './wave-draft.js';
import { standardSeed } from './layout-book.js';
import { showLibrary } from './model-library.js';
import { showCurator } from './gallery-menu.js';
import * as THREE from 'three';
import { WEAPONS, WEAPON_BY_ID, CASES, RARITIES, KNIFE_SHAPES } from './data.js';
import { VENUES, SIZE_NAMES, SIZE_RANGES } from './world-data.js';
import { createGun, createKnife } from './models.js';
import { level, threshold, itemName, wearName } from './profile.js';
import { assetUrl } from './assets-manifest.js';
import { createAppShell } from './app-shell.js';
import { DUELISTS } from './boss-duels.js';
import { CaseReel, prepareCaseReel, showFinishIllustration } from './case-reel.js';
import './ui.css';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=value=>Math.floor(Number(value)||0).toLocaleString();
const duration=seconds=>{const s=Math.max(0,Math.floor(Number(seconds)||0));return `${Math.floor(s/60)}m ${String(s%60).padStart(2,'0')}s`;};
const randomSeed=()=>{const n=new Uint32Array(1);crypto.getRandomValues(n);return String(n[0]);};
const weaponName=id=>id==='Knife'?'Knife':WEAPON_BY_ID[id]?.name||id;
const pct=n=>`${(n*100).toLocaleString(undefined,{maximumFractionDigits:2})}%`;

export class UI {
  constructor(options) {
    Object.assign(this,options);this.root=document.querySelector('#menu');this.ready=false;this.preview=null;this.previewFrame=0;this.previewRequest=0;this.caseReel=null;this.toastTimer=0;
    this.selection={venue:options.profile.data.settings.venue||'TerminalZero',size:options.profile.data.settings.size??1,seed:randomSeed()};
    this.procedural=true;
    this.collectionFilter={weapon:'all',rarity:'all',sort:'newest',favorite:false};
    const appRoot=document.querySelector('#app');
    this.appShell=createAppShell(appRoot);
    appRoot.addEventListener('installavailabilitychange',()=>{const button=this.root.querySelector('#install-native');if(button)button.hidden=!this.appShell.canPrompt();});
  }
  sound(key='MenuConfirm'){try{this.onSound?.(key);}catch{}}
  run(fn){return async e=>{this.sound();try{await fn(e);}catch(error){this.toast(error.message||'That action could not be completed.');}};}
  bind(selector,fn,scope=this.root){scope.querySelectorAll(selector).forEach(el=>el.addEventListener('click',this.run(e=>fn(el,e))));}
  show(html){this.stopPreview();this.stopCaseReel();this.root.classList.remove('hidden');this.root.innerHTML=html;this.root.scrollTop=0;document.getElementById('startup-shell')?.remove();}
  header(){const p=this.profile.data;return `<header class="topbar"><div class="brand-mini"><span class="brand-mark">LV</span> LAST VACANCY</div><div class="topstatus"><span class="optional">SOLO SURVIVAL</span><span class="level">LEVEL ${level(p.xp)}${p.prestige?` · PRESTIGE ${num(p.prestige)}`:''}</span><span>${num(p.kills)} kills</span></div></header>`;}
  footer(){return `<footer class="menu-footer"><span>LAST VACANCY <span class="optional">/ BROWSER ADAPTATION</span> 0.30.0</span><a href="${assetUrl('CREDITS.txt')}" target="_blank" rel="noopener">Original art &amp; recording credits ↗</a></footer>`;}
  screen(title,kicker='',back=()=>this.inPauseMenu&&this.pauseSummary?this.pause(this.pauseSummary):this.home()){
    this.show(`${this.header()}<section class="screen"><div class="screen-heading"><button class="back" data-back>← Back</button><div><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1></div></div><div id="screen-body"></div></section>${this.footer()}`);
    this.bind('[data-back]',back);return this.root.querySelector('#screen-body');
  }
  vrLabel(){return this.inVR()?'Leave VR':this.hasVR()?'Enter VR':'Play in VR';}
  updateVRButton(){
    const button=this.root.querySelector('[data-vr-entry]');
    if(button)button.textContent=this.vrLabel();
  }
  vrHelp(error=''){
    const back=this.pauseSummary&&this.inPauseMenu?()=>this.pause(this.pauseSummary):()=>this.home();
    this.modal({title:'PLAY IN VR',kicker:'HEADSET PLAY',body:
      (error?`<p>${esc(error)}</p>`:'')+
      '<p>Open this game link in your Meta Quest browser or a browser connected to a WebXR headset. Select Enter VR in the lobby, then point at Check in and squeeze a trigger. During play, aim with the right controller and use its trigger to fire.</p><p>On a phone or computer, Check in starts the same game with screen controls.</p>',
      buttons:[{label:'Back',primary:true,onClick:back}]});
  }
  home(){
    this.inPauseMenu=false;
    const p=this.profile.data;if(!VENUES[this.selection.venue])this.selection.venue='TerminalZero';const def=VENUES[this.selection.venue];
    this.show(`${this.header()}<div class="menu-layout"><section class="hero"><div class="tag">EVERY NIGHT IS DIFFERENT</div><h1>LAST<br><span>VACANCY</span></h1><p>Find the power. Open another door.<br>Make it through one more wave.</p><nav class="menu-nav"><button data-vr-entry>${this.vrLabel()}</button><button data-nav="collection">Collection ${p.items.length?`<small>${p.items.length}</small>`:''}</button><button data-nav="career">Career</button><button data-nav="headquarters">Headquarters</button><button data-nav="range">Shooting range</button><button data-nav="settings">Settings</button><button data-nav="patchNotes">Changelog</button></nav>${p.runs===0?'<button class="first-watch" data-help>First watch? Read the survival guide ↗</button>':''}${p.pendingReveal?'<button class="pending-reveal" data-pending>Unrevealed case reward · View item</button>':''}${this.appShell.standalone()?'':'<button class="home-screen-link" data-install>Add to Home Screen ↗</button>'}</section><section class="setup"><div class="section-title"><h2>NEW SURVIVAL RUN</h2><span class="small">01 PLAYER</span></div><div class="location-label-row"><label class="field-label" for="venue">Location</label><button type="button" id="preview-location">Preview location</button></div><select id="venue" class="venue-select">${Object.entries(VENUES).map(([id,v])=>`<option value="${id}" ${id===this.selection.venue?'selected':''}>${esc(v.name)}</option>`).join('')}</select><p class="map-description" id="map-description">${esc(def.subtitle)}</p><label class="field-label">Map size</label><div class="sizes">${SIZE_NAMES.map((n,i)=>`<button data-size="${i}" class="${i===this.selection.size?'selected':''}" aria-pressed="${i===this.selection.size}">${n}</button>`).join('')}</div><div class="size-detail"><span id="space-estimate"></span><span id="scale-estimate"></span></div><button type="button" id="route-mode" aria-pressed="${this.procedural}">${this.procedural?'Procedural generation: on':'Standard route'}</button> <button data-nav="layoutBook">Saved layouts</button><p id="map-memory-note" class="small hidden">Compact uses the least memory on a phone.</p><label class="field-label" for="seed">Layout seed</label><div class="seed-row"><input id="seed" value="${esc(this.selection.seed)}" maxlength="48" spellcheck="false" inputmode="numeric" aria-label="Layout seed"><button id="random-seed" aria-label="Choose a fresh map seed">↻ New</button></div><button class="start" id="start-run">CHECK IN <span aria-hidden="true">→</span></button><p class="setup-foot">Fresh run · Standard equipment · Cosmetic progression</p><p class="portrait-note">Turn your phone sideways for more room to play.</p></section></div>${this.footer()}`);
    const update=(preview=true)=>{const {venue,size}=this.selection;const [lo,hi]=SIZE_RANGES[size];this.root.querySelector('#space-estimate').textContent=venue==='TerminalZero'?'Stations, platforms & city streets':`${lo}–${hi} playable spaces`;this.root.querySelector('#scale-estimate').textContent=venue==='Vertigo'?['2 floors','4–5 floors','7–10 floors','12–18 floors'][size]:venue==='TerminalZero'?['2 passenger lines','3 passenger lines','4 passenger lines','5 passenger lines'][size]:['Close quarters','Balanced exploration','Wide exploration','Expansive layout'][size];this.root.querySelector('#map-description').textContent=VENUES[venue].subtitle;this.root.querySelector('#map-memory-note').classList.toggle('hidden',venue!=='Nature'&&venue!=='TerminalZero');this.root.querySelectorAll('[data-size]').forEach(b=>{const selected=+b.dataset.size===size;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});if(preview)this.onPreview?.({...this.selection,seed:this.procedural?this.selection.seed:standardSeed(venue,size,this.selection.seed)});};
    this.root.querySelector('#venue').addEventListener('change',this.run(e=>{this.selection.venue=e.target.value;this.profile.settings({venue:this.selection.venue});update();}));
    this.bind('[data-size]',el=>{this.selection.size=+el.dataset.size;this.profile.settings({size:this.selection.size});update();});
    this.root.querySelector('#seed').addEventListener('change',()=>{this.selection.seed=this.root.querySelector('#seed').value.trim()||randomSeed();this.root.querySelector('#seed').value=this.selection.seed;update();});
    this.bind('#random-seed',()=>{this.selection.seed=randomSeed();this.root.querySelector('#seed').value=this.selection.seed;update();});
    this.bind('#route-mode',button=>{this.procedural=!this.procedural;button.setAttribute('aria-pressed',String(this.procedural));button.textContent=this.procedural?'Procedural generation: on':'Standard route';update();});
    this.bind('#preview-location',async button=>{
      const entered=this.root.querySelector('#seed').value.trim()||this.selection.seed;
      const config={...this.selection,seed:this.procedural?entered:standardSeed(this.selection.venue,this.selection.size,entered)};
      button.disabled=true;button.textContent='Preparing preview…';
      try{await this.onRequestPreview?.(config);}
      finally{button.disabled=false;button.textContent='Preview location';}
    });
    this.bind('#start-run',()=>{this.selection.seed=this.root.querySelector('#seed').value.trim()||randomSeed();return this.onStart?.({...this.selection,procedural:this.procedural,seed:this.procedural?this.selection.seed:standardSeed(this.selection.venue,this.selection.size,this.selection.seed)});});
    this.bind('[data-vr-entry]',()=>this.onVR());this.bind('[data-nav]',el=>this[el.dataset.nav]());this.bind('[data-help]',()=>this.help());this.bind('[data-install]',()=>this.installApp());this.bind('[data-pending]',()=>{const item=p.items.find(i=>i.id===p.pendingReveal);if(item)this.revealItem(item);});update();
  }
  waveDraft(choices,select){
    this.modal({title:'Choose a wave buff',kicker:'SURVIVAL DRAFT',body:choices.map((id,i)=>'<p><strong>'+(i+1)+' · '+WAVE_BUFFS[id][0]+'</strong><br>'+WAVE_BUFFS[id][1]+'</p>').join(''),
      buttons:choices.map((id,i)=>({label:(i+1)+' · '+WAVE_BUFFS[id][0],onClick:()=>select(id)}))});
  }
  patchNotes(version=0){
    const releases=releaseText.split(/^## /m).slice(1).map(entry=>{
      const lines=entry.trim().split('\n');return {version:lines.shift().trim(),body:lines.join('\n').trim()};
    });
    const body=this.screen('CHANGELOG','PC RELEASE HISTORY');
    body.innerHTML='<label for="release-version">Version</label><select id="release-version">'+releases.map((r,i)=>'<option value="'+i+'" '+(i===version?'selected':'')+'>'+esc(r.version)+'</option>').join('')+'</select>'+
      releases[version].body.split(/\n\s*\n/).map(text=>'<p>'+esc(text)+'</p>').join('');
    body.querySelector('select').onchange=e=>this.patchNotes(+e.target.value);
  }
  saveLayout(record,back){
    this.modal({title:'Save layout',body:'<label for="layout-name">Layout name</label><input id="layout-name" maxlength="48" value="'+esc(VENUES[record.venue]?.name||record.venue)+'">',buttons:[
      {label:'Save layout',primary:true,onClick:()=>{const saved=this.profile.saveLayout(record,this.root.querySelector('#layout-name').value);back();this.toast('Saved '+saved.name);}},
      {label:'Cancel',onClick:back}],onClose:back});
  }
  layoutBook(){
    const body=this.screen('SAVED LAYOUTS','REPLAY FROM WAVE ONE');
    const entries=this.profile.data.savedLayouts;
    body.innerHTML=entries.length?entries.map((entry,i)=>'<button class="layout-entry" data-layout="'+i+'"><strong>'+esc(entry.name)+'</strong><small>'+esc(VENUES[entry.venue].name)+' · '+SIZE_NAMES[entry.size]+' · '+esc(entry.seed)+'</small></button>').join(''):'<p>Save a layout from a finished run or its career entry to play it again with the same facilities.</p>';
    this.bind('[data-layout]',b=>this.onStart?.({...entries[+b.dataset.layout]}));
  }
  hide(){this.stopPreview();this.stopCaseReel();this.root.classList.add('hidden');this.root.innerHTML='';}
  loading(progress=0,label='Loading original art…'){
    let layer=document.querySelector('#lv-loading');if(!layer){layer=document.createElement('div');layer.id='lv-loading';layer.className='loading';layer.innerHTML='<strong>LAST VACANCY</strong><div class="load-track"><i></i></div><p></p>';document.body.appendChild(layer);}
    layer.querySelector('i').style.width=`${Math.max(1,Math.min(100,progress*100))}%`;layer.querySelector('p').textContent=label;
  }
  loaded(){this.ready=true;document.querySelector('#lv-loading')?.remove();}
  toast(text){document.querySelector('#lv-toast')?.remove();clearTimeout(this.toastTimer);const el=document.createElement('div');el.id='lv-toast';el.className='toast';el.setAttribute('role','status');el.textContent=text;document.body.appendChild(el);this.toastTimer=setTimeout(()=>el.remove(),4200);}
  modal({title,kicker='',body='',buttons=[],onClose}){
    this.show(`<div class="modal-shade"><section class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="eyebrow">${esc(kicker)}</div><h2>${esc(title)}</h2><div class="modal-body">${body}</div><div class="modal-actions">${buttons.map((b,i)=>`<button data-modal-action="${i}" ${b.vr?'data-vr-entry':''} class="${b.primary?'primary':''}" ${b.disabled?'disabled':''}>${esc(b.label)}</button>`).join('')}${onClose?'<button data-modal-close>Back</button>':''}</div></section></div>`);
    this.bind('[data-modal-action]',el=>buttons[+el.dataset.modalAction].onClick?.());if(onClose)this.bind('[data-modal-close]',onClose);
  }
  bossPractice(weaponId='Pistol',enraged=false,back=()=>this.range()){
    const body=this.screen('BOSS PRACTICE','THE PROVING HALL',back);
    body.innerHTML='<p>Practice either phase of a solo boss encounter. The hall keeps you at full health and counts every hit the boss would have dealt.</p>'+
      '<label>Range weapon <select id="practice-loadout">'+WEAPONS.map(w=>'<option value="'+w.id+'" '+(w.id===weaponId?'selected':'')+'>'+esc(w.name)+'</option>').join('')+'</select></label>'+
      '<div class="tabs"><button data-phase="normal" aria-pressed="'+!enraged+'" class="'+(!enraged?'selected':'')+'">Normal · full health</button><button data-phase="enraged" aria-pressed="'+enraged+'" class="'+(enraged?'selected':'')+'">Enraged · half health</button></div>'+
      '<div class="card-grid">'+DUELISTS.map(([name,first,second],i)=>'<button class="item-card" data-duelist="'+(i+1)+'"><h3>'+name+'</h3><p>'+first+' · '+second+'</p></button>').join('')+'</div>';
    const gun=()=>body.querySelector('#practice-loadout').value;
    this.bind('[data-phase]',el=>this.bossPractice(gun(),el.dataset.phase==='enraged',back));
    this.bind('[data-duelist]',el=>this.onBossPractice?.(Number(el.dataset.duelist),enraged,gun()));
  }
  drillPause(summary){
    const d=summary.drill, name=DUELISTS[d.id-1][0];
    const back=()=>this.pause(summary);
    const buttons=[
      ...(!d.defeated?[{label:'Resume practice',primary:true,onClick:()=>this.onResume?.()}]:[]),
      {label:'Restart encounter',primary:d.defeated,onClick:()=>this.onBossPractice?.(d.id,d.enraged,summary.weaponId)},
      {label:'Change boss',onClick:()=>this.bossPractice(summary.weaponId,d.enraged,back)},
      {label:'Return to firing range',onClick:()=>this.onPractice?.(summary.weaponId)},
      {label:'Settings',onClick:()=>this.settings(back)},
      {label:this.vrLabel(),vr:true,onClick:()=>this.onVR()},
      {label:'Back to lobby',onClick:()=>this.onEndRun?.()},
    ];
    this.modal({title:d.defeated?'DRILL COMPLETE':name,kicker:'THE PROVING HALL',
      body:'<p>'+name+' · '+(d.enraged?'Enraged start':'Normal start')+'</p><div class="pause-stats"><span>'+num(d.hits)+' hits</span><span>'+num(Math.round(d.damage))+' damage prevented</span></div>',buttons});
  }
  pause(summary={}){this.inPauseMenu=true;this.pauseSummary=summary;if(summary.drill){this.drillPause(summary);return;}this.modal({title:summary.gallery?'ORDNANCE GALLERY':summary.practice?'FIRING RANGE':'TAKE A BREATH',kicker:'PAUSED',body:`<p>${esc(summary.location||VENUES[summary.venue]?.name||'Survival run')} · Wave ${num(summary.wave||1)}</p><div class="pause-stats"><span>${num(summary.kills)} kills</span><span>${duration(summary.seconds)}</span></div><p class="small">${summary.practice?'Practice earns no XP, mastery, cases or career records.':'Your run stays paused while this menu is open.'}</p>`,buttons:[{label:summary.practice?'Resume practice':'Resume survival',primary:true,onClick:()=>this.onResume?.()},...(summary.gallery?[{label:'Curate Headquarters',onClick:()=>showCurator(this,0,()=>this.pause(summary))}]:[]),...(summary.practice?[{label:'Model library',onClick:()=>showLibrary(this,undefined,0,()=>this.pause(summary))},{label:'Practice a boss',onClick:()=>this.bossPractice(summary.weaponId,false,()=>this.pause(summary))}]:[]),{label:'Map',onClick:()=>this.onMap()},{label:'Inspect weapon',onClick:()=>this.onInspect()},{label:this.vrLabel(),vr:true,onClick:()=>this.onVR()},{label:'Settings',onClick:()=>this.settings(()=>this.pause(summary))},{label:'Controls',onClick:()=>this.help(()=>this.pause(summary))},{label:summary.practice?'Leave practice':'End run & collect rewards',onClick:()=>summary.practice?this.onEndRun?.():this.confirmEnd(summary)}]});}
  confirmEnd(summary){this.modal({title:'FINISH THIS WATCH?',kicker:'BANK YOUR PROGRESS',body:'<p>This ends the current survival run. Earned experience, mastery progress and cosmetic rewards will be recorded. Your in-match equipment resets.</p>',buttons:[{label:'End run',primary:true,onClick:()=>this.onEndRun?.()},{label:'Keep playing',onClick:()=>this.pause(summary)}]});}
  help(back=()=>this.home()){
    this.modal({title:'YOUR FIRST WATCH',kicker:'SURVIVAL GUIDE',body:`<p>You start with the Desk Clerk, 100 health and 500 points. Shoot the undead, buy doors, and find the main breaker. Power brings Pack-a-Punch and the other perk machines online. Quick Revive is available before power.</p><p>On a screen, auto-fire starts enabled. Keep the crosshair over a visible zombie or a hanging range target to shoot. You can fire manually or turn auto-fire off in Settings. In VR, use the right trigger for every weapon.</p><section><h3>VR controllers</h3><p>Move with the left stick. Click it to toggle sprint. Flick the right stick sideways to snap-turn 30°. Click it to toggle crouch. Point the right controller to aim and squeeze its trigger to shoot. Hold the trigger for automatic weapons.</p><p>A uses doors and machines. B reloads. Right grip uses the knife. Left trigger aims, left grip swaps weapons, X jumps and Y pauses. In a menu, point and squeeze a trigger to select, move either stick up or down to change pages, or press B to go back. Click either stick or press Y to bring the menu back in front of you. Open Map from Pause.</p></section><div class="help-columns"><section><h3>Touch</h3><p>Move with the left stick and drag the right side to look. Aim at a nearby door or machine and tap its button at the bottom center. With auto-fire off, tap the look area to shoot. AIM and SPRINT toggle. Push the stick fully forward to sprint.</p></section><section><h3>Keyboard & mouse</h3><p>WASD move · Mouse look<br>Left click fire · Right click aim<br>Shift sprint · Ctrl crouch · Space jump<br>E use · R reload · Q / wheel swap<br>1 / 2 weapon slots · 3 knife · I inspect<br>M / Tab map · Esc pause</p></section></div><p class="small">Permanent rewards are cosmetics only. New and experienced players begin each run with the same equipment and combat stats. The shooting range awards no progression.</p>`,buttons:[{label:'Got it',primary:true,onClick:back}]});
  }
  installApp(back=()=>this.home()){
    const body=this.screen('ADD TO HOME SCREEN','LAST VACANCY · ON YOUR PHONE',back);
    body.innerHTML=`<div class="install-intro"><img src="${assetUrl('icon-192.png')}" width="80" height="80" alt="Last Vacancy app icon" draggable="false"><div><h2>One tap back to the night.</h2><p>Launch Last Vacancy from your Home Screen in its own window. Turn your phone sideways for more room to play.</p></div></div>${this.appShell.standalone()?'<p class="install-status" role="status">You are already playing in the app window.</p>':''}<button class="primary install-native" id="install-native" ${this.appShell.canPrompt()?'':'hidden'}>Install Last Vacancy</button><div class="install-grid"><section class="install-card"><h3>iPhone &amp; iPad</h3><ol><li>Open this game in <strong>Safari</strong>.</li><li>Open <strong>Share</strong>. In some Safari layouts, tap <strong>More (…)</strong> first.</li><li>Choose <strong>Add to Home Screen</strong>.</li><li>If shown, keep <strong>Open as Web App</strong> on, then tap <strong>Add</strong>.</li></ol><p class="small">Can’t see Add to Home Screen? Scroll to <strong>Edit Actions</strong> in the Share menu and add it.</p></section><section class="install-card"><h3>Android &amp; desktop</h3><p>Use <strong>Install Last Vacancy</strong> above when your browser offers it, or find <strong>Install app</strong> / <strong>Add to Home screen</strong> in the browser menu.</p><p>On a Mac in Safari, choose <strong>File → Add to Dock</strong>.</p></section></div><div class="install-notes"><p>A connection is needed to open the game and load its art and sound.</p><p>Your collection saves on this device. Use <strong>Settings → Export backup</strong> to move your cosmetics to another browser or device.</p></div>`;
    this.bind('#install-native',async()=>{const result=await this.appShell.prompt();if(result==='accepted')this.toast('Installation accepted. Open Last Vacancy from your apps.');else if(result==='unavailable')this.toast('Use your browser’s menu to add Last Vacancy.');},body);
  }
  collection(tab='inventory'){
    const body=this.screen('THE COLLECTION','EARNED, NEVER BOUGHT');
    body.innerHTML=`<div class="tabs">${[['inventory','Inventory'],['cases','Cases'],['mastery','Weapon mastery']].map(([id,label])=>`<button data-tab="${id}" class="${id===tab?'selected':''}">${label}${id==='cases'?` · ${this.profile.data.cases.reduce((a,b)=>a+b,0)}`:''}</button>`).join('')}</div><p class="small">Skins, knife shapes, wear and patterns change appearance only. Your collection gives no combat advantage.</p><div id="collection-content"></div>`;
    this.bind('[data-tab]',el=>this.collection(el.dataset.tab));const container=body.querySelector('#collection-content');
    if(tab==='cases')this.renderCases(container);else if(tab==='mastery')this.renderMastery(container);else this.renderInventory(container);
  }
  renderInventory(container){
    const f=this.collectionFilter;let items=[...this.profile.data.items].filter(i=>(f.weapon==='all'||i.weaponId===f.weapon)&&(f.rarity==='all'||i.rarity===+f.rarity)&&(!f.favorite||i.favorite));
    items.sort(f.sort==='rarity'?(a,b)=>b.rarity-a.rarity:f.sort==='name'?(a,b)=>itemName(a).localeCompare(itemName(b)):(a,b)=>b.acquired-a.acquired);
    container.innerHTML=`<div class="collection-filters"><label><span>Weapon</span><select id="filter-weapon"><option value="all">All weapons</option><option value="Knife" ${f.weapon==='Knife'?'selected':''}>Knives</option>${WEAPONS.map(w=>`<option value="${w.id}" ${f.weapon===w.id?'selected':''}>${esc(w.name)}</option>`).join('')}</select></label><label><span>Rarity</span><select id="filter-rarity"><option value="all">All rarities</option>${RARITIES.map(r=>`<option value="${r.id}" ${f.rarity===String(r.id)?'selected':''}>${r.name}</option>`).join('')}</select></label><label><span>Sort</span><select id="filter-sort">${[['newest','Newest first'],['rarity','Rarity'],['name','Name']].map(([id,n])=>`<option value="${id}" ${f.sort===id?'selected':''}>${n}</option>`).join('')}</select></label><button id="filter-favorites" class="${f.favorite?'primary':''}" aria-pressed="${f.favorite}">☆ Favorites</button></div>${items.length?`<div class="card-grid">${items.map(i=>this.itemCard(i)).join('')}</div>`:'<div class="empty">Your display has room to grow.<br>Finish a survival run to earn your first cosmetic case, or pursue a weapon mastery finish.</div>'}`;
    for(const name of ['weapon','rarity','sort'])container.querySelector('#filter-'+name).addEventListener('change',e=>{f[name]=e.target.value;this.renderInventory(container);});
    this.bind('#filter-favorites',()=>{f.favorite=!f.favorite;this.renderInventory(container);},container);this.bind('[data-item]',el=>this.inspectItem(this.profile.data.items.find(i=>i.id===el.dataset.item),()=>this.collection()),container);
  }
  itemCard(i){const r=RARITIES[i.rarity],c=CASES[i.caseIndex],equipped=this.profile.data.equipped[i.weaponId]===i.id;return `<button class="item-card" data-item="${esc(i.id)}" style="--item-color:${r.color};--pattern:url('${c.texture}')"><div class="item-art" aria-hidden="true"></div><span class="small" style="color:${r.color}">${r.name} ${i.favorite?'· ★':''}</span><h3>${esc(itemName(i))}</h3><p>${esc(weaponName(i.weaponId))}</p><span class="pill">${wearName(i.wear)}</span>${equipped?'<span class="pill">EQUIPPED</span>':''}</button>`;}
  renderCases(container){const p=this.profile.data;container.innerHTML=`<div class="cases-odds">${RARITIES.map(r=>`<span style="color:${r.color}">${r.name} ${pct(r.probability)}</span>`).join('')}</div><p class="small">Cases are earned in play and open without keys. Rewards are saved before the reveal. Cosmetic scraps: ${num(p.dust)}.</p><div class="card-grid">${CASES.map(c=>`<button class="item-card case-card" data-case="${c.index}" style="--item-color:${RARITIES[c.index%6].color};--pattern:url('${c.texture}')"><div class="case-art"><div style="background-image:url('${c.texture}')"></div><b>LV</b></div><h3>${esc(c.name)}</h3><p>${p.cases[c.index]} available</p><span class="pill">${c.index===5?'Knife collection':c.index>=6?'Map collection':'Weapon collection'}</span></button>`).join('')}</div>`;this.bind('[data-case]',el=>this.caseDetail(+el.dataset.case),container);}
  caseDetail(index){
    prepareCaseReel();
    const c=CASES[index],count=this.profile.data.cases[index],possible=index===5?['Collectible knife shapes']:Array.from(new Set(Array.from({length:6},(_,j)=>WEAPONS[(index+j*5)%WEAPONS.length].name)));
    this.modal({title:c.name,kicker:`${count} AVAILABLE`,body:`<div class="case-collection-banner" style="background-image:url('${c.texture}')"></div><p>${index===5?'Six original knife silhouettes with identical melee properties.':esc(possible.join(' · '))}${index>=6?' · Includes a one-in-six chance of a knife instead of a firearm.':''}</p><div class="finish-list">${RARITIES.map(r=>`<button data-finish="${r.id}" style="--item-color:${r.color}"><span>${esc(c.finishes[r.id])}</span><small>${r.name} · ${pct(r.probability)}</small></button>`).join('')}</div><p class="small">Every reward is cosmetic. The percentages above are the exact rarity odds for this case.</p>`,buttons:[{label:count?'Open case':'No cases available',primary:!!count,disabled:!count,onClick:()=>this.openCase(index)},{label:'Craft case · 100 scraps',disabled:this.profile.data.dust<100,onClick:()=>{this.profile.craftCase(index);this.caseDetail(index);this.toast('Cosmetic case crafted.');}},{label:'Back to cases',onClick:()=>this.collection('cases')}]});
    this.bind('[data-finish]',el=>{const rarity=+el.dataset.finish;this.inspectItem({id:'preview',caseIndex:index,rarity,weaponId:index===5?'Knife':WEAPONS[(index+rarity*5)%WEAPONS.length].id,shape:rarity,wear:.04,pattern:41273,acquired:0},()=>this.caseDetail(index),true);});
  }
  stopCaseReel(){this.caseReel?.stop();this.caseReel=null;}
  openCase(index){
    const item=this.profile.openCase(index);
    if(!item)return;
    this.sound('BoxJingle');
    const finish=()=>{
      if(this.caseReel!==reel || this.profile.data.pendingReveal!==item.id)return;
      this.revealItem(item);
    };
    this.modal({title:'Opening your case',kicker:CASES[item.caseIndex].name,
      body:'<canvas class="finish-reel" role="img" aria-label="Weapon finishes scrolling beneath the center marker"></canvas>',
      buttons:[{label:'Skip reveal',onClick:finish}]});
    const reel=new CaseReel(this.root.querySelector('.finish-reel'),item,finish);
    this.caseReel=reel;
  }
  revealItem(item){try{this.profile.revealDone();}catch(e){this.toast(e.message);}this.inspectItem(item,()=>this.collection('cases'),false,true);}
  inspectItem(item,back=()=>this.collection(),locked=false,newReward=false){
    if(!item)return;const r=RARITIES[item.rarity],name=item.weaponId==='Knife'?KNIFE_SHAPES[item.shape||0]:weaponName(item.weaponId),equipped=this.profile.data.equipped[item.weaponId]===item.id;
    const buttons=locked?[{label:'Back to collection',onClick:back}]:[{label:equipped?'Equipped':'Equip finish',primary:!equipped,onClick:()=>{this.profile.equip(item.id);this.toast('Cosmetic finish equipped.');this.inspectItem(item,back);}},{label:item.favorite?'★ Favorited':'☆ Favorite',onClick:()=>{this.profile.favorite(item.id);this.inspectItem(this.profile.data.items.find(i=>i.id===item.id),back);}},{label:'Back',onClick:back}];
    this.modal({title:itemName(item),kicker:newReward?'NEW COSMETIC':locked?'COLLECTION PREVIEW':name,body:`<div id="item-preview" class="preview-canvas" aria-label="Drag to rotate ${esc(name)}"></div><p class="preview-hint">Drag to inspect · Original weapon model</p><div class="rarity-line" style="--item-color:${r.color}"></div><div class="item-meta"><span style="color:${r.color}">${r.name} · ${esc(name)}</span><span>${esc(CASES[item.caseIndex].name)}</span><span>${wearName(item.wear)} · Wear ${Number(item.wear).toFixed(4)}</span><span>Pattern ${num(item.pattern)}</span>${item.acquired?`<span>Acquired ${new Date(item.acquired).toLocaleDateString()}</span>`:''}</div><p class="small">Purely cosmetic. Damage, attack timing, reach, movement and weapon handling stay unchanged.</p>${!locked?`<button class="salvage-link" id="salvage-item">Dismantle for ${5*(item.rarity+1)} cosmetic scraps</button>`:''}`,buttons});
    this.startPreview('#item-preview',item.weaponId,item);
    if(!locked)this.bind('#salvage-item',()=>this.modal({title:'DISMANTLE THIS FINISH?',body:`<p>${esc(itemName(item))} will be removed from your inventory. You will receive ${5*(item.rarity+1)} cosmetic scraps. Scraps can only make cosmetic cases.</p>`,buttons:[{label:'Dismantle',onClick:()=>{this.profile.salvage(item.id);this.toast('Cosmetic scraps added.');back();}},{label:'Keep item',primary:true,onClick:()=>this.inspectItem(item,back)}]}));
  }
  renderMastery(container){const goals=[100,500,1000,5000,10000],titles=['Service ribbon','Veteran','Gold','Obsidian','Black star'];container.innerHTML=`<p class="small">Mastery is permanent, and its rewards are exclusively cosmetic. Every weapon is available from your first run.</p><div class="card-grid">${[...WEAPONS,{id:'Knife',name:'Knife'}].map(w=>{const m=this.profile.data.mastery[w.id]||{kills:0},next=goals.find(g=>g>m.kills)||10000,i=goals.indexOf(next);return `<button class="item-card mastery-card" data-mastery="${w.id}"><span class="small">${esc(w.category||'Melee')}</span><h3>${esc(w.name)}</h3><p>${num(m.kills)} lifetime kills</p><div class="progress-track"><i style="width:${Math.min(100,m.kills/next*100)}%"></i></div><p class="small">${m.kills>=10000?'Mastery complete':`${esc(titles[i])} · ${num(next-m.kills)} kills to go`}</p></button>`;}).join('')}</div>`;this.bind('[data-mastery]',el=>this.masteryDetail(el.dataset.mastery),container);}
  masteryDetail(id){const m=this.profile.data.mastery[id]||{};this.modal({title:weaponName(id),kicker:'WEAPON MASTERY',body:`<div id="mastery-preview" class="preview-canvas"></div><div class="stats-grid mastery-stats"><div class="stat"><b>${num(m.kills)}</b><span>Kills</span></div><div class="stat"><b>${num(m.heads)}</b><span>Headshots</span></div><div class="stat"><b>${num(m.specials)}</b><span>Specials</span></div><div class="stat"><b>${num(m.bestWave)}</b><span>Best wave</span></div></div><div class="mastery-goals">${[[100,'Service ribbon'],[500,'Veteran'],[1000,'Gold'],[5000,'Obsidian'],[10000,'Black star']].map(([g,t])=>`<p><span>${(m.kills||0)>=g?'✓':'○'} ${t}</span><span>${num(g)} kills</span></p>`).join('')}</div>`,buttons:[{label:'Try in shooting range',primary:true,onClick:()=>this.onPractice?.(id)},{label:'Back to mastery',onClick:()=>this.collection('mastery')}]});this.startPreview('#mastery-preview',id,this.profile.equipped(id));}
  range(){const body=this.screen('THE SHOOTING RANGE','ALL 24 WEAPONS · NO PROGRESSION');body.innerHTML=`<button id="range-library">Model library</button> <button id="range-boss">Enter boss practice</button><p class="small">Try the original arsenal, including all three map-specific wonder weapons. Practice cannot earn XP, mastery, cases or career records.</p><div class="card-grid">${WEAPONS.map(w=>`<button class="item-card" data-practice="${w.id}"><span class="small">${esc(w.category)}</span><h3>${esc(w.name)}</h3><p>${w.magazine} rounds · ${w.damage}${w.pellets>1?` × ${w.pellets}`:''} damage</p><p class="small">${w.automatic?'Automatic':w.burst>1?`${w.burst}-round burst`:'Semi-automatic'} · ${w.reload}s reload</p><span class="pill">TRY WEAPON →</span></button>`).join('')}</div>`;this.bind('#range-library',()=>showLibrary(this));this.bind('#range-boss',()=>this.bossPractice());this.bind('[data-practice]',el=>this.onPractice?.(el.dataset.practice));}
  career(){const p=this.profile.data,body=this.screen('YOUR WATCH RECORD','CAREER');body.innerHTML=`<div class="stats-grid">${[[p.bestWave,'Highest wave'],[p.kills,'Lifetime kills'],[p.runs,'Completed runs'],[level(p.xp),'Account level']].map(([v,n])=>`<div class="stat"><b>${num(v)}</b><span>${n}</span></div>`).join('')}</div><h3>Best waves by location</h3><div class="venue-bests"><table><thead><tr><th>Venue</th><th>Standard</th><th>Procedural</th><th>Draft</th></tr></thead><tbody>${Object.entries(VENUES).map(([id,venue])=>`<tr><th>${esc(venue.name)}</th>${['standard','procedural','draft'].map(mode=>`<td>${num(p.venueBests[id]?.[mode]||0)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="career-progress"><div><span>Level ${level(p.xp)}</span><span>${num(p.xp)} career XP</span></div><div class="progress-track"><i style="width:${this.levelProgress(p.xp)*100}%"></i></div><p class="small">${level(p.xp)>=100?'Level 100 reached. Prestige is available.':num(Math.max(0,threshold(level(p.xp)+1)-p.xp))+' XP to the next cosmetic milestone.'}</p></div><div id="career-prestige"></div><div class="career-chart"><h3>WAVES SURVIVED</h3>${this.historyChart(p.history)}</div><div class="section-title"><h2>MATCH HISTORY</h2><label class="small">Show <select id="history-range"><option value="0">All time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select></label></div><div id="history-list"></div>`;this.renderPrestige(body);const render=()=>{const days=+body.querySelector('#history-range').value,records=p.history.filter(r=>!days||r.finishedAt>Date.now()-days*864e5);body.querySelector('#history-list').innerHTML=records.length?`<div class="table-scroll"><table class="history"><thead><tr><th>LOCATION / DATE</th><th>WAVE</th><th>KILLS</th><th>TIME</th><th></th></tr></thead><tbody>${records.map(r=>`<tr><td>${esc(VENUES[r.venue]?.name||r.venue)}<br><small>${new Date(r.finishedAt).toLocaleDateString()}</small></td><td>${num(r.wave)}</td><td>${num(r.kills)}</td><td>${duration(r.seconds)}</td><td><button data-record="${esc(r.id)}">Details</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">A clean record, for now.<br>Complete a survival run to start your history.</div>';this.bind('[data-record]',el=>this.matchDetail(p.history.find(r=>r.id===el.dataset.record)),body);};body.querySelector('#history-range').addEventListener('change',render);render();}
  renderPrestige(body){
    const p=this.profile.data,available=level(p.xp)>=100;
    body.querySelector('#career-prestige').innerHTML=`<div class="setting"><div><h3>PRESTIGE ${num(p.prestige)}</h3><p>At level 100, begin another watch through the levels and unlock the gallery's Prestige cup. Your collection, mastery and career records carry forward.</p></div><button id="begin-prestige" ${available?'':'disabled'}>${available?'Begin a prestige':'Available at level 100'}</button></div>`;
    this.bind('#begin-prestige',()=>{
      const current=this.profile.data,remaining=Math.max(0,current.xp-threshold(100));
      this.modal({title:'BEGIN YOUR NEXT PRESTIGE?',kicker:`PRESTIGE ${num(current.prestige+1)}`,body:`<p>This uses ${num(threshold(100))} career XP and raises your prestige by one. Your remaining ${num(remaining)} XP places you at level ${level(remaining)}.</p><p>Your finishes, cases, equipment choices, mastery, records, saved layouts and settings carry forward. Prestige is cosmetic and does not change survival strength.</p>`,buttons:[
        {label:'Begin prestige',primary:true,onClick:()=>{const result=this.profile.prestige();this.onGalleryChange?.();this.career();this.toast(`Prestige ${result.prestige} recorded. The Prestige cup is available in Curate displays.`);}},
        {label:'Keep current level',onClick:()=>this.career()}
      ]});
    },body);
  }
  levelProgress(xp){const l=level(xp);return l>=100?1:Math.max(0,Math.min(1,(xp-threshold(l))/(threshold(l+1)-threshold(l))));}
  historyChart(history){if(!history.length)return '<p class="small">Your last 20 runs will appear here.</p>';const records=history.slice(0,20).reverse(),max=Math.max(5,...records.map(r=>r.wave||1)),points=records.map((r,i)=>`${35+i*630/Math.max(1,records.length-1)},${145-(r.wave||1)/max*115}`).join(' ');return `<svg viewBox="0 0 700 180" role="img" aria-label="Highest wave across the last ${records.length} matches">${[0,.5,1].map(f=>`<line x1="35" y1="${145-f*115}" x2="665" y2="${145-f*115}" stroke="#71816b33"/><text x="8" y="${150-f*115}" fill="#a2ad9f" font-size="12">${Math.round(max*f)}</text>`).join('')}<polyline points="${points}" fill="none" stroke="#edab68" stroke-width="2.5"/>${records.map((r,i)=>`<circle cx="${35+i*630/Math.max(1,records.length-1)}" cy="${145-(r.wave||1)/max*115}" r="4" fill="#edab68"><title>Wave ${num(r.wave)}</title></circle>`).join('')}<text x="35" y="173" fill="#a2ad9f" font-size="12">Earlier</text><text x="630" y="173" fill="#a2ad9f" font-size="12">Latest</text></svg>`;}
  matchDetail(r){if(!r)return;const weapons=Object.entries(r.weapons||{});this.modal({title:`WAVE ${num(r.wave)}`,kicker:VENUES[r.venue]?.name||r.venue,body:`<div class="stats-grid mastery-stats">${[[r.kills,'Kills'],[r.heads,'Headshots'],[r.specials,'Specials'],[r.mutants,'Mutants']].map(([v,n])=>`<div class="stat"><b>${num(v)}</b><span>${n}</span></div>`).join('')}</div><p>${duration(r.seconds)} · ${num(r.xp)} XP earned<br>Layout seed <strong>${esc(r.seed)}</strong> · ${SIZE_NAMES[r.size??1]}</p>${r.causeOfDeath?`<p>Cause: ${esc(r.causeOfDeath)}</p>`:''}<div class="mastery-goals">${weapons.map(([id,w])=>`<p><span>${esc(weaponName(id))}</span><span>${num(w.kills)} kills</span></p>`).join('')}</div><p class="small">${r.worldVersion>=2?'This run uses the original procedural map source. The stored seed replays its geometry.':'This record uses the earlier browser layout generator.'}</p>`,buttons:[{label:'Save layout',onClick:()=>this.saveLayout(r,()=>this.matchDetail(r))},{label:'Play this layout',primary:true,onClick:()=>this.onStart?.({venue:r.venue,size:r.size??1,seed:String(r.seed),facilitySeed:r.facilitySeed,worldVersion:r.worldVersion||1})},{label:'Copy seed',onClick:()=>this.copySeed(r)},{label:'Back to career',onClick:()=>this.career()}]});}
  async copySeed(r){try{await navigator.clipboard.writeText(String(r.seed));this.toast(`Seed ${r.seed} copied.`);}catch{this.toast(`Layout seed: ${r.seed}`);}}
  results(record){this.lastResult=record;const p=this.profile.data,body=this.screen('ANOTHER NIGHT ON RECORD',record.newRecord?'NEW PERSONAL BEST':'RUN COMPLETE');body.innerHTML=`<div class="result-hero"><div><span class="eyebrow">${esc(VENUES[record.venue]?.name||record.venue)}</span><strong>WAVE ${num(record.wave)}</strong><p>${duration(record.seconds)} survived · Seed ${esc(record.seed)}</p></div><div class="result-xp">+${num(record.xp)}<span>CAREER XP</span></div></div><div class="stats-grid">${[[record.kills,'Kills'],[record.heads,'Headshots'],[record.specials,'Special zombies'],[record.mutants,'Mutated zombies']].map(([v,n])=>`<div class="stat"><b>${num(v)}</b><span>${n}</span></div>`).join('')}</div><div class="career-progress"><div><span>Level ${level(p.xp)}</span><span>Cosmetic progress saved</span></div><div class="progress-track"><i style="width:${this.levelProgress(p.xp)*100}%"></i></div></div><h3>THIS WATCH’S REWARDS</h3><div class="reward-row">${(record.caseRewards||[]).map(i=>`<button data-reward-case="${i}">+1 ${esc(CASES[i].name)}</button>`).join('')}${(record.newItems||[]).map(id=>{const item=p.items.find(i=>i.id===id);return item?`<button data-reward-item="${esc(id)}" style="color:${RARITIES[item.rarity].color}">${esc(itemName(item))}</button>`:'';}).join('')}${!(record.caseRewards?.length||record.newItems?.length)?'<p class="small">Your XP and weapon mastery have been recorded. Your next collectible is closer.</p>':''}</div><div class="result-actions"><button class="primary" id="play-again">Begin another watch →</button><button id="save-layout">Save layout</button><button id="results-home">Back to lobby</button><button id="results-career">View career</button></div>`;this.bind('#play-again',()=>this.onStart?.({venue:record.venue,size:record.size??1,seed:randomSeed()}));this.bind('#save-layout',()=>this.saveLayout(record,()=>this.results(record)));this.bind('#results-home',()=>{this.selection.seed=randomSeed();this.home();});this.bind('#results-career',()=>this.career());this.bind('[data-reward-case]',el=>this.caseDetail(+el.dataset.rewardCase));this.bind('[data-reward-item]',el=>this.inspectItem(p.items.find(i=>i.id===el.dataset.rewardItem),()=>this.results(record)));}
  headquarters(){const p=this.profile.data,body=this.screen('PERSONAL HEADQUARTERS','YOUR COLLECTION · YOUR RECORD');const favorites=p.items.filter(i=>i.favorite||p.equipped[i.weaponId]===i.id).slice(0,12);body.innerHTML=`<div class="hq-banner"><div class="eyebrow">${esc(p.settings.hq||'amber')} LIGHTING</div><h2>THE KEEPSAKES OUTLIVE THE NIGHT.</h2><p>Inspect your displayed collection and the achievements earned across your watches.</p></div><div class="tabs">${['amber','cool','red'].map(t=>`<button data-hq-theme="${t}" class="${p.settings.hq===t?'selected':''}">${t[0].toUpperCase()+t.slice(1)} lighting</button>`).join('')}</div><div class="stats-grid">${[[p.bestWave,'Record plaque'],[p.kills,'Career tally'],[p.achievements.length,'Achievement awards'],[p.items.length,'Collected finishes']].map(([v,n])=>`<div class="stat"><b>${num(v)}</b><span>${n}</span></div>`).join('')}</div><h3>YOUR DISPLAYS</h3>${favorites.length?`<div class="card-grid">${favorites.map(i=>this.itemCard(i)).join('')}</div>`:'<div class="empty">Favorite a cosmetic or equip a finish to put it on display here.</div>'}<div class="result-actions"><button id="hq-collection">Manage collection</button><button id="hq-cases">Case storage · ${p.cases.reduce((a,b)=>a+b,0)}</button><button id="hq-walk" class="primary">Walk through Headquarters</button><button id="hq-curator">Curate displays</button><button id="hq-range">Visit the shooting range</button><button id="hq-library">Model library</button><button id="hq-boss">Boss practice</button></div>`;const tint={amber:'#edab68',cool:'#82b7d7',red:'#de725d'}[p.settings.hq]||'#edab68';body.querySelector('.hq-banner').style.setProperty('--hq-accent',tint);this.bind('[data-hq-theme]',el=>{this.profile.settings({hq:el.dataset.hqTheme});this.headquarters();});this.bind('[data-item]',el=>this.inspectItem(p.items.find(i=>i.id===el.dataset.item),()=>this.headquarters()));this.bind('#hq-collection',()=>this.collection());this.bind('#hq-cases',()=>this.collection('cases'));this.bind('#hq-walk',()=>this.onHeadquarters?.());this.bind('#hq-curator',()=>showCurator(this));this.bind('#hq-range',()=>this.range());this.bind('#hq-library',()=>showLibrary(this,undefined,0,()=>this.headquarters()));this.bind('#hq-boss',()=>this.bossPractice('Pistol',false,()=>this.headquarters()));}
  settings(back=()=>this.home()){
    const p=this.profile.data.settings,body=this.screen('SETTINGS','MAKE YOURSELF COMFORTABLE',back);
    body.innerHTML=`<div class="setting"><div><label id="setting-autoFire-label" for="setting-autoFire">Auto-fire on screen</label><p id="setting-autoFire-help">On a phone or computer, shoot when the crosshair is over a visible zombie or a hanging range target. In VR, the right trigger always controls firing.</p></div><button id="setting-autoFire" type="button" role="switch" aria-checked="${p.autoFire!==false}" aria-labelledby="setting-autoFire-label" aria-describedby="setting-autoFire-help">${p.autoFire!==false?'On':'Off'}</button></div>${[['sensitivity','Look sensitivity',.25,3,.05,'Mouse and touchscreen camera movement.'],['chaseSpeed','Chase speed',.5,2,.1,'Scales your speed and the pursuing zombies together.'],['sound','Effects volume',0,1,.05,'Original recorded weapon, enemy and interface sounds.'],['music','Ambience volume',0,1,.05,'Environmental recordings.'],['fov','Field of view',65,100,1,'Wider view shows more of your surroundings.']].map(([id,label,min,max,step,desc])=>`<div class="setting"><div><label for="setting-${id}">${label}</label><p>${desc}</p></div><div class="slider-value"><input id="setting-${id}" type="range" min="${min}" max="${max}" step="${step}" value="${p[id]??min}"><output>${id==='sound'||id==='music'?`${Math.round(p[id]*100)}%`:p[id]}</output></div></div>`).join('')}<div class="setting"><div><label for="setting-buffs">Wave buffs</label><p>Draft one of three run bonuses after clearing a wave in procedural survival.</p></div><button type="button" role="switch" aria-checked="${!!p.waveDrafts}" id="setting-buffs">${p.waveDrafts?'On':'Off'}</button></div><div class="setting"><div><label for="sight-weapon">Optic preference</label><select id="sight-weapon">${WEAPONS.map(w=>`<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select></div><select id="sight-type" aria-label="Preferred optic">${['Random','Iron','Reflex','Holographic','Magnified'].map(opt=>`<option>${opt}</option>`).join('')}</select></div><div class="setting"><div><label for="setting-quality">Graphics quality</label><p>Auto favors steady motion. High favors clarity. In a headset, leave VR and enter again to apply the new resolution.</p></div><select id="setting-quality">${['auto','low','medium','high'].map(q=>`<option value="${q}" ${p.quality===q?'selected':''}>${q[0].toUpperCase()+q.slice(1)}</option>`).join('')}</select></div><div class="setting"><div><label>Browser save</label><p>Your cosmetic inventory lives in this browser. Export a backup before changing browsers or clearing site data. Native Windows saves are separate.</p></div><div class="save-controls"><button id="export-save">Export backup</button><button id="import-save">Import backup</button><input type="file" id="save-file" accept="application/json,.json" hidden></div></div><div class="setting"><div><label>Controls</label><p>VR controllers, mouse and keyboard, touch controls and gamepads.</p></div><button id="settings-controls">View controls</button></div><div class="setting"><div><label>Home Screen</label><p>Open Last Vacancy in its own app window on your phone.</p></div><button id="settings-install">Add to Home Screen</button></div><p class="small">Touch layout is designed for landscape play. Actual iPhone performance and device-specific browser behavior still need testing on hardware.</p>`;
    for(const id of ['sensitivity','chaseSpeed','sound','music','fov']){
      const input=body.querySelector('#setting-'+id);input.addEventListener('input',()=>input.nextElementSibling.textContent=id==='sound'||id==='music'?`${Math.round(+input.value*100)}%`:input.value);input.addEventListener('change',this.run(()=>{const patch={[id]:+input.value};if(this.onSettings)this.onSettings(patch);else this.profile.settings(patch);}));
    }
    this.bind('#setting-buffs',b=>{const value=!this.profile.data.settings.waveDrafts;this.profile.settings({waveDrafts:value});b.setAttribute('aria-checked',String(value));b.textContent=value?'On':'Off';});
    const opticGun=body.querySelector('#sight-weapon'),opticType=body.querySelector('#sight-type');
    const showOptic=()=>{opticType.value=this.profile.data.settings.sights[opticGun.value]||'Random';};
    opticGun.onchange=showOptic;showOptic();
    opticType.onchange=this.run(()=>{const sights={...this.profile.data.settings.sights};if(opticType.value==='Random')delete sights[opticGun.value];else sights[opticGun.value]=opticType.value;if(this.onSettings)this.onSettings({sights});else this.profile.settings({sights});});
    this.bind('#setting-autoFire',button=>{const patch={autoFire:this.profile.data.settings.autoFire===false};if(this.onSettings)this.onSettings(patch);else this.profile.settings(patch);const enabled=this.profile.data.settings.autoFire!==false;button.setAttribute('aria-checked',String(enabled));button.textContent=enabled?'On':'Off';});
    body.querySelector('#setting-quality').addEventListener('change',this.run(e=>{const patch={quality:e.target.value};if(this.onSettings)this.onSettings(patch);else this.profile.settings(patch);}));
    this.bind('#export-save',()=>{const url=URL.createObjectURL(new Blob([this.profile.export()],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=`last-vacancy-save-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);this.toast('Browser save exported.');});
    this.bind('#import-save',()=>body.querySelector('#save-file').click());body.querySelector('#save-file').addEventListener('change',this.run(async e=>{const file=e.target.files[0];if(!file)return;if(file.size>16e6)throw Error('This save is too large.');const text=await file.text(),raw=JSON.parse(text);if(raw.version!==1||!Array.isArray(raw.items)||!Array.isArray(raw.cases))throw Error('Choose a Last Vacancy browser save JSON file.');this.modal({title:'RESTORE THIS BACKUP?',body:`<p>This will replace this browser’s profile with the selected backup: ${num(raw.items.length)} items and ${num(raw.xp)} XP.</p>`,buttons:[{label:'Restore backup',primary:true,onClick:()=>{this.profile.import(text);this.onSettings?.(this.profile.data.settings);this.toast('Backup restored.');this.settings(back);}},{label:'Cancel',onClick:()=>this.settings(back)}]});}));
    this.bind('#settings-controls',()=>this.help(()=>this.settings(back)));this.bind('#settings-install',()=>this.installApp(()=>this.settings(back)));
  }
  async startPreview(selector,id,skin,modelFactory){
    const container=this.root.querySelector(selector);
    if(!container)return;
    this.stopPreview();
    const illustrated=skin && typeof skin==='object' && showFinishIllustration(container,skin);
    if(this.graphicsUnavailable){
      if(!illustrated)container.textContent='This browser has disabled 3D model previews.';
      return;
    }
    const request=this.previewRequest;
    let prepared=null;
    const abort=this.previewAbort=new AbortController();
    if(modelFactory||this.onPreparePreview){
      if(!illustrated)container.textContent='Loading model…';
      try{if(modelFactory)prepared=await modelFactory(abort.signal);else await this.onPreparePreview(id,skin);}
      catch(error){
        if(request!==this.previewRequest || !container.isConnected)return;
        if(!illustrated)container.textContent='The model could not load. ';
        const retry=document.createElement('button');retry.textContent='Retry preview';
        retry.onclick=()=>this.startPreview(selector,id,skin,modelFactory);container.append(retry);
        console.warn('Model preview:',error);return;
      }
      if(request!==this.previewRequest || !container.isConnected){prepared?.userData.dispose?.();return;}
      container.replaceChildren();
    }else if(!this.ready){if(!illustrated)container.textContent='Original model is loading…';return;}
    if(illustrated)container.replaceChildren();
    try {
      if(this.inVR?.()){
        const model=prepared||(id==='Knife'?createKnife(skin):createGun(id,skin));
        this.preview={selector,id,skin,model,modelFactory,immersive:true};
        return;
      }
      const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});renderer.setPixelRatio(Math.min(1.6,devicePixelRatio||1));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.4;
      container.appendChild(renderer.domElement);const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,.01,100),pivot=new THREE.Group();scene.add(pivot);
      scene.add(new THREE.HemisphereLight(0xd5e3f4,0x82735c,3));for(const [color,intensity,pos] of [[0xffdeb2,4,[2,3,4]],[0x9bbde7,3,[-3,1,-2]]]){const l=new THREE.DirectionalLight(color,intensity);l.position.set(...pos);scene.add(l);}
      const model=prepared||(id==='Knife'?createKnife(skin):createGun(id,skin));const box=new THREE.Box3().setFromObject(model),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()),length=Math.max(size.x,size.y,size.z);model.position.sub(center);pivot.add(model);pivot.rotation.y=-.7;camera.position.set(length*1.25,length*.45,length*1.9);camera.lookAt(0,0,0);
      let dragging=false,last=0,previous=0,rotX=0;
      renderer.domElement.addEventListener('pointerdown',e=>{dragging=true;last=e.clientX;previous=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);e.preventDefault();});
      renderer.domElement.addEventListener('pointermove',e=>{if(dragging){pivot.rotation.y+=(e.clientX-last)*.012;rotX=Math.max(-.7,Math.min(.7,rotX+(e.clientY-previous)*.007));pivot.rotation.x=rotX;last=e.clientX;previous=e.clientY;}});
      for(const event of ['pointerup','pointercancel','lostpointercapture'])renderer.domElement.addEventListener(event,()=>dragging=false);
      const resize=()=>{const w=container.clientWidth,h=container.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix();};resize();const observer=new ResizeObserver(resize);observer.observe(container);
      this.preview={selector,id,skin,renderer,model,observer,modelFactory};let time=0;const render=t=>{if(!this.preview||this.preview.renderer!==renderer)return;this.previewFrame=requestAnimationFrame(render);if(t-time<32)return;time=t;if(!dragging)pivot.rotation.y+=.004;renderer.render(scene,camera);};this.previewFrame=requestAnimationFrame(render);
    }catch(e){prepared?.userData.dispose?.();container.textContent='The model preview could not initialize on this device.';console.warn('Model preview:',e);}
  }
  refreshPreviewMode(){
    const current=this.preview;
    if(current && !!current.immersive!==!!this.inVR?.())this.startPreview(current.selector,current.id,current.skin,current.modelFactory);
  }
  stopPreview(){
    this.previewRequest++;this.previewAbort?.abort();this.previewAbort=null;
    cancelAnimationFrame(this.previewFrame);
    if(!this.preview)return;
    const {renderer,model,observer}=this.preview;
    this.preview=null;
    observer?.disconnect();model.removeFromParent();model.userData.dispose?.();
    if(renderer){renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();}
  }
}
