// The state machine and rules of the run: menu -> playing -> paused ->
// level-clear -> ... -> vault-clear (or game-over). Movement, collisions,
// pickups, locked doors, spike traps, sentry wisps, dash stamina, lantern
// flares and the click-to-route waypoint all live here; renderers only draw.
import { generateVault, isSolid, TILE, LEVELS } from './maze-generator.js';
import { findRoute } from './pathfinding.js';
import { makeRng } from './seeded-rng.js';
import { tidePhase, wadingDepth } from './tide-system.js';
import { tryPortal } from './portal-pairs.js';

export const DIFFICULTIES = [
  { id: 'wanderer', label: 'WANDERER', hearts: 5, wispBonus: -1, wispSpeed: 0.78, flares: 4, scoreMul: 1,
    blurb: '5 hearts · slow wisps · 4 flares' },
  { id: 'delver', label: 'DELVER', hearts: 3, wispBonus: 0, wispSpeed: 1, flares: 3, scoreMul: 1.5,
    blurb: '3 hearts · true wisps · 3 flares · score x1.5' },
  { id: 'nightmare', label: 'NIGHTMARE', hearts: 2, wispBonus: 1, wispSpeed: 1.28, flares: 2, scoreMul: 2.5,
    blurb: '2 hearts · fast wisps · 2 flares · score x2.5' },
];

export const MODES = { MENU: 'menu', PLAYING: 'playing', PAUSED: 'paused', LEVEL_CLEAR: 'level-clear', GAME_CLEAR: 'game-clear', GAME_OVER: 'game-over' };

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createGame(seed) {
  return {
    seed, mode: MODES.MENU, difficultyIndex: 1,
    levelIndex: 0, vault: null, player: null, wisps: [],
    runTime: 0, levelTime: 0, steps: 0, levelSteps: 0,
    score: 0, gemsGot: 0, gemsTotal: 0, combo: 0, comboTimer: 0,
    waypoint: null, message: '', messageTimer: 0,
    shake: 0, flareFx: 0, clock: 0, bestTime: null,
    levelResults: [], menuVault: null, rng: makeRng(`${seed}:run`),
  };
}

export function difficultyOf(game) { return DIFFICULTIES[game.difficultyIndex]; }

export function startRun(game, difficultyIndex) {
  game.difficultyIndex = difficultyIndex;
  game.runTime = 0; game.steps = 0; game.score = 0;
  game.gemsGot = 0; game.gemsTotal = 0; game.levelResults = [];
  game.combo = 0;
  startLevel(game, 0);
}

export function startLevel(game, levelIndex) {
  const diff = difficultyOf(game);
  game.levelIndex = levelIndex;
  game.vault = generateVault(levelIndex, game.seed, diff);
  game.gemsTotal += game.vault.gems.length;
  game.levelTime = 0; game.levelSteps = 0; game.waypoint = null;
  game.player = {
    x: game.vault.start.x + 0.5, y: game.vault.start.y + 0.5,
    tileX: game.vault.start.x, tileY: game.vault.start.y,
    facing: 1, walkPhase: 0, moving: false,
    hearts: game.levelIndex === 0 ? diff.hearts : Math.min(diff.hearts, (game.player?.hearts ?? diff.hearts) + 1),
    maxHearts: diff.hearts,
    stamina: 1, flares: diff.flares, brassKeys: 0, hasSeal: false,
    invuln: 0, dashing: false, slowTimer: 0, stepSound: 0, portalCooldown: 0, shrinesLit: 0, wading: 0,
  };
  game.wisps = game.vault.wispSpawns.map((s, i) => ({
    x: s.x + 0.5, y: s.y + 0.5, route: null, routeAt: 0,
    repath: i * 0.13, stun: 0, phase: i * 1.7, chasing: false,
    homeX: s.x, homeY: s.y,
  }));
  game.mode = MODES.PLAYING;
  revealAround(game, game.player.x, game.player.y, 4.6);
  say(game, `Level ${levelIndex + 1}: ${LEVELS[levelIndex].name} (${LEVELS[levelIndex].feature}) — Sun Seal, then EXIT. Par ${formatTime(LEVELS[levelIndex].par)}.`, 4.5);
}

export function say(game, text, seconds = 3) {
  game.message = text;
  game.messageTimer = seconds;
}

export function revealAround(game, cx, cy, radius) {
  const vault = game.vault;
  const r = Math.ceil(radius);
  for (let y = Math.floor(cy) - r; y <= Math.floor(cy) + r; y++) {
    for (let x = Math.floor(cx) - r; x <= Math.floor(cx) + r; x++) {
      if (x < 0 || y < 0 || x >= vault.width || y >= vault.height) continue;
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= radius) {
        vault.explored[y * vault.width + x] = 1;
      }
    }
  }
}

export function exploredPercent(game) {
  const vault = game.vault;
  let seen = 0, floors = 0;
  for (let i = 0; i < vault.tiles.length; i++) {
    if (vault.tiles[i] !== TILE.WALL) { floors++; if (vault.explored[i]) seen++; }
  }
  return floors ? Math.round((seen / floors) * 100) : 0;
}

export function setWaypoint(game, tileX, tileY) {
  const p = game.player;
  if (isSolid(game.vault, tileX, tileY)) { say(game, 'That way is stone. Click a corridor to route a trail.', 2.2); return false; }
  const route = findRoute(game.vault, Math.floor(p.x), Math.floor(p.y), tileX, tileY, isSolid);
  if (!route) { say(game, 'No open route there — a locked brass door bars the way.', 2.6); return false; }
  game.waypoint = { x: tileX, y: tileY, route };
  say(game, `Trail marked: ${route.length - 1} steps to the waypoint.`, 2.2);
  return true;
}

function circleHitsWall(game, x, y, radius) {
  const vault = game.vault;
  for (let ty = Math.floor(y - radius); ty <= Math.floor(y + radius); ty++) {
    for (let tx = Math.floor(x - radius); tx <= Math.floor(x + radius); tx++) {
      if (!isSolid(vault, tx, ty)) continue;
      const nearX = Math.max(tx, Math.min(x, tx + 1));
      const nearY = Math.max(ty, Math.min(y, ty + 1));
      if (Math.hypot(x - nearX, y - nearY) < radius) return { tx, ty };
    }
  }
  return null;
}

function tryOpenDoorNear(game, audio, particles) {
  const p = game.player;
  for (const door of game.vault.doors) {
    if (door.open) continue;
    const d = Math.hypot(door.x + 0.5 - p.x, door.y + 0.5 - p.y);
    if (d > 1.05) continue;
    if (p.brassKeys > 0) {
      p.brassKeys--; door.open = true;
      game.score += Math.round(150 * difficultyOf(game).scoreMul);
      say(game, 'Brass key turns. The shortcut is yours. +150', 3);
      audio.door();
      particles.burst(door.x + 0.5, door.y + 0.5, 26, { color: '#ffcf6e', speed: 2.4 });
      if (game.waypoint) setWaypoint(game, game.waypoint.x, game.waypoint.y);
    } else if (game.messageTimer <= 0) {
      say(game, 'Locked brass door. A brass key opens it — or find the long way round.', 2.6);
      audio.locked();
    }
  }
}

function hurtPlayer(game, audio, particles, cause, penaltySeconds) {
  const p = game.player;
  if (p.invuln > 0 || game.mode !== MODES.PLAYING) return;
  p.hearts--; p.invuln = 1.6; game.shake = 0.45; game.combo = 0;
  game.runTime += penaltySeconds; game.levelTime += penaltySeconds;
  say(game, `${cause} -1 heart, +${penaltySeconds}s on the clock.`, 3);
  audio.hurt();
  particles.burst(p.x, p.y, 30, { color: '#ff5d73', speed: 3 });
  if (p.hearts <= 0) {
    game.mode = MODES.GAME_OVER;
    audio.gameOver();
  }
}

function collectPickups(game, audio, particles) {
  const p = game.player, vault = game.vault;
  const near = (item) => !item.taken && Math.hypot(item.x + 0.5 - p.x, item.y + 0.5 - p.y) < 0.62;
  for (const gem of vault.gems) {
    if (!near(gem)) continue;
    gem.taken = true; game.gemsGot++;
    game.combo = game.comboTimer > 0 ? game.combo + 1 : 1;
    game.comboTimer = 4;
    const points = Math.round((100 + (game.combo - 1) * 25) * difficultyOf(game).scoreMul);
    game.score += points;
    say(game, `Gem +${points}${game.combo > 1 ? `  (combo x${game.combo})` : ''}`, 1.8);
    audio.gem(game.combo);
    particles.burst(gem.x + 0.5, gem.y + 0.5, 18, { color: ['#57e6ff', '#ff7ad9', '#ffe257'][gem.hue], rise: true });
  }
  for (const key of vault.brassKeys) {
    if (!near(key)) continue;
    key.taken = true; p.brassKeys++;
    say(game, 'Brass key! It opens one locked door.', 3);
    audio.key();
    particles.burst(key.x + 0.5, key.y + 0.5, 22, { color: '#ffcf6e' });
  }
  if (!vault.sealTaken && Math.hypot(vault.seal.x + 0.5 - p.x, vault.seal.y + 0.5 - p.y) < 0.7) {
    vault.sealTaken = true; p.hasSeal = true;
    game.score += Math.round(500 * difficultyOf(game).scoreMul);
    say(game, 'SUN SEAL claimed! The EXIT portal is unsealed — follow the beacon.', 4.5);
    audio.seal();
    particles.ring(vault.seal.x + 0.5, vault.seal.y + 0.5, 42, '#ffd257');
    revealAround(game, vault.exit.x + 0.5, vault.exit.y + 0.5, 3.2);
  }
  for (const heart of vault.hearts) {
    if (!near(heart)) continue;
    heart.taken = true;
    p.hearts = Math.min(p.maxHearts, p.hearts + 1);
    say(game, 'Heart restored.', 2.4);
    audio.heart();
    particles.burst(heart.x + 0.5, heart.y + 0.5, 20, { color: '#ff5d73', rise: true });
  }
  for (const flare of vault.flarePickups) {
    if (!near(flare)) continue;
    flare.taken = true; p.flares++;
    say(game, 'Lantern flare +1. Press SPACE to reveal the map and stun wisps.', 3);
    audio.key();
    particles.burst(flare.x + 0.5, flare.y + 0.5, 20, { color: '#9be7ff' });
  }
  for (const shrine of vault.shrines) {
    if (shrine.lit || Math.hypot(shrine.x + 0.5 - p.x, shrine.y + 0.5 - p.y) >= 0.72) continue;
    shrine.lit = true;
    p.shrinesLit++;
    p.hearts = Math.min(p.maxHearts, p.hearts + 1);
    p.stamina = 1;
    game.score += Math.round(250 * difficultyOf(game).scoreMul);
    revealAround(game, shrine.x + 0.5, shrine.y + 0.5, 6.5);
    say(game, 'Lantern shrine lit! +1 heart, stamina full, map revealed. +250', 3.4);
    audio.shrine();
    particles.ring(shrine.x + 0.5, shrine.y + 0.5, 52, '#ffd97a');
  }
}

function updateWisps(game, dt, audio, particles) {
  const p = game.player, diff = difficultyOf(game);
  for (const wisp of game.wisps) {
    wisp.phase += dt * 3;
    if (wisp.stun > 0) { wisp.stun -= dt; continue; }
    const distToPlayer = Math.hypot(p.x - wisp.x, p.y - wisp.y);
    wisp.chasing = distToPlayer < 7.5;
    wisp.repath -= dt;
    if (wisp.repath <= 0 || !wisp.route || wisp.routeAt >= wisp.route.length) {
      wisp.repath = 0.45;
      let target;
      if (wisp.chasing) target = { x: Math.floor(p.x), y: Math.floor(p.y) };
      else {
        // Patrol: drift to a random corridor near home, so corridors the
        // player must reuse are never guaranteed safe.
        const vault = game.vault;
        target = { x: wisp.homeX, y: wisp.homeY };
        for (let tries = 0; tries < 24; tries++) {
          const tx = wisp.homeX + game.rng.int(-9, 9);
          const ty = wisp.homeY + game.rng.int(-7, 7);
          if (!isSolid(vault, tx, ty)) { target = { x: tx, y: ty }; break; }
        }
      }
      const route = findRoute(game.vault, Math.floor(wisp.x), Math.floor(wisp.y), target.x, target.y, isSolid);
      if (route && route.length > 1) { wisp.route = route; wisp.routeAt = 1; }
    }
    if (wisp.route && wisp.routeAt < wisp.route.length) {
      const node = wisp.route[wisp.routeAt];
      const tx = node.x + 0.5, ty = node.y + 0.5;
      const dx = tx - wisp.x, dy = ty - wisp.y;
      const d = Math.hypot(dx, dy);
      const speed = (wisp.chasing ? 2.55 : 1.7) * diff.wispSpeed * (1 + game.levelIndex * 0.06);
      if (d < 0.08) wisp.routeAt++;
      else { wisp.x += (dx / d) * speed * dt; wisp.y += (dy / d) * speed * dt; }
      if (Math.random() < 0.35) particles.trail(wisp.x, wisp.y, wisp.chasing ? '#ff8fa3' : '#9be7ff');
    }
    if (distToPlayer < 0.62) {
      hurtPlayer(game, audio, particles, 'A sentry wisp catches you!', 5);
      const dx = p.x - wisp.x, dy = p.y - wisp.y, d = Math.hypot(dx, dy) || 1;
      const nx = p.x + (dx / d) * 1.1, ny = p.y + (dy / d) * 1.1;
      if (!circleHitsWall(game, nx, p.y, 0.32)) p.x = nx;
      if (!circleHitsWall(game, p.x, ny, 0.32)) p.y = ny;
      wisp.stun = 1.2;
    }
  }
}

function checkExit(game, audio, particles) {
  const p = game.player, exit = game.vault.exit;
  if (Math.hypot(exit.x + 0.5 - p.x, exit.y + 0.5 - p.y) > 0.62) return;
  if (!p.hasSeal) {
    if (game.messageTimer <= 0) {
      say(game, 'The EXIT is sealed. Bring the Sun Seal — it glows gold on your map once seen.', 3);
      audio.locked();
    }
    return;
  }
  const par = game.vault.spec.par;
  const timeBonus = Math.max(0, Math.round((par - game.levelTime) * 10));
  const gemBonus = game.vault.gems.filter((g) => g.taken).length * 25;
  game.score += Math.round((1000 + timeBonus + gemBonus) * difficultyOf(game).scoreMul);
  game.levelResults.push({
    level: game.levelIndex + 1, time: game.levelTime, steps: game.levelSteps,
    gems: game.vault.gems.filter((g) => g.taken).length, gemsTotal: game.vault.gems.length,
    explored: exploredPercent(game),
  });
  particles.ring(exit.x + 0.5, exit.y + 0.5, 70, '#ffe29a');
  particles.burst(p.x, p.y, 60, { color: '#57e6c9', rise: true, speed: 3.4 });
  if (game.levelIndex >= LEVELS.length - 1) {
    game.mode = MODES.GAME_CLEAR;
    if (game.bestTime === null || game.runTime < game.bestTime) game.bestTime = game.runTime;
    audio.clear();
  } else {
    game.mode = MODES.LEVEL_CLEAR;
    audio.clear();
  }
}

export function fireFlare(game, audio, particles) {
  const p = game.player;
  if (p.flares <= 0) { say(game, 'No flares left. Find a blue flare cache in the maze.', 2.6); audio.locked(); return; }
  p.flares--;
  game.flareFx = 0.9;
  revealAround(game, p.x, p.y, 10.5);
  let stunned = 0;
  for (const wisp of game.wisps) {
    if (Math.hypot(wisp.x - p.x, wisp.y - p.y) < 8) { wisp.stun = Math.max(wisp.stun, 3); stunned++; }
  }
  say(game, `Lantern flare! Map revealed${stunned ? `, ${stunned} wisp${stunned > 1 ? 's' : ''} stunned` : ''}.`, 3);
  audio.flare();
  particles.ring(p.x, p.y, 64, '#9be7ff');
}

export function updateGame(game, dt, input, audio, particles) {
  game.clock += dt;
  if (game.messageTimer > 0) game.messageTimer -= dt;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 1.6);
  if (game.flareFx > 0) game.flareFx = Math.max(0, game.flareFx - dt);
  particles.update(dt);
  // Screenshot staging freezes the run clock and hazards so a staged state
  // is exactly the state photographed; animation still breathes.
  if (game.frozen) return;
  if (game.mode !== MODES.PLAYING) return;

  game.runTime += dt;
  game.levelTime += dt;
  if (game.comboTimer > 0) { game.comboTimer -= dt; if (game.comboTimer <= 0) game.combo = 0; }

  const p = game.player;
  if (p.invuln > 0) p.invuln -= dt;
  if (p.slowTimer > 0) p.slowTimer -= dt;
  if (p.portalCooldown > 0) p.portalCooldown -= dt;
  p.wading = wadingDepth(game);
  if (p.wading > 0.6 && game.messageTimer <= 0) say(game, 'Wading the tide — slow going. Shell-marked corridors flood first.', 2.4);

  const move = input.moveVector();
  p.moving = move.x !== 0 || move.y !== 0;
  const wantDash = input.held('dash') && p.moving && p.stamina > 0.02;
  if (wantDash && !p.dashing) audio.dash();
  p.dashing = wantDash;
  if (p.dashing) p.stamina = Math.max(0, p.stamina - dt * 0.42);
  else p.stamina = Math.min(1, p.stamina + dt * 0.3);

  let speed = p.dashing ? 8.4 : 4.7;
  if (p.slowTimer > 0) speed *= 0.45;
  if (p.wading > 0) { speed *= 1 - 0.42 * p.wading; p.stamina = Math.max(0, p.stamina - dt * 0.18 * p.wading); }
  const radius = 0.32;
  const nx = p.x + move.x * speed * dt;
  if (!circleHitsWall(game, nx, p.y, radius)) p.x = nx;
  const ny = p.y + move.y * speed * dt;
  if (!circleHitsWall(game, p.x, ny, radius)) p.y = ny;
  if (move.x !== 0) p.facing = Math.sign(move.x);
  if (p.moving) {
    p.walkPhase += dt * (p.dashing ? 16 : 10);
    p.stepSound -= dt;
    if (p.stepSound <= 0) { p.stepSound = p.dashing ? 0.16 : 0.27; audio.step(); }
    if (p.dashing && Math.random() < 0.7) particles.trail(p.x, p.y, '#ffd97a');
  }

  const tileX = Math.floor(p.x), tileY = Math.floor(p.y);
  if (tileX !== p.tileX || tileY !== p.tileY) {
    p.tileX = tileX; p.tileY = tileY;
    game.steps++; game.levelSteps++;
    revealAround(game, p.x, p.y, 4.6);
    if (game.waypoint && tileX === game.waypoint.x && tileY === game.waypoint.y) {
      say(game, 'Waypoint reached.', 2);
      game.waypoint = null;
      particles.burst(p.x, p.y, 16, { color: '#57e6c9' });
    } else if (game.waypoint) {
      const route = findRoute(game.vault, tileX, tileY, game.waypoint.x, game.waypoint.y, isSolid);
      if (route) game.waypoint.route = route;
    }
  }

  for (const trap of game.vault.traps) {
    if (trap.sprung > 0) trap.sprung -= dt;
    if (trap.x === tileX && trap.y === tileY && trap.sprung <= 0) {
      trap.sprung = 2.4;
      p.slowTimer = 1.1;
      audio.trap();
      particles.burst(p.x, p.y, 14, { color: '#c9d4e3', speed: 2 });
      hurtPlayer(game, audio, particles, 'Spike trap! The wrong turn bites.', 3);
    }
  }

  tryOpenDoorNear(game, audio, particles);
  collectPickups(game, audio, particles);
  if (tryPortal(game, audio, particles, say)) revealAround(game, p.x, p.y, 4.6);
  updateWisps(game, dt, audio, particles);
  if (game.mode === MODES.PLAYING) checkExit(game, audio, particles);
}

export { tidePhase };
export function starRating(game) {
  const gemShare = game.gemsTotal ? game.gemsGot / game.gemsTotal : 0;
  let stars = 1;
  if (game.runTime < 420 && gemShare > 0.35) stars = 2;
  if (game.runTime < 300 && gemShare > 0.6 && difficultyOf(game).id !== 'wanderer') stars = 3;
  return stars;
}
