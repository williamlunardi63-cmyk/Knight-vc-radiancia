import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { drawAdditiveGlow, drawLayeredBeam, getGlowSprite, getHorizontalGradientSprite, isLowFxMode } from '../graphics/GlowCache';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  alpha: number;
  shape?: 'circle' | 'line' | 'star' | 'feather' | 'void_tentacle';
}

export class BeamBurstRay {
  x: number;
  y: number;
  angle: number;
  length: number = 1800;
  state: 'telegraph' | 'firing' | 'finished' = 'telegraph';
  timer: number = 0;
  telegraphTime: number = 0.45;
  fireDuration: number = 0.25;
  beamWidth: number = 32;

  constructor(x: number, y: number, angle: number) {
    this.x = x;
    this.y = y;
    this.angle = angle;
  }

  update(dt: number): boolean {
    this.timer += dt;
    if (this.state === 'telegraph' && this.timer >= this.telegraphTime) {
      this.state = 'firing';
      this.timer = 0;
    } else if (this.state === 'firing' && this.timer >= this.fireDuration) {
      this.state = 'finished';
      return false;
    }
    return true;
  }

  checkCollision(px: number, py: number, pRadius: number = 20): boolean {
    if (this.state !== 'firing') return false;

    const dx = Math.cos(this.angle);
    const dy = Math.sin(this.angle);
    const vpx = px - this.x;
    const vpy = py - this.y;

    const proj = vpx * dx + vpy * dy;
    if (proj < 0 || proj > this.length) return false;

    const perpDist = Math.abs(vpx * -dy + vpy * dx);
    return perpDist < (this.beamWidth / 2 + pRadius);
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const startX = this.x;
    const startY = this.y - camY;
    const endX = startX + Math.cos(this.angle) * this.length;
    const endY = startY + Math.sin(this.angle) * this.length;
    const lowFx = isLowFxMode();

    ctx.save();
    if (this.state === 'telegraph') {
      const progress = this.timer / this.telegraphTime;
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.24 + progress * 0.45})`;
      ctx.lineWidth = 2 + progress * 3;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      if (!lowFx) {
        drawAdditiveGlow(ctx, startX, startY, 18 + progress * 16, '#fde047', 0.35 * progress);
      }
    } else if (this.state === 'firing') {
      const fireProgress = 1 - (this.timer / this.fireDuration);

      if (!lowFx) {
        drawLayeredBeam(
          ctx,
          startX,
          startY,
          endX,
          endY,
          this.beamWidth,
          '#f59e0b',
          '#fef08a',
          '#ffffff',
          fireProgress
        );
        drawAdditiveGlow(ctx, startX, startY, this.beamWidth * 1.4, '#fbbf24', fireProgress * 0.75);
      } else {
        ctx.strokeStyle = `rgba(255, 215, 0, ${0.4 * fireProgress})`;
        ctx.lineWidth = this.beamWidth * 1.6;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 235, 140, ${0.9 * fireProgress})`;
        ctx.lineWidth = this.beamWidth;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${1 * fireProgress})`;
        ctx.lineWidth = this.beamWidth * 0.4;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

export class RadialSword {
  x: number;
  y: number;
  angle: number;
  speed: number = 620;
  length: number = 55;
  width: number = 14;
  active: boolean = true;
  timer: number = 0;
  spawnDelay: number = 0;
  telegraphTime: number = 0.35;
  state: 'forming' | 'flying' = 'forming';

  constructor(x: number, y: number, angle: number, spawnDelay: number = 0) {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.spawnDelay = spawnDelay;
  }

  update(dt: number): boolean {
    this.timer += dt;
    if (this.timer < this.spawnDelay) return true;

    if (this.state === 'forming') {
      if (this.timer >= this.spawnDelay + this.telegraphTime) {
        this.state = 'flying';
      }
      return true;
    }

    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;

    if (this.x < -100 || this.x > GAME_WIDTH + 100 || this.y < -300 || this.y > GAME_HEIGHT + 300) {
      this.active = false;
      return false;
    }
    return true;
  }

  checkCollision(px: number, py: number, pRadius: number = 18): boolean {
    if (this.state !== 'flying' || !this.active) return false;
    const dist = Math.hypot(px - this.x, py - this.y);
    return dist < (this.length / 2 + pRadius);
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    if (this.timer < this.spawnDelay) return;
    const drawY = this.y - camY;
    const lowFx = isLowFxMode();

    if (!lowFx) {
      const alpha = this.state === 'forming'
        ? Math.min(1, (this.timer - this.spawnDelay) / this.telegraphTime) * 0.45
        : 0.55;
      drawAdditiveGlow(ctx, this.x, drawY, this.length * 0.72, '#facc15', alpha);
    }

    ctx.save();
    ctx.translate(this.x, drawY);
    ctx.rotate(this.angle);

    if (this.state === 'forming') {
      const scale = Math.min(1, (this.timer - this.spawnDelay) / this.telegraphTime);
      ctx.globalAlpha = scale * 0.85;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(this.length * scale, 0);
      ctx.lineTo(-this.length * 0.3 * scale, -this.width * scale);
      ctx.lineTo(-this.length * 0.5 * scale, 0);
      ctx.lineTo(-this.length * 0.3 * scale, this.width * scale);
      ctx.closePath();
      ctx.fill();
    } else {
      // Beveled upper facet (bright white)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(this.length * 0.62, 0);
      ctx.lineTo(-this.length * 0.4, -this.width * 0.62);
      ctx.lineTo(-this.length * 0.5, 0);
      ctx.closePath();
      ctx.fill();

      // Beveled lower facet (warm gold/amber)
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(this.length * 0.62, 0);
      ctx.lineTo(-this.length * 0.5, 0);
      ctx.lineTo(-this.length * 0.4, this.width * 0.62);
      ctx.closePath();
      ctx.fill();

      // Golden Edge Outline
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.length * 0.62, 0);
      ctx.lineTo(-this.length * 0.4, -this.width * 0.62);
      ctx.lineTo(-this.length * 0.5, 0);
      ctx.lineTo(-this.length * 0.4, this.width * 0.62);
      ctx.closePath();
      ctx.stroke();

      // Crisp inner spine glint
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-this.length * 0.44, 0);
      ctx.lineTo(this.length * 0.55, 0);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export class FallingSword {
  x: number;
  y: number;
  speed: number = 680;
  length: number = 55;
  width: number = 14;
  active: boolean = true;
  state: 'telegraph' | 'falling' = 'telegraph';
  timer: number = 0;
  telegraphDuration: number = 0.4;

  constructor(x: number, startY: number = -60, delay: number = 0) {
    this.x = x;
    this.y = startY;
    this.timer = -delay;
  }

  update(dt: number): boolean {
    this.timer += dt;
    if (this.timer < 0) return true;

    if (this.state === 'telegraph') {
      if (this.timer >= this.telegraphDuration) {
        this.state = 'falling';
      }
      return true;
    }

    this.y += this.speed * dt;
    if (this.y > GAME_HEIGHT + 100) {
      this.active = false;
      return false;
    }
    return true;
  }

  checkCollision(px: number, py: number, pRadius: number = 18): boolean {
    if (this.state !== 'falling' || !this.active) return false;
    const dist = Math.hypot(px - this.x, py - this.y);
    return dist < (this.length / 2 + pRadius);
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    if (this.timer < 0) return;
    const drawY = this.y - camY;
    const lowFx = isLowFxMode();

    ctx.save();
    if (this.state === 'telegraph') {
      const progress = this.timer / this.telegraphDuration;
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.3 + progress * 0.45})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(this.x, 0);
      ctx.lineTo(this.x, GAME_HEIGHT);
      ctx.stroke();

      if (!lowFx) {
        drawAdditiveGlow(ctx, this.x, 25, 24 * progress + 8, '#eab308', 0.6 * progress);
      }

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(this.x, 25, 6 * progress, 0, Math.PI * 2);
      ctx.fill();
    } else {
      if (!lowFx) {
        drawAdditiveGlow(ctx, this.x, drawY, this.length * 0.65, '#facc15', 0.5);
      }

      ctx.translate(this.x, drawY);
      ctx.rotate(Math.PI / 2);

      // Beveled 2-tone blade
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(this.length * 0.6, 0);
      ctx.lineTo(-this.length * 0.4, -this.width * 0.6);
      ctx.lineTo(-this.length * 0.5, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(this.length * 0.6, 0);
      ctx.lineTo(-this.length * 0.5, 0);
      ctx.lineTo(-this.length * 0.4, this.width * 0.6);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.length * 0.6, 0);
      ctx.lineTo(-this.length * 0.4, -this.width * 0.6);
      ctx.lineTo(-this.length * 0.5, 0);
      ctx.lineTo(-this.length * 0.4, this.width * 0.6);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }
}

export class SwordWallEntity {
  x: number;
  direction: 'left' | 'right';
  speed: number = 550;
  gapY: number;
  gapHeight: number = 170;
  active: boolean = true;
  swordsCount: number = 14;

  constructor(direction: 'left' | 'right', gapY: number, speed: number = 550) {
    this.direction = direction;
    this.x = direction === 'left' ? -80 : GAME_WIDTH + 80;
    this.gapY = gapY;
    this.speed = speed;
  }

  update(dt: number): boolean {
    if (this.direction === 'left') {
      this.x += this.speed * dt;
      if (this.x > GAME_WIDTH + 150) {
        this.active = false;
        return false;
      }
    } else {
      this.x -= this.speed * dt;
      if (this.x < -150) {
        this.active = false;
        return false;
      }
    }
    return true;
  }

  checkCollision(px: number, py: number, pRadius: number = 18, isInvulnerable: boolean = false): boolean {
    if (!this.active) return false;
    if (isInvulnerable) return false;
    if (Math.abs(px - this.x) < (25 + pRadius)) {
      if (py >= this.gapY - this.gapHeight / 2 && py <= this.gapY + this.gapHeight / 2) {
        return false;
      }
      return true;
    }
    return false;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const spacing = GAME_HEIGHT / this.swordsCount;
    const angle = this.direction === 'left' ? 0 : Math.PI;
    const lowFx = isLowFxMode();

    ctx.save();
    for (let i = 0; i <= this.swordsCount; i++) {
      const sy = i * spacing;
      if (sy >= this.gapY - this.gapHeight / 2 && sy <= this.gapY + this.gapHeight / 2) {
        continue;
      }
      const drawY = sy - camY;

      if (!lowFx) {
        drawAdditiveGlow(ctx, this.x, drawY, 32, '#facc15', 0.42);
      }

      ctx.save();
      ctx.translate(this.x, drawY);
      ctx.rotate(angle);

      // Beveled 2-tone crystal sword
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(35, 0);
      ctx.lineTo(-25, -8);
      ctx.lineTo(-30, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(35, 0);
      ctx.lineTo(-30, 0);
      ctx.lineTo(-25, 8);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(35, 0);
      ctx.lineTo(-25, -8);
      ctx.lineTo(-30, 0);
      ctx.lineTo(-25, 8);
      ctx.closePath();
      ctx.stroke();

      ctx.restore();
    }
    ctx.restore();
  }
}

export class WallOfLightEntity {
  x: number;
  direction: 'left' | 'right';
  speed: number = 420;
  width: number = 70;
  active: boolean = true;
  particles: { xOffset: number; y: number; speed: number; size: number }[] = [];

  constructor(direction: 'left' | 'right', speed: number = 420) {
    this.direction = direction;
    this.x = direction === 'left' ? -100 : GAME_WIDTH + 100;
    this.speed = speed;
    for (let i = 0; i < 35; i++) {
      this.particles.push({
        xOffset: (Math.random() - 0.5) * (this.width * 0.8),
        y: Math.random() * GAME_HEIGHT,
        speed: 150 + Math.random() * 200,
        size: 3 + Math.random() * 5
      });
    }
  }

  update(dt: number): boolean {
    if (this.direction === 'left') {
      this.x += this.speed * dt;
      if (this.x > GAME_WIDTH + 200) {
        this.active = false;
        return false;
      }
    } else {
      this.x -= this.speed * dt;
      if (this.x < -200) {
        this.active = false;
        return false;
      }
    }

    this.particles.forEach(p => {
      p.y -= p.speed * dt;
      if (p.y < 0) p.y = GAME_HEIGHT;
    });

    return true;
  }

  checkCollision(px: number, py: number, isDashingWithInvuln: boolean = false): boolean {
    if (!this.active) return false;
    if (isDashingWithInvuln) return false;

    return Math.abs(px - this.x) < this.width / 2 + 16;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const lowFx = isLowFxMode();
    ctx.save();
    const wallSprite = getHorizontalGradientSprite('rad_wall_of_light', [
      [0, 'rgba(254, 240, 138, 0)'],
      [0.28, 'rgba(253, 224, 71, 0.45)'],
      [0.5, 'rgba(255, 255, 255, 0.95)'],
      [0.72, 'rgba(253, 224, 71, 0.45)'],
      [1, 'rgba(254, 240, 138, 0)']
    ], 128);
    if (wallSprite) {
      ctx.drawImage(wallSprite, this.x - this.width, -100 - camY, this.width * 2, GAME_HEIGHT + 400);
    } else {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.7)';
      ctx.fillRect(this.x - this.width * 0.5, -100 - camY, this.width, GAME_HEIGHT + 400);
    }

    if (!lowFx) {
      drawAdditiveGlow(ctx, this.x, GAME_HEIGHT * 0.5 - camY, this.width * 1.9, '#fde047', 0.35);
    }

    // Deterministic rising light particles (no random flicker per frame)
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const px = this.x + p.xOffset;
      const py = p.y - camY;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export class HomingOrb {
  x: number;
  y: number;
  vx: number = 0;
  vy: number = 0;
  speed: number = 400;
  maxTurnRate: number = 4.4;
  radius: number = 18;
  life: number = 0;
  maxLife: number = 7.5;
  active: boolean = true;
  trail: { x: number; y: number; alpha: number }[] = [];

  state: 'forming' | 'chasing' = 'forming';
  formingDuration: number = 0.62;
  formingTimer: number = 0.62;

  constructor(x: number, y: number, initialAngle: number, speed: number = 400) {
    this.x = x;
    this.y = y;
    this.speed = speed;
    this.vx = Math.cos(initialAngle) * speed;
    this.vy = Math.sin(initialAngle) * speed;
  }

  update(dt: number, targetX: number, targetY: number, platforms: { x: number; y: number; w: number; h: number }[] = []): boolean {
    this.life += dt;
    if (this.life >= this.maxLife) {
      this.active = false;
      return false;
    }

    if (this.state === 'forming') {
      this.formingTimer -= dt;
      if (this.formingTimer <= 0) {
        this.state = 'chasing';
        const aimAngle = Math.atan2(targetY - this.y, targetX - this.x);
        this.vx = Math.cos(aimAngle) * this.speed;
        this.vy = Math.sin(aimAngle) * this.speed;
      }
      return true;
    }

    const currentAngle = Math.atan2(this.vy, this.vx);
    const targetAngle = Math.atan2(targetY - this.y, targetX - this.x);
    let angleDiff = targetAngle - currentAngle;

    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    const turn = Math.max(-this.maxTurnRate * dt, Math.min(this.maxTurnRate * dt, angleDiff));
    const newAngle = currentAngle + turn;

    const rampedSpeed = Math.min(this.speed * 1.28, this.speed + (this.life - this.formingDuration) * 32);
    this.vx = Math.cos(newAngle) * rampedSpeed;
    this.vy = Math.sin(newAngle) * rampedSpeed;

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.trail.unshift({ x: this.x, y: this.y, alpha: 1 });
    if (this.trail.length > 12) this.trail.pop();
    this.trail.forEach(t => t.alpha -= dt * 3.5);

    for (const plat of platforms) {
      if (this.x >= plat.x && this.x <= plat.x + plat.w &&
          this.y >= plat.y && this.y <= plat.y + plat.h) {
        this.active = false;
        return false;
      }
    }

    if (this.x < -150 || this.x > GAME_WIDTH + 150 || this.y < -300 || this.y > GAME_HEIGHT + 300) {
      this.active = false;
      return false;
    }

    return true;
  }

  checkCollision(px: number, py: number, pRadius: number = 18): boolean {
    if (!this.active || this.state === 'forming') return false;
    return Math.hypot(px - this.x, py - this.y) < (this.radius + pRadius);
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const drawY = this.y - camY;
    const lowFx = isLowFxMode();

    if (this.state === 'forming') {
      ctx.save();
      const progress = Math.max(0, Math.min(1, 1 - this.formingTimer / this.formingDuration));
      ctx.globalAlpha = Math.min(1, 0.35 + progress * 0.65);

      // Shrinking golden spawn telegraph ring so player ALWAYS sees where the orb is forming
      const outerR = this.radius * (3.2 - progress * 2.0);
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.45 + progress * 0.5})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(this.x, drawY, Math.max(4, outerR), 0, Math.PI * 2);
      ctx.stroke();

      // Thin warning crosshair lines
      ctx.strokeStyle = `rgba(255, 255, 255, ${progress * 0.7})`;
      ctx.lineWidth = 1.4;
      const crossR = outerR * 0.65;
      ctx.beginPath();
      ctx.moveTo(this.x - crossR, drawY);
      ctx.lineTo(this.x + crossR, drawY);
      ctx.moveTo(this.x, drawY - crossR);
      ctx.lineTo(this.x, drawY + crossR);
      ctx.stroke();

      if (!lowFx) {
        drawAdditiveGlow(ctx, this.x, drawY, this.radius * 2.0 * progress, '#eab308', 0.45 * progress);
      }

      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      const r = this.radius * progress + Math.sin(this.life * 32) * 2.8;
      ctx.arc(this.x, drawY, Math.max(2, r), 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(this.x, drawY, Math.max(1, this.radius * progress * 0.5), 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      return;
    }

    ctx.save();
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      if (t.alpha <= 0) continue;
      ctx.fillStyle = `rgba(253, 224, 71, ${t.alpha * 0.4})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y - camY, this.radius * (1 - i / this.trail.length), 0, Math.PI * 2);
      ctx.fill();
    }

    if (!lowFx) {
      drawAdditiveGlow(ctx, this.x, drawY, this.radius * 2.2, '#facc15', 0.55);
    }

    const orbSprite = getGlowSprite('#eab308', this.radius);
    if (orbSprite) {
      ctx.drawImage(orbSprite, this.x - this.radius, drawY - this.radius, this.radius * 2, this.radius * 2);
    } else {
      ctx.fillStyle = 'rgba(234, 179, 8, 0.55)';
      ctx.beginPath();
      ctx.arc(this.x, drawY, this.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.radius * 0.62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.radius * 0.34, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

export class BigBeamLaser {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  angle: number = 0;
  state: 'aiming' | 'charging' | 'firing' | 'finished' = 'aiming';
  timer: number = 0;
  aimDuration: number = 0.8;
  chargeDuration: number = 0.4;
  fireDuration: number = 0.45;
  beamWidth: number = 120;
  length: number = 3000;

  constructor(startX: number, startY: number, targetX: number, targetY: number, pvx: number = 0, pvy: number = 0) {
    this.x = startX;
    this.y = startY;
    const leadTime = 0.6;
    const predictedX = targetX + pvx * leadTime;
    const predictedY = targetY + pvy * leadTime * 0.5;
    this.targetX = predictedX;
    this.targetY = predictedY;
    this.angle = Math.atan2(this.targetY - this.y, this.targetX - this.x);
  }

  update(dt: number, currentPx: number, currentPy: number): boolean {
    this.timer += dt;
    if (this.state === 'aiming') {
      const targetAngle = Math.atan2(currentPy - this.y, currentPx - this.x);
      let diff = targetAngle - this.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.angle += diff * Math.min(1, dt * 4);

      if (this.timer >= this.aimDuration) {
        this.state = 'charging';
        this.timer = 0;
      }
    } else if (this.state === 'charging') {
      if (this.timer >= this.chargeDuration) {
        this.state = 'firing';
        this.timer = 0;
      }
    } else if (this.state === 'firing') {
      if (this.timer >= this.fireDuration) {
        this.state = 'finished';
        return false;
      }
    }
    return true;
  }

  checkCollision(px: number, py: number, pRadius: number = 20): boolean {
    if (this.state !== 'firing') return false;
    const dx = Math.cos(this.angle);
    const dy = Math.sin(this.angle);
    const vpx = px - this.x;
    const vpy = py - this.y;
    const proj = vpx * dx + vpy * dy;
    if (proj < 0 || proj > this.length) return false;
    const perpDist = Math.abs(vpx * -dy + vpy * dx);
    return perpDist < (this.beamWidth / 2 + pRadius);
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const startX = this.x;
    const startY = this.y - camY;
    const endX = startX + Math.cos(this.angle) * this.length;
    const endY = startY + Math.sin(this.angle) * this.length;
    const lowFx = isLowFxMode();

    ctx.save();
    if (this.state === 'aiming') {
      const prog = this.timer / this.aimDuration;
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.18 + prog * 0.36})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    } else if (this.state === 'charging') {
      const prog = this.timer / this.chargeDuration;
      if (!lowFx) {
        drawAdditiveGlow(ctx, startX, startY, 36 + prog * 48, '#facc15', 0.4 + prog * 0.45);
      }
      ctx.strokeStyle = `rgba(255, 235, 140, ${0.65 + prog * 0.35})`;
      ctx.lineWidth = 4 + prog * 16;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    } else if (this.state === 'firing') {
      const fireProg = 1 - (this.timer / this.fireDuration);

      if (!lowFx) {
        drawLayeredBeam(
          ctx,
          startX,
          startY,
          endX,
          endY,
          this.beamWidth,
          '#eab308',
          '#fef08a',
          '#ffffff',
          fireProg
        );
        drawAdditiveGlow(ctx, startX, startY, this.beamWidth * 1.3, '#fef08a', fireProg * 0.85);
      } else {
        ctx.strokeStyle = `rgba(234, 179, 8, ${0.5 * fireProg})`;
        ctx.lineWidth = this.beamWidth * 1.5;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.strokeStyle = `rgba(254, 240, 138, ${0.9 * fireProg})`;
        ctx.lineWidth = this.beamWidth;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${1.0 * fireProg})`;
        ctx.lineWidth = this.beamWidth * 0.4;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
