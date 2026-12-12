// The counted run, always on screen: top bar (level, timer, steps, score),
// right rail (the fog-of-war map that fills as you explore, objective,
// hearts, gems, keys, seal, flares, dash stamina, controls legend) and a
// message ticker along the bottom that narrates every cost and reward.
import { TOP_BAR, SIDE, MAP_BOX, BOTTOM_BAR } from './layout.js';
import { TILE } from './maze-generator.js';
import { formatTime, exploredPercent, difficultyOf } from './game-state.js';
import { tidePhase } from './tide-system.js';
import { objectiveCompass } from './objective-compass.js';

function panel(ctx, x, y, w, h, fill = 'rgba(13,24,38,0.92)', stroke = '#2b4a63') {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.stroke();
}

function statBlock(ctx, x, y, label, value, color = '#ffffff', valueSize = 30) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8fb6cc';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = color;
  ctx.font = `bold ${valueSize}px system-ui, sans-serif`;
  ctx.fillText(value, x, y + valueSize + 2);
}

export function drawTopBar(ctx, game, muted) {
  panel(ctx, TOP_BAR.x + 12, 10, TOP_BAR.w - 24, 72, 'rgba(10,20,32,0.95)', '#2b4a63');
  const pal = game.vault.spec.palette;
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.glow;
  ctx.font = 'bold 25px Georgia, serif';
  ctx.fillText('Lantern of the Sunken Vault', 32, 44);
  ctx.fillStyle = '#8fb6cc';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`LEVEL ${game.levelIndex + 1} / 5 · ${game.vault.spec.name.toUpperCase()} · ${game.vault.spec.feature.toUpperCase()} · PAR ${formatTime(game.vault.spec.par)}`, 33, 67);

  statBlock(ctx, 560, 30, 'TIME', formatTime(game.runTime), '#ffffff', 32);
  statBlock(ctx, 700, 30, 'STEPS', String(game.steps), '#ffffff', 32);
  statBlock(ctx, 842, 30, '★ SCORE', game.score.toLocaleString('en-US'), '#ffd97a', 32);
  statBlock(ctx, 1030, 30, 'LEVEL TIME', formatTime(game.levelTime), '#9be7ff', 32);
  ctx.fillStyle = '#8fb6cc';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(game.bestTime ? `BEST ${formatTime(game.bestTime)}` : 'BEST —', 1244, 36);
  ctx.fillText(muted ? 'SOUND OFF · M' : 'SOUND ON · M', 1244, 58);
}

export function drawMinimap(ctx, game) {
  const vault = game.vault;
  const pal = vault.spec.palette;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('VAULT MAP', MAP_BOX.x, MAP_BOX.y - 14);
  ctx.textAlign = 'right';
  ctx.fillStyle = pal.accent;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`${exploredPercent(game)}% explored`, MAP_BOX.x + MAP_BOX.w, MAP_BOX.y - 14);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fb6cc';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('fills in as you explore — dark is unknown', MAP_BOX.x, MAP_BOX.y + MAP_BOX.h + 18);

  panel(ctx, MAP_BOX.x - 6, MAP_BOX.y - 6, MAP_BOX.w + 12, MAP_BOX.h + 12, '#08111c', '#2b4a63');
  const cell = Math.min(MAP_BOX.w / vault.width, MAP_BOX.h / vault.height);
  const ox = MAP_BOX.x + (MAP_BOX.w - cell * vault.width) / 2;
  const oy = MAP_BOX.y + (MAP_BOX.h - cell * vault.height) / 2;
  for (let y = 0; y < vault.height; y++) {
    for (let x = 0; x < vault.width; x++) {
      const i = y * vault.width + x;
      const seen = vault.explored[i];
      if (!seen) {
        ctx.fillStyle = (x + y) % 2 ? '#0b1521' : '#0d1826';
      } else if (vault.tiles[i] === TILE.WALL) ctx.fillStyle = pal.wall;
      else if (vault.tiles[i] === TILE.DOOR) ctx.fillStyle = '#ffcf6e';
      else ctx.fillStyle = '#cfe8f5';
      ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  const dot = (tx, ty, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (tx + 0.5) * cell, oy + (ty + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const seenAt = (tx, ty) => vault.explored[ty * vault.width + tx];
  for (const gem of vault.gems) if (!gem.taken && seenAt(gem.x, gem.y)) dot(gem.x, gem.y, '#ff7ad9', 2.6);
  for (const key of vault.brassKeys) if (!key.taken && seenAt(key.x, key.y)) dot(key.x, key.y, '#ffb257', 3.4);
  if (!vault.sealTaken && seenAt(vault.seal.x, vault.seal.y)) {
    dot(vault.seal.x, vault.seal.y, '#ffd257', 5);
    ctx.strokeStyle = '#fff0b3'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(ox + (vault.seal.x + 0.5) * cell, oy + (vault.seal.y + 0.5) * cell, 7.5, 0, Math.PI * 2); ctx.stroke();
  }
  // The exit is marked once seen, and always once the seal is yours.
  if (seenAt(vault.exit.x, vault.exit.y) || game.player.hasSeal) {
    const ex = ox + (vault.exit.x + 0.5) * cell, ey = oy + (vault.exit.y + 0.5) * cell;
    ctx.fillStyle = '#57e6c9';
    ctx.beginPath();
    ctx.moveTo(ex, ey - 8); ctx.lineTo(ex + 7, ey); ctx.lineTo(ex, ey + 8); ctx.lineTo(ex - 7, ey);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#eafff8'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#57e6c9';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', ex, ey - 12);
  }
  for (const portal of vault.portals) if (seenAt(portal.x, portal.y)) dot(portal.x, portal.y, portal.color, 4.4);
  for (const shrine of vault.shrines) if (seenAt(shrine.x, shrine.y)) dot(shrine.x, shrine.y, shrine.lit ? '#ffd97a' : '#ffffff', 3.8);
  for (const wisp of game.wisps) {
    if (seenAt(Math.floor(wisp.x), Math.floor(wisp.y))) dot(Math.floor(wisp.x), Math.floor(wisp.y), '#ff5d73', 3.6);
  }
  if (game.waypoint) dot(game.waypoint.x, game.waypoint.y, '#57e6c9', 4);
  // Player: white core, green ring, gentle pulse.
  const px = ox + game.player.x * cell, py = oy + game.player.y * cell;
  ctx.strokeStyle = '#57e6c9'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(px, py, 6 + Math.sin(game.clock * 5) * 1.4, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill();
}

export function drawSideRail(ctx, game) {
  panel(ctx, SIDE.x, SIDE.y, SIDE.w, SIDE.h);
  drawMinimap(ctx, game);
  const p = game.player;
  const vault = game.vault;
  let y = MAP_BOX.y + MAP_BOX.h + 48;

  // Objective, always explicit.
  ctx.fillStyle = p.hasSeal ? 'rgba(11,95,76,0.85)' : 'rgba(107,77,0,0.8)';
  ctx.beginPath(); ctx.roundRect(SIDE.x + 16, y - 24, SIDE.w - 32, 46, 10); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(p.hasSeal ? '☀ SEAL HELD — REACH THE EXIT!' : '☀ FIND THE SUN SEAL, THEN EXIT', SIDE.x + SIDE.w / 2, y + 4);
  y += 50;

  // Compass dial + tide meter: where the objective is, and when the
  // low corridors flood. Both counted, both always on screen.
  const compass = objectiveCompass(game);
  const dialX = SIDE.x + 40, dialY = y + 22;
  ctx.fillStyle = '#08111c';
  ctx.beginPath(); ctx.arc(dialX, dialY, 27, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = compass.color; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.save();
  ctx.translate(dialX, dialY);
  ctx.rotate(compass.angle);
  ctx.fillStyle = compass.color;
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-8, -8); ctx.lineTo(-2, 0); ctx.lineTo(-8, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fb6cc';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('COMPASS', SIDE.x + 78, y + 2);
  ctx.fillStyle = compass.color;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(`${compass.label} · ${compass.steps ?? '—'} steps`, SIDE.x + 78, y + 24);
  const tide = tidePhase(game);
  ctx.fillStyle = '#8fb6cc';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(`${tide.label} · ${Math.ceil(tide.until)}s`, SIDE.x + 78, y + 44);
  ctx.fillStyle = '#16283a';
  ctx.beginPath(); ctx.roundRect(SIDE.x + 78, y + 50, SIDE.w - 96, 9, 4); ctx.fill();
  ctx.fillStyle = tide.id === 'warning' || tide.id === 'high' ? '#2e9be8' : '#57c8ff';
  if (tide.fill > 0.02) {
    ctx.beginPath(); ctx.roundRect(SIDE.x + 78, y + 50, (SIDE.w - 96) * tide.fill, 9, 4); ctx.fill();
  }
  y += 96;

  // Hearts.
  ctx.textAlign = 'left';
  ctx.font = '22px system-ui, sans-serif';
  let hearts = '';
  for (let i = 0; i < p.maxHearts; i++) hearts += i < p.hearts ? '❤️' : '🖤';
  ctx.fillText(hearts, SIDE.x + 18, y);
  ctx.fillStyle = '#8fb6cc';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('HEARTS', SIDE.x + 18, y - 26);
  const gemsHere = vault.gems.filter((g) => g.taken).length;
  statBlock(ctx, SIDE.x + 176, y - 26, '◆ GEMS', `${gemsHere}/${vault.gems.length}`, '#ff9ae2', 24);
  y += 30;
  statBlock(ctx, SIDE.x + 18, y - 20, 'BRASS KEYS', String(p.brassKeys), '#ffcf6e', 24);
  statBlock(ctx, SIDE.x + 130, y - 20, '☀ SUN SEAL', p.hasSeal ? 'HELD' : '—', p.hasSeal ? '#ffd257' : '#8fb6cc', 24);
  statBlock(ctx, SIDE.x + 248, y - 20, '✦ FLARES', String(p.flares), '#9be7ff', 24);
  y += 28;

  // Dash stamina.
  ctx.fillStyle = '#8fb6cc';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('DASH STAMINA  (hold SHIFT)', SIDE.x + 18, y);
  ctx.fillStyle = '#16283a';
  ctx.beginPath(); ctx.roundRect(SIDE.x + 18, y + 7, SIDE.w - 36, 14, 7); ctx.fill();
  const stamGrad = ctx.createLinearGradient(SIDE.x + 18, 0, SIDE.x + SIDE.w - 18, 0);
  stamGrad.addColorStop(0, '#57e6c9'); stamGrad.addColorStop(1, '#ffd97a');
  ctx.fillStyle = stamGrad;
  if (p.stamina > 0.01) {
    ctx.beginPath(); ctx.roundRect(SIDE.x + 18, y + 7, (SIDE.w - 36) * p.stamina, 14, 7); ctx.fill();
  }
  y += 32;
  ctx.fillStyle = '#8fb6cc';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`COMBO ${game.combo > 1 ? 'x' + game.combo : '—'}   ·   SHRINES LIT ${p.shrinesLit}/${vault.shrines.length}   ·   PAR ${formatTime(vault.spec.par)}`, SIDE.x + 18, y);
  y += 20;

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('CONTROLS', SIDE.x + 18, y);
  ctx.fillStyle = '#c7dcee';
  ctx.font = '13.5px system-ui, sans-serif';
  const lines = [
    'WASD/Arrows move · SHIFT dash · SPACE flare',
    'Click corridor — route trail · portals A/B jump',
    'P pause · R restart · M mute · shrine = heal',
  ];
  lines.forEach((line, i) => ctx.fillText(line, SIDE.x + 18, y + 22 + i * 20));
}

export function drawMessageBar(ctx, game) {
  panel(ctx, BOTTOM_BAR.x, BOTTOM_BAR.y, BOTTOM_BAR.w, BOTTOM_BAR.h, 'rgba(10,20,32,0.95)', '#2b4a63');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('✦', BOTTOM_BAR.x + 18, BOTTOM_BAR.y + 31);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 17px system-ui, sans-serif';
  const text = game.messageTimer > 0 && game.message
    ? game.message
    : 'Explore: the map fills as you go. Wrong turns cost time, hearts, and score.';
  ctx.fillText(text, BOTTOM_BAR.x + 42, BOTTOM_BAR.y + 31);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8fb6cc';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`SEED ${game.seed}`, BOTTOM_BAR.x + BOTTOM_BAR.w - 18, BOTTOM_BAR.y + 31);
}
