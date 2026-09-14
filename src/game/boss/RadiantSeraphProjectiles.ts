import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { Particle } from '../engine';
import { AudioManager } from '../../audio/AudioManager';

// ============================================================================
// 1. ScorchPatch: Persistent Damage-Over-Time Floor Hazard
// (Left behind by improved Radiant Beam sweep)
// ============================================================================
export class ScorchPatch {
  x: number;
  y: number;
  width: number;
  height: number = 22;
  duration: number;
  maxDuration: number;
  tickTimer: number = 0;
  active: boolean = true;
  particles: { x: number; y: number; vy: number; life: number; maxLife: number; size: number }[] = [];

  constructor(x: number, y: number, width: number = 140, duration: number = 5.0) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.duration = duration;
    this.maxDuration = duration;
  }

  update(dt: number, player: any, engine: any) {
    if (!this.active) return;
    this.duration -= dt;
    this.tickTimer -= dt;

    if (this.duration <= 0) {
      this.active = false;
      return;
    }

    // Spawn embers
    if (Math.random() < 0.4) {
      this.particles.push({
        x: this.x + Math.random() * this.width,
        y: this.y,
        vy: -Math.random() * 45 - 15,
        life: 0.6 + Math.random() * 0.4,
        maxLife: 0.6 + Math.random() * 0.4,
        size: Math.random() * 3 + 2
      });
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // Check collision with player
    const pRect = { x: player.x, y: player.y, w: player.w, h: player.h };
    const sRect = { x: this.x, y: this.y - 12, w: this.width, h: this.height + 14 };

    const isOverlap =
      pRect.x < sRect.x + sRect.w &&
      pRect.x + pRect.w > sRect.x &&
      pRect.y < sRect.y + sRect.h &&
      pRect.y + pRect.h > sRect.y;

    if (isOverlap && this.tickTimer <= 0 && player.invulnTimer <= 0 && !player.isShadowDashing) {
      this.tickTimer = 0.65; // Tick interval
      // Apply scorch damage
      if (typeof engine.applyDamageToPlayerDirect === 'function') {
        engine.applyDamageToPlayerDirect(1, 'Chão Queimado (Scorch Patch)', 0, -120);
      }
      if (engine.combatFx) {
        engine.combatFx.spawnAlert(player.x + player.w / 2, player.y - 20, '🔥 CHÃO INCANDESCENTE', 'danger');
      }
      AudioManager.playSound('hazard_hit');
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (!this.active) return;
    ctx.save();
    const alpha = Math.min(1, this.duration / 0.8);
    const lifeRatio = this.duration / this.maxDuration;

    // Glowing base gradient
    const grad = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
    grad.addColorStop(0, `rgba(251, 146, 60, ${0.85 * alpha})`);
    grad.addColorStop(0.4, `rgba(245, 158, 11, ${0.65 * alpha})`);
    grad.addColorStop(1, `rgba(180, 83, 9, 0)`);

    ctx.fillStyle = grad;
    ctx.fillRect(this.x, this.y - 2, this.width, this.height);

    // Crack lines on ground
    ctx.strokeStyle = `rgba(254, 240, 138, ${0.9 * alpha})`;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    const step = this.width / 6;
    for (let i = 0; i <= 6; i++) {
      const px = this.x + i * step;
      const py = this.y + (i % 2 === 0 ? 3 : -2);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Embers
    for (const p of this.particles) {
      const pAlpha = (p.life / p.maxLife) * alpha;
      ctx.fillStyle = `rgba(254, 215, 170, ${pAlpha})`;
      ctx.shadowColor = '#fb923c';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

// ============================================================================
// 2. RadiantBeamSweep: Dynamic Pathing & Scorch Patches
// ============================================================================
export class RadiantBeamSweep {
  originX: number;
  originY: number;
  currentAngle: number;
  targetAngle: number;
  sweepSpeed: number;
  chargeTime: number = 0.55;
  activeTime: number = 0.95;
  elapsed: number = 0;
  isFiring: boolean = false;
  finished: boolean = false;
  width: number = 44;
  hasCreatedScorch: boolean = false;
  isInterruptBeam: boolean = false;

  constructor(ox: number, oy: number, startAngle: number, targetAngle: number, sweepSpeed: number = 1.2, isInterrupt: boolean = false) {
    this.originX = ox;
    this.originY = oy;
    this.currentAngle = startAngle;
    this.targetAngle = targetAngle;
    this.sweepSpeed = sweepSpeed;
    this.isInterruptBeam = isInterrupt;
    if (isInterrupt) {
      this.chargeTime = 0.38; // Faster punish on healing!
      this.activeTime = 0.75;
      this.width = 48;
    }
  }

  update(dt: number, player: any, engine: any, scorchList: ScorchPatch[]): boolean {
    if (this.finished) return true;
    this.elapsed += dt;

    if (this.elapsed < this.chargeTime) {
      // Telegraph charging
      return false;
    }

    if (!this.isFiring) {
      this.isFiring = true;
      AudioManager.playSound('beam_fire');
      if (engine.combatFx) {
        engine.combatFx.spawnShockwave(this.originX, this.originY, 80, '#fef08a', '#f59e0b');
      }
    }

    // Sweep angle towards targetAngle
    const angleDiff = this.targetAngle - this.currentAngle;
    this.currentAngle += Math.sign(angleDiff) * Math.min(Math.abs(angleDiff), this.sweepSpeed * dt);

    const fireProgress = (this.elapsed - this.chargeTime) / this.activeTime;
    if (fireProgress >= 1.0) {
      this.finished = true;
      return true;
    }

    // Beam line segment collision
    const rayLength = 1200;
    const endX = this.originX + Math.cos(this.currentAngle) * rayLength;
    const endY = this.originY + Math.sin(this.currentAngle) * rayLength;

    // Check ground intersection to spawn scorch patch
    const floorY = GAME_HEIGHT - 55;
    if (Math.sin(this.currentAngle) > 0.1) {
      const t = (floorY - this.originY) / Math.sin(this.currentAngle);
      if (t > 0 && t < rayLength) {
        const groundHitX = this.originX + Math.cos(this.currentAngle) * t;
        if (groundHitX > 60 && groundHitX < GAME_WIDTH - 60) {
          // Spawn or refresh scorch patch
          const existing = scorchList.find(s => Math.abs(s.x + s.width / 2 - groundHitX) < 70);
          if (existing) {
            existing.duration = Math.max(existing.duration, 4.5);
          } else if (scorchList.length < 8) {
            scorchList.push(new ScorchPatch(groundHitX - 60, floorY, 120, 5.0));
          }
        }
      }
    }

    // Collision with player
    const beamDirX = Math.cos(this.currentAngle);
    const beamDirY = Math.sin(this.currentAngle);
    const pCenterX = player.x + player.w / 2;
    const pCenterY = player.y + player.h / 2;

    const toPlayerX = pCenterX - this.originX;
    const toPlayerY = pCenterY - this.originY;
    const proj = toPlayerX * beamDirX + toPlayerY * beamDirY;

    if (proj > 0 && proj < rayLength) {
      const closestX = this.originX + beamDirX * proj;
      const closestY = this.originY + beamDirY * proj;
      const distSq = (pCenterX - closestX) ** 2 + (pCenterY - closestY) ** 2;
      const hitRadius = (this.width / 2) + (player.w / 2) - 4;

      if (distSq < hitRadius * hitRadius && player.invulnTimer <= 0 && !player.isShadowDashing) {
        const knockX = pCenterX < this.originX ? -260 : 260;
        if (typeof engine.applyDamageToPlayerDirect === 'function') {
          engine.applyDamageToPlayerDirect(2, this.isInterruptBeam ? 'Raio Interruptor (Interrupt Beam)' : 'Raio Radiante Dinâmico', knockX, -160);
        }
        if (engine.combatFx) {
          engine.combatFx.spawnImpact(pCenterX, pCenterY, '#ffffff');
          engine.combatFx.spawnFlash(pCenterX, pCenterY, 80, 'rgba(254, 240, 138, 0.7)');
        }
      }
    }

    return false;
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.finished) return;
    ctx.save();

    const rayLength = 1300;
    const endX = this.originX + Math.cos(this.currentAngle) * rayLength;
    const endY = this.originY + Math.sin(this.currentAngle) * rayLength;

    if (!this.isFiring) {
      // Telegraph line with contracting light particles
      const chargeRatio = this.elapsed / this.chargeTime;
      ctx.strokeStyle = this.isInterruptBeam ? `rgba(239, 68, 68, ${0.4 + chargeRatio * 0.5})` : `rgba(254, 240, 138, ${0.3 + chargeRatio * 0.5})`;
      ctx.lineWidth = 2 + chargeRatio * 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(this.originX, this.originY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Concentrating core ring at origin
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.originX, this.originY, 28 * (1 - chargeRatio) + 8, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Massive firing beam
      const fireRatio = (this.elapsed - this.chargeTime) / this.activeTime;
      const currentWidth = this.width * Math.sin(fireRatio * Math.PI);

      // Outer Corona Glow
      ctx.strokeStyle = this.isInterruptBeam ? 'rgba(249, 115, 22, 0.45)' : 'rgba(253, 224, 71, 0.45)';
      ctx.lineWidth = currentWidth * 2.2;
      ctx.shadowColor = this.isInterruptBeam ? '#ea580c' : '#f59e0b';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.moveTo(this.originX, this.originY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // Golden Beam Core
      ctx.strokeStyle = this.isInterruptBeam ? '#f97316' : '#fef08a';
      ctx.lineWidth = currentWidth;
      ctx.stroke();

      // White Pure Light Core
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = currentWidth * 0.45;
      ctx.stroke();
    }

    ctx.restore();
  }
}

// ============================================================================
// 3. BeamOverchargeBlast: Charge Animation & Delayed AoE Blast
// (Can be INTERRUPTED with heavy attacks during charge!)
// ============================================================================
export class BeamOverchargeBlast {
  x: number;
  y: number;
  chargeDuration: number = 1.9;
  elapsed: number = 0;
  isBlasted: boolean = false;
  blastTimer: number = 0;
  maxBlastTimer: number = 0.5;
  blastRadius: number = 290;
  isInterrupted: boolean = false;
  finished: boolean = false;
  hitPlayer: boolean = false;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  interrupt(engine: any) {
    if (this.isInterrupted || this.isBlasted) return;
    this.isInterrupted = true;
    this.finished = true;
    AudioManager.playSound('parry');
    if (engine.combatFx) {
      engine.combatFx.spawnAlert(this.x, this.y - 60, '⚡ INTERRUPÇÃO DE SOBRECARGA!', 'counter');
      engine.combatFx.spawnShockwave(this.x, this.y, 140, '#38bdf8', '#ffffff');
    }
  }

  update(dt: number, player: any, engine: any): boolean {
    if (this.finished) return true;
    this.elapsed += dt;

    if (!this.isBlasted) {
      if (this.elapsed >= this.chargeDuration) {
        // Trigger catastrophic AoE blast!
        this.isBlasted = true;
        AudioManager.playSound('aoe_blast');
        if (engine.combatFx) {
          engine.combatFx.spawnShockwave(this.x, this.y, this.blastRadius, '#fef08a', '#f59e0b', true);
          engine.combatFx.spawnFlash(this.x, this.y, this.blastRadius * 1.2, 'rgba(254, 240, 138, 0.7)');
        }
      }
    } else {
      this.blastTimer += dt;
      if (this.blastTimer >= this.maxBlastTimer) {
        this.finished = true;
        return true;
      }

      // Check player damage during blast
      if (!this.hitPlayer) {
        const pCenterX = player.x + player.w / 2;
        const pCenterY = player.y + player.h / 2;
        const dist = Math.hypot(pCenterX - this.x, pCenterY - this.y);
        const currentR = this.blastRadius * Math.min(1, this.blastTimer / 0.18);

        if (dist < currentR && player.invulnTimer <= 0 && !player.isShadowDashing) {
          this.hitPlayer = true;
          const knockX = pCenterX < this.x ? -360 : 360;
          if (typeof engine.applyDamageToPlayerDirect === 'function') {
            engine.applyDamageToPlayerDirect(2, 'Explosão de Sobrecarga (Beam Overcharge)', knockX, -220);
          }
        }
      }
    }

    return false;
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.finished) return;
    ctx.save();

    if (!this.isBlasted) {
      const chargeRatio = this.elapsed / this.chargeDuration;
      // Multiple contracting rings
      for (let i = 0; i < 3; i++) {
        const ringProgress = (chargeRatio + i * 0.33) % 1;
        const ringR = this.blastRadius * (1 - ringProgress);
        ctx.strokeStyle = `rgba(254, 240, 138, ${0.4 + ringProgress * 0.5})`;
        ctx.lineWidth = 2.5;
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(this.x, this.y, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Center warning pulse
      ctx.fillStyle = `rgba(254, 240, 138, ${0.15 + chargeRatio * 0.25})`;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.blastRadius * chargeRatio, 0, Math.PI * 2);
      ctx.fill();

      // Rune glyphs
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 16px serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚡ SOBRECARGA DIVINA', this.x, this.y - 70);
      ctx.font = '12px sans-serif';
      ctx.fillStyle = '#bae6fd';
      ctx.fillText('[GOLPEIE COM ATAQUE PESADO PARA INTERROMPER]', this.x, this.y - 50);

    } else {
      // Blast expanding wave
      const progress = this.blastTimer / this.maxBlastTimer;
      const r = this.blastRadius * Math.sin(progress * (Math.PI / 2));
      const alpha = 1 - progress;

      const grad = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, r);
      grad.addColorStop(0, `rgba(255, 255, 255, ${0.9 * alpha})`);
      grad.addColorStop(0.35, `rgba(254, 240, 138, ${0.75 * alpha})`);
      grad.addColorStop(0.75, `rgba(245, 158, 11, ${0.45 * alpha})`);
      grad.addColorStop(1, `rgba(217, 119, 6, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    ctx.restore();
  }
}

// ============================================================================
// 4. StellarOrb: Sincronização & Geometric Fields (Tracking Light Spheres)
// ============================================================================
export class StellarOrb {
  x: number;
  y: number;
  vx: number = 0;
  vy: number = 0;
  radius: number = 16;
  lifetime: number = 2.6;
  elapsed: number = 0;
  active: boolean = true;
  geometricRotation: number = 0;
  isDetonating: boolean = false;
  detonateTimer: number = 0;
  maxDetonateTimer: number = 0.35;
  crossRayLength: number = 160;

  constructor(x: number, y: number, initialVx: number = 0, initialVy: number = 0) {
    this.x = x;
    this.y = y;
    this.vx = initialVx;
    this.vy = initialVy;
  }

  update(dt: number, player: any, engine: any) {
    if (!this.active) return;
    this.elapsed += dt;
    this.geometricRotation += dt * 2.8;

    if (!this.isDetonating) {
      // Tracking player with smooth predictive acceleration
      const pCenterX = player.x + player.w / 2;
      const pCenterY = player.y + player.h / 2;
      const dx = pCenterX - this.x;
      const dy = pCenterY - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 10) {
        const accel = 380;
        this.vx += (dx / dist) * accel * dt;
        this.vy += (dy / dist) * accel * dt;

        // Cap speed
        const speed = Math.hypot(this.vx, this.vy);
        const maxSpeed = 310;
        if (speed > maxSpeed) {
          this.vx = (this.vx / speed) * maxSpeed;
          this.vy = (this.vy / speed) * maxSpeed;
        }
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Check detonation or contact
      if (this.elapsed >= this.lifetime || dist < this.radius + 18) {
        this.isDetonating = true;
        AudioManager.playSound('crystal_shatter');
        if (engine.combatFx) {
          engine.combatFx.spawnFlash(this.x, this.y, 60, 'rgba(254, 240, 138, 0.6)');
        }
      }
    } else {
      this.detonateTimer += dt;
      if (this.detonateTimer >= this.maxDetonateTimer) {
        this.active = false;
        return;
      }

      // Check cross blast collision with player
      const pCenterX = player.x + player.w / 2;
      const pCenterY = player.y + player.h / 2;
      const dx = Math.abs(pCenterX - this.x);
      const dy = Math.abs(pCenterY - this.y);
      const progress = this.detonateTimer / this.maxDetonateTimer;
      const rayLen = this.crossRayLength * Math.sin(progress * Math.PI);

      const inHorizontalBeam = dy < 16 && dx < rayLen;
      const inVerticalBeam = dx < 16 && dy < rayLen;

      if ((inHorizontalBeam || inVerticalBeam) && player.invulnTimer <= 0 && !player.isShadowDashing) {
        const knockX = pCenterX < this.x ? -220 : 220;
        if (typeof engine.applyDamageToPlayerDirect === 'function') {
          engine.applyDamageToPlayerDirect(1, 'Orbe Estelar (Stellar Orb)', knockX, -150);
        }
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (!this.active) return;
    ctx.save();

    if (!this.isDetonating) {
      // 1. Holographic Geometric Field (Hexagonal / Diamond Wireframe Barrier)
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.geometricRotation);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)'; // Cyan celestial barrier
      ctx.lineWidth = 1.8;
      ctx.shadowColor = '#0284c7';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      const sides = 6;
      const polyR = this.radius * 1.9;
      for (let i = 0; i < sides; i++) {
        const a = (i * 2 * Math.PI) / sides;
        const px = Math.cos(a) * polyR;
        const py = Math.sin(a) * polyR;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      // Inner intersecting diagonal lines for geometric cube appearance
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
      ctx.beginPath();
      for (let i = 0; i < sides; i += 2) {
        const a = (i * 2 * Math.PI) / sides;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * polyR, Math.sin(a) * polyR);
      }
      ctx.stroke();
      ctx.restore();

      // 2. Central Stellar Light Core
      const grad = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, this.radius);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.4, '#fef08a');
      grad.addColorStop(0.85, '#f59e0b');
      grad.addColorStop(1, 'rgba(245, 158, 11, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fill();

      // Star flare lines
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(this.x - 24, this.y);
      ctx.lineTo(this.x + 24, this.y);
      ctx.moveTo(this.x, this.y - 24);
      ctx.lineTo(this.x, this.y + 24);
      ctx.stroke();

    } else {
      // Cross ray detonation
      const progress = this.detonateTimer / this.maxDetonateTimer;
      const alpha = 1 - progress;
      const rayLen = this.crossRayLength * Math.sin(progress * Math.PI);

      ctx.strokeStyle = `rgba(254, 240, 138, ${alpha})`;
      ctx.lineWidth = 14 * (1 - progress);
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(this.x - rayLen, this.y);
      ctx.lineTo(this.x + rayLen, this.y);
      ctx.moveTo(this.x, this.y - rayLen);
      ctx.lineTo(this.x, this.y + rayLen);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 4 * (1 - progress);
      ctx.stroke();
    }

    ctx.restore();
  }
}

// ============================================================================
// 5. SolarVortex: Multiple Pull-Points & Radial Waves (Phase 3 Mechanic)
// ============================================================================
export class SolarVortex {
  x: number;
  y: number;
  radius: number = 55;
  active: boolean = true;
  duration: number = 14.0; // Sustained during Phase 3
  rotation: number = 0;
  pulseTimer: number = 0;
  pulseInterval: number = 1.7; // Periodic radial light waves
  expandingRings: { radius: number; maxRadius: number; speed: number; alpha: number }[] = [];

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  update(dt: number, player: any, engine: any) {
    if (!this.active) return;
    this.duration -= dt;
    if (this.duration <= 0) {
      this.active = false;
      return;
    }

    this.rotation += dt * 4.2;
    this.pulseTimer += dt;

    // Emit radial light pulse wave
    if (this.pulseTimer >= this.pulseInterval) {
      this.pulseTimer = 0;
      this.expandingRings.push({
        radius: 12,
        maxRadius: 180,
        speed: 180,
        alpha: 1.0
      });
      AudioManager.playSound('vortex_pulse');
    }

    // Update expanding rings & check collision
    const pCenterX = player.x + player.w / 2;
    const pCenterY = player.y + player.h / 2;
    const distToCenter = Math.hypot(pCenterX - this.x, pCenterY - this.y);

    // Gravitational pull towards vortex center
    if (distToCenter > 15 && distToCenter < 380) {
      const pullMagnitude = Math.min(220, 28000 / (distToCenter + 60));
      const pullDirX = (this.x - pCenterX) / distToCenter;
      player.vx += pullDirX * pullMagnitude * dt;
    }

    for (let i = this.expandingRings.length - 1; i >= 0; i--) {
      const ring = this.expandingRings[i];
      ring.radius += ring.speed * dt;
      ring.alpha = 1 - (ring.radius / ring.maxRadius);

      // Check ring collision with player
      // Player must JUMP or DASH over the ring!
      const ringThickness = 16;
      if (Math.abs(distToCenter - ring.radius) < ringThickness && player.invulnTimer <= 0 && !player.isShadowDashing) {
        if (typeof engine.applyDamageToPlayerDirect === 'function') {
          engine.applyDamageToPlayerDirect(1, 'Onda de Luz Radial (Solar Vortex Wave)', pCenterX < this.x ? -180 : 180, -160);
        }
        ring.alpha = 0;
      }

      if (ring.radius >= ring.maxRadius || ring.alpha <= 0) {
        this.expandingRings.splice(i, 1);
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (!this.active) return;
    ctx.save();

    // 1. Swirling ground vortex spiral
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);

    // Swirling arms
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 14;

    for (let arm = 0; arm < 4; arm++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      for (let r = 5; r < this.radius; r += 5) {
        const angle = r * 0.12;
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * (r * 0.5); // Flattened elliptical projection for floor perspective
        if (r === 5) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 2. Central gravity core
    const coreGrad = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, 24);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.5, '#fde047');
    coreGrad.addColorStop(1, 'rgba(217, 119, 6, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y, 26, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Radial expanding light pulse rings
    for (const ring of this.expandingRings) {
      ctx.strokeStyle = `rgba(254, 240, 138, ${ring.alpha * 0.85})`;
      ctx.lineWidth = 3.5;
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      // Floor perspective ellipse
      ctx.ellipse(this.x, this.y, ring.radius, ring.radius * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

// ============================================================================
// 6. SeraphCrescentProjectile: Launched by Crescent Halberd Spin
// ============================================================================
export class SeraphCrescentProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  active: boolean = true;
  lifetime: number = 2.4;
  elapsed: number = 0;

  constructor(x: number, y: number, vx: number, vy: number) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.rotation = Math.atan2(vy, vx);
  }

  update(dt: number, player: any, engine: any) {
    if (!this.active) return;
    this.elapsed += dt;
    if (this.elapsed >= this.lifetime) {
      this.active = false;
      return;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Collision with player
    const pCenterX = player.x + player.w / 2;
    const pCenterY = player.y + player.h / 2;
    const dist = Math.hypot(pCenterX - this.x, pCenterY - this.y);

    if (dist < 28 && player.invulnTimer <= 0 && !player.isShadowDashing) {
      this.active = false;
      const knockX = this.vx > 0 ? 240 : -240;
      if (typeof engine.applyDamageToPlayerDirect === 'function') {
        engine.applyDamageToPlayerDirect(1, 'Crescente Solar (Solar Crescent)', knockX, -140);
      }
      if (engine.combatFx) {
        engine.combatFx.spawnImpact(this.x, this.y, '#ffffff');
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (!this.active) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);

    ctx.fillStyle = '#fef08a';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, 26, -Math.PI / 2.5, Math.PI / 2.5, false);
    ctx.quadraticCurveTo(8, 0, 0, -Math.PI / 2.5);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }
}
