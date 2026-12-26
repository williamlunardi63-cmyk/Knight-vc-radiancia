import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { BossPhase, SpikeZone } from './types';
import { drawAdditiveGlow, drawGroundMist, getVerticalGradientSprite, isLowFxMode, isUltraOptimizationMode } from '../graphics/GlowCache';

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  isMainFloor?: boolean;
  canBreakWithDive?: boolean;
  isBroken?: boolean;
}

export class ArenaManager {
  currentPhase: BossPhase = BossPhase.INTRO;
  platforms: Platform[] = [];
  spikeZones: SpikeZone[] = [];
  voidHeight: number = 900;
  camY: number = 0;
  targetCamY: number = 0;
  private animTime: number = 0;

  constructor() {
    this.setPhase(BossPhase.INTRO);
  }

  breakPlatformsAt(impactX: number, impactY: number, radius: number = 100): Platform[] {
    const broken: Platform[] = [];
    for (const plat of this.platforms) {
      if (plat.canBreakWithDive && !plat.isBroken) {
        if (impactX >= plat.x - radius && impactX <= plat.x + plat.w + radius &&
            Math.abs(impactY - plat.y) <= 60) {
          plat.isBroken = true;
          broken.push(plat);
        }
      }
    }
    return broken;
  }

  setPhase(phase: BossPhase) {
    this.currentPhase = phase;
    this.spikeZones = [];

    switch (phase) {
      case BossPhase.INTRO:
      case BossPhase.PHASE_1:
      case BossPhase.PHASE_2:
      case BossPhase.PHASE_3:
        this.camY = 0;
        this.targetCamY = 0;
        this.platforms = [
          { x: 0, y: GAME_HEIGHT - 50, w: GAME_WIDTH, h: 60, isMainFloor: true },
          { x: 260, y: 630, w: 200, h: 22 },
          { x: 700, y: 510, w: 200, h: 22 },
          { x: 1140, y: 630, w: 200, h: 22 }
        ];
        break;

      case BossPhase.TRANSITION_3_4:
        this.camY = 0;
        this.targetCamY = 0;
        this.platforms = [
          { x: 0, y: GAME_HEIGHT - 50, w: GAME_WIDTH, h: 60, isMainFloor: true },
          { x: 250, y: 590, w: 180, h: 22 },
          { x: 520, y: 460, w: 180, h: 22 },
          { x: 900, y: 460, w: 180, h: 22 },
          { x: 1170, y: 590, w: 180, h: 22 },
          { x: 710, y: 310, w: 180, h: 22 }
        ];
        break;

      case BossPhase.PHASE_4:
        this.camY = 0;
        this.targetCamY = 0;
        this.platforms = [
          { x: 250, y: 590, w: 180, h: 22 },
          { x: 520, y: 460, w: 180, h: 22 },
          { x: 900, y: 460, w: 180, h: 22 },
          { x: 1170, y: 590, w: 180, h: 22 },
          { x: 710, y: 310, w: 180, h: 22 }
        ];
        break;

      case BossPhase.PHASE_5:
        this.camY = 0;
        this.targetCamY = 0;
        this.voidHeight = 850;
        this.platforms = [
          { x: 650, y: GAME_HEIGHT - 50, w: 300, h: 30 },
          { x: 420, y: 540, w: 180, h: 22 },
          { x: 980, y: 360, w: 180, h: 22 },
          { x: 560, y: 160, w: 180, h: 22 },
          { x: 840, y: -40, w: 180, h: 22 },
          { x: 430, y: -240, w: 180, h: 22 },
          { x: 970, y: -440, w: 180, h: 22 },
          { x: 640, y: -640, w: 180, h: 22 },
          { x: 390, y: -840, w: 180, h: 22 },
          { x: 910, y: -1040, w: 180, h: 22 },
          { x: 600, y: -1240, w: 190, h: 22 },
          { x: 980, y: -1440, w: 180, h: 22 },
          { x: 450, y: -1640, w: 180, h: 22 },
          { x: 710, y: -1840, w: 190, h: 22 },
          { x: 520, y: -2040, w: 190, h: 22 },
          { x: 650, y: -2240, w: 300, h: 30 }
        ];
        break;

      case BossPhase.PHASE_6:
      case BossPhase.FINAL_VULNERABLE:
      case BossPhase.DEFEATED:
        this.camY = 0;
        this.targetCamY = 0;
        this.platforms = [
          { x: 340, y: 580, w: 200, h: 24 },
          { x: 700, y: 470, w: 200, h: 24 },
          { x: 1060, y: 580, w: 200, h: 24 }
        ];
        break;
    }
  }

  triggerSpikeFloor(zoneType: 'left' | 'right' | 'center' | 'all_edges') {
    if (this.currentPhase !== BossPhase.PHASE_2 && this.currentPhase !== BossPhase.PHASE_3) return;
    if (zoneType === 'all_edges' && this.spikeZones.length === 2 && this.spikeZones[0].activeDuration > 100) return;

    if (zoneType === 'left') {
      this.spikeZones.push({
        x: 50,
        y: GAME_HEIGHT - 90,
        w: 460,
        h: 45,
        state: 'warning',
        timer: 0,
        warningDuration: 1.5,
        activeDuration: 4.5
      });
    } else if (zoneType === 'right') {
      this.spikeZones.push({
        x: GAME_WIDTH - 510,
        y: GAME_HEIGHT - 90,
        w: 460,
        h: 45,
        state: 'warning',
        timer: 0,
        warningDuration: 1.5,
        activeDuration: 4.5
      });
    } else if (zoneType === 'center') {
      this.spikeZones.push({
        x: GAME_WIDTH / 2 - 220,
        y: GAME_HEIGHT - 90,
        w: 440,
        h: 45,
        state: 'warning',
        timer: 0,
        warningDuration: 1.5,
        activeDuration: 4.5
      });
    } else if (zoneType === 'all_edges') {
      this.spikeZones = [
        {
          x: 40,
          y: GAME_HEIGHT - 90,
          w: 420,
          h: 45,
          state: 'active',
          timer: 0,
          warningDuration: 0,
          activeDuration: 9999
        },
        {
          x: GAME_WIDTH - 460,
          y: GAME_HEIGHT - 90,
          w: 420,
          h: 45,
          state: 'active',
          timer: 0,
          warningDuration: 0,
          activeDuration: 9999
        }
      ];
    }
  }

  get hasFloor(): boolean {
    return this.currentPhase === BossPhase.INTRO ||
           this.currentPhase === BossPhase.PHASE_1 ||
           this.currentPhase === BossPhase.PHASE_2 ||
           this.currentPhase === BossPhase.PHASE_3 ||
           this.currentPhase === BossPhase.TRANSITION_3_4;
  }

  getVoidPitY(): number {
    if (this.currentPhase === BossPhase.PHASE_5) {
      return this.voidHeight;
    }
    return GAME_HEIGHT - 60;
  }

  update(dt: number, playerY: number = 700) {
    this.animTime += dt;

    for (let i = this.spikeZones.length - 1; i >= 0; i--) {
      const z = this.spikeZones[i];
      z.timer += dt;
      if (z.state === 'warning') {
        if (z.timer >= z.warningDuration) {
          z.state = 'active';
          z.timer = 0;
        }
      } else if (z.state === 'active') {
        if (z.timer >= z.activeDuration) {
          z.state = 'retracting';
          z.timer = 0;
        }
      } else if (z.state === 'retracting') {
        if (z.timer >= 0.5) {
          this.spikeZones.splice(i, 1);
        }
      }
    }

    if (this.currentPhase === BossPhase.PHASE_5) {
      this.targetCamY = Math.min(0, playerY - 450);
      this.camY += (this.targetCamY - this.camY) * Math.min(1, dt * 5);
      // Gentle initial climb speed so the player always has time to react
      this.voidHeight -= 52 * dt;
    } else {
      this.camY = 0;
      this.targetCamY = 0;
    }
  }

  checkSpikeCollision(px: number, py: number, pRadius: number = 18): boolean {
    for (const z of this.spikeZones) {
      if (z.state === 'active') {
        if (px >= z.x - pRadius && px <= z.x + z.w + pRadius &&
            py >= z.y - pRadius && py <= z.y + z.h) {
          return true;
        }
      }
    }
    return false;
  }

  checkVoidPit(playerY: number): boolean {
    if (this.currentPhase === BossPhase.PHASE_5) {
      return playerY > this.voidHeight;
    }
    return playerY > GAME_HEIGHT - 60;
  }

  draw(ctx: CanvasRenderingContext2D, _camY?: number) {
    const camY = this.camY;
    const lowFx = isLowFxMode();
    const ultraOpt = isUltraOptimizationMode();

    // 1. Draw Platforms (Frustum Culled)
    for (const plat of this.platforms) {
      if (plat.isBroken) continue;
      const drawY = plat.y - camY;
      if (drawY + plat.h < -60 || drawY > GAME_HEIGHT + 60) continue;

      if (ultraOpt) {
        if (plat.isMainFloor) {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(plat.x, drawY, plat.w, plat.h);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(plat.x, drawY, plat.w, 3);
        } else {
          ctx.fillStyle = plat.canBreakWithDive ? '#2e1065' : '#131d2e';
          ctx.fillRect(plat.x, drawY, plat.w, plat.h);
          ctx.strokeStyle = plat.canBreakWithDive ? '#a855f7' : '#38bdf8';
          ctx.lineWidth = 2;
          ctx.strokeRect(plat.x, drawY, plat.w, plat.h);
        }
        continue;
      }

      ctx.save();

      if (plat.isMainFloor) {
        const floorSprite = getVerticalGradientSprite('rad_main_floor', [
          [0, '#334155'],
          [0.18, '#1e293b'],
          [0.55, '#0f172a'],
          [1, '#020617']
        ]);
        if (floorSprite) {
          ctx.drawImage(floorSprite, plat.x, drawY, plat.w, plat.h);
        } else {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(plat.x, drawY, plat.w, plat.h);
        }

        // Masonry block seams & temple tile grooves
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let sx = 64; sx < plat.w; sx += 96) {
          ctx.moveTo(plat.x + sx, drawY + 5);
          ctx.lineTo(plat.x + sx, drawY + plat.h);
        }
        ctx.stroke();

        // Golden filigree / marble bevel rim
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(plat.x, drawY, plat.w, 3);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.fillRect(plat.x, drawY + 3, plat.w, 1.5);
      } else {
        if (!lowFx) {
          drawAdditiveGlow(
            ctx,
            plat.x + plat.w * 0.5,
            drawY + plat.h * 0.5,
            plat.w * 0.45,
            plat.canBreakWithDive ? '#c084fc' : '#38bdf8',
            0.22
          );
        }

        ctx.fillStyle = plat.canBreakWithDive ? '#2e1065' : '#131d2e';
        ctx.beginPath();
        ctx.roundRect(plat.x, drawY, plat.w, plat.h, 6);
        ctx.fill();

        ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
        ctx.fillRect(plat.x + 2, drawY + plat.h * 0.5, plat.w - 4, plat.h * 0.45);

        ctx.strokeStyle = plat.canBreakWithDive ? '#a855f7' : '#38bdf8';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Top luminous bevel edge
        ctx.fillStyle = plat.canBreakWithDive ? '#f3e8ff' : '#e0f2fe';
        ctx.fillRect(plat.x + 5, drawY + 1, plat.w - 10, 2.5);

        // Glowing runic filigree along floating pedestal
        ctx.fillStyle = plat.canBreakWithDive ? 'rgba(233, 213, 255, 0.45)' : 'rgba(186, 230, 253, 0.4)';
        for (let rx = plat.x + 22; rx < plat.x + plat.w - 22; rx += 38) {
          ctx.fillRect(rx, drawY + 8, 10, 3);
          ctx.fillRect(rx + 4, drawY + 11, 2, 5);
        }

        if (plat.canBreakWithDive) {
          ctx.strokeStyle = '#e9d5ff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(plat.x + plat.w * 0.3, drawY + 3);
          ctx.lineTo(plat.x + plat.w * 0.45, drawY + plat.h - 5);
          ctx.lineTo(plat.x + plat.w * 0.6, drawY + 8);
          ctx.moveTo(plat.x + plat.w * 0.7, drawY + 4);
          ctx.lineTo(plat.x + plat.w * 0.78, drawY + plat.h - 4);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 2. Draw Spike Zones
    for (const z of this.spikeZones) {
      const drawY = z.y - camY;
      if (drawY + z.h < -60 || drawY > GAME_HEIGHT + 60) continue;
      ctx.save();

      if (z.state === 'warning') {
        const prog = Math.sin((z.timer / z.warningDuration) * Math.PI * 6);
        ctx.fillStyle = `rgba(234, 179, 8, ${0.25 + prog * 0.15})`;
        ctx.fillRect(z.x, drawY, z.w, z.h);

        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(z.x, drawY, z.w, z.h);
      } else if (z.state === 'active') {
        const spikeCount = Math.floor(z.w / 20);
        const spikeW = z.w / spikeCount;

        if (ultraOpt) {
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          for (let i = 0; i < spikeCount; i++) {
            const sx = z.x + i * spikeW;
            ctx.moveTo(sx, drawY + z.h);
            ctx.lineTo(sx + spikeW / 2, drawY);
            ctx.lineTo(sx + spikeW, drawY + z.h);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          if (!lowFx) {
            drawAdditiveGlow(ctx, z.x + z.w * 0.5, drawY + z.h * 0.5, z.w * 0.35, '#facc15', 0.25);
          }

          for (let i = 0; i < spikeCount; i++) {
            const sx = z.x + i * spikeW;
            // Left illuminated facet
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(sx, drawY + z.h);
            ctx.lineTo(sx + spikeW / 2, drawY);
            ctx.lineTo(sx + spikeW / 2, drawY + z.h);
            ctx.closePath();
            ctx.fill();

            // Right shaded golden facet
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.moveTo(sx + spikeW / 2, drawY);
            ctx.lineTo(sx + spikeW, drawY + z.h);
            ctx.lineTo(sx + spikeW / 2, drawY + z.h);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = '#eab308';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(sx, drawY + z.h);
            ctx.lineTo(sx + spikeW / 2, drawY);
            ctx.lineTo(sx + spikeW, drawY + z.h);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    // 2.5. Clear warning shimmer during TRANSITION_3_4 before the main floor vanishes into the Void
    if (this.currentPhase === BossPhase.TRANSITION_3_4) {
      const pulse = 0.35 + Math.abs(Math.sin(this.animTime * 9)) * 0.45;
      const floorY = GAME_HEIGHT - 50 - camY;
      ctx.save();
      ctx.fillStyle = `rgba(168, 85, 247, ${pulse * 0.35})`;
      ctx.fillRect(0, floorY - 12, GAME_WIDTH, 68);
      ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, floorY);
      ctx.lineTo(GAME_WIDTH, floorY);
      ctx.stroke();

      // Rising arrows pointing toward the safe floating platforms
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.lineWidth = 3;
      const bob = Math.sin(this.animTime * 7) * 8;
      for (const px of [340, 610, 800, 990, 1260]) {
        const ay = floorY - 38 + bob;
        ctx.beginPath();
        ctx.moveTo(px - 12, ay + 12);
        ctx.lineTo(px, ay);
        ctx.lineTo(px + 12, ay + 12);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Draw Rising Void (in Phase 4/5/6)
    if (this.currentPhase === BossPhase.PHASE_4 || this.currentPhase === BossPhase.PHASE_5 ||
        this.currentPhase === BossPhase.PHASE_6 || this.currentPhase === BossPhase.FINAL_VULNERABLE ||
        this.currentPhase === BossPhase.DEFEATED) {
      const worldVoidY = this.currentPhase === BossPhase.PHASE_5 ? this.voidHeight : GAME_HEIGHT - 60;
      const vY = worldVoidY - camY;

      if (ultraOpt) {
        ctx.fillStyle = '#020617';
        ctx.fillRect(0, vY, GAME_WIDTH, GAME_HEIGHT + 300);
      } else {
        drawGroundMist(ctx, this.animTime, camY, worldVoidY, '#020617', 0.35);

        ctx.save();
        ctx.fillStyle = '#020617';
        ctx.fillRect(0, vY, GAME_WIDTH, GAME_HEIGHT + 300);

        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 3.5;
        const t = this.animTime * 3;
        ctx.beginPath();
        for (let x = 0; x < GAME_WIDTH; x += 40) {
          const h = 25 + Math.sin(t + x * 0.05) * 18;
          ctx.moveTo(x, vY + 20);
          ctx.quadraticCurveTo(x + 15, vY - h, x + 30, vY + 20);
        }
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  destroy() {
    this.platforms = [];
    this.spikeZones = [];
  }
}
