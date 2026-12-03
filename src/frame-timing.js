// A 10 Hz display still advances the same amount of game time as a 60 Hz
// display. Short physics steps limit tunnelling and missed attack windows.
export function stepPlayingFrame(elapsed, tick, isPlaying) {
  if (!Number.isFinite(elapsed) || elapsed <= 0) return;
  const budget = Math.min(.20, elapsed);
  const count = Math.ceil(budget / .05);
  const dt = budget / count;
  for (let i = 0; i < count && isPlaying(); i++) tick(dt);
}
