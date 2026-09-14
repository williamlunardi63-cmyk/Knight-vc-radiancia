import { GAME_WIDTH, GAME_HEIGHT } from '../constants';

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
    
    // Distance from point to line segment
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

    ctx.save();
    if (this.state === 'telegraph') {
      const progress = this.timer / this.telegraphTime;
      ctx.strokeStyle = `rgba(255, 240, 180, ${0.3 + progress * 0.5})`;
      ctx.lineWidth = 2 + progress * 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    } else if (this.state === 'firing') {
      const fireProgress = 1 - (this.timer / this.fireDuration);
      
      // Outer intense glow
      ctx.strokeStyle = `rgba(255, 215, 0, ${0.4 * fireProgress})`;
      ctx.lineWidth = this.beamWidth * 1.6;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // Main Golden Beam
      ctx.strokeStyle = `rgba(255, 235, 140, ${0.9 * fireProgress})`;
      ctx.lineWidth = this.beamWidth;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // Inner White Core
      ctx.strokeStyle = `rgba(255, 255, 255, ${1 * fireProgress})`;
      ctx.lineWidth = this.beamWidth * 0.4;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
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

    ctx.save();
    ctx.translate(this.x, drawY);
    ctx.rotate(this.angle);

    if (this.state === 'forming') {
      const scale = Math.min(1, (this.timer - this.spawnDelay) / this.telegraphTime);
      ctx.globalAlpha = scale * 0.8;
      ctx.fillStyle = '#fef08a';
      ctx.shadowColor = '#eab308';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(this.length * scale, 0);
      ctx.lineTo(-this.length * 0.3 * scale, -this.width * scale);
      ctx.lineTo(-this.length * 0.5 * scale, 0);
      ctx.lineTo(-this.length * 0.3 * scale, this.width * scale);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 15;
      
      // Sword Blade
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(this.length * 0.6, 0);
      ctx.lineTo(-this.length * 0.4, -this.width * 0.6);
      ctx.lineTo(-this.length * 0.5, 0);
      ctx.lineTo(-this.length * 0.4, this.width * 0.6);
      ctx.closePath();
      ctx.fill();

      // Golden Edge Glow
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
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

    ctx.save();
    if (this.state === 'telegraph') {
      const progress = this.timer / this.telegraphDuration;
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.4 + progress * 0.5})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(this.x, 0);
      ctx.lineTo(this.x, GAME_HEIGHT);
      ctx.stroke();

      // Top glowing indicator
      ctx.fillStyle = '#fef08a';
      ctx.shadowColor = '#eab308';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(this.x, 25, 6 * progress, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.translate(this.x, drawY);
      ctx.rotate(Math.PI / 2);
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 14;

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(this.length * 0.6, 0);
      ctx.lineTo(-this.length * 0.4, -this.width * 0.6);
      ctx.lineTo(-this.length * 0.5, 0);
      ctx.lineTo(-this.length * 0.4, this.width * 0.6);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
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
    // Check if player is near this x coordinate
    if (Math.abs(px - this.x) < (25 + pRadius)) {
      // If player is inside the gap window, safe!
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

    ctx.save();
    for (let i = 0; i <= this.swordsCount; i++) {
      const sy = i * spacing;
      // Skip if inside gap
      if (sy >= this.gapY - this.gapHeight / 2 && sy <= this.gapY + this.gapHeight / 2) {
        continue;
      }

      ctx.save();
      ctx.translate(this.x, sy - camY);
      ctx.rotate(angle);
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 12;

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(35, 0);
      ctx.lineTo(-25, -8);
      ctx.lineTo(-30, 0);
      ctx.lineTo(-25, 8);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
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
  particles: { y: number; speed: number; size: number }[] = [];

  constructor(direction: 'left' | 'right', speed: number = 420) {
    this.direction = direction;
    this.x = direction === 'left' ? -100 : GAME_WIDTH + 100;
    this.speed = speed;
    for (let i = 0; i < 35; i++) {
      this.particles.push({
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
    // Player can bypass with Shade Cloak / Invulnerable dash
    if (isDashingWithInvuln) return false;

    return Math.abs(px - this.x) < this.width / 2 + 16;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    ctx.save();
    const grad = ctx.createLinearGradient(
      this.x - this.width, 0,
      this.x + this.width, 0
    );
    grad.addColorStop(0, 'rgba(254, 240, 138, 0)');
    grad.addColorStop(0.3, 'rgba(253, 224, 71, 0.45)');
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(0.7, 'rgba(253, 224, 71, 0.45)');
    grad.addColorStop(1, 'rgba(254, 240, 138, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(this.x - this.width, -100 - camY, this.width * 2, GAME_HEIGHT + 400);

    // Light Pillar particles
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 10;
    this.particles.forEach(p => {
      const px = this.x + (Math.random() - 0.5) * (this.width * 0.8);
      ctx.beginPath();
      ctx.arc(px, p.y - camY, p.size, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }
}

export class HomingOrb {
  x: number;
  y: number;
  vx: number = 0;
  vy: number = 0;
  speed: number = 380;
  maxTurnRate: number = 3.2; // Rad/s limit for organic curving
  radius: number = 18;
  life: number = 0;
  maxLife: number = 8.0;
  active: boolean = true;
  trail: { x: number; y: number; alpha: number }[] = [];

  state: 'forming' | 'chasing' = 'forming';
  formingTimer: number = 0.8;

  constructor(x: number, y: number, initialAngle: number, speed: number = 380) {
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
      }
      return true; // Don't move while forming
    }

    // Steering toward target
    const currentAngle = Math.atan2(this.vy, this.vx);
    const targetAngle = Math.atan2(targetY - this.y, targetX - this.x);
    let angleDiff = targetAngle - currentAngle;

    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    const turn = Math.max(-this.maxTurnRate * dt, Math.min(this.maxTurnRate * dt, angleDiff));
    const newAngle = currentAngle + turn;

    this.vx = Math.cos(newAngle) * this.speed;
    this.vy = Math.sin(newAngle) * this.speed;

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Trail
    this.trail.unshift({ x: this.x, y: this.y, alpha: 1 });
    if (this.trail.length > 12) this.trail.pop();
    this.trail.forEach(t => t.alpha -= dt * 3.5);

    // Collision with platforms destroys orb!
    for (const plat of platforms) {
      if (this.x >= plat.x && this.x <= plat.x + plat.w &&
          this.y >= plat.y && this.y <= plat.y + plat.h) {
        this.active = false;
        return false;
      }
    }

    // Out of bounds safety
    if (this.x < -150 || this.x > GAME_WIDTH + 150 || this.y < -300 || this.y > GAME_HEIGHT + 300) {
      this.active = false;
      return false;
    }

    return true;
  }

  checkCollision(px: number, py: number, pRadius: number = 18): boolean {
    if (!this.active) return false;
    return Math.hypot(px - this.x, py - this.y) < (this.radius + pRadius);
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    if (this.state === 'forming') {
      ctx.save();
      const drawY = this.y - camY;
      const progress = Math.max(0, 1 - this.formingTimer / 0.8);
      ctx.globalAlpha = Math.min(1, progress * 1.2);
      
      // "Smoke" / forming particle effect
      ctx.fillStyle = '#facc15';
      ctx.shadowColor = '#eab308';
      ctx.shadowBlur = 10 * progress;
      ctx.beginPath();
      // Jitter radius for smoke effect
      const r = this.radius * progress + (Math.random() * 8);
      ctx.arc(this.x, drawY, r, 0, Math.PI * 2);
      ctx.fill();
      
      // Inner darker core forming
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(this.x, drawY, this.radius * progress * 0.5, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.restore();
      return;
    }

    ctx.save();
    // Trail
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      if (t.alpha <= 0) continue;
      ctx.fillStyle = `rgba(253, 224, 71, ${t.alpha * 0.4})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y - camY, this.radius * (1 - i / this.trail.length), 0, Math.PI * 2);
      ctx.fill();
    }

    // Orb Body
    const drawY = this.y - camY;
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 18;

    const grad = ctx.createRadialGradient(
      this.x, drawY, 2,
      this.x, drawY, this.radius
    );
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.4, '#fef08a');
    grad.addColorStop(0.8, '#eab308');
    grad.addColorStop(1, 'rgba(202, 138, 4, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.radius, 0, Math.PI * 2);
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
    // Predictive aiming calculation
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
      // Smoothly track towards player while aiming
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

    ctx.save();
    if (this.state === 'aiming') {
      const prog = this.timer / this.aimDuration;
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.2 + prog * 0.4})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    } else if (this.state === 'charging') {
      const prog = this.timer / this.chargeDuration;
      ctx.strokeStyle = `rgba(255, 235, 140, ${0.6 + prog * 0.4})`;
      ctx.lineWidth = 4 + prog * 16;
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    } else if (this.state === 'firing') {
      const fireProg = 1 - (this.timer / this.fireDuration);

      // Huge aura
      ctx.strokeStyle = `rgba(234, 179, 8, ${0.5 * fireProg})`;
      ctx.lineWidth = this.beamWidth * 1.5;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // Main Beam
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.9 * fireProg})`;
      ctx.lineWidth = this.beamWidth;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // White Hot Core
      ctx.strokeStyle = `rgba(255, 255, 255, ${1.0 * fireProg})`;
      ctx.lineWidth = this.beamWidth * 0.4;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    }
    ctx.restore();
  }
}
