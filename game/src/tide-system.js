// The rising tide: every vault floods on a clock. Low corridors (marked
// with pale shells) fill with water in a warning -> rising -> high ->
// receding cycle, so the safe route changes while you run it. Wading a
// flooded corridor slows you and drains dash stamina; the HUD tide meter
// and the blue wash on the floor make the timing readable at a glance.
export const TIDE_CYCLE_SECONDS = 26;

export function tidePhase(game) {
  const t = (game.levelTime + game.levelIndex * 5) % TIDE_CYCLE_SECONDS;
  if (t < 13) return { id: 'low', label: 'TIDE LOW', fill: 0, until: 13 - t };
  if (t < 16) return { id: 'warning', label: 'TIDE RISING!', fill: (t - 13) / 3, until: 16 - t };
  if (t < 22) return { id: 'high', label: 'TIDE HIGH — WADE SLOW', fill: 1, until: 22 - t };
  return { id: 'receding', label: 'TIDE RECEDING', fill: 1 - (t - 22) / 4, until: TIDE_CYCLE_SECONDS - t };
}

export function isFloodTile(vault, tileX, tileY) {
  return vault.floodSet.has(`${tileX},${tileY}`);
}

export function wadingDepth(game) {
  const p = game.player;
  if (!isFloodTile(game.vault, Math.floor(p.x), Math.floor(p.y))) return 0;
  return tidePhase(game).fill;
}
