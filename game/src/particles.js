// A tiny pooled particle system: pickup sparkles, flare rings, hurt bursts
// and the confetti of light when the vault finally opens. Positions are in
// tile coordinates so bursts stay glued to the maze while the camera moves.

export function createParticles(capacity = 600) {
  const pool = [];
  for (let i = 0; i < capacity; i++) {
    pool.push({ alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#fff', gravity: 0 });
  }
  let cursor = 0;

  function spawn(x, y, opts = {}) {
    const p = pool[cursor];
    cursor = (cursor + 1) % capacity;
    const angle = opts.angle ?? Math.random() * Math.PI * 2;
    const speed = opts.speed ?? (0.6 + Math.random() * 2.2);
    p.alive = true;
    p.x = x; p.y = y;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed + (opts.rise ? -1.2 : 0);
    p.maxLife = p.life = opts.life ?? (0.45 + Math.random() * 0.6);
    p.size = opts.size ?? (2 + Math.random() * 3.5);
    p.color = opts.color ?? '#ffd97a';
    p.gravity = opts.gravity ?? 2.4;
  }

  return {
    burst(x, y, count, opts = {}) {
      for (let i = 0; i < count; i++) spawn(x, y, opts);
    },
    ring(x, y, count, color) {
      for (let i = 0; i < count; i++) {
        spawn(x, y, { angle: (i / count) * Math.PI * 2, speed: 6.5, life: 0.8, size: 3.2, color, gravity: 0 });
      }
    },
    trail(x, y, color) {
      spawn(x, y, { speed: 0.25, life: 0.4, size: 2.6, color, gravity: -0.6 });
    },
    update(dt) {
      for (const p of pool) {
        if (!p.alive) continue;
        p.life -= dt;
        if (p.life <= 0) { p.alive = false; continue; }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    },
    draw(ctx, camX, camY, tile) {
      for (const p of pool) {
        if (!p.alive) continue;
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        const sx = (p.x - camX) * tile, sy = (p.y - camY) * tile;
        ctx.beginPath();
        ctx.arc(sx, sy, p.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  };
}
