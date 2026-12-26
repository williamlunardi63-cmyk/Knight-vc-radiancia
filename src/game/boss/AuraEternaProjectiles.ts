import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { AudioManager } from '../../audio/AudioManager';
import { drawAdditiveGlow, drawLayeredBeam, getVerticalGradientSprite, isLowFxMode } from '../graphics/GlowCache';

// ============================================================================
// 1. RAJADAS DE LUZ (Projéteis em linha)
// Lança feixes afiados de luz pura e javelins de diamante com rastros cintilantes.
// ============================================================================
export class AuraLightBurst {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  angle: number;
  active: boolean = true;
  life: number = 3.5;
  radius: number = 14;
  length: number = 56;
  trail: { x: number; y: number; alpha: number; size: number }[] = [];
  pulseTime: number = 0;

  constructor(x: number, y: number, targetAngle: number, speed: number = 540) {
    this.x = x;
    this.y = y;
    this.angle = targetAngle;
    this.speed = speed;
    this.vx = Math.cos(targetAngle) * speed;
    this.vy = Math.sin(targetAngle) * speed;
  }

  update(dt: number): boolean {
    if (!this.active) return false;
    this.life -= dt;
    this.pulseTime += dt * 15;
    if (this.life <= 0) {
      this.active = false;
      return false;
    }

    this.trail.unshift({ x: this.x, y: this.y, alpha: 1.0, size: this.radius });
    if (this.trail.length > 10) this.trail.pop();
    for (const t of this.trail) {
      t.alpha -= dt * 4.0;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.x < -80 || this.x > GAME_WIDTH + 80 || this.y < -80 || this.y > GAME_HEIGHT + 80) {
      this.active = false;
      return false;
    }
    return true;
  }

  checkCollision(px: number, py: number, pr: number): boolean {
    if (!this.active) return false;
    const dist = Math.hypot(this.x - px, this.y - py);
    return dist < (this.radius + pr);
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    if (!this.active) return;
    const drawY = this.y - camY;
    const lowFx = isLowFxMode();

    ctx.save();
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      if (t.alpha <= 0) continue;
      const ratio = 1 - i / this.trail.length;
      ctx.fillStyle = `rgba(254, 240, 138, ${t.alpha * 0.45})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y - camY, t.size * ratio * 0.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(216, 180, 254, ${t.alpha * 0.3})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y - camY, t.size * ratio * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!lowFx) {
      drawAdditiveGlow(ctx, this.x, drawY, this.radius * 2.5, '#fbbf24', 0.52);
    }

    ctx.translate(this.x, drawY);
    ctx.rotate(this.angle);

    ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 0, this.length * 0.65, this.radius * 1.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Beveled diamond javelin
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(this.length * 0.7, 0);
    ctx.lineTo(0, -this.radius * 0.75);
    ctx.lineTo(-this.length * 0.5, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(this.length * 0.7, 0);
    ctx.lineTo(-this.length * 0.5, 0);
    ctx.lineTo(0, this.radius * 0.75);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(this.length * 0.5, 0);
    ctx.lineTo(0, -this.radius * 0.38);
    ctx.lineTo(-this.length * 0.35, 0);
    ctx.lineTo(0, this.radius * 0.38);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 1.8;
    const glint = 10 + Math.sin(this.pulseTime) * 3;
    ctx.beginPath();
    ctx.moveTo(this.length * 0.7 - glint, 0);
    ctx.lineTo(this.length * 0.7 + glint, 0);
    ctx.moveTo(this.length * 0.7, -glint);
    ctx.lineTo(this.length * 0.7, glint);
    ctx.stroke();

    ctx.restore();
  }
}

// ============================================================================
// 2. LANÇAS CELESTIAIS (Projéteis de cima)
// "Observe o brilho no céu e fuja da queda."
// Círculos de invocação no céu + feixe de aviso vertical + queda meteórica + fixação no solo.
// ============================================================================
export class CelestialSpear {
  x: number;
  y: number;
  targetY: number;
  speed: number = 880;
  state: 'telegraph' | 'falling' | 'planted' | 'exploding' = 'telegraph';
  active: boolean = true;
  telegraphTimer: number = 0.55;
  telegraphMax: number = 0.55;
  plantedTimer: number = 3.6; // Obstruction hazard on ground
  isPhase2: boolean;
  explosionTimer: number = 0;
  explosionHeight: number = 580;
  explosionWidth: number = 65;
  pulseTimer: number = 0;
  skyRuneRotation: number = 0;

  constructor(x: number, startY: number, targetY: number, isPhase2: boolean = false) {
    this.x = x;
    this.y = -40;
    this.targetY = targetY;
    this.isPhase2 = isPhase2;
  }

  update(dt: number): boolean {
    if (!this.active) return false;
    this.pulseTimer += dt * 10;
    this.skyRuneRotation += dt * 4;

    if (this.state === 'telegraph') {
      this.telegraphTimer -= dt;
      if (this.telegraphTimer <= 0) {
        this.state = 'falling';
        this.y = -30;
        AudioManager.playCustomSound('spell');
      }
    } else if (this.state === 'falling') {
      this.y += this.speed * dt;
      if (this.y >= this.targetY) {
        this.y = this.targetY;
        this.state = 'planted';
        AudioManager.playCustomSound('impact');
      }
    } else if (this.state === 'planted') {
      this.plantedTimer -= dt;
      if (this.plantedTimer <= 0) {
        if (this.isPhase2) {
          this.state = 'exploding';
          this.explosionTimer = 0.55;
          AudioManager.playCustomSound('laser');
        } else {
          this.active = false;
          return false;
        }
      }
    } else if (this.state === 'exploding') {
      this.explosionTimer -= dt;
      if (this.explosionTimer <= 0) {
        this.active = false;
        return false;
      }
    }

    return true;
  }

  checkCollision(px: number, py: number, pr: number): boolean {
    if (!this.active) return false;

    if (this.state === 'falling') {
      return Math.hypot(this.x - px, this.y - py) < (22 + pr);
    } else if (this.state === 'planted') {
      // Solid blade stuck into floor: 30px wide, 95px tall
      const left = this.x - 15;
      const top = this.y - 92;
      const right = this.x + 15;
      const bottom = this.y + 12;
      return (px + pr > left && px - pr < right && py + pr > top && py - pr < bottom);
    } else if (this.state === 'exploding') {
      // Massive vertical beam explosion in Phase 2
      const left = this.x - this.explosionWidth / 2;
      const right = this.x + this.explosionWidth / 2;
      const top = this.y - this.explosionHeight;
      const bottom = this.y + 20;
      return (px + pr > left && px - pr < right && py + pr > top && py - pr < bottom);
    }
    return false;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    if (!this.active) return;
    const drawY = this.y - camY;
    const groundDrawY = this.targetY - camY;
    const lowFx = isLowFxMode();

    ctx.save();

    if (this.state === 'telegraph') {
      const prog = 1 - (this.telegraphTimer / this.telegraphMax);

      ctx.fillStyle = `rgba(254, 240, 138, ${0.12 + prog * 0.25})`;
      ctx.fillRect(this.x - 12 * prog, 0, 24 * prog, groundDrawY);

      ctx.strokeStyle = `rgba(255, 255, 255, ${0.25 + prog * 0.45})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(this.x, 0);
      ctx.lineTo(this.x, groundDrawY);
      ctx.stroke();

      if (!lowFx) {
        drawAdditiveGlow(ctx, this.x, 28, 36 * prog + 12, '#fbbf24', 0.5 * prog);
      }

      ctx.save();
      ctx.translate(this.x, 28);
      ctx.rotate(this.skyRuneRotation);
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.6 + prog * 0.4})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 22 * prog + 8, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(16, 0);
      ctx.moveTo(0, -16);
      ctx.lineTo(0, 16);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = `rgba(239, 68, 68, ${0.5 + prog * 0.5})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(this.x, groundDrawY, 20 * prog, 6 * prog, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (this.state === 'falling' || this.state === 'planted') {
      const pulse = 1 + Math.sin(this.pulseTimer) * 0.15;
      const h = 92;

      if (!lowFx) {
        const auraColor = this.isPhase2 && this.plantedTimer < 1.0 ? '#ef4444' : '#fbbf24';
        drawAdditiveGlow(ctx, this.x, drawY - 42, 62 * pulse, auraColor, 0.48);
      }

      // Beveled left/right blade shading
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(this.x, drawY + 10);
      ctx.lineTo(this.x, drawY - h);
      ctx.lineTo(this.x - 16, drawY - h);
      ctx.lineTo(this.x - 12, drawY - 30);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(this.x, drawY + 10);
      ctx.lineTo(this.x + 12, drawY - 30);
      ctx.lineTo(this.x + 16, drawY - h);
      ctx.lineTo(this.x, drawY - h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = this.isPhase2 ? '#fed7aa' : '#fef08a';
      ctx.beginPath();
      ctx.moveTo(this.x, drawY);
      ctx.lineTo(this.x + 7, drawY - 30);
      ctx.lineTo(this.x + 9, drawY - h + 12);
      ctx.lineTo(this.x - 9, drawY - h + 12);
      ctx.lineTo(this.x - 7, drawY - 30);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(this.x - 24, drawY - h + 14);
      ctx.lineTo(this.x + 24, drawY - h + 14);
      ctx.stroke();

      if (this.state === 'planted') {
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(this.x, drawY + 8);
        ctx.lineTo(this.x - 22, drawY + 4);
        ctx.moveTo(this.x, drawY + 8);
        ctx.lineTo(this.x + 22, drawY + 6);
        ctx.stroke();

        if (this.isPhase2 && this.plantedTimer < 1.0) {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(this.x, drawY - 45, 30 * (1 - this.plantedTimer), 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    if (this.state === 'exploding') {
      const alpha = Math.max(0, this.explosionTimer / 0.55);
      const w = this.explosionWidth * (1.15 - alpha * 0.15);

      if (!lowFx) {
        drawLayeredBeam(
          ctx,
          this.x,
          drawY + 20,
          this.x,
          drawY - this.explosionHeight,
          w,
          '#f59e0b',
          '#fde047',
          '#ffffff',
          alpha
        );
        drawAdditiveGlow(ctx, this.x, drawY, w * 1.4, '#fef08a', alpha * 0.75);
      } else {
        ctx.fillStyle = `rgba(251, 191, 36, ${alpha * 0.65})`;
        ctx.fillRect(this.x - w / 2, drawY - this.explosionHeight, w, this.explosionHeight + 20);

        ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
        ctx.fillRect(this.x - (w * 0.45) / 2, drawY - this.explosionHeight, w * 0.45, this.explosionHeight + 20);
      }

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(this.x, drawY, w * 0.8, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

// ============================================================================
// 4. GOLPE ALADO (Investida com asas)
// "Voa em sua direção, causando dano com as asas em um grande corte."
// Rastro de fogo radiante + corte curvado gigantesco de asa.
// ============================================================================
export class WingDiveTrail {
  x: number;
  y: number;
  angle: number;
  life: number = 2.8;
  maxLife: number = 2.8;
  active: boolean = true;
  scale: number = 1.0;

  constructor(x: number, y: number, angle: number) {
    this.x = x;
    this.y = y;
    this.angle = angle;
  }

  update(dt: number): boolean {
    this.life -= dt;
    if (this.life <= 0) {
      this.active = false;
      return false;
    }
    return true;
  }

  checkCollision(px: number, py: number, pr: number): boolean {
    if (!this.active) return false;
    return Math.hypot(this.x - px, this.y - py) < (28 + pr);
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    if (!this.active) return;
    const drawY = this.y - camY;
    const progress = this.life / this.maxLife;

    ctx.save();
    ctx.translate(this.x, drawY);
    ctx.rotate(this.angle);

    // Glowing crescent wing-cut streak
    ctx.fillStyle = `rgba(251, 191, 36, ${progress * 0.55})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 42, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Searing blade center
    ctx.fillStyle = `rgba(255, 255, 255, ${progress * 0.85})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cosmic violet fringes
    ctx.strokeStyle = `rgba(192, 132, 252, ${progress * 0.6})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 32, -Math.PI * 0.6, Math.PI * 0.6);
    ctx.stroke();

    ctx.restore();
  }
}

// ============================================================================
// 5. CHUVA DE LUZ (Área de impacto)
// "Ela solta uma chuva de luz em uma área específica da arena, que permanece por alguns segundos."
// Orbes que caem e explodem em ondas de choque no chão.
// ============================================================================
export class LightSphereRain {
  x: number;
  y: number;
  vy: number;
  radius: number = 14;
  active: boolean = true;
  isPhase2: boolean;
  pulseTimer: number = 0;
  groundImpactY: number;
  shockwaveTimer: number = 0;
  shockwaveActive: boolean = false;
  shockwaveRadius: number = 0;

  constructor(x: number, startY: number, groundY: number, isPhase2: boolean = false) {
    this.x = x;
    this.y = startY;
    this.groundImpactY = groundY;
    this.isPhase2 = isPhase2;
    this.vy = isPhase2 ? 480 : 380;
  }

  update(dt: number): boolean {
    if (!this.active) return false;
    this.pulseTimer += dt * 10;

    if (!this.shockwaveActive) {
      this.y += this.vy * dt;
      if (this.y >= this.groundImpactY) {
        this.y = this.groundImpactY;
        this.shockwaveActive = true;
        this.shockwaveTimer = 0.45;
        AudioManager.playCustomSound('impact');
      }
    } else {
      this.shockwaveTimer -= dt;
      this.shockwaveRadius += dt * 340;
      if (this.shockwaveTimer <= 0) {
        this.active = false;
        return false;
      }
    }

    return true;
  }

  checkCollision(px: number, py: number, pr: number): boolean {
    if (!this.active) return false;
    if (!this.shockwaveActive) {
      return Math.hypot(this.x - px, this.y - py) < (this.radius + pr);
    } else {
      // Horizontal ground shockwave in Phase 2
      const dist = Math.abs(this.x - px);
      const dy = Math.abs(this.groundImpactY - py);
      return (dist < this.shockwaveRadius + pr && dist > this.shockwaveRadius - 28 && dy < 38);
    }
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    if (!this.active) return;
    const drawY = this.y - camY;
    const lowFx = isLowFxMode();

    ctx.save();
    if (!this.shockwaveActive) {
      const pulse = 1 + Math.sin(this.pulseTimer) * 0.2;

      if (!lowFx) {
        drawAdditiveGlow(ctx, this.x, drawY, this.radius * 2.4 * pulse, '#fbbf24', 0.52);
      }

      ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
      ctx.beginPath();
      ctx.moveTo(this.x - this.radius * 0.8, drawY);
      ctx.lineTo(this.x, drawY - 58);
      ctx.lineTo(this.x + this.radius * 0.8, drawY);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(this.x, drawY, this.radius * 0.95, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(this.x, drawY, this.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const alpha = Math.max(0, this.shockwaveTimer / 0.45);
      if (!lowFx) {
        drawAdditiveGlow(ctx, this.x, this.groundImpactY - camY, Math.max(36, this.shockwaveRadius * 0.7), '#fde047', alpha * 0.5);
      }
      ctx.strokeStyle = `rgba(254, 240, 138, ${alpha})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(this.x, this.groundImpactY - camY, this.shockwaveRadius, 14, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = `rgba(251, 191, 36, ${alpha * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(this.x, this.groundImpactY - camY, this.shockwaveRadius * 0.75, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// ============================================================================
// 6. ESPECTROS DE LUZ (Inimigos temporários)
// "Ela invoca cópias de si mesma que se movem em direção ao jogador.
// Elas explodem após um tempo ou ao serem atingidas."
// Cópia fiel em miniatura com asas batendo, máscara e chifres.
// Pode sofrer dano de Nail (com pogo!) e feitiços. Detona em cruz solar.
// ============================================================================
export class LightSpecter {
  x: number;
  y: number;
  vx: number = 0;
  vy: number = 0;
  hp: number = 20;
  maxHp: number = 20;
  speed: number;
  radius: number = 22;
  active: boolean = true;
  isPhase2: boolean;
  wingAngle: number = 0;
  life: number = 6.5;
  destroyed: boolean = false;
  explosionTimer: number = 0;
  hitFlashTimer: number = 0;
  trail: { x: number; y: number }[] = [];

  // Diverse Behaviors requested: 'chaser', 'sentinel', 'proximity', 'barrier'
  behavior: 'chaser' | 'sentinel' | 'proximity' | 'barrier' = 'chaser';
  anchorX: number;
  anchorY: number;
  bobTimer: number = 0;
  proximityArmed: boolean = false;
  proximityDetonateTimer: number = 0.45;
  patrolDir: number = 1;

  constructor(x: number, y: number, isPhase2: boolean = false, behavior: 'chaser' | 'sentinel' | 'proximity' | 'barrier' = 'chaser') {
    this.x = x;
    this.y = y;
    this.anchorX = x;
    this.anchorY = y;
    this.isPhase2 = isPhase2;
    this.behavior = behavior;
    this.speed = isPhase2 ? 260 : 190;
    this.hp = isPhase2 ? 24 : 18;
    this.maxHp = this.hp;
  }

  update(dt: number, targetX: number, targetY: number): boolean {
    if (!this.active) return false;
    this.wingAngle += dt * 14;
    this.bobTimer += dt * 3.5;

    if (this.hitFlashTimer > 0) this.hitFlashTimer -= dt;

    if (this.destroyed) {
      this.explosionTimer -= dt;
      if (this.explosionTimer <= 0) {
        this.active = false;
        return false;
      }
      return true;
    }

    this.life -= dt;
    if (this.life <= 0 || this.hp <= 0) {
      this.triggerExplosion();
      return true;
    }

    // Trailing coordinates
    this.trail.unshift({ x: this.x, y: this.y });
    if (this.trail.length > 6) this.trail.pop();

    if (this.behavior === 'chaser') {
      // Homing movement curve
      const dx = targetX - this.x;
      const dy = targetY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 5) {
        const targetVx = (dx / dist) * this.speed;
        const targetVy = (dy / dist) * this.speed;
        this.vx += (targetVx - this.vx) * dt * 3.8;
        this.vy += (targetVy - this.vy) * dt * 3.8;
      }
      this.x += this.vx * dt;
      this.y += this.vy * dt;

    } else if (this.behavior === 'sentinel') {
      // Stationary platform sentinel that pulses and denies area
      this.x = this.anchorX + Math.sin(this.bobTimer * 0.8) * 8;
      this.y = this.anchorY + Math.cos(this.bobTimer * 1.5) * 12;

    } else if (this.behavior === 'proximity') {
      // Hovers calmly until player is close (< 125px), then flashes and detonates
      const distToPlayer = Math.hypot(targetX - this.x, targetY - this.y);
      if (distToPlayer < 125 && !this.proximityArmed) {
        this.proximityArmed = true;
        this.hitFlashTimer = 0.45;
        AudioManager.playCustomSound('focus_charge');
      }

      if (this.proximityArmed) {
        this.proximityDetonateTimer -= dt;
        this.hitFlashTimer = 0.1; // rapid flash
        if (this.proximityDetonateTimer <= 0) {
          this.triggerExplosion();
          return true;
        }
      } else {
        this.y = this.anchorY + Math.sin(this.bobTimer * 2.0) * 10;
      }

    } else if (this.behavior === 'barrier') {
      // Sweeps horizontally along a platform lane blocking crossing
      this.x += this.patrolDir * (this.speed * 0.75) * dt;
      this.y = this.anchorY + Math.sin(this.bobTimer * 1.8) * 8;
      if (this.x > this.anchorX + 130) {
        this.patrolDir = -1;
      } else if (this.x < this.anchorX - 130) {
        this.patrolDir = 1;
      }
    }

    return true;
  }

  takeDamage(amt: number) {
    this.hp -= amt;
    this.hitFlashTimer = 0.12;
    if (this.hp <= 0 && !this.destroyed) {
      this.triggerExplosion();
    }
  }

  triggerExplosion() {
    this.destroyed = true;
    this.explosionTimer = 0.4;
    AudioManager.playCustomSound('impact');
  }

  checkCollision(px: number, py: number, pr: number): boolean {
    if (!this.active) return false;
    if (this.destroyed) {
      // Explosion radius
      return Math.hypot(this.x - px, this.y - py) < (55 + pr);
    }
    return Math.hypot(this.x - px, this.y - py) < (this.radius + pr);
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    if (!this.active) return;
    const drawY = this.y - camY;
    const lowFx = isLowFxMode();

    ctx.save();
    if (!this.destroyed) {
      if (!lowFx) {
        const haloCol = this.proximityArmed ? '#ef4444' : (this.isPhase2 ? '#e879f9' : '#fbbf24');
        drawAdditiveGlow(ctx, this.x, drawY - 4, 42, haloCol, 0.42);
      }

      ctx.translate(this.x, drawY);

      for (let i = 0; i < this.trail.length; i++) {
        const pt = this.trail[i];
        ctx.fillStyle = `rgba(254, 240, 138, ${(1 - i / this.trail.length) * 0.25})`;
        ctx.beginPath();
        ctx.arc(pt.x - this.x, pt.y - this.y, 14 * (1 - i / this.trail.length), 0, Math.PI * 2);
        ctx.fill();
      }

      const wingFlap = Math.sin(this.wingAngle) * 0.45;

      if (this.behavior === 'sentinel') {
        ctx.strokeStyle = 'rgba(234, 179, 8, 0.9)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, -8, 22, 0, Math.PI * 2);
        ctx.stroke();
      } else if (this.proximityArmed) {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.95)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, -8, 20 * (1 - this.proximityDetonateTimer / 0.45) + 12, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, -8, 16, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.rotate(side * (0.35 + wingFlap));
        ctx.fillStyle = this.isPhase2 ? '#f0abfc' : '#fef08a';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(side * 18, -14, side * 28, 0);
        ctx.quadraticCurveTo(side * 14, 10, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(side * 11, -8, side * 16, 0);
        ctx.quadraticCurveTo(side * 8, 5, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(side * 18, -14, side * 28, 0);
        ctx.quadraticCurveTo(side * 14, 10, 0, 0);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = this.hitFlashTimer > 0 ? '#ffffff' : '#0f172a';
      ctx.beginPath();
      ctx.ellipse(0, 4, 9, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = this.hitFlashTimer > 0 ? '#ffffff' : '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(0, -6, 8, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-5, -12);
      ctx.quadraticCurveTo(-10, -20, -12, -26);
      ctx.moveTo(5, -12);
      ctx.quadraticCurveTo(10, -20, 12, -26);
      ctx.stroke();

      ctx.fillStyle = '#05070c';
      ctx.beginPath();
      ctx.ellipse(-3, -5, 1.8, 3.2, -0.2, 0, Math.PI * 2);
      ctx.ellipse(3, -5, 1.8, 3.2, 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-3, -5, 1.0, 0, Math.PI * 2);
      ctx.arc(3, -5, 1.0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const alpha = Math.max(0, this.explosionTimer / 0.4);
      const r = 62 * (1.2 - alpha * 0.35);

      if (!lowFx) {
        drawAdditiveGlow(ctx, this.x, drawY, r * 1.5, '#fde047', alpha * 0.8);
      }

      ctx.fillStyle = `rgba(254, 240, 138, ${alpha * 0.75})`;
      ctx.beginPath();
      ctx.arc(this.x, drawY, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(this.x - r * 1.4, drawY);
      ctx.lineTo(this.x + r * 1.4, drawY);
      ctx.moveTo(this.x, drawY - r * 1.4);
      ctx.lineTo(this.x, drawY + r * 1.4);
      ctx.stroke();

      ctx.strokeStyle = `rgba(251, 191, 36, ${alpha})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(this.x - r, drawY - r);
      ctx.lineTo(this.x + r, drawY + r);
      ctx.moveTo(this.x + r, drawY - r);
      ctx.lineTo(this.x - r, drawY + r);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ============================================================================
// 7. VÓRTICE RADIANTE (Fase 2 - Combinado)
// "Cria um vórtice de luz no centro, atraindo o jogador.
// Depois, dispara rajadas e lanças em sequência. Não fique no centro."
// Anéis celestiais concêntricos girando com força de sucção gravitacional.
// ============================================================================
export class RadiantVortex {
  x: number;
  y: number;
  radius: number = 360;
  active: boolean = true;
  timer: number = 4.2;
  maxTimer: number = 4.2;
  hasFiredSpears: boolean = false;
  rotation: number = 0;
  pullStrength: number = 320;
  swirlParticles: { angle: number; r: number; speed: number; size: number }[] = [];

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    for (let i = 0; i < 35; i++) {
      this.swirlParticles.push({
        angle: Math.random() * Math.PI * 2,
        r: 60 + Math.random() * 280,
        speed: 2.5 + Math.random() * 3.5,
        size: 2 + Math.random() * 3
      });
    }
  }

  update(dt: number, player: { x: number; y: number; vx: number; vy: number; w: number; h: number }): boolean {
    if (!this.active) return false;
    this.timer -= dt;
    this.rotation += dt * 4.5;

    // Physical gravitational vortex pull
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    const dx = this.x - px;
    const dy = this.y - py;
    const dist = Math.hypot(dx, dy);

    if (dist > 15 && dist < this.radius * 1.5) {
      const force = (1 - dist / (this.radius * 1.8)) * this.pullStrength;
      player.vx += (dx / dist) * force * dt;
      player.vy += (dy / dist) * force * dt * 0.45;
    }

    // Update inward swirling particles
    for (const sp of this.swirlParticles) {
      sp.angle += sp.speed * dt;
      sp.r -= dt * 65;
      if (sp.r < 30) {
        sp.r = 280 + Math.random() * 60;
      }
    }

    if (this.timer <= 0) {
      this.active = false;
      return false;
    }
    return true;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    if (!this.active) return;
    const drawY = this.y - camY;
    const lowFx = isLowFxMode();

    if (!lowFx) {
      drawAdditiveGlow(ctx, this.x, drawY, 150, '#fbbf24', 0.45);
      drawAdditiveGlow(ctx, this.x, drawY, 95, '#c084fc', 0.35);
    }

    ctx.save();
    ctx.translate(this.x, drawY);

    const rings = 5;
    for (let i = 0; i < rings; i++) {
      const r = ((this.radius / rings) * (i + 1) + (this.rotation * 22) % (this.radius / rings));
      const alpha = Math.max(0, (1 - r / this.radius) * 0.75);
      ctx.strokeStyle = `rgba(251, 191, 36, ${alpha})`;
      ctx.lineWidth = 3 + i * 0.8;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(192, 132, 252, ${alpha * 0.6})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, this.rotation * (i % 2 === 0 ? 1 : -1), this.rotation * (i % 2 === 0 ? 1 : -1) + Math.PI);
      ctx.stroke();
    }

    for (const sp of this.swirlParticles) {
      const sx = Math.cos(sp.angle) * sp.r;
      const sy = Math.sin(sp.angle) * (sp.r * 0.45);
      ctx.fillStyle = sp.r > 150 ? 'rgba(254, 240, 138, 0.75)' : 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(sx, sy, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.arc(0, 0, 52 + Math.sin(this.rotation * 3) * 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

// ============================================================================
// 8. RAIO FINAL (Fase 2 - Final)
// "Ela se curva, acumula energia e libera um raio gigante de luz que cobre
// grande parte da arena. É o ataque mais poderoso. Use as plataformas laterais."
// ============================================================================
export class FinalRay {
  x: number;
  startX: number;
  endX: number;
  isSweeping: boolean = false;
  width: number = 440; // Massive screen-spanning column!
  height: number = GAME_HEIGHT + 250;
  state: 'telegraph' | 'firing' | 'finished' = 'telegraph';
  telegraphTimer: number = 1.45;
  firingTimer: number = 1.85;
  maxFiringTimer: number = 1.85;
  active: boolean = true;
  pulseTimer: number = 0;

  constructor(targetX: number, isSweeping: boolean = false, endX: number = targetX, width: number = 440, telegraphTime: number = 1.45) {
    this.x = targetX;
    this.startX = targetX;
    this.endX = endX;
    this.isSweeping = isSweeping;
    this.width = width;
    this.telegraphTimer = telegraphTime;
    this.firingTimer = isSweeping ? 2.2 : 1.85;
    this.maxFiringTimer = this.firingTimer;
  }

  update(dt: number): boolean {
    if (!this.active) return false;
    this.pulseTimer += dt * 16;

    if (this.state === 'telegraph') {
      this.telegraphTimer -= dt;
      if (this.telegraphTimer <= 0) {
        this.state = 'firing';
        AudioManager.playCustomSound('laser');
      }
    } else if (this.state === 'firing') {
      this.firingTimer -= dt;
      if (this.isSweeping) {
        const progress = 1 - (this.firingTimer / this.maxFiringTimer);
        this.x = this.startX + (this.endX - this.startX) * progress;
      }
      if (this.firingTimer <= 0) {
        this.state = 'finished';
        this.active = false;
        return false;
      }
    }

    return true;
  }

  checkCollision(px: number, py: number, pr: number): boolean {
    if (!this.active || this.state !== 'firing') return false;
    const left = this.x - this.width / 2;
    const right = this.x + this.width / 2;
    return (px + pr > left && px - pr < right);
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    if (!this.active) return;
    const topY = -camY - 50;
    const lowFx = isLowFxMode();

    ctx.save();
    if (this.state === 'telegraph') {
      const progress = 1 - (this.telegraphTimer / 1.45);

      ctx.fillStyle = `rgba(251, 191, 36, ${0.14 + progress * 0.3})`;
      ctx.fillRect(this.x - this.width / 2, topY, this.width, this.height);

      ctx.strokeStyle = `rgba(255, 255, 255, ${0.34 + progress * 0.56})`;
      ctx.lineWidth = 2.5 + progress * 2.5;
      ctx.beginPath();
      ctx.moveTo(this.x - this.width / 2, topY);
      ctx.lineTo(this.x - this.width / 2, topY + this.height);
      ctx.moveTo(this.x + this.width / 2, topY);
      ctx.lineTo(this.x + this.width / 2, topY + this.height);
      ctx.stroke();

      for (let i = 0; i < 18; i++) {
        const my = topY + (i * 45) + (Math.sin(this.pulseTimer + i) * 10);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(this.x - (this.width / 2) * (1 - progress * 0.4), my, 8, 3);
        ctx.fillRect(this.x + (this.width / 2) * (1 - progress * 0.4) - 8, my, 8, 3);
      }
    } else if (this.state === 'firing') {
      const progress = this.firingTimer / 1.85;
      const beamW = this.width * (0.9 + Math.sin(this.pulseTimer) * 0.1);

      if (!lowFx) {
        drawAdditiveGlow(ctx, this.x, GAME_HEIGHT - 60 - camY, beamW * 0.9, '#fbbf24', Math.min(1, progress * 1.4) * 0.65);
      }

      ctx.fillStyle = `rgba(251, 191, 36, ${Math.min(1, progress * 1.6) * 0.7})`;
      ctx.fillRect(this.x - beamW / 2, topY, beamW, this.height);

      ctx.fillStyle = `rgba(217, 70, 239, ${Math.min(1, progress * 1.4) * 0.5})`;
      ctx.fillRect(this.x - (beamW * 0.8) / 2, topY, beamW * 0.8, this.height);

      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, progress * 2.0) * 0.98})`;
      ctx.fillRect(this.x - (beamW * 0.45) / 2, topY, beamW * 0.45, this.height);

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(this.x - beamW / 2, topY);
      ctx.lineTo(this.x - beamW / 2, topY + this.height);
      ctx.moveTo(this.x + beamW / 2, topY);
      ctx.lineTo(this.x + beamW / 2, topY + this.height);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ============================================================================
// 8. CRISTAIS DA AURA ETERNA (Cristal Azul de Dano & Cristal Verde de Cura)
// Aparecem periodicamente em pontos aleatórios e alcançáveis da arena (Azul a cada 5s, Verde a cada 10s)
// Ao serem golpeados, disparam projéteis teleguiados de alto impacto e restauração!
// ============================================================================
export class AuraCrystal {
  type: 'blue' | 'green';
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  floatPhase: number;
  pulseTimer: number = 0;
  spawnTimer: number = 0;
  width: number = 46;
  height: number = 56;
  active: boolean = true;
  shattered: boolean = false;
  shatterTimer: number = 0;
  lifetime: number = 25.0;
  shards: { x: number; y: number; vx: number; vy: number; rot: number; vRot: number; size: number; alpha: number; color: string }[] = [];

  constructor(type: 'blue' | 'green', x: number, y: number) {
    this.type = type;
    this.baseX = x;
    this.baseY = y;
    this.x = x;
    this.y = y;
    this.floatPhase = Math.random() * Math.PI * 2;
  }

  update(dt: number): boolean {
    this.pulseTimer += dt * 3.5;
    this.spawnTimer = Math.min(1.0, this.spawnTimer + dt * 3);

    if (this.shattered) {
      this.shatterTimer += dt;
      for (let i = this.shards.length - 1; i >= 0; i--) {
        const s = this.shards[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.vRot * dt;
        s.alpha -= dt * 2.5;
        if (s.alpha <= 0) {
          this.shards.splice(i, 1);
        }
      }
      return this.shatterTimer < 0.6;
    }

    this.lifetime -= dt;
    if (this.lifetime <= 0) {
      this.active = false;
      return false;
    }

    // Smooth hover bobbing and slight horizontal breeze drift
    const bob = Math.sin(this.pulseTimer * 1.6 + this.floatPhase) * 9;
    const sway = Math.sin(this.pulseTimer * 1.1 + this.floatPhase) * 4;
    this.x = this.baseX + sway;
    this.y = this.baseY + bob;

    return true;
  }

  shatter(): HomingCrystalBolt {
    this.shattered = true;
    this.active = false;
    this.shatterTimer = 0;

    const baseColor = this.type === 'blue' ? '#38bdf8' : '#4ade80';
    const highlightColor = this.type === 'blue' ? '#e0f2fe' : '#bbf7d0';

    // Spawn 16 crystal shards with dynamic velocity
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI * 2) / 16 + (Math.random() - 0.5) * 0.35;
      const speed = Math.random() * 200 + 100;
      this.shards.push({
        x: this.x,
        y: this.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
        size: Math.random() * 8 + 4,
        alpha: 1.0,
        color: Math.random() > 0.35 ? baseColor : highlightColor
      });
    }

    return new HomingCrystalBolt(this.type, this.x, this.y);
  }

  getHitbox() {
    if (!this.active || this.shattered) return null;
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height / 2,
      w: this.width,
      h: this.height
    };
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const drawY = this.y - camY;

    // Draw shattered shards if breaking
    if (this.shattered) {
      ctx.save();
      for (const s of this.shards) {
        ctx.save();
        ctx.translate(s.x, s.y - camY);
        ctx.rotate(s.rot);
        ctx.globalAlpha = Math.max(0, s.alpha);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.moveTo(0, -s.size);
        ctx.lineTo(s.size * 0.6, 0);
        ctx.lineTo(0, s.size);
        ctx.lineTo(-s.size * 0.6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    if (!this.active) return;

    ctx.save();

    // Blinking if close to expiration (last 2.5s)
    let opacity = 1.0;
    if (this.lifetime < 2.5) {
      opacity = 0.4 + Math.abs(Math.sin(this.pulseTimer * 6)) * 0.6;
    }
    const scale = this.spawnTimer * (1 + Math.sin(this.pulseTimer) * 0.08);
    ctx.globalAlpha = opacity;

    ctx.translate(this.x, drawY);
    ctx.scale(scale, scale);

    const isBlue = this.type === 'blue';
    const mainColor = isBlue ? '#38bdf8' : '#22c55e';
    const coreColor = isBlue ? '#e0f2fe' : '#bbf7d0';
    const glowColor = isBlue ? 'rgba(56, 189, 248, 0.45)' : 'rgba(34, 197, 94, 0.45)';
    const pulse = 1 + Math.sin(this.pulseTimer) * 0.12;

    // 1. Vertical Pillar Light Beacon (cached sprite)
    const pillarSprite = getVerticalGradientSprite(
      isBlue ? 'aura_pillar_blue' : 'aura_pillar_green',
      [
        [0, 'rgba(0, 0, 0, 0)'],
        [0.4, isBlue ? 'rgba(56, 189, 248, 0.28)' : 'rgba(74, 222, 128, 0.28)'],
        [0.6, isBlue ? 'rgba(224, 242, 254, 0.45)' : 'rgba(220, 252, 231, 0.45)'],
        [1, 'rgba(0, 0, 0, 0)']
      ]
    );
    if (pillarSprite) {
      ctx.drawImage(pillarSprite, -8, -90, 16, 160);
    }

    // 2. Ambient Bloom Glow (cached sprite)
    if (!isLowFxMode()) {
      drawAdditiveGlow(ctx, 0, 0, 48 * pulse, mainColor, 0.55);
    }

    // 3. Rotating Orbital Light Rings
    ctx.strokeStyle = isBlue ? 'rgba(186, 230, 253, 0.55)' : 'rgba(187, 247, 208, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26 * pulse, 14 * pulse, this.pulseTimer * 0.6, 0, Math.PI * 2);
    ctx.stroke();

    // 4. Faceted Diamond Geometry
    const w = (this.width / 2) * pulse;
    const h = (this.height / 2) * pulse;

    // Outer Facet Left
    ctx.fillStyle = isBlue ? '#0284c7' : '#15803d';
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(-w, 0);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Outer Facet Right
    ctx.fillStyle = isBlue ? '#0ea5e9' : '#16a34a';
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(w, 0);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Inner Facet Center Top
    ctx.fillStyle = isBlue ? '#38bdf8' : '#4ade80';
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(-w * 0.45, 0);
    ctx.lineTo(0, h * 0.2);
    ctx.lineTo(w * 0.45, 0);
    ctx.closePath();
    ctx.fill();

    // Inner Facet Center Bottom
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.2);
    ctx.lineTo(-w * 0.45, 0);
    ctx.lineTo(0, -h * 0.35);
    ctx.lineTo(w * 0.45, 0);
    ctx.closePath();
    ctx.fill();

    // Diamond Crisp Outline
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(w, 0);
    ctx.lineTo(0, h);
    ctx.lineTo(-w, 0);
    ctx.closePath();
    ctx.stroke();

    // Center Cross Emblem / Rune
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.5);
    ctx.lineTo(0, h * 0.5);
    ctx.moveTo(-w * 0.5, 0);
    ctx.lineTo(w * 0.5, 0);
    ctx.stroke();

    // Floating Celestial Sparks
    for (let i = 0; i < 4; i++) {
      const a = this.pulseTimer * 2 + (i * Math.PI * 2) / 4;
      const sr = 22 + Math.sin(this.pulseTimer * 3 + i) * 6;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.cos(a) * sr - 1.5, Math.sin(a) * sr - 1.5, 3.5, 3.5);
    }

    ctx.restore();
  }
}

// ============================================================================
// 9. PROJÉTIL TELEGUIADO CELESTIAL (Homing Crystal Bolt)
// Azul: Voa velozmente contra a chefe causando 180 de dano massivo!
// Verde: Voa contra a chefe causando 65 de dano e depois retorna ao jogador curando +2 vidas!
// ============================================================================
export class HomingCrystalBolt {
  type: 'blue' | 'green';
  x: number;
  y: number;
  vx: number = 0;
  vy: number = 0;
  targetState: 'to_boss' | 'to_player' | 'finished' = 'to_boss';
  speed: number;
  damage: number;
  active: boolean = true;
  pulseTimer: number = 0;
  trail: { x: number; y: number; alpha: number; size: number }[] = [];
  impactEffectTimer: number = 0;
  hasHealedPlayer: boolean = false;
  lifeTimer: number = 0;

  constructor(type: 'blue' | 'green', startX: number, startY: number) {
    this.type = type;
    this.x = startX;
    this.y = startY;
    this.speed = type === 'blue' ? 760 : 660;
    this.damage = type === 'blue' ? 180 : 65;

    // Initial outward flourish velocity
    const outwardAngle = Math.random() * Math.PI * 2;
    this.vx = Math.cos(outwardAngle) * 220;
    this.vy = Math.sin(outwardAngle) * 220;
  }

  update(
    dt: number,
    boss: any,
    player: any,
    engine?: any
  ): boolean {
    if (!this.active) return false;
    this.lifeTimer += dt;
    this.pulseTimer += dt * 12;

    if (this.lifeTimer > 6.0) {
      this.active = false;
      return false;
    }

    // Record trail positions
    this.trail.unshift({ x: this.x, y: this.y, alpha: 1.0, size: this.type === 'blue' ? 14 : 12 });
    if (this.trail.length > 14) this.trail.pop();
    for (const t of this.trail) {
      t.alpha -= dt * 3.5;
    }

    if (this.targetState === 'to_boss') {
      const targetX = boss.x;
      const targetY = boss.y;
      const dx = targetX - this.x;
      const dy = targetY - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 38 || (this.lifeTimer > 0.35 && dist < 55)) {
        // Impact on Boss!
        AudioManager.playCustomSound(this.type === 'blue' ? 'laser' : 'nail_hit');
        if (engine && engine.combatFx) {
          const fxColor = this.type === 'blue' ? '#38bdf8' : '#22c55e';
          const fxColor2 = this.type === 'blue' ? '#0284c7' : '#15803d';
          engine.combatFx.spawnShockwave(boss.x, boss.y, this.type === 'blue' ? 130 : 90, fxColor, fxColor2, true);
          engine.combatFx.spawnFlash(boss.x, boss.y, 80, this.type === 'blue' ? 'rgba(56, 189, 248, 0.6)' : 'rgba(34, 197, 94, 0.6)');
          engine.combatFx.spawnDamageNumber(boss.x, boss.y - 30, this.damage, 'crit');
        }

        // Deal damage directly to Boss
        if (typeof boss.takeDamage === 'function') {
          boss.takeDamage(this.damage);
        }

        if (this.type === 'blue') {
          // Blue bolt completed its devastating strike!
          this.targetState = 'finished';
          this.active = false;
          return false;
        } else {
          // Green bolt bounces and turns into a homing life essence towards the player!
          this.targetState = 'to_player';
          this.speed = 620;
          this.vx = (Math.random() - 0.5) * 200;
          this.vy = -260; // Upward rebound arc
          AudioManager.playCustomSound('focus_charge');
        }
      } else {
        // High-precision homing acceleration towards boss
        const accel = this.type === 'blue' ? 2400 : 2000;
        const targetVx = (dx / dist) * this.speed;
        const targetVy = (dy / dist) * this.speed;
        this.vx += (targetVx - this.vx) * Math.min(1.0, dt * 8.5);
        this.vy += (targetVy - this.vy) * Math.min(1.0, dt * 8.5);
      }
    } else if (this.targetState === 'to_player') {
      const targetX = player.x + (player.w || 30) / 2;
      const targetY = player.y + (player.h || 40) / 2;
      const dx = targetX - this.x;
      const dy = targetY - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 32) {
        // Reached the Player! RESTORE 2 LIVES / MASKS!
        this.hasHealedPlayer = true;
        this.targetState = 'finished';
        this.active = false;

        if (player.health !== undefined && player.maxHealth !== undefined) {
          player.health = Math.min(player.maxHealth, player.health + 2);
        }

        AudioManager.playCustomSound('focus_heal');

        if (engine && engine.combatFx) {
          engine.combatFx.spawnShockwave(targetX, targetY, 110, '#4ade80', '#22c55e', true);
          engine.combatFx.spawnFlash(targetX, targetY, 90, 'rgba(74, 222, 128, 0.7)');
          engine.combatFx.spawnDamageNumber(targetX, targetY - 40, '+2 VIDA', 'heal');
        }

        // Spawn emerald restoration motes
        if (engine && typeof engine.spawnParticles === 'function') {
          engine.spawnParticles(targetX, targetY, 30, '#4ade80', 'circle');
        }

        return false;
      } else {
        // Homing acceleration towards player
        const targetVx = (dx / dist) * this.speed;
        const targetVy = (dy / dist) * this.speed;
        this.vx += (targetVx - this.vx) * Math.min(1.0, dt * 9.0);
        this.vy += (targetVy - this.vy) * Math.min(1.0, dt * 9.0);
      }
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    return true;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    if (!this.active) return;
    const drawY = this.y - camY;

    ctx.save();

    const isBlue = this.type === 'blue';
    const isHealing = this.targetState === 'to_player';
    const mainColor = isBlue ? '#38bdf8' : (isHealing ? '#86efac' : '#22c55e');
    const coreColor = isBlue ? '#f0f9ff' : '#ffffff';

    // 1. Particle Trail
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      const progress = 1 - i / this.trail.length;
      ctx.fillStyle = mainColor;
      ctx.globalAlpha = Math.max(0, t.alpha * 0.65 * progress);
      ctx.beginPath();
      ctx.arc(t.x, t.y - camY, t.size * progress * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Radiant Comet Head
    ctx.globalAlpha = 1.0;
    if (!isLowFxMode()) {
      drawAdditiveGlow(ctx, this.x, drawY, 32, mainColor, 0.72);
    } else {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = mainColor;
      ctx.beginPath();
      ctx.arc(this.x, drawY, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(this.x, drawY, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1.0;
    }

    // 3. Sharp Diamond Core
    ctx.save();
    ctx.translate(this.x, drawY);
    ctx.rotate(Math.atan2(this.vy, this.vx) + Math.PI / 2);

    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 14);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isBlue ? '#0284c7' : '#15803d';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();

    ctx.restore();
  }
}
