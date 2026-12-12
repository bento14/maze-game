// Objective compass: always points at the thing worth finding — the Sun
// Seal until you hold it, then the EXIT — with the true corridor distance
// in steps (BFS through open doors), not a crow-flies guess. The HUD dial
// and the edge arrow on the maze read from this one source.
import { findRoute } from './pathfinding.js';
import { isSolid } from './maze-generator.js';

export function objectiveTarget(game) {
  const vault = game.vault;
  return game.player.hasSeal
    ? { x: vault.exit.x, y: vault.exit.y, label: 'EXIT', color: '#57e6c9' }
    : { x: vault.seal.x, y: vault.seal.y, label: 'SUN SEAL', color: '#ffd257' };
}

export function objectiveCompass(game) {
  const target = objectiveTarget(game);
  const p = game.player;
  const route = findRoute(game.vault, Math.floor(p.x), Math.floor(p.y), target.x, target.y, isSolid);
  return {
    ...target,
    angle: Math.atan2(target.y + 0.5 - p.y, target.x + 0.5 - p.x),
    steps: route ? route.length - 1 : null,
    route,
  };
}
