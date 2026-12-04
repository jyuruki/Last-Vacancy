// The first four venues rotate through their original uniforms. The three
// expansion venues draw a library body for every ordinary spawn.
const casts = {
  Motel: [0, 0, 14], Ferry: [1, 14, 12], Mall: [2, 26, 10], Nature: [3, 36, 8],
  Inbetween: [4, 0, 15], Vertigo: [5, 0, 15], TerminalZero: [6, 0, 15]
};

export function localBody(venue, slot) {
  const district = casts[venue][0];
  return slot < 10 ? 32 + 10 * district + slot : 128 + 5 * district + slot - 10;
}

export class ResidentRoster {
  constructor(random = Math.random) {
    this.random = random;
    this.bag = [];
    this.venue = null;
    this.previous = -1;
  }

  draw(venue, allowLibraryMix = true) {
    if (!casts[venue]) return 0;
    const [district, first, count] = casts[venue];
    if (this.venue !== venue) {
      this.venue = venue;
      this.previous = -1;
      this.bag.length = 0;
    }
    if (!this.bag.length) {
      this.bag = Array.from({length: count}, (_, i) => i);
      for (let i = count - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
      if (this.bag[count - 1] === this.previous)
        [this.bag[0], this.bag[count - 1]] = [this.bag[count - 1], this.bag[0]];
    }
    this.previous = this.bag.pop();
    if (district >= 4) return localBody(venue, this.previous);
    if (allowLibraryMix && this.random() < .38) return localBody(venue, Math.floor(this.random() * 15));
    return 180 + first + this.previous;
  }
}
