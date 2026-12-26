import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { SettingsManager } from '../settings';

const glowSpriteCache = new Map<string, HTMLCanvasElement>();
const gradSpriteCache = new Map<string, HTMLCanvasElement>();
const maskSpriteCache = new Map<string, HTMLCanvasElement>();
let cachedVignette: HTMLCanvasElement | null = null;
let maxCacheEntries = 64;

/**
 * Adjusts offscreen canvas cache capacity dynamically based on detected PC RAM budget.
 */
export function setGraphicsCacheLimit(limit: number): void {
  const safe = Math.max(12, Math.min(128, Math.round(limit)));
  maxCacheEntries = safe;
  while (glowSpriteCache.size > maxCacheEntries) {
    const firstKey = glowSpriteCache.keys().next().value;
    if (firstKey === undefined) break;
    glowSpriteCache.delete(firstKey);
  }
  while (gradSpriteCache.size > maxCacheEntries) {
    const firstKey = gradSpriteCache.keys().next().value;
    if (firstKey === undefined) break;
    gradSpriteCache.delete(firstKey);
  }
}

let activeFxScope: string | null = null;
const scopedGlowKeys = new Map<string, Set<string>>();
const scopedGradKeys = new Map<string, Set<string>>();

let lastFxCheckTime = -1000;
let cachedLowFx = false;
let cachedUltraOpt = false;

function trackScopedGlowKey(key: string): void {
  if (!activeFxScope) return;
  let set = scopedGlowKeys.get(activeFxScope);
  if (!set) {
    set = new Set<string>();
    scopedGlowKeys.set(activeFxScope, set);
  }
  set.add(key);
}

function trackScopedGradKey(key: string): void {
  if (!activeFxScope) return;
  let set = scopedGradKeys.get(activeFxScope);
  if (!set) {
    set = new Set<string>();
    scopedGradKeys.set(activeFxScope, set);
  }
  set.add(key);
}

/**
 * Executes a render/fx block under a named resource scope so any newly cached
 * glow/gradient offscreen canvases can be freed as soon as the ability or boss attack ends.
 */
export function runWithFxScope(scopeTag: string, fn: () => void): void {
  const prev = activeFxScope;
  activeFxScope = scopeTag;
  try {
    fn();
  } finally {
    activeFxScope = prev;
  }
}

/**
 * Frees all offscreen sprite/gradient canvases created during a specific ability or boss attack scope.
 */
export function releaseFxScope(scopeTag: string): void {
  const glowKeys = scopedGlowKeys.get(scopeTag);
  if (glowKeys) {
    for (const k of glowKeys) {
      glowSpriteCache.delete(k);
    }
    scopedGlowKeys.delete(scopeTag);
  }
  const gradKeys = scopedGradKeys.get(scopeTag);
  if (gradKeys) {
    for (const k of gradKeys) {
      gradSpriteCache.delete(k);
    }
    scopedGradKeys.delete(scopeTag);
  }
}

/**
 * Purges every cached offscreen canvas across the entire graphics layer (used when leaving a fight).
 */
export function purgeAllGraphicsCaches(): void {
  glowSpriteCache.clear();
  gradSpriteCache.clear();
  maskSpriteCache.clear();
  scopedGlowKeys.clear();
  scopedGradKeys.clear();
  cachedVignette = null;
  activeFxScope = null;
}

/**
 * Retrieves or generates a pre-baked radial glow sprite onto an offscreen canvas.
 * Replacing per-frame ctx.shadowBlur with cached sprite blitting yields richer bloom
 * and dramatically better Canvas 2D FPS.
 */
export function getGlowSprite(color: string, radius: number = 64): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const bucketRadius = Math.max(16, Math.min(256, Math.round(radius / 8) * 8));
  const key = `${color}_${bucketRadius}`;

  const existing = glowSpriteCache.get(key);
  if (existing) return existing;

  if (glowSpriteCache.size >= maxCacheEntries) {
    const firstKey = glowSpriteCache.keys().next().value;
    if (firstKey) glowSpriteCache.delete(firstKey);
  }

  const size = bucketRadius * 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const gCtx = canvas.getContext('2d');
  if (!gCtx) return null;

  const grad = gCtx.createRadialGradient(
    bucketRadius, bucketRadius, 0,
    bucketRadius, bucketRadius, bucketRadius
  );
  grad.addColorStop(0, color);
  grad.addColorStop(0.28, withAlpha(color, 0.55));
  grad.addColorStop(0.65, withAlpha(color, 0.16));
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, size, size);

  glowSpriteCache.set(key, canvas);
  trackScopedGlowKey(key);
  return canvas;
}

/**
 * Caches a reusable vertical gradient strip (2x512px) to draw smooth skies without
 * calling ctx.createLinearGradient every frame.
 */
export function getVerticalGradientSprite(
  key: string,
  stops: Array<[number, string]>
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const fullKey = `v_${key}`;
  const existing = gradSpriteCache.get(fullKey);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 512;
  const gCtx = canvas.getContext('2d');
  if (!gCtx) return null;

  const grad = gCtx.createLinearGradient(0, 0, 0, 512);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, 2, 512);

  if (gradSpriteCache.size >= maxCacheEntries) {
    const firstKey = gradSpriteCache.keys().next().value;
    if (firstKey) gradSpriteCache.delete(firstKey);
  }
  gradSpriteCache.set(fullKey, canvas);
  trackScopedGradKey(fullKey);
  return canvas;
}

/**
 * Caches a reusable horizontal gradient strip (width x 2px).
 */
export function getHorizontalGradientSprite(
  key: string,
  stops: Array<[number, string]>,
  width: number = 128
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const fullKey = `h_${key}_${width}`;
  const existing = gradSpriteCache.get(fullKey);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = 2;
  const gCtx = canvas.getContext('2d');
  if (!gCtx) return null;

  const grad = gCtx.createLinearGradient(0, 0, width, 0);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, width, 2);

  if (gradSpriteCache.size >= maxCacheEntries) {
    const firstKey = gradSpriteCache.keys().next().value;
    if (firstKey) gradSpriteCache.delete(firstKey);
  }
  gradSpriteCache.set(fullKey, canvas);
  trackScopedGradKey(fullKey);
  return canvas;
}

/**
 * Pre-renders the radial screen vignette once onto an offscreen canvas.
 */
export function getVignetteSprite(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedVignette) return cachedVignette;

  const w = 640;
  const h = 360;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const vCtx = canvas.getContext('2d');
  if (!vCtx) return null;

  const grad = vCtx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.65);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.72)');
  vCtx.fillStyle = grad;
  vCtx.fillRect(0, 0, w, h);

  cachedVignette = canvas;
  return cachedVignette;
}

/**
 * Pre-renders HUD health masks (Full, Lifeblood, Empty socket) once onto offscreen canvases
 * so drawHUD() blits 5-13 masks in a single drawImage() call with zero bezier/setLineDash cost.
 */
export function getMaskSprite(variant: 'full' | 'lifeblood' | 'empty'): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const existing = maskSpriteCache.get(variant);
  if (existing) return existing;

  const w = 48;
  const h = 52;
  const cx = w / 2;
  const cy = h / 2;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const mCtx = canvas.getContext('2d');
  if (!mCtx) return null;

  mCtx.translate(cx, cy);
  if (variant === 'empty') {
    mCtx.globalAlpha = 0.4;
    mCtx.strokeStyle = '#475569';
    mCtx.setLineDash([3, 2]);
    mCtx.lineWidth = 1.2;
    mCtx.beginPath();
    mCtx.moveTo(0, -18);
    mCtx.bezierCurveTo(12, -18, 14, 8, 0, 18);
    mCtx.bezierCurveTo(-14, 8, -12, -18, 0, -18);
    mCtx.stroke();
  } else {
    const isLifeblood = variant === 'lifeblood';
    if (isLifeblood) {
      const grad = mCtx.createRadialGradient(0, 0, 2, 0, 0, 22);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
      grad.addColorStop(0.65, 'rgba(56, 189, 248, 0.14)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      mCtx.fillStyle = grad;
      mCtx.beginPath();
      mCtx.arc(0, 0, 22, 0, Math.PI * 2);
      mCtx.fill();
    }

    mCtx.strokeStyle = '#020617';
    mCtx.lineWidth = 2.4;
    mCtx.fillStyle = isLifeblood ? '#0ea5e9' : '#f8fafc';
    mCtx.beginPath();
    mCtx.moveTo(0, -18);
    mCtx.bezierCurveTo(12, -18, 14, 8, 0, 18);
    mCtx.bezierCurveTo(-14, 8, -12, -18, 0, -18);
    mCtx.stroke();
    mCtx.fill();

    mCtx.fillStyle = '#090d16';
    mCtx.beginPath();
    mCtx.ellipse(-4.5, 2, 2.5, 4.5, -0.15, 0, Math.PI * 2);
    mCtx.ellipse(4.5, 2, 2.5, 4.5, 0.15, 0, Math.PI * 2);
    mCtx.fill();

    if (!isLifeblood) {
      mCtx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      mCtx.beginPath();
      mCtx.arc(-3, -8, 1.5, 0, Math.PI * 2);
      mCtx.fill();
    }
  }

  maskSpriteCache.set(variant, canvas);
  return canvas;
}

export function withAlpha(hexOrColor: string, alpha: number): string {
  if (hexOrColor.startsWith('#')) {
    let hex = hexOrColor.slice(1);
    if (hex.length === 3) {
      hex = hex.split('').map(c => c + c).join('');
    }
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  }
  return hexOrColor;
}

function refreshFxCache(): void {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - lastFxCheckTime > 250) {
    lastFxCheckTime = now;
    const s = SettingsManager.load().videoGraphics;
    cachedUltraOpt = !!s?.ultraOptimization;
    cachedLowFx = !!(s?.ultraOptimization || s?.maxOptimization || s?.disableCanvasShadows);
  }
}

export function isLowFxMode(): boolean {
  refreshFxCache();
  return cachedLowFx;
}

export function isUltraOptimizationMode(): boolean {
  refreshFxCache();
  return cachedUltraOpt;
}

export function drawAdditiveGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number = 0.75
): void {
  if (alpha <= 0.01 || radius <= 1 || isLowFxMode()) return;
  const sprite = getGlowSprite(color, radius);
  if (!sprite) return;

  const prevAlpha = ctx.globalAlpha;
  const prevOp = ctx.globalCompositeOperation;
  // For small glows, regular alpha compositing on the pre-baked radial sprite avoids
  // expensive GPU blend-mode barriers while looking crisp and luminous.
  if (radius >= 38 && prevOp !== 'lighter') {
    ctx.globalCompositeOperation = 'lighter';
  }
  ctx.globalAlpha = Math.min(1, Math.max(0, alpha)) * prevAlpha;
  ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
  if (ctx.globalCompositeOperation !== prevOp) {
    ctx.globalCompositeOperation = prevOp;
  }
  ctx.globalAlpha = prevAlpha;
}

/**
 * Draws a sharp multi-layered energy beam without expensive shadowBlur.
 */
export function drawLayeredBeam(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  outerColor: string,
  midColor: string,
  coreColor: string,
  alpha: number = 1
): void {
  const prevAlpha = ctx.globalAlpha;
  const prevOp = ctx.globalCompositeOperation;
  const prevCap = ctx.lineCap;
  const prevStroke = ctx.strokeStyle;
  const prevWidth = ctx.lineWidth;

  ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';

  ctx.globalAlpha = alpha * 0.28 * prevAlpha;
  ctx.strokeStyle = outerColor;
  ctx.lineWidth = width * 1.85;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.globalAlpha = alpha * 0.72 * prevAlpha;
  ctx.strokeStyle = midColor;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha * prevAlpha;
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = Math.max(2, width * 0.38);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.globalCompositeOperation = prevOp;
  ctx.globalAlpha = prevAlpha;
  ctx.lineCap = prevCap;
  ctx.strokeStyle = prevStroke;
  ctx.lineWidth = prevWidth;
}

/**
 * Draws drifting low-lying atmospheric ground mist across the bottom of the arena.
 */
export function drawGroundMist(
  ctx: CanvasRenderingContext2D,
  time: number,
  camY: number,
  baseY: number,
  color: string,
  opacity: number = 0.22
): void {
  const screenY = baseY - camY;
  if (screenY < -140 || screenY > GAME_HEIGHT + 160) return;

  ctx.save();
  const mistKey = `mist_${color}_${Math.round(opacity * 100)}`;
  const mistSprite = getVerticalGradientSprite(mistKey, [
    [0, 'rgba(0, 0, 0, 0)'],
    [0.55, withAlpha(color, opacity * 0.55)],
    [1, withAlpha(color, opacity)]
  ]);
  if (mistSprite) {
    ctx.drawImage(mistSprite, 0, screenY - 95, GAME_WIDTH, 130);
  }

  // Drifting mist wisps
  ctx.fillStyle = withAlpha(color, opacity * 0.45);
  const wispCount = isLowFxMode() ? 3 : 6;
  for (let i = 0; i < wispCount; i++) {
    const speed = i % 2 === 0 ? 22 : -18;
    const wx = ((i * 310 + time * speed) % (GAME_WIDTH + 480) + (GAME_WIDTH + 480)) % (GAME_WIDTH + 480) - 240;
    const wy = screenY - 12 + Math.sin(time * 0.9 + i * 1.7) * 8;
    ctx.beginPath();
    ctx.ellipse(wx, wy, 190 + (i % 3) * 40, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws subtle dark gothic silhouettes/chains framing the extreme edges of the viewport.
 */
export function drawForegroundFrame(
  ctx: CanvasRenderingContext2D,
  time: number,
  accentColor: string = '#020617'
): void {
  ctx.save();
  // Cached lateral dark framing gradients
  const leftSprite = getHorizontalGradientSprite('frame_left', [
    [0, 'rgba(2, 6, 23, 0.62)'],
    [1, 'rgba(2, 6, 23, 0)']
  ], 95);
  if (leftSprite) {
    ctx.drawImage(leftSprite, 0, 0, 95, GAME_HEIGHT);
  }

  const rightSprite = getHorizontalGradientSprite('frame_right', [
    [0, 'rgba(2, 6, 23, 0)'],
    [1, 'rgba(2, 6, 23, 0.62)']
  ], 95);
  if (rightSprite) {
    ctx.drawImage(rightSprite, GAME_WIDTH - 95, 0, 95, GAME_HEIGHT);
  }

  // Hanging gothic chains at top corners (batched into 2 draw calls, zero array/object allocations)
  const swayL = Math.sin(time * 1.1) * 4;
  const swayR = Math.sin(time * 1.1 + 1.8) * 4;
  ctx.strokeStyle = withAlpha(accentColor, 0.48);
  ctx.lineWidth = 3;

  const xs0 = 46, len0 = 145, sw0 = swayL;
  const xs1 = 84, len1 = 92, sw1 = swayL * 0.7;
  const xs2 = GAME_WIDTH - 46, len2 = 145, sw2 = swayR;
  const xs3 = GAME_WIDTH - 84, len3 = 92, sw3 = swayR * 0.7;

  ctx.beginPath();
  ctx.moveTo(xs0, 0); ctx.quadraticCurveTo(xs0 + sw0, len0 * 0.55, xs0 + sw0 * 1.3, len0);
  ctx.moveTo(xs1, 0); ctx.quadraticCurveTo(xs1 + sw1, len1 * 0.55, xs1 + sw1 * 1.3, len1);
  ctx.moveTo(xs2, 0); ctx.quadraticCurveTo(xs2 + sw2, len2 * 0.55, xs2 + sw2 * 1.3, len2);
  ctx.moveTo(xs3, 0); ctx.quadraticCurveTo(xs3 + sw3, len3 * 0.55, xs3 + sw3 * 1.3, len3);

  for (let y = 14; y < len0; y += 18) {
    const lx0 = xs0 + sw0 * (y / len0) * 1.15;
    ctx.moveTo(lx0 + 4, y);
    ctx.ellipse(lx0, y, 4, 7, 0, 0, Math.PI * 2);
    const lx2 = xs2 + sw2 * (y / len2) * 1.15;
    ctx.moveTo(lx2 + 4, y);
    ctx.ellipse(lx2, y, 4, 7, 0, 0, Math.PI * 2);
  }
  for (let y = 14; y < len1; y += 18) {
    const lx1 = xs1 + sw1 * (y / len1) * 1.15;
    ctx.moveTo(lx1 + 4, y);
    ctx.ellipse(lx1, y, 4, 7, 0, 0, Math.PI * 2);
    const lx3 = xs3 + sw3 * (y / len3) * 1.15;
    ctx.moveTo(lx3 + 4, y);
    ctx.ellipse(lx3, y, 4, 7, 0, 0, Math.PI * 2);
  }
  ctx.stroke();
  ctx.restore();
}
