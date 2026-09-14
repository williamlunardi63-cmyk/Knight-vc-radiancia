import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { Platform } from './ArenaManager';
import { Particle } from '../engine';

export class RadiantSeraphArena {
  platforms: Platform[] = [];
  hasFloor: boolean = true;
  private basePlatformPositions: { x: number; y: number; w: number; h: number; isMainFloor?: boolean }[] = [];
  private time: number = 0;
  phase: number = 1;
  private godRays: { x: number; width: number; angle: number; speed: number; alpha: number }[] = [];
  private celestialParticles: Particle[] = [];
  private runes: { x: number; y: number; char: string; alpha: number; pulseSpeed: number }[] = [];

  constructor() {
    this.initArena();
  }

  getVoidPitY(): number {
    return GAME_HEIGHT + 200;
  }

  private initArena() {
    const mainFloorY = GAME_HEIGHT - 55;
    // 1. Central Grand Stone Temple Floor
    const floor = { x: 70, y: mainFloorY, w: GAME_WIDTH - 140, h: 55, isMainFloor: true };

    // 2. 4 Sacred Elevated Floating Platforms (Temple Altars with Runic Carvings)
    // Strategically positioned for evading Scorch Patches and Solar Vortex waves
    const plat1 = { x: 150, y: mainFloorY - 140, w: 180, h: 22 };
    const plat2 = { x: GAME_WIDTH - 330, y: mainFloorY - 140, w: 180, h: 22 };
    const plat3 = { x: 330, y: mainFloorY - 260, w: 190, h: 22 };
    const plat4 = { x: GAME_WIDTH - 520, y: mainFloorY - 260, w: 190, h: 22 };

    this.basePlatformPositions = [floor, plat1, plat2, plat3, plat4];
    this.platforms = this.basePlatformPositions.map(p => ({ ...p }));

    // Sunken Temple God Rays
    for (let i = 0; i < 7; i++) {
      this.godRays.push({
        x: 100 + i * 180,
        width: 85 + Math.random() * 70,
        angle: -0.18 + (Math.random() - 0.5) * 0.12,
        speed: 0.35 + Math.random() * 0.3,
        alpha: 0.15 + Math.random() * 0.18
      });
    }

    // Celestial embers
    for (let i = 0; i < 40; i++) {
      this.celestialParticles.push(new Particle(
        Math.random() * GAME_WIDTH,
        Math.random() * GAME_HEIGHT,
        (Math.random() - 0.5) * 25,
        -Math.random() * 45 - 20,
        Math.random() > 0.4 ? '#fef08a' : '#fed7aa',
        2, 2,
        Math.random() * 3 + 2,
        'circle'
      ));
    }

    // Glowing Temple Runes on Stone Dais and Pillars
    const runeChars = ['ᚱ', 'ᛟ', 'ᚦ', 'ᛏ', 'ᛋ', 'ᚨ', 'ᛗ', 'ᛉ'];
    for (let i = 0; i < 14; i++) {
      this.runes.push({
        x: 120 + i * 85,
        y: mainFloorY + 22,
        char: runeChars[i % runeChars.length],
        alpha: 0.4 + Math.random() * 0.4,
        pulseSpeed: 1.5 + Math.random() * 2.0
      });
    }
  }

  setPhase(p: number) {
    this.phase = p;
  }

  update(dt: number) {
    this.time += dt;

    // Subtle platform oscillation in Phase 2 and 3
    if (this.phase >= 2) {
      for (let i = 1; i < this.platforms.length; i++) {
        const base = this.basePlatformPositions[i];
        const offset = Math.sin(this.time * 1.6 + i * 1.5) * (this.phase === 3 ? 24 : 16);
        this.platforms[i].y = base.y + offset;
      }
    }

    // Update embers
    for (const p of this.celestialParticles) {
      p.update(dt);
      if (p.life <= 0) {
        p.x = Math.random() * GAME_WIDTH;
        p.y = GAME_HEIGHT + 10;
        p.life = p.maxLife = Math.random() * 3 + 2;
      }
    }
  }

  checkSpikeCollision(px: number, py: number, radius: number): boolean {
    if (py + radius >= GAME_HEIGHT + 10) return true;
    return false;
  }

  breakPlatformsAt(): Platform[] {
    return [];
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    ctx.save();

    // 1. Cosmic Aurora & Twilight Temple Skybox
    const bgGrad = ctx.createLinearGradient(0, -camY, 0, GAME_HEIGHT - camY);
    if (this.phase === 1) {
      bgGrad.addColorStop(0, '#090814');
      bgGrad.addColorStop(0.3, '#151329');
      bgGrad.addColorStop(0.7, '#241b38');
      bgGrad.addColorStop(1, '#171226');
    } else if (this.phase === 2) {
      bgGrad.addColorStop(0, '#100c24');
      bgGrad.addColorStop(0.3, '#261b42');
      bgGrad.addColorStop(0.7, '#3d1d36');
      bgGrad.addColorStop(1, '#1e1026');
    } else {
      // Phase 3: Blinding Solar Vortex Sky
      bgGrad.addColorStop(0, '#1a0c20');
      bgGrad.addColorStop(0.3, '#3b1828');
      bgGrad.addColorStop(0.65, '#58241d');
      bgGrad.addColorStop(1, '#240d1a');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, -camY, GAME_WIDTH, GAME_HEIGHT);

    // 2. Ethereal Aurora Waves (Green/Cyan & Violet celestial auroras in the sky)
    const auroraAlpha = this.phase === 3 ? 0.35 : 0.25;
    for (let wave = 0; wave < 3; wave++) {
      ctx.fillStyle = wave % 2 === 0 ? `rgba(52, 211, 153, ${auroraAlpha})` : `rgba(167, 139, 250, ${auroraAlpha * 0.8})`;
      ctx.beginPath();
      ctx.moveTo(0, 80 - camY);
      for (let x = 0; x <= GAME_WIDTH; x += 40) {
        const yOffset = Math.sin(this.time * 0.8 + x * 0.004 + wave * 1.5) * 55;
        ctx.lineTo(x, 110 + yOffset - camY);
      }
      ctx.lineTo(GAME_WIDTH, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Ancient Temple Stone Pillars (Left & Right background architecture)
    this.drawTemplePillars(ctx, camY);

    // 4. God Rays Streaming from Heavens
    for (const ray of this.godRays) {
      const rayAlpha = ray.alpha * (0.8 + Math.sin(this.time * ray.speed) * 0.2);
      const grad = ctx.createLinearGradient(ray.x, 0, ray.x + 200, GAME_HEIGHT);
      grad.addColorStop(0, `rgba(254, 240, 138, ${rayAlpha * 1.4})`);
      grad.addColorStop(0.5, `rgba(254, 215, 170, ${rayAlpha})`);
      grad.addColorStop(1, `rgba(254, 215, 170, 0)`);

      ctx.save();
      ctx.translate(ray.x, -camY);
      ctx.rotate(ray.angle);
      ctx.fillStyle = grad;
      ctx.fillRect(-ray.width / 2, 0, ray.width, GAME_HEIGHT * 1.5);
      ctx.restore();
    }

    // 5. Platforms & Central Floor
    for (const plat of this.platforms) {
      this.drawPlatform(ctx, plat, camY);
    }

    // 6. Floating Celestial Embers
    for (const p of this.celestialParticles) {
      p.draw(ctx);
    }

    ctx.restore();
  }

  private drawTemplePillars(ctx: CanvasRenderingContext2D, camY: number) {
    const pillarPositions = [50, 130, GAME_WIDTH - 170, GAME_WIDTH - 90];

    for (let idx = 0; idx < pillarPositions.length; idx++) {
      const px = pillarPositions[idx];
      const pw = 45;

      // Stone Pillar Body
      const pGrad = ctx.createLinearGradient(px, 0, px + pw, 0);
      pGrad.addColorStop(0, '#1c192b');
      pGrad.addColorStop(0.5, '#352e4a');
      pGrad.addColorStop(1, '#181524');
      ctx.fillStyle = pGrad;
      ctx.fillRect(px, -camY, pw, GAME_HEIGHT);

      // Capital / Base moldings
      ctx.fillStyle = '#4a4163';
      ctx.fillRect(px - 6, GAME_HEIGHT - 65 - camY, pw + 12, 14);
      ctx.fillRect(px - 6, 80 - camY, pw + 12, 14);

      // Glowing Runic inlays on pillars
      ctx.fillStyle = this.phase === 3 ? 'rgba(251, 146, 60, 0.75)' : 'rgba(254, 240, 138, 0.65)';
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 10;
      ctx.font = '14px serif';
      ctx.textAlign = 'center';
      const runeChar = ['ᚦ', 'ᛟ', 'ᚱ', 'ᛋ'][idx % 4];
      for (let ry = 160; ry < GAME_HEIGHT - 120; ry += 90) {
        ctx.fillText(runeChar, px + pw / 2, ry - camY);
      }
      ctx.shadowBlur = 0;
    }
  }

  private drawPlatform(ctx: CanvasRenderingContext2D, plat: Platform, camY: number) {
    ctx.save();
    const isFloor = (plat as any).isMainFloor;

    if (isFloor) {
      // Grand Temple Dais Floor
      const floorGrad = ctx.createLinearGradient(plat.x, plat.y - camY, plat.x, plat.y + plat.h - camY);
      floorGrad.addColorStop(0, '#38304c');
      floorGrad.addColorStop(0.3, '#252033');
      floorGrad.addColorStop(1, '#120f1a');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(plat.x, plat.y - camY, plat.w, plat.h);

      // Golden Edge Inlay
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(plat.x, plat.y - camY);
      ctx.lineTo(plat.x + plat.w, plat.y - camY);
      ctx.stroke();

      // Runic Glyphs on Dais Edge
      ctx.font = 'bold 15px serif';
      ctx.textAlign = 'center';
      for (const r of this.runes) {
        const pulse = Math.sin(this.time * r.pulseSpeed) * 0.25 + 0.75;
        ctx.fillStyle = `rgba(254, 240, 138, ${r.alpha * pulse})`;
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 8;
        ctx.fillText(r.char, r.x, plat.y + 24 - camY);
      }
    } else {
      // Floating Altar Platforms
      const platGrad = ctx.createLinearGradient(plat.x, plat.y - camY, plat.x, plat.y + plat.h - camY);
      platGrad.addColorStop(0, '#42375b');
      platGrad.addColorStop(0.5, '#2e2640');
      platGrad.addColorStop(1, '#181324');
      ctx.fillStyle = platGrad;
      ctx.fillRect(plat.x, plat.y - camY, plat.w, plat.h);

      // Golden Trim
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 8;
      ctx.strokeRect(plat.x, plat.y - camY, plat.w, plat.h);

      // Central Rune
      ctx.fillStyle = 'rgba(254, 240, 138, 0.8)';
      ctx.font = '12px serif';
      ctx.textAlign = 'center';
      ctx.fillText('ᚱ', plat.x + plat.w / 2, plat.y + 15 - camY);
    }

    ctx.restore();
  }
}
