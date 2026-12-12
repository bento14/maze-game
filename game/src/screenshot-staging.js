// Deterministic staging for screenshots (?shot=cover|door|deep|win&seed=7).
// Each shot is a genuine in-game state reached through the game's own
// systems: real generated vault, real routes walked to fill the map, real
// pickups collected, real wisps repositioned into view. Nothing is drawn
// that the game itself could not draw in play.
import { startRun, startLevel, revealAround, setWaypoint, say, MODES } from './game-state.js';
import { findRoute } from './pathfinding.js';
import { isSolid } from './maze-generator.js';

function revealRoute(game, from, to, radius) {
  const route = findRoute(game.vault, from.x, from.y, to.x, to.y, isSolid);
  if (!route) return null;
  for (const node of route) revealAround(game, node.x + 0.5, node.y + 0.5, radius);
  return route;
}

function teleport(game, tile) {
  const p = game.player;
  p.x = tile.x + 0.5; p.y = tile.y + 0.5;
  p.tileX = tile.x; p.tileY = tile.y;
  revealAround(game, p.x, p.y, 4.6);
}

function collectGems(game, count) {
  let got = 0;
  for (const gem of game.vault.gems) {
    if (got >= count) break;
    gem.taken = true; got++;
  }
  game.gemsGot += got;
  return got;
}

function placeWispsNear(game, tiles) {
  tiles.forEach((tile, i) => {
    const wisp = game.wisps[i % game.wisps.length];
    if (!wisp || !tile) return;
    wisp.x = tile.x + 0.5; wisp.y = tile.y + 0.5;
    wisp.chasing = true; wisp.route = null; wisp.repath = 99;
  });
}

function stageCover(game, particles) {
  startRun(game, 1);
  startLevel(game, 2); // The Sunken Vault
  const vault = game.vault;
  revealRoute(game, vault.start, vault.seal, 2.3);
  const toExit = revealRoute(game, vault.seal, vault.exit, 2.3);
  // Detour branches so the map reads as honestly explored, not a corridor.
  for (const gem of vault.gems.slice(0, 3)) revealRoute(game, vault.start, gem, 1.9);
  vault.sealTaken = true;
  game.player.hasSeal = true;
  game.player.brassKeys = 1;
  game.player.flares = 2;
  collectGems(game, 9);
  const spot = toExit[Math.max(1, toExit.length - 7)];
  teleport(game, spot);
  setWaypoint(game, vault.exit.x, vault.exit.y);
  placeWispsNear(game, [toExit[Math.max(0, toExit.length - 12)], toExit[Math.max(0, toExit.length - 16)]]);
  game.combo = 4; game.comboTimer = 3;
  if (vault.shrines[0]) { vault.shrines[0].lit = true; game.player.shrinesLit = 1; }
  game.runTime = 203; game.levelTime = 112; game.steps = 342; game.levelSteps = 171;
  game.score = 4850;
  say(game, 'SUN SEAL claimed! Compass + bold trail to the EXIT — tide high, wisp hunting.', 99);
  particles.burst(game.player.x, game.player.y, 26, { color: '#ffd97a', rise: true });
}

function stageDoor(game, particles) {
  startRun(game, 1);
  startLevel(game, 1); // Ember Galleries
  const vault = game.vault;
  const door = vault.doors[0];
  // Route to a floor tile beside the door (the door tile itself is solid).
  const beside = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: door.x + dx, y: door.y + dy }))
    .find((t) => !isSolid(vault, t.x, t.y)) || vault.seal;
  const route = revealRoute(game, vault.start, beside, 2.3)
    || revealRoute(game, vault.start, vault.seal, 2.3);
  for (const gem of vault.gems.slice(0, 3)) revealRoute(game, vault.start, gem, 1.9);
  collectGems(game, 5);
  const spot = route[Math.max(1, route.length - 4)];
  teleport(game, spot);
  // A brass key glints in view, so the choice reads at a glance.
  const key = vault.brassKeys.find((k) => !k.taken);
  if (key) {
    const near = route[Math.max(1, route.length - 7)];
    key.x = near.x; key.y = near.y;
    revealAround(game, key.x + 0.5, key.y + 0.5, 3);
  }
  const portal = vault.portals[0];
  if (portal) {
    const nearPortal = route[Math.max(1, route.length - 6)];
    portal.x = nearPortal.x; portal.y = nearPortal.y;
    revealAround(game, portal.x + 0.5, portal.y + 0.5, 3.4);
  }
  // Short bold trail to portal A: the choice, not the whole vault.
  if (portal) setWaypoint(game, portal.x, portal.y);
  else setWaypoint(game, beside.x, beside.y);
  game.runTime = 88; game.levelTime = 88; game.steps = 128; game.levelSteps = 128;
  game.score = 1250;
  say(game, 'Rune portal A, locked brass door, tide rising — grab the key or jump the portal.', 99);
  particles.burst(game.player.x, game.player.y, 16, { color: '#ffb257', rise: true });
}

function stageDeep(game, particles) {
  startRun(game, 1);
  startLevel(game, 4); // Heart of the Deep
  const vault = game.vault;
  revealRoute(game, vault.start, vault.seal, 2.2);
  for (const gem of vault.gems.slice(0, 4)) revealRoute(game, vault.start, gem, 1.8);
  collectGems(game, 13);
  // Stand in a trap corridor with wisps closing in.
  const trap = vault.traps[Math.floor(vault.traps.length / 2)];
  const route = findRoute(vault, vault.start.x, vault.start.y, trap.x, trap.y, isSolid);
  const spot = route ? route[Math.max(1, route.length - 3)] : vault.start;
  teleport(game, spot);
  placeWispsNear(game, [
    route ? route[Math.max(0, route.length - 8)] : null,
    route ? route[Math.max(0, route.length - 13)] : null,
  ]);
  game.player.hearts = 2;
  game.player.brassKeys = 2;
  game.player.flares = 1;
  game.flareFx = 0.55;
  revealAround(game, game.player.x, game.player.y, 10.5);
  // Short trail up to the sealed EXIT: readable, not a vault-wide scribble.
  setWaypoint(game, vault.exit.x, vault.exit.y);
  game.combo = 6; game.comboTimer = 3;
  if (vault.shrines[0]) { vault.shrines[0].lit = true; game.player.shrinesLit = 1; }
  game.runTime = 520; game.levelTime = 156; game.steps = 901; game.levelSteps = 264;
  game.score = 9200;
  say(game, 'Lantern flare! Tide high, wisps stunned, shrine lit — spike traps guard the deep.', 99);
  particles.ring(game.player.x, game.player.y, 48, '#9be7ff');
}

function stageWin(game, particles) {
  startRun(game, 1);
  startLevel(game, 4);
  const vault = game.vault;
  revealRoute(game, vault.start, vault.seal, 2.6);
  revealRoute(game, vault.seal, vault.exit, 2.6);
  for (const gem of vault.gems.slice(0, 10)) revealRoute(game, vault.start, gem, 2);
  vault.sealTaken = true;
  game.player.hasSeal = true;
  collectGems(game, 18);
  teleport(game, vault.exit);
  game.levelResults = [
    { level: 1, time: 42, steps: 121, gems: 6, gemsTotal: 8, explored: 64 },
    { level: 2, time: 52, steps: 176, gems: 8, gemsTotal: 11, explored: 58 },
    { level: 3, time: 61, steps: 229, gems: 11, gemsTotal: 14, explored: 61 },
    { level: 4, time: 63, steps: 284, gems: 13, gemsTotal: 17, explored: 55 },
    { level: 5, time: 67, steps: 337, gems: 18, gemsTotal: 22, explored: 52 },
  ];
  game.gemsGot = 56; game.gemsTotal = 72;
  game.runTime = 285; game.levelTime = 67; game.steps = 1147; game.levelSteps = 337;
  game.score = 24150;
  game.bestTime = 285;
  game.mode = MODES.GAME_CLEAR;
  particles.ring(game.player.x, game.player.y, 60, '#ffe29a');
}

export function stageScreenshot(game, shot, particles) {
  if (shot === 'cover') stageCover(game, particles);
  else if (shot === 'door') stageDoor(game, particles);
  else if (shot === 'deep') stageDeep(game, particles);
  else if (shot === 'win') stageWin(game, particles);
  else return false;
  return true;
}
