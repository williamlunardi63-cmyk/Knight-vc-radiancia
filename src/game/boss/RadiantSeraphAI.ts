import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { BossPhase } from './types';
import { AudioManager } from '../../audio/AudioManager';
import { Particle } from '../engine';
import {
  ScorchPatch,
  RadiantBeamSweep,
  BeamOverchargeBlast,
  StellarOrb,
  SolarVortex,
  SeraphCrescentProjectile
} from './RadiantSeraphProjectiles';

interface Afterimage {
  x: number;
  y: number;
  alpha: number;
  rotation: number;
  scaleX: number;
}

export class RadiantSeraphAI {
  // Coordinates & Dimensions
  x: number = GAME_WIDTH / 2;
  y: number = 210;
  width: number = 88;
  height: number = 135;
  facing: number = 1;

  // Boss Stats (3200 HP default for difficult boss challenge)
  health: number = 3200;
  maxHealth: number = 3200;
  phase: BossPhase = BossPhase.PHASE_1;
  isDefeated: boolean = false;
  invulnTimer: number = 0;
  whiteFlashTimer: number = 0;

  // State Machine & Timers
  currentAttack: string = 'IDLE';
  stateTimer: number = 0;
  attackCooldown: number = 0.55;
  attackTelegraphTimer: number = 0;
  isTelegraphing: boolean = false;
  plannedAttack: string = '';

  // Adaptive Tactics AI: Distance & Player Action Tracking
  playerDistance: number = 0;
  playerIsHealing: boolean = false;
  healingPunishCooldown: number = 0;
  teleportRecoveryTimer: number = 0; // Weak point after rapid dodges

  // Phase 3 Mechanics: Core Exposure & Stagger
  isStaggered: boolean = false;
  staggerTimer: number = 0;
  coreExposed: boolean = false;

  // Weapon & Wings Animation States
  wingsCount: number = 4; // Phase 1 = 4, Phase 2 = 6, Phase 3 = 8
  isWeaponMerged: boolean = false; // Phase 3 Merged Weapon Form
  halberdAngle: number = 0.45;
  wingFlapTimer: number = 0;
  floatTimer: number = 0;

  // Projectiles & Active Mechanics
  scorchPatches: ScorchPatch[] = [];
  beams: RadiantBeamSweep[] = [];
  overchargeBlast: BeamOverchargeBlast | null = null;
  stellarOrbs: StellarOrb[] = [];
  solarVortices: SolarVortex[] = [];
  crescents: SeraphCrescentProjectile[] = [];
  afterimages: Afterimage[] = [];

  // Teleportation
  isTeleporting: boolean = false;
  teleportAlpha: number = 1.0;
  targetTeleportX: number = 0;
  targetTeleportY: number = 0;

  constructor() {
    this.initPhase(1);
  }

  initPhase(phaseNum: number) {
    if (phaseNum === 1) {
      this.phase = BossPhase.PHASE_1;
      this.wingsCount = 4;
      this.coreExposed = false;
      this.isWeaponMerged = false;
    } else if (phaseNum === 2) {
      this.phase = BossPhase.PHASE_2;
      this.wingsCount = 6;
      this.coreExposed = false;
      this.isWeaponMerged = false;
      AudioManager.playBossMusic('radiant_seraph', 'PHASE_2');
    } else {
      this.phase = BossPhase.PHASE_3;
      this.wingsCount = 8;
      this.coreExposed = true; // Core Exposure in Phase 3!
      this.isWeaponMerged = true;
      AudioManager.playBossMusic('radiant_seraph', 'PHASE_3');
      // Summon initial Solar Vortices
      this.summonSolarVortices();
    }
  }

  processPhaseThresholds(): { died: boolean; staggered: boolean } {
    if (this.health <= 0) {
      this.triggerDefeat();
      return { died: true, staggered: false };
    }

    // Phase 2 transition at <= 70% HP (2240)
    if (this.phase === BossPhase.PHASE_1 && this.health <= 2240) {
      this.initPhase(2);
      this.triggerTransitionEffect('FASE 2: O ASCENDENTE DIVINO', '#fde047');
      return { died: false, staggered: true };
    }

    // Phase 3 transition at <= 35% HP (1120)
    if (this.phase === BossPhase.PHASE_2 && this.health <= 1120) {
      this.initPhase(3);
      this.triggerTransitionEffect('FASE 3: O VÓRTICE CELESTIAL', '#f97316');
      return { died: false, staggered: true };
    }

    return { died: false, staggered: false };
  }

  private triggerTransitionEffect(title: string, color: string) {
    this.invulnTimer = 1.8;
    this.whiteFlashTimer = 0.35;
    AudioManager.playSound('phase_change');
  }

  onTakeDamage(amount: number, engine: any, isHeavy: boolean = false) {
    // Check Weak Point (Armor) after rapid dodges
    if (this.teleportRecoveryTimer > 0) {
      amount = Math.round(amount * 1.35);
      if (engine.combatFx) {
        engine.combatFx.spawnAlert(this.x, this.y - 45, '✦ PONTO FRACO DA ARMADURA!', 'crit');
      }
    }

    // Check Core Exposure vulnerability in Phase 3
    if (this.coreExposed) {
      amount = Math.round(amount * 1.5);
      if (engine.combatFx) {
        engine.combatFx.spawnAlert(this.x, this.y - 55, '✦ NÚCLEO EXPOSTO (+50% DANO)', 'crit');
      }
    }

    // Check Heavy Attack Interrupt during Beam Overcharge
    if (this.overchargeBlast && !this.overchargeBlast.isBlasted && (isHeavy || amount >= 25)) {
      this.overchargeBlast.interrupt(engine);
      this.overchargeBlast = null;
      this.triggerStagger(3.2, engine);
    }
  }

  triggerStagger(duration: number = 3.0, engine?: any) {
    this.isStaggered = true;
    this.staggerTimer = duration;
    this.currentAttack = 'STAGGERED';
    this.stateTimer = 0;
    this.isTelegraphing = false;
    AudioManager.playSound('stagger');
    if (engine && engine.combatFx) {
      engine.combatFx.spawnAlert(this.x, this.y - 70, '⚡ SERAFIM ATORDOADO!', 'counter');
      engine.combatFx.spawnShockwave(this.x, this.y, 160, '#fef08a', '#38bdf8');
    }
  }

  triggerDefeat() {
    this.isDefeated = true;
    this.health = 0;
    this.currentAttack = 'DEFEATED';
    this.invulnTimer = 999;
    AudioManager.playSound('boss_defeat');
  }

  getHitbox(): { x: number; y: number; w: number; h: number } | null {
    if (this.isDefeated || (this.isTeleporting && this.teleportAlpha < 0.3)) return null;
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height / 2,
      w: this.width,
      h: this.height
    };
  }

  update(dt: number, playerX: number, playerY: number, playerVx: number = 0, playerVy: number = 0, arena?: any, engine?: any) {
    if (this.isDefeated) {
      this.updateDefeatAnimation(dt);
      return;
    }

    const player = engine?.player ?? { x: playerX - 16, y: playerY - 16, w: 32, h: 32, vx: playerVx, vy: playerVy, focusTimer: 0 };

    // Timers
    this.floatTimer += dt;
    this.wingFlapTimer += dt * 3.6;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.whiteFlashTimer > 0) this.whiteFlashTimer -= dt;
    if (this.teleportRecoveryTimer > 0) this.teleportRecoveryTimer -= dt;
    if (this.healingPunishCooldown > 0) this.healingPunishCooldown -= dt;

    // Face player
    const pCenterX = player.x + player.w / 2;
    this.facing = pCenterX < this.x ? -1 : 1;
    this.playerDistance = Math.hypot(pCenterX - this.x, (player.y + player.h / 2) - this.y);
    this.playerIsHealing = (player.focusTimer ?? 0) > 0;

    // Gentle hover motion
    if (!this.isTeleporting && !this.isStaggered) {
      this.y += Math.sin(this.floatTimer * 2.2) * 0.8;
    }

    // Handle Stagger state
    if (this.isStaggered) {
      this.staggerTimer -= dt;
      if (this.staggerTimer <= 0) {
        this.isStaggered = false;
        this.currentAttack = 'IDLE';
        this.attackCooldown = 0.6;
      }
      return;
    }

    // Handle Teleportation transition
    if (this.isTeleporting) {
      this.teleportAlpha -= dt * 4.5;
      if (this.teleportAlpha <= 0) {
        this.x = this.targetTeleportX;
        this.y = this.targetTeleportY;
        this.isTeleporting = false;
        this.teleportAlpha = 1.0;
        this.teleportRecoveryTimer = 0.45; // Weak point exposed briefly after teleport!
        AudioManager.playSound('teleport');
        this.spawnTeleportFeathers();
      }
      return;
    }

    // Update Projectiles & Mechanics
    this.updateProjectiles(dt, player, engine);

    // ========================================================================
    // ADAPTIVE TACTICS AI: Analyzing Player Distance & Actions
    // ========================================================================
    // Condition 3: If Healing, IMMEDIATELY initiate Interrupt Beam!
    if (this.playerIsHealing && this.healingPunishCooldown <= 0 && this.currentAttack === 'IDLE') {
      this.healingPunishCooldown = 4.0;
      this.initiateInterruptBeam(player, engine);
      return;
    }

    // State Machine
    if (this.currentAttack === 'IDLE') {
      this.attackCooldown -= dt;
      if (this.attackCooldown <= 0) {
        this.selectAdaptiveAttack(player, engine);
      }
    } else {
      this.stateTimer += dt;
      this.executeActiveAttack(dt, player, engine);
    }
  }

  private selectAdaptiveAttack(player: any, engine: any) {
    const pCenterX = player.x + player.w / 2;

    // Condition 1: If Knight is Far (> 400px) -> Tracking Stellar Orbs with prediction
    if (this.playerDistance > 410) {
      if (Math.random() < 0.65) {
        this.startAttack('STELLAR_ORBS', 0.4);
      } else {
        this.startAttack('RADIANT_BEAM', 0.5);
      }
      return;
    }

    // Condition 2: If Knight is Close (< 210px) -> Rapid Shorter Sweep Beam or Crescent Melee Spin
    if (this.playerDistance < 220) {
      if (Math.random() < 0.6) {
        this.startAttack('CRESCENT_SLASH', 0.35);
      } else {
        this.startAttack('RAPID_SWEEP_BEAM', 0.4);
      }
      return;
    }

    // Mid-range: Phase-dependent rotation
    const rand = Math.random();
    if (this.phase === BossPhase.PHASE_3) {
      if (rand < 0.35 && !this.overchargeBlast) {
        this.startAttack('BEAM_OVERCHARGE', 0.6);
      } else if (rand < 0.7) {
        this.startAttack('RADIANT_BEAM', 0.45);
      } else {
        this.startAttack('STELLAR_ORBS', 0.4);
      }
    } else if (this.phase === BossPhase.PHASE_2) {
      if (rand < 0.3 && !this.overchargeBlast) {
        this.startAttack('BEAM_OVERCHARGE', 0.65);
      } else if (rand < 0.65) {
        this.startAttack('RADIANT_BEAM', 0.45);
      } else {
        this.startAttack('STELLAR_ORBS', 0.4);
      }
    } else {
      // Phase 1
      if (rand < 0.5) {
        this.startAttack('RADIANT_BEAM', 0.5);
      } else if (rand < 0.8) {
        this.startAttack('STELLAR_ORBS', 0.45);
      } else {
        this.teleportToOptimalPosition(player);
      }
    }
  }

  private startAttack(attackName: string, telegraphTime: number) {
    this.plannedAttack = attackName;
    this.isTelegraphing = true;
    this.attackTelegraphTimer = telegraphTime;
    this.currentAttack = 'TELEGRAPHING';
    this.stateTimer = 0;
    AudioManager.playSound('telegraph');
  }

  private initiateInterruptBeam(player: any, engine: any) {
    this.currentAttack = 'INTERRUPT_BEAM';
    this.stateTimer = 0;
    const pCenterX = player.x + player.w / 2;
    const pCenterY = player.y + player.h / 2;
    const angle = Math.atan2(pCenterY - this.y, pCenterX - this.x);

    // Fast punishing beam
    this.beams.push(new RadiantBeamSweep(this.x, this.y - 15, angle - 0.15, angle + 0.15, 0.9, true));
    if (engine.combatFx) {
      engine.combatFx.spawnAlert(this.x, this.y - 65, '⚡ RAIO INTERRUPTOR!', 'danger');
    }
    this.attackCooldown = 0.8;
  }

  private executeActiveAttack(dt: number, player: any, engine: any) {
    if (this.currentAttack === 'TELEGRAPHING') {
      this.attackTelegraphTimer -= dt;
      if (this.attackTelegraphTimer <= 0) {
        this.isTelegraphing = false;
        this.currentAttack = this.plannedAttack;
        this.stateTimer = 0;
      }
      return;
    }

    const pCenterX = player.x + player.w / 2;
    const pCenterY = player.y + player.h / 2;

    switch (this.currentAttack) {
      case 'RADIANT_BEAM': {
        if (this.stateTimer === 0 || this.beams.length === 0) {
          const startAngle = Math.atan2(pCenterY - this.y, pCenterX - this.x) - 0.35 * this.facing;
          const targetAngle = startAngle + 0.7 * this.facing;
          this.beams.push(new RadiantBeamSweep(this.x, this.y - 10, startAngle, targetAngle, 1.4));
        }
        if (this.stateTimer >= 1.6) {
          this.endAttack(0.45);
        }
        break;
      }

      case 'RAPID_SWEEP_BEAM': {
        if (this.stateTimer === 0 || this.beams.length === 0) {
          const startAngle = Math.atan2(pCenterY - this.y, pCenterX - this.x) - 0.22;
          const targetAngle = startAngle + 0.44;
          this.beams.push(new RadiantBeamSweep(this.x, this.y - 10, startAngle, targetAngle, 2.0));
        }
        if (this.stateTimer >= 1.2) {
          this.endAttack(0.4);
        }
        break;
      }

      case 'STELLAR_ORBS': {
        if (this.stateTimer === 0) {
          const orbCount = this.phase === BossPhase.PHASE_3 ? 4 : this.phase === BossPhase.PHASE_2 ? 3 : 2;
          for (let i = 0; i < orbCount; i++) {
            const angle = (i * 2 * Math.PI) / orbCount;
            const ox = this.x + Math.cos(angle) * 75;
            const oy = this.y + Math.sin(angle) * 55;
            const vx = Math.cos(angle) * 110;
            const vy = Math.sin(angle) * 110;
            this.stellarOrbs.push(new StellarOrb(ox, oy, vx, vy));
          }
          AudioManager.playSound('crystal_spawn');
        }
        if (this.stateTimer >= 0.8) {
          this.endAttack(0.5);
        }
        break;
      }

      case 'CRESCENT_SLASH': {
        if (this.stateTimer === 0) {
          // Launch 2 crescent waves
          this.crescents.push(new SeraphCrescentProjectile(this.x, this.y, this.facing * 340, -40));
          this.crescents.push(new SeraphCrescentProjectile(this.x, this.y, this.facing * 340, 40));
          AudioManager.playSound('nail_art');
        }
        if (this.stateTimer >= 0.6) {
          this.endAttack(0.4);
        }
        break;
      }

      case 'BEAM_OVERCHARGE': {
        if (!this.overchargeBlast) {
          this.overchargeBlast = new BeamOverchargeBlast(this.x, this.y);
          AudioManager.playSound('charge_up');
        }
        if (this.stateTimer >= 2.6) {
          this.overchargeBlast = null;
          this.endAttack(0.8);
        }
        break;
      }

      case 'INTERRUPT_BEAM': {
        if (this.stateTimer >= 1.2) {
          this.endAttack(0.6);
        }
        break;
      }

      default:
        this.endAttack(0.5);
        break;
    }
  }

  private endAttack(cooldown: number) {
    this.currentAttack = 'IDLE';
    this.stateTimer = 0;
    this.attackCooldown = cooldown;
    // Occasional repositioning after attack
    if (Math.random() < 0.45) {
      this.teleportToRandomArenaPoint();
    }
  }

  private teleportToOptimalPosition(player: any) {
    const pCenterX = player.x + player.w / 2;
    const newX = pCenterX < GAME_WIDTH / 2 ? GAME_WIDTH - 240 : 240;
    const newY = 190 + Math.random() * 50;
    this.startTeleport(newX, newY);
  }

  private teleportToRandomArenaPoint() {
    const targetX = 180 + Math.random() * (GAME_WIDTH - 360);
    const targetY = 170 + Math.random() * 70;
    this.startTeleport(targetX, targetY);
  }

  private startTeleport(tx: number, ty: number) {
    this.isTeleporting = true;
    this.targetTeleportX = tx;
    this.targetTeleportY = ty;
    this.teleportAlpha = 1.0;
    AudioManager.playSound('teleport');
    this.spawnTeleportFeathers();
  }

  private spawnTeleportFeathers() {
    // Spawn golden feathers
  }

  private summonSolarVortices() {
    // 3 pull-points on the ground
    const floorY = GAME_HEIGHT - 65;
    this.solarVortices = [
      new SolarVortex(220, floorY),
      new SolarVortex(GAME_WIDTH / 2, floorY),
      new SolarVortex(GAME_WIDTH - 220, floorY)
    ];
    AudioManager.playSound('vortex_spawn');
  }

  private updateProjectiles(dt: number, player: any, engine: any) {
    // 1. Scorch Patches
    for (let i = this.scorchPatches.length - 1; i >= 0; i--) {
      const sp = this.scorchPatches[i];
      sp.update(dt, player, engine);
      if (!sp.active) {
        this.scorchPatches.splice(i, 1);
      }
    }

    // 2. Radiant Beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      const done = b.update(dt, player, engine, this.scorchPatches);
      if (done) {
        this.beams.splice(i, 1);
      }
    }

    // 3. Beam Overcharge
    if (this.overchargeBlast) {
      const done = this.overchargeBlast.update(dt, player, engine);
      if (done) {
        this.overchargeBlast = null;
      }
    }

    // 4. Stellar Orbs
    for (let i = this.stellarOrbs.length - 1; i >= 0; i--) {
      const orb = this.stellarOrbs[i];
      orb.update(dt, player, engine);
      if (!orb.active) {
        this.stellarOrbs.splice(i, 1);
      }
    }

    // 5. Solar Vortices
    for (let i = this.solarVortices.length - 1; i >= 0; i--) {
      const v = this.solarVortices[i];
      v.update(dt, player, engine);
      if (!v.active) {
        this.solarVortices.splice(i, 1);
      }
    }

    // 6. Crescents
    for (let i = this.crescents.length - 1; i >= 0; i--) {
      const c = this.crescents[i];
      c.update(dt, player, engine);
      if (!c.active) {
        this.crescents.splice(i, 1);
      }
    }
  }

  private updateDefeatAnimation(dt: number) {
    this.y -= dt * 15; // Slow celestial ascension
    this.teleportAlpha = Math.max(0, this.teleportAlpha - dt * 0.25);
  }

  // ==========================================================================
  // PROCEDURAL CANVAS RENDERING: THE RADIANT SERAPH
  // Faithful to the provided concept illustration!
  // ==========================================================================
  draw(ctx: CanvasRenderingContext2D) {
    // 1. Draw Ground Scorch Patches & Solar Vortices
    for (const sp of this.scorchPatches) sp.draw(ctx);
    for (const v of this.solarVortices) v.draw(ctx);

    // 2. Draw Beams & Overcharge & Orbs
    for (const b of this.beams) b.draw(ctx);
    if (this.overchargeBlast) this.overchargeBlast.draw(ctx);
    for (const orb of this.stellarOrbs) orb.draw(ctx);
    for (const c of this.crescents) c.draw(ctx);

    if (this.teleportAlpha <= 0) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.facing, 1);
    ctx.globalAlpha = this.teleportAlpha;

    // Hit White Flash
    if (this.whiteFlashTimer > 0) {
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 30;
    }

    // A. Divine Halo / Crown of Light floating above head
    this.drawDivineCrown(ctx);

    // B. Celestial Radiant Wings (4 in Phase 1, 6 in Phase 2, 8 in Phase 3)
    this.drawRadiantWings(ctx);

    // C. Flowing Celestial Hair of Light
    this.drawCelestialHair(ctx);

    // D. Seraph Body & Golden Armor with Cyan Inlays
    this.drawSeraphArmor(ctx);

    // E. Glowing Solar Chest Core (Crystal Heart)
    this.drawChestCore(ctx);

    // F. Celestial Dual-Bladed Halberd / Merged Weapon Form
    this.drawSeraphHalberd(ctx);

    // G. Telegraphing Aura
    if (this.isTelegraphing) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(0, 0, 75 + Math.sin(this.floatTimer * 10) * 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawDivineCrown(ctx: CanvasRenderingContext2D) {
    ctx.save();
    const crownPulse = Math.sin(this.floatTimer * 3) * 2;
    ctx.translate(0, -68 + crownPulse);

    // Halo ring
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 8, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Spire rays
    for (let i = -2; i <= 2; i++) {
      const rayAngle = (i * Math.PI) / 8 - Math.PI / 2;
      const len = i === 0 ? 22 : 15;
      ctx.beginPath();
      ctx.moveTo(Math.cos(rayAngle) * 14, Math.sin(rayAngle) * 6);
      ctx.lineTo(Math.cos(rayAngle) * (14 + len), Math.sin(rayAngle) * (6 + len));
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawRadiantWings(ctx: CanvasRenderingContext2D) {
    ctx.save();
    const flap = Math.sin(this.wingFlapTimer) * 0.12;

    // Wing configurations based on Phase
    // Pair 1: Upper massive archangel wings
    this.drawWingPair(ctx, -0.65 + flap, 1.0, '#fef08a', '#f59e0b', 85);
    // Pair 2: Lower sleek stabilizer wings
    this.drawWingPair(ctx, 0.45 - flap * 0.8, 0.75, '#fde047', '#d97706', 65);

    // Phase 2: Add 3rd pair (6 wings total)
    if (this.wingsCount >= 6) {
      this.drawWingPair(ctx, -0.2 + flap * 0.5, 0.88, '#fed7aa', '#ea580c', 75);
    }

    // Phase 3: Add 4th pair (8 wings total - Celestial Vortex)
    if (this.wingsCount >= 8) {
      this.drawWingPair(ctx, -1.05 + flap * 1.2, 1.15, '#ffffff', '#fb923c', 95);
    }

    ctx.restore();
  }

  private drawWingPair(ctx: CanvasRenderingContext2D, baseAngle: number, scale: number, innerColor: string, outerColor: string, length: number) {
    [-1, 1].forEach(side => {
      ctx.save();
      ctx.translate(side * 18, -12);
      ctx.scale(side * scale, scale);
      ctx.rotate(baseAngle);

      // Feathered Wing Path
      const wingGrad = ctx.createLinearGradient(0, 0, length, -length * 0.5);
      wingGrad.addColorStop(0, '#ffffff');
      wingGrad.addColorStop(0.4, innerColor);
      wingGrad.addColorStop(1, outerColor);

      ctx.fillStyle = wingGrad;
      ctx.shadowColor = outerColor;
      ctx.shadowBlur = 16;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      // Primary feathers
      ctx.quadraticCurveTo(length * 0.5, -length * 0.6, length, -length * 0.4);
      ctx.lineTo(length * 0.85, -length * 0.2);
      ctx.lineTo(length * 0.95, -length * 0.1);
      ctx.lineTo(length * 0.7, 0);
      ctx.lineTo(length * 0.75, length * 0.1);
      ctx.quadraticCurveTo(length * 0.4, length * 0.2, 0, 0);
      ctx.closePath();
      ctx.fill();

      // Wing inner bone filigree
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(length * 0.4, -length * 0.35, length * 0.8, -length * 0.25);
      ctx.stroke();

      ctx.restore();
    });
  }

  private drawCelestialHair(ctx: CanvasRenderingContext2D) {
    ctx.save();
    const hairWave = Math.sin(this.floatTimer * 4) * 4;

    ctx.fillStyle = '#fef08a';
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 12;

    ctx.beginPath();
    ctx.moveTo(-10, -42);
    ctx.quadraticCurveTo(-26 + hairWave, -20, -32, 5);
    ctx.quadraticCurveTo(-22, 2, -14, -15);
    ctx.quadraticCurveTo(-18 + hairWave, -5, -24, 22);
    ctx.quadraticCurveTo(-14, 15, -6, -20);
    ctx.lineTo(6, -20);
    ctx.quadraticCurveTo(14, 15, 24, 22);
    ctx.quadraticCurveTo(18 + hairWave, -5, 14, -15);
    ctx.quadraticCurveTo(22, 2, 32, 5);
    ctx.quadraticCurveTo(26 + hairWave, -20, 10, -42);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawSeraphArmor(ctx: CanvasRenderingContext2D) {
    ctx.save();

    // 1. Head & Golden Mask / Visor
    const helmGrad = ctx.createLinearGradient(-12, -50, 12, -30);
    helmGrad.addColorStop(0, '#ffffff');
    helmGrad.addColorStop(0.5, '#fef08a');
    helmGrad.addColorStop(1, '#ca8a04');
    ctx.fillStyle = helmGrad;
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.lineTo(12, -44);
    ctx.lineTo(8, -32);
    ctx.lineTo(0, -28);
    ctx.lineTo(-8, -32);
    ctx.lineTo(-12, -44);
    ctx.closePath();
    ctx.fill();

    // Cyan glowing visor eyes
    ctx.fillStyle = '#38bdf8';
    ctx.shadowColor = '#0284c7';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(3, -40, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 2. Chestplate Armor with Intricate Filigree
    const chestGrad = ctx.createLinearGradient(-20, -25, 20, 15);
    chestGrad.addColorStop(0, '#f8fafc');
    chestGrad.addColorStop(0.4, '#e2e8f0');
    chestGrad.addColorStop(0.8, '#cbd5e1');
    chestGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = chestGrad;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(22, -18);
    ctx.lineTo(18, 12);
    ctx.lineTo(0, 22);
    ctx.lineTo(-18, 12);
    ctx.lineTo(-22, -18);
    ctx.closePath();
    ctx.fill();

    // Golden Armor Trim & Shoulder Pauldrons
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Pauldrons (Left & Right)
    [-1, 1].forEach(side => {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(side * 18, -24);
      ctx.lineTo(side * 34, -16);
      ctx.lineTo(side * 28, 2);
      ctx.lineTo(side * 16, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // 3. Flowing Lower Robes / Greaves
    const robeGrad = ctx.createLinearGradient(0, 15, 0, 58);
    robeGrad.addColorStop(0, '#ffffff');
    robeGrad.addColorStop(0.5, '#fef08a');
    robeGrad.addColorStop(1, '#ca8a04');
    ctx.fillStyle = robeGrad;
    ctx.beginPath();
    ctx.moveTo(-16, 16);
    ctx.lineTo(16, 16);
    ctx.quadraticCurveTo(24, 42, 14, 58);
    ctx.lineTo(0, 52);
    ctx.lineTo(-14, 58);
    ctx.quadraticCurveTo(-24, 42, -16, 16);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawChestCore(ctx: CanvasRenderingContext2D) {
    ctx.save();
    const corePulse = Math.sin(this.floatTimer * 6) * 0.25 + 0.75;
    const coreR = this.coreExposed ? 14 : 9;

    // Pulsing Divine Solar Core (Crystal Heart)
    const coreGrad = ctx.createRadialGradient(0, -4, 0, 0, -4, coreR * 1.6);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.35, '#fef08a');
    coreGrad.addColorStop(0.7, '#f97316');
    coreGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');

    ctx.fillStyle = coreGrad;
    ctx.shadowColor = this.coreExposed ? '#ef4444' : '#f59e0b';
    ctx.shadowBlur = this.coreExposed ? 26 : 14;

    ctx.beginPath();
    ctx.arc(0, -4, coreR * corePulse, 0, Math.PI * 2);
    ctx.fill();

    // Diamond Core Facets
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -4 - coreR);
    ctx.lineTo(coreR, -4);
    ctx.lineTo(0, -4 + coreR);
    ctx.lineTo(-coreR, -4);
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
  }

  private drawSeraphHalberd(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(22, 10);
    ctx.rotate(this.halberdAngle);

    // 1. Long Golden Staff Shaft
    const staffLength = this.isWeaponMerged ? 160 : 130;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3.5;
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(0, -staffLength * 0.55);
    ctx.lineTo(0, staffLength * 0.45);
    ctx.stroke();

    // 2. Central Sun Orb on Staff
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -staffLength * 0.15, 7, 0, Math.PI * 2);
    ctx.fill();

    // 3. Head Dual Crescent Blades
    const headY = -staffLength * 0.55;
    const bladeColor = this.isWeaponMerged ? '#f97316' : '#fde047';

    // Top Spear Tip
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, headY - 26);
    ctx.lineTo(5, headY);
    ctx.lineTo(-5, headY);
    ctx.closePath();
    ctx.fill();

    // Dual Crescent Scythe Wings
    [-1, 1].forEach(side => {
      ctx.fillStyle = bladeColor;
      ctx.shadowColor = bladeColor;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(0, headY);
      ctx.quadraticCurveTo(side * 28, headY - 14, side * 34, headY - 2);
      ctx.quadraticCurveTo(side * 18, headY + 12, 0, headY + 8);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    });

    // 4. Pommel Crescent Blade
    const pommelY = staffLength * 0.45;
    ctx.fillStyle = bladeColor;
    ctx.beginPath();
    ctx.moveTo(0, pommelY);
    ctx.lineTo(12, pommelY + 14);
    ctx.lineTo(0, pommelY + 22);
    ctx.lineTo(-12, pommelY + 14);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
