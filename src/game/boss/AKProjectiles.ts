import { GAME_WIDTH, GAME_HEIGHT } from '../constants';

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
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowColor = '#475569';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y - camY);
    ctx.lineTo(this.x - this.facing * 30, this.y - camY);
    ctx.lineTo(this.x, this.y - camY - this.size);
    ctx.lineTo(this.x + this.facing * 20, this.y - camY);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

export class AKSpearRain {
  x: number;
  y: number;
  vy: number;
  active: boolean = true;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.vy = 1200;
  }

  update(dt: number) {
    this.y += this.vy * dt;
    if (this.y > 620) {
      this.active = false;
    }
  }

  checkHit(hx: number, hy: number, hw: number, hh: number): boolean {
    const rx = this.x - 10;
    const ry = this.y - 40;
    return hx < rx + 20 && hx + hw > rx && hy < ry + 80 && hy + hh > ry;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    ctx.save();
    ctx.fillStyle = '#f8fafc';
    ctx.shadowColor = '#94a3b8';
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y - camY + 40);
    ctx.lineTo(this.x - 10, this.y - camY - 40);
    ctx.lineTo(this.x + 10, this.y - camY - 40);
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
  life: number = 4.0;
  size: number = 35;

  constructor(x: number, y: number, tx: number, ty: number) {
    this.x = x;
    this.y = y;
    this.targetX = tx;
    this.targetY = ty;
    
    const angle = Math.atan2(ty - y, tx - x);
    this.vx = Math.cos(angle) * 300;
    this.vy = Math.sin(angle) * 300;
  }

  update(dt: number, px: number, py: number) {
    this.life -= dt;
    if (this.life <= 0) this.active = false;

    // Homing logic
    const angle = Math.atan2(py - this.y, px - this.x);
    this.vx += Math.cos(angle) * 400 * dt;
    this.vy += Math.sin(angle) * 400 * dt;

    // Speed limit
    const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    if (speed > 450) {
      this.vx = (this.vx / speed) * 450;
      this.vy = (this.vy / speed) * 450;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  checkHit(hx: number, hy: number, hw: number, hh: number): boolean {
    const rx = this.x - this.size;
    const ry = this.y - this.size;
    return hx < rx + this.size*2 && hx + hw > rx && hy < ry + this.size*2 && hy + hh > ry;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    ctx.save();
    ctx.fillStyle = '#020617';
    ctx.shadowColor = '#64748b';
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(this.x, this.y - camY, this.size, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(this.x, this.y - camY, this.size + Math.sin(this.life * 10) * 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
