import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { Platform } from './ArenaManager';
import { Particle } from '../engine';

export class AuraEternaArena {
  platforms: Platform[] = [];
  hasFloor: boolean = true;
  private basePlatformPositions: { x: number; y: number; w: number; h: number; isMainFloor?: boolean }[] = [];
  private time: number = 0;
  isPhase2: boolean = false;
  private godRays: { x: number; width: number; angle: number; speed: number; alpha: number }[] = [];
  private celestialParticles: Particle[] = [];

  constructor() {
    this.initArena();
  }

  getVoidPitY(): number {
    return GAME_HEIGHT + 200;
  }

  private initArena() {
    // 1. Central Grand Floating Floor (Wide enough for dramatic combat, suspended above clouds)
    const mainFloorY = GAME_HEIGHT - 55;
    const floor = { x: 80, y: mainFloorY, w: GAME_WIDTH - 160, h: 55, isMainFloor: true };

    // 2. 4 Sacred Elevated Floating Platforms (Temple altars)
    const plat1 = { x: 160, y: mainFloorY - 145, w: 180, h: 22 };
    const plat2 = { x: GAME_WIDTH - 340, y: mainFloorY - 145, w: 180, h: 22 };
    const plat3 = { x: 340, y: mainFloorY - 265, w: 190, h: 22 };
    const plat4 = { x: GAME_WIDTH - 530, y: mainFloorY - 265, w: 190, h: 22 };

    this.basePlatformPositions = [floor, plat1, plat2, plat3, plat4];
    this.platforms = this.basePlatformPositions.map(p => ({ ...p }));

    // Initialize sacred god rays streaming through the temple
    for (let i = 0; i < 6; i++) {
      this.godRays.push({
        x: 120 + i * 200,
        width: 90 + Math.random() * 80,
        angle: -0.15 + (Math.random() - 0.5) * 0.1,
        speed: 0.3 + Math.random() * 0.4,
        alpha: 0.12 + Math.random() * 0.15
      });
    }

    // Celestial embers & starlight particles
    for (let i = 0; i < 35; i++) {
      this.celestialParticles.push(new Particle(
        Math.random() * GAME_WIDTH,
        Math.random() * GAME_HEIGHT,
        (Math.random() - 0.5) * 20,
        -Math.random() * 40 - 15,
        Math.random() > 0.4 ? '#fef08a' : '#e9d5ff',
        2, 2,
        Math.random() * 3 + 2,
        'circle'
      ));
    }
  }

  setPhase2(isP2: boolean) {
    this.isPhase2 = isP2;
  }

  update(dt: number, playerY?: number) {
    this.time += dt;

    // In Phase 2, platforms float and oscillate smoothly as per image specifications!
    if (this.isPhase2) {
      for (let i = 1; i < this.platforms.length; i++) {
        const base = this.basePlatformPositions[i];
        const offset = Math.sin(this.time * 1.5 + i * 1.4) * 20;
        this.platforms[i].y = base.y + offset;
      }
    } else {
      for (let i = 1; i < this.platforms.length; i++) {
        this.platforms[i].y = this.basePlatformPositions[i].y;
      }
    }

    // Update particles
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
    // Floor boundary check: falling into the abyss below floating temple
    if (py + radius >= GAME_HEIGHT + 10) {
      return true;
    }
    return false;
  }

  breakPlatformsAt(impactX: number, impactY: number, radius: number = 100): Platform[] {
    return [];
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    ctx.save();

    // 1. Heavenly Temple Atmosphere Background (Deep Twilight Gold & Cosmic Void)
    const bgGrad = ctx.createLinearGradient(0, -camY, 0, GAME_HEIGHT - camY);
    if (!this.isPhase2) {
      bgGrad.addColorStop(0, '#0c0a17');
      bgGrad.addColorStop(0.35, '#1e162f');
      bgGrad.addColorStop(0.75, '#2e1c38');
      bgGrad.addColorStop(1, '#170e24');
    } else {
      bgGrad.addColorStop(0, '#120b24');
      bgGrad.addColorStop(0.3, '#2a1645');
      bgGrad.addColorStop(0.65, '#451a3d');
      bgGrad.addColorStop(0.85, '#3b1233');
      bgGrad.addColorStop(1, '#1a0b1f');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, -camY, GAME_WIDTH, GAME_HEIGHT + camY);

    // 2. Distant Temple Silhouette & Giant Sacred Windows
    this.drawTempleArchitecture(ctx, camY);

    // 3. Volumetric Rays of Light (Raios de Luz do Templo)
    this.drawGodRays(ctx, camY);

    // 4. Floating Celestial Particles
    for (const p of this.celestialParticles) {
      ctx.globalAlpha = (p.life / p.maxLife) * (this.isPhase2 ? 0.75 : 0.45);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y - camY, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;

    // 5. Draw Floating Platforms
    for (const plat of this.platforms) {
      this.drawPlatform(ctx, plat, camY);
    }

    ctx.restore();
  }

  private drawTempleArchitecture(ctx: CanvasRenderingContext2D, camY: number) {
    ctx.save();
    // Colunas Góticas do Templo Flutuante ao fundo
    const columnCount = 7;
    const colSpacing = GAME_WIDTH / (columnCount - 1);
    ctx.fillStyle = 'rgba(23, 14, 38, 0.65)';

    for (let i = 0; i < columnCount; i++) {
      const colX = i * colSpacing;
      // Pillar shaft
      ctx.fillRect(colX - 18, -camY, 36, GAME_HEIGHT);
      // Capital crown
      ctx.beginPath();
      ctx.moveTo(colX - 30, 90 - camY);
      ctx.lineTo(colX + 30, 90 - camY);
      ctx.lineTo(colX + 18, 140 - camY);
      ctx.lineTo(colX - 18, 140 - camY);
      ctx.closePath();
      ctx.fill();

      // Gothic pointed arch connecting pillars
      if (i < columnCount - 1) {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.08)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(colX + colSpacing / 2, 170 - camY, colSpacing * 0.45, Math.PI, 0);
        ctx.stroke();
      }
    }

    // Grand Rose Window in the center of the temple
    const centerX = GAME_WIDTH / 2;
    const centerY = 190 - camY;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(centerX, centerY, 110, 0, Math.PI * 2);
    ctx.stroke();

    for (let a = 0; a < 8; a++) {
      const angle = (a * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(centerX + Math.cos(angle) * 110, centerY + Math.sin(angle) * 110);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawGodRays(ctx: CanvasRenderingContext2D, camY: number) {
    ctx.save();
    for (const ray of this.godRays) {
      const wave = Math.sin(this.time * ray.speed + ray.x) * 0.05;
      const alpha = ray.alpha + wave;

      const grad = ctx.createLinearGradient(ray.x, -camY, ray.x + 80, GAME_HEIGHT - camY);
      grad.addColorStop(0, `rgba(254, 240, 138, ${alpha * 1.5})`);
      grad.addColorStop(0.4, `rgba(251, 191, 36, ${alpha})`);
      grad.addColorStop(1, 'rgba(251, 191, 36, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ray.x, -camY);
      ctx.lineTo(ray.x + ray.width * 0.5, -camY);
      ctx.lineTo(ray.x + ray.width * 1.8, GAME_HEIGHT - camY);
      ctx.lineTo(ray.x + ray.width * 0.9, GAME_HEIGHT - camY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawPlatform(ctx: CanvasRenderingContext2D, plat: Platform, camY: number) {
    const drawY = plat.y - camY;

    ctx.save();
    // Platform drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(plat.x + 8, drawY + 12, plat.w - 16, plat.h);

    // Marble Stone Body
    const stoneGrad = ctx.createLinearGradient(0, drawY, 0, drawY + plat.h);
    stoneGrad.addColorStop(0, '#f8fafc');
    stoneGrad.addColorStop(0.2, '#e2e8f0');
    stoneGrad.addColorStop(0.7, '#64748b');
    stoneGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = stoneGrad;
    ctx.fillRect(plat.x, drawY, plat.w, plat.h);

    // Golden Rim / Trim
    ctx.strokeStyle = this.isPhase2 ? '#fbbf24' : '#facc15';
    ctx.lineWidth = plat.isMainFloor ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(plat.x, drawY);
    ctx.lineTo(plat.x + plat.w, drawY);
    ctx.stroke();

    // Sacred Inscription Runes along the platform
    ctx.fillStyle = this.isPhase2 ? 'rgba(251, 191, 36, 0.7)' : 'rgba(245, 158, 11, 0.45)';
    const runeCount = Math.floor(plat.w / 45);
    for (let r = 0; r < runeCount; r++) {
      const rx = plat.x + 20 + r * 45;
      ctx.fillRect(rx, drawY + 6, 8, 4);
      ctx.fillRect(rx + 2, drawY + 10, 4, 6);
    }

    // Glowing base underside (floating crystals beneath)
    if (!plat.isMainFloor) {
      const crystalPulse = 0.5 + Math.sin(this.time * 2 + plat.x) * 0.3;
      ctx.fillStyle = `rgba(251, 191, 36, ${crystalPulse * 0.6})`;
      ctx.beginPath();
      ctx.moveTo(plat.x + plat.w * 0.35, drawY + plat.h);
      ctx.lineTo(plat.x + plat.w * 0.5, drawY + plat.h + 16);
      ctx.lineTo(plat.x + plat.w * 0.65, drawY + plat.h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  destroy() {
    this.platforms = [];
    this.basePlatformPositions = [];
    this.godRays = [];
    this.celestialParticles = [];
  }
}
