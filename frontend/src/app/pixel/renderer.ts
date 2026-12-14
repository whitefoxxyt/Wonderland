// Rendu pixel art d'une partie. Tout est dessiné à la résolution native (16 px par case)
// puis agrandi par le CSS (image-rendering: pixelated) : on garde des pixels bien nets.

import { Facing, Frame } from '../core/models';
import {
  ALICE_DOWN,
  ALICE_SIDE,
  ALICE_UP,
  ITEM_SPRITES,
  MOB_SPRITES,
  SpriteDef,
  THEMES,
  Theme,
} from './sprites';

export const TILE = 16;

type Ctx = CanvasRenderingContext2D;

// ---------- utilitaires ----------

function canvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

/** Bruit déterministe : la même case a toujours la même texture. */
function noise(...values: number[]): number {
  let h = 2166136261;
  for (const v of values) {
    h ^= v + 0x9e3779b9;
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

const spriteCache = new Map<SpriteDef, { normal: HTMLCanvasElement; mirrored: HTMLCanvasElement }>();

function sprite(def: SpriteDef, mirrored = false): HTMLCanvasElement {
  let entry = spriteCache.get(def);
  if (!entry) {
    const normal = canvas(TILE, TILE);
    const ctx = normal.getContext('2d')!;
    def.rows.forEach((row, y) =>
      [...row].forEach((char, x) => {
        if (char === '.') return;
        ctx.fillStyle = def.palette[char];
        ctx.fillRect(x, y, 1, 1);
      }),
    );
    const flipped = canvas(TILE, TILE);
    const fctx = flipped.getContext('2d')!;
    fctx.translate(TILE, 0);
    fctx.scale(-1, 1);
    fctx.drawImage(normal, 0, 0);
    entry = { normal, mirrored: flipped };
    spriteCache.set(def, entry);
  }
  return mirrored ? entry.mirrored : entry.normal;
}

// ---------- décor (calculé une fois par niveau) ----------

const terrainCache = new Map<string, HTMLCanvasElement>();

function isWall(grid: string[], x: number, y: number): boolean {
  return y < 0 || y >= grid.length || x < 0 || x >= grid[0].length || grid[y][x] === '#';
}

export function terrain(grid: string[], level: number): HTMLCanvasElement {
  const key = `${level}|${grid.join('')}`;
  const cached = terrainCache.get(key);
  if (cached) return cached;

  const theme = THEMES[level] ?? THEMES[1];
  const c = canvas(grid[0].length * TILE, grid.length * TILE);
  const ctx = c.getContext('2d')!;
  grid.forEach((row, ty) =>
    [...row].forEach((char, tx) => {
      const ox = tx * TILE;
      const oy = ty * TILE;
      if (char === '#') {
        drawWall(ctx, theme, ox, oy, tx, ty, !isWall(grid, tx, ty + 1));
        return;
      }
      drawFloor(ctx, theme, ox, oy, tx, ty, isWall(grid, tx, ty - 1));
      if (char === 'E') drawExit(ctx, ox, oy);
      if (char === '~') drawMist(ctx, ox, oy, tx, ty);
    }),
  );
  if (terrainCache.size > 20) terrainCache.clear();
  terrainCache.set(key, c);
  return c;
}

function drawFloor(ctx: Ctx, t: Theme, ox: number, oy: number, tx: number, ty: number, shadow: boolean): void {
  const base = t.checker && (tx + ty) % 2 === 0 ? t.checker : t.floor[0];
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const n = noise(tx, ty, x, y);
      ctx.fillStyle = n < 0.07 ? t.floor[1] : n > 0.93 ? t.floor[2] : base;
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
  // Petites touffes d'herbe / cailloux, façon RPG Maker
  if (noise(tx, ty, 99) < 0.35) {
    const x = 3 + Math.floor(noise(tx, ty, 7) * 9);
    const y = 4 + Math.floor(noise(tx, ty, 8) * 8);
    ctx.fillStyle = t.floor[2];
    ctx.fillRect(ox + x, oy + y, 1, 2);
    ctx.fillRect(ox + x + 2, oy + y, 1, 2);
    ctx.fillStyle = t.floor[1];
    ctx.fillRect(ox + x + 1, oy + y - 1, 1, 3);
  }
  if (shadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(ox, oy, TILE, 3);
  }
}

function drawWall(ctx: Ctx, t: Theme, ox: number, oy: number, tx: number, ty: number, front: boolean): void {
  const topHeight = front ? 11 : TILE;
  for (let y = 0; y < topHeight; y++) {
    for (let x = 0; x < TILE; x++) {
      ctx.fillStyle = wallPixel(t, tx, ty, x, y);
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
  if (!front) return;
  // Face avant (vue de 3/4) : plus sombre, avec un liseré
  for (let y = topHeight; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      let color = t.wallFront;
      if (t.style === 'tree') color = x >= 6 && x <= 9 ? '#5a3b22' : '#1b3a20';
      if (t.style === 'stone' && (y === 13 || x % 8 === (y > 13 ? 4 : 0))) color = '#3e434a';
      if (t.style === 'earth' && y === 13) color = '#3a2412';
      ctx.fillStyle = color;
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(ox, oy + topHeight, TILE, 1);
}

function wallPixel(t: Theme, tx: number, ty: number, x: number, y: number): string {
  const [mid, light, dark] = t.wallTop;
  const n = noise(tx, ty, x, y);
  switch (t.style) {
    case 'hedge': {
      // Grappes de feuilles : lumière en haut à gauche de chaque grappe
      const cx = (x + (ty % 2) * 2) % 5;
      const cy = y % 5;
      if (t.accent && noise(tx, ty, x >> 2, y >> 2, 3) < 0.06 && cx === 2 && cy === 2) return t.accent;
      if (cx === 0 || cy === 0) return dark;
      if (cx === 1 && cy === 1) return light;
      return n < 0.12 ? light : mid;
    }
    case 'tree': {
      const dx = x - 7.5;
      const dy = y - 7;
      const d = dx * dx + dy * dy;
      if (d < 18) return n < 0.3 ? light : mid;
      if (d < 50) return n < 0.15 ? mid : dark;
      return dark;
    }
    case 'stone': {
      const row = Math.floor(y / 4);
      const offset = row % 2 ? 4 : 0;
      if (y % 4 === 3 || (x + offset) % 8 === 7) return dark;
      return n < 0.2 ? light : mid;
    }
    default: {
      // Terre du terrier : strates et petits cailloux
      if (y % 5 === 4 && n < 0.7) return dark;
      if (t.accent && n > 0.96) return t.accent;
      return n < 0.15 ? light : mid;
    }
  }
}

function drawExit(ctx: Ctx, ox: number, oy: number): void {
  // Le terrier du lapin : un trou sombre bordé de terre
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const d = ((x - 7.5) / 6.5) ** 2 + ((y - 8.5) / 5) ** 2;
      if (d < 0.55) ctx.fillStyle = '#120a10';
      else if (d < 0.8) ctx.fillStyle = '#2b1a14';
      else if (d < 1.05) ctx.fillStyle = '#7a5230';
      else continue;
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
  ctx.fillStyle = '#f2c14e'; // petite pancarte dorée
  ctx.fillRect(ox + 12, oy + 1, 3, 2);
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(ox + 13, oy + 3, 1, 3);
}

function drawMist(ctx: Ctx, ox: number, oy: number, tx: number, ty: number): void {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const wave = Math.sin((x + tx * TILE) / 3 + (y + ty * TILE) / 5);
      ctx.fillStyle = wave > 0.3 ? 'rgba(235,230,250,0.75)' : 'rgba(215,210,235,0.6)';
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

// ---------- entités ----------

function drawTrap(ctx: Ctx, x: number, y: number, active: boolean, hidden: boolean): void {
  const ox = x * TILE;
  const oy = y * TILE;
  ctx.globalAlpha = hidden ? 0.35 : 1;
  ctx.fillStyle = '#5c5f66';
  ctx.fillRect(ox + 2, oy + 2, 12, 12);
  ctx.fillStyle = '#7d818a';
  ctx.fillRect(ox + 3, oy + 3, 10, 10);
  for (const [sx, sy] of [[4, 4], [9, 4], [4, 9], [9, 9]]) {
    if (active) {
      ctx.fillStyle = '#e8ecf2';
      ctx.fillRect(ox + sx + 1, oy + sy - 1, 1, 2);
      ctx.fillRect(ox + sx, oy + sy + 1, 3, 2);
      ctx.fillStyle = '#c8102e';
      ctx.fillRect(ox + sx + 1, oy + sy - 2, 1, 1);
    } else {
      ctx.fillStyle = '#3b3e44';
      ctx.fillRect(ox + sx, oy + sy, 3, 3);
    }
  }
  ctx.globalAlpha = 1;
}

function drawProjectile(ctx: Ctx, p: Frame['projectiles'][number]): void {
  const cx = p.x * TILE + 8;
  const cy = p.y * TILE + 8;
  if (p.kind === 'sugar') {
    ctx.fillStyle = '#2b1d2e';
    ctx.fillRect(cx - 3, cy - 3, 6, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
    ctx.fillStyle = '#dfe6f2';
    ctx.fillRect(cx, cy, 2, 2);
  } else if (p.kind === 'hedgehog') {
    ctx.fillStyle = '#2b1d2e';
    ctx.fillRect(cx - 4, cy - 3, 8, 6);
    ctx.fillRect(cx - 3, cy - 4, 6, 8);
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(cx - 3, cy - 2, 6, 4);
    ctx.fillRect(cx - 2, cy - 3, 4, 6);
    ctx.fillStyle = '#f6d1b1';
    ctx.fillRect(cx + 2, cy, 1, 1);
  } else {
    const horizontal = p.direction === 'LEFT' || p.direction === 'RIGHT';
    ctx.fillStyle = '#8b5a2b';
    if (horizontal) ctx.fillRect(cx - 5, cy, 10, 1);
    else ctx.fillRect(cx, cy - 5, 1, 10);
    ctx.fillStyle = '#c0c7d0';
    const tip = { UP: [0, -6], DOWN: [0, 5], LEFT: [-6, 0], RIGHT: [5, 0] }[p.direction];
    ctx.fillRect(cx + tip[0] - (horizontal ? 0 : 1), cy + tip[1] - (horizontal ? 1 : 0), horizontal ? 2 : 3, horizontal ? 3 : 2);
  }
}

function drawHpBar(ctx: Ctx, x: number, y: number, hp: number, max: number, width = 12): void {
  const ox = x * TILE + (TILE - width) / 2;
  const oy = y * TILE - 3;
  ctx.fillStyle = '#2b1d2e';
  ctx.fillRect(ox - 1, oy - 1, width + 2, 3);
  ctx.fillStyle = '#5a1020';
  ctx.fillRect(ox, oy, width, 1);
  ctx.fillStyle = '#e63946';
  ctx.fillRect(ox, oy, Math.max(1, Math.round((width * hp) / max)), 1);
}

function drawMob(ctx: Ctx, mob: Frame['mobs'][number], tick: number): void {
  const def = MOB_SPRITES[mob.kind] ?? MOB_SPRITES['dormouse'];
  const mirrored = mob.facing === 'LEFT';
  const ox = mob.x * TILE;
  const oy = mob.y * TILE;
  if (mob.boss) {
    // La Reine est plus grande que les autres : elle déborde de sa case
    ctx.drawImage(sprite(def, mirrored), ox - 4, oy - 8, 24, 24);
    drawHpBar(ctx, mob.x, mob.y - 0.5, mob.hp, mob.max_hp, 20);
  } else {
    ctx.drawImage(sprite(def, mirrored), ox, oy);
    if (mob.max_hp > 1) drawHpBar(ctx, mob.x, mob.y, mob.hp, mob.max_hp);
  }
  if (mob.state === 'WINDUP') {
    // Point d'exclamation rouge : il va frapper au prochain tick !
    ctx.fillStyle = '#2b1d2e';
    ctx.fillRect(ox + 12, oy - 2, 4, 9);
    ctx.fillStyle = '#ff3b3b';
    ctx.fillRect(ox + 13, oy - 1, 2, 4);
    ctx.fillRect(ox + 13, oy + 4, 2, 2);
  } else if (mob.state === 'STUNNED') {
    ctx.fillStyle = '#ffe14d';
    const phase = tick % 4;
    for (let i = 0; i < 3; i++) {
      const angle = ((i * 120 + phase * 30) * Math.PI) / 180;
      ctx.fillRect(ox + 7 + Math.round(Math.cos(angle) * 6), oy + 1 + Math.round(Math.sin(angle) * 2), 2, 2);
    }
  } else if (mob.state === 'CHARGING') {
    ctx.fillStyle = 'rgba(255,59,59,0.8)';
    const back = { UP: [0, 1], DOWN: [0, -1], LEFT: [1, 0], RIGHT: [-1, 0] }[mob.facing];
    for (let i = 1; i <= 3; i++) {
      ctx.fillRect(ox + 6 + back[0] * 6 * i, oy + 6 + back[1] * 6 * i, 4, 4);
    }
  }
}

const ALICE_BY_FACING: Record<Facing, [SpriteDef, boolean]> = {
  DOWN: [ALICE_DOWN, false],
  UP: [ALICE_UP, false],
  RIGHT: [ALICE_SIDE, false],
  LEFT: [ALICE_SIDE, true],
};

function drawPlayer(ctx: Ctx, player: Frame['player']): void {
  const [def, mirrored] = ALICE_BY_FACING[player.facing];
  const ox = player.x * TILE;
  const oy = player.y * TILE;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; // ombre portée
  ctx.fillRect(ox + 3, oy + 14, 10, 2);
  ctx.drawImage(sprite(def, mirrored), ox, oy);
  if (player.parrying) {
    // Bouclier de parade : un arc bleu lumineux
    ctx.fillStyle = 'rgba(120,200,255,0.85)';
    for (let a = 0; a < 360; a += 15) {
      const r = (a * Math.PI) / 180;
      ctx.fillRect(ox + 7 + Math.round(Math.cos(r) * 8), oy + 8 + Math.round(Math.sin(r) * 8), 1, 1);
    }
  }
}

function drawFog(ctx: Ctx, frame: Frame): void {
  const radius = frame.vision_radius;
  if (!radius) return;
  const { x: px, y: py } = frame.player;
  frame.grid.forEach((row, y) =>
    [...row].forEach((_, x) => {
      const d = (x - px) ** 2 + (y - py) ** 2;
      if (d > radius * radius + radius) {
        ctx.fillStyle = 'rgba(12,8,24,0.6)';
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      }
    }),
  );
}

/** Dessine une image complète de partie sur `target` (redimensionné à la taille native). */
export function drawFrame(target: HTMLCanvasElement, frame: Frame): void {
  const width = frame.grid[0].length * TILE;
  const height = frame.grid.length * TILE;
  if (target.width !== width) target.width = width;
  if (target.height !== height) target.height = height;
  const ctx = target.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  ctx.drawImage(terrain(frame.grid, frame.level), 0, 0);
  for (const trap of frame.traps) drawTrap(ctx, trap.x, trap.y, trap.active, trap.hidden);
  for (const item of frame.items) {
    const def = ITEM_SPRITES[item.kind];
    if (def) ctx.drawImage(sprite(def), item.x * TILE, item.y * TILE - (frame.tick % 6 < 3 ? 1 : 0));
  }
  // Ordre de dessin par ligne : ce qui est plus bas passe devant (effet de profondeur)
  const actors = [
    ...frame.mobs.map((mob) => ({ y: mob.y, draw: () => drawMob(ctx, mob, frame.tick) })),
    { y: frame.player.y, draw: () => drawPlayer(ctx, frame.player) },
  ].sort((a, b) => a.y - b.y);
  for (const actor of actors) actor.draw();
  for (const projectile of frame.projectiles) drawProjectile(ctx, projectile);
  drawFog(ctx, frame);
}

/** Aperçu d'un sprite seul (page d'accueil, légende). */
export function drawSprite(target: HTMLCanvasElement, def: SpriteDef): void {
  target.width = TILE;
  target.height = TILE;
  const ctx = target.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, TILE, TILE);
  ctx.drawImage(sprite(def), 0, 0);
}
