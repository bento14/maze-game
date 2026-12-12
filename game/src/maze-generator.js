// Vault generation: a recursive-backtracker maze over cells, expanded to a
// tile grid, then braided with extra loops so a wrong turn is a choice with
// a cost, never a dead corridor you must retrace step for step. Features
// (Sun Seal, brass keys, locked doors, gems, spike traps, torches) are
// placed by distance from the entrance, so the good stuff is worth finding.
import { makeRng, tileHash } from './seeded-rng.js';
import { bfsDistances, farthestTile } from './pathfinding.js';

export const TILE = { WALL: 0, FLOOR: 1, DOOR: 2 };

export const LEVELS = [
  { name: 'The Flooded Steps', cellsX: 15, cellsY: 11, loops: 5, gems: 8, brassKeys: 1, doors: 1, traps: 4, wisps: 1,
    feature: 'First tide · 1 wisp', par: 70, palette: { wall: '#173f4a', wallTop: '#2e7d8f', wallDark: '#0a222b', floorA: '#cfe3d8', floorB: '#bcd6cb', accent: '#0e9f8a', glow: '#ffd97a' } },
  { name: 'Ember Galleries', cellsX: 18, cellsY: 13, loops: 8, gems: 11, brassKeys: 2, doors: 2, traps: 8, wisps: 2,
    feature: 'Rune portals A · tide', par: 95, palette: { wall: '#4a2417', wallTop: '#8a4f30', wallDark: '#2a130b', floorA: '#f0dcbc', floorB: '#e6cda6', accent: '#c96a1e', glow: '#ffe29a' } },
  { name: 'The Sunken Vault', cellsX: 21, cellsY: 15, loops: 12, gems: 14, brassKeys: 2, doors: 2, traps: 12, wisps: 3,
    feature: 'Portals A+B · shrines', par: 120, palette: { wall: '#1c3a52', wallTop: '#3d729c', wallDark: '#0d1f30', floorA: '#d7e6f2', floorB: '#c2d8ea', accent: '#1e7fb8', glow: '#fff0b3' } },
  { name: 'Thorn Catacombs', cellsX: 24, cellsY: 17, loops: 16, gems: 17, brassKeys: 3, doors: 3, traps: 18, wisps: 4,
    feature: 'High tide · 4 wisps', par: 150, palette: { wall: '#31204d', wallTop: '#5d4390', wallDark: '#1a1030', floorA: '#e2d9f2', floorB: '#d0c2e8', accent: '#7a4fc9', glow: '#ffd97a' } },
  { name: 'Heart of the Deep', cellsX: 27, cellsY: 19, loops: 22, gems: 22, brassKeys: 3, doors: 3, traps: 26, wisps: 5,
    feature: 'Everything · 5 wisps', par: 180, palette: { wall: '#471c2b', wallTop: '#7d3a52', wallDark: '#270e18', floorA: '#f2d9dc', floorB: '#e8c2c9', accent: '#c93a5e', glow: '#ffe29a' } },
];

function carveCells(cellsX, cellsY, rng) {
  const visited = new Uint8Array(cellsX * cellsY);
  const open = new Set(); // "x,y>x,y" passages between neighbouring cells
  const stack = [[0, 0]];
  visited[0] = 1;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = dirs
      .map(([dx, dy]) => [cx + dx, cy + dy])
      .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < cellsX && ny < cellsY && !visited[ny * cellsX + nx]);
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny] = rng.pick(options);
    open.add(`${cx},${cy}>${nx},${ny}`);
    open.add(`${nx},${ny}>${cx},${cy}`);
    visited[ny * cellsX + nx] = 1;
    stack.push([nx, ny]);
  }
  return open;
}

function braidLoops(open, cellsX, cellsY, count, rng) {
  // Knock extra walls down: loops give escape routes from wisps and make
  // the click-to-route waypoint tool genuinely change how you travel.
  let placed = 0, guard = count * 40;
  while (placed < count && guard-- > 0) {
    const cx = rng.int(0, cellsX - 1), cy = rng.int(0, cellsY - 1);
    const [dx, dy] = rng.pick([[1, 0], [0, 1]]);
    const nx = cx + dx, ny = cy + dy;
    if (nx >= cellsX || ny >= cellsY) continue;
    const key = `${cx},${cy}>${nx},${ny}`;
    if (open.has(key)) continue;
    open.add(key); open.add(`${nx},${ny}>${cx},${cy}`);
    placed++;
  }
}

export function generateVault(levelIndex, seed, difficulty) {
  const spec = LEVELS[levelIndex];
  const rng = makeRng(`${seed}:level:${levelIndex + 1}`);
  const open = carveCells(spec.cellsX, spec.cellsY, rng);
  braidLoops(open, spec.cellsX, spec.cellsY, spec.loops, rng);

  const width = spec.cellsX * 2 + 1;
  const height = spec.cellsY * 2 + 1;
  const tiles = new Uint8Array(width * height); // all WALL
  const at = (x, y) => y * width + x;
  for (let cy = 0; cy < spec.cellsY; cy++) {
    for (let cx = 0; cx < spec.cellsX; cx++) {
      tiles[at(cx * 2 + 1, cy * 2 + 1)] = TILE.FLOOR;
      if (open.has(`${cx},${cy}>${cx + 1},${cy}`)) tiles[at(cx * 2 + 2, cy * 2 + 1)] = TILE.FLOOR;
      if (open.has(`${cx},${cy}>${cx},${cy + 1}`)) tiles[at(cx * 2 + 1, cy * 2 + 2)] = TILE.FLOOR;
    }
  }

  const start = { x: 1, y: 1 };
  const dist = bfsDistances(tiles, width, height, start.x, start.y);
  const exit = farthestTile(dist, width, height);
  // The Sun Seal sits far from both ends: you must detour for it, then the
  // marked EXIT becomes reachable in spirit, not just on the map.
  const distExit = bfsDistances(tiles, width, height, exit.x, exit.y);
  let seal = start, sealScore = -1;
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    if (tiles[at(x, y)] !== TILE.FLOOR) continue;
    const score = Math.min(dist[at(x, y)], distExit[at(x, y)]);
    if (score > sealScore) { sealScore = score; seal = { x, y }; }
  }

  const taken = new Set([`${start.x},${start.y}`, `${exit.x},${exit.y}`, `${seal.x},${seal.y}`]);
  const floorsByDistance = [];
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    if (tiles[at(x, y)] === TILE.FLOOR && !taken.has(`${x},${y}`)) {
      floorsByDistance.push({ x, y, d: dist[at(x, y)] });
    }
  }
  const spread = (count, minDist, spacing) => {
    const chosen = [];
    const pool = rng.shuffle(floorsByDistance.filter((t) => t.d >= minDist && !taken.has(`${t.x},${t.y}`)));
    for (const t of pool) {
      if (chosen.length >= count) break;
      if (chosen.some((c) => Math.abs(c.x - t.x) + Math.abs(c.y - t.y) < spacing)) continue;
      chosen.push(t); taken.add(`${t.x},${t.y}`);
    }
    return chosen;
  };

  const brassKeys = spread(spec.brassKeys, 6, 9).map((t) => ({ ...t, taken: false }));
  // Doors sit on corridor tiles (floor with walls on two opposite sides):
  // opening one is a real shortcut, ignoring one is a real detour.
  const corridor = floorsByDistance.filter(({ x, y }) => {
    const n = tiles[at(x, y - 1)] === TILE.WALL, s = tiles[at(x, y + 1)] === TILE.WALL;
    const w = tiles[at(x - 1, y)] === TILE.WALL, e = tiles[at(x + 1, y)] === TILE.WALL;
    return ((n && s) || (w && e)) && dist[at(x, y)] > 10 && !taken.has(`${x},${y}`);
  });
  const doors = [];
  for (const t of rng.shuffle(corridor)) {
    if (doors.length >= spec.doors) break;
    if (doors.some((d) => Math.abs(d.x - t.x) + Math.abs(d.y - t.y) < 12)) continue;
    // Never seal the only route: the vault must stay solvable door-closed.
    tiles[at(t.x, t.y)] = TILE.DOOR;
    // Doors count as solid here: only plain floor is walkable door-closed.
    const check = bfsDistances(tiles, width, height, start.x, start.y,
      (x, y) => tiles[at(x, y)] === TILE.FLOOR);
    const solvable = check[at(exit.x, exit.y)] > 0 && check[at(seal.x, seal.y)] > 0;
    if (!solvable) { tiles[at(t.x, t.y)] = TILE.FLOOR; continue; }
    doors.push({ x: t.x, y: t.y, open: false });
    taken.add(`${t.x},${t.y}`);
  }
  const gems = spread(spec.gems, 4, 5).map((t, i) => ({ ...t, taken: false, hue: i % 3 }));
  const traps = spread(spec.traps, 8, 4).map((t) => ({ ...t, sprung: 0 }));
  const hearts = spread(levelIndex >= 2 ? 2 : 1, 14, 14).map((t) => ({ ...t, taken: false }));
  const flarePickups = spread(2, 10, 12).map((t) => ({ ...t, taken: false }));

  // Rune portal pairs, set far apart: a shortcut you must earn by finding
  // both ends. Level 1 teaches the tide first; pairs arrive from level 2.
  const portalPairs = levelIndex === 0 ? 0 : levelIndex >= 2 ? 2 : 1;
  const portals = [];
  const portalColors = ['#b06ee8', '#2ec5e8'];
  for (let pair = 0; pair < portalPairs; pair++) {
    const ends = spread(2, 12, Math.floor((width + height) / 2.2));
    if (ends.length < 2) break;
    for (const end of ends) {
      portals.push({ x: end.x, y: end.y, pair: 'AB'[pair], color: portalColors[pair] });
    }
  }
  // Lantern shrines: light one to heal, refill stamina and reveal the map
  // around it — a checkpoint worth detouring for when wisps close in.
  const shrines = spread(levelIndex >= 2 ? 2 : 1, 10, 16)
    .map((t) => ({ ...t, lit: false }));
  // Low corridors the tide floods: shell-marked, spread through the vault
  // so the high-tide route is a real decision, never a full block.
  const floodTiles = spread(Math.floor(spec.cellsX * spec.cellsY * 0.3), 3, 4);
  const floodSet = new Set(floodTiles.map((t) => `${t.x},${t.y}`));

  const torches = [];
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    if (tiles[at(x, y)] !== TILE.WALL) continue;
    const nearFloor = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tiles[at(x + dx, y + dy)] === TILE.FLOOR);
    if (nearFloor && tileHash(x, y, levelIndex * 31 + 5) > 0.86) torches.push({ x, y });
  }

  const wispCount = Math.max(1, spec.wisps + difficulty.wispBonus);
  const wispSpawns = spread(wispCount, Math.floor((width + height) / 3), 10);

  return {
    spec, levelIndex, width, height, tiles, start, exit, seal,
    sealTaken: false, brassKeys, doors, gems, traps, hearts, flarePickups,
    torches, wispSpawns, portals, shrines, floodTiles, floodSet, explored: new Uint8Array(width * height),
    floorTotal: floorsByDistance.length + 3,
  };
}

export function tileAt(vault, x, y) {
  if (x < 0 || y < 0 || x >= vault.width || y >= vault.height) return TILE.WALL;
  return vault.tiles[y * vault.width + x];
}

export function isSolid(vault, x, y) {
  const t = tileAt(vault, x, y);
  if (t === TILE.WALL) return true;
  if (t === TILE.DOOR) {
    const door = vault.doors.find((d) => d.x === x && d.y === y);
    return !(door && door.open);
  }
  return false;
}
