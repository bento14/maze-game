// Full-stage screens drawn over the living maze: title menu with difficulty
// cards, pause, level-clear tally, game-over, and the final vault-clear
// screen with the whole run counted out — time, steps, gems, score, stars.
import { DIFFICULTIES, formatTime, starRating, exploredPercent } from './game-state.js';
import { LEVELS } from './maze-generator.js';

export const DIFFICULTY_CARDS = DIFFICULTIES.map((_, i) => ({
  x: 240 + i * 272, y: 468, w: 256, h: 104, index: i,
}));
export const START_BUTTON = { x: 490, y: 596, w: 300, h: 58 };

function dimStage(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(5,10,18,${alpha})`;
  ctx.fillRect(0, 0, 1280, 800);
}

function centered(ctx, text, y, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, 640, y);
}

function card(ctx, x, y, w, h, fill, stroke, lineWidth = 2) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.stroke();
}

export function drawMenu(ctx, game) {
  dimStage(ctx, 0.58);
  centered(ctx, '✦ ☀ ✦', 150, '44px system-ui, sans-serif', '#ffd97a');
  centered(ctx, 'LANTERN OF THE', 216, 'bold 58px Georgia, serif', '#fff0b3');
  centered(ctx, 'SUNKEN VAULT', 282, 'bold 76px Georgia, serif', '#ffd257');
  centered(ctx, 'Five flooded vaults. Rune portals, a rising tide, lantern shrines —', 326, '600 20px system-ui, sans-serif', '#eaf6ff');
  centered(ctx, 'a compass to the Sun Seal, a map that fills as you explore, wisps that punish wrong turns.', 354, '600 20px system-ui, sans-serif', '#eaf6ff');
  centered(ctx, 'WASD/Arrows move · SHIFT dash · SPACE flare · Click = route trail · Portals A/B jump', 392, 'bold 16px system-ui, sans-serif', '#9be7ff');
  centered(ctx, 'CHOOSE YOUR DESCENT  (keys 1 · 2 · 3)', 440, 'bold 15px system-ui, sans-serif', '#8fb6cc');

  for (const rect of DIFFICULTY_CARDS) {
    const diff = DIFFICULTIES[rect.index];
    const selected = game.difficultyIndex === rect.index;
    card(ctx, rect.x, rect.y, rect.w, rect.h,
      selected ? 'rgba(20,88,74,0.95)' : 'rgba(13,24,38,0.92)',
      selected ? '#57e6c9' : '#2b4a63', selected ? 3.4 : 2);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = selected ? '#ffffff' : '#c7dcee';
    ctx.textAlign = 'center';
    ctx.fillText(`${rect.index + 1} · ${diff.label}`, rect.x + rect.w / 2, rect.y + 40);
    ctx.font = '600 14.5px system-ui, sans-serif';
    ctx.fillStyle = '#9fc6da';
    ctx.textAlign = 'center';
    const words = diff.blurb.split(' · ');
    ctx.fillText(words.slice(0, 2).join(' · '), rect.x + rect.w / 2, rect.y + 68);
    ctx.fillText(words.slice(2).join(' · '), rect.x + rect.w / 2, rect.y + 90);
  }

  const b = START_BUTTON;
  const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  grad.addColorStop(0, '#2fae8f'); grad.addColorStop(1, '#14584a');
  card(ctx, b.x, b.y, b.w, b.h, grad, '#57e6c9', 3);
  centered(ctx, '▶  ENTER THE VAULT', b.y + 39, 'bold 25px system-ui, sans-serif', '#ffffff');
  centered(ctx, 'Find the Sun Seal ☀ → unseal the EXIT → descend. Gems, keys and flares reward the detour.', 700, '600 16px system-ui, sans-serif', '#c7dcee');
  centered(ctx, LEVELS.map((l, i) => `${i + 1}. ${l.name}`).join('   ·   '), 736, '600 14.5px system-ui, sans-serif', '#8fb6cc');
}

export function drawPaused(ctx, game) {
  dimStage(ctx, 0.55);
  card(ctx, 440, 262, 400, 276, 'rgba(10,20,32,0.96)', '#2b4a63', 2.4);
  centered(ctx, '❚❚ PAUSED', 340, 'bold 44px Georgia, serif', '#fff0b3');
  centered(ctx, `Level ${game.levelIndex + 1} · ${game.vault.spec.name}`, 382, '600 18px system-ui, sans-serif', '#c7dcee');
  centered(ctx, `Time ${formatTime(game.runTime)} · Steps ${game.steps} · Score ${game.score.toLocaleString('en-US')}`, 416, 'bold 18px system-ui, sans-serif', '#ffffff');
  centered(ctx, 'P / Esc — resume', 462, '600 17px system-ui, sans-serif', '#9be7ff');
  centered(ctx, 'R — restart level      M — mute', 492, '600 17px system-ui, sans-serif', '#9be7ff');
}

export function drawLevelClear(ctx, game) {
  dimStage(ctx, 0.5);
  const result = game.levelResults[game.levelResults.length - 1];
  card(ctx, 390, 196, 500, 408, 'rgba(10,20,32,0.96)', '#57e6c9', 2.6);
  centered(ctx, '✦ LEVEL CLEAR ✦', 268, 'bold 46px Georgia, serif', '#57e6c9');
  centered(ctx, `${LEVELS[result.level - 1].name} — seal claimed, exit reached`, 306, '600 17px system-ui, sans-serif', '#c7dcee');
  const rows = [
    ['Level time', formatTime(result.time)],
    ['Steps', String(result.steps)],
    ['◆ Gems', `${result.gems} / ${result.gemsTotal}`],
    ['Map explored', `${result.explored}%`],
    ['★ Score', game.score.toLocaleString('en-US')],
  ];
  rows.forEach(([label, value], i) => {
    const y = 356 + i * 40;
    ctx.textAlign = 'left';
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillStyle = '#8fb6cc';
    ctx.fillText(label, 470, y);
    ctx.textAlign = 'right';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(value, 810, y);
  });
  centered(ctx, `ENTER / Click — descend to Level ${game.levelIndex + 2}: ${LEVELS[game.levelIndex + 1].name}`, 574, 'bold 17px system-ui, sans-serif', '#ffd97a');
}

export function drawGameOver(ctx, game) {
  dimStage(ctx, 0.66);
  card(ctx, 390, 216, 500, 368, 'rgba(26,10,18,0.96)', '#ff5d73', 2.6);
  centered(ctx, 'THE LANTERN DIES', 292, 'bold 42px Georgia, serif', '#ff8fa3');
  centered(ctx, `The vault keeps you at Level ${game.levelIndex + 1}: ${game.vault.spec.name}.`, 334, '600 17px system-ui, sans-serif', '#e8c7d0');
  centered(ctx, `Survived ${formatTime(game.runTime)} · ${game.steps} steps · ${game.gemsGot} gems`, 386, 'bold 20px system-ui, sans-serif', '#ffffff');
  centered(ctx, `Score ${game.score.toLocaleString('en-US')} · Map explored ${exploredPercent(game)}%`, 424, 'bold 20px system-ui, sans-serif', '#ffd97a');
  centered(ctx, 'ENTER / Click — try the vault again', 492, 'bold 18px system-ui, sans-serif', '#9be7ff');
  centered(ctx, 'Tip: SPACE flare stuns wisps and reveals the map.', 528, '600 15.5px system-ui, sans-serif', '#8fb6cc');
}

export function drawGameClear(ctx, game) {
  dimStage(ctx, 0.52);
  card(ctx, 330, 92, 620, 616, 'rgba(10,24,30,0.97)', '#ffd257', 3);
  centered(ctx, '☀ THE VAULT IS OPEN ☀', 168, 'bold 46px Georgia, serif', '#ffd257');
  centered(ctx, 'All five Sun Seals claimed. The deep gives up its light.', 204, '600 18px system-ui, sans-serif', '#eaf6ff');
  const stars = starRating(game);
  centered(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), 262, '52px system-ui, sans-serif', '#ffd257');
  const rows = [
    ['Total time', formatTime(game.runTime)],
    ['Total steps', String(game.steps)],
    ['◆ Gems gathered', `${game.gemsGot} / ${game.gemsTotal}`],
    ['★ Final score', game.score.toLocaleString('en-US')],
    ['Best time', game.bestTime ? formatTime(game.bestTime) : '—'],
  ];
  rows.forEach(([label, value], i) => {
    const y = 312 + i * 40;
    ctx.textAlign = 'left';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillStyle = '#8fb6cc';
    ctx.fillText(label, 420, y);
    ctx.textAlign = 'right';
    ctx.font = 'bold 23px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(value, 860, y);
  });
  ctx.strokeStyle = '#2b4a63'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(420, 524); ctx.lineTo(860, 524); ctx.stroke();
  game.levelResults.forEach((r, i) => {
    centered(ctx,
      `L${r.level} ${LEVELS[r.level - 1].name} — ${formatTime(r.time)} · ${r.steps} steps · ${r.gems}/${r.gemsTotal} gems · map ${r.explored}%`,
      552 + i * 26, '600 15.5px system-ui, sans-serif', '#c7dcee');
  });
  if (game.levelResults.length === 0) {
    centered(ctx, 'A staged triumph — play a full run to fill this ledger.', 562, '600 16px system-ui, sans-serif', '#c7dcee');
  }
  centered(ctx, 'ENTER / Click — descend again', 690, 'bold 18px system-ui, sans-serif', '#57e6c9');
}
