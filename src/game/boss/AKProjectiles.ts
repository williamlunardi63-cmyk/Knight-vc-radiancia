import { GAME_WIDTH } from '../constants';
import { drawAdditiveGlow, isLowFxMode } from '../graphics/GlowCache';

export class AKGroundWave {
  x: number;
  y: number;
  vx: number;
  facing: number;
  active: boolean = true;
  size: number = 0;

  constructor(x: number, y: number, facing: number) {
    this.x = x;
    this.y = y;
    this.facing = facing;
    this.vx = facing * 700;
  }

  update(dt: number) {
    this.x += this.vx * dt;
    this.size += dt * 50;
    if (this.size > 80) this.size = 80;
    if (this.x < -100 || this.x > GAME_WIDTH + 100) {
      this.active = false;
    }
  }

  checkHit(hx: number, hy: number, hw: number, hh: number): boolean {
    const rx = this.x - 20;
    const ry = this.y - this.size;
    return hx < rx + 40 && hx + hw > rx && hy < ry + this.size && hy + hh > ry;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const drawY = this.y - camY;
    const lowFx = isLowFxMode();

    if (!lowFx) {
      drawAdditiveGlow(ctx, this.x, drawY - this.size * 0.45, Math.max(24, this.size * 0.9), '#64748b', 0.35);
    }

    ctx.save();
    ctx.fillStyle = '#090d16';

    ctx.beginPath();
    ctx.moveTo(this.x - this.facing * 30, drawY);
    ctx.lineTo(this.x, drawY - this.size);
    ctx.lineTo(this.x + this.facing * 20, drawY);
    ctx.closePath();
    ctx.fill();

    // Crisp silver leading rim
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Inner void spine
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(this.x - this.facing * 6, drawY);
    ctx.lineTo(this.x, drawY - this.size * 0.72);
    ctx.stroke();
    ctx.restore();
  }
}

export class AKSpearRain {
  x: number;
  y: number;
  vy: number;
  active: boolean = true;
  stuck: boolean = false;
  stuckTimer: number = 0.36;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.vy = 1180;
  }

  update(dt: number) {
    const floorY = 850; // GAME_HEIGHT (900) - 50
    if (this.stuck) {
      this.stuckTimer -= dt;
      if (this.stuckTimer <= 0) {
        this.active = false;
      }
      return;
    }

    this.y += this.vy * dt;
    if (this.y + 40 >= floorY) {
      this.y = floorY - 40;
      this.vy = 0;
      this.stuck = true;
    }
  }

  checkHit(hx: number, hy: number, hw: number, hh: number): boolean {
    if (this.stuck && this.stuckTimer < 0.2) return false;
    const rx = this.x - 10;
    const ry = this.y - 40;
    return hx < rx + 20 && hx + hw > rx && hy < ry + 80 && hy + hh > ry;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const drawY = this.y - camY;
    const lowFx = isLowFxMode();
    const fadeAlpha = this.stuck ? Math.max(0, this.stuckTimer / 0.36) : 1;

    if (!lowFx) {
      drawAdditiveGlow(ctx, this.x, drawY, 44, '#94a3b8', 0.4 * fadeAlpha);
    }

    ctx.save();
    ctx.globalAlpha = fadeAlpha;

    if (!this.stuck) {
      // Upward speed-wake streak
      ctx.fillStyle = 'rgba(226, 232, 240, 0.24)';
      ctx.beginPath();
      ctx.moveTo(this.x - 6, drawY - 40);
      ctx.lineTo(this.x, drawY - 105);
      ctx.lineTo(this.x + 6, drawY - 40);
      ctx.closePath();
      ctx.fill();
    } else {
      // Crisp floor impact shockwave ring where spear pierced the arena floor
      const impactProg = 1 - fadeAlpha;
      ctx.strokeStyle = `rgba(226, 232, 240, ${fadeAlpha * 0.9})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(this.x, drawY + 40, 12 + impactProg * 36, 4 + impactProg * 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Beveled metallic lance (left facet bright white, right facet cold slate)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(this.x, drawY + 40);
    ctx.lineTo(this.x - 10, drawY - 42);
    ctx.lineTo(this.x, drawY - 42);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(this.x, drawY + 40);
    ctx.lineTo(this.x, drawY - 42);
    ctx.lineTo(this.x + 10, drawY - 42);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(this.x, drawY + 40);
    ctx.lineTo(this.x - 10, drawY - 42);
    ctx.lineTo(this.x + 10, drawY - 42);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

export class AKVoidShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean = true;
  life: number = 1.65;

  constructor(x: number, y: number, angle: number, speed: number = 540) {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }

  update(dt: number) {
    this.life -= dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.life <= 0 || this.x < -80 || this.x > GAME_WIDTH + 80 || this.y < -80 || this.y > 980) {
      this.active = false;
    }
  }

  checkHit(hx: number, hy: number, hw: number, hh: number): boolean {
    const r = 11;
    return hx < this.x + r && hx + hw > this.x - r && hy < this.y + r && hy + hh > this.y - r;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const drawY = this.y - camY;
    const ang = Math.atan2(this.vy, this.vx);
    ctx.save();
    ctx.translate(this.x, drawY);
    ctx.rotate(ang);
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -7);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-3, -3.5);
    ctx.lineTo(-3, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export class AKBlackSphere {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  active: boolean = true;
  shouldBurst: boolean = false;
  life: number = 3.2;
  size: number = 40;
  private spin: number = 0;

  constructor(x: number, y: number, tx: number, ty: number) {
    this.x = x;
    this.y = y;
    this.targetX = tx;
    this.targetY = ty;

    const angle = Math.atan2(ty - y, tx - x);
    this.vx = Math.cos(angle) * 420;
    this.vy = Math.sin(angle) * 420;
  }

  update(dt: number, px: number, py: number) {
    this.life -= dt;
    this.spin += dt * 7.5;
    if (this.life <= 0) {
      this.active = false;
      this.shouldBurst = true;
      return;
    }

    const angle = Math.atan2(py - this.y, px - this.x);
    const desiredVx = Math.cos(angle) * 530;
    const desiredVy = Math.sin(angle) * 530;
    // Sharper steering so the orb genuinely threatens repositioning
    this.vx += (desiredVx - this.vx) * Math.min(1, dt * 3.1);
    this.vy += (desiredVy - this.vy) * Math.min(1, dt * 3.1);

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.x < 40 || this.x > GAME_WIDTH - 40 || this.y > 835) {
      this.active = false;
      this.shouldBurst = true;
    }
  }

  checkHit(hx: number, hy: number, hw: number, hh: number): boolean {
    const r = this.size * 0.88;
    return hx < this.x + r && hx + hw > this.x - r && hy < this.y + r && hy + hh > this.y - r;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const drawY = this.y - camY;
    const lowFx = isLowFxMode();
    const urgency = this.life < 0.75 ? Math.sin(this.life * 28) * 5 : 0;

    if (!lowFx) {
      drawAdditiveGlow(ctx, this.x, drawY, this.size * 2.35, '#f97316', 0.56);
    }

    ctx.save();
    // Swirling jagged void-infection tendrils
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 3;
    for (let t = 0; t < 6; t++) {
      const a = this.spin + (t * Math.PI * 2) / 6;
      const sx = this.x + Math.cos(a) * (this.size * 0.65);
      const sy = drawY + Math.sin(a) * (this.size * 0.65);
      const ex = this.x + Math.cos(a + 0.55) * (this.size * 1.48 + urgency);
      const ey = drawY + Math.sin(a + 0.55) * (this.size * 1.48 + urgency);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(
        this.x + Math.cos(a + 0.25) * (this.size * 1.2),
        drawY + Math.sin(a + 0.25) * (this.size * 1.2),
        ex,
        ey
      );
      ctx.stroke();
    }

    // Obsidian outer mass
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.size + urgency * 0.4, 0, Math.PI * 2);
    ctx.fill();

    // Blazing Infection inner core
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.size * 0.62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.size * 0.34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.size * 0.16, 0, Math.PI * 2);
    ctx.fill();

    // Crackling outer ring
    ctx.strokeStyle = this.life < 0.75 ? '#fef08a' : '#fb923c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.size + 4 + Math.sin(this.life * 14) * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
