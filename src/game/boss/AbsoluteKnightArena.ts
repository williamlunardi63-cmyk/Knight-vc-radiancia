import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { Particle } from '../engine';

export class AbsoluteKnightArena {
  private spikeFloorProgression: number = 0; // 0 to 1
  private spikeZone: 'left' | 'right' | 'none' = 'none';
  private spikesActive: boolean = false;
  private backgroundParticles: Particle[] = [];

  constructor() {
    for(let i=0; i<30; i++) {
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

    for (let p of this.backgroundParticles) {
      p.update(dt);
      if (p.life <= 0) {
        p.x = Math.random() * GAME_WIDTH;
        p.y = GAME_HEIGHT + 20;
        p.life = p.maxLife = Math.random() * 2 + 1;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    ctx.save();
    
    // Deep Hall of Gods Indigo-Slate Gradient
    const bgGradient = ctx.createLinearGradient(0, -camY, 0, GAME_HEIGHT - camY);
    bgGradient.addColorStop(0, '#020617');
    bgGradient.addColorStop(0.4, '#090d1f');
    bgGradient.addColorStop(0.8, '#131c31');
    bgGradient.addColorStop(1, '#080c18');
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, -camY, GAME_WIDTH, GAME_HEIGHT + camY);

    // Minimalist Hall of Gods Grand Pillars & Statues Silhouette
    ctx.fillStyle = 'rgba(15, 23, 42, 0.6)';
    for (let i = 0; i < 7; i++) {
      const px = 80 + i * 190;
      ctx.fillRect(px - 14, -camY, 28, GAME_HEIGHT);
      // Capital trim
      ctx.beginPath();
      ctx.moveTo(px - 25, 110 - camY);
      ctx.lineTo(px + 25, 110 - camY);
      ctx.lineTo(px + 14, 150 - camY);
      ctx.lineTo(px - 14, 150 - camY);
      ctx.closePath();
      ctx.fill();
    }

    // Distant Hallownest Seal Emblem
    const centerX = GAME_WIDTH / 2;
    const centerY = 200 - camY;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(centerX, centerY, 120, 0, Math.PI * 2);
    ctx.stroke();

    // Cosmic silver dust motes
    for(let p of this.backgroundParticles) {
      ctx.globalAlpha = p.life / p.maxLife * 0.6;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y - camY, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    
    // Platform (Silver / Obsidian)
    const platY = GAME_HEIGHT - 50 - camY;
    
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(0, platY + 10, GAME_WIDTH, 50);

    // Main Platform structure
    const platGrad = ctx.createLinearGradient(0, platY, 0, platY + 60);
    platGrad.addColorStop(0, '#94a3b8');
    platGrad.addColorStop(0.2, '#475569');
    platGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = platGrad;
    ctx.fillRect(0, platY, GAME_WIDTH, 60);

    // Ornate silver trim
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, platY);
    ctx.lineTo(GAME_WIDTH, platY);
    ctx.stroke();

    // Draw Spikes

    if (this.spikeZone !== 'none' || this.spikeFloorProgression > 0) {
      this.drawSpikes(ctx, platY);
    }
    
    ctx.restore();
  }

  private drawSpikes(ctx: CanvasRenderingContext2D, platY: number) {
    const startX = this.spikeZone === 'left' ? 100 : GAME_WIDTH / 2 + 50;
    const endX = this.spikeZone === 'left' ? GAME_WIDTH / 2 - 50 : GAME_WIDTH - 100;
    const spikeHeight = 60 * this.spikeFloorProgression;

    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;

    for (let x = startX; x <= endX; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x - 15, platY + 10);
      ctx.lineTo(x, platY + 10 - spikeHeight);
      ctx.lineTo(x + 15, platY + 10);
      ctx.closePath();
      ctx.fill();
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

  // Mocks for engine compat
  public platforms: any[] = [];
  public hasFloor: boolean = true;
  getVoidPitY() { return 1000; }
  breakPlatformsAt(x: number) { return []; }
  checkSpikeCollision(px: number, py: number) { return this.checkSpikeHit(px, py); }

  destroy() {
    this.backgroundParticles = [];
    this.platforms = [];
  }
}
