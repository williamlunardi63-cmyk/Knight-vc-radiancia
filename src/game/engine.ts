import { GAME_WIDTH, GAME_HEIGHT, GRAVITY, MAX_FALL_SPEED, MOVE_SPEED, JUMP_VELOCITY, DOUBLE_JUMP_VELOCITY, DASH_SPEED, DASH_DURATION, DASH_COOLDOWN, ATTACK_DURATION, ATTACK_COOLDOWN, POGO_BOUNCE, MAX_HEALTH, MAX_SOUL, SOUL_PER_HIT, SOUL_COST, FOCUS_TIME } from './constants';
import { Input } from './input';
import { AudioManager } from '../audio/AudioManager';
import { CharmManager } from '../charms/manager';
import { ComputedCharmModifiers } from '../charms/types';
import { AbilityManager } from './abilities';
import { BossAI } from './boss/BossAI';
import { AbsoluteKnightAI } from './boss/AbsoluteKnightAI';
import { MoonLordAI } from './boss/MoonLordAI';
import { AuraEternaAI } from './boss/AuraEternaAI';
import { BossManager } from './boss/BossRegistry';
import { AbsoluteKnightArena } from './boss/AbsoluteKnightArena';
import { ArenaManager } from './boss/ArenaManager';
import { AuraEternaArena } from './boss/AuraEternaArena';
import { MoonLordArena } from './boss/MoonLordArena';
import { drawSelectedBackground } from './backgrounds';
import { BossPhase, BossAttackType, BOSS_TOTAL_HEALTH } from './boss/types';
import { DamageSystem } from './damage/DamageSystem';
import { ParrySystem } from './boss/ParrySystem';
import { CombatFxManager } from './combatFx';
import { SettingsManager } from './settings';
import { PantheonManager } from './pantheon/PantheonManager';

import { VideoRecorder } from '../utils/videoRecorder';

export enum PlayerState {
  NORMAL = 'NORMAL',
  DASHING = 'DASHING',
  SHADE_DASHING = 'SHADE_DASHING',
  DIVING = 'DIVING',
  DESCENDING_DARK = 'DESCENDING_DARK',
  STUNNED = 'STUNNED',
  HURT = 'HURT',
}

export const SHADE_CLOAK_DURATION = 0.28;
export const SHADE_CLOAK_INVULN_START = 0.0;
export const SHADE_CLOAK_INVULN_END = 0.28;
export const SHADE_CLOAK_COOLDOWN = 1.5;
export const SHADE_CLOAK_SPEED = 1520;

export const DIVE_STALL_TIME = 0.12;
export const DIVE_FALL_SPEED = 1900;
export const DIVE_IMPACT_INVULN = 0.45;
export const DESOLATE_DIVE_DAMAGE = 45;
export const DESCENDING_DARK_DAMAGE = 75;

export type GameState = {
  playerHealth: number;
  playerMaxHealth: number;
  playerLifeblood: number;
  playerSoul: number;
  bossHealth: number;
  bossMaxHealth: number;
  bossPhase: BossPhase;
  phaseName: string;
  isGameOver: boolean;
  isVictory: boolean;
  equippedCharms: string[];
  shadeCloakCooldown: number;
  shadeCloakMaxCooldown: number;
  hasShadeCloak: boolean;
  hasDive: boolean;
  isDescendingDark: boolean;
  playerState: PlayerState;
  playerInvulnerable: boolean;
  playerInvulnTimer: number;
  playerInvulnReason: string;
  bossInvulnerable: boolean;
  bossInvulnTimer: number;
};

function segmentsIntersect(
  p0_x: number, p0_y: number, p1_x: number, p1_y: number,
  p2_x: number, p2_y: number, p3_x: number, p3_y: number
): boolean {
  const s1_x = p1_x - p0_x;
  const s1_y = p1_y - p0_y;
  const s2_x = p3_x - p2_x;
  const s2_y = p3_y - p2_y;

  const denom = -s2_x * s1_y + s1_x * s2_y;
  if (Math.abs(denom) < 0.0001) return false;

  const s = (-s1_y * (p0_x - p2_x) + s1_x * (p0_y - p2_y)) / denom;
  const t = ( s2_x * (p0_y - p2_y) - s2_y * (p0_x - p2_x)) / denom;

  return s >= 0 && s <= 1 && t >= 0 && t <= 1;
}

function lineSegmentIntersectsRect(
  x1: number, y1: number, x2: number, y2: number,
  rx: number, ry: number, rw: number, rh: number
): boolean {
  // Check if either end point is inside
  if (x1 >= rx && x1 <= rx + rw && y1 >= ry && y1 <= ry + rh) return true;
  if (x2 >= rx && x2 <= rx + rw && y2 >= ry && y2 <= ry + rh) return true;

  // Check 4 edges
  if (segmentsIntersect(x1, y1, x2, y2, rx, ry, rx + rw, ry)) return true;
  if (segmentsIntersect(x1, y1, x2, y2, rx + rw, ry, rx + rw, ry + rh)) return true;
  if (segmentsIntersect(x1, y1, x2, y2, rx + rw, ry + rh, rx, ry + rh)) return true;
  if (segmentsIntersect(x1, y1, x2, y2, rx, ry + rh, rx, ry)) return true;

  return false;
}

export function rectIntersect(r1: { x: number; y: number; w: number; h: number }, r2: { x: number; y: number; w: number; h: number }) {
  return !(r2.x > r1.x + r1.w || 
           r2.x + r2.w < r1.x || 
           r2.y > r1.y + r1.h ||
           r2.y + r2.h < r1.y);
}

export class Particle {
  constructor(
    public x: number, public y: number, 
    public vx: number, public vy: number,
    public color: string, 
    public life: number, public maxLife: number, 
    public size: number,
    public shape: 'square' | 'circle' | 'feather' | 'spore' = 'square'
  ) {}

  update(dt: number) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.life <= 0 || this.x < -40 || this.x > GAME_WIDTH + 40 || this.y < -4000 || this.y > GAME_HEIGHT + 100) return;
    const alpha = Math.max(0, this.life / this.maxLife);
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    
    if (this.shape === 'circle' || this.shape === 'spore') {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.shape === 'feather') {
      ctx.beginPath();
      ctx.ellipse(this.x, this.y, this.size, this.size * 2.5, Math.PI / 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
    }
    ctx.restore();
  }
}

export class PlayerHitbox {
  destroyed = false;
  hasHitBoss = false;
  hitCount = 0;
  lastHitTime = -999;

  constructor(
    public x: number, public y: number, 
    public w: number, public h: number,
    public vx: number, public vy: number,
    public maxTime: number,
    public type: string,
    public damage: number,
    public facing: number = 1,
    public timer: number = 0,
    public scale: number = 1.0
  ) {}

  get active() { return this.timer < this.maxTime && !this.destroyed; }

  update(dt: number) {
    this.timer += dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.timer >= this.maxTime) this.destroyed = true;
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (!this.active || this.x + this.w < -100 || this.x > GAME_WIDTH + 100) return;
    ctx.save();
    const progress = this.timer / this.maxTime;
    const alpha = Math.max(0, 1 - progress);
    
    if (this.type === 'nail_side') {
      const visualScale = Math.min(1.42, Math.max(0.85, this.scale));
      ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
      ctx.scale(this.facing * visualScale, visualScale);
      
      // Sinergia Ferrão Longo + Marca do Orgulho (Proporção elegante e equilibrada)
      if (this.scale >= 1.25) {
        ctx.strokeStyle = `rgba(96, 165, 250, ${alpha * 0.65})`;
        ctx.lineWidth = 14 * (1 - progress * 0.35);
        ctx.shadowColor = '#60a5fa';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(-10, 0, 50, -Math.PI * 0.46, Math.PI * 0.46, false);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // 1. Corpo em Crescente da Lâmina (Design Nítido e Clássico de Hollow Knight)
      const bladeGrad = ctx.createLinearGradient(-10, -40, 38, 40);
      bladeGrad.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.98})`);
      bladeGrad.addColorStop(0.5, `rgba(241, 245, 249, ${alpha * 0.92})`);
      bladeGrad.addColorStop(1, `rgba(186, 230, 253, ${alpha * 0.85})`);
      
      ctx.fillStyle = bladeGrad;
      ctx.beginPath();
      ctx.arc(-8, 0, 45, -Math.PI * 0.44, Math.PI * 0.44, false);
      ctx.arc(-18, 0, 36, Math.PI * 0.40, -Math.PI * 0.40, true);
      ctx.closePath();
      ctx.fill();

      // Borda afiada luminosa
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.98})`;
      ctx.lineWidth = 3.5 * (1 - progress * 0.4);
      ctx.beginPath();
      ctx.arc(-8, 0, 45, -Math.PI * 0.44, Math.PI * 0.44, false);
      ctx.stroke();

      // Linhas de velocidade aerodinâmicas (Speed Streaks)
      ctx.strokeStyle = `rgba(224, 242, 254, ${alpha * 0.75})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-8, 0, 49, -Math.PI * 0.36, Math.PI * 0.36, false);
      ctx.stroke();

      // Faísca cintilante na ponta do golpe
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(36, 0, 6 * (1 - progress), 0, Math.PI * 2);
      ctx.fill();

    } else if (this.type === 'nail_slash_2') {
      const visualScale = Math.min(1.42, Math.max(0.85, this.scale));
      ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
      ctx.scale(this.facing * visualScale, visualScale);
      
      if (this.scale >= 1.25) {
        ctx.strokeStyle = `rgba(147, 197, 253, ${alpha * 0.7})`;
        ctx.lineWidth = 15 * (1 - progress * 0.35);
        ctx.shadowColor = '#93c5fd';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(-6, 6, 52, Math.PI * 0.36, -Math.PI * 0.56, true);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Corte Ascendente em Crescente Invertido (Backhand Arc)
      const slash2Grad = ctx.createLinearGradient(-10, 30, 35, -35);
      slash2Grad.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.98})`);
      slash2Grad.addColorStop(0.5, `rgba(224, 242, 254, ${alpha * 0.92})`);
      slash2Grad.addColorStop(1, `rgba(56, 189, 248, ${alpha * 0.85})`);

      ctx.fillStyle = slash2Grad;
      ctx.beginPath();
      ctx.arc(-6, 6, 46, Math.PI * 0.34, -Math.PI * 0.54, true);
      ctx.arc(-16, 6, 36, -Math.PI * 0.50, Math.PI * 0.30, false);
      ctx.closePath();
      ctx.fill();

      // Borda branca pura
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.98})`;
      ctx.lineWidth = 3.5 * (1 - progress * 0.4);
      ctx.beginPath();
      ctx.arc(-6, 6, 46, Math.PI * 0.34, -Math.PI * 0.54, true);
      ctx.stroke();

      // Linha de rastro etéreo azul
      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.8})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(-6, 6, 50, Math.PI * 0.28, -Math.PI * 0.48, true);
      ctx.stroke();

      // Faísca ascendente
      ctx.fillStyle = `rgba(224, 242, 254, ${alpha})`;
      ctx.beginPath();
      ctx.arc(28, -25, 6 * (1 - progress), 0, Math.PI * 2);
      ctx.fill();

    } else if (this.type === 'nail_finisher') {
      const visualScale = Math.min(1.42, Math.max(0.85, this.scale));
      ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
      ctx.scale(this.facing * visualScale, visualScale);
      
      // Golpe Finalizador Pesado - Crescente Dourado Radiante
      const finGrad = ctx.createLinearGradient(-15, -35, 45, 35);
      finGrad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      finGrad.addColorStop(0.4, `rgba(254, 240, 138, ${alpha * 0.95})`);
      finGrad.addColorStop(1, `rgba(245, 158, 11, ${alpha * 0.85})`);

      ctx.fillStyle = finGrad;
      ctx.beginPath();
      ctx.arc(-10, 0, 55, -Math.PI * 0.50, Math.PI * 0.50, false);
      ctx.arc(-22, 0, 42, Math.PI * 0.46, -Math.PI * 0.46, true);
      ctx.closePath();
      ctx.fill();

      // Borda dourada com brilho divino
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 4 * (1 - progress * 0.35);
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(-10, 0, 55, -Math.PI * 0.50, Math.PI * 0.50, false);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Arco de velocidade radiante
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.85})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(-10, 0, 60, -Math.PI * 0.42, Math.PI * 0.42, false);
      ctx.stroke();

      // Explosão de faísca no impacto do corte pesado
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(44, 0, 9 * (1 - progress), 0, Math.PI * 2);
      ctx.fill();

    } else if (this.type === 'nail_up') {
      const visualScale = Math.min(1.42, Math.max(0.85, this.scale));
      ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
      ctx.scale(visualScale, visualScale);
      
      if (this.scale >= 1.25) {
        ctx.strokeStyle = `rgba(96, 165, 250, ${alpha * 0.65})`;
        ctx.lineWidth = 14 * (1 - progress * 0.35);
        ctx.shadowColor = '#60a5fa';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, 8, 54, -Math.PI * 0.96, -Math.PI * 0.04, false);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Corte para Cima em Crescente Celeste
      const upGrad = ctx.createLinearGradient(-35, 10, 35, -45);
      upGrad.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.98})`);
      upGrad.addColorStop(0.5, `rgba(241, 245, 249, ${alpha * 0.92})`);
      upGrad.addColorStop(1, `rgba(186, 230, 253, ${alpha * 0.85})`);

      ctx.fillStyle = upGrad;
      ctx.beginPath();
      ctx.arc(0, 8, 48, -Math.PI * 0.94, -Math.PI * 0.06, false);
      ctx.arc(0, 18, 38, -Math.PI * 0.10, -Math.PI * 0.90, true);
      ctx.closePath();
      ctx.fill();

      // Borda do topo
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.98})`;
      ctx.lineWidth = 3.5 * (1 - progress * 0.4);
      ctx.beginPath();
      ctx.arc(0, 8, 48, -Math.PI * 0.94, -Math.PI * 0.06, false);
      ctx.stroke();

      // Rastro de velocidade superior
      ctx.strokeStyle = `rgba(203, 213, 225, ${alpha * 0.8})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 8, 52, -Math.PI * 0.84, -Math.PI * 0.16, false);
      ctx.stroke();

      // Faísca ascendente no ápice
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -38, 6 * (1 - progress), 0, Math.PI * 2);
      ctx.fill();

    } else if (this.type === 'nail_down') {
      const visualScale = Math.min(1.42, Math.max(0.85, this.scale));
      ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
      ctx.scale(visualScale, visualScale);
      
      if (this.scale >= 1.25) {
        ctx.strokeStyle = `rgba(96, 165, 250, ${alpha * 0.65})`;
        ctx.lineWidth = 14 * (1 - progress * 0.35);
        ctx.shadowColor = '#60a5fa';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, -8, 52, Math.PI * 0.04, Math.PI * 0.96, false);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Corte para Baixo (Pogo Strike) em Crescente Descendente
      const downGrad = ctx.createLinearGradient(-35, -10, 35, 45);
      downGrad.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.98})`);
      downGrad.addColorStop(0.5, `rgba(241, 245, 249, ${alpha * 0.92})`);
      downGrad.addColorStop(1, `rgba(186, 230, 253, ${alpha * 0.85})`);

      ctx.fillStyle = downGrad;
      ctx.beginPath();
      ctx.arc(0, -8, 46, Math.PI * 0.06, Math.PI * 0.94, false);
      ctx.arc(0, -18, 36, Math.PI * 0.90, Math.PI * 0.10, true);
      ctx.closePath();
      ctx.fill();

      // Borda inferior
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.98})`;
      ctx.lineWidth = 3.5 * (1 - progress * 0.4);
      ctx.beginPath();
      ctx.arc(0, -8, 46, Math.PI * 0.06, Math.PI * 0.94, false);
      ctx.stroke();

      // Rastro de velocidade do pogo
      ctx.strokeStyle = `rgba(203, 213, 225, ${alpha * 0.8})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -8, 50, Math.PI * 0.16, Math.PI * 0.84, false);
      ctx.stroke();

    } else if (this.type === 'grubberfly_beam') {
      ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
      ctx.scale(this.facing, 1);
      ctx.fillStyle = `rgba(254, 240, 138, ${alpha * 0.85})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, this.w / 2, this.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

    } else if (this.type === 'spell_soul') {
      ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
      ctx.scale(this.facing, 1);
      
      // Authentic Hollow Knight Shamanic Soul Visage / Shade Soul
      const pulse = Math.sin(this.timer * 28) * 3;
      
      // 1. Deep Void Outer Corona
      const soulGrad = ctx.createRadialGradient(15, 0, 4, -10, 0, this.w / 2 + 16);
      soulGrad.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.98})`);
      soulGrad.addColorStop(0.25, `rgba(216, 180, 254, ${alpha * 0.9})`);
      soulGrad.addColorStop(0.55, `rgba(147, 51, 234, ${alpha * 0.65})`);
      soulGrad.addColorStop(0.85, `rgba(30, 27, 75, ${alpha * 0.4})`);
      soulGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');

      ctx.fillStyle = soulGrad;
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.ellipse(0, 0, this.w / 2 + pulse, this.h / 2 + pulse * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Trailing Undulating Shamanic Mantle & Ribbons
      ctx.shadowBlur = 0;
      for (let t = 0; t < 4; t++) {
        const ribbonY = (t - 1.5) * 7;
        const wave = Math.sin(this.timer * 32 + t * 1.6) * 11;
        ctx.strokeStyle = t % 2 === 0 ? `rgba(192, 132, 252, ${alpha * 0.85})` : `rgba(248, 250, 252, ${alpha * 0.9})`;
        ctx.lineWidth = 4.5 - t * 0.6;
        ctx.beginPath();
        ctx.moveTo(-10, ribbonY);
        ctx.bezierCurveTo(-this.w * 0.35, ribbonY + wave, -this.w * 0.65, ribbonY - wave * 1.2, -this.w * 0.95, ribbonY + wave * 0.8);
        ctx.stroke();
      }

      // 3. Shamanic Spirit Mask Core (Snail Shaman Skull Profile)
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.96})`;
      ctx.beginPath();
      ctx.ellipse(12, 0, this.w * 0.3, this.h * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();

      // Mask Horns / Shell Crest
      ctx.beginPath();
      ctx.moveTo(10, -12);
      ctx.quadraticCurveTo(18, -20, 26, -16);
      ctx.quadraticCurveTo(20, -10, 16, -6);
      ctx.moveTo(10, 12);
      ctx.quadraticCurveTo(18, 20, 26, 16);
      ctx.quadraticCurveTo(20, 10, 16, 6);
      ctx.fill();

      // 4. Piercing Void Hollow Eyes
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.ellipse(16, -5.5, 4.5, 6.5, -0.25, 0, Math.PI * 2);
      ctx.ellipse(16, 5.5, 4.5, 6.5, 0.25, 0, Math.PI * 2);
      ctx.fill();

      // White Glint inside Void Eyes
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(17.5, -5.5, 1.2, 0, Math.PI * 2);
      ctx.arc(17.5, 5.5, 1.2, 0, Math.PI * 2);
      ctx.fill();

    } else if (this.type === 'spell_shriek') {
      ctx.save();
      const cx = this.x + this.w / 2;
      const cy = this.y + this.h / 2;
      
      // Authentic Howling Wraiths / Abyss Shriek (Ascending Screaming Souls)
      const grad = ctx.createRadialGradient(cx, cy + 30, 15, cx, cy - 20, this.w * 0.85);
      grad.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.95})`);
      grad.addColorStop(0.3, `rgba(192, 132, 252, ${alpha * 0.8})`);
      grad.addColorStop(0.65, `rgba(107, 33, 168, ${alpha * 0.55})`);
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      
      ctx.fillStyle = grad;
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 30;
      ctx.beginPath();
      ctx.ellipse(cx, cy, this.w / 2 * (0.85 + Math.sin(this.timer * 25) * 0.15), this.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ascending Spirit Pillars
      ctx.shadowBlur = 0;
      for (let i = -2; i <= 2; i++) {
        const xOffset = i * (this.w / 5);
        const wave = Math.sin(this.timer * 35 + i * 1.5) * 16;
        ctx.strokeStyle = i % 2 === 0 ? `rgba(255, 255, 255, ${alpha * 0.9})` : `rgba(216, 180, 254, ${alpha * 0.75})`;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(cx + xOffset, cy + this.h / 2);
        ctx.bezierCurveTo(
          cx + xOffset + wave, cy + 20,
          cx + xOffset - wave, cy - this.h / 3,
          cx + xOffset + wave * 0.8, cy - this.h / 2 - 30
        );
        ctx.stroke();

        // Screaming Spirit Mask at the top of each pillar
        const topY = cy - this.h / 2 + Math.abs(i) * 18 - 15;
        ctx.fillStyle = `rgba(248, 250, 252, ${alpha * 0.92})`;
        ctx.beginPath();
        ctx.ellipse(cx + xOffset, topY, 12, 18, 0, 0, Math.PI * 2);
        ctx.fill();

        // Hollow howling mouth & eyes
        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.ellipse(cx + xOffset - 4, topY - 3, 2.5, 4.5, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + xOffset + 4, topY - 3, 2.5, 4.5, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + xOffset, topY + 6, 3.5, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

    } else if (this.type === 'dream_nail_slash') {
      ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
      ctx.scale(this.facing * this.scale, this.scale);

      // Radiant Dream Essence sweep arc (Pink + Gold with ethereal flower petals)
      const arcR = 58 * (1 + progress * 0.25);

      // Outer shimmering dream aura
      ctx.strokeStyle = `rgba(244, 114, 182, ${alpha * 0.9})`;
      ctx.lineWidth = 26 * (1 - progress * 0.6);
      ctx.shadowColor = '#f472b6';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.arc(-15, 0, arcR + 10, -Math.PI * 0.52, Math.PI * 0.52, false);
      ctx.stroke();

      // Golden core crescent
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.95})`;
      ctx.lineWidth = 14 * (1 - progress * 0.5);
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(-15, 0, arcR, -Math.PI * 0.48, Math.PI * 0.48, false);
      ctx.stroke();

      // Pure white razor-sharp dream cut
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 5;
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(-15, 0, arcR + 4, -Math.PI * 0.42, Math.PI * 0.42, false);
      ctx.stroke();

      // Orbiting dream flower sparks
      for (let p = -2; p <= 2; p++) {
        const pAngle = p * 0.35;
        const px = -15 + Math.cos(pAngle) * (arcR + 12);
        const py = Math.sin(pAngle) * (arcR + 12);
        ctx.fillStyle = p % 2 === 0 ? `rgba(254, 240, 138, ${alpha})` : `rgba(244, 114, 182, ${alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, 4.5 * (1 - progress), 0, Math.PI * 2);
        ctx.fill();
      }

    } else if (this.type === 'fluke_maggot') {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(this.x + this.w/2, this.y + this.h/2, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.stroke();

    } else if (this.type === 'minion_fireball') {
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(this.x + this.w/2, this.y + this.h/2, 7, 0, Math.PI * 2);
      ctx.fill();

    } else if (this.type === 'desolate_dive_impact') {
      ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
      const ringR = (this.w / 2) * (0.2 + progress * 0.8);

      // Glowing cyan-white shockwave ring
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
      ctx.lineWidth = 10 * (1 - progress);
      ctx.beginPath();
      ctx.ellipse(0, 0, ringR, ringR * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Translucent inner soul flash
      ctx.fillStyle = `rgba(192, 132, 252, ${alpha * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, ringR * 0.85, ringR * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();

      // Energy spikes erupting upward
      ctx.strokeStyle = `rgba(224, 242, 254, ${alpha * 0.8})`;
      ctx.lineWidth = 3;
      const spikeCount = 6;
      for (let i = 0; i < spikeCount; i++) {
        const sx = -ringR * 0.8 + (i / (spikeCount - 1)) * (ringR * 1.6);
        const sh = 35 * Math.sin((i / (spikeCount - 1)) * Math.PI) * (1 - progress);
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, -sh);
        ctx.stroke();
      }

    } else if (this.type === 'descending_dark_impact') {
      ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
      const darkR = (this.w / 2) * (0.2 + progress * 0.8);

      // Deep obsidian void base
      ctx.fillStyle = `rgba(2, 6, 23, ${alpha * 0.92})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, darkR, darkR * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Outer purple shadow boundary
      ctx.strokeStyle = `rgba(168, 85, 247, ${alpha * 0.95})`;
      ctx.lineWidth = 12 * (1 - progress);
      ctx.beginPath();
      ctx.ellipse(0, 0, darkR, darkR * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Ascending Void Pillars
      const pillarProg = Math.sin(progress * Math.PI);
      const pillarH = 150 * pillarProg;
      
      // Central massive dark pillar
      ctx.fillStyle = `rgba(15, 23, 42, ${alpha * 0.95})`;
      ctx.fillRect(-22, -pillarH, 44, pillarH);
      ctx.strokeStyle = `rgba(192, 132, 252, ${alpha})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(-22, -pillarH, 44, pillarH);

      // Left & Right flanking void tendril pillars
      const sideH = 110 * pillarProg;
      ctx.fillStyle = `rgba(30, 41, 59, ${alpha * 0.85})`;
      ctx.fillRect(-darkR * 0.65 - 15, -sideH, 30, sideH);
      ctx.fillRect(darkR * 0.65 - 15, -sideH, 30, sideH);
      ctx.strokeStyle = `rgba(147, 51, 234, ${alpha * 0.8})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(-darkR * 0.65 - 15, -sideH, 30, sideH);
      ctx.strokeRect(darkR * 0.65 - 15, -sideH, 30, sideH);

    } else if (this.type === 'cursor_slash') {
      ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
      ctx.rotate(this.facing);

      // Hollow Knight style sharp knife slash arc
      const slashRadius = 38 + progress * 14;
      
      // Outer slash edge glow
      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.95})`;
      ctx.lineWidth = 16 * (1 - progress * 0.5);
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(0, 0, slashRadius, -Math.PI * 0.75, Math.PI * 0.75, false);
      ctx.stroke();

      // Sharp pure-white blade core
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.98})`;
      ctx.lineWidth = 6 * (1 - progress * 0.4);
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(0, 0, slashRadius, -Math.PI * 0.65, Math.PI * 0.65, false);
      ctx.stroke();

      // Knife blade silhouette trail
      const bladeLen = 42 * (1 - progress * 0.3);
      ctx.fillStyle = `rgba(240, 249, 255, ${alpha * 0.9})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(0.4) * bladeLen, Math.sin(0.4) * bladeLen);
      ctx.lineTo(Math.cos(0) * (bladeLen + 8), 0);
      ctx.lineTo(Math.cos(-0.4) * bladeLen, Math.sin(-0.4) * bladeLen);
      ctx.closePath();
      ctx.fill();

      // Gleaming razor tip spark
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(Math.cos(0.5) * slashRadius, Math.sin(0.5) * slashRadius, 5 * (1 - progress), 0, Math.PI * 2);
      ctx.fill();

    } else if (this.type === 'cursor_homing_missile') {
      ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
      const angle = Math.atan2(this.vy, this.vx);
      ctx.rotate(angle);

      // Ethereal Homing Soul Comet Core
      const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
      coreGrad.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.98})`);
      coreGrad.addColorStop(0.35, `rgba(56, 189, 248, ${alpha * 0.95})`);
      coreGrad.addColorStop(0.7, `rgba(168, 85, 247, ${alpha * 0.8})`);
      coreGrad.addColorStop(1, 'rgba(147, 51, 234, 0)');

      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.ellipse(2, 0, 28, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Brilliant Soul Star Core
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(6, 0, 6, 0, Math.PI * 2);
      ctx.fill();

      // Dynamic Waving Comet Soul Ribbons
      ctx.lineWidth = 4;
      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.9})`;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.quadraticCurveTo(-28, Math.sin(this.timer * 35) * 12, -54, Math.sin(this.timer * 35 + 1) * 20);
      ctx.stroke();

      ctx.strokeStyle = `rgba(192, 132, 252, ${alpha * 0.9})`;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.quadraticCurveTo(-28, -Math.sin(this.timer * 35) * 12, -54, -Math.sin(this.timer * 35 + 1) * 20);
      ctx.stroke();

    } else if (this.type === 'cursor_ground_wave_left' || this.type === 'cursor_ground_wave_right') {
      ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
      const dir = this.type === 'cursor_ground_wave_right' ? 1 : -1;
      ctx.scale(dir, 1);

      // Surging seismic blade erupting from floor
      const waveGrad = ctx.createLinearGradient(-30, 40, 40, -60);
      waveGrad.addColorStop(0, `rgba(15, 23, 42, ${alpha * 0.95})`);
      waveGrad.addColorStop(0.5, `rgba(147, 51, 234, ${alpha * 0.85})`);
      waveGrad.addColorStop(0.85, `rgba(255, 255, 255, ${alpha * 0.95})`);
      waveGrad.addColorStop(1, `rgba(192, 132, 252, ${alpha * 0.9})`);

      ctx.fillStyle = waveGrad;
      ctx.beginPath();
      ctx.moveTo(-35, 45);
      ctx.lineTo(25, 45);
      ctx.lineTo(45, -40);
      ctx.quadraticCurveTo(15, -65, -15, -20);
      ctx.closePath();
      ctx.fill();

      // Sharp white crest
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 4;
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(-15, -20);
      ctx.quadraticCurveTo(15, -65, 45, -40);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export class Player {
  x = GAME_WIDTH / 2;
  y = GAME_HEIGHT - 160;
  w = 30;
  h = 50;
  vx = 0;
  vy = 0;
  facing = 1;
  
  health = MAX_HEALTH;
  maxHealth = MAX_HEALTH;
  lifeblood = 0;
  soul = 0;
  
  isGrounded = false;
  hasDoubleJump = true;
  canDash = true;
  
  // State Machine
  state: PlayerState = PlayerState.NORMAL;
  dashTimer = 0;
  dashCooldownTimer = 0;
  shadeCloakCooldownTimer = 0;
  
  // Dive / Descending Dark
  diveStallTimer = 0;
  diveType: 'desolate_dive' | 'descending_dark' = 'desolate_dive';
  diveStartX = 0;

  // Afterimages / Ghost Trail
  afterimages: { x: number; y: number; facing: number; alpha: number; maxAlpha: number; isShade: boolean }[] = [];
  afterimageSpawnTimer = 0;
  
  invulnTimer = 0;
  knockbackTimer = 0;
  attackCooldown = 0;
  focusTimer = 0;
  hitFlashTimer = 0;

  get isDashing(): boolean {
    return this.state === PlayerState.DASHING || this.state === PlayerState.SHADE_DASHING;
  }

  get isShadeInvulnerable(): boolean {
    if (this.state === PlayerState.SHADE_DASHING) {
      const elapsed = SHADE_CLOAK_DURATION - this.dashTimer;
      return elapsed >= SHADE_CLOAK_INVULN_START && elapsed <= SHADE_CLOAK_INVULN_END;
    }
    if (this.state === PlayerState.DIVING || this.state === PlayerState.DESCENDING_DARK) {
      return this.diveStallTimer <= 0; // Completely invulnerable while falling vertically
    }
    return false;
  }

  get isAnyInvulnerable(): boolean {
    return this.invulnTimer > 0 || this.isShadeInvulnerable;
  }

  // Timers & Stats
  doubleJumpAnimTimer = 0;
  attackAnimTimer = 0;
  hitImpactAnimTimer = 0;
  pogoRecoilAnimTimer = 0;
  attackType = 'nail_side';
  timeSinceLastHit = 0;

  // Squash & Stretch Kinematics
  squashX = 1.0;
  squashY = 1.0;

  // Smooth Articulated Nail Kinematics (Eliminating Teleports)
  nailAngle = 0.42;
  nailTargetAngle = 0.42;
  nailTrailHistory: { angle: number; alpha: number }[] = [];

  // Ferrão dos Sonhos (Dream Nail)
  isChargingDreamNail = false;
  dreamNailChargeTimer = 0;

  // 3-Hit Dynamic Combo String
  comboStep = 0; // 0: Slash 1, 1: Slash 2, 2: Heavy Finisher
  comboResetTimer = 0;

  // Counter Buff after Parry/Clash
  hasCounterBuff = false;
  counterBuffTimer = 0;

  // Safe respawn checkpoint coordinates (for Void / Spike fall recovery)
  lastSafeX = GAME_WIDTH / 2;
  lastSafeY = GAME_HEIGHT - 150;

  // Orbitals & Minions state
  dreamshieldAngle = 0;
  grimmchildTimer = 0;
  weaverSpiders: { x: number; y: number; vx: number; jumpTimer: number }[] = [
    { x: GAME_WIDTH / 2 - 50, y: GAME_HEIGHT - 60, vx: 120, jumpTimer: 1.0 },
    { x: GAME_WIDTH / 2, y: GAME_HEIGHT - 60, vx: -140, jumpTimer: 1.5 },
    { x: GAME_WIDTH / 2 + 50, y: GAME_HEIGHT - 60, vx: 130, jumpTimer: 2.0 }
  ];
  wombTimer = 0;
  escutaCooldownTimer = 0;

  diveTimeoutTimer = 0;

  initStats(mods: ComputedCharmModifiers) {
    this.maxHealth = MAX_HEALTH + mods.bonusMaxHealth;
    if (mods.jonisBlessing) {
      this.health = 0;
      this.lifeblood = Math.round((this.maxHealth + mods.lifebloodHealth) * 1.4);
    } else {
      this.health = this.maxHealth;
      this.lifeblood = mods.lifebloodHealth;
    }
  }

  applyCharmModifiers(mods: ComputedCharmModifiers) {
    this.maxHealth = MAX_HEALTH + mods.bonusMaxHealth;
    if (mods.jonisBlessing) {
      if (this.health > 0) {
        this.lifeblood += Math.round(this.health * 1.4);
        this.health = 0;
      }
    } else {
      this.health = Math.min(this.health, this.maxHealth);
    }
  }

  takeDamage(amt: number, knockX: number = 0, knockY: number = -240, mods: ComputedCharmModifiers, engine: GameEngine, source: string = 'Attack') {
    return DamageSystem.applyDamageToPlayer(this, amt, source, knockX, knockY, mods, engine);
  }

  respawnAtSafePoint(mods: ComputedCharmModifiers, engine: GameEngine) {
    if (this.invulnTimer > 0) {
      this.invulnTimer = 0; // Clear i-frames so abyss pit damage always inflicts 2 masks
    }
    DamageSystem.applyDamageToPlayer(this, 2, 'Abyss Void Pit', 0, -200, mods, engine);
    if ((window as any).Achievements) {
      (window as any).Achievements.onWitnessGlitch();
    }
    this.x = this.lastSafeX;
    this.y = this.lastSafeY - 10;
    this.vx = 0;
    this.vy = 0;
    this.isGrounded = false;
    engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 30, '#0f172a', 'circle');
  }

  update(dt: number, engine: GameEngine, mods: ComputedCharmModifiers) {
    const input = engine.input;
    this.timeSinceLastHit += dt;

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.hitFlashTimer > 0) this.hitFlashTimer -= dt;
    if (this.knockbackTimer > 0) this.knockbackTimer -= dt;
    if (this.dashCooldownTimer > 0) this.dashCooldownTimer -= dt;
    if (this.shadeCloakCooldownTimer > 0) this.shadeCloakCooldownTimer -= dt;
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.attackAnimTimer > 0) this.attackAnimTimer -= dt;
    if (this.hitImpactAnimTimer > 0) this.hitImpactAnimTimer -= dt;
    if (this.pogoRecoilAnimTimer > 0) this.pogoRecoilAnimTimer -= dt;
    if (this.doubleJumpAnimTimer > 0) this.doubleJumpAnimTimer -= dt;

    // Smooth squash & stretch spring return to baseline
    this.squashX += (1.0 - this.squashX) * Math.min(1, dt * 20);
    this.squashY += (1.0 - this.squashY) * Math.min(1, dt * 20);

    // Combo reset timer
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) {
        this.comboStep = 0;
      }
    }

    // Counter buff timer
    if (this.counterBuffTimer > 0) {
      this.counterBuffTimer -= dt;
      if (this.counterBuffTimer <= 0) {
        this.hasCounterBuff = false;
      }
    }

    // Update afterimages / shadow trail (fade out and remove properly)
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const ghost = this.afterimages[i];
      ghost.alpha -= dt * 3.8; // Smooth rapid fade out
      if (ghost.alpha <= 0) {
        this.afterimages.splice(i, 1);
      }
    }

    // Death check - freeze controls
    if (this.health <= 0 && this.lifeblood <= 0) {
      this.vx = 0;
      this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL_SPEED);
      this.y += this.vy * dt;
      return;
    }

    // Passive Soul Regen (Kingsoul)
    if (mods.passiveSoulRegenRate > 0) {
      this.soul = Math.min(MAX_SOUL, this.soul + mods.passiveSoulRegenRate * dt);
    }

    // Hiveblood slow regeneration (regenerate 1 mask after 6s of no damage)
    if (mods.hivebloodRegen && !mods.jonisBlessing && this.health < this.maxHealth && this.timeSinceLastHit >= 6.0) {
      this.health = Math.min(this.maxHealth, this.health + 1);
      this.timeSinceLastHit = 0;
      AudioManager.playHealComplete();
      engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 20, '#f59e0b', 'circle');
    }

    // Escuta Charm Aura Damage System (Dedicated short cooldown, continuous damage)
    if (mods.escutaAura) {
      if (this.escutaCooldownTimer > 0) {
        this.escutaCooldownTimer -= dt;
      }

      // Visual particles emitted from Escuta aura (optimized rate)
      if (Math.random() < 0.15) {
        engine.particles.push(new Particle(
          this.x + this.w/2 + (Math.random() - 0.5) * 160,
          this.y + this.h/2 + (Math.random() - 0.5) * 160,
          (Math.random() - 0.5) * 30,
          (Math.random() - 0.5) * 30,
          '#38bdf8',
          0.3, 0.3, 4, 'spore'
        ));
      }

      const bossHitbox = engine.boss.getHitbox();
      if (bossHitbox) {
        const auraArea = {
          x: this.x + this.w / 2 - 110,
          y: this.y + this.h / 2 - 110,
          w: 220,
          h: 220
        };

        const isInRange = rectIntersect(auraArea, bossHitbox);
        if (isInRange && this.escutaCooldownTimer <= 0) {
          DamageSystem.applyDamageToBoss(engine.boss, 8, 'Amuleto Escuta (Aura)', false, engine);
          AudioManager.playNailHit();
          engine.spawnParticles(engine.boss.x, engine.boss.y, 3, '#38bdf8', 'feather');
          this.escutaCooldownTimer = 0.28; // Consistent 0.28s cooldown without rapid reset stutter
        }
      }
    }

    // Defender's Crest passive aura
    if (mods.defendersCrestAura && Math.random() < 0.25) {
      engine.particles.push(new Particle(
        this.x + (Math.random() - 0.5) * 40,
        this.y + (Math.random() - 0.5) * 40,
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 20,
        '#ca8a04',
        0.5, 0.5, 6, 'spore'
      ));
    }

    // Companions update (Grimmchild, Weaversong, Glowing Womb, Dreamshield)
    if (mods.dreamshield) {
      this.dreamshieldAngle += dt * 3.5;
      let shieldX = this.x + this.w/2 + Math.cos(this.dreamshieldAngle) * 65 - 15;
      let shieldY = this.y + this.h/2 + Math.sin(this.dreamshieldAngle) * 65 - 15;
      let shieldRect = { x: shieldX, y: shieldY, w: 30, h: 30 };

      // Hit boss with dreamshield
      const bossHitbox = engine.boss.getHitbox();
      if (bossHitbox && rectIntersect(shieldRect, bossHitbox) && engine.boss.invulnTimer <= 0) {
        engine.boss.takeDamage(12);
        if ((window as any).Achievements) {
          (window as any).Achievements.onPetHitBoss();
        }
        AudioManager.playNailHit();
        engine.spawnParticles(shieldX + 15, shieldY + 15, 15, '#f472b6', 'feather');
      }
    }

    if (mods.grimmchild) {
      this.grimmchildTimer += dt;
      if (this.grimmchildTimer >= 2.2) {
        this.grimmchildTimer = 0;
        let gcx = this.x - this.facing * 35;
        let gcy = this.y - 25;
        let dx = (engine.boss.x) - gcx;
        let dy = (engine.boss.y) - gcy;
        let dist = Math.sqrt(dx*dx + dy*dy) || 1;
        let fvx = (dx / dist) * 600;
        let fvy = (dy / dist) * 600;
        engine.playerHitboxes.push(new PlayerHitbox(gcx, gcy, 18, 18, fvx, fvy, 1.5, 'minion_fireball', 18));
        AudioManager.playNailSlash();
      }
    }

    if (mods.glowingWomb && this.soul >= 8) {
      this.wombTimer += dt;
      if (this.wombTimer >= 4.0) {
        this.wombTimer = 0;
        this.soul -= 8;
        let gwx = this.x;
        let gwy = this.y;
        let dx = (engine.boss.x) - gwx;
        let dy = (engine.boss.y) - gwy;
        let dist = Math.sqrt(dx*dx + dy*dy) || 1;
        engine.playerHitboxes.push(new PlayerHitbox(gwx, gwy, 16, 16, (dx / dist) * 700, (dy / dist) * 700, 1.5, 'minion_fireball', 22));
        AudioManager.playFocusTick();
      }
    }

    if (mods.weaversong) {
      for (let spider of this.weaverSpiders) {
        spider.x += spider.vx * dt;
        if (spider.x < 100 || spider.x > GAME_WIDTH - 100) spider.vx *= -1;
        spider.jumpTimer -= dt;
        if (spider.jumpTimer <= 0) {
          spider.jumpTimer = 1.0 + Math.random();
          let sRect = { x: spider.x - 10, y: spider.y - 10, w: 20, h: 20 };
          const bossHitbox = engine.boss.getHitbox();
          if (bossHitbox && rectIntersect(sRect, bossHitbox) && engine.boss.invulnTimer <= 0) {
            engine.boss.takeDamage(6);
            if ((window as any).Achievements) {
              (window as any).Achievements.onPetHitBoss();
            }
            this.soul = Math.min(MAX_SOUL, this.soul + 3);
            AudioManager.playNailHit();
          }
        }
      }
    }

    // State machine update
    if (this.state === PlayerState.SHADE_DASHING) {
      this.dashTimer -= dt;
      this.vy = 0;
      const sSpeed = SHADE_CLOAK_SPEED * (mods.sharpShadow ? 1.25 : 1.0);
      this.vx = this.facing * sSpeed;

      // Spawn shadow afterimages
      this.afterimageSpawnTimer += dt;
      if (this.afterimageSpawnTimer >= 0.035) {
        this.afterimageSpawnTimer = 0;
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.75, maxAlpha: 0.75, isShade: true });
      }

      // Shadow particles
      engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 2, '#020617', 'circle');
      if (Math.random() < 0.35) {
        engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 1, '#a855f7', 'feather');
      }

      // Sharp shadow hitbox
      const bossHitbox = engine.boss.getHitbox();
      if (mods.sharpShadow && bossHitbox && rectIntersect(this, bossHitbox) && engine.boss.invulnTimer <= 0) {
        DamageSystem.applyDamageToBoss(engine.boss, 20, 'Charm - Sharp Shadow (Shade Dash)', false, engine);
        AudioManager.playNailHit();
        engine.spawnParticles(engine.boss.x, engine.boss.y, 25, '#c084fc', 'feather');
      }

      if (this.dashTimer <= 0) {
        this.state = PlayerState.NORMAL;
        this.vx = 0;
      }
    } else if (this.state === PlayerState.DASHING) {
      this.dashTimer -= dt;
      this.vy = 0;
      const dSpeed = DASH_SPEED * (mods.sharpShadow ? 1.25 : 1.0);
      this.vx = this.facing * dSpeed;

      this.afterimageSpawnTimer += dt;
      if (this.afterimageSpawnTimer >= 0.05) {
        this.afterimageSpawnTimer = 0;
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.45, maxAlpha: 0.45, isShade: false });
      }

      engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 2, mods.sharpShadow ? '#581c87' : '#1e293b', 'circle');

      const bossHitbox = engine.boss.getHitbox();
      if (mods.sharpShadow && bossHitbox && rectIntersect(this, bossHitbox) && engine.boss.invulnTimer <= 0) {
        DamageSystem.applyDamageToBoss(engine.boss, 20, 'Charm - Sharp Shadow (Dash)', false, engine);
        AudioManager.playNailHit();
        engine.spawnParticles(engine.boss.x, engine.boss.y, 25, '#c084fc', 'feather');
      }

      if (this.dashTimer <= 0) {
        this.state = PlayerState.NORMAL;
        this.vx = 0;
      }
    } else if (this.state === PlayerState.DIVING || this.state === PlayerState.DESCENDING_DARK) {
      const isDark = this.diveType === 'descending_dark';
      this.diveTimeoutTimer += dt;
      if (this.diveTimeoutTimer > 2.2) {
        this.state = PlayerState.NORMAL;
        this.diveTimeoutTimer = 0;
        this.invulnTimer = 0.3;
      } else if (this.diveStallTimer > 0) {
        this.diveStallTimer -= dt;
        this.vx = 0;
        this.vy = -60 * (this.diveStallTimer / DIVE_STALL_TIME);
        engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 2, isDark ? '#020617' : '#ffffff', 'circle');
      } else {
        // High-speed vertical plummet
        this.vx = 0;
        this.vy = DIVE_FALL_SPEED;
        engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 3, isDark ? '#020617' : '#e0f2fe', 'circle');
        if (isDark && Math.random() < 0.4) {
          engine.spawnParticles(this.x + this.w/2, this.y, 1, '#a855f7', 'feather');
        }
      }
    } else {
      this.diveTimeoutTimer = 0;
      // Focus / Heal
      const canHeal = !mods.jonisBlessing && this.health < this.maxHealth;
      if (input.getFocus() && this.isGrounded && this.soul >= SOUL_COST && canHeal) {
        this.vx = 0;
        this.focusTimer += dt;
        
        if (Math.random() < 0.3) {
          AudioManager.playFocusTick();
        }
        let angle = Math.random() * Math.PI * 2;
        let dist = 40 + Math.random() * 20;
        engine.particles.push(new Particle(
          this.x + this.w/2 + Math.cos(angle) * dist,
          this.y + this.h/2 + Math.sin(angle) * dist,
          -Math.cos(angle) * 120,
          -Math.sin(angle) * 120,
          '#ffffff',
          0.3, 0.3, 3, 'circle'
        ));

        const requiredTime = FOCUS_TIME * mods.healSpeedMultiplier;
        if (this.focusTimer >= requiredTime) {
          if ((window as any).Achievements) {
            (window as any).Achievements.onHeal();
          }
          this.health = Math.min(this.maxHealth, this.health + mods.healMasksPerFocus);
          this.soul -= SOUL_COST;
          this.focusTimer = 0;
          AudioManager.playHealComplete();
          engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 40, '#ffffff', 'circle');

          // Spore Shroom cloud
          if (mods.sporeShroomCloud) {
            for (let s = 0; s < 30; s++) {
              engine.particles.push(new Particle(
                this.x + (Math.random() - 0.5) * 80,
                this.y + (Math.random() - 0.5) * 60,
                (Math.random() - 0.5) * 40,
                (Math.random() - 0.5) * 40,
                '#a3e635',
                1.5, 1.5, 8, 'spore'
              ));
            }
            const bossHb = engine.boss.getHitbox();
            if (bossHb && rectIntersect({ x: this.x - 60, y: this.y - 60, w: 150, h: 150 }, bossHb)) {
              engine.boss.takeDamage(25);
            }
          }
        }
      } else {
        this.focusTimer = 0;
        
        // Movement
        if (this.knockbackTimer <= 0) {
          const runSpeed = MOVE_SPEED * mods.moveSpeedMultiplier;
          if (input.getLeft()) {
            this.vx = -runSpeed;
            this.facing = -1;
          } else if (input.getRight()) {
            this.vx = runSpeed;
            this.facing = 1;
          } else {
            this.vx = 0;
          }
        }

        // Jump & Double Jump
        if (input.getJump()) {
          if (this.isGrounded) {
            this.vy = JUMP_VELOCITY;
            this.isGrounded = false;
            this.squashX = 0.82;
            this.squashY = 1.26;
            AudioManager.playJump();
            engine.spawnParticles(this.x + this.w/2, this.y + this.h, 4, '#cbd5e1', 'circle');
          } else if (this.hasDoubleJump) {
            this.vy = DOUBLE_JUMP_VELOCITY;
            this.hasDoubleJump = false;
            this.doubleJumpAnimTimer = 0.35;
            this.squashX = 0.78;
            this.squashY = 1.30;
            AudioManager.playDoubleJump();
            engine.spawnParticles(this.x + this.w/2, this.y + this.h, 16, '#ffffff', 'feather');
          }
        }
        
        if (!input.getJumpHold() && this.vy < 0) {
          this.vy += GRAVITY * dt * 2;
        }

        // Dash (supports Shade Cloak if unlocked and cooled down)
        const dashCd = DASH_COOLDOWN * mods.dashCooldownMultiplier;
        if (input.getDash() && this.canDash && this.dashCooldownTimer <= 0) {
          if (engine.boss instanceof AbsoluteKnightAI) {
            (engine.boss as AbsoluteKnightAI).memoryTracker.recordDash(this.facing);
          }
          this.squashX = 1.38;
          this.squashY = 0.72;
          const hasShade = AbilityManager.hasAbility('SHADE_CLOAK');
          if (hasShade && this.shadeCloakCooldownTimer <= 0) {
            this.state = PlayerState.SHADE_DASHING;
            this.dashTimer = SHADE_CLOAK_DURATION;
            this.shadeCloakCooldownTimer = SHADE_CLOAK_COOLDOWN;
            this.dashCooldownTimer = dashCd;
            this.canDash = false;
            AudioManager.playShadeCloakDash();
            engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 20, '#000000', 'circle');
            engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 12, '#c084fc', 'feather');
          } else {
            this.state = PlayerState.DASHING;
            this.dashTimer = DASH_DURATION;
            this.dashCooldownTimer = dashCd;
            this.canDash = false;
            AudioManager.playDash();
            engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 12, mods.sharpShadow ? '#581c87' : '#1e293b', 'circle');
          }
        }

        // Dive Spell (Desolate Dive / Descending Dark)
        const hasDD = AbilityManager.hasAbility('DESCENDING_DARK');
        const hasDive = hasDD || AbilityManager.hasAbility('DESOLATE_DIVE');
        const spellCost = Math.max(15, SOUL_COST - mods.spellCostDiscount);
        const isDiveInput = input.getDescendingDark() || (input.getDown() && input.getSpell());

        if (hasDive && isDiveInput && this.soul >= spellCost) {
          if ((window as any).Achievements) (window as any).Achievements.onSpellUsed('dive');
          this.soul -= spellCost;
          this.diveType = hasDD ? 'descending_dark' : 'desolate_dive';
          this.state = hasDD ? PlayerState.DESCENDING_DARK : PlayerState.DIVING;
          this.diveStallTimer = DIVE_STALL_TIME;
          this.diveStartX = this.x;
          this.vx = 0;
          this.vy = -180;
          this.isGrounded = false;
          if (hasDD) {
            AudioManager.playDescendingDarkStall();
            engine.spawnParticles(this.x + this.w/2, this.y, 25, '#020617', 'circle');
            engine.spawnParticles(this.x + this.w/2, this.y, 15, '#c084fc', 'feather');
          } else {
            AudioManager.playDesolateDiveStall();
            engine.spawnParticles(this.x + this.w/2, this.y, 20, '#ffffff', 'circle');
          }
        } else {
          // Nail Attack
          const atkCd = ATTACK_COOLDOWN * mods.nailCooldownMultiplier;
          const isAttackRequested = mods.autoAttack ? input.isActionDown('ATTACK') : input.getAttack();
          if (isAttackRequested && this.attackCooldown <= 0) {
            this.attackCooldown = atkCd;
            this.attackAnimTimer = ATTACK_DURATION + 0.05;
            if ((window as any).Achievements) {
              (window as any).Achievements.onNailUsed();
            }
            AudioManager.playNailSlash();

            let rScale = mods.nailRangeMultiplier;
            let hw = 135 * rScale;
            let hh = 115 * rScale;
            let type = 'nail_side';
            let hx = this.x;
            let hy = this.y - 25;
            
            let baseDamage = 16;
            let mult = mods.nailDamageMultiplier;
            if (mods.furyOfTheFallen && this.health === 1) {
              mult += 0.75;
            }

            // Check if player has primed Counter-Attack buff from parrying/clashing
            const isCounterStrike = this.hasCounterBuff;
            if (isCounterStrike) {
              mult *= 1.5;
              this.hasCounterBuff = false;
              this.counterBuffTimer = 0;
              if (engine.combatFx) {
                engine.combatFx.spawnAlert(this.x + this.w / 2, this.y - 25, 'COUNTER!', 'counter');
                engine.combatFx.spawnShockwave(this.x + this.w / 2, this.y + this.h / 2, 90, '#facc15', '#eab308');
              }
            }

            if (input.getUp()) {
              type = 'nail_up';
              this.attackType = 'nail_up';
              hw = 140 * rScale;
              hh = 150 * rScale;
              hx = this.x + this.w / 2 - hw / 2;
              hy = this.y - hh + 15;
              this.comboStep = 0;
            } else if (input.getDown() && !this.isGrounded) {
              type = 'nail_down';
              this.attackType = 'nail_down';
              hw = 130 * rScale;
              hh = 125 * rScale;
              hx = this.x + this.w / 2 - hw / 2;
              hy = this.y + this.h - 15;
              this.comboStep = 0;
            } else {
              // 3-Hit Dynamic Combo String
              if (this.comboStep === 0) {
                type = 'nail_side';
                this.attackType = 'nail_side';
                this.comboStep = 1;
              } else if (this.comboStep === 1) {
                type = 'nail_slash_2';
                this.attackType = 'nail_slash_2';
                mult *= 1.15;
                this.comboStep = 2;
              } else {
                type = 'nail_finisher';
                this.attackType = 'nail_finisher';
                mult *= 1.4;
                hw *= 1.25;
                hh *= 1.2;
                this.comboStep = 0;
                AudioManager.playComboFinisher();
                engine.screenShake = 0.2;
                if (engine.combatFx) {
                  engine.combatFx.spawnShockwave(this.x + (this.facing === 1 ? 65 : -65), this.y + this.h / 2, 95, '#fde047', '#facc15');
                }
              }

              this.comboResetTimer = 0.55;

              // Forward combat lunge step on ground
              if (this.isGrounded && this.knockbackTimer <= 0) {
                this.vx = this.facing * 140;
              }

              if (this.facing === 1) {
                hx = this.x + 5;
              } else {
                hx = this.x + this.w - 5 - hw;
              }
              hy = this.y - 25;
            }

            let dmg = Math.round(baseDamage * mult);
            engine.playerHitboxes.push(new PlayerHitbox(hx, hy, hw, hh, 0, 0, ATTACK_DURATION, type, dmg, this.facing, 0, rScale));

            // Grubberfly's Elegy beam if full health or Fury active
            if (mods.nailBeamFullHealth && (this.health >= this.maxHealth || (mods.furyOfTheFallen && this.health === 1))) {
              let bvx = this.facing * 1000;
              engine.playerHitboxes.push(new PlayerHitbox(this.x, this.y, 60, 30, bvx, 0, 0.8, 'grubberfly_beam', Math.round(dmg * 0.7), this.facing));
            }
          }

          // Ferrão dos Sonhos (Dream Nail)
          const hasDreamNailAbility = AbilityManager.hasAbility('DREAM_NAIL');
          if (hasDreamNailAbility) {
            const isDreamNailHeld = input.getDreamNailHold();
            const isDreamNailJustPressed = input.getDreamNail();
            const chargeTarget = mods.hasDreamWielder ? 0.45 : 0.85;

            if ((isDreamNailHeld || isDreamNailJustPressed) && !this.isChargingDreamNail && this.attackCooldown <= 0 && this.state === PlayerState.NORMAL) {
              this.isChargingDreamNail = true;
              this.dreamNailChargeTimer = 0;
              AudioManager.playDreamNailCharge();
            }

            if (this.isChargingDreamNail) {
              this.vx = 0; // Finca os pés firmes no chão na postura de canalização
              this.dreamNailChargeTimer += dt;

              // Partículas de essência dos sonhos atraídas para o ferrão
              if (Math.random() < 0.45) {
                const px = this.x + this.w / 2 + (Math.random() - 0.5) * 60;
                const py = this.y + this.h / 2 + (Math.random() - 0.5) * 60;
                engine.spawnParticles(px, py, 1, '#f472b6', 'feather');
              }

              const canRelease = this.dreamNailChargeTimer >= chargeTarget;
              if (canRelease || (!isDreamNailHeld && this.dreamNailChargeTimer >= chargeTarget * 0.75)) {
                this.isChargingDreamNail = false;
                this.dreamNailChargeTimer = 0;
                this.attackCooldown = 0.32;
                this.attackAnimTimer = 0.32;
                this.attackType = 'dream_nail';
                AudioManager.playDreamNailSlash();
                if ((window as any).Achievements) {
                  (window as any).Achievements.onNailUsed();
                }

                const rScale = mods.nailRangeMultiplier * (mods.hasDreamWielder ? 1.4 : 1.2);
                const dw = 145 * rScale;
                const dh = 110 * rScale;
                const dx = this.facing === 1 ? this.x + 15 : this.x - dw + 15;
                const dy = this.y - 25;

                engine.playerHitboxes.push(new PlayerHitbox(
                  dx, dy, dw, dh, 0, 0, 0.28, 'dream_nail_slash', 0, this.facing, 0, rScale
                ));

                if (engine.combatFx) {
                  engine.combatFx.spawnShockwave(this.x + this.w / 2 + this.facing * 45, this.y + this.h / 2, 85, '#f472b6', '#fde047');
                }
              } else if (!isDreamNailHeld) {
                // Cancelado antes do tempo mínimo de carga
                this.isChargingDreamNail = false;
                this.dreamNailChargeTimer = 0;
              }
            }
          }

          // Other Spells (Shriek & Soul Fireball)
          if (input.getSpell() && this.soul >= spellCost && !isDiveInput) {
            this.soul -= spellCost;
            let sDmgMult = mods.spellDamageMultiplier;
            let sSizeMult = mods.spellSizeMultiplier;

            if (input.getUp()) {
              if ((window as any).Achievements) (window as any).Achievements.onSpellUsed('scream');
              AudioManager.playSpellShriek();
              engine.screenShake = 0.25;
              let shriekDmg = Math.round(32 * sDmgMult);
              engine.playerHitboxes.push(new PlayerHitbox(
                this.x - 55 * sSizeMult, 
                this.y - 180 * sSizeMult, 
                140 * sSizeMult, 
                190 * sSizeMult, 
                0, 0, 0.5, 'spell_shriek', shriekDmg, this.facing
              ));
              engine.spawnParticles(this.x + this.w/2, this.y - 40, 25, '#c084fc', 'circle');
            } else {
              if ((window as any).Achievements) (window as any).Achievements.onSpellUsed('fireball');
              AudioManager.playSpellSoul();
              let soulDmg = Math.round(42 * sDmgMult);

              if (mods.flukenestStyle) {
                for (let f = 0; f < 5; f++) {
                  let fvx = this.facing * (900 + Math.random() * 300);
                  let fvy = (Math.random() - 0.5) * 250;
                  engine.playerHitboxes.push(new PlayerHitbox(
                    this.x, this.y + (f - 2) * 8, 24, 16, fvx, fvy, 0.8, 'fluke_maggot', Math.round(soulDmg / 3.5), this.facing
                  ));
                }
              } else {
                let svx = this.facing * 1200;
                engine.playerHitboxes.push(new PlayerHitbox(
                  this.x, this.y - 5, 120 * sSizeMult, 45 * sSizeMult, svx, 0, 1.0, 'spell_soul', soulDmg, this.facing
                ));
              }
              engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 15, '#c084fc', 'circle');
            }
          }
        }
      }

      if (this.state !== PlayerState.DIVING && this.state !== PlayerState.DESCENDING_DARK) {
        this.vy += GRAVITY * dt;
        if (this.vy > MAX_FALL_SPEED) this.vy = MAX_FALL_SPEED;
      }
    }

    const prevY = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const wasGrounded = this.isGrounded;
    let landed = false;

    // Platform collision
    for (const plat of engine.arena.platforms) {
      if (plat.isBroken) continue;
      if (
        this.vy >= 0 &&
        prevY + this.h <= plat.y + 14 &&
        this.y + this.h >= plat.y &&
        this.x + this.w > plat.x &&
        this.x < plat.x + plat.w
      ) {
        this.y = plat.y - this.h;
        this.vy = 0;
        this.isGrounded = true;
        this.hasDoubleJump = true;
        this.canDash = true;
        landed = true;
        this.lastSafeX = this.x;
        this.lastSafeY = plat.y - this.h;

        if (this.state === PlayerState.DIVING || this.state === PlayerState.DESCENDING_DARK) {
          this.onDiveImpact(engine, mods);
        }
        break;
      }
    }

    // Main floor collision (Phase 1, 2, 3)
    if (!landed && engine.arena.hasFloor) {
      if (this.y + this.h >= GAME_HEIGHT - 50) {
        this.y = GAME_HEIGHT - 50 - this.h;
        this.vy = 0;
        this.isGrounded = true;
        this.hasDoubleJump = true;
        this.canDash = true;
        landed = true;
        this.lastSafeX = this.x;
        this.lastSafeY = this.y;

        if (this.state === PlayerState.DIVING || this.state === PlayerState.DESCENDING_DARK) {
          this.onDiveImpact(engine, mods);
        }
      }
    }

    if (!landed) {
      this.isGrounded = false;
    } else if (!wasGrounded) {
      // Impact landing squash e faíscas suaves de poeira do impacto
      this.squashX = 1.25;
      this.squashY = 0.75;
      AudioManager.playLanding();
      engine.spawnParticles(this.x + this.w / 2, this.y + this.h, 4, '#cbd5e1', 'circle');
    }
    
    // Bounds clamping & Wall Resolution
    if (this.x < 0) {
      this.x = 0;
      if (this.vx < 0) this.vx = 0;
      this.knockbackTimer = 0;
    }
    if (this.x + this.w > GAME_WIDTH) {
      this.x = GAME_WIDTH - this.w;
      if (this.vx > 0) this.vx = 0;
      this.knockbackTimer = 0;
    }

    // Void pit check (in Phase 4, 5, 6 where floor is gone or ascending)
    const voidY = engine.arena.getVoidPitY();
    if (this.y > voidY) {
      this.respawnAtSafePoint(mods, engine);
    }

    if (this.y < -150 || this.x < -100 || this.x > GAME_WIDTH + 100) {
      if ((window as any).Achievements) {
        (window as any).Achievements.onWitnessGlitch();
      }
    }

    // ----------------------------------------------------
    // Fluid Directional Nail Kinematics (Para os lados, Para cima, Para baixo)
    // ----------------------------------------------------
    const isMoving = Math.abs(this.vx) > 10;
    if (this.attackAnimTimer > 0) {
      const totalDur = this.attackType === 'dream_nail' ? 0.32 : ATTACK_DURATION;
      const progress = Math.max(0, Math.min(1, 1 - (this.attackAnimTimer / totalDur)));

      let swingAngle = 0;
      if (this.attackType === 'nail_up') {
        // Ataque para cima: o ferrão sobe do ombro (-0.3 rad) e corta direto para o céu (-1.68 rad / -96°)
        const ease = Math.sin(progress * Math.PI * 0.5);
        swingAngle = -0.3 + (-1.68 - (-0.3)) * ease;
      } else if (this.attackType === 'nail_down') {
        // Ataque para baixo (pogo): o ferrão golpeia e aponta reto para o chão (+1.57 rad / +90°)
        const ease = progress < 0.25 ? (progress / 0.25) : 1;
        swingAngle = 0.2 + (1.57 - 0.2) * ease;
      } else if (this.attackType === 'nail_finisher') {
        // Combo finalizador lateral: golpe pesado de cima para baixo (-1.75 rad -> +0.95 rad)
        const ease = Math.sin(progress * Math.PI * 0.5);
        swingAngle = -1.75 + (0.95 - (-1.75)) * ease;
      } else if (this.attackType === 'nail_slash_2') {
        // Combo 2 lateral: corte ascendente diagonal (+0.85 rad -> -0.85 rad)
        const ease = progress * progress * (3 - 2 * progress);
        swingAngle = 0.85 + (-0.85 - 0.85) * ease;
      } else if (this.attackType === 'dream_nail') {
        // Ferrão dos Sonhos: corte etéreo amplo de -1.8 rad até +1.15 rad
        const ease = Math.sin(progress * Math.PI * 0.5);
        swingAngle = -1.8 + (1.15 - (-1.8)) * ease;
      } else {
        // Ataque para os lados tradicional: recuo rápido e corte frontal horizontal (-1.15 rad -> +0.75 rad)
        const ease = progress < 0.35 ? 2.8 * progress * progress : 1 - Math.pow(-1.53 * (progress - 0.35) + 1, 2) * 0.65;
        swingAngle = -1.15 + (0.75 - (-1.15)) * Math.min(1, Math.max(0, ease));
      }
      this.nailAngle = swingAngle;
      
      // Armazena rastro dinâmico para o efeito de smear da lâmina
      if (progress > 0.1 && progress < 0.8) {
        this.nailTrailHistory.push({ angle: this.nailAngle, alpha: 1.0 - progress });
        if (this.nailTrailHistory.length > 5) this.nailTrailHistory.shift();
      }
    } else if (this.isChargingDreamNail) {
      // Posição de carga do Ferrão dos Sonhos: ferrão recuado horizontalmente pronto para o golpe
      const dreamPoiseAngle = -0.75 + Math.sin(Date.now() / 80) * 0.08;
      this.nailAngle += (dreamPoiseAngle - this.nailAngle) * Math.min(1, dt * 14);
      this.nailTrailHistory = [];
    } else {
      // Ferrão antigo na posição neutra de descanso (embainhado/apoiado ao lado da capa)
      const restBase = 0.42;
      const cadence = isMoving ? Math.sin(Date.now() / 65) * 0.12 : Math.sin(Date.now() / 380) * 0.04;
      const restTarget = restBase + cadence;
      // Retorno suave e contínuo para o ângulo de descanso (sem teletransporte)
      this.nailAngle += (restTarget - this.nailAngle) * Math.min(1, dt * 14);
      if (this.nailTrailHistory.length > 0) {
        this.nailTrailHistory.forEach(t => t.alpha -= dt * 5);
        this.nailTrailHistory = this.nailTrailHistory.filter(t => t.alpha > 0);
      }
    }
  }

  onDiveImpact(engine: GameEngine, mods: ComputedCharmModifiers) {
    const isDark = this.diveType === 'descending_dark';
    this.state = PlayerState.NORMAL;
    this.invulnTimer = DIVE_IMPACT_INVULN;
    engine.screenShake = isDark ? 0.45 : 0.32;

    if (isDark) {
      AudioManager.playDescendingDarkImpact();
    } else {
      AudioManager.playDesolateDiveImpact();
    }

    const baseDmg = isDark ? DESCENDING_DARK_DAMAGE : DESOLATE_DIVE_DAMAGE;
    const dmg = Math.round(baseDmg * mods.spellDamageMultiplier);
    const hw = (isDark ? 280 : 200) * mods.spellSizeMultiplier;
    const hh = 120 * mods.spellSizeMultiplier;

    engine.playerHitboxes.push(new PlayerHitbox(
      this.x + this.w/2 - hw/2,
      this.y + this.h - hh,
      hw, hh, 0, 0, 0.45,
      isDark ? 'descending_dark_impact' : 'desolate_dive_impact',
      dmg, this.facing
    ));

    // Check breakable platforms
    const broken = engine.arena.breakPlatformsAt(this.x + this.w/2, this.y + this.h, isDark ? 140 : 100);
    if (broken.length > 0) {
      AudioManager.playFloorBreak();
      engine.spawnParticles(this.x + this.w/2, this.y + this.h, 45, '#475569', 'square');
    }

    // Impact particles
    engine.spawnParticles(this.x + this.w/2, this.y + this.h, 35, isDark ? '#020617' : '#ffffff', 'circle');
    engine.spawnParticles(this.x + this.w/2, this.y + this.h, 25, isDark ? '#a855f7' : '#cbd5e1', 'feather');
  }

  draw(ctx: CanvasRenderingContext2D, mods: ComputedCharmModifiers) {
    // Draw trailing afterimages first (in world space)
    for (const ghost of this.afterimages) {
      ctx.save();
      ctx.translate(ghost.x + this.w / 2, ghost.y + this.h / 2);
      ctx.scale(ghost.facing, 1);
      ctx.globalAlpha = ghost.alpha;
      
      if (ghost.isShade) {
        ctx.fillStyle = '#020617';
        ctx.shadowColor = '#a855f7';
        ctx.shadowBlur = 12;
      } else {
        ctx.fillStyle = '#64748b';
        ctx.shadowColor = '#94a3b8';
        ctx.shadowBlur = 4;
      }

      // Draw silhouette
      ctx.beginPath();
      ctx.ellipse(0, -12, 15, 11, 0, 0, Math.PI * 2);
      ctx.moveTo(-8, -18);
      ctx.quadraticCurveTo(-16, -32, -12, -40);
      ctx.quadraticCurveTo(-5, -28, -2, -22);
      ctx.moveTo(8, -18);
      ctx.quadraticCurveTo(16, -32, 12, -40);
      ctx.quadraticCurveTo(5, -28, 2, -22);
      ctx.fill();

      // Cloak silhouette
      ctx.beginPath();
      ctx.moveTo(-10, -5);
      ctx.lineTo(10, -5);
      ctx.lineTo(15, 10);
      ctx.lineTo(8, 15);
      ctx.lineTo(-14, 2);
      ctx.fill();

      ctx.restore();
    }

    if (this.invulnTimer > 0 && Math.floor(Date.now() / 50) % 2 === 0) return;
    
    ctx.save();
    
    // Draw Escuta aura ring if active
    if (mods.escutaAura) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(this.x + this.w/2, this.y + this.h/2, 110, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.05)';
      ctx.fill();
      ctx.restore();
    }

    // Draw Dreamshield if active
    if (mods.dreamshield) {
      let dsX = this.x + this.w/2 + Math.cos(this.dreamshieldAngle) * 65;
      let dsY = this.y + this.h/2 + Math.sin(this.dreamshieldAngle) * 65;
      ctx.save();
      ctx.fillStyle = '#f472b6';
      ctx.shadowColor = '#f472b6';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(dsX, dsY, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Draw Grimmchild familiar if active
    if (mods.grimmchild) {
      let gcx = this.x - this.facing * 35;
      let gcy = this.y - 25 + Math.sin(Date.now() / 150) * 8;
      ctx.save();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(gcx, gcy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(gcx + (this.facing === 1 ? 3 : -3), gcy - 2, 2, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw Weaver spiders if active
    if (mods.weaversong) {
      ctx.save();
      for (const spider of this.weaverSpiders) {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(spider.x, spider.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(spider.x - 2, spider.y - 2, 2, 2);
        ctx.fillRect(spider.x + 1, spider.y - 2, 2, 2);
      }
      ctx.restore();
    }

    // Position player with squash & stretch kinematics
    ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
    ctx.scale(this.facing * this.squashX, this.squashY);
    
    // Monarch Wings
    if (this.doubleJumpAnimTimer > 0) {
      const alpha = this.doubleJumpAnimTimer / 0.35;
      ctx.save();
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.85})`;
      ctx.strokeStyle = `rgba(254, 240, 138, ${alpha})`;
      ctx.lineWidth = 2;
      
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.quadraticCurveTo(-45, -35, -55, -20);
      ctx.quadraticCurveTo(-40, 5, -10, 8);
      ctx.fill(); ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-10, 5);
      ctx.quadraticCurveTo(-35, 20, -45, 30);
      ctx.quadraticCurveTo(-30, 35, -10, 15);
      ctx.fill(); ctx.stroke();

      ctx.restore();
    }

    // Focus Aura
    if (this.focusTimer > 0) {
      ctx.save();
      const pulse = Math.sin(Date.now() / 60) * 6;
      ctx.fillStyle = mods.baldurShellDuringFocus ? 'rgba(148, 163, 184, 0.45)' : 'rgba(255, 255, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 38 + pulse, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.strokeStyle = mods.baldurShellDuringFocus ? '#94a3b8' : '#ffffff';
      ctx.lineWidth = mods.baldurShellDuringFocus ? 4 : 2;
      ctx.beginPath();
      ctx.arc(0, 0, 42 + pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const isShade = this.state === PlayerState.SHADE_DASHING;
    const isDivingState = this.state === PlayerState.DIVING || this.state === PlayerState.DESCENDING_DARK;

    // Pure Stark White Silhouette Hit Flash on Damage (Entire character contour turns white for ~10-25ms)
    const flashSetting = SettingsManager.load().videoGraphics?.flashEffects ?? 'normal';
    if (this.hitFlashTimer > 0 && flashSetting !== 'off') {
      ctx.save();
      const flashAlpha = flashSetting === 'soft' ? 0.4 : 1.0;
      ctx.globalAlpha = flashAlpha;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = flashSetting === 'soft' ? 4 : 10;

      // Cloak silhouette
      ctx.beginPath();
      ctx.moveTo(-10, -5);
      ctx.lineTo(10, -5);
      ctx.quadraticCurveTo(16, 8, 14, 18);
      ctx.lineTo(8, 20);
      ctx.lineTo(3, 15);
      ctx.lineTo(-2, 22);
      ctx.lineTo(-8, 16);
      ctx.quadraticCurveTo(-10, 22, -20, 16);
      ctx.quadraticCurveTo(-15, 6, -14, 2);
      ctx.fill();

      // Mask & Horns silhouette
      ctx.beginPath();
      ctx.ellipse(0, -12, 15, 11, 0, 0, Math.PI * 2);
      ctx.moveTo(-8, -18);
      ctx.quadraticCurveTo(-17, -33, -13, -42);
      ctx.quadraticCurveTo(-5, -29, -2, -22);
      ctx.moveTo(8, -18);
      ctx.quadraticCurveTo(17, -33, 13, -42);
      ctx.quadraticCurveTo(5, -29, 2, -22);
      ctx.fill();

      // Nail in white
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(8, -5);
      ctx.lineTo(28, -22);
      ctx.stroke();

      ctx.restore();
      ctx.restore();
      return;
    }

    // Air Kinematics (Pulo, Queda & Asas do Monarca)
    const isAirborne = !this.isGrounded;
    const isAscending = isAirborne && this.vy < 0;
    const isDescending = isAirborne && this.vy > 0;

    // Asas do Monarca (Ethereal Monarch Wings no Pulo Duplo)
    if (this.doubleJumpAnimTimer > 0) {
      ctx.save();
      const wingAlpha = Math.min(1, this.doubleJumpAnimTimer / 0.25);
      const wingFlap = Math.sin(this.doubleJumpAnimTimer * 26) * 7;
      ctx.globalAlpha = wingAlpha * 0.85;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 14;
      // Asa esquerda etérea
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.quadraticCurveTo(-26, -26 + wingFlap, -36, -8 + wingFlap);
      ctx.quadraticCurveTo(-24, 6, -6, 2);
      ctx.fill();
      // Asa direita etérea
      ctx.beginPath();
      ctx.moveTo(6, -6);
      ctx.quadraticCurveTo(26, -26 + wingFlap, 36, -8 + wingFlap);
      ctx.quadraticCurveTo(24, 6, 6, 2);
      ctx.fill();
      ctx.restore();
    }

    // Cloak with aerodynamic fluttering and gradient depth
    const runFlutter = this.vx !== 0 ? Math.sin(Date.now() / 50) * 5 : Math.sin(Date.now() / 220) * 2;
    let fallBillow = 0;
    if (isAscending) {
      fallBillow = -8; // Cloak wraps snugly around body during ascent
    } else if (isDescending) {
      fallBillow = Math.min(18, this.vy * 0.02) + Math.sin(Date.now() / 40) * 3; // Flaps upwards in updraft
    }
    const cloakBack = -20 + (this.vx * -0.015) + runFlutter - fallBillow;

    const cloakGrad = ctx.createLinearGradient(0, -10, cloakBack, 24);
    if (isShade) {
      cloakGrad.addColorStop(0, '#000000');
      cloakGrad.addColorStop(1, '#1e1b4b');
    } else if (mods.voidHeartEmpowerment) {
      cloakGrad.addColorStop(0, '#0f172a');
      cloakGrad.addColorStop(1, '#020617');
    } else {
      cloakGrad.addColorStop(0, '#475569');
      cloakGrad.addColorStop(0.6, '#334155');
      cloakGrad.addColorStop(1, '#1e293b');
    }

    ctx.fillStyle = cloakGrad;
    if (isShade) {
      ctx.shadowColor = '#9333ea';
      ctx.shadowBlur = 14;
    }
    
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(10, -5);
    ctx.quadraticCurveTo(16, 8, 14, 18);
    ctx.lineTo(8, 20);
    ctx.lineTo(3, 15);
    ctx.lineTo(-2, 22);
    ctx.lineTo(-8, 16);
    ctx.quadraticCurveTo(cloakBack * 0.5, 22, cloakBack, 16 + runFlutter * 0.5);
    ctx.quadraticCurveTo(-15, 6, -14, 2);
    ctx.fill();

    // Cloak fold creases
    ctx.strokeStyle = isShade ? '#3b0764' : '#1e293b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.quadraticCurveTo(3, 10, 2, 17);
    ctx.moveTo(-5, 0);
    ctx.quadraticCurveTo(-3, 9, -4, 15);
    ctx.stroke();

    // Body & Animation
    const isMoving = this.isGrounded && Math.abs(this.vx) > 15;
    const bodyBob = isMoving ? Math.abs(Math.sin(Date.now() / 70)) * 3.5 : 0;
    const bodyTilt = isMoving ? Math.sin(Date.now() / 70) * 0.08 : 0;

    // Dynamic Attack Kinematics & Recoil
    let attackOffsetX = 0;
    let attackOffsetY = 0;
    let attackTilt = 0;

    if (this.attackAnimTimer > 0) {
      const attackProgress = Math.max(0, Math.min(1, 1 - (this.attackAnimTimer / 0.25)));
      const swingCurve = Math.sin(attackProgress * Math.PI);
      if (this.attackType === 'nail_finisher') {
        attackOffsetX = swingCurve * 20;
        attackOffsetY = swingCurve * 3;
        attackTilt = swingCurve * 0.36;
      } else if (this.attackType === 'nail_slash_2') {
        attackOffsetX = swingCurve * 14;
        attackOffsetY = -swingCurve * 6;
        attackTilt = -swingCurve * 0.24;
      } else if (this.attackType === 'nail_up') {
        attackOffsetY = -swingCurve * 14;
        attackTilt = -swingCurve * 0.32;
      } else if (this.attackType === 'nail_down') {
        attackOffsetY = swingCurve * 10;
        attackTilt = swingCurve * 0.18;
      } else {
        // nail_side: impulso frontal expressivo e postura agressiva
        attackOffsetX = swingCurve * 16;
        attackOffsetY = swingCurve * 2;
        attackTilt = swingCurve * 0.28;
      }
    } else if (isAirborne) {
      attackTilt = isAscending ? -0.10 : 0.08;
    }

    // Impact recoil vibration when hitting enemy
    if (this.hitImpactAnimTimer > 0) {
      attackOffsetX += (Math.random() - 0.5) * 4;
      attackOffsetY += (Math.random() - 0.5) * 3;
    }

    ctx.save();
    ctx.translate(attackOffsetX, -bodyBob + attackOffsetY);
    ctx.rotate(bodyTilt + attackTilt);

    // Legs (Tucked up when airborne like Hollow Knight!)
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    if (isAirborne) {
      if (isAscending) {
        ctx.roundRect(-5, 6, 4, 6, 2);
        ctx.roundRect(1, 6, 4, 5, 2);
      } else {
        ctx.roundRect(-6, 10, 4, 9, 2);
        ctx.roundRect(2, 11, 4, 9, 2);
      }
    } else {
      const legWalk = isMoving ? Math.sin(Date.now() / 60) * 5 : 0;
      ctx.roundRect(-6 + legWalk, 12, 4, 10, 2);
      ctx.roundRect(2 - legWalk, 14, 4, 9, 2);
    }
    ctx.fill();

    // Mask / Head with ivory gradient and clean horn curves
    const maskGrad = ctx.createLinearGradient(0, -42, 0, 0);
    if (isShade) {
      maskGrad.addColorStop(0, '#38bdf8');
      maskGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = maskGrad;
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 10;
    } else {
      maskGrad.addColorStop(0, '#ffffff');
      maskGrad.addColorStop(0.7, '#f8fafc');
      maskGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = maskGrad;
    }
    
    ctx.beginPath();
    ctx.ellipse(0, -12, 15, 11, 0, 0, Math.PI * 2);
    
    // Left horn
    ctx.moveTo(-8, -18);
    ctx.quadraticCurveTo(-17, -33, -13, -42);
    ctx.quadraticCurveTo(-5, -29, -2, -22);
    
    // Right horn
    ctx.moveTo(8, -18);
    ctx.quadraticCurveTo(17, -33, 13, -42);
    ctx.quadraticCurveTo(5, -29, 2, -22);
    ctx.fill();

    // Horn inner bevel accents
    ctx.strokeStyle = isShade ? '#67e8f9' : '#e2e8f0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-7, -22);
    ctx.lineTo(-11, -38);
    ctx.moveTo(7, -22);
    ctx.lineTo(11, -38);
    ctx.stroke();

    // Eyes with Specular Sparkle & Aura
    ctx.fillStyle = isShade ? '#ffffff' : '#020617';
    if (isShade) {
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 6;
    }
    ctx.beginPath();
    ctx.ellipse(-6, -11, 3.5, 6.5, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(6, -11, 3.5, 6.5, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Specular eye highlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-5.5, -13, 1.2, 0, Math.PI * 2);
    ctx.arc(6.5, -13, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Counter Buff / Soul Flare
    if (this.hasCounterBuff || this.soul >= 90) {
      const gleamColor = this.hasCounterBuff ? '#facc15' : '#38bdf8';
      ctx.save();
      ctx.fillStyle = gleamColor;
      ctx.shadowColor = gleamColor;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(-5, -11, 1.8, 0, Math.PI * 2);
      ctx.arc(7, -11, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Reset shadow
    ctx.shadowBlur = 0;
    ctx.restore();

    // ----------------------------------------------------
    // Ferrão Antigo Original de Hollow Knight (Design Clássico Triangular Puro)
    // ----------------------------------------------------
    const nailGrad = ctx.createLinearGradient(-5, 0, 40, 10);
    if (mods.furyOfTheFallen && this.health === 1) {
      nailGrad.addColorStop(0, '#ef4444');
      nailGrad.addColorStop(1, '#7f1d1d');
    } else {
      nailGrad.addColorStop(0, '#f8fafc');
      nailGrad.addColorStop(0.5, '#cbd5e1');
      nailGrad.addColorStop(1, '#94a3b8');
    }

    const isDreamActive = this.attackType === 'dream_nail' && this.attackAnimTimer > 0;
    const isDream = isDreamActive || this.isChargingDreamNail;

    if (isDivingState) {
      // 1. Pose de mergulho clássica do ferrão apontado reto para baixo com vibração de ar
      ctx.save();
      const diveJitter = (Math.random() - 0.5) * 1.5;
      ctx.translate(diveJitter, 0);
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(6, 46);
      ctx.lineTo(-6, 46);
      ctx.closePath();
      ctx.fillStyle = nailGrad;
      ctx.fill();
      ctx.strokeStyle = this.state === PlayerState.DESCENDING_DARK ? '#c084fc' : '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

    } else if (this.attackAnimTimer > 0) {
      const totalDur = this.attackType === 'dream_nail' ? 0.32 : ATTACK_DURATION;
      const progress = Math.max(0, Math.min(1, 1 - (this.attackAnimTimer / totalDur)));
      const swingPulse = Math.sin(progress * Math.PI);
      const rBonus = (mods.nailRangeMultiplier - 1.0) * 8;

      ctx.save();
      if (this.attackType === 'nail_up') {
        // 2. Animação de Corte para Cima (Skyward Piercing Slash)
        // Rastro fantasma sutil do ferrão clássico durante o golpe ascendente
        if (progress > 0.15 && progress < 0.85) {
          ctx.save();
          const ghostThrust = Math.sin(Math.max(0, progress - 0.14) * Math.PI) * 12;
          ctx.translate(0, -ghostThrust);
          ctx.rotate((progress - 0.6) * -0.22);
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = isDream ? '#f472b6' : '#cbd5e1';
          ctx.beginPath();
          ctx.moveTo(0, -66 - rBonus);
          ctx.lineTo(6, -21);
          ctx.lineTo(-6, -21);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        const upThrust = swingPulse * 14;
        const upTilt = (progress - 0.5) * -0.26;
        ctx.translate(0, -upThrust);
        ctx.rotate(upTilt);

        ctx.fillStyle = isDream ? '#f472b6' : nailGrad;
        if (isDream) {
          ctx.shadowColor = '#f472b6';
          ctx.shadowBlur = 14;
        }
        ctx.beginPath();
        ctx.moveTo(0, -66 - rBonus); // Ponta afiada clássica para cima
        ctx.lineTo(6, -21);          // Base direita
        ctx.lineTo(-6, -21);         // Base esquerda
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = isDream ? '#fde047' : '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Sulco central clássico
        ctx.strokeStyle = isDream ? '#ffffff' : '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -60 - rBonus);
        ctx.lineTo(0, -21);
        ctx.stroke();

      } else if (this.attackType === 'nail_down') {
        // 3. Animação de Corte para Baixo (Pogo com Recuo Elástico Dinâmico)
        const isRecoil = this.pogoRecoilAnimTimer > 0;
        const recoilJitter = isRecoil ? (Math.random() - 0.5) * 4 : 0;
        const recoilKick = isRecoil ? -8 : 0;
        const downThrust = (swingPulse * 12) + recoilKick;
        const downTilt = (progress - 0.5) * 0.18;

        // Rastro fantasma sutil do ferrão clássico durante o pogo
        if (progress > 0.15 && progress < 0.85 && !isRecoil) {
          ctx.save();
          const ghostThrust = Math.sin(Math.max(0, progress - 0.14) * Math.PI) * 10;
          ctx.translate(0, ghostThrust);
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = isDream ? '#f472b6' : '#cbd5e1';
          ctx.beginPath();
          ctx.moveTo(0, 64 + rBonus);
          ctx.lineTo(6, 17);
          ctx.lineTo(-6, 17);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        ctx.translate(recoilJitter, downThrust);
        ctx.rotate(downTilt);

        ctx.fillStyle = isDream ? '#f472b6' : nailGrad;
        if (isDream) {
          ctx.shadowColor = '#f472b6';
          ctx.shadowBlur = 14;
        } else if (isRecoil) {
          ctx.shadowColor = '#ffffff';
          ctx.shadowBlur = 12;
        }
        ctx.beginPath();
        ctx.moveTo(0, 64 + rBonus); // Ponta afiada clássica para baixo
        ctx.lineTo(6, 17);
        ctx.lineTo(-6, 17);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = isDream ? '#fde047' : '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Sulco central clássico
        ctx.strokeStyle = isDream ? '#ffffff' : '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, 58 + rBonus);
        ctx.lineTo(0, 18);
        ctx.stroke();

      } else if (this.attackType === 'nail_finisher') {
        // 4. Animação de Combo 3: Clivagem Pesada Finalizadora com Arco Amplo e Rastro Dourado
        if (progress > 0.12 && progress < 0.88) {
          // Ghost trail do ferrão clássico no golpe pesado
          ctx.save();
          const ghostAngle = -0.7 + (progress - 0.12) * 1.4;
          ctx.translate(swingPulse * 8, 0);
          ctx.rotate(ghostAngle);
          ctx.globalAlpha = 0.32;
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.moveTo(6, -8);
          ctx.lineTo(48 + rBonus, 12);
          ctx.lineTo(14, -18);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        const swingAngle = -0.75 + progress * 1.55;
        const forwardThrust = swingPulse * 13;
        ctx.translate(forwardThrust, 0);
        ctx.rotate(swingAngle);

        ctx.fillStyle = nailGrad;
        ctx.beginPath();
        ctx.moveTo(6, -8);
        ctx.lineTo(48 + rBonus, 12);
        ctx.lineTo(14, -18);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 14;
        ctx.stroke();

        // Sulco central
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(10, -5);
        ctx.lineTo(38 + rBonus, 8);
        ctx.stroke();

      } else if (this.attackType === 'nail_slash_2') {
        // 5. Animação de Combo 2: Corte Ascendente Rápido (Backhand Slash)
        if (progress > 0.12 && progress < 0.88) {
          ctx.save();
          const ghostAngle = 0.45 - (progress - 0.12) * 0.9;
          ctx.translate(swingPulse * 6, -3);
          ctx.rotate(ghostAngle);
          ctx.globalAlpha = 0.3;
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(8, 8);
          ctx.lineTo(44 + rBonus, -16);
          ctx.lineTo(12, 16);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        const swingAngle = 0.48 - progress * 0.98;
        const forwardThrust = swingPulse * 9;
        ctx.translate(forwardThrust, -swingPulse * 2);
        ctx.rotate(swingAngle);

        ctx.fillStyle = nailGrad;
        ctx.beginPath();
        ctx.moveTo(8, 8);
        ctx.lineTo(44 + rBonus, -16);
        ctx.lineTo(12, 16);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Sulco central
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(11, 7);
        ctx.lineTo(36 + rBonus, -11);
        ctx.stroke();

      } else {
        // 6. Animação de Ataque Lateral 1 (Corte Frontal Ágil & Ferrão dos Sonhos)
        if (progress > 0.12 && progress < 0.88) {
          ctx.save();
          const ghostAngle = -0.55 + (progress - 0.12) * 0.95;
          ctx.translate(swingPulse * 6, 0);
          ctx.rotate(ghostAngle);
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = isDream ? '#f472b6' : '#cbd5e1';
          ctx.beginPath();
          ctx.moveTo(8, 0);
          ctx.lineTo(42 + rBonus + (isDream ? 6 : 0), 6);
          ctx.lineTo(15, -10);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        const swingAngle = -0.52 + progress * 0.98;
        const forwardThrust = swingPulse * 9;
        ctx.translate(forwardThrust, 0);
        ctx.rotate(swingAngle);

        ctx.fillStyle = isDream ? '#f472b6' : nailGrad;
        if (isDream) {
          ctx.shadowColor = '#f472b6';
          ctx.shadowBlur = 14;
        }
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(42 + rBonus + (isDream ? 6 : 0), 6);
        ctx.lineTo(15, -10);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = isDream ? '#fde047' : '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Linha de brilho do ferrão
        ctx.strokeStyle = isDream ? '#ffffff' : '#f8fafc';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(11, -2);
        ctx.lineTo(34 + rBonus, 3);
        ctx.stroke();
      }
      ctx.restore();

    } else if (this.isChargingDreamNail) {
      // 7. Postura de Carga do Ferrão dos Sonhos com Aura Mística Cintilante
      ctx.save();
      const chargePulse = Math.sin(Date.now() / 60) * 1.6;
      ctx.translate(-2, chargePulse);
      ctx.rotate(-0.38);

      ctx.fillStyle = '#f472b6';
      ctx.shadowColor = '#f472b6';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(10, 5);
      ctx.lineTo(27, 15);
      ctx.lineTo(12, 7);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();

    } else if (this.focusTimer > 0) {
      // 8. Animação de Foco / Cura de Alma: ferrão apoiado verticalmente com pulsar de Alma
      ctx.save();
      const soulPulse = Math.sin(Date.now() / 90) * 1.2;
      ctx.translate(-2, 5 + soulPulse * 0.5);
      ctx.rotate(0.82);

      ctx.fillStyle = nailGrad;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 10 + Math.abs(soulPulse) * 6;
      ctx.beginPath();
      ctx.moveTo(10, 5);
      ctx.lineTo(25, 15);
      ctx.lineTo(12, 7);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

    } else if (this.state === PlayerState.DASHING || this.state === PlayerState.SHADE_DASHING) {
      // 9. Animação durante Dash (Manto da Mariposa / Manto Sombrio): lâmina recolhida cortando o ar
      ctx.save();
      ctx.translate(-6, 2);
      ctx.rotate(-0.65);

      ctx.fillStyle = nailGrad;
      ctx.beginPath();
      ctx.moveTo(10, 5);
      ctx.lineTo(25, 15);
      ctx.lineTo(12, 7);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = this.state === PlayerState.SHADE_DASHING ? '#c084fc' : '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

    } else if (this.state === PlayerState.HURT || this.invulnTimer > 0.8) {
      // 10. Animação de Reação a Dano: recuo e estremecimento defensivo
      ctx.save();
      const hurtJitter = (Math.random() - 0.5) * 3;
      ctx.translate(-4 + hurtJitter, hurtJitter);
      ctx.rotate(-0.45);

      ctx.fillStyle = nailGrad;
      ctx.beginPath();
      ctx.moveTo(10, 5);
      ctx.lineTo(25, 15);
      ctx.lineTo(12, 7);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

    } else if (!this.isGrounded && this.vy < -40) {
      // 11. Animação Aérea de Salto (Subindo): ferrão inclinado aerodinamicamente para trás cortando o vento
      ctx.save();
      ctx.translate(-3, 1);
      ctx.rotate(-0.32);

      ctx.fillStyle = nailGrad;
      ctx.beginPath();
      ctx.moveTo(10, 5);
      ctx.lineTo(25, 15);
      ctx.lineTo(12, 7);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();

    } else if (!this.isGrounded && this.vy > 80) {
      // 12. Animação Aérea de Queda (Descendo): lâmina aponta ligeiramente para cima acompanhando a gravidade
      ctx.save();
      const fallWind = Math.sin(Date.now() / 45) * 0.06;
      ctx.translate(1, -1);
      ctx.rotate(0.24 + fallWind);

      ctx.fillStyle = nailGrad;
      ctx.beginPath();
      ctx.moveTo(10, 5);
      ctx.lineTo(25, 15);
      ctx.lineTo(12, 7);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();

    } else {
      // 13. Ferrão antigo em repouso ao lado da capa (Design clássico com balanço de passos e respiração)
      ctx.save();
      const walkBobX = isMoving ? Math.sin(Date.now() / 65) * 1.5 : 0;
      const walkBobY = isMoving ? Math.abs(Math.cos(Date.now() / 65)) * 1.4 : Math.sin(Date.now() / 380) * 0.6;
      const walkTilt = isMoving ? Math.sin(Date.now() / 65) * 0.08 : 0;

      ctx.translate(walkBobX, walkBobY);
      ctx.rotate(walkTilt);

      ctx.fillStyle = nailGrad;
      ctx.beginPath();
      ctx.moveTo(10, 5);
      ctx.lineTo(25, 15);
      ctx.lineTo(12, 7);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  destroy() {
    this.afterimages = [];
    this.weaverSpiders = [];
  }
}

export class GameEngine {
  input = new Input();
  player = new Player();
  arena: ArenaManager | AbsoluteKnightArena | AuraEternaArena | MoonLordArena;
  boss: BossAI | AbsoluteKnightAI | MoonLordAI | AuraEternaAI;

  playerHitboxes: PlayerHitbox[] = [];
  particles: Particle[] = [];
  combatFx = new CombatFxManager();
  
  running = false;
  rafId = 0;
  lastTime = 0;
  private _screenShake = 0;
  get screenShake(): number {
    return this._screenShake;
  }
  set screenShake(val: number) {
    if (val <= 0) {
      this._screenShake = 0;
      return;
    }
    const mult = SettingsManager.load().videoGraphics?.screenShake ?? 1.0;
    this._screenShake = val * mult;
  }

  private _hitStopTimer = 0;
  get hitStopTimer(): number {
    return this._hitStopTimer;
  }
  set hitStopTimer(val: number) {
    if (val <= 0) {
      this._hitStopTimer = 0;
      return;
    }
    const strength = SettingsManager.load().videoGraphics?.hitstopStrength ?? 'normal';
    if (strength === 'off') {
      this._hitStopTimer = 0;
      return;
    }
    const mult = strength === 'reduced' ? 0.5 : 1.0;
    this._hitStopTimer = val * mult;
  }
  cameraY = 0; // Vertical camera for Phase 5 climb
  modifiers: ComputedCharmModifiers;

  // Code 44552: Arcane Cursor Combat System
  isCursorCombatActive: boolean = false;
  cursorTrail: { x: number; y: number; time: number }[] = [];
  cursorSlashCooldown: number = 0;
  cursorAttackAnimTimer: number = 0;
  cursorAttackFacing: number = 0;
  cursorAttackPattern: 'slash_down' | 'slash_up' | 'thrust' = 'slash_down';
  cursorComboCount: number = 0;
  prevWorldMouseX: number = 0;
  prevWorldMouseY: number = 0;
  cursorMagicAnimTimer: number = 0;
  cursorMagicType: 'ground' | 'up' | 'missile' | null = null;
  cursorMagicOriginX: number = 0;
  cursorMagicOriginY: number = 0;

  // 2º Cursor Fantasma: Surge na tela e ataca exatamente 10 vezes o chefe
  spectralCursorActive: boolean = false;
  spectralCursorX: number = 0;
  spectralCursorY: number = 0;
  spectralCursorAttacksRemaining: number = 0;
  spectralCursorSlashInterval: number = 0;
  spectralCursorAngle: number = 0;
  spectralCursorFlash: number = 0;
  cloneTimer: number = 0;
  private recorder: VideoRecorder | null = null;
  private isRecording: boolean = false;
  
  private lastStateBroadcastTime = 0;
  private lastBroadcastHealth = -1;
  private lastBroadcastBossHealth = -1;
  private lastBroadcastPhase = '';

  constructor(public canvas: HTMLCanvasElement, public onStateChange: (s: GameState) => void) {
    if ((window as any).Achievements) {
      (window as any).Achievements.onFightStart();
    }
    const activeBossId = BossManager.getActiveBossId();
    if (activeBossId === 'aura_eterna') {
      this.boss = new AuraEternaAI();
      this.arena = new AuraEternaArena();
    } else if (activeBossId === 'absolute_knight') {
      this.boss = new AbsoluteKnightAI();
      this.arena = new AbsoluteKnightArena();
    } else if (activeBossId === 'moon_lord') {
      this.boss = new MoonLordAI();
      this.arena = new MoonLordArena();
    } else {
      this.boss = new BossAI();
      this.arena = new ArenaManager();
      if (activeBossId === 'lumina_guardian') {
        this.boss.isAtomicRadiance = false; // Customize later
      }
    }
    this.modifiers = CharmManager.getModifiers();
    this.isCursorCombatActive = CharmManager.isEquipped('cursor_master');
    this.player.initStats(this.modifiers);
    AudioManager.playBossMusic(activeBossId, 'PHASE_1');
  }

  refreshModifiers() {
    this.modifiers = CharmManager.getModifiers();
    this.isCursorCombatActive = CharmManager.isEquipped('cursor_master');
    this.player.applyCharmModifiers(this.modifiers);
  }

  enableAtomicRadiance() {
    this.boss.enableAtomic();
  }

  getBossDreamDialogue(): string {
    if (!this.boss) return '...';
    
    // Radiance (BossAI)
    if (this.boss instanceof BossAI) {
      const quotes = [
        '...A LUZ... NUNCA SE APAGARÁ...',
        '...ME LEMBREM...',
        '...EU SOU O AMANHECER DO MUNDO...',
        '...ANTIGOS... VOCÊS CAÍRAM...',
        '...O VAZIO NÃO PODE ME CONSUMIR...'
      ];
      return quotes[Math.floor(Math.random() * quotes.length)];
    }

    // Absolute Knight (AbsoluteKnightAI)
    if (this.boss instanceof AbsoluteKnightAI) {
      const quotes = [
        '...Sem mente para pensar...',
        '...Sem vontade para quebrar...',
        '...Sem voz para clamar sofrimento...',
        '...Nascido de Deus e do Vazio...',
        '...Irmão... sele o destino...'
      ];
      return quotes[Math.floor(Math.random() * quotes.length)];
    }

    // Aura Eterna (AuraEternaAI)
    if (this.boss instanceof AuraEternaAI) {
      const quotes = [
        '...A Luz que transcende o tempo...',
        '...Eterna vigília nos céus divinos...',
        '...Harmonia imaculada entre Sol e Vazio...',
        '...A alma resplandece na infinidade...'
      ];
      return quotes[Math.floor(Math.random() * quotes.length)];
    }

    return '...O Vazio sussurra verdades esquecidas...';
  }

  spawnParticles(x: number, y: number, count: number, color: string, shape: 'square' | 'circle' | 'feather' | 'spore' = 'square') {
    const settings = SettingsManager.load().videoGraphics;
    const isMaxOpt = !!settings?.maxOptimization;
    const quality = settings?.particlesQuality ?? 'high';

    if (isMaxOpt || quality === 'off') {
      // In max optimization mode, strictly clamp particles to 0-2 for vital hit feedback only
      if (this.particles.length > 8) return;
      const safeCount = Math.min(count, 2);
      for (let i = 0; i < safeCount; i++) {
        let angle = Math.random() * Math.PI * 2;
        let speed = Math.random() * 180 + 30;
        let size = 2;
        let life = 0.15;
        this.particles.push(new Particle(x, y, Math.cos(angle)*speed, Math.sin(angle)*speed, color, life, life, size, shape));
      }
      return;
    }

    const maxLimit = quality === 'low' ? 35 : quality === 'medium' ? 75 : 140;
    const factor = quality === 'low' ? 0.35 : quality === 'medium' ? 0.65 : 1.0;

    if (this.particles.length > maxLimit) {
      this.particles.splice(0, this.particles.length - Math.floor(maxLimit * 0.7));
    }
    const safeCount = Math.max(1, Math.min(Math.round(count * factor), 20));
    for (let i = 0; i < safeCount; i++) {
      let angle = Math.random() * Math.PI * 2;
      let speed = Math.random() * 300 + 50;
      let size = Math.random() * 5 + 2;
      let life = Math.random() * 0.35 + 0.15;
      this.particles.push(new Particle(x, y, Math.cos(angle)*speed, Math.sin(angle)*speed, color, life, life, size, shape));
    }
  }

  update(dt: number) {
    if (PantheonManager.isActive()) {
      const bossHpPct = this.boss.maxHealth > 0 ? (this.boss.health / this.boss.maxHealth) * 100 : 100;
      let actionState = 'idle';
      if (this.player.isDashing) actionState = 'dash';
      else if (this.player.attackAnimTimer > 0) actionState = 'slash';
      else if (Math.abs(this.player.vx) > 100) actionState = 'move';
      
      const bossX = (this.boss as any).x || GAME_WIDTH / 2;
      const bossY = (this.boss as any).y || GAME_HEIGHT / 2;
      const bossState = (this.boss as any).currentAttack || 'IDLE';
      const knightDir = this.player.facing;

      PantheonManager.recordFrame(this.player.x, this.player.y, bossHpPct, actionState, bossX, bossY, bossState, knightDir);
    }

    const isPlayerDead = this.player.health <= 0 && this.player.lifeblood <= 0;
    if (isPlayerDead) return;

    this.combatFx.update(dt);

    if (this._screenShake > 0) {
      this._screenShake -= dt;
      if (this._screenShake < 0) this._screenShake = 0;
    }

    if (this._hitStopTimer > 0) {
      this._hitStopTimer -= dt;
      return; // Freeze the game world temporarily
    }

    // Ambient floating golden essence motes (optimized rate)
    const settings = SettingsManager.load().videoGraphics;
    const isMaxOpt = !!settings?.maxOptimization;
    if (!isMaxOpt && settings?.particlesQuality !== 'off') {
      const moteRate = settings?.particlesQuality === 'low' ? 0 : settings?.particlesQuality === 'medium' ? 0.04 : 0.10;
      if (moteRate > 0 && Math.random() < moteRate) {
        this.particles.push(new Particle(
          Math.random() * GAME_WIDTH, 
          GAME_HEIGHT + this.cameraY, 
          (Math.random() - 0.5) * 60, 
          -Math.random() * 150 - 50, 
          '#fef08a', 
          3, 3, 
          Math.random() * 4 + 2,
          'circle'
        ));
      }
    }

    // 1. Update Arena
    this.arena.update(dt, this.player.y);

    // 2. Update Player
    this.player.update(dt, this, this.modifiers);

    // 3. Update Boss AI
    this.boss.update(dt, this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, this.player.vx, this.player.vy, this.arena, this);

    // 4. Update Camera for Vertical Climb in Phase 5
    if (this.boss.phase === BossPhase.PHASE_5) {
      // Target camera centers around player vertical position smoothly
      const targetCamY = Math.min(0, this.player.y - 450);
      this.cameraY += (targetCamY - this.cameraY) * Math.min(1, dt * 6);
    } else if (this.boss.phase === BossPhase.PHASE_6 || this.boss.phase === BossPhase.FINAL_VULNERABLE) {
      this.cameraY = -3400; // Summit position
    } else {
      this.cameraY += (0 - this.cameraY) * Math.min(1, dt * 5);
    }

    // 5. Update Particles & Smart Entity Culling
    const camTop = this.cameraY - 120;
    const camBottom = this.cameraY + GAME_HEIGHT + 120;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      let p = this.particles[i];
      p.update(dt);
      if (p.life <= 0 || p.x < -100 || p.x > GAME_WIDTH + 100 || p.y < camTop - 250 || p.y > camBottom + 250) {
        this.particles.splice(i, 1);
      }
    }

    // Smart Particle Pool Limit: mantém 60fps constantes sem travamentos de Garbage Collection
    const maxParticles = isMaxOpt ? 45 : (settings?.particlesQuality === 'low' ? 35 : (settings?.particlesQuality === 'medium' ? 65 : 85));
    if (this.particles.length > maxParticles) {
      this.particles.splice(0, this.particles.length - maxParticles);
    }

    // 6. Player Hitbox Collisions with Boss and Projectiles
    const bossHitbox = this.boss.getHitbox();

    // Homing missiles auto-steering towards Boss
    if (bossHitbox) {
      const bTargetX = bossHitbox.x + bossHitbox.w / 2;
      const bTargetY = bossHitbox.y + bossHitbox.h / 2;
      for (const hb of this.playerHitboxes) {
        if (hb.active && hb.type === 'cursor_homing_missile') {
          const dx = bTargetX - (hb.x + hb.w / 2);
          const dy = bTargetY - (hb.y + hb.h / 2);
          const angle = Math.atan2(dy, dx);
          const speed = 980;
          hb.vx += (Math.cos(angle) * speed - hb.vx) * Math.min(1, dt * 10);
          hb.vy += (Math.sin(angle) * speed - hb.vy) * Math.min(1, dt * 10);
        }
      }
    }

    // Cursor Combat Mode (Code 44552)
    if (this.isCursorCombatActive) {
      const mouseCanvasPos = this.input.getCanvasMousePos(this.canvas);
      const worldMouseX = mouseCanvasPos.x;
      const worldMouseY = mouseCanvasPos.y + this.cameraY;

      if (this.prevWorldMouseX === 0 && this.prevWorldMouseY === 0) {
        this.prevWorldMouseX = worldMouseX;
        this.prevWorldMouseY = worldMouseY;
      }

      // Update animation timers
      if (this.cursorAttackAnimTimer > 0) {
        this.cursorAttackAnimTimer -= dt;
      }
      if (this.cursorMagicAnimTimer > 0) {
        this.cursorMagicAnimTimer -= dt;
      }
      if (this.spectralCursorFlash > 0) {
        this.spectralCursorFlash -= dt;
      }

      // Update trailing ribbon
      const nowMs = performance.now();
      this.cursorTrail.push({ x: worldMouseX, y: worldMouseY, time: nowMs });
      this.cursorTrail = this.cursorTrail.filter(pt => nowMs - pt.time <= 240);

      if (this.cursorSlashCooldown > 0) {
        this.cursorSlashCooldown -= dt;
      }

      // Detect if cursor line segment passed through the boss or clicked directly
      const isLeftDown = this.input.isDown('Mouse0');
      const isLeftJustPressed = this.input.isJustPressed('Mouse0');
      let hitTriggered = false;

      if (bossHitbox) {
        const lineCrossedBoss = lineSegmentIntersectsRect(
          this.prevWorldMouseX, this.prevWorldMouseY,
          worldMouseX, worldMouseY,
          bossHitbox.x, bossHitbox.y, bossHitbox.w, bossHitbox.h
        );

        const isCursorInsideBoss = (
          worldMouseX >= bossHitbox.x && worldMouseX <= bossHitbox.x + bossHitbox.w &&
          worldMouseY >= bossHitbox.y && worldMouseY <= bossHitbox.y + bossHitbox.h
        );

        const mouseMovedDist = Math.hypot(worldMouseX - this.prevWorldMouseX, worldMouseY - this.prevWorldMouseY);

        // Strike when crossing the boss hitbox or clicking/dragging across the boss
        if ((lineCrossedBoss || isCursorInsideBoss) && mouseMovedDist > 15 && this.cursorSlashCooldown <= 0) {
          hitTriggered = true;
          this.cursorSlashCooldown = 0.22; // Controlled cadence: balanced attack speed

          // Alternate attack pattern: 0 -> slash_down (corte baixo), 1 -> slash_up (corte cima), 2 -> thrust (pontada)
          this.cursorComboCount = (this.cursorComboCount + 1) % 3;
          if (this.cursorComboCount === 0) {
            this.cursorAttackPattern = 'slash_down';
          } else if (this.cursorComboCount === 1) {
            this.cursorAttackPattern = 'slash_up';
          } else {
            this.cursorAttackPattern = 'thrust';
          }

          const moveAngle = Math.atan2(worldMouseY - this.prevWorldMouseY, worldMouseX - this.prevWorldMouseX);
          this.cursorAttackFacing = (mouseMovedDist > 2) ? moveAngle : 0;
          this.cursorAttackAnimTimer = 0.25;

          // Apply fixed damage directly at the cursor / knife tip
          const slashDmg = 18; // Fixed damage (independent of charms)
          DamageSystem.applyDamageToBoss(this.boss, slashDmg, 'Corte do Cursor', true, this);
          AudioManager.playNailSlash();
          AudioManager.playNailHit();
          this.player.soul = Math.min(MAX_SOUL, this.player.soul + 5);

          // Spawn visual slash hitbox at the exact hotspot
          const slashHb = new PlayerHitbox(
            worldMouseX - 35, worldMouseY - 35, 70, 70,
            0, 0, 0.16, 'cursor_slash', slashDmg, this.cursorAttackFacing
          );
          this.playerHitboxes.push(slashHb);

          this.spawnParticles(worldMouseX, worldMouseY, 12, '#38bdf8', 'feather');
          this.spawnParticles(worldMouseX, worldMouseY, 8, '#ffffff', 'circle');
          this.combatFx.spawnDamageNumber(worldMouseX, worldMouseY - 20, slashDmg, this.cursorAttackPattern === 'thrust' ? 'crit' : 'normal');
        }
      }

      // Cursor Master: Direct cursor slicing on Aura Eterna minions, specters, clones & crystals
      if (this.boss instanceof AuraEternaAI) {
        const aeBoss = this.boss as AuraEternaAI;
        const mouseDist = Math.hypot(worldMouseX - this.prevWorldMouseX, worldMouseY - this.prevWorldMouseY);

        // 1. Direct cursor slicing on Light Specters (Capangas / Minions)
        for (const specter of aeBoss.lightSpecters) {
          if (specter.active && !specter.destroyed) {
            const sRect = { x: specter.x - specter.radius, y: specter.y - specter.radius, w: specter.radius * 2, h: specter.radius * 2 };
            const lineCrossed = lineSegmentIntersectsRect(
              this.prevWorldMouseX, this.prevWorldMouseY,
              worldMouseX, worldMouseY,
              sRect.x, sRect.y, sRect.w, sRect.h
            );
            const isInside = (
              worldMouseX >= sRect.x && worldMouseX <= sRect.x + sRect.w &&
              worldMouseY >= sRect.y && worldMouseY <= sRect.y + sRect.h
            );

            if ((lineCrossed || isInside) && (mouseDist > 6 || isLeftJustPressed || isLeftDown)) {
              specter.takeDamage(24);
              AudioManager.playNailSlash();
              AudioManager.playNailHit();
              this.cursorAttackAnimTimer = 0.2;
              this.spawnParticles(specter.x, specter.y, 16, '#fef08a', 'circle');
              this.spawnParticles(specter.x, specter.y, 8, '#ffffff', 'feather');
              this.combatFx.spawnDamageNumber(specter.x, specter.y - 20, 24, 'crit');
              this.player.soul = Math.min(MAX_SOUL, this.player.soul + 8);
              break;
            }
          }
        }

        // 2. Direct cursor slicing on Mirror Clones (dissipates them with a radiant burst)
        for (let i = aeBoss.mirrorClones.length - 1; i >= 0; i--) {
          const clone = aeBoss.mirrorClones[i];
          const cRect = { x: clone.x - 45, y: clone.y - 65, w: 90, h: 130 };
          const lineCrossed = lineSegmentIntersectsRect(
            this.prevWorldMouseX, this.prevWorldMouseY,
            worldMouseX, worldMouseY,
            cRect.x, cRect.y, cRect.w, cRect.h
          );
          const isInside = (
            worldMouseX >= cRect.x && worldMouseX <= cRect.x + cRect.w &&
            worldMouseY >= cRect.y && worldMouseY <= cRect.y + cRect.h
          );

          if ((lineCrossed || isInside) && (mouseDist > 6 || isLeftJustPressed || isLeftDown)) {
            aeBoss.mirrorClones.splice(i, 1);
            AudioManager.playNailSlash();
            AudioManager.playCustomSound('impact');
            this.spawnParticles(clone.x, clone.y, 25, '#fef08a', 'circle');
            this.spawnParticles(clone.x, clone.y, 15, '#ffffff', 'feather');
            this.combatFx.spawnAlert(clone.x, clone.y - 30, '✦ CLONE DISSIPADO!', 'counter');
            this.player.soul = Math.min(MAX_SOUL, this.player.soul + 10);
            break;
          }
        }

        // 3. Direct cursor slicing on Arena Crystals
        for (const crystal of aeBoss.crystals) {
          if (crystal.active && !crystal.shattered) {
            const chb = crystal.getHitbox();
            if (chb) {
              const lineCrossed = lineSegmentIntersectsRect(
                this.prevWorldMouseX, this.prevWorldMouseY,
                worldMouseX, worldMouseY,
                chb.x, chb.y, chb.w, chb.h
              );
              const isInside = (
                worldMouseX >= chb.x && worldMouseX <= chb.x + chb.w &&
                worldMouseY >= chb.y && worldMouseY <= chb.y + chb.h
              );

              if ((lineCrossed || isInside) && (mouseDist > 8 || isLeftJustPressed || isLeftDown)) {
                aeBoss.shatterCrystal(crystal, this.player, this);
                AudioManager.playNailSlash();
                AudioManager.playNailHit();
                this.cursorAttackAnimTimer = 0.2;
                this.spawnParticles(crystal.x, crystal.y, 22, crystal.type === 'blue' ? '#38bdf8' : '#4ade80', 'circle');
                this.spawnParticles(crystal.x, crystal.y, 14, '#ffffff', 'feather');
                this.combatFx.spawnAlert(crystal.x, crystal.y - 25, 'CRISTAL CORTADO!', 'counter');
                this.player.soul = Math.min(MAX_SOUL, this.player.soul + 10);
                break;
              }
            }
          }
        }
      }

      
      // Right Click Special Soul Magic Attacks (2 homing projectiles that cost soul)
      if (this.input.isJustPressed('Mouse2')) {
        const spellCost = 33;
        if (this.player.soul < spellCost) {
          this.combatFx.spawnAlert(worldMouseX, worldMouseY - 30, 'SEM ALMA!', 'counter');
        } else {
          this.player.soul -= spellCost;
          AudioManager.playSpellSoul();
          this.screenShake = 0.15;
          let soulDmg = 33; // base damage

          // Dispara 2 projeteis teleguiados
          for (let i = -1; i <= 1; i += 2) { 
            let sideDir = (bossHitbox && (bossHitbox.x + bossHitbox.w / 2 < worldMouseX)) ? -1 : 1;
            let svx = sideDir * 780;
            let svy = i * 200; 
            const missile = new PlayerHitbox(
              worldMouseX - 15, worldMouseY - 15, 30, 30,
              svx, svy, 3.5, 'cursor_homing_missile', Math.round(soulDmg * 0.8), 1
            );
            this.playerHitboxes.push(missile);
          }
          this.spawnParticles(worldMouseX, worldMouseY, 25, '#38bdf8', 'circle');
          this.spawnParticles(worldMouseX, worldMouseY, 15, '#c084fc', 'feather');
          this.combatFx.spawnAlert(worldMouseX, worldMouseY - 25, 'PROJÉTEIS (2x)!', 'counter');
        }
      }

      this.prevWorldMouseX = worldMouseX;
      this.prevWorldMouseY = worldMouseY;

      // Update 2º Cursor Fantasma Autônomo (Executa exatamente 10 ATAQUES no Chefe)
      if (this.spectralCursorActive && this.spectralCursorAttacksRemaining > 0) {
        if (bossHitbox) {
          const bCenterX = bossHitbox.x + bossHitbox.w / 2;
          const bCenterY = bossHitbox.y + bossHitbox.h / 2;

          // Voa agilmente ao redor do chefe para desferir golpes
          const targetX = bCenterX + Math.cos(this.spectralCursorAngle) * 55;
          const targetY = bCenterY + Math.sin(this.spectralCursorAngle) * 45;
          this.spectralCursorX += (targetX - this.spectralCursorX) * Math.min(1, dt * 14);
          this.spectralCursorY += (targetY - this.spectralCursorY) * Math.min(1, dt * 14);

          this.spectralCursorSlashInterval -= dt;
          if (this.spectralCursorSlashInterval <= 0) {
            this.spectralCursorAttacksRemaining--;
            this.spectralCursorSlashInterval = 0.20; // 200ms entre cada um dos 10 ataques
            this.spectralCursorAngle = Math.random() * Math.PI * 2;
            this.spectralCursorFlash = 0.15;

            // Executa 1 ataque no chefe
            DamageSystem.applyDamageToBoss(this.boss, 18, '2º Cursor Fantasma', true, this);
            AudioManager.playNailSlash();
            AudioManager.playNailHit();
            this.player.soul = Math.min(MAX_SOUL, this.player.soul + 2);
            
            // Efeitos e hitbox de corte
            this.spawnParticles(this.spectralCursorX, this.spectralCursorY, 12, '#fde047', 'feather');
            this.spawnParticles(this.spectralCursorX, this.spectralCursorY, 8, '#ffffff', 'circle');
            const phantomSlash = new PlayerHitbox(
              this.spectralCursorX - 35, this.spectralCursorY - 35, 70, 70,
              0, 0, 0.14, 'cursor_slash', 18, Math.random() * Math.PI * 2
            );
            this.playerHitboxes.push(phantomSlash);

            // Alerta do golpe atual (10x -> 1x)
            this.combatFx.spawnDamageNumber(this.spectralCursorX, this.spectralCursorY - 20, 18, 'crit');

            // Se completou os 10 ataques, detona final
            if (this.spectralCursorAttacksRemaining <= 0) {
              this.spectralCursorActive = false;
              AudioManager.playParryClash();
              this.screenShake = 0.25;
              this.spawnParticles(this.spectralCursorX, this.spectralCursorY, 30, '#facc15', 'circle');
              this.combatFx.spawnShockwave(this.spectralCursorX, this.spectralCursorY, 110, '#fde047', '#ffffff');
              this.combatFx.spawnAlert(this.spectralCursorX, this.spectralCursorY - 30, 'COMBO 10x CONCLUÍDO!', 'counter');
            }
          }
        }
      }

      // Update Clone Timer
      if (this.cloneTimer > 0) {
        this.cloneTimer -= dt;
        if (Math.random() < 0.25) {
          this.spawnParticles(this.player.x - 50 * this.player.facing, this.player.y + 20, 2, '#38bdf8', 'feather');
        }
      }
    }

    for (let i = this.playerHitboxes.length - 1; i >= 0; i--) {
      let hb = this.playerHitboxes[i];
      hb.update(dt);
      
      // Hit Boss
      if (hb.active && hb.damage > 0 && bossHitbox && rectIntersect(hb, bossHitbox) && this.boss.invulnTimer <= 0) {
        const isSpellShriek = hb.type === 'spell_shriek';
        const canHit = isSpellShriek ? (hb.hitCount < 3 && (hb.timer - hb.lastHitTime >= 0.1)) : !hb.hasHitBoss;

        if (canHit) {
          const isMinion = hb.type.startsWith('minion_');
          const isSpell = hb.type.startsWith('spell');
          const isNail = !isSpell && !isMinion && !hb.type.startsWith('cursor_');

          const sourceName = isMinion ? 'Companheiro (Pet)' : (isNail ? 'Player Nail' : `Player Spell (${hb.type})`);
          DamageSystem.applyDamageToBoss(this.boss, hb.damage, sourceName, isNail, this);
          AudioManager.playNailHit();
          this.spawnParticles(this.boss.x, this.boss.y, 25, isMinion ? '#f43f5e' : '#ffffff', 'feather');
          
          if ((window as any).Achievements) {
            if (isMinion) {
              (window as any).Achievements.onPetHitBoss();
            } else if (isSpell) {
              (window as any).Achievements.onSpellHitBoss();
            } else if (isNail) {
              (window as any).Achievements.onNailHitBoss();
            }
          }
          
          if (isNail) {
             if (this.boss instanceof AbsoluteKnightAI) {
               ParrySystem.checkParry(this.player, this.boss, this);
             }
             const isFinisher = hb.type === 'nail_finisher';
             this.hitStopTimer = isFinisher ? 0.09 : 0.05; // Hitstop effect!
             this.screenShake = isFinisher ? 0.22 : 0.12;   // Screen shake effect!
             let gain = SOUL_PER_HIT + this.modifiers.soulPerHitBonus;
             this.player.soul = Math.min(MAX_SOUL, this.player.soul + gain);
             
             // Pogo bounce
             if (hb.type === 'nail_down') {
                this.hitStopTimer = 0.08; // More hitstop for pogo
                this.screenShake = 0.16;  // More screenshake for pogo
                this.player.vy = POGO_BOUNCE;
                this.player.hasDoubleJump = true;
                this.player.canDash = true;
                this.player.squashX = 0.78;
                this.player.squashY = 1.32;
                AudioManager.playPogo();
                this.spawnParticles(this.player.x + this.player.w/2, this.player.y + this.player.h, 25, '#ffffff', 'circle');
                if (this.combatFx) {
                  this.combatFx.spawnShockwave(this.player.x + this.player.w / 2, this.player.y + this.player.h, 65, '#ffffff', '#e0f2fe', true);
                }
             }
          }

          if (isSpellShriek) {
            hb.hitCount++;
            hb.lastHitTime = hb.timer;
            if (hb.hitCount >= 3) {
              hb.hasHitBoss = true;
            }
          } else {
            hb.hasHitBoss = true;
            if (hb.type === 'cursor_homing_missile') {
              hb.destroyed = true;
              this.spawnParticles(hb.x + hb.w/2, hb.y + hb.h/2, 15, '#c084fc', 'circle');
              if (this.combatFx) {
                this.combatFx.spawnFlash(hb.x + hb.w/2, hb.y + hb.h/2, 40, 'rgba(192, 132, 252, 0.6)');
              }
            }
          }
        }
      }

      // Ferrão dos Sonhos (Dream Nail Hit on Boss)
      if (hb.active && hb.type === 'dream_nail_slash' && !hb.hasHitBoss && bossHitbox && rectIntersect(hb, bossHitbox)) {
        hb.hasHitBoss = true;
        AudioManager.playDreamNailHit();
        this.screenShake = 0.22;
        this.hitStopTimer = 0.08;

        const hasDreamWielder = this.modifiers.hasDreamWielder;
        const soulGained = hasDreamWielder ? 66 : 33;
        this.player.soul = Math.min(MAX_SOUL, this.player.soul + soulGained);

        // Subconscious thought reading
        const dialogue = this.getBossDreamDialogue();
        if (this.combatFx && dialogue) {
          this.combatFx.spawnDreamDialogue(this.boss.x, this.boss.y - 95, dialogue);
        }

        // Shimmering dream essence explosion & alert
        this.spawnParticles(this.boss.x, this.boss.y, 45, '#f472b6', 'feather');
        this.spawnParticles(this.boss.x, this.boss.y, 30, '#fde047', 'circle');
        if (this.combatFx) {
          this.combatFx.spawnShockwave(this.boss.x, this.boss.y, 110, '#f472b6', '#fde047');
          this.combatFx.spawnAlert(this.boss.x, this.boss.y - 130, `+${soulGained} ALMA`, 'counter');
        }
      }

      // Pogo downward strike on orbs or swords
      if (hb.active && hb.type === 'nail_down') {
        // Pogo on Homing Orbs
        if ('orbs' in this.boss && Array.isArray((this.boss as any).orbs)) {
          for (let orb of (this.boss as any).orbs) {
            if (orb.active && rectIntersect(hb, { x: orb.x - orb.radius, y: orb.y - orb.radius, w: orb.radius*2, h: orb.radius*2 })) {
              this.player.vy = POGO_BOUNCE;
              this.player.hasDoubleJump = true;
              this.player.canDash = true;
              hb.hasHitBoss = true;
              orb.active = false;
              AudioManager.playPogo();
              this.spawnParticles(orb.x, orb.y, 20, '#fde047', 'circle');
            }
          }
        }
        // Pogo on Radial Swords
        if ('radialSwords' in this.boss && Array.isArray((this.boss as any).radialSwords)) {
          for (let sword of (this.boss as any).radialSwords) {
            if (sword.active && rectIntersect(hb, { x: sword.x - 15, y: sword.y - 15, w: 30, h: 30 })) {
              this.player.vy = POGO_BOUNCE;
              this.player.hasDoubleJump = true;
              this.player.canDash = true;
              hb.hasHitBoss = true;
              AudioManager.playPogo();
              this.spawnParticles(sword.x, sword.y, 15, '#ffffff', 'circle');
            }
          }
        }
      }

      // Hit & destroy Aura Eterna Light Specters & Clones
      if (hb.active && this.boss instanceof AuraEternaAI) {
        const aeBoss = this.boss as AuraEternaAI;
        for (const specter of aeBoss.lightSpecters) {
          if (specter.active && !specter.destroyed) {
            const sRect = { x: specter.x - specter.radius, y: specter.y - specter.radius, w: specter.radius * 2, h: specter.radius * 2 };
            if (rectIntersect(hb, sRect)) {
              const dmg = hb.damage > 0 ? hb.damage : 24;
              specter.takeDamage(dmg);
              AudioManager.playNailHit();
              this.spawnParticles(specter.x, specter.y, 16, '#fef08a', 'circle');
              this.combatFx.spawnDamageNumber(specter.x, specter.y - 20, dmg, 'normal');
              if (hb.type === 'nail_down') {
                this.player.vy = POGO_BOUNCE;
                this.player.hasDoubleJump = true;
                this.player.canDash = true;
                AudioManager.playPogo();
              }
              if (!hb.type.startsWith('spell') && !hb.type.includes('cursor')) {
                this.player.soul = Math.min(MAX_SOUL, this.player.soul + 8);
              }
              if (hb.type === 'cursor_homing_missile' || hb.type === 'minion_fireball' || hb.type === 'grubberfly_beam') {
                hb.destroyed = true;
              }
              break;
            }
          }
        }

        // Hit & dissipate Mirror Clones
        for (let i = aeBoss.mirrorClones.length - 1; i >= 0; i--) {
          const clone = aeBoss.mirrorClones[i];
          const cRect = { x: clone.x - 45, y: clone.y - 65, w: 90, h: 130 };
          if (rectIntersect(hb, cRect)) {
            aeBoss.mirrorClones.splice(i, 1);
            AudioManager.playNailHit();
            AudioManager.playCustomSound('impact');
            this.spawnParticles(clone.x, clone.y, 25, '#fef08a', 'circle');
            this.spawnParticles(clone.x, clone.y, 15, '#ffffff', 'feather');
            this.combatFx.spawnAlert(clone.x, clone.y - 30, '✦ CLONE DISSIPADO!', 'counter');
            if (!hb.type.startsWith('spell') && !hb.type.includes('cursor')) {
              this.player.soul = Math.min(MAX_SOUL, this.player.soul + 10);
            }
            if (hb.type === 'cursor_homing_missile' || hb.type === 'minion_fireball' || hb.type === 'grubberfly_beam') {
              hb.destroyed = true;
            }
            break;
          }
        }

        // Hit & shatter Aura Eterna Crystals with Nail, Spells, Nail Arts, Cursor Slashing, & Projectiles
        for (const crystal of aeBoss.crystals) {
          if (crystal.active && !crystal.shattered) {
            const chb = crystal.getHitbox();
            if (chb && rectIntersect(hb, chb)) {
              aeBoss.shatterCrystal(crystal, this.player, this);
              AudioManager.playNailHit();
              this.spawnParticles(crystal.x, crystal.y, 24, crystal.type === 'blue' ? '#38bdf8' : '#4ade80', 'circle');
              this.spawnParticles(crystal.x, crystal.y, 14, '#ffffff', 'feather');
              this.combatFx.spawnAlert(
                crystal.x, crystal.y - 25,
                crystal.type === 'blue' ? '✦ CRISTAL AZUL ATIVADO!' : '✦ CRISTAL VERDE ATIVADO!',
                'counter'
              );

              if (hb.type === 'nail_down') {
                this.player.vy = POGO_BOUNCE;
                this.player.hasDoubleJump = true;
                this.player.canDash = true;
                AudioManager.playPogo();
              }
              if (!hb.type.startsWith('spell') && !hb.type.includes('cursor')) {
                this.player.soul = Math.min(MAX_SOUL, this.player.soul + 12);
              }
              if (hb.type === 'cursor_homing_missile' || hb.type === 'minion_fireball' || hb.type === 'grubberfly_beam') {
                hb.destroyed = true;
              }
              break;
            }
          }
        }
      }

      // Hit & destroy Moon Leech Clots when fighting Moon Lord
      if (hb.active && this.boss instanceof MoonLordAI) {
        const mlBoss = this.boss as MoonLordAI;
        for (const clot of mlBoss.moonLeechClots) {
          if (!clot.isDestroyed && rectIntersect(hb, { x: clot.x - clot.radius, y: clot.y - clot.radius, w: clot.radius * 2, h: clot.radius * 2 })) {
            clot.hp -= hb.damage;
            AudioManager.playNailHit();
            this.spawnParticles(clot.x, clot.y, 16, '#be123c', 'circle');
            if (clot.hp <= 0) {
              clot.isDestroyed = true;
              this.spawnParticles(clot.x, clot.y, 25, '#00f5d4', 'circle');
            }
          }
        }
      }

      if (hb.destroyed) this.playerHitboxes.splice(i, 1);
    }

    // 7. Check Boss Attacks Collision with Player (All Radiance attacks cause 2 damage)
    if (!this.player.isAnyInvulnerable) {
      const isShadeInvuln = this.player.isShadeInvulnerable;

      
      // Boss Body Contact (Removed for Radiance per user request)
      const isRadiance = this.boss instanceof BossAI;
      if (!isRadiance && !(this.boss instanceof AbsoluteKnightAI)) {
        if (rectIntersect(this.player, { x: this.boss.x - this.boss.width/2, y: this.boss.y - this.boss.height/2, w: this.boss.width, h: this.boss.height })) {
          const isAuraEterna = this.boss instanceof AuraEternaAI;
          const bossName = isAuraEterna ? 'Aura Eterna - Presença Radiante' : 'Moon Lord - Body Contact';
          DamageSystem.applyDamageToPlayer(this.player, 2, bossName, this.player.x < this.boss.x ? -280 : 280, -220, this.modifiers, this, 'boss_body');
          this.screenShake = 0.2;
          if (isAuraEterna) {
            this.spawnParticles(this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, 16, '#fef08a', 'circle');
          }
        }
      }

      // Arena Spikes (Phase 2)
      if (this.arena.checkSpikeCollision(this.player.x + this.player.w/2, this.player.y + this.player.h/2, 16)) {
        DamageSystem.applyDamageToPlayer(this.player, 2, 'Absolute Radiance - Spike Floor', this.player.x < GAME_WIDTH / 2 ? 320 : -320, -280, this.modifiers, this, 'spikes');
        this.screenShake = 0.2;
      }

      // Beams
      for (const beam of this.boss.beams) {
        if (beam.checkCollision(this.player.x + this.player.w/2, this.player.y + this.player.h/2, 14)) {
          DamageSystem.applyDamageToPlayer(this.player, 2, 'Absolute Radiance - Beam Burst', this.player.facing * -200, -220, this.modifiers, this, 'beam');
          this.screenShake = 0.22;
          break;
        }
      }

      // Radial Swords
      for (const sword of this.boss.radialSwords) {
        if (sword.checkCollision(this.player.x + this.player.w/2, this.player.y + this.player.h/2, 14)) {
          DamageSystem.applyDamageToPlayer(this.player, 2, 'Absolute Radiance - Radial Sword', Math.cos(sword.angle) > 0 ? 250 : -250, -200, this.modifiers, this, 'radial_sword');
          this.screenShake = 0.18;
          break;
        }
      }

      // Falling Swords
      for (const fSword of this.boss.fallingSwords) {
        if (fSword.checkCollision(this.player.x + this.player.w/2, this.player.y + this.player.h/2, 14)) {
          DamageSystem.applyDamageToPlayer(this.player, 2, 'Absolute Radiance - Falling Sword', 0, -200, this.modifiers, this, 'falling_sword');
          this.screenShake = 0.18;
          break;
        }
      }

      // Sword Wall (Player can pass through gap, or phase right through with Shade Cloak / Dive invulnerability!)
      for (const sWall of this.boss.swordWalls) {
        if (sWall.checkCollision(this.player.x + this.player.w/2, this.player.y + this.player.h/2, 14, isShadeInvuln)) {
          DamageSystem.applyDamageToPlayer(this.player, 2, 'Absolute Radiance - Sword Wall', sWall.direction === 'left' ? 300 : -300, -200, this.modifiers, this, 'sword_wall');
          this.screenShake = 0.2;
          break;
        }
      }

      // Wall of Light (Safe to phase through with Shade Cloak or Dive!)
      for (const lWall of this.boss.wallsOfLight) {
        if (lWall.checkCollision(this.player.x + this.player.w/2, this.player.y + this.player.h/2, isShadeInvuln)) {
          DamageSystem.applyDamageToPlayer(this.player, 2, 'Absolute Radiance - Wall of Light', lWall.direction === 'left' ? 350 : -350, -200, this.modifiers, this, 'wall_of_light');
          this.screenShake = 0.22;
          break;
        }
      }

      // Homing Orbs
      for (const orb of this.boss.orbs) {
        if (orb.checkCollision(this.player.x + this.player.w/2, this.player.y + this.player.h/2, 14)) {
          if (isShadeInvuln) {
            // Player dashed through it, break the orb!
            orb.active = false;
            AudioManager.playNailHit(); // Breaking sound
            this.spawnParticles(orb.x, orb.y, 15, '#94a3b8', 'square'); // shadow/smoke particles
          } else {
            orb.active = false;
            DamageSystem.applyDamageToPlayer(this.player, 2, 'Absolute Radiance - Homing Orb', orb.vx > 0 ? 250 : -250, -200, this.modifiers, this, 'homing_orb');
            this.screenShake = 0.2;
            this.spawnParticles(orb.x, orb.y, 25, '#fde047', 'circle');
          }
          break;
        }
      }

      // Big Beam Laser (Phase 5 Climb)
      for (const bBeam of this.boss.bigBeams) {
        if (bBeam.checkCollision(this.player.x + this.player.w/2, this.player.y + this.player.h/2, 14)) {
          DamageSystem.applyDamageToPlayer(this.player, 2, 'Absolute Radiance - Big Beam', 0, -260, this.modifiers, this, 'big_beam');
          this.screenShake = 0.28;
          break;
        }
      }

      // --- Moon Lord Collisions ---
      if (this.boss instanceof MoonLordAI) {
        const mlBoss = this.boss as MoonLordAI;
        for (let i = mlBoss.phantasmalEyes.length - 1; i >= 0; i--) {
          const eye = mlBoss.phantasmalEyes[i];
          const dist = Math.hypot((this.player.x + this.player.w/2) - eye.x, (this.player.y + this.player.h/2) - eye.y);
          if (dist < eye.radius + 14) {
            if (isShadeInvuln) {
              mlBoss.phantasmalEyes.splice(i, 1);
              AudioManager.playNailHit();
              this.spawnParticles(eye.x, eye.y, 15, '#00f5d4', 'circle');
            } else {
              mlBoss.phantasmalEyes.splice(i, 1);
              DamageSystem.applyDamageToPlayer(this.player, 1, 'Moon Lord - Olho Fantasmagórico', eye.vx > 0 ? 220 : -220, -180, this.modifiers, this, 'projectile');
              this.screenShake = 0.18;
              this.spawnParticles(eye.x, eye.y, 20, '#00f5d4', 'circle');
            }
          }
        }
      }

      // --- Absolute Knight Collisions ---
      if (this.boss instanceof AbsoluteKnightAI) {
        const akBoss = this.boss as AbsoluteKnightAI;
        
        // Body Contact
        if (akBoss.checkHit(this.player.x, this.player.y, this.player.w, this.player.h)) {
          const knockDir = this.player.x < akBoss.x ? -300 : 300;
          DamageSystem.applyDamageToPlayer(this.player, 1, 'Cavaleiro Absoluto - Body Contact', knockDir, -200, this.modifiers, this, 'boss_body');
          this.screenShake = 0.15;
          // Wall separation push: push player/boss out of wall overlap
          if (this.player.x <= 20) {
            this.player.x = 25;
            akBoss.x = Math.max(90, akBoss.x + 40);
          } else if (this.player.x + this.player.w >= GAME_WIDTH - 20) {
            this.player.x = GAME_WIDTH - this.player.w - 25;
            akBoss.x = Math.min(GAME_WIDTH - 90, akBoss.x - 40);
          }
        }
        
        // Slash Hitbox
        if (akBoss.slashHitbox.active && !isShadeInvuln) {
          const sx = akBoss.slashHitbox.x;
          const sy = akBoss.slashHitbox.y;
          const sw = akBoss.slashHitbox.w;
          const sh = akBoss.slashHitbox.h;
          if (rectIntersect(this.player, {x: sx, y: sy, w: sw, h: sh})) {
            const clashed = ParrySystem.checkBladeClash(this.player, {x: sx, y: sy, w: sw, h: sh}, akBoss, this);
            if (!clashed) {
              DamageSystem.applyDamageToPlayer(this.player, 1, 'Cavaleiro Absoluto - Nail Slash', akBoss.facing * 350, -250, this.modifiers, this, 'nail_slash');
              this.screenShake = 0.25;
            }
          }
        }
        
        // Ground Waves
        for (const wave of akBoss.groundWaves) {
          if (wave.active && !isShadeInvuln && wave.checkHit(this.player.x, this.player.y, this.player.w, this.player.h)) {
            const clashed = ParrySystem.checkBladeClash(this.player, {x: wave.x - 20, y: wave.y - 20, w: 40, h: 40}, akBoss, this);
            if (clashed) {
              wave.active = false;
            } else {
              DamageSystem.applyDamageToPlayer(this.player, 1, 'Cavaleiro Absoluto - Ground Wave', wave.facing * 300, -200, this.modifiers, this, 'ground_wave');
              this.screenShake = 0.2;
            }
          }
        }
        
        // Spear Rain
        for (const spear of akBoss.spearRains) {
          if (spear.active && !isShadeInvuln && spear.checkHit(this.player.x, this.player.y, this.player.w, this.player.h)) {
            DamageSystem.applyDamageToPlayer(this.player, 1, 'Cavaleiro Absoluto - Spear Rain', 0, -150, this.modifiers, this, 'spear_rain');
            this.screenShake = 0.2;
          }
        }
        
        // Black Spheres
        for (const sphere of akBoss.blackSpheres) {
          if (sphere.active && !isShadeInvuln && sphere.checkHit(this.player.x, this.player.y, this.player.w, this.player.h)) {
            DamageSystem.applyDamageToPlayer(this.player, 2, 'Cavaleiro Absoluto - Black Sphere', sphere.vx > 0 ? 250 : -250, -200, this.modifiers, this, 'black_sphere');
            this.screenShake = 0.25;
            sphere.active = false; // Break sphere
          }
        }
      }

      // --- Aura Eterna Attack Collisions Against Player ---
      if (this.boss instanceof AuraEternaAI) {
        const aeBoss = this.boss as AuraEternaAI;
        const px = this.player.x + this.player.w / 2;
        const py = this.player.y + this.player.h / 2;
        const pr = 14;

        // 1. Light Bursts
        for (const burst of aeBoss.lightBursts) {
          if (burst.checkCollision(px, py, pr)) {
            burst.active = false;
            if (!isShadeInvuln) {
              DamageSystem.applyDamageToPlayer(this.player, 1, 'Aura Eterna - Rajada de Luz', burst.vx > 0 ? 250 : -250, -180, this.modifiers, this, 'aura_burst');
              this.screenShake = 0.18;
            }
            break;
          }
        }

        // 2. Celestial Spears
        for (const spear of aeBoss.celestialSpears) {
          if (spear.checkCollision(px, py, pr)) {
            if (!isShadeInvuln) {
              const dmg = spear.state === 'exploding' ? 2 : 1;
              DamageSystem.applyDamageToPlayer(this.player, dmg, 'Aura Eterna - Lança Celestial', 0, -200, this.modifiers, this, 'celestial_spear');
              this.screenShake = 0.22;
            }
            break;
          }
        }

        // 3. Light Sphere Rain
        for (const sphere of aeBoss.lightSpheres) {
          if (sphere.checkCollision(px, py, pr)) {
            sphere.active = false;
            if (!isShadeInvuln) {
              DamageSystem.applyDamageToPlayer(this.player, 1, 'Aura Eterna - Chuva de Luz', 0, -180, this.modifiers, this, 'light_rain');
              this.screenShake = 0.2;
            }
            break;
          }
        }

        // 4. Light Specters
        for (const specter of aeBoss.lightSpecters) {
          if (specter.checkCollision(px, py, pr)) {
            if (!isShadeInvuln) {
              DamageSystem.applyDamageToPlayer(this.player, 1, 'Aura Eterna - Espectro de Luz', specter.vx > 0 ? 200 : -200, -160, this.modifiers, this, 'light_specter');
              this.screenShake = 0.18;
            }
            specter.triggerExplosion();
            break;
          }
        }

        // 5. Wing Dive Trails
        for (const trail of aeBoss.wingDiveTrails) {
          if (trail.checkCollision(px, py, pr)) {
            if (!isShadeInvuln) {
              DamageSystem.applyDamageToPlayer(this.player, 1, 'Aura Eterna - Rastro Alado', 0, -140, this.modifiers, this, 'dive_trail');
              this.screenShake = 0.15;
            }
            break;
          }
        }

        // 6. Wing Dive Direct Body Hit
        if (aeBoss.isDiving && !isShadeInvuln) {
          const hb = aeBoss.getHitbox();
          if (hb && rectIntersect(this.player, hb)) {
            DamageSystem.applyDamageToPlayer(this.player, 2, 'Aura Eterna - Golpe Alado', aeBoss.facing * 350, -240, this.modifiers, this, 'wing_dive');
            this.screenShake = 0.28;
          }
        }

        // 7. Radiant Vortex Pull & Collision
        if (aeBoss.isVortexActive && aeBoss.vortex) {
          const v = aeBoss.vortex;
          const vdx = v.x - px;
          const vdy = v.y - py;
          const vdist = Math.hypot(vdx, vdy);
          // Gravitational pull towards the center if within 380px
          if (vdist > 20 && vdist < 380 && !isShadeInvuln) {
            const pullForce = (1 - vdist / 380) * 260 * dt;
            this.player.x += (vdx / vdist) * pullForce;
            this.player.y += (vdy / vdist) * pullForce * 0.5;
          }
          if (vdist < 45 && !isShadeInvuln) {
            DamageSystem.applyDamageToPlayer(this.player, 2, 'Aura Eterna - Vórtice Radiante', vdx > 0 ? -260 : 260, -200, this.modifiers, this, 'radiant_vortex');
            this.screenShake = 0.25;
          }
        }

        // 8. Final Ray (Giant piercing holy beam)
        for (const ray of aeBoss.finalRays) {
          if (ray.checkCollision(px, py, pr)) {
            if (!isShadeInvuln) {
              DamageSystem.applyDamageToPlayer(this.player, 2, 'Aura Eterna - Raio Final', 0, -280, this.modifiers, this, 'final_ray');
              this.screenShake = 0.32;
            }
            break;
          }
        }
      }

    }

    this.input.postUpdate();
  }

  applyResolutionSettings() {
    const settings = SettingsManager.load().videoGraphics;
    let targetW = 1600;
    let targetH = 900;

    if (settings?.customWidth && settings?.customHeight && settings.customWidth > 0 && settings.customHeight > 0) {
      targetW = Math.round(settings.customWidth);
      targetH = Math.round(settings.customHeight);
    } else {
      const scale = Math.max(0.4, Math.min(2.5, settings?.resolutionScale ?? 1.0));
      targetW = Math.round(GAME_WIDTH * scale);
      targetH = Math.round(GAME_HEIGHT * scale);
    }

    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  }

  draw() {
    this.applyResolutionSettings();
    const ctx = this.canvas.getContext('2d')!;
    const settings = SettingsManager.load().videoGraphics;
    const isMaxOpt = !!settings?.maxOptimization;
    const noShadows = isMaxOpt || !!settings?.disableCanvasShadows;
    const simpleBg = isMaxOpt || !!settings?.simplifiedBackground;

    // Fast Canvas Shadow Override for Maximum FPS
    if (noShadows) {
      try {
        Object.defineProperty(ctx, 'shadowBlur', {
          get: () => 0,
          set: () => {},
          configurable: true
        });
      } catch (e) {}
    } else {
      try {
        delete (ctx as any).shadowBlur;
      } catch (e) {}
    }

    ctx.imageSmoothingEnabled = settings?.imageSmoothing !== false;

    ctx.save();

    // Scale canvas to match internal GAME_WIDTH x GAME_HEIGHT (1600x900)
    const scaleX = this.canvas.width / GAME_WIDTH;
    const scaleY = this.canvas.height / GAME_HEIGHT;
    ctx.scale(scaleX, scaleY);

    if (this.screenShake > 0 && !isMaxOpt) {
      const shakeMult = settings?.screenShake ?? 1.0;
      const shakeAmt = this.screenShake * 18 * shakeMult;
      ctx.translate((Math.random() - 0.5) * shakeAmt, (Math.random() - 0.5) * shakeAmt);
    }

    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    
    // Apply camera transform for vertical climb
    ctx.save();
    ctx.translate(0, -this.cameraY);

    const time = Date.now() / 1000;

    // Custom background selection override
    const hasCustomBg = drawSelectedBackground(ctx, settings, this.cameraY, time);

    if (hasCustomBg) {
      // Background was drawn, now just render arena elements on top
      this.arena.draw(ctx);
    } else {
      // Boss-specific minimalist & atmospheric background handling
      if (this.arena instanceof AbsoluteKnightArena || this.arena instanceof AuraEternaArena || this.arena instanceof MoonLordArena) {
        // These boss arenas render their own dedicated minimalist, boss-matched atmospheric backgrounds & platforms
        this.arena.draw(ctx, this.cameraY);
      } else {
        // Radiance / Celestial Dream Realm background
        if (simpleBg) {
          // Fundo Celestial Dourado da Radiância Otimizado (Leve, fluido, sem lag e fiel ao reino dos sonhos)
          const simpleGrad = ctx.createLinearGradient(0, -4000, 0, GAME_HEIGHT);
          simpleGrad.addColorStop(0, '#fef9c3');
          simpleGrad.addColorStop(0.25, '#fde047');
          simpleGrad.addColorStop(0.55, '#f59e0b');
          simpleGrad.addColorStop(0.85, '#92400e');
          simpleGrad.addColorStop(1, '#1e1b4b');
          ctx.fillStyle = simpleGrad;
          ctx.fillRect(0, -4000, GAME_WIDTH, GAME_HEIGHT + 4000);

          // Divine Sunlight Halo Effect
          const sunGrad = ctx.createRadialGradient(GAME_WIDTH / 2, 280 + this.cameraY * 0.4, 0, GAME_WIDTH / 2, 280 + this.cameraY * 0.4, 850);
          sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.4)');
          sunGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = sunGrad;
          ctx.fillRect(0, -4000, GAME_WIDTH, GAME_HEIGHT + 4000);

          // Distant subtle dream monoliths at low opacity
          ctx.fillStyle = '#fef08a';
          ctx.globalAlpha = 0.08;
          for (let i = 0; i < 6; i++) {
            let px = ((i * 360) + (time * -6)) % (GAME_WIDTH + 720) - 360;
            ctx.fillRect(px, -4000, 75, GAME_HEIGHT + 4000);
          }
          ctx.globalAlpha = 1.0;
        } else {
        // Sky / Abyss Background Gradient
        const skyGrad = ctx.createLinearGradient(0, -4000, 0, GAME_HEIGHT);
        skyGrad.addColorStop(0, '#fef08a');
        skyGrad.addColorStop(0.2, '#f59e0b');
        skyGrad.addColorStop(0.5, '#78350f');
        skyGrad.addColorStop(0.8, '#0f172a');
        skyGrad.addColorStop(1, '#020617');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, -4000, GAME_WIDTH, GAME_HEIGHT + 4000);

        // Divine Sunlight Halo Effect
        const sunGrad = ctx.createRadialGradient(GAME_WIDTH/2, 280 + this.cameraY * 0.4, 0, GAME_WIDTH/2, 280 + this.cameraY * 0.4, 900);
        sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.4)');
        sunGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, -4000, GAME_WIDTH, GAME_HEIGHT + 4000);

        // Distant Temple Pillars (Parallax)
        ctx.fillStyle = '#fef08a';
        ctx.globalAlpha = 0.12;
        for (let i = 0; i < 8; i++) {
            let px = ((i * 320) + (time * -10)) % (GAME_WIDTH + 640) - 320;
            ctx.fillRect(px, -4000, 90, GAME_HEIGHT + 4000);
        }
        ctx.globalAlpha = 1.0;

        // Volumetric God Rays
        if (settings?.godRays !== false) {
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          for (let r = 0; r < 5; r++) {
            const rayAngle = -0.35 + r * 0.18;
            const rayX = 150 + r * 260 + Math.sin(time * 0.5 + r) * 40;
            const rayAlpha = 0.07 + Math.sin(time * 0.8 + r * 1.5) * 0.03;
            const rayGrad = ctx.createLinearGradient(rayX, -1000, rayX + Math.sin(rayAngle) * 1200, 1000);
            rayGrad.addColorStop(0, `rgba(254, 240, 138, ${rayAlpha * 1.5})`);
            rayGrad.addColorStop(0.6, `rgba(251, 191, 36, ${rayAlpha * 0.8})`);
            rayGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = rayGrad;
            ctx.beginPath();
            ctx.moveTo(rayX - 35, -1000);
            ctx.lineTo(rayX + 35, -1000);
            ctx.lineTo(rayX + 160 + Math.sin(rayAngle) * 1200, 1000);
            ctx.lineTo(rayX - 160 + Math.sin(rayAngle) * 1200, 1000);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Render Arena (Platforms, Spikes, Floor)
      this.arena.draw(ctx);
    }
  }

    // Dynamic Player Light Aura
    if (!isMaxOpt) {
      ctx.save();
      const pAura = ctx.createRadialGradient(
        this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, 4,
        this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, 110
      );
      pAura.addColorStop(0, 'rgba(224, 242, 254, 0.16)');
      pAura.addColorStop(0.5, 'rgba(56, 189, 248, 0.05)');
      pAura.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = pAura;
      ctx.beginPath();
      ctx.arc(this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Render Particles (Frustum Culled - zero sobrecarga para partículas fora da visão)
    const viewMinY = this.cameraY - 60;
    const viewMaxY = this.cameraY + GAME_HEIGHT + 60;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.x >= -30 && p.x <= GAME_WIDTH + 30 && p.y >= viewMinY && p.y <= viewMaxY) {
        p.draw(ctx);
      }
    }

    // Render Boss and Projectiles
    this.boss.draw(ctx);

    // Render Player Hitboxes & Player (Frustum Culled)
    for (let i = 0; i < this.playerHitboxes.length; i++) {
      const hb = this.playerHitboxes[i];
      if (hb.active && hb.x + hb.w >= -40 && hb.x <= GAME_WIDTH + 40 && hb.y + hb.h >= viewMinY && hb.y <= viewMaxY) {
        hb.draw(ctx);
      }
    }

    // Render Shadow Clone if active
    if (this.isCursorCombatActive && this.cloneTimer > 0) {
      ctx.save();
      const cloneX = this.player.x - 52 * this.player.facing;
      const cloneY = this.player.y;
      ctx.translate(cloneX + this.player.w / 2, cloneY + this.player.h / 2);
      ctx.scale(this.player.facing, 1);
      
      // Shadow clone body silhouette with void aura
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.shadowColor = '#818cf8';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 26, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glowing cyan clone eyes
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(5, -6, 3, 5, 0.1, 0, Math.PI * 2);
      ctx.ellipse(-3, -6, 3, 5, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Cloak
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 4, 18, 0, Math.PI);
      ctx.stroke();

      ctx.restore();
    }

    this.player.draw(ctx, this.modifiers);

    // Render High-Fidelity Combat FX (Damage Numbers, Clash Rings, Alerts)
    this.combatFx.draw(ctx);

    // Render Arcane Cursor System (Code 44552)
    if (this.isCursorCombatActive) {
      const mouseCanvasPos = this.input.getCanvasMousePos(this.canvas);
      const curX = mouseCanvasPos.x;
      const curY = mouseCanvasPos.y + this.cameraY;

      // Draw Cutting Ribbon Trail
      if (this.cursorTrail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const nowMs = performance.now();

        for (let i = 1; i < this.cursorTrail.length; i++) {
          const ptA = this.cursorTrail[i - 1];
          const ptB = this.cursorTrail[i];
          const ageRatio = Math.max(0, 1 - (nowMs - ptB.time) / 220);
          ctx.strokeStyle = `rgba(56, 189, 248, ${ageRatio * 0.85})`;
          ctx.lineWidth = 9 * ageRatio;
          ctx.beginPath();
          ctx.moveTo(ptA.x, ptA.y);
          ctx.lineTo(ptB.x, ptB.y);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 255, ${ageRatio * 0.95})`;
          ctx.lineWidth = 3 * ageRatio;
          ctx.beginPath();
          ctx.moveTo(ptA.x, ptA.y);
          ctx.lineTo(ptB.x, ptB.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw Arcane Targeting Reticle & Knife Tip Center
      ctx.save();
      ctx.translate(curX, curY);
      const isLeftDown = this.input.isDown('Mouse0');
      const rotAngle = (performance.now() / 600) % (Math.PI * 2);
      ctx.rotate(rotAngle);

      // Outer Rune Ring
      ctx.strokeStyle = isLeftDown ? 'rgba(244, 63, 94, 0.9)' : 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = isLeftDown ? '#f43f5e' : '#38bdf8';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.stroke();

      // Crosshairs & Runes
      for (let r = 0; r < 4; r++) {
        const rad = (r * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(rad) * 11, Math.sin(rad) * 11);
        ctx.lineTo(Math.cos(rad) * 24, Math.sin(rad) * 24);
        ctx.stroke();
      }

      // Glowing Center Spark (Razor Tip Hotspot)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, isLeftDown ? 5.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // 1. Knife Attack Slash Animation (Emanates directly from the knife tip with distinct attack patterns)
      if (this.cursorAttackAnimTimer > 0) {
        const atkProg = 1 - this.cursorAttackAnimTimer / 0.25; // 0 to 1
        const atkAlpha = Math.max(0, 1 - atkProg);

        ctx.save();
        ctx.translate(curX, curY);
        ctx.rotate(this.cursorAttackFacing);

        if (this.cursorAttackPattern === 'slash_down') {
          // Descending Slash (Corte para baixo)
          const startAng = -Math.PI * 0.75 + atkProg * 0.4;
          const endAng = Math.PI * 0.45;
          ctx.strokeStyle = `rgba(255, 255, 255, ${atkAlpha * 0.98})`;
          ctx.lineWidth = 12 * (1 - atkProg * 0.35);
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.arc(0, 0, 38 + atkProg * 16, startAng, endAng);
          ctx.stroke();

          // Azure Aura
          ctx.strokeStyle = `rgba(56, 189, 248, ${atkAlpha * 0.85})`;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(0, 0, 46 + atkProg * 16, startAng - 0.2, endAng + 0.1);
          ctx.stroke();
        } else if (this.cursorAttackPattern === 'slash_up') {
          // Ascending Slash (Corte para cima)
          const startAng = Math.PI * 0.75 - atkProg * 0.4;
          const endAng = -Math.PI * 0.45;
          ctx.strokeStyle = `rgba(255, 255, 255, ${atkAlpha * 0.98})`;
          ctx.lineWidth = 12 * (1 - atkProg * 0.35);
          ctx.shadowColor = '#67e8f9';
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.arc(0, 0, 38 + atkProg * 16, endAng, startAng);
          ctx.stroke();

          // Cyan / Violet Aura
          ctx.strokeStyle = `rgba(168, 85, 247, ${atkAlpha * 0.85})`;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(0, 0, 46 + atkProg * 16, endAng - 0.1, startAng + 0.2);
          ctx.stroke();
        } else {
          // Piercing Thrust (Pontada / Estocada perfurante)
          const thrustDist = (1 - Math.abs(atkProg - 0.4) * 1.5) * 56;
          ctx.strokeStyle = `rgba(255, 255, 255, ${atkAlpha * 0.98})`;
          ctx.lineWidth = 10 * (1 - atkProg * 0.4);
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 20;

          // Piercing spear line & tip
          ctx.beginPath();
          ctx.moveTo(-10, 0);
          ctx.lineTo(thrustDist, 0);
          ctx.stroke();

          // Diamond thrust flare at tip
          ctx.fillStyle = `rgba(254, 240, 138, ${atkAlpha})`;
          ctx.beginPath();
          ctx.arc(thrustDist, 0, 7 * (1 - atkProg * 0.5), 0, Math.PI * 2);
          ctx.fill();

          // Cross glint
          ctx.strokeStyle = `rgba(255, 255, 255, ${atkAlpha * 0.9})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(thrustDist - 14, 0);
          ctx.lineTo(thrustDist + 14, 0);
          ctx.moveTo(thrustDist, -14);
          ctx.lineTo(thrustDist, 14);
          ctx.stroke();
        }

        ctx.restore();
      }

      // 2. Arcane Magic Casting Animation (Runic Sigil & Elemental Burst)
      if (this.cursorMagicAnimTimer > 0) {
        const magProg = 1 - this.cursorMagicAnimTimer / 0.40; // 0 to 1
        const magAlpha = Math.max(0, 1 - magProg);
        const ringRad = 20 + magProg * 75;

        ctx.save();
        ctx.translate(this.cursorMagicOriginX, this.cursorMagicOriginY);

        // Rotating magical seal
        const sigilRot = (performance.now() / 250) % (Math.PI * 2);
        ctx.rotate(sigilRot);

        // Concentric glowing rune circles
        const colorA = this.cursorMagicType === 'ground' ? '#a855f7' : this.cursorMagicType === 'up' ? '#818cf8' : '#38bdf8';
        const colorB = this.cursorMagicType === 'ground' ? '#c084fc' : this.cursorMagicType === 'up' ? '#c084fc' : '#7dd3fc';

        ctx.strokeStyle = colorA;
        ctx.globalAlpha = magAlpha * 0.85;
        ctx.lineWidth = 3 * (1 - magProg * 0.5);
        ctx.shadowColor = colorB;
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.arc(0, 0, ringRad, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, ringRad * 0.65, 0, Math.PI * 2);
        ctx.stroke();

        // 8-Pointed Ancient Arcane Seal
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * (ringRad * 0.4), Math.sin(ang) * (ringRad * 0.4));
          ctx.lineTo(Math.cos(ang) * ringRad, Math.sin(ang) * ringRad);
          ctx.stroke();
        }

        // Distinct Magic Type Visual Effects
        if (this.cursorMagicType === 'ground') {
          // Descending seismic lightning channel
          ctx.strokeStyle = `rgba(192, 132, 252, ${magAlpha * 0.9})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo((Math.random() - 0.5) * 20, 90 * magProg);
          ctx.stroke();
        } else if (this.cursorMagicType === 'up') {
          // Astral Cosmic Wings
          ctx.fillStyle = `rgba(129, 140, 248, ${magAlpha * 0.4})`;
          ctx.beginPath();
          ctx.ellipse(-ringRad * 0.6, -10, ringRad * 0.5, ringRad * 0.25, -0.4, 0, Math.PI * 2);
          ctx.ellipse(ringRad * 0.6, -10, ringRad * 0.5, ringRad * 0.25, 0.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Spiraling Soul Orbs
          ctx.fillStyle = `rgba(255, 255, 255, ${magAlpha * 0.95})`;
          for (let s = 0; s < 3; s++) {
            const sAng = (s * Math.PI * 2) / 3 + sigilRot * 2;
            ctx.beginPath();
            ctx.arc(Math.cos(sAng) * ringRad * 0.8, Math.sin(sAng) * ringRad * 0.8, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.restore();
      }

      // 3. Draw 2º Cursor Fantasma Autônomo (Surge na tela e ataca 10 vezes o chefe)
      if (this.spectralCursorActive && this.spectralCursorAttacksRemaining > 0) {
        ctx.save();
        ctx.translate(this.spectralCursorX, this.spectralCursorY);

        const isFlashing = this.spectralCursorFlash > 0;
        const attacksLeft = this.spectralCursorAttacksRemaining;

        // Radiant Astral Aura & Pulse
        const auraPulse = Math.sin(performance.now() / 80) * 4;
        ctx.strokeStyle = isFlashing ? '#ffffff' : 'rgba(250, 204, 21, 0.9)';
        ctx.lineWidth = 3;
        ctx.shadowColor = isFlashing ? '#ffffff' : '#facc15';
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.arc(0, 0, 28 + auraPulse, 0, Math.PI * 2);
        ctx.stroke();

        // 3 Orbiting Celestial Crests
        const specRot = (performance.now() / 280) % (Math.PI * 2);
        for (let b = 0; b < 3; b++) {
          const bAngle = (b * Math.PI * 2) / 3 + specRot;
          ctx.fillStyle = isFlashing ? '#ffffff' : '#fde047';
          ctx.beginPath();
          ctx.ellipse(Math.cos(bAngle) * 32, Math.sin(bAngle) * 32, 4, 12, bAngle, 0, Math.PI * 2);
          ctx.fill();
        }

        // Authentic Full Spectral Nail Knife Cursor Drawing
        ctx.save();
        ctx.rotate(this.spectralCursorAngle + Math.PI / 4);
        ctx.scale(1.4, 1.4);

        // Blade Inked Silhouette
        ctx.fillStyle = isFlashing ? '#ffffff' : '#080c14';
        ctx.strokeStyle = isFlashing ? '#ffffff' : '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0); // Tip
        ctx.lineTo(3, 8);
        ctx.lineTo(6, 15);
        ctx.lineTo(9, 18);
        ctx.lineTo(13, 23);
        ctx.lineTo(16, 20);
        ctx.lineTo(14, 14);
        ctx.lineTo(12, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (!isFlashing) {
          // Blade Left Facet (Pale Ivory)
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(3, 8);
          ctx.lineTo(6, 15);
          ctx.lineTo(10, 12);
          ctx.closePath();
          ctx.fill();

          // Blade Right Facet (Void Steel Gold Tint)
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(10, 12);
          ctx.lineTo(14, 14);
          ctx.lineTo(12, 6);
          ctx.closePath();
          ctx.fill();

          // Center Ridge Line
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(10, 12);
          ctx.stroke();
        }

        ctx.restore();

        // Floating Attack Counter Pill Badge ([10x] ... [1x])
        ctx.save();
        ctx.translate(0, -38);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-24, -12, 48, 24, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 13px "Cinzel", "Playfair Display", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${attacksLeft}x`, 0, 1);
        ctx.restore();

        ctx.restore();
      }
    }

    ctx.restore(); // Restore camera transform

    // Cinematic Vignette
    if (!isMaxOpt && settings?.vignette !== false) {
      const vigGrad = ctx.createRadialGradient(
        GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH * 0.35,
        GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH * 0.72
      );
      vigGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vigGrad.addColorStop(1, 'rgba(2, 6, 23, 0.42)');
      ctx.fillStyle = vigGrad;
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }

    // Atmospheric Tint Filter
    if (!isMaxOpt && settings?.atmosphereFilter && settings.atmosphereFilter !== 'off') {
      if (settings?.atmosphereFilter === 'radiance') {
        ctx.save();
        ctx.fillStyle = 'rgba(245, 158, 11, 0.06)';
        ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
        ctx.restore();
      } else if (settings?.atmosphereFilter === 'void') {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
        ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
        ctx.restore();
      }
    }

    ctx.restore(); // Restore screenshake
  }

  drawHUD(ctx: CanvasRenderingContext2D) {
    ctx.save();
    // Reset any transform for HUD
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const scaleX = this.canvas.width / GAME_WIDTH;
    const scaleY = this.canvas.height / GAME_HEIGHT;
    ctx.scale(scaleX, scaleY);

    const soulPercent = Math.min(100, Math.max(0, (this.player.soul / MAX_SOUL) * 100));
    const isSoulFull = this.player.soul >= MAX_SOUL;

    // 1. Soul Vessel
    const vx = 65, vy = 65, vr = 42;
    
    // Radiant Glow if full
    if (isSoulFull) {
      const pulse = Math.sin(Date.now() / 250) * 6;
      const grad = ctx.createRadialGradient(vx, vy, vr - 5, vx, vy, vr + 12 + pulse);
      grad.addColorStop(0, 'rgba(224, 242, 254, 0.4)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(vx, vy, vr + 12 + pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer Frame (Deep dark steel)
    ctx.fillStyle = '#05070d';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(vx, vy, vr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Decorative Notches
    ctx.fillStyle = '#94a3b8';
    for(let i=0; i<4; i++) {
      const ang = i * Math.PI / 2;
      ctx.beginPath();
      ctx.arc(vx + Math.cos(ang)*vr, vy + Math.sin(ang)*vr, 2, 0, Math.PI*2);
      ctx.fill();
    }

    // Inner Well
    ctx.save();
    ctx.beginPath();
    ctx.arc(vx, vy, vr * 0.82, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#090d16';
    ctx.fill();

    // Soul Fill (Liquid white/cyan)
    if (soulPercent > 0) {
      const fillHeight = (soulPercent / 100) * (vr * 1.64);
      const grad = ctx.createLinearGradient(0, vy + vr * 0.82 - fillHeight, 0, vy + vr * 0.82);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, '#e0f2fe');
      ctx.fillStyle = grad;
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 15;
      ctx.fillRect(vx - vr, vy + vr * 0.82 - fillHeight, vr * 2, fillHeight);
      
      // Reflection highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.beginPath();
      ctx.ellipse(vx - 10, vy - 10, 8, 15, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. Health Masks
    const mx = 135, my = 50;
    for (let i = 0; i < this.player.maxHealth; i++) {
      const isFull = i < this.player.health;
      this.drawMask(ctx, mx + i * 38, my, isFull, false);
    }
    // Lifeblood
    if (this.player.lifeblood > 0) {
      for (let i = 0; i < this.player.lifeblood; i++) {
        this.drawMask(ctx, mx + (this.player.maxHealth + i) * 38, my, true, true);
      }
    }

    // 3. Boss Health Bar (Bottom Center)
    if (this.boss && !this.boss.isDefeated) {
      const bw = 700, bh = 14;
      const bx = GAME_WIDTH / 2 - bw / 2, by = GAME_HEIGHT - 65;
      const hpRatio = Math.max(0, this.boss.health / this.boss.maxHealth);

      // Frame
      ctx.fillStyle = '#030712';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 7);
      ctx.fill();
      ctx.stroke();

      // Fill (Amber to Gold)
      if (hpRatio > 0) {
        const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        grad.addColorStop(0, '#ea580c'); // Orange
        grad.addColorStop(0.5, '#f59e0b'); // Amber
        grad.addColorStop(1, '#fef3c7'); // Light Gold
        ctx.fillStyle = grad;
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.roundRect(bx + 2, by + 2, (bw - 4) * hpRatio, bh - 4, 5);
        ctx.fill();
      }
      
      // Boss Name
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 16px serif';
      ctx.textAlign = 'center';
      ctx.letterSpacing = '2px';
      ctx.shadowColor = '#000000';
      ctx.shadowBlur = 4;
      const bossName = BossManager.getBossMetadata(BossManager.getActiveBossId()).name.toUpperCase();
      ctx.fillText(bossName, GAME_WIDTH / 2, by - 12);
    }

    ctx.restore();
  }

  private drawMask(ctx: CanvasRenderingContext2D, x: number, y: number, isFull: boolean, isLifeblood: boolean) {
    ctx.save();
    ctx.translate(x, y);
    if (isFull) {
      if (isLifeblood) {
        ctx.fillStyle = '#0ea5e9'; // Lifeblood cyan
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 12;
      } else {
        ctx.fillStyle = '#f8fafc'; // Ivory white
        ctx.shadowColor = '#000000';
        ctx.shadowBlur = 6;
      }
      
      // Better mask shape (Hollow Knight inspired skull)
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.bezierCurveTo(12, -18, 14, 8, 0, 18);
      ctx.bezierCurveTo(-14, 8, -12, -18, 0, -18);
      ctx.fill();

      // Eyes
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.ellipse(-4.5, 2, 2.5, 4.5, -0.15, 0, Math.PI * 2);
      ctx.ellipse(4.5, 2, 2.5, 4.5, 0.15, 0, Math.PI * 2);
      ctx.fill();

      // Glint
      if (!isLifeblood) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.beginPath();
        ctx.arc(-3, -8, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Broken mask socket
      ctx.globalAlpha = 0.4;
      ctx.strokeStyle = '#475569';
      ctx.setLineDash([3, 2]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.bezierCurveTo(12, -18, 14, 8, 0, 18);
      ctx.bezierCurveTo(-14, 8, -12, -18, 0, -18);
      ctx.stroke();
    }
    ctx.restore();
  }

  startRecording() {
    if (this.isRecording) return;
    const audioStream = AudioManager.getAudioStream();
    this.recorder = new VideoRecorder(this.canvas, audioStream);
    this.recorder.start();
    this.isRecording = true;
    console.log("Recording started");
  }

  async stopRecording(): Promise<Blob | null> {
    if (!this.isRecording || !this.recorder) return null;
    const blob = await this.recorder.stop();
    this.isRecording = false;
    this.recorder = null;
    return blob;
  }

  cancelRecording() {
    if (this.recorder) {
      this.recorder.cancel();
    }
    this.isRecording = false;
    this.recorder = null;
  }

  loop(time: number) {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.loop.bind(this));

    const settings = SettingsManager.load().videoGraphics;
    const targetFps = settings?.targetFps ?? 60;
    
    // If targetFps > 0, lock frame rate smoothly
    if (targetFps > 0) {
      const minInterval = 1000 / targetFps;
      const elapsed = time - this.lastTime;
      if (elapsed < minInterval - 1.2) {
        return; // Wait for next tick to enforce smooth FPS
      }
    }

    let dt = (time - this.lastTime) / 1000;
    this.lastTime = time;
    if (dt > 0.1) dt = 0.1;
    
    const ctx = this.canvas.getContext('2d')!;
    this.update(dt);
    this.draw();
    
    const isPlayerDead = this.player.health <= 0 && this.player.lifeblood <= 0;
    const isVictory = this.boss.isDefeated;

    const now = performance.now();
    const shouldBroadcastImmediate = isPlayerDead || isVictory || 
      (this.player.health !== this.lastBroadcastHealth) || 
      (this.boss.health !== this.lastBroadcastBossHealth) || 
      (this.boss.phase !== this.lastBroadcastPhase);

    if (shouldBroadcastImmediate || (now - this.lastStateBroadcastTime >= 50)) {
      this.lastStateBroadcastTime = now;
      this.lastBroadcastHealth = this.player.health;
      this.lastBroadcastBossHealth = this.boss.health;
      this.lastBroadcastPhase = this.boss.phase;

      let invulnReason = 'NONE';
      if (this.player.invulnTimer > 0) {
        invulnReason = 'I_FRAMES';
      } else if (this.player.state === PlayerState.SHADE_DASHING && this.player.isShadeInvulnerable) {
        invulnReason = 'SHADE_CLOAK';
      } else if ((this.player.state === PlayerState.DIVING || this.player.state === PlayerState.DESCENDING_DARK) && this.player.isShadeInvulnerable) {
        invulnReason = 'DIVE';
      }

      const isBossInvuln = this.boss.invulnTimer > 0 || this.boss.phase === BossPhase.INTRO || this.boss.phase === BossPhase.TRANSITION_3_4 || (this.boss.isTeleporting && this.boss.teleportAlpha < 0.4);

      this.onStateChange({
        playerHealth: this.player.health,
        playerMaxHealth: this.player.maxHealth,
        playerLifeblood: this.player.lifeblood,
        playerSoul: this.player.soul,
        bossHealth: this.boss.health,
        bossMaxHealth: this.boss.maxHealth,
        bossPhase: this.boss.phase,
        phaseName: this.boss.phase,
        isGameOver: isPlayerDead,
        isVictory: isVictory,
        equippedCharms: CharmManager.getState().equipped,
        shadeCloakCooldown: this.player.shadeCloakCooldownTimer,
        shadeCloakMaxCooldown: SHADE_CLOAK_COOLDOWN,
        hasShadeCloak: AbilityManager.hasAbility('SHADE_CLOAK'),
        hasDive: AbilityManager.hasAbility('DESOLATE_DIVE') || AbilityManager.hasAbility('DESCENDING_DARK'),
        isDescendingDark: AbilityManager.hasAbility('DESCENDING_DARK'),
        playerState: this.player.state,
        playerInvulnerable: this.player.isAnyInvulnerable,
        playerInvulnTimer: Math.max(0, this.player.invulnTimer),
        playerInvulnReason: invulnReason,
        bossInvulnerable: isBossInvuln,
        bossInvulnTimer: Math.max(0, this.boss.invulnTimer)
      });
    }
    
    if (isPlayerDead || isVictory) {
      if ((window as any).Achievements) {
        if (isPlayerDead) {
          (window as any).Achievements.onPlayerDeath();
        }
        if (isVictory) {
          const isAtomic = !!(this.boss as any)?.isAtomicRadiance;
          const equippedCharms = CharmManager.getState().equipped;
          const charmCount = equippedCharms.length;
          const hasCheats = !!this.isCursorCombatActive;
          const hasPetsEquipped = ['grimmchild', 'weaversong', 'glowing_womb', 'dreamshield'].some(id => equippedCharms.includes(id));
          (window as any).Achievements.onBossDefeated(BossManager.getActiveBossId(), {
            isAtomic,
            charmCount,
            hasCheats,
            hasPetsEquipped
          });
        }
      }

      if (isPlayerDead) {
        this.stop();
      }
    }
  }

  start() {
    if (this.running) return;
    if ((window as any).Achievements) {
      (window as any).Achievements.onFightStart(PantheonManager.isActive());
    }
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop.bind(this));
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.input.destroy();
  }

  destroy() {
    this.stop();
    this.cleanup();
  }

  cleanup() {
    if (this.boss && typeof (this.boss as any).destroy === 'function') {
      try { (this.boss as any).destroy(); } catch (e) {}
    }
    if (this.arena && typeof (this.arena as any).destroy === 'function') {
      try { (this.arena as any).destroy(); } catch (e) {}
    }
    if (this.player && typeof (this.player as any).destroy === 'function') {
      try { (this.player as any).destroy(); } catch (e) {}
    }
    this.playerHitboxes = [];
    this.particles = [];
    this.cursorTrail = [];
    if (this.combatFx) {
      try { this.combatFx.clear(); } catch (e) {}
    }
  }
}
