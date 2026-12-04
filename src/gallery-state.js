// Cosmetic display choices from PC v0.39 MotelGalleryControls.cpp.
// A stand never changes the loadout or any survival statistics.
export const STAND_STYLES = [
  ['Empty stand', 'Always available'],
  ["Founder's seal", 'Always available'],
  ['First watch', 'Complete a survival run'],
  ["Veteran's column", 'Reach wave 10'],
  ['Prestige cup', 'Earn a prestige'],
  ['Rift survivor', 'Defeat 50 special enemies'],
  ['Field investigator', 'Earn an achievement'],
  ["Warden's beacon", 'Defeat a boss'],
  ["Surveyor's astrolabe", 'Complete a map quest'],
];

export function canExhibit(profile, style) {
  const history = profile.history || [], awards = profile.achievements || [];
  switch (style) {
    case 0: case 1: return true;
    case 2: return profile.runs >= 1;
    case 3: return profile.bestWave >= 10;
    case 4: return profile.prestige > 0;
    case 5: return Object.values(profile.mastery || {}).reduce((sum, row) => sum + (Number(row.specials) || 0), 0) >= 50;
    case 6: return awards.length > 0;
    case 7: return history.some(row => row.bosses > 0) || awards.some(key => key.endsWith('.Breaker of crowns'));
    case 8: return history.some(row => row.questComplete) || awards.some(key => key.endsWith('.Signal keeper'));
    default: return false;
  }
}

export function galleryState(value, items = []) {
  return {
    stands: Array.from({length: 3}, (_, i) => {
      const style = value?.stands?.[i];
      return Number.isInteger(style) && style >= 0 && style < STAND_STYLES.length ? style : i === 0 ? 1 : 0;
    }),
    items: Array.from({length: 3}, (_, i) => {
      const id = value?.items?.[i];
      return typeof id === 'string' && items.some(item => item.id === id) ? id : '';
    }),
  };
}
