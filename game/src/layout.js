// One layout for the whole 1280x800 stage, shared by renderers and by the
// mouse handler that turns a click into a maze tile. The maze viewport is
// the hero; the right rail carries the filling map and every counted stat.
export const STAGE = { width: 1280, height: 800 };
export const TOP_BAR = { x: 0, y: 0, w: 1280, h: 84 };
export const VIEW = { x: 24, y: 100, w: 880, h: 624, tile: 40 };
export const SIDE = { x: 928, y: 100, w: 328, h: 624 };
export const MAP_BOX = { x: 944, y: 144, w: 296, h: 198 };
export const BOTTOM_BAR = { x: 24, y: 736, w: 1232, h: 48 };

export function cameraFor(game) {
  const vault = game.vault;
  const viewTilesX = VIEW.w / VIEW.tile;
  const viewTilesY = VIEW.h / VIEW.tile;
  const p = game.player;
  let camX = p.x - viewTilesX / 2;
  let camY = p.y - viewTilesY / 2;
  camX = Math.max(0, Math.min(Math.max(0, vault.width - viewTilesX), camX));
  camY = Math.max(0, Math.min(Math.max(0, vault.height - viewTilesY), camY));
  if (vault.width < viewTilesX) camX = (vault.width - viewTilesX) / 2;
  if (vault.height < viewTilesY) camY = (vault.height - viewTilesY) / 2;
  if (game.shake > 0) {
    camX += (Math.random() - 0.5) * game.shake * 0.35;
    camY += (Math.random() - 0.5) * game.shake * 0.35;
  }
  return { camX, camY };
}

export function screenToTile(game, sx, sy) {
  if (sx < VIEW.x || sy < VIEW.y || sx > VIEW.x + VIEW.w || sy > VIEW.y + VIEW.h) return null;
  const { camX, camY } = cameraFor(game);
  return {
    x: Math.floor(camX + (sx - VIEW.x) / VIEW.tile),
    y: Math.floor(camY + (sy - VIEW.y) / VIEW.tile),
  };
}
