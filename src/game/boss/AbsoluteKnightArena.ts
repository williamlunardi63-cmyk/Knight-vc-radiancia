import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { Particle } from '../engine';
import { drawAdditiveGlow, drawGroundMist, getHorizontalGradientSprite, getVerticalGradientSprite, isLowFxMode } from '../graphics/GlowCache';

export class AbsoluteKnightArena {
  private spikeFloorProgression: number = 0;
  private spikeZone: 'left' | 'right' | 'none' = 'none';
  private spikesActive: boolean = false;
  private backgroundParticles: Particle[] = [];
  private elapsedTime: number = 0;

  constructor() {
    for (let i = 0; i < 30; i++) {
      this.backgroundParticles.push(new Particle(
        Math.random() * GAME_WIDTH,
        Math.random() * GAME_HEIGHT,
        (Math.random() - 0.5) * 20,
        Math.random() * -50,
        '#cbd5e1',
        Math.random() * 2 + 1,
        Math.random() * 2 + 1,
        Math.random() * 2 + 1,
        'circle'
      ));
    }
  }

  update(dt: number) {
    this.elapsedTime += dt;

    if (this.spikeZone !== 'none') {
      if (this.spikeFloorProgression < 1) {
        this.spikeFloorProgression += dt * 3;
        if (this.spikeFloorProgression >= 1) {
          this.spikeFloorProgression = 1;
          this.spikesActive = true;
          setTimeout(() => {
            this.spikeZone = 'none';
            this.spikesActive = false;
            this.spikeFloorProgression = 0;
          }, 3000);
        }
      }
    }

    for (const p of this.backgroundParticles) {
      p.update(dt);
      if (p.life <= 0) {
        p.x = Math.random() * GAME_WIDTH;
        p.y = GAME_HEIGHT + 20;
        p.life = p.maxLife = Math.random() * 2 + 1;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const lowFx = isLowFxMode();
    ctx.save();

    // Deep Hall of Gods Indigo-Slate Gradient (cached strip)
    const bgSprite = getVerticalGradientSprite('ak_arena_bg', [
      [0, '#020617'],
      [0.4, '#090d1f'],
      [0.8, '#131c31'],
      [1, '#080c18']
    ]);
    if (bgSprite) {
      ctx.drawImage(bgSprite, 0, -camY, GAME_WIDTH, GAME_HEIGHT + camY);
    } else {
      ctx.fillStyle = '#090d1f';
      ctx.fillRect(0, -camY, GAME_WIDTH, GAME_HEIGHT + camY);
    }

    const pillarSprite = getHorizontalGradientSprite('ak_pillar', [
      [0, 'rgba(9, 13, 31, 0.7)'],
      [0.5, 'rgba(30, 41, 59, 0.55)'],
      [1, 'rgba(9, 13, 31, 0.7)']
    ], 36);

    // Fluted Hall of Gods gothic pillars with base plinths & stepped capitals
    for (let i = 0; i < 7; i++) {
      const px = 80 + i * 190;
      if (pillarSprite) {
        ctx.drawImage(pillarSprite, px - 16, -camY, 32, GAME_HEIGHT);
      } else {
        ctx.fillStyle = 'rgba(20, 29, 47, 0.65)';
        ctx.fillRect(px - 16, -camY, 32, GAME_HEIGHT);
      }

      // Vertical fluting grooves
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1.5;
      for (const offset of [-8, 0, 8]) {
        ctx.beginPath();
        ctx.moveTo(px + offset, -camY + 150);
        ctx.lineTo(px + offset, GAME_HEIGHT - 55 - camY);
        ctx.stroke();
      }

      // Stepped Capital Crown
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath();
      ctx.moveTo(px - 28, 105 - camY);
      ctx.lineTo(px + 28, 105 - camY);
      ctx.lineTo(px + 18, 145 - camY);
      ctx.lineTo(px - 18, 145 - camY);
      ctx.closePath();
      ctx.fill();

      // Base Plinth
      ctx.fillRect(px - 26, GAME_HEIGHT - 78 - camY, 52, 28);
    }

    // Multi-ring Hallownest Seal Emblem + subtle silver/violet halo
    const centerX = GAME_WIDTH / 2;
    const centerY = 200 - camY;
    if (!lowFx) {
      drawAdditiveGlow(ctx, centerX, centerY, 170, '#94a3b8', 0.16);
    }

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(centerX, centerY, 120, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(centerX, centerY, 92, 0, Math.PI * 2);
    ctx.stroke();

    // Cross-arch seal spokes
    for (let a = 0; a < 8; a++) {
      const ang = (a * Math.PI) / 4 + this.elapsedTime * 0.05;
      ctx.beginPath();
      ctx.moveTo(centerX + Math.cos(ang) * 92, centerY + Math.sin(ang) * 92);
      ctx.lineTo(centerX + Math.cos(ang) * 120, centerY + Math.sin(ang) * 120);
      ctx.stroke();
    }

    // Cosmic silver dust motes
    for (const p of this.backgroundParticles) {
      ctx.globalAlpha = (p.life / p.maxLife) * 0.6;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y - camY, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Drifting cold slate ground mist
    drawGroundMist(ctx, this.elapsedTime, camY, GAME_HEIGHT - 50, '#475569', 0.22);

    // Main Platform (Beveled Obsidian / Silver masonry)
    const platY = GAME_HEIGHT - 50 - camY;

    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(0, platY + 10, GAME_WIDTH, 50);

    const platSprite = getVerticalGradientSprite('ak_arena_plat', [
      [0, '#94a3b8'],
      [0.18, '#475569'],
      [0.55, '#1e293b'],
      [1, '#0f172a']
    ]);
    if (platSprite) {
      ctx.drawImage(platSprite, 0, platY, GAME_WIDTH, 60);
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, platY, GAME_WIDTH, 60);
    }

    // Obsidian masonry joints
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.65)';
    ctx.lineWidth = 2;
    for (let sx = 40; sx < GAME_WIDTH; sx += 80) {
      ctx.beginPath();
      ctx.moveTo(sx, platY + 5);
      ctx.lineTo(sx, platY + 60);
      ctx.stroke();
    }

    // Specular silver rim
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, platY);
    ctx.lineTo(GAME_WIDTH, platY);
    ctx.stroke();

    if (this.spikeZone !== 'none' || this.spikeFloorProgression > 0) {
      this.drawSpikes(ctx, platY);
    }

    ctx.restore();
  }

  private drawSpikes(ctx: CanvasRenderingContext2D, platY: number) {
    const startX = this.spikeZone === 'left' ? 100 : GAME_WIDTH / 2 + 50;
    const endX = this.spikeZone === 'left' ? GAME_WIDTH / 2 - 50 : GAME_WIDTH - 100;
    const spikeHeight = 60 * this.spikeFloorProgression;

    for (let x = startX; x <= endX; x += 40) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x - 15, platY + 10);
      ctx.lineTo(x, platY + 10 - spikeHeight);
      ctx.lineTo(x, platY + 10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(x, platY + 10 - spikeHeight);
      ctx.lineTo(x + 15, platY + 10);
      ctx.lineTo(x, platY + 10);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - 15, platY + 10);
      ctx.lineTo(x, platY + 10 - spikeHeight);
      ctx.lineTo(x + 15, platY + 10);
      ctx.stroke();
    }
  }

  triggerSpikeFloor(zone: 'left' | 'right') {
    if (this.spikeZone === 'none') {
      this.spikeZone = zone;
      this.spikeFloorProgression = 0;
      this.spikesActive = false;
    }
  }

  checkSpikeHit(px: number, py: number): boolean {
    if (!this.spikesActive) return false;
    if (py < GAME_HEIGHT - 100) return false;

    if (this.spikeZone === 'left' && px >= 80 && px <= GAME_WIDTH / 2 - 30) {
      return true;
    }
    if (this.spikeZone === 'right' && px >= GAME_WIDTH / 2 + 30 && px <= GAME_WIDTH - 80) {
      return true;
    }
    return false;
  }

  public platforms: any[] = [];
  public hasFloor: boolean = true;
  getVoidPitY() { return 1000; }
  breakPlatformsAt(_x: number) { return []; }
  checkSpikeCollision(px: number, py: number) { return this.checkSpikeHit(px, py); }

  destroy() {
    this.backgroundParticles = [];
    this.platforms = [];
  }
}
