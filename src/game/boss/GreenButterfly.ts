import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { AudioManager } from '../../audio/AudioManager';
import type { Player } from '../engine';

export class GreenButterfly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number = 14;
  active: boolean = true;
  timer: number = 0;
  wingAngle: number = 0;
  color: string = '#4ade80'; // Emerald Lifeblood Green

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.vx = (Math.random() - 0.5) * 80;
    this.vy = -30 - Math.random() * 40;
    this.wingAngle = Math.random() * Math.PI * 2;
  }

  update(dt: number): boolean {
    if (!this.active) return false;
    this.timer += dt;
    this.wingAngle += dt * 12;

    // Fluttery sine motion
    this.vx += Math.sin(this.timer * 3) * 40 * dt;
    this.vy += Math.cos(this.timer * 2) * 30 * dt;

    // Dampen speed
    this.vx *= 0.98;
    this.vy *= 0.98;

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Keep within bounds
    if (this.x < 100) { this.x = 100; this.vx *= -1; }
    if (this.x > GAME_WIDTH - 100) { this.x = GAME_WIDTH - 100; this.vx *= -1; }
    if (this.y < 120) { this.y = 120; this.vy *= -1; }
    if (this.y > 680) { this.y = 680; this.vy *= -1; }

    return true;
  }

  checkNailHit(hitbox: { x: number; y: number; w: number; h: number }, player: Player): boolean {
    if (!this.active) return false;
    const butterflyBox = {
      x: this.x - this.radius,
      y: this.y - this.radius,
      w: this.radius * 2,
      h: this.radius * 2
    };

    const overlap = 
      hitbox.x < butterflyBox.x + butterflyBox.w &&
      hitbox.x + hitbox.w > butterflyBox.x &&
      hitbox.y < butterflyBox.y + butterflyBox.h &&
      hitbox.y + hitbox.h > butterflyBox.y;

    if (overlap) {
      this.active = false;
      // Heal player +1 mask (base health or lifeblood)
      if (player.health < player.maxHealth) {
        player.health = Math.min(player.maxHealth, player.health + 1);
      } else {
        player.lifeblood = Math.min(5, player.lifeblood + 1);
      }
      AudioManager.playHealComplete();
      return true;
    }
    return false;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    if (!this.active) return;
    const drawX = this.x;
    const drawY = this.y - camY;
    const wingFlap = Math.sin(this.wingAngle) * 0.8;

    ctx.save();
    ctx.translate(drawX, drawY);

    // Glowing green aura
    const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
    aura.addColorStop(0, '#86efac');
    aura.addColorStop(0.5, 'rgba(74, 222, 128, 0.6)');
    aura.addColorStop(1, 'rgba(74, 222, 128, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();

    // Wings
    ctx.fillStyle = '#bbf7d0';
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 1.5;

    // Left Wing
    ctx.save();
    ctx.scale(wingFlap, 1);
    ctx.beginPath();
    ctx.ellipse(-8, -4, 10, 6, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Right Wing
    ctx.save();
    ctx.scale(-wingFlap, 1);
    ctx.beginPath();
    ctx.ellipse(-8, -4, 10, 6, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Body
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(0, 0, 2, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
