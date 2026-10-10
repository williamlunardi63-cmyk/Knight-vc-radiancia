import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { BossPhase, SpikeZone } from './types';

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
  voidHeight: number = 900; // Y level of rising void in Phase 5
  camY: number = 0;
  targetCamY: number = 0;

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
          // Main Floor
          { x: 0, y: GAME_HEIGHT - 50, w: GAME_WIDTH, h: 60, isMainFloor: true },
          // Floating platforms
          { x: GAME_WIDTH * 0.15, y: GAME_HEIGHT - 270, w: 200, h: 22 },
          { x: GAME_WIDTH * 0.5 - 100, y: GAME_HEIGHT - 390, w: 200, h: 22 },
          { x: GAME_WIDTH * 0.85 - 200, y: GAME_HEIGHT - 270, w: 200, h: 22 }
        ];
        break;

      case BossPhase.TRANSITION_3_4:
        this.camY = 0;
        this.targetCamY = 0;
        this.platforms = [
          { x: 0, y: GAME_HEIGHT - 50, w: GAME_WIDTH, h: 60, isMainFloor: true },
          // Phase 4 platforms fading in / already there so the player can jump on them
          { x: 160, y: 570, w: 150, h: 22 },
          { x: 390, y: 450, w: 150, h: 22 },
          { x: 660, y: 450, w: 150, h: 22 },
          { x: 890, y: 570, w: 150, h: 22 },
          { x: 525, y: 280, w: 150, h: 22 }
        ];
        break;

      case BossPhase.PHASE_4:
        this.camY = 0;
        this.targetCamY = 0;
        // Floor is gone, 5 floating platforms
        this.platforms = [
          { x: 160, y: 570, w: 150, h: 22 },
          { x: 390, y: 450, w: 150, h: 22 },
          { x: 660, y: 450, w: 150, h: 22 },
          { x: 890, y: 570, w: 150, h: 22 },
          { x: 525, y: 280, w: 150, h: 22 }
        ];
        break;

      case BossPhase.PHASE_5:
        // Vertical climb: sequence of platforms spanning Y from 700 to -2400
        this.camY = 0;
        this.targetCamY = 0;
        this.voidHeight = 850;
        this.platforms = [
          { x: GAME_WIDTH * 0.5 - 150, y: GAME_HEIGHT - 50, w: 300, h: 30 }, // Starting platform
          { x: 250, y: 500, w: 160, h: 22 },
          { x: 750, y: 320, w: 160, h: 22 },
          { x: 380, y: 120, w: 160, h: 22 },
          { x: 620, y: -80, w: 160, h: 22 },
          { x: 260, y: -280, w: 160, h: 22 },
          { x: 740, y: -480, w: 160, h: 22 },
          { x: 450, y: -680, w: 160, h: 22 },
          { x: 220, y: -880, w: 160, h: 22 },
          { x: 680, y: -1080, w: 160, h: 22 },
          { x: 400, y: -1280, w: 180, h: 22 },
          { x: 750, y: -1480, w: 160, h: 22 },
          { x: 280, y: -1680, w: 160, h: 22 },
          { x: 520, y: -1880, w: 180, h: 22 },
          { x: 340, y: -2080, w: 180, h: 22 },
          { x: 450, y: -2280, w: 300, h: 30 } // Top plateau transition
        ];
        break;

      case BossPhase.PHASE_6:
      case BossPhase.FINAL_VULNERABLE:
      case BossPhase.DEFEATED:
        this.camY = 0;
        this.targetCamY = 0;
        // Summit duel arena
        this.platforms = [
          { x: 200, y: 560, w: 180, h: 24 },
          { x: 500, y: 460, w: 200, h: 24 },
          { x: 820, y: 560, w: 180, h: 24 }
        ];
        break;
    }
  }

  triggerSpikeFloor(zoneType: 'left' | 'right' | 'center' | 'all_edges') {
    if (this.currentPhase !== BossPhase.PHASE_2 && this.currentPhase !== BossPhase.PHASE_3) return;

    if (zoneType === 'left') {
      this.spikeZones.push({
        x: 50,
        y: GAME_HEIGHT - 90,
        w: 450,
        h: 45,
        state: 'warning',
        timer: 0,
        warningDuration: 1.8,
        activeDuration: 4.5
      });
    } else if (zoneType === 'right') {
      this.spikeZones.push({
        x: 700,
        y: GAME_HEIGHT - 90,
        w: 450,
        h: 45,
        state: 'warning',
        timer: 0,
        warningDuration: 1.8,
        activeDuration: 4.5
      });
    } else if (zoneType === 'center') {
      this.spikeZones.push({
        x: 400,
        y: GAME_HEIGHT - 90,
        w: 400,
        h: 45,
        state: 'warning',
        timer: 0,
        warningDuration: 1.8,
        activeDuration: 4.5
      });
    } else if (zoneType === 'all_edges') {
      // Phase 3 constant edges
      this.spikeZones = [
        {
          x: 50,
          y: GAME_HEIGHT - 90,
          w: 380,
          h: 45,
          state: 'active',
          timer: 0,
          warningDuration: 0,
          activeDuration: 9999
        },
        {
          x: 770,
          y: GAME_HEIGHT - 90,
          w: 380,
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
    // Update Spike Zones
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

    // Phase 5 Vertical Climb camera & Void handling
    if (this.currentPhase === BossPhase.PHASE_5) {
      // Camera smoothly follows player upward
      this.targetCamY = Math.min(0, playerY - 450);
      this.camY += (this.targetCamY - this.camY) * Math.min(1, dt * 5);

      // Void steadily climbs up from bottom
      this.voidHeight -= 65 * dt;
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

  draw(ctx: CanvasRenderingContext2D) {
    const camY = this.camY;

    // 1. Draw Platforms (Frustum Culled for smooth 60fps performance)
    for (const plat of this.platforms) {
      if (plat.isBroken) continue;
      const drawY = plat.y - camY;
      if (drawY + plat.h < -60 || drawY > GAME_HEIGHT + 60) continue;
      ctx.save();

      if (plat.isMainFloor) {
        // Grand ancient temple marble floor
        const grad = ctx.createLinearGradient(0, drawY, 0, drawY + plat.h);
        grad.addColorStop(0, '#1e293b');
        grad.addColorStop(0.3, '#0f172a');
        grad.addColorStop(1, '#020617');

        ctx.fillStyle = grad;
        ctx.fillRect(plat.x, drawY, plat.w, plat.h);

        // Golden filigree rim
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 3;
        ctx.strokeRect(plat.x, drawY, plat.w, plat.h);

        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(plat.x, drawY, plat.w, 3);
      } else {
        // Floating celestial stone pedestal
        ctx.shadowColor = plat.canBreakWithDive ? '#c084fc' : '#38bdf8';
        ctx.shadowBlur = 10;

        ctx.fillStyle = plat.canBreakWithDive ? '#18122B' : '#0f172a';
        ctx.beginPath();
        ctx.roundRect(plat.x, drawY, plat.w, plat.h, 6);
        ctx.fill();

        ctx.strokeStyle = plat.canBreakWithDive ? '#a855f7' : '#38bdf8';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Top luminous edge
        ctx.fillStyle = plat.canBreakWithDive ? '#f3e8ff' : '#e0f2fe';
        ctx.fillRect(plat.x + 4, drawY, plat.w - 8, 2.5);

        // Breakable runic cracks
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

    // 2. Draw Spike Zones (Frustum Culled)
    for (const z of this.spikeZones) {
      const drawY = z.y - camY;
      if (drawY + z.h < -60 || drawY > GAME_HEIGHT + 60) continue;
      ctx.save();

      if (z.state === 'warning') {
        const prog = Math.sin((z.timer / z.warningDuration) * Math.PI * 6);
        ctx.fillStyle = `rgba(234, 179, 8, ${0.25 + prog * 0.15})`;
        ctx.fillRect(z.x, drawY, z.w, z.h);

        // Warning light pulse line
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 8]);
        ctx.strokeRect(z.x, drawY, z.w, z.h);
      } else if (z.state === 'active') {
        const spikeCount = Math.floor(z.w / 20);
        const spikeW = z.w / spikeCount;

        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 14;

        for (let i = 0; i < spikeCount; i++) {
          const sx = z.x + i * spikeW;
          ctx.beginPath();
          ctx.moveTo(sx, drawY + z.h);
          ctx.lineTo(sx + spikeW / 2, drawY);
          ctx.lineTo(sx + spikeW, drawY + z.h);
          ctx.closePath();
          ctx.fill();
        }

        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = 2;
        for (let i = 0; i < spikeCount; i++) {
          const sx = z.x + i * spikeW;
          ctx.beginPath();
          ctx.moveTo(sx, drawY + z.h);
          ctx.lineTo(sx + spikeW / 2, drawY);
          ctx.lineTo(sx + spikeW, drawY + z.h);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 3. Draw Rising Void (in Phase 4/5/6)
    if (this.currentPhase === BossPhase.PHASE_4 || this.currentPhase === BossPhase.PHASE_5 ||
        this.currentPhase === BossPhase.PHASE_6 || this.currentPhase === BossPhase.FINAL_VULNERABLE ||
        this.currentPhase === BossPhase.DEFEATED) {
      const vY = (this.currentPhase === BossPhase.PHASE_5 ? this.voidHeight : GAME_HEIGHT - 60) - camY;
      ctx.save();
      const grad = ctx.createLinearGradient(0, vY, 0, vY + 200);
      grad.addColorStop(0, 'rgba(2, 6, 23, 0.95)');
      grad.addColorStop(0.3, '#020617');
      grad.addColorStop(1, '#000000');

      ctx.fillStyle = grad;
      ctx.fillRect(0, vY, GAME_WIDTH, GAME_HEIGHT + 300);

      // Void Tendrils bubbling at surface
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      const t = Date.now() * 0.003;
      for (let x = 0; x < GAME_WIDTH; x += 40) {
        const h = 25 + Math.sin(t + x * 0.05) * 18;
        ctx.beginPath();
        ctx.moveTo(x, vY + 20);
        ctx.quadraticCurveTo(x + 15, vY - h, x + 30, vY + 20);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  destroy() {
    this.platforms = [];
    this.spikeZones = [];
  }
}
