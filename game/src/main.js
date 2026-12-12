// Boot and the fixed-timestep loop: input actions in, state machine
// updates at a steady 120 Hz, renderers draw every animation frame.
// Menu, playing, paused, level-clear, game-clear and game-over are modes
// of one machine; this file wires them to keys, clicks and sound.
import { createGame, startRun, startLevel, updateGame, fireFlare, setWaypoint, revealAround, MODES } from './game-state.js';
import { createInput } from './input-actions.js';
import { createAudio } from './audio-synth.js';
import { createParticles } from './particles.js';
import { drawMaze } from './maze-renderer.js';
import { drawTopBar, drawSideRail, drawMessageBar } from './hud-renderer.js';
import { drawMenu, drawPaused, drawLevelClear, drawGameOver, drawGameClear, DIFFICULTY_CARDS, START_BUTTON } from './screens-renderer.js';
import { stageScreenshot } from './screenshot-staging.js';
import { screenToTile } from './layout.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = params.get('seed') || String(Math.floor(Math.random() * 900000) + 100000);

const game = createGame(seed);
const audio = createAudio();
const particles = createParticles();

// A living vault behind the title screen, partly explored, so the menu
// already shows the maze, the map and the lantern at work.
startRun(game, 1);
startLevel(game, 2);
revealAround(game, game.vault.seal.x + 0.5, game.vault.seal.y + 0.5, 5);
revealAround(game, game.vault.exit.x + 0.5, game.vault.exit.y + 0.5, 5);
game.mode = MODES.MENU;
game.message = '';
game.messageTimer = 0;

const shot = params.get('shot');
if (shot && stageScreenshot(game, shot, particles)) game.frozen = true;

function restartLevel() {
  const taken = game.vault.gems.filter((g) => g.taken).length;
  game.gemsGot = Math.max(0, game.gemsGot - taken);
  game.gemsTotal = Math.max(0, game.gemsTotal - game.vault.gems.length);
  const hearts = game.player.maxHearts;
  startLevel(game, game.levelIndex);
  game.player.hearts = hearts;
}

function handlePressed(action) {
  audio.unlock();
  if (action === 'mute') { audio.toggleMute(); return; }
  if (game.mode === MODES.MENU) {
    if (action === 'choice1') game.difficultyIndex = 0;
    else if (action === 'choice2') game.difficultyIndex = 1;
    else if (action === 'choice3') game.difficultyIndex = 2;
    else if (action === 'confirm') { startRun(game, game.difficultyIndex); audio.startDrone(); }
  } else if (game.mode === MODES.PLAYING) {
    if (action === 'pause') game.mode = MODES.PAUSED;
    else if (action === 'flare') fireFlare(game, audio, particles);
    else if (action === 'restart') restartLevel();
  } else if (game.mode === MODES.PAUSED) {
    if (action === 'pause' || action === 'confirm') game.mode = MODES.PLAYING;
    else if (action === 'restart') restartLevel();
  } else if (game.mode === MODES.LEVEL_CLEAR) {
    if (action === 'confirm') startLevel(game, game.levelIndex + 1);
  } else if (game.mode === MODES.GAME_CLEAR || game.mode === MODES.GAME_OVER) {
    if (action === 'confirm') { startRun(game, game.difficultyIndex); audio.startDrone(); }
  }
}

function handleClick(x, y) {
  audio.unlock();
  if (game.mode === MODES.MENU) {
    for (const card of DIFFICULTY_CARDS) {
      if (x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h) {
        game.difficultyIndex = card.index;
        return;
      }
    }
    const b = START_BUTTON;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      startRun(game, game.difficultyIndex);
      audio.startDrone();
    }
    return;
  }
  if (game.mode === MODES.PLAYING) {
    const tile = screenToTile(game, x, y);
    if (tile) setWaypoint(game, tile.x, tile.y);
    return;
  }
  if (game.mode === MODES.LEVEL_CLEAR) { startLevel(game, game.levelIndex + 1); return; }
  if (game.mode === MODES.GAME_CLEAR || game.mode === MODES.GAME_OVER) {
    startRun(game, game.difficultyIndex);
    audio.startDrone();
  }
}

const input = createInput(canvas, handleClick);

function drawBackground() {
  const grad = ctx.createLinearGradient(0, 0, 0, 800);
  grad.addColorStop(0, '#0d1b2a');
  grad.addColorStop(0.55, '#0a1420');
  grad.addColorStop(1, '#060d16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 800);
  // Faint vault arches behind everything.
  ctx.strokeStyle = 'rgba(93,143,176,0.10)';
  ctx.lineWidth = 26;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(160 + i * 260, 860, 300, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
}

function render() {
  drawBackground();
  drawMaze(ctx, game, particles);
  drawTopBar(ctx, game, audio.muted);
  drawSideRail(ctx, game);
  drawMessageBar(ctx, game);
  if (game.mode === MODES.MENU) drawMenu(ctx, game);
  else if (game.mode === MODES.PAUSED) drawPaused(ctx, game);
  else if (game.mode === MODES.LEVEL_CLEAR) drawLevelClear(ctx, game);
  else if (game.mode === MODES.GAME_OVER) drawGameOver(ctx, game);
  else if (game.mode === MODES.GAME_CLEAR) drawGameClear(ctx, game);
}

const STEP = 1 / 120;
let last = performance.now();
let accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let elapsed = (now - last) / 1000;
  last = now;
  if (elapsed > 0.25) elapsed = 0.25;
  for (const action of input.drainPressed()) handlePressed(action);
  accumulator += elapsed;
  while (accumulator >= STEP) {
    updateGame(game, STEP, input, audio, particles);
    accumulator -= STEP;
  }
  render();
}
requestAnimationFrame(frame);
