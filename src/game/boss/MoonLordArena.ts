import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { Platform } from './ArenaManager';
import { Particle } from '../engine';
import { drawAdditiveGlow, drawGroundMist, getVerticalGradientSprite, isLowFxMode } from '../graphics/GlowCache';

export class MoonLordArena {
  platforms: Platform[] = [];
  hasFloor: boolean = true;
  private basePlatformPositions: { x: number; y: number; w: number; h: number; isMainFloor?: boolean }[] = [];
  private time: number = 0;
  private cosmicParticles: Particle[] = [];
  private nebulaStars: { x: number; y: number; size: number; alpha: number; speed: number }[] = [];

  constructor() {
    this.initArena();
  }

  getVoidPitY(): number {
    return GAME_HEIGHT + 200;
  }

  private initArena() {
    const mainFloorY = GAME_HEIGHT - 55;
    const floor = { x: 40, y: mainFloorY, w: GAME_WIDTH - 80, h: 55, isMainFloor: true };

    const plat1 = { x: 140, y: mainFloorY - 150, w: 190, h: 22 };
    const plat2 = { x: GAME_WIDTH - 330, y: mainFloorY - 150, w: 190, h: 22 };
    const plat3 = { x: 380, y: mainFloorY - 260, w: 200, h: 22 };
    const plat4 = { x: GAME_WIDTH - 580, y: mainFloorY - 260, w: 200, h: 22 };

    this.basePlatformPositions = [floor, plat1, plat2, plat3, plat4];
    this.platforms = this.basePlatformPositions.map(p => ({ ...p }));

    for (let i = 0; i < 45; i++) {
      this.nebulaStars.push({
        x: Math.random() * GAME_WIDTH,
        y: Math.random() * (GAME_HEIGHT - 60),
        size: Math.random() * 2 + 1,
        alpha: Math.random() * 0.7 + 0.3,
        speed: Math.random() * 2 + 1
      });
    }

    for (let i = 0; i < 30; i++) {
      this.cosmicParticles.push(new Particle(
        Math.random() * GAME_WIDTH,
        Math.random() * GAME_HEIGHT,
        (Math.random() - 0.5) * 25,
        -Math.random() * 35 - 10,
        Math.random() > 0.5 ? '#00f5d4' : '#38bdf8',
        2, 2,
        Math.random() * 3 + 2,
        'circle'
      ));
    }
  }

  update(dt: number) {
    this.time += dt;

    for (let i = 1; i < this.platforms.length; i++) {
      const base = this.basePlatformPositions[i];
      const offset = Math.sin(this.time * 1.8 + i * 1.5) * 6;
      this.platforms[i].y = base.y + offset;
    }

    for (const p of this.cosmicParticles) {
      p.update(dt);
      if (p.life <= 0) {
        p.x = Math.random() * GAME_WIDTH;
        p.y = GAME_HEIGHT + 10;
        p.life = p.maxLife = Math.random() * 3 + 2;
      }
    }
  }

  checkSpikeCollision(px: number, py: number, radius: number): boolean {
    if (py + radius >= GAME_HEIGHT + 10) {
      return true;
    }
    return false;
  }

  breakPlatformsAt(_impactX: number, _impactY: number, _radius: number = 100): Platform[] {
    return [];
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const lowFx = isLowFxMode();
    ctx.save();

    // 1. Deep Cosmic Celestial Void (cached strip)
    const bgSprite = getVerticalGradientSprite('moon_lord_bg', [
      [0, '#010408'],
      [0.3, '#03141c'],
      [0.7, '#06262b'],
      [1, '#020b12']
    ]);
    if (bgSprite) {
      ctx.drawImage(bgSprite, 0, -camY, GAME_WIDTH, GAME_HEIGHT + camY);
    } else {
      ctx.fillStyle = '#03141c';
      ctx.fillRect(0, -camY, GAME_WIDTH, GAME_HEIGHT + camY);
    }

    // 2. Distant Celestial Moon & Constellation Silhouette
    this.drawCelestialMoon(ctx, camY, lowFx);

    // 3. Twinkling Nebula Stars
    ctx.fillStyle = '#67e8f9';
    for (const star of this.nebulaStars) {
      const twinkle = Math.sin(this.time * star.speed + star.x) * 0.3 + star.alpha;
      ctx.globalAlpha = Math.max(0.1, Math.min(1, twinkle));
      ctx.beginPath();
      ctx.arc(star.x, star.y - camY, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;

    // 4. Floating Cosmic Cyan Particles
    for (const p of this.cosmicParticles) {
      ctx.globalAlpha = (p.life / p.maxLife) * 0.65;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y - camY, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;

    // Luminite teal ground mist
    drawGroundMist(ctx, this.time, camY, GAME_HEIGHT - 55, '#00f5d4', 0.18);

    // 5. Platforms
    for (const plat of this.platforms) {
      this.drawPlatform(ctx, plat, camY, lowFx);
    }

    ctx.restore();
  }

  private drawCelestialMoon(ctx: CanvasRenderingContext2D, camY: number, lowFx: boolean) {
    ctx.save();
    const moonX = GAME_WIDTH * 0.78;
    const moonY = 160 - camY;
    const moonRadius = 90;

    if (!lowFx) {
      drawAdditiveGlow(ctx, moonX, moonY, moonRadius * 2.2, '#00f5d4', 0.25);
    }

    // Minimalist celestial moon body with crater shading (zero per-frame radial gradient)
    ctx.fillStyle = '#041f25';
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(13, 148, 136, 0.35)';
    ctx.beginPath();
    ctx.arc(moonX - 10, moonY - 10, moonRadius * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Subtle lunar craters
    ctx.fillStyle = 'rgba(0, 245, 212, 0.08)';
    for (const crater of [
      { dx: -25, dy: -15, r: 16 },
      { dx: 20, dy: 25, r: 22 },
      { dx: 12, dy: -35, r: 11 }
    ]) {
      ctx.beginPath();
      ctx.arc(moonX + crater.dx, moonY + crater.dy, crater.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Luminous lunar crescent ring
    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonRadius, -0.4 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();

    // Distant cosmic pillars & constellation lines
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.08)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const px = 100 + i * 220;
      ctx.beginPath();
      ctx.moveTo(px, -camY);
      ctx.lineTo(px, GAME_HEIGHT - camY);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawPlatform(ctx: CanvasRenderingContext2D, plat: Platform, camY: number, lowFx: boolean) {
    const drawY = plat.y - camY;

    ctx.save();
    if (!lowFx && !plat.isMainFloor) {
      drawAdditiveGlow(ctx, plat.x + plat.w * 0.5, drawY + plat.h * 0.5, plat.w * 0.45, '#00f5d4', 0.2);
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(plat.x + 6, drawY + 10, plat.w - 12, plat.h);

    const stoneSprite = getVerticalGradientSprite('moon_stone_plat', [
      [0, '#134e4a'],
      [0.3, '#0f2f38'],
      [0.8, '#04171d'],
      [1, '#020b0e']
    ]);
    if (stoneSprite) {
      ctx.drawImage(stoneSprite, plat.x, drawY, plat.w, plat.h);
    } else {
      ctx.fillStyle = '#0f2f38';
      ctx.fillRect(plat.x, drawY, plat.w, plat.h);
    }

    // Luminite masonry brick joints
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.16)';
    ctx.lineWidth = 1.5;
    const step = plat.isMainFloor ? 84 : 56;
    for (let bx = plat.x + step; bx < plat.x + plat.w - 10; bx += step) {
      ctx.beginPath();
      ctx.moveTo(bx, drawY + 2);
      ctx.lineTo(bx, drawY + plat.h);
      ctx.stroke();
    }

    // Glowing Cyan Luminite Rim
    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = plat.isMainFloor ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(plat.x, drawY);
    ctx.lineTo(plat.x + plat.w, drawY);
    ctx.stroke();

    // Cosmic Runes
    ctx.fillStyle = 'rgba(0, 245, 212, 0.5)';
    const runeCount = Math.floor(plat.w / 40);
    for (let r = 0; r < runeCount; r++) {
      const rx = plat.x + 18 + r * 40;
      ctx.fillRect(rx, drawY + 5, 6, 3);
      ctx.fillRect(rx + 2, drawY + 8, 2, 5);
    }

    // Underside Phantasmal Crystal Core
    if (!plat.isMainFloor) {
      const pulse = 0.5 + Math.sin(this.time * 2.5 + plat.x) * 0.35;
      ctx.fillStyle = `rgba(0, 245, 212, ${pulse * 0.7})`;
      ctx.beginPath();
      ctx.moveTo(plat.x + plat.w * 0.38, drawY + plat.h);
      ctx.lineTo(plat.x + plat.w * 0.5, drawY + plat.h + 14);
      ctx.lineTo(plat.x + plat.w * 0.62, drawY + plat.h);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  destroy() {
    this.platforms = [];
    this.basePlatformPositions = [];
    this.cosmicParticles = [];
    this.nebulaStars = [];
  }
}
