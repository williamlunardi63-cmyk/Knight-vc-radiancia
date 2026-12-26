import { BossPhase } from './types';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type BossHudTheme = 'radiance' | 'atomic' | 'knight' | 'moonlord' | 'aura_eterna';

export interface BossHudMetadata {
  name: string;
  title: string;
  theme: BossHudTheme;
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return !(
    b.x > a.x + a.w ||
    b.x + b.w < a.x ||
    b.y > a.y + a.h ||
    b.y + b.h < a.y
  );
}

export function circleIntersectsRect(cx: number, cy: number, r: number, rect: Rect): boolean {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}

function segmentsIntersect(
  p0x: number, p0y: number, p1x: number, p1y: number,
  p2x: number, p2y: number, p3x: number, p3y: number
): boolean {
  const s1x = p1x - p0x;
  const s1y = p1y - p0y;
  const s2x = p3x - p2x;
  const s2y = p3y - p2y;

  const denom = -s2x * s1y + s1x * s2y;
  if (Math.abs(denom) < 0.0001) return false;

  const s = (-s1y * (p0x - p2x) + s1x * (p0y - p2y)) / denom;
  const t = (s2x * (p0y - p2y) - s2y * (p0x - p2x)) / denom;

  return s >= 0 && s <= 1 && t >= 0 && t <= 1;
}

export function lineIntersectsRect(
  x1: number, y1: number, x2: number, y2: number,
  rect: Rect
): boolean {
  if (x1 >= rect.x && x1 <= rect.x + rect.w && y1 >= rect.y && y1 <= rect.y + rect.h) return true;
  if (x2 >= rect.x && x2 <= rect.x + rect.w && y2 >= rect.y && y2 <= rect.y + rect.h) return true;

  if (segmentsIntersect(x1, y1, x2, y2, rect.x, rect.y, rect.x + rect.w, rect.y)) return true;
  if (segmentsIntersect(x1, y1, x2, y2, rect.x + rect.w, rect.y, rect.x + rect.w, rect.y + rect.h)) return true;
  if (segmentsIntersect(x1, y1, x2, y2, rect.x + rect.w, rect.y + rect.h, rect.x, rect.y + rect.h)) return true;
  if (segmentsIntersect(x1, y1, x2, y2, rect.x, rect.y + rect.h, rect.x, rect.y)) return true;

  return false;
}

/**
 * Reusable weighted random attack selector with recent-history anti-repetition suppression.
 */
export class AntiRepetitionSelector<T extends string> {
  private history: T[] = [];

  constructor(
    private readonly maxHistory: number = 3,
    private readonly immediatePenalty: number = 0.08,
    private readonly recentPenalty: number = 0.25
  ) {}

  pick(weights: Partial<Record<T, number>>, fallback: T): T {
    const entries: { key: T; weight: number }[] = [];
    let total = 0;

    for (const rawKey in weights) {
      const key = rawKey as T;
      let w = weights[key] ?? 0;
      if (w <= 0) continue;

      if (this.history.length > 0 && this.history[this.history.length - 1] === key) {
        w *= this.immediatePenalty;
      } else if (this.history.includes(key)) {
        w *= this.recentPenalty;
      }

      if (w > 0) {
        entries.push({ key, weight: w });
        total += w;
      }
    }

    if (entries.length === 0 || total <= 0) {
      this.record(fallback);
      return fallback;
    }

    let roll = Math.random() * total;
    for (const entry of entries) {
      roll -= entry.weight;
      if (roll <= 0) {
        this.record(entry.key);
        return entry.key;
      }
    }

    const last = entries[entries.length - 1].key;
    this.record(last);
    return last;
  }

  record(attack: T): void {
    this.history.push(attack);
    if (this.history.length > this.maxHistory) {
      this.history.shift();
    }
  }

  getHistory(): readonly T[] {
    return this.history;
  }

  clear(): void {
    this.history = [];
  }
}

export interface BossFxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  alpha: number;
  shape: 'circle' | 'feather' | 'spark';
}

/**
 * Shared lightweight boss particle pool for ambient plumes, bursts, and phase transitions.
 */
export class BossParticlePool {
  items: BossFxParticle[] = [];

  constructor(private readonly maxCount: number = 90) {}

  emit(particle: Omit<BossFxParticle, 'alpha'>): void {
    if (this.items.length >= this.maxCount) {
      this.items.shift();
    }
    this.items.push({ ...particle, alpha: 1 });
  }

  emitBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    speed: number = 220,
    size: number = 5,
    maxLife: number = 0.65,
    shape: BossFxParticle['shape'] = 'circle'
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const mag = (0.35 + Math.random() * 0.65) * speed;
      this.emit({
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag,
        life: 0,
        maxLife: maxLife * (0.7 + Math.random() * 0.5),
        color,
        size: size * (0.7 + Math.random() * 0.6),
        shape
      });
    }
  }

  update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.items.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = Math.max(0, 1 - p.life / p.maxLife);
    }
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0): void {
    if (this.items.length === 0) return;
    ctx.save();
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      if (p.alpha <= 0.01) continue;
      const drawY = p.y - camY;
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      if (p.shape === 'feather') {
        ctx.beginPath();
        ctx.ellipse(p.x, drawY, p.size, p.size * 2.1, p.life * 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'spark') {
        ctx.beginPath();
        ctx.moveTo(p.x, drawY - p.size * 1.4);
        ctx.lineTo(p.x + p.size * 0.7, drawY);
        ctx.lineTo(p.x, drawY + p.size * 1.4);
        ctx.lineTo(p.x - p.size * 0.7, drawY);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, drawY, p.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  clear(): void {
    this.items = [];
  }
}

export function formatBossPhaseTitle(phase: BossPhase, phaseMap: Partial<Record<BossPhase, string>>, fallback: string): string {
  return phaseMap[phase] ?? fallback;
}
