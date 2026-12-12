// Breadth-first search over the tile grid. One engine, three jobs: placing
// the exit and seal at honest distances, drawing the player's click-to-route
// waypoint trail, and steering sentry wisps along real corridors.

export function bfsDistances(tiles, width, height, sx, sy, passable = null) {
  const dist = new Int32Array(width * height).fill(-1);
  const queue = [sy * width + sx];
  dist[sy * width + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % width, cy = (cur / width) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const ni = ny * width + nx;
      if (dist[ni] !== -1) continue;
      const ok = passable ? passable(nx, ny) : tiles[ni] !== 0;
      if (!ok) continue;
      dist[ni] = dist[cur] + 1;
      queue.push(ni);
    }
  }
  return dist;
}

export function farthestTile(dist, width, height) {
  let best = { x: 1, y: 1 }, bestD = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const d = dist[y * width + x];
    if (d > bestD) { bestD = d; best = { x, y }; }
  }
  return best;
}

// Shortest route as a list of tiles, or null when the target is sealed off
// (for example behind a locked brass door the player has not opened).
export function findRoute(vault, sx, sy, tx, ty, isSolid) {
  const { width, height } = vault;
  const prev = new Int32Array(width * height).fill(-2);
  const queue = [sy * width + sx];
  prev[sy * width + sx] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur === ty * width + tx) break;
    const cx = cur % width, cy = (cur / width) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const ni = ny * width + nx;
      if (prev[ni] !== -2 || isSolid(vault, nx, ny)) continue;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  const target = ty * width + tx;
  if (prev[target] === -2) return null;
  const route = [];
  for (let cur = target; cur !== -1; cur = prev[cur]) {
    route.push({ x: cur % width, y: (cur / width) | 0 });
  }
  return route.reverse();
}
