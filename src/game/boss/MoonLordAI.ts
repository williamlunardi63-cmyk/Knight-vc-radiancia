import { GAME_WIDTH, GAME_HEIGHT, POGO_BOUNCE } from '../constants';
import { BossPhase, BossAttackType } from './types';
import { Particle } from './Projectiles';
import { AudioManager } from '../../audio/AudioManager';
import { BaseBoss } from './BaseBoss';
import { BossHudMetadata, Rect, rectsIntersect } from './BossShared';
import { renderMoonLordBoss } from './renderers/MoonLordRenderer';
import { DamageSystem } from '../damage/DamageSystem';
import { drawAdditiveGlow, drawLayeredBeam, isLowFxMode } from '../graphics/GlowCache';

const MOON_DREAM_QUOTES = [
  '...O Vazio sussurra verdades esquecidas...',
  '...Olhos ancestrais vigiam além do véu lunar...',
  '...A maré cósmica consome até a luz mais antiga...'
];

export class MoonLeechClot {
  x: number;
  y: number;
  hp: number = 80;
  maxHp: number = 80;
  speed: number = 190;
  radius: number = 14;
  isDestroyed: boolean = false;
  pulseTimer: number = 0;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  update(dt: number, targetX: number, targetY: number): boolean {
    if (this.isDestroyed || this.hp <= 0) return false;
    this.pulseTimer += dt * 8;

    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 30) {
      return false;
    }

    this.x += (dx / dist) * this.speed * dt;
    this.y += (dy / dist) * this.speed * dt;
    return true;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const drawY = this.y - camY;
    const pulse = 1 + Math.sin(this.pulseTimer) * 0.2;
    const r = this.radius * pulse;

    if (!isLowFxMode()) {
      drawAdditiveGlow(ctx, this.x, drawY, r * 2.4, '#f43f5e', 0.55);
    }

    ctx.save();
    ctx.fillStyle = '#4c0519';
    ctx.beginPath();
    ctx.arc(this.x, drawY, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#be123c';
    ctx.beginPath();
    ctx.arc(this.x - 1, drawY - 1, r * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.x, drawY, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.arc(this.x - 2, drawY - 2, r * 0.38, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.x - 3, drawY - 3, r * 0.16, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

export class PhantasmalEyeProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number = 415;
  life: number = 4.5;
  radius: number = 12;
  angle: number;
  pulseTimer: number = 0;

  constructor(x: number, y: number, targetX: number, targetY: number) {
    this.x = x;
    this.y = y;
    this.angle = Math.atan2(targetY - y, targetX - x) + (Math.random() - 0.5) * 0.3;
    this.vx = Math.cos(this.angle) * this.speed;
    this.vy = Math.sin(this.angle) * this.speed;
  }

  update(dt: number, targetX: number, targetY: number): boolean {
    this.life -= dt;
    this.pulseTimer += dt * 6;
    if (this.life <= 0) return false;

    const desiredAngle = Math.atan2(targetY - this.y, targetX - this.x);
    let diff = desiredAngle - this.angle;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;

    this.angle += Math.sign(diff) * Math.min(Math.abs(diff), 2.65 * dt);
    this.vx = Math.cos(this.angle) * this.speed;
    this.vy = Math.sin(this.angle) * this.speed;

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    return true;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const drawY = this.y - camY;
    if (!isLowFxMode()) {
      drawAdditiveGlow(ctx, this.x, drawY, this.radius * 2.2, '#00f5d4', 0.5);
    }

    ctx.save();
    ctx.fillStyle = '#0f2b26';
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#00f5d4';
    ctx.beginPath();
    ctx.arc(this.x + Math.cos(this.angle) * 4, drawY + Math.sin(this.angle) * 4, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.x + Math.cos(this.angle) * 5, drawY + Math.sin(this.angle) * 5, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

export class PhantasmalSphere {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number = 19;
  active: boolean = true;
  life: number = 3.8;
  spin: number = 0;

  constructor(x: number, y: number, angle: number, speed: number = 360) {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }

  update(dt: number, targetX: number, targetY: number): boolean {
    this.life -= dt;
    this.spin += dt * 5.2;
    if (this.life <= 0) {
      this.active = false;
      return false;
    }

    const desired = Math.atan2(targetY - this.y, targetX - this.x);
    const speed = Math.hypot(this.vx, this.vy) || 360;
    const cur = Math.atan2(this.vy, this.vx);
    let diff = desired - cur;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    const nextAng = cur + Math.sign(diff) * Math.min(Math.abs(diff), 1.45 * dt);
    this.vx = Math.cos(nextAng) * speed;
    this.vy = Math.sin(nextAng) * speed;

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.x < -80 || this.x > GAME_WIDTH + 80 || this.y < -80 || this.y > GAME_HEIGHT + 80) {
      this.active = false;
      return false;
    }
    return true;
  }

  checkCollision(px: number, py: number, pr: number): boolean {
    return this.active && Math.hypot(px - this.x, py - this.y) < this.radius + pr;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    if (!this.active) return;
    const drawY = this.y - camY;
    if (!isLowFxMode()) {
      drawAdditiveGlow(ctx, this.x, drawY, this.radius * 2.5, '#00f5d4', 0.52);
    }
    ctx.save();
    ctx.fillStyle = '#042f2e';
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#14b8a6';
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.radius * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#99f6e4';
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.radius * 0.42, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.x - 3, drawY - 3, this.radius * 0.18, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.radius + 3, this.spin, this.spin + Math.PI * 1.35);
    ctx.stroke();
    ctx.restore();
  }
}

export class PhantasmalBolt {
  x: number;
  y: number;
  angle: number;
  speed: number = 500;
  vx: number;
  vy: number;
  active: boolean = true;
  life: number = 3.2;

  constructor(x: number, y: number, angle: number, speed: number = 500) {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.speed = speed;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }

  update(dt: number): boolean {
    this.life -= dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.life <= 0 || this.x < -80 || this.x > GAME_WIDTH + 80 || this.y < -80 || this.y > GAME_HEIGHT + 80) {
      this.active = false;
      return false;
    }
    return true;
  }

  checkCollision(px: number, py: number, pr: number): boolean {
    return this.active && Math.hypot(px - this.x, py - this.y) < 12 + pr;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    if (!this.active) return;
    const drawY = this.y - camY;
    ctx.save();
    ctx.translate(this.x, drawY);
    ctx.rotate(this.angle);

    ctx.fillStyle = '#0d9488';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-14, -9);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-14, 9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#5eead4';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-8, -4.5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-8, 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(6, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export class PhantasmalDeathray {
  x: number;
  y: number;
  angle: number;
  endAngle: number;
  beamWidth: number;
  length: number = 1400;
  telegraphTime: number;
  fireDuration: number;
  timer: number = 0;
  state: 'telegraph' | 'firing' | 'done' = 'telegraph';
  isSweeping: boolean;

  constructor(
    x: number,
    y: number,
    startAngle: number,
    endAngle: number = startAngle,
    beamWidth: number = 58,
    telegraphTime: number = 0.45,
    fireDuration: number = 0.85
  ) {
    this.x = x;
    this.y = y;
    this.angle = startAngle;
    this.endAngle = endAngle;
    this.beamWidth = beamWidth;
    this.telegraphTime = telegraphTime;
    this.fireDuration = fireDuration;
    this.isSweeping = Math.abs(endAngle - startAngle) > 0.02;
  }

  update(dt: number, anchorX?: number, anchorY?: number): boolean {
    if (anchorX !== undefined && anchorY !== undefined) {
      this.x = anchorX;
      this.y = anchorY;
    }
    this.timer += dt;
    if (this.state === 'telegraph') {
      if (this.timer >= this.telegraphTime) {
        this.state = 'firing';
        this.timer = 0;
      }
      return true;
    }
    if (this.state === 'firing') {
      if (this.isSweeping) {
        const p = Math.min(1, this.timer / this.fireDuration);
        this.angle = this.angle + (this.endAngle - this.angle) * Math.min(1, dt * (2.6 + p * 1.4));
      }
      if (this.timer >= this.fireDuration) {
        this.state = 'done';
        return false;
      }
      return true;
    }
    return false;
  }

  checkCollision(px: number, py: number, pr: number): boolean {
    if (this.state !== 'firing') return false;
    const dx = px - this.x;
    const dy = py - this.y;
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    const proj = dx * cos + dy * sin;
    if (proj < 0 || proj > this.length) return false;
    const perp = Math.abs(-dx * sin + dy * cos);
    return perp < this.beamWidth * 0.48 + pr;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const sy = this.y - camY;
    const ex = this.x + Math.cos(this.angle) * this.length;
    const ey = sy + Math.sin(this.angle) * this.length;
    const lowFx = isLowFxMode();

    ctx.save();
    if (this.state === 'telegraph') {
      const p = Math.min(1, this.timer / Math.max(0.05, this.telegraphTime));
      ctx.strokeStyle = `rgba(0, 245, 212, ${0.35 + p * 0.5})`;
      ctx.lineWidth = 4 + p * 10;
      ctx.beginPath();
      ctx.moveTo(this.x, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 + p * 0.4})`;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      if (this.isSweeping) {
        // Subtle arc indicator showing sweep direction
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(this.x, sy, 95, Math.min(this.angle, this.endAngle), Math.max(this.angle, this.endAngle));
        ctx.stroke();
      }
    } else if (this.state === 'firing') {
      const fireProg = Math.max(0, 1 - this.timer / Math.max(0.05, this.fireDuration));
      if (!lowFx) {
        drawLayeredBeam(ctx, this.x, sy, ex, ey, this.beamWidth, '#0f766e', '#00f5d4', '#f0fdfa', fireProg);
      } else {
        ctx.strokeStyle = '#00f5d4';
        ctx.lineWidth = this.beamWidth * 0.8;
        ctx.beginPath();
        ctx.moveTo(this.x, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = this.beamWidth * 0.32;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

export class TrueEyeOfCthulhu {
  x: number;
  y: number;
  vx: number = 0;
  vy: number = 0;
  orbitAngle: number;
  orbitRadius: number = 190;
  size: number = 24;
  attackTimer: number = 0;
  pulseTimer: number = 0;
  attackPatternTimer: number = 0;

  constructor(x: number, y: number, orbitAngle: number = 0) {
    this.x = x;
    this.y = y;
    this.orbitAngle = orbitAngle;
    this.attackPatternTimer = Math.random() * 2.0;
  }

  update(dt: number, targetX: number, targetY: number, bossX: number, bossY: number, owner: MoonLordAI) {
    this.orbitAngle += dt * 0.9;
    this.pulseTimer += dt * 4;
    this.attackPatternTimer += dt;

    const destX = bossX + Math.cos(this.orbitAngle) * this.orbitRadius;
    const destY = bossY + Math.sin(this.orbitAngle * 1.3) * 80 - 50;

    this.x += (destX - this.x) * 4.5 * dt;
    this.y += (destY - this.y) * 4.5 * dt;
    this.attackTimer += dt;

    const attackInterval = owner.phase === BossPhase.PHASE_2 ? 1.85 : 2.3;
    if (this.attackPatternTimer > attackInterval) {
      this.attackPatternTimer = 0;
      const roll = Math.random();
      if (roll < 0.35) {
        const beamAngle = Math.atan2(targetY - this.y, targetX - this.x);
        owner.beams.push(new PhantasmalDeathray(this.x, this.y, beamAngle, beamAngle, 30, 0.42, 0.40));
      } else if (roll < 0.72) {
        for (let i = 0; i < 3; i++) {
          owner.phantasmalEyes.push(new PhantasmalEyeProjectile(this.x, this.y, targetX + (i - 1) * 65, targetY));
        }
      } else {
        const baseAngle = Math.atan2(targetY - this.y, targetX - this.x);
        for (let i = -1; i <= 1; i++) {
          owner.radialSwords.push(new PhantasmalBolt(this.x, this.y, baseAngle + i * 0.16, 480));
        }
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const drawY = this.y - camY;
    if (!isLowFxMode()) {
      drawAdditiveGlow(ctx, this.x, drawY, this.size * 2.5, '#00f5d4', 0.48);
    }

    ctx.save();
    // Tentacles trailing behind
    ctx.strokeStyle = '#2ec4b6';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const angle = (i - 1) * 0.4 + Math.sin(this.pulseTimer + i) * 0.2;
      ctx.beginPath();
      ctx.moveTo(this.x, drawY);
      ctx.quadraticCurveTo(
        this.x - Math.cos(angle) * 20,
        drawY + 30 + i * 5,
        this.x - Math.cos(angle) * 35,
        drawY + 50 + Math.sin(this.pulseTimer * 2) * 8
      );
      ctx.stroke();
    }

    // Eyeball Sclera (Layered Dark Teal without per-frame gradient)
    ctx.fillStyle = '#081c1a';
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.size, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#134e4a';
    ctx.beginPath();
    ctx.arc(this.x - 2, drawY - 2, this.size * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.size, 0, Math.PI * 2);
    ctx.stroke();

    // Iris & Pupil (Glowing Cyan)
    const pupilScale = 1 + Math.sin(this.pulseTimer) * 0.15;
    ctx.fillStyle = '#00f5d4';
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.size * 0.55 * pupilScale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.x - 2, drawY - 2, this.size * 0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

export class MoonLordAI extends BaseBoss {
  readonly bossId = 'moon_lord';

  override x: number = 600;
  override y: number = 190;
  vx: number = 0;
  vy: number = 0;
  override width: number = 220;
  override height: number = 260;

  // Total Boss HP: 3500 (Phase 1 Eyes: 2300 HP total, Phase 2 Core: 1200 HP)
  override health: number = 3500;
  override maxHealth: number = 3500;

  override phase: BossPhase = BossPhase.PHASE_1;
  currentAttack: BossAttackType = BossAttackType.IDLE;

  // Timers & State Controls
  override stateTimer: number = 0;
  attackCooldown: number = 1.0;
  teleportCooldown: number = 3.0;
  override isTeleporting: boolean = false;
  override teleportAlpha: number = 1;
  override invulnTimer: number = 0;
  override isStaggered: boolean = false;
  override vulnerableToFinish: boolean = false;
  override isDefeated: boolean = false;
  isAtomicRadiance: boolean = false;

  floatTimer: number = 0;

  // Destructible Eye Parts (Phase 1)
  headEye = {
    hp: 900,
    maxHp: 900,
    isOpen: false,
    openTimer: 0,
    isDestroyed: false,
    aimAngle: Math.PI / 2
  };

  leftHand = {
    x: 360,
    y: 220,
    hp: 700,
    maxHp: 700,
    isOpen: true,
    isDestroyed: false
  };

  rightHand = {
    x: 840,
    y: 220,
    hp: 700,
    maxHp: 700,
    isOpen: true,
    isDestroyed: false
  };

  chestCore = {
    hp: 1200,
    maxHp: 1200,
    isOpen: false
  };

  trueEyes: TrueEyeOfCthulhu[] = [];
  phantasmalEyes: PhantasmalEyeProjectile[] = [];
  moonLeechClots: MoonLeechClot[] = [];

  override whiteFlashTimer: number = 0;
  orbs: PhantasmalSphere[] = [];
  beams: PhantasmalDeathray[] = [];
  radialSwords: PhantasmalBolt[] = [];
  particles: Particle[] = [];

  isMoonBiteActive: boolean = false;
  moonBiteTongue = {
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    progress: 0,
    maxProgress: 1.0,
    active: false,
    isLatched: false,
    latchTimer: 0
  };
  moonBiteClotsPending: boolean = false;

  deathrayTelegraphTimer: number = 0;
  isChargingDeathray: boolean = false;
  deathrayTargetAngle: number = Math.PI / 2;
  deathraySweepFromLeft: boolean = true;

  leftHandRecoil: number = 0;
  rightHandRecoil: number = 0;
  leftHandGlow: number = 0;
  rightHandGlow: number = 0;
  leftPalmAimAngle: number = Math.PI / 2;
  rightPalmAimAngle: number = Math.PI / 2;
  handShockwaves: { x: number; y: number; radius: number; maxRadius: number; alpha: number; color: string }[] = [];
  coreEnergyTimer: number = 0;

  override isAtomicMode(): boolean {
    return this.isAtomicRadiance;
  }

  override getHudMetadata(): BossHudMetadata {
    return {
      name: this.isAtomicRadiance ? 'Senhor da Lua • Atômico' : 'Senhor da Lua',
      title:
        this.phase === BossPhase.PHASE_1
          ? 'Fase I • Os Três Olhos Verdadeiros'
          : this.isDefeated
          ? 'O Titã Lunar Sucumbiu'
          : 'Fase II • O Núcleo Cósmico Exposto',
      theme: this.isAtomicRadiance ? 'atomic' : 'moonlord'
    };
  }

  override getDreamDialogue(): string {
    return MOON_DREAM_QUOTES[Math.floor(Math.random() * MOON_DREAM_QUOTES.length)];
  }

  override enableAtomic(): void {
    this.isAtomicRadiance = true;
    this.health = 4500;
    this.maxHealth = 4500;
    this.attackCooldown = 0.6;
  }

  takeDamage(amount: number) {
    this.onTakeDamage(amount);
  }

  override update(
    dt: number,
    playerX: number,
    playerY: number,
    playerVx: number,
    playerVy: number,
    arena?: any,
    _engine?: any
  ): void {
    if (this.isDefeated) {
      this.stateTimer += dt;
      return;
    }

    this.stateTimer += dt;
    this.floatTimer += dt * 1.5;

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.whiteFlashTimer > 0) this.whiteFlashTimer -= dt;

    const playerDir = playerVx !== 0 ? Math.sign(playerVx) : playerX > this.x ? 1 : -1;
    const idealDistX = 120;
    const idealDistY = 220;

    const targetX = playerX - playerDir * (idealDistX * 0.5);
    const targetY = Math.max(110, Math.min(GAME_HEIGHT - 280, playerY - idealDistY));

    const distX = targetX - this.x;
    const distY = targetY - this.y;

    let maxSpeedX = 240;
    let maxSpeedY = 180;
    let accelX = 320;
    let accelY = 240;
    const friction = 0.93;

    if (this.isChargingDeathray) {
      maxSpeedX *= 0.35;
      maxSpeedY *= 0.35;
      accelX *= 0.3;
      accelY *= 0.3;
    }

    if (Math.abs(distX) > 12) {
      const desiredVx = Math.sign(distX) * Math.min(maxSpeedX, Math.abs(distX) * 1.5);
      this.vx += Math.sign(desiredVx - this.vx) * accelX * dt;
    } else {
      this.vx *= friction;
    }

    if (Math.abs(distY) > 12) {
      const desiredVy = Math.sign(distY) * Math.min(maxSpeedY, Math.abs(distY) * 1.5);
      this.vy += Math.sign(desiredVy - this.vy) * accelY * dt;
    } else {
      this.vy *= friction;
    }

    this.vx = Math.max(-maxSpeedX, Math.min(maxSpeedX, this.vx));
    this.vy = Math.max(-maxSpeedY, Math.min(maxSpeedY, this.vy));

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.x = Math.max(160, Math.min(GAME_WIDTH - 160, this.x));
    this.y = Math.max(90, Math.min(GAME_HEIGHT - 220, this.y));

    const floatOffsetY = Math.sin(this.floatTimer) * 12;

    this.leftHandRecoil = Math.max(0, this.leftHandRecoil - dt * 4);
    this.rightHandRecoil = Math.max(0, this.rightHandRecoil - dt * 4);
    this.leftHandGlow = Math.max(0, this.leftHandGlow - dt * 3);
    this.rightHandGlow = Math.max(0, this.rightHandGlow - dt * 3);
    this.coreEnergyTimer += dt * (this.chestCore.isOpen ? 4 : 2);

    this.leftHand.x = this.x - 220 + Math.sin(this.floatTimer * 0.8) * 12 - this.leftHandRecoil * 15;
    this.leftHand.y = this.y + 40 + floatOffsetY + Math.cos(this.floatTimer * 0.9) * 10 + this.leftHandRecoil * 10;

    this.rightHand.x = this.x + 220 - Math.sin(this.floatTimer * 0.8) * 12 + this.rightHandRecoil * 15;
    this.rightHand.y = this.y + 40 + floatOffsetY + Math.cos(this.floatTimer * 0.9) * 10 + this.rightHandRecoil * 10;

    for (let i = this.handShockwaves.length - 1; i >= 0; i--) {
      const sw = this.handShockwaves[i];
      sw.radius += dt * 180;
      sw.alpha -= dt * 2.2;
      if (sw.alpha <= 0) {
        this.handShockwaves.splice(i, 1);
      }
    }

    if (!this.headEye.isDestroyed && !this.isChargingDeathray) {
      this.headEye.openTimer += dt;
      if (this.headEye.openTimer >= 3.5) {
        this.headEye.isOpen = !this.headEye.isOpen;
        this.headEye.openTimer = 0;
      }
    }

    const dx = playerX - this.x;
    const dy = playerY - (this.y - 75);
    this.headEye.aimAngle = Math.atan2(dy, dx);
    this.leftPalmAimAngle = Math.atan2(playerY - this.leftHand.y, playerX - this.leftHand.x);
    this.rightPalmAimAngle = Math.atan2(playerY - this.rightHand.y, playerX - this.rightHand.x);

    for (let i = 0; i < this.trueEyes.length; i++) {
      this.trueEyes[i].update(dt, playerX, playerY, this.x, this.y, this);
    }

    for (let i = this.phantasmalEyes.length - 1; i >= 0; i--) {
      if (!this.phantasmalEyes[i].update(dt, playerX, playerY)) {
        this.phantasmalEyes.splice(i, 1);
      }
    }

    for (let i = this.moonLeechClots.length - 1; i >= 0; i--) {
      const clot = this.moonLeechClots[i];
      const alive = clot.update(dt, this.x, this.y - 15);
      if (!alive) {
        if (clot.hp > 0 && !clot.isDestroyed) {
          this.health = Math.min(this.maxHealth, this.health + 180);
          AudioManager.playOrbSpawn();
          for (let j = 0; j < 12 && this.particles.length < 65; j++) {
            this.particles.push({
              x: this.x,
              y: this.y - 15,
              vx: (Math.random() - 0.5) * 180,
              vy: (Math.random() - 0.5) * 180,
              color: '#00f5d4',
              life: 0.5,
              maxLife: 0.5,
              size: 5,
              alpha: 1,
              shape: 'circle'
            });
          }
        }
        this.moonLeechClots.splice(i, 1);
      }
    }

    if (this.moonBiteTongue.active) {
      if (!this.moonBiteTongue.isLatched) {
        this.moonBiteTongue.progress += dt * 3.1;
        const reach = Math.min(1, this.moonBiteTongue.progress);
        const curX = this.x + (this.moonBiteTongue.targetX - this.x) * reach;
        const curY = this.y + 25 + (this.moonBiteTongue.targetY - (this.y + 25)) * reach;
        const distToPlayer = Math.hypot(playerX - curX, playerY - curY);

        if (distToPlayer < 85 && reach > 0.35) {
          this.moonBiteTongue.isLatched = true;
          this.moonBiteTongue.latchTimer = 1.05;
          AudioManager.playNailHit();
        } else if (this.moonBiteTongue.progress >= 1.0) {
          if (Math.hypot(playerX - this.moonBiteTongue.targetX, playerY - this.moonBiteTongue.targetY) < 130) {
            this.moonBiteTongue.isLatched = true;
            this.moonBiteTongue.latchTimer = 1.05;
          } else {
            this.moonBiteTongue.active = false;
          }
        }
      }

      if (this.moonBiteTongue.isLatched) {
        this.moonBiteTongue.latchTimer -= dt;
        this.moonBiteTongue.targetX = playerX;
        this.moonBiteTongue.targetY = playerY;
        const enginePlayer = _engine?.player;
        if (enginePlayer) {
          const pullDir = Math.sign(this.x - (enginePlayer.x + enginePlayer.w / 2));
          enginePlayer.x += pullDir * 330 * dt;
          enginePlayer.x = Math.max(20, Math.min(GAME_WIDTH - enginePlayer.w - 20, enginePlayer.x));
        }
        if (this.moonBiteClotsPending && this.moonBiteTongue.latchTimer < 0.72) {
          this.moonBiteClotsPending = false;
          this.moonLeechClots.push(new MoonLeechClot(playerX - 24, playerY - 12));
          this.moonLeechClots.push(new MoonLeechClot(playerX + 24, playerY - 12));
        }
        if (this.moonBiteTongue.latchTimer <= 0) {
          this.moonBiteTongue.active = false;
          this.moonBiteTongue.isLatched = false;
        }
      }
    }

    // Trigger anti-camping Leech Hook automatically if player drifts too far away
    const distFromPlayer = Math.hypot(playerX - this.x, playerY - this.y);
    if (!this.moonBiteTongue.active && !this.isChargingDeathray && distFromPlayer > 500 && this.attackCooldown > 0.25 && Math.random() < dt * 1.4) {
      this.fireMoonBiteTentacle(playerX, playerY);
    }

    this.updateProjectiles(dt, playerX, playerY, arena);

    this.attackCooldown -= dt;
    if (this.attackCooldown <= 0) {
      this.executeRandomAttack(playerX, playerY);
    }

    if (this.isChargingDeathray) {
      this.deathrayTelegraphTimer -= dt;

      if (Math.random() < 0.6 && this.particles.length < 65) {
        const particleAngle = Math.random() * Math.PI * 2;
        const particleRadius = 80 + Math.random() * 40;
        const eyeX = this.x;
        const eyeY = this.y - 75;
        this.particles.push({
          x: eyeX + Math.cos(particleAngle) * particleRadius,
          y: eyeY + Math.sin(particleAngle) * particleRadius,
          vx: -Math.cos(particleAngle) * 180,
          vy: -Math.sin(particleAngle) * 180,
          life: 0.45,
          maxLife: 0.45,
          color: '#00f5d4',
          size: 4 + Math.random() * 3,
          alpha: 1,
          shape: 'circle'
        });
      }

      if (this.deathrayTelegraphTimer <= 0) {
        this.isChargingDeathray = false;
        this.firePhantasmalDeathray(this.deathraySweepFromLeft);
      }
    }
    void playerVy;
  }

  private executeRandomAttack(playerX: number, playerY: number) {
    const isPhase2 = this.phase === BossPhase.PHASE_2;
    this.attackCooldown = (isPhase2 ? 0.78 : 1.1) * (this.isAtomicRadiance ? 0.68 : 1.0);

    const attacks: string[] = ['SPHERES', 'BOLTS', 'PHANTASMAL_EYES', 'MOON_BITE'];
    if (!this.headEye.isDestroyed && (this.headEye.isOpen || isPhase2)) {
      attacks.push('DEATHRAY');
    }
    if (this.trueEyes.length > 0) {
      attacks.push('TRUE_EYE_BARRAGE');
    }

    const chosen = attacks[Math.floor(Math.random() * attacks.length)];

    switch (chosen) {
      case 'DEATHRAY':
        this.chargePhantasmalDeathray(playerX, playerY);
        break;
      case 'SPHERES':
        this.firePhantasmalSpheres(playerX, playerY);
        break;
      case 'BOLTS':
        this.firePhantasmalBolts(playerX, playerY);
        break;
      case 'PHANTASMAL_EYES':
        this.firePhantasmalEyeBarrage(playerX, playerY);
        break;
      case 'MOON_BITE':
        this.fireMoonBiteTentacle(playerX, playerY);
        break;
      case 'TRUE_EYE_BARRAGE':
        this.executeTrueEyeBarrage(playerX, playerY);
        break;
    }
  }

  private fireMoonBiteTentacle(playerX: number, playerY: number) {
    this.moonBiteTongue = {
      x: this.x,
      y: this.y + 25,
      targetX: playerX,
      targetY: playerY,
      progress: 0,
      maxProgress: 1.0,
      active: true,
      isLatched: false,
      latchTimer: 0
    };
    this.moonBiteClotsPending = true;
    AudioManager.playDash();
  }

  private firePhantasmalEyeBarrage(playerX: number, playerY: number) {
    AudioManager.playSwordBurst();
    const count = 4;
    for (let i = 0; i < count; i++) {
      const offsetX = (i - 1.5) * 45;
      this.phantasmalEyes.push(new PhantasmalEyeProjectile(this.x + offsetX, this.y - 40, playerX, playerY));
    }
  }

  private chargePhantasmalDeathray(playerX: number, _playerY: number) {
    if (this.headEye.isDestroyed) return;
    this.headEye.isOpen = true;
    this.isChargingDeathray = true;
    this.deathrayTelegraphTimer = 0.72;
    // Start near one side of the arena and sweep across, always leaving a ~260px safe pocket on the far side!
    this.deathraySweepFromLeft = playerX >= this.x;
    this.deathrayTargetAngle = this.deathraySweepFromLeft ? Math.PI * 0.78 : Math.PI * 0.22;
    AudioManager.playBigBeamCharge();
  }

  private firePhantasmalDeathray(sweepFromLeft: boolean) {
    const isP2 = this.phase === BossPhase.PHASE_2;
    const startAngle = sweepFromLeft ? Math.PI * 0.80 : Math.PI * 0.20;
    const endAngle = sweepFromLeft ? Math.PI * 0.34 : Math.PI * 0.66;
    const beam = new PhantasmalDeathray(
      this.x,
      this.y - 75,
      startAngle,
      endAngle,
      isP2 ? 68 : 58,
      0.16,
      isP2 ? 1.15 : 0.98
    );
    this.beams.push(beam);
    AudioManager.playBeamFire();

    if (isP2) {
      for (let side = -1; side <= 1; side += 2) {
        this.radialSwords.push(new PhantasmalBolt(this.x + side * 80, this.y - 30, Math.PI * 0.5 + side * 0.35, 490));
      }
    }

    for (let i = 0; i < 16 && this.particles.length < 65; i++) {
      this.particles.push({
        x: this.x + (Math.random() - 0.5) * 60,
        y: this.y - 75 + (Math.random() - 0.5) * 40,
        vx: Math.cos(startAngle) * (200 + Math.random() * 200),
        vy: Math.sin(startAngle) * (200 + Math.random() * 200),
        life: 0.5,
        maxLife: 0.5,
        color: '#00f5d4',
        size: 6,
        alpha: 1,
        shape: 'circle'
      });
    }
  }

  private firePhantasmalSpheres(playerX: number, playerY: number) {
    if (!this.leftHand.isDestroyed) {
      this.leftHandRecoil = 1.0;
      this.leftHandGlow = 1.0;
      this.handShockwaves.push({ x: this.leftHand.x, y: this.leftHand.y, radius: 10, maxRadius: 75, alpha: 1.0, color: '#00f5d4' });
    }
    if (!this.rightHand.isDestroyed) {
      this.rightHandRecoil = 1.0;
      this.rightHandGlow = 1.0;
      this.handShockwaves.push({ x: this.rightHand.x, y: this.rightHand.y, radius: 10, maxRadius: 75, alpha: 1.0, color: '#00f5d4' });
    }

    AudioManager.playOrbSpawn();

    if (!this.leftHand.isDestroyed || !this.rightHand.isDestroyed) {
      if (!this.leftHand.isDestroyed) {
        for (let i = 0; i < 2; i++) {
          const angle = Math.atan2(playerY - this.leftHand.y, playerX - this.leftHand.x) + (i - 0.5) * 0.4;
          this.orbs.push(new PhantasmalSphere(this.leftHand.x + (i - 0.5) * 30, this.leftHand.y, angle, 360));
        }
      }
      if (!this.rightHand.isDestroyed) {
        for (let i = 0; i < 2; i++) {
          const angle = Math.atan2(playerY - this.rightHand.y, playerX - this.rightHand.x) + (i - 0.5) * 0.4;
          this.orbs.push(new PhantasmalSphere(this.rightHand.x + (i - 0.5) * 30, this.rightHand.y, angle, 360));
        }
      }
    } else {
      for (let i = 0; i < 3; i++) {
        const angle = Math.atan2(playerY - (this.y - 60), playerX - this.x) + (i - 1) * 0.35;
        this.orbs.push(new PhantasmalSphere(this.x + (i - 1) * 35, this.y - 60, angle, 380));
      }
    }
  }

  private firePhantasmalBolts(playerX: number, playerY: number) {
    if (!this.leftHand.isDestroyed) {
      this.leftHandGlow = 0.8;
      this.leftHandRecoil = 0.6;
      this.handShockwaves.push({ x: this.leftHand.x, y: this.leftHand.y, radius: 8, maxRadius: 55, alpha: 0.9, color: '#2ec4b6' });
    }
    if (!this.rightHand.isDestroyed) {
      this.rightHandGlow = 0.8;
      this.rightHandRecoil = 0.6;
      this.handShockwaves.push({ x: this.rightHand.x, y: this.rightHand.y, radius: 8, maxRadius: 55, alpha: 0.9, color: '#2ec4b6' });
    }

    AudioManager.playSwordBurst();
    const count = 7;
    const baseAngle = Math.atan2(playerY - this.y, playerX - this.x);

    for (let i = 0; i < count; i++) {
      const angle = baseAngle + (i - (count - 1) / 2) * 0.18;
      this.radialSwords.push(new PhantasmalBolt(this.x, this.y - 30, angle, 510));
    }
  }

  private executeTrueEyeBarrage(playerX: number, playerY: number) {
    if (this.trueEyes.length === 0) return;

    for (let i = 0; i < this.trueEyes.length; i++) {
      const eye = this.trueEyes[i];
      const angle = Math.atan2(playerY - eye.y, playerX - eye.x);
      this.beams.push(new PhantasmalDeathray(eye.x, eye.y, angle, angle, 26, 0.45, 0.36));
    }
  }

  private updateProjectiles(dt: number, playerX: number, playerY: number, _arena: any) {
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      if (!this.orbs[i].update(dt, playerX, playerY)) {
        this.orbs.splice(i, 1);
      }
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      const alive = b.isSweeping ? b.update(dt, this.x, this.y - 75) : b.update(dt);
      if (!alive) {
        this.beams.splice(i, 1);
      }
    }
    for (let i = this.radialSwords.length - 1; i >= 0; i--) {
      if (!this.radialSwords[i].update(dt)) {
        this.radialSwords.splice(i, 1);
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  override getHitbox(): Rect | null {
    if (this.isDefeated) return null;
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height / 2,
      w: this.width,
      h: this.height
    };
  }

  override onTakeDamage(amount: number, _engine?: any): void {
    if (this.phase === BossPhase.PHASE_1) {
      if (!this.leftHand.isDestroyed) {
        this.leftHand.hp -= amount;
        if (this.leftHand.hp <= 0) {
          this.destroyEye('left');
        }
      } else if (!this.rightHand.isDestroyed) {
        this.rightHand.hp -= amount;
        if (this.rightHand.hp <= 0) {
          this.destroyEye('right');
        }
      } else if (!this.headEye.isDestroyed) {
        this.headEye.hp -= amount;
        if (this.headEye.hp <= 0) {
          this.destroyEye('head');
        }
      }

      if (this.leftHand.isDestroyed && this.rightHand.isDestroyed && this.headEye.isDestroyed) {
        this.transitionToPhase2();
      }
    } else if (this.phase === BossPhase.PHASE_2) {
      this.chestCore.hp -= amount;
      if (this.chestCore.hp <= 0) {
        this.triggerDefeat();
      }
    }
  }

  private destroyEye(which: 'left' | 'right' | 'head') {
    let spawnX = this.x;
    let spawnY = this.y;

    if (which === 'left') {
      this.leftHand.isDestroyed = true;
      spawnX = this.leftHand.x;
      spawnY = this.leftHand.y;
    } else if (which === 'right') {
      this.rightHand.isDestroyed = true;
      spawnX = this.rightHand.x;
      spawnY = this.rightHand.y;
    } else if (which === 'head') {
      this.headEye.isDestroyed = true;
      spawnX = this.x;
      spawnY = this.y - 75;
    }

    const orbitAngle = this.trueEyes.length * ((Math.PI * 2) / 3);
    this.trueEyes.push(new TrueEyeOfCthulhu(spawnX, spawnY, orbitAngle));
    AudioManager.playBossStagger();

    for (let i = 0; i < 30; i++) {
      this.particles.push({
        x: spawnX,
        y: spawnY,
        vx: (Math.random() - 0.5) * 300,
        vy: (Math.random() - 0.5) * 300,
        color: '#00f5d4',
        life: 0.8,
        maxLife: 0.8,
        size: 8,
        alpha: 1,
        shape: 'circle'
      });
    }
  }

  private transitionToPhase2() {
    this.phase = BossPhase.PHASE_2;
    this.chestCore.isOpen = true;
    this.invulnTimer = 1.0;
    AudioManager.playBossStagger();
  }

  override processPhaseThresholds(): { died: boolean; staggered: boolean } {
    if (this.health <= 0) {
      this.triggerDefeat();
      return { died: true, staggered: false };
    }

    if (
      this.phase === BossPhase.PHASE_1 &&
      (this.health <= 1200 || (this.leftHand.isDestroyed && this.rightHand.isDestroyed && this.headEye.isDestroyed))
    ) {
      this.transitionToPhase2();
      return { died: false, staggered: true };
    }

    return { died: false, staggered: false };
  }

  override triggerDefeat(): void {
    this.isDefeated = true;
    this.phase = BossPhase.DEFEATED;
    this.health = 0;
    this.moonBiteClotsPending = false;
    this.moonBiteTongue.active = false;

    for (let i = 0; i < 65; i++) {
      if (this.particles.length >= 65) break;
      this.particles.push({
        x: this.x + (Math.random() - 0.5) * 200,
        y: this.y + (Math.random() - 0.5) * 200,
        vx: (Math.random() - 0.5) * 400,
        vy: (Math.random() - 0.5) * 400,
        color: Math.random() < 0.5 ? '#00f5d4' : '#ffffff',
        life: 1.2,
        maxLife: 1.2,
        size: 10,
        alpha: 1,
        shape: 'circle'
      });
    }
    AudioManager.playBossStagger();
  }

  override checkPlayerAttackCollisions(hb: any, engine: any): void {
    if (!hb.active) return;

    // 1. Pogo on Orbs and Phantasmal Bolts
    if (hb.type === 'nail_down') {
      for (const orb of this.orbs) {
        if (orb.active && rectsIntersect(hb, { x: orb.x - orb.radius, y: orb.y - orb.radius, w: orb.radius * 2, h: orb.radius * 2 })) {
          engine.player.vy = POGO_BOUNCE;
          engine.player.hasDoubleJump = true;
          engine.player.canDash = true;
          hb.hasHitBoss = true;
          orb.active = false;
          AudioManager.playPogo();
          engine.spawnParticles(orb.x, orb.y, 20, '#00f5d4', 'circle');
        }
      }

      for (const sword of this.radialSwords) {
        if (sword.active && rectsIntersect(hb, { x: sword.x - 15, y: sword.y - 15, w: 30, h: 30 })) {
          engine.player.vy = POGO_BOUNCE;
          engine.player.hasDoubleJump = true;
          engine.player.canDash = true;
          hb.hasHitBoss = true;
          AudioManager.playPogo();
          engine.spawnParticles(sword.x, sword.y, 15, '#ffffff', 'circle');
        }
      }
    }

    // 2. Hit & Destroy Moon Leech Clots
    for (const clot of this.moonLeechClots) {
      if (!clot.isDestroyed && rectsIntersect(hb, { x: clot.x - clot.radius, y: clot.y - clot.radius, w: clot.radius * 2, h: clot.radius * 2 })) {
        clot.hp -= hb.damage;
        AudioManager.playNailHit();
        engine.spawnParticles(clot.x, clot.y, 16, '#be123c', 'circle');
        if (clot.hp <= 0) {
          clot.isDestroyed = true;
          engine.spawnParticles(clot.x, clot.y, 25, '#00f5d4', 'circle');
        }
      }
    }
  }

  override checkPlayerHazardCollisions(engine: any, isShadeInvuln: boolean): void {
    const player = engine.player;
    const mods = engine.modifiers;
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;

    // Floating body contact damage intentionally removed so aerial positioning stays fair.

    // 1. Phantasmal Deathray & Mini Beams
    for (const beam of this.beams) {
      if (beam.checkCollision(px, py, 14)) {
        DamageSystem.applyDamageToPlayer(player, 2, 'Moon Lord - Phantasmal Deathray', player.facing * -200, -220, mods, engine, 'beam');
        engine.screenShake = 0.22;
        break;
      }
    }

    // 3. Phantasmal Bolts
    for (const sword of this.radialSwords) {
      if (sword.checkCollision(px, py, 14)) {
        DamageSystem.applyDamageToPlayer(player, 2, 'Moon Lord - Phantasmal Bolt', Math.cos(sword.angle) > 0 ? 250 : -250, -200, mods, engine, 'radial_sword');
        engine.screenShake = 0.18;
        break;
      }
    }

    // 4. Phantasmal Spheres
    for (const orb of this.orbs) {
      if (orb.checkCollision(px, py, 14)) {
        if (isShadeInvuln) {
          orb.active = false;
          AudioManager.playNailHit();
          engine.spawnParticles(orb.x, orb.y, 15, '#94a3b8', 'square');
        } else {
          orb.active = false;
          DamageSystem.applyDamageToPlayer(player, 2, 'Moon Lord - Phantasmal Sphere', orb.vx > 0 ? 250 : -250, -200, mods, engine, 'homing_orb');
          engine.screenShake = 0.2;
          engine.spawnParticles(orb.x, orb.y, 25, '#00f5d4', 'circle');
        }
        break;
      }
    }

    // 5. Phantasmal Eye Projectiles
    for (let i = this.phantasmalEyes.length - 1; i >= 0; i--) {
      const eye = this.phantasmalEyes[i];
      const dist = Math.hypot(px - eye.x, py - eye.y);
      if (dist < eye.radius + 14) {
        if (isShadeInvuln) {
          this.phantasmalEyes.splice(i, 1);
          AudioManager.playNailHit();
          engine.spawnParticles(eye.x, eye.y, 15, '#00f5d4', 'circle');
        } else {
          this.phantasmalEyes.splice(i, 1);
          DamageSystem.applyDamageToPlayer(player, 1, 'Moon Lord - Olho Fantasmagórico', eye.vx > 0 ? 220 : -220, -180, mods, engine, 'projectile');
          engine.screenShake = 0.18;
          engine.spawnParticles(eye.x, eye.y, 20, '#00f5d4', 'circle');
        }
      }
    }
  }

  override draw(ctx: CanvasRenderingContext2D, camY: number = 0): void {
    renderMoonLordBoss(ctx, this, camY);
  }

  override onAttackEnd(_endedAttack: string): void {
    if (this.particles.length > 16) {
      this.particles.splice(0, this.particles.length - 16);
    }
  }

  override destroy(): void {
    this.moonBiteClotsPending = false;
    this.moonBiteTongue.active = false;
    this.trueEyes = [];
    this.phantasmalEyes = [];
    this.moonLeechClots = [];
    this.handShockwaves = [];
    this.beams = [];
    this.radialSwords = [];
    this.orbs = [];
    this.particles = [];
  }
}
