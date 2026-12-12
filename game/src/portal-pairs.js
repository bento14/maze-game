// Rune portal pairs: matching lettered rings (A<->A, B<->B) set far apart
// in the vault. Stepping into one throws you to its twin — a route tool
// that can save a run or drop you beside a wisp, so it changes how you
// plan the maze, not just how fast you walk it. A short cooldown stops
// the pair from bouncing you straight back.
export function portalAt(vault, tileX, tileY) {
  return vault.portals.find((portal) => portal.x === tileX && portal.y === tileY) || null;
}

export function tryPortal(game, audio, particles, say) {
  const p = game.player;
  if (p.portalCooldown > 0) return false;
  const here = portalAt(game.vault, Math.floor(p.x), Math.floor(p.y));
  if (!here) return false;
  const twin = game.vault.portals.find((portal) => portal !== here && portal.pair === here.pair);
  if (!twin) return false;
  particles.ring(p.x, p.y, 40, here.color);
  p.x = twin.x + 0.5;
  p.y = twin.y + 0.5;
  p.tileX = twin.x;
  p.tileY = twin.y;
  p.portalCooldown = 2.2;
  game.score += 75;
  particles.ring(p.x, p.y, 48, twin.color);
  particles.burst(p.x, p.y, 30, { color: twin.color, rise: true, speed: 2.6 });
  audio.portal();
  say(game, `Rune portal ${here.pair}! Thrown across the vault. +75`, 2.6);
  return true;
}
