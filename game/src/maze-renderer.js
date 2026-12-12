// Draws the living maze: beveled stone walls with moss and cracks, tiled
// floors, flickering torches, gems, keys, doors, spike traps, the sealed
// EXIT portal with its beacon, sentry wisps, the hooded lantern-bearer,
// the dotted waypoint trail, and lantern darkness at the edges.
import { TILE, tileAt } from './maze-generator.js';
import { VIEW, cameraFor } from './layout.js';
import { tileHash } from './seeded-rng.js';
import { tidePhase, isFloodTile } from './tide-system.js';
import { objectiveCompass } from './objective-compass.js';

const GEM_COLORS = ['#57e6ff', '#ff7ad9', '#ffe257'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawWallTile(ctx, vault, tx, ty, sx, sy, t, pal) {
  const v = tileHash(tx, ty, vault.levelIndex * 17 + 3);
  ctx.fillStyle = pal.wallDark;
  ctx.fillRect(sx, sy, t, t);
  ctx.fillStyle = pal.wall;
  ctx.fillRect(sx + 1, sy + 3, t - 2, t - 4);
  // Beveled top face catches the lantern light.
  ctx.fillStyle = pal.wallTop;
  ctx.fillRect(sx + 1, sy + 1, t - 2, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(sx + 1, sy + 1, t - 2, 2);
  // Brick seams, offset per row.
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sx + 2, sy + t * 0.52); ctx.lineTo(sx + t - 2, sy + t * 0.52);
  const seam = sx + ((ty % 2) ? t * 0.32 : t * 0.66);
  ctx.moveTo(seam, sy + 8); ctx.lineTo(seam, sy + t * 0.52);
  ctx.moveTo(sx + t - (seam - sx), sy + t * 0.52); ctx.lineTo(sx + t - (seam - sx), sy + t - 2);
  ctx.stroke();
  if (v > 0.72) { // moss / mineral flecks
    ctx.fillStyle = pal.accent;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(sx + 8 + v * 22, sy + 14 + v * 16, 2.6, 0, Math.PI * 2);
    ctx.arc(sx + 26 - v * 10, sy + 30 - v * 8, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (v < 0.18) { // crack
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.moveTo(sx + 10 + v * 60, sy + 9);
    ctx.lineTo(sx + 16 + v * 60, sy + 20);
    ctx.lineTo(sx + 12 + v * 60, sy + 31);
    ctx.stroke();
  }
}

function drawFloorTile(ctx, vault, tx, ty, sx, sy, t, pal) {
  // Bright worn stone: the corridor itself is the lightest thing on
  // screen, walls the darkest, so the maze reads at thumbnail size.
  ctx.fillStyle = pal.wallDark;
  ctx.fillRect(sx, sy, t, t);
  ctx.fillStyle = (tx + ty) % 2 === 0 ? pal.floorA : pal.floorB;
  roundRect(ctx, sx + 1, sy + 1, t - 2, t - 2, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(sx + 4, sy + 3, t - 8, 2);
  const v = tileHash(tx, ty, 91);
  if (v > 0.9) { // worn rune circle in the stone
    ctx.strokeStyle = pal.accent;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sx + t / 2, sy + t / 2, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (v < 0.12) {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(sx + 6 + v * 120, sy + 24, 7, 3);
  }
}

function glowCircle(ctx, x, y, r, color, alpha) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawExitPortal(ctx, game, sx, sy, t, clock) {
  const p = game.player;
  const cx = sx + t / 2, cy = sy + t / 2;
  const open = p && p.hasSeal;
  // Beacon: a column of light so the way out is findable across the vault.
  const beam = ctx.createLinearGradient(0, sy - 150, 0, sy + t);
  beam.addColorStop(0, 'rgba(87,230,201,0)');
  beam.addColorStop(1, open ? 'rgba(87,230,201,0.5)' : 'rgba(255,210,87,0.4)');
  ctx.fillStyle = beam;
  ctx.fillRect(cx - 13, sy - 150, 26, 150 + t);
  glowCircle(ctx, cx, cy, 64 + Math.sin(clock * 3) * 8, open ? '#57e6c9' : '#ffd257', 0.55);
  // Stone arch with a swirling portal.
  ctx.fillStyle = '#101c26';
  roundRect(ctx, sx + 3, sy - 6, t - 6, t + 8, 14); ctx.fill();
  ctx.strokeStyle = open ? '#57e6c9' : '#ffd257';
  ctx.lineWidth = 3;
  roundRect(ctx, sx + 3, sy - 6, t - 6, t + 8, 14); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = open ? 'rgba(87,230,201,0.8)' : 'rgba(255,210,87,0.75)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 12 - i * 3.4, 16 - i * 4, 0, clock * (1.4 + i * 0.5), clock * (1.4 + i * 0.5) + Math.PI * 1.45);
    ctx.stroke();
  }
  if (!open) { // chains across a sealed portal
    ctx.strokeStyle = '#d7e3ee'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx + 5, sy + 6); ctx.lineTo(sx + t - 5, sy + t - 2);
    ctx.moveTo(sx + t - 5, sy + 6); ctx.lineTo(sx + 5, sy + t - 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd257';
    roundRect(ctx, cx - 8, cy - 7, 16, 14, 3); ctx.fill();
    ctx.fillStyle = '#5a3d00';
    ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  // Label pill: EXIT, readable at thumbnail size.
  ctx.font = 'bold 15px system-ui, sans-serif';
  const label = open ? 'EXIT ▸ OPEN' : 'EXIT · SEALED';
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = open ? '#0b5f4c' : '#6b4d00';
  roundRect(ctx, cx - w / 2, sy - 34, w, 22, 11); ctx.fill();
  ctx.strokeStyle = open ? '#57e6c9' : '#ffd257'; ctx.lineWidth = 1.6;
  roundRect(ctx, cx - w / 2, sy - 34, w, 22, 11); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, sy - 22);
}

function drawDoor(ctx, door, sx, sy, t) {
  if (door.open) {
    ctx.fillStyle = 'rgba(255,207,110,0.16)';
    ctx.fillRect(sx + 3, sy + 3, t - 6, t - 6);
    ctx.strokeStyle = 'rgba(255,207,110,0.5)';
    ctx.strokeRect(sx + 3.5, sy + 3.5, t - 7, t - 7);
    return;
  }
  ctx.fillStyle = '#5a3a1c';
  ctx.fillRect(sx + 2, sy + 1, t - 4, t - 2);
  ctx.fillStyle = '#7a5226';
  for (let i = 0; i < 3; i++) ctx.fillRect(sx + 5 + i * 11, sy + 3, 8, t - 6);
  ctx.strokeStyle = '#2c1a08'; ctx.lineWidth = 2;
  ctx.strokeRect(sx + 2, sy + 1, t - 4, t - 2);
  ctx.fillStyle = '#3d3d46';
  ctx.fillRect(sx + 2, sy + 9, t - 4, 5);
  ctx.fillRect(sx + 2, sy + t - 14, t - 4, 5);
  // Brass lock plate.
  ctx.fillStyle = '#ffcf6e';
  ctx.beginPath(); ctx.arc(sx + t / 2, sy + t / 2, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a3d00';
  ctx.beginPath(); ctx.arc(sx + t / 2, sy + t / 2 - 2, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(sx + t / 2 - 1.6, sy + t / 2, 3.2, 6);
}

function drawGem(ctx, gem, sx, sy, t, clock) {
  const bob = Math.sin(clock * 3.2 + gem.x * 1.3 + gem.y) * 3;
  const cx = sx + t / 2, cy = sy + t / 2 + bob;
  glowCircle(ctx, cx, cy, 24, GEM_COLORS[gem.hue], 0.5);
  ctx.fillStyle = GEM_COLORS[gem.hue];
  ctx.beginPath();
  ctx.moveTo(cx, cy - 11); ctx.lineTo(cx + 8, cy - 2); ctx.lineTo(cx, cy + 12); ctx.lineTo(cx - 8, cy - 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 11); ctx.lineTo(cx + 8, cy - 2); ctx.lineTo(cx, cy - 2);
  ctx.closePath(); ctx.fill();
}

function drawKey(ctx, sx, sy, t, clock, color = '#ffcf6e', scale = 1) {
  const bob = Math.sin(clock * 2.6 + sx * 0.05) * 2.5;
  const cx = sx + t / 2, cy = sy + t / 2 + bob;
  glowCircle(ctx, cx, cy, 26 * scale, color, 0.5);
  ctx.strokeStyle = color; ctx.lineWidth = 4.4 * scale; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx - 7 * scale, cy, 7 * scale, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy); ctx.lineTo(cx + 14 * scale, cy);
  ctx.moveTo(cx + 9 * scale, cy); ctx.lineTo(cx + 9 * scale, cy + 7 * scale);
  ctx.moveTo(cx + 14 * scale, cy); ctx.lineTo(cx + 14 * scale, cy + 8 * scale);
  ctx.stroke();
}

function drawSeal(ctx, sx, sy, t, clock) {
  const cx = sx + t / 2, cy = sy + t / 2 + Math.sin(clock * 2.4) * 3;
  glowCircle(ctx, cx, cy, 52, '#ffd257', 0.65);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(clock * 0.7);
  ctx.fillStyle = '#ffd257';
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -19); ctx.lineTo(4.5, -9); ctx.lineTo(-4.5, -9);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#fff0b3';
  ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b97e00';
  ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('SUN SEAL', cx, sy - 8);
}

function drawTrap(ctx, trap, sx, sy, t, clock) {
  const up = trap.sprung > 0 ? 1 : 0.35 + Math.sin(clock * 2 + trap.x) * 0.08;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, sx + 5, sy + t - 12, t - 10, 8, 3); ctx.fill();
  ctx.fillStyle = trap.sprung > 0 ? '#ff8fa3' : '#c9d4e3';
  for (let i = 0; i < 4; i++) {
    const bx = sx + 8 + i * 8;
    ctx.beginPath();
    ctx.moveTo(bx - 3.4, sy + t - 8);
    ctx.lineTo(bx, sy + t - 8 - 17 * up);
    ctx.lineTo(bx + 3.4, sy + t - 8);
    ctx.closePath(); ctx.fill();
  }
}

function drawWisp(ctx, wisp, sx, sy, clock) {
  const bob = Math.sin(wisp.phase) * 3;
  const color = wisp.stun > 0 ? '#8fa3b8' : wisp.chasing ? '#ff5d73' : '#57c8ff';
  glowCircle(ctx, sx, sy + bob, 40, color, 0.6);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(sx, sy + bob, 13, Math.PI, 0);
  ctx.quadraticCurveTo(sx + 13, sy + 12 + bob, sx + 7, sy + 8 + bob + Math.sin(clock * 9) * 2.4);
  ctx.quadraticCurveTo(sx, sy + 15 + bob, sx - 7, sy + 8 + bob - Math.sin(clock * 9) * 2.4);
  ctx.quadraticCurveTo(sx - 13, sy + 12 + bob, sx - 13, sy + bob);
  ctx.fill();
  ctx.fillStyle = '#0b1420';
  if (wisp.stun > 0) {
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('✕ ✕', sx, sy + bob - 1);
  } else {
    ctx.beginPath();
    ctx.arc(sx - 5, sy - 3 + bob, 2.8, 0, Math.PI * 2);
    ctx.arc(sx + 5, sy - 3 + bob, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0b1420'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy + 4 + bob, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }
}

function drawPlayer(ctx, game, sx, sy, clock) {
  const p = game.player;
  if (p.invuln > 0 && Math.floor(clock * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(clock * 2.2) * 1.2;
  // Shadow + lantern pool.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 15, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak.
  const cloak = ctx.createLinearGradient(sx, sy - 18, sx, sy + 16);
  cloak.addColorStop(0, '#2fae8f');
  cloak.addColorStop(1, '#14584a');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(sx, sy - 19 - bob);
  ctx.quadraticCurveTo(sx + 14, sy - 8 - bob, sx + 12, sy + 14);
  ctx.quadraticCurveTo(sx, sy + 18, sx - 12, sy + 14);
  ctx.quadraticCurveTo(sx - 14, sy - 8 - bob, sx, sy - 19 - bob);
  ctx.fill();
  ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx - 11, sy + 12); ctx.quadraticCurveTo(sx, sy + 16, sx + 11, sy + 12);
  ctx.stroke();
  // Hood + face.
  ctx.fillStyle = '#1d7a64';
  ctx.beginPath(); ctx.arc(sx, sy - 12 - bob, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.arc(sx + p.facing * 1.6, sy - 11 - bob, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#20303a';
  ctx.beginPath();
  ctx.arc(sx + p.facing * 1.6 - 2.6, sy - 12 - bob, 1.5, 0, Math.PI * 2);
  ctx.arc(sx + p.facing * 1.6 + 2.6, sy - 12 - bob, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b97e5a'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(sx + p.facing * 1.6, sy - 8.4 - bob, 2.6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // Lantern in the leading hand.
  const lx = sx + p.facing * 15, ly = sy + 2 - bob + Math.sin(clock * 3) * 1.6;
  glowCircle(ctx, lx, ly, 34, '#ffd97a', 0.75);
  ctx.strokeStyle = '#5a3d00'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(sx + p.facing * 9, sy - 2 - bob); ctx.lineTo(lx, ly - 8); ctx.stroke();
  ctx.fillStyle = '#3a2a10';
  roundRect(ctx, lx - 6, ly - 8, 12, 16, 3); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  roundRect(ctx, lx - 3.6, ly - 5, 7.2, 10, 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawPortal(ctx, portal, sx, sy, t, clock) {
  const cx = sx + t / 2, cy = sy + t / 2;
  glowCircle(ctx, cx, cy, 46, portal.color, 0.55);
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = portal.color;
    ctx.globalAlpha = 0.95 - i * 0.25;
    ctx.lineWidth = 3.4 - i * 0.7;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 16 - i * 4.5, 12 - i * 3.2, clock * (0.9 + i * 0.4) * (i % 2 ? -1 : 1), 0, Math.PI * 1.55);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = portal.color;
  ctx.beginPath(); ctx.arc(cx, cy - 19, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(portal.pair, cx, cy - 18.5);
}

function drawShrine(ctx, shrine, sx, sy, t, clock) {
  const cx = sx + t / 2, cy = sy + t / 2;
  if (shrine.lit) glowCircle(ctx, cx, cy, 54, '#ffd97a', 0.6);
  ctx.fillStyle = '#3a3f4a';
  roundRect(ctx, cx - 11, cy + 8, 22, 7, 2); ctx.fill();
  ctx.fillRect(cx - 3, cy - 4, 6, 13);
  ctx.fillStyle = shrine.lit ? '#ffd97a' : '#8fa3b8';
  roundRect(ctx, cx - 10, cy - 21, 20, 18, 5); ctx.fill();
  ctx.fillStyle = shrine.lit ? '#fff3c4' : '#5d6b7a';
  const flicker = shrine.lit ? Math.sin(clock * 9 + shrine.x) * 1.4 : 0;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 12, 5.4, 7.6 + flicker, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = shrine.lit ? '#ffe9a8' : '#c7dcee';
  ctx.fillText(shrine.lit ? 'SHRINE LIT' : 'SHRINE', cx, sy - 4);
}

function drawFloodWash(ctx, game, x0, x1, y0, y1, toScreenX, toScreenY, t) {
  const tide = tidePhase(game);
  for (const tile of game.vault.floodTiles) {
    if (tile.x < x0 || tile.x > x1 || tile.y < y0 || tile.y > y1) continue;
    const sx = toScreenX(tile.x), sy = toScreenY(tile.y);
    // Pale shell marker: this corridor floods first, even at low tide.
    ctx.strokeStyle = 'rgba(30,90,140,0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(sx + t - 9, sy + 9, 4.6, Math.PI * 0.15, Math.PI * 1.15);
    ctx.stroke();
    if (tide.fill <= 0.02) continue;
    const depth = t * 0.6 * tide.fill;
    ctx.fillStyle = `rgba(24,110,190,${0.26 + tide.fill * 0.26})`;
    roundRect(ctx, sx + 2, sy + t - 2 - depth, t - 4, depth, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(190,235,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const waveY = sy + t - 2 - depth;
    for (let wx = 0; wx <= t - 6; wx += 6) {
      const wy = waveY + Math.sin(game.clock * 5 + tile.x * 2 + wx * 0.35) * 1.8;
      if (wx === 0) ctx.moveTo(sx + 3 + wx, wy); else ctx.lineTo(sx + 3 + wx, wy);
    }
    ctx.stroke();
  }
}

function drawObjectiveArrow(ctx, game, toScreenX, toScreenY) {
  const compass = objectiveCompass(game);
  const px = toScreenX(game.player.x), py = toScreenY(game.player.y);
  const dist = Math.hypot(compass.x + 0.5 - game.player.x, compass.y + 0.5 - game.player.y);
  if (dist < 3.2) return; // target already on screen and labelled
  const ax = px + Math.cos(compass.angle) * 58;
  const ay = py + Math.sin(compass.angle) * 58;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(compass.angle);
  ctx.fillStyle = compass.color;
  ctx.strokeStyle = 'rgba(6,13,22,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(17, 0); ctx.lineTo(-9, -10); ctx.lineTo(-3, 0); ctx.lineTo(-9, 10);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = compass.color;
  ctx.strokeStyle = 'rgba(6,13,22,0.9)';
  ctx.lineWidth = 3.4;
  const label = `${compass.label} ${compass.steps ?? '—'} steps`;
  ctx.strokeText(label, ax, ay - 18);
  ctx.fillText(label, ax, ay - 18);
}

export function drawMaze(ctx, game, particles) {
  const vault = game.vault;
  const pal = vault.spec.palette;
  const t = VIEW.tile;
  const { camX, camY } = cameraFor(game);
  const toScreenX = (wx) => VIEW.x + (wx - camX) * t;
  const toScreenY = (wy) => VIEW.y + (wy - camY) * t;

  ctx.save();
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 14);
  ctx.clip();
  ctx.fillStyle = '#0a121c';
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);

  const x0 = Math.max(0, Math.floor(camX)), x1 = Math.min(vault.width - 1, Math.ceil(camX + VIEW.w / t));
  const y0 = Math.max(0, Math.floor(camY)), y1 = Math.min(vault.height - 1, Math.ceil(camY + VIEW.h / t));
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const sx = toScreenX(tx), sy = toScreenY(ty);
      const tile = tileAt(vault, tx, ty);
      if (tile === TILE.WALL) drawWallTile(ctx, vault, tx, ty, sx, sy, t, pal);
      else drawFloorTile(ctx, vault, tx, ty, sx, sy, t, pal);
    }
  }
  // Entrance marker.
  const startSx = toScreenX(vault.start.x), startSy = toScreenY(vault.start.y);
  ctx.strokeStyle = 'rgba(159,231,255,0.7)'; ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(startSx + 4.5, startSy + 4.5, t - 9, t - 9);
  ctx.setLineDash([]);

  for (const trap of vault.traps) {
    if (trap.x >= x0 && trap.x <= x1 && trap.y >= y0 && trap.y <= y1) {
      drawTrap(ctx, trap, toScreenX(trap.x), toScreenY(trap.y), t, game.clock);
    }
  }
  drawFloodWash(ctx, game, x0, x1, y0, y1, toScreenX, toScreenY, t);
  for (const portal of vault.portals) drawPortal(ctx, portal, toScreenX(portal.x), toScreenY(portal.y), t, game.clock);
  for (const shrine of vault.shrines) drawShrine(ctx, shrine, toScreenX(shrine.x), toScreenY(shrine.y), t, game.clock);
  for (const door of vault.doors) drawDoor(ctx, door, toScreenX(door.x), toScreenY(door.y), t);
  for (const gem of vault.gems) if (!gem.taken) drawGem(ctx, gem, toScreenX(gem.x), toScreenY(gem.y), t, game.clock);
  for (const key of vault.brassKeys) if (!key.taken) drawKey(ctx, toScreenX(key.x), toScreenY(key.y), t, game.clock);
  for (const heart of vault.hearts) {
    if (heart.taken) continue;
    const cx = toScreenX(heart.x) + t / 2, cy = toScreenY(heart.y) + t / 2 + Math.sin(game.clock * 3) * 2.5;
    glowCircle(ctx, cx, cy, 26, '#ff5d73', 0.5);
    ctx.fillStyle = '#ff5d73';
    ctx.beginPath();
    ctx.moveTo(cx, cy + 11);
    ctx.bezierCurveTo(cx - 16, cy - 2, cx - 8, cy - 13, cx, cy - 5);
    ctx.bezierCurveTo(cx + 8, cy - 13, cx + 16, cy - 2, cx, cy + 11);
    ctx.fill();
  }
  for (const flare of vault.flarePickups) {
    if (flare.taken) continue;
    const cx = toScreenX(flare.x) + t / 2, cy = toScreenY(flare.y) + t / 2;
    glowCircle(ctx, cx, cy, 28, '#9be7ff', 0.55);
    ctx.fillStyle = '#dff4ff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 13); ctx.lineTo(cx + 4, cy - 4); ctx.lineTo(cx + 13, cy);
    ctx.lineTo(cx + 4, cy + 4); ctx.lineTo(cx, cy + 13); ctx.lineTo(cx - 4, cy + 4);
    ctx.lineTo(cx - 13, cy); ctx.lineTo(cx - 4, cy - 4);
    ctx.closePath(); ctx.fill();
  }
  if (!vault.sealTaken) drawSeal(ctx, toScreenX(vault.seal.x), toScreenY(vault.seal.y), t, game.clock);
  drawExitPortal(ctx, game, toScreenX(vault.exit.x), toScreenY(vault.exit.y), t, game.clock);

  // Torches on wall faces, flames flickering.
  for (const torch of vault.torches) {
    if (torch.x < x0 || torch.x > x1 || torch.y < y0 || torch.y > y1) continue;
    const cx = toScreenX(torch.x) + t / 2, cy = toScreenY(torch.y) + t / 2;
    const flicker = 0.85 + Math.sin(game.clock * 11 + torch.x * 3.1 + torch.y) * 0.15;
    glowCircle(ctx, cx, cy, 52 * flicker, '#ffb257', 0.4);
    ctx.fillStyle = '#5a3a1c';
    ctx.fillRect(cx - 2, cy + 2, 4, 11);
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 3, 5.5 * flicker, 9 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 1, 2.8, 5 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Waypoint trail: dotted route the click asked for.
  if (game.waypoint && game.waypoint.route.length > 1) {
    ctx.strokeStyle = 'rgba(6,90,76,0.85)';
    ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    game.waypoint.route.forEach((node, i) => {
      const cx = toScreenX(node.x) + t / 2, cy = toScreenY(node.y) + t / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.strokeStyle = '#19d3ae';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = '#eafff8';
    game.waypoint.route.forEach((node, i) => {
      if (i === 0) return;
      const cx = toScreenX(node.x) + t / 2, cy = toScreenY(node.y) + t / 2;
      const pulse = 2.6 + Math.sin(game.clock * 6 - i * 0.7) * 0.9;
      ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(cx, cy, pulse, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    const wx = toScreenX(game.waypoint.x) + t / 2, wy = toScreenY(game.waypoint.y) + t / 2;
    ctx.strokeStyle = '#57e6c9'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(wx, wy, 13 + Math.sin(game.clock * 5) * 2.5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#57e6c9';
    ctx.beginPath();
    ctx.moveTo(wx, wy - 20); ctx.lineTo(wx + 13, wy - 15); ctx.lineTo(wx, wy - 10);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(wx - 1.4, wy - 20, 2.8, 20);
  }

  for (const wisp of game.wisps) drawWisp(ctx, wisp, toScreenX(wisp.x), toScreenY(wisp.y), game.clock);
  // Hero locator ring: the player never gets lost in the stonework.
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(toScreenX(game.player.x), toScreenY(game.player.y) + 15, 17, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  drawPlayer(ctx, game, toScreenX(game.player.x), toScreenY(game.player.y), game.clock);
  drawObjectiveArrow(ctx, game, toScreenX, toScreenY);
  particles.draw(ctx, camX - VIEW.x / t, camY - VIEW.y / t, t);

  // Lantern darkness: bright heart, deep edges. A flare washes it back.
  const px = toScreenX(game.player.x), py = toScreenY(game.player.y);
  const inner = 300 + game.flareFx * 420;
  const dark = ctx.createRadialGradient(px, py, inner * 0.45, px, py, inner + 330);
  dark.addColorStop(0, 'rgba(4,8,16,0)');
  dark.addColorStop(1, `rgba(4,8,16,${0.3 - game.flareFx * 0.2})`);
  ctx.fillStyle = dark;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  if (game.flareFx > 0) {
    glowCircle(ctx, px, py, 460 * game.flareFx + 80, '#9be7ff', 0.35 * game.flareFx);
  }
  ctx.restore();

  ctx.strokeStyle = pal.wallTop; ctx.lineWidth = 2.4;
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 14); ctx.stroke();
}
