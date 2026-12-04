import { STAND_STYLES, canExhibit } from './gallery-state.js';
import { itemName } from './profile.js';
import { WEAPON_BY_ID } from './data.js';

export function showCurator(ui, slot = 0, back = () => ui.headquarters()) {
  const body = ui.screen('CURATE THE GALLERY', 'THREE PERSONAL DISPLAYS', back);
  body.innerHTML = '<p>Your lighting, display awards and collected finishes decorate Headquarters. They are cosmetic.</p>' +
    '<div class="setting"><label for="gallery-theme">Lighting</label><select id="gallery-theme"><option value="amber">Amber</option><option value="cool">Cool</option><option value="red">Red</option></select></div>' +
    '<div class="setting"><label for="gallery-stand">Display stand</label><select id="gallery-stand"><option value="0">Stand 1</option><option value="1">Stand 2</option><option value="2">Stand 3</option></select></div>' +
    '<div class="setting"><label for="gallery-award">Display award</label><select id="gallery-award"></select></div>' +
    '<div class="setting"><label for="gallery-finish">Collected finish</label><select id="gallery-finish"></select></div>' +
    '<div class="result-actions"><button id="gallery-clear">Clear this stand</button><button id="gallery-walk" class="primary">Walk through Headquarters</button></div>';
  const profile = ui.profile.data;
  const theme = body.querySelector('#gallery-theme'), stand = body.querySelector('#gallery-stand');
  const award = body.querySelector('#gallery-award'), finish = body.querySelector('#gallery-finish');
  theme.value = profile.settings.hq; stand.value = String(slot);
  for (const [index, [name, requirement]] of STAND_STYLES.entries()) {
    const available = canExhibit(profile, index);
    const option = new Option(name + (available ? '' : ' · ' + requirement), String(index));
    option.disabled = !available;
    award.add(option);
  }
  award.value = String(profile.gallery.stands[slot]);
  finish.add(new Option('No finish displayed', ''));
  for (const item of [...profile.items].sort((a,b) => Number(b.favorite) - Number(a.favorite))) {
    const weapon = item.weaponId === 'Knife' ? 'Knife' : WEAPON_BY_ID[item.weaponId]?.name || item.weaponId;
    finish.add(new Option((item.favorite ? '★ ' : '') + itemName(item) + ' · ' + weapon, item.id));
  }
  finish.value = profile.gallery.items[slot];
  const refresh = () => ui.onGalleryChange?.(ui.profile.data);
  theme.onchange = ui.run(() => { ui.profile.settings({hq: theme.value}); refresh(); });
  stand.onchange = () => showCurator(ui, Number(stand.value), back);
  award.onchange = ui.run(() => { ui.profile.display(slot, {style: Number(award.value)}); refresh(); });
  finish.onchange = ui.run(() => { ui.profile.display(slot, {itemId: finish.value}); refresh(); });
  ui.bind('#gallery-clear', () => { ui.profile.display(slot, {style: 0, itemId: ''}); refresh(); showCurator(ui, slot, back); });
  ui.bind('#gallery-walk', () => ui.onHeadquarters?.());
}
