import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { BossPhase, BossAttackType } from './types';
import { AudioManager } from '../../audio/AudioManager';
import { PlayerMemoryTracker } from './PlayerMemoryTracker';
import { Particle } from '../engine';
import { AKGroundWave, AKSpearRain, AKBlackSphere, AKVoidShard } from './AKProjectiles';
import { BaseBoss } from './BaseBoss';
import { AntiRepetitionSelector, BossHudMetadata, Rect, formatBossPhaseTitle, rectsIntersect } from './BossShared';
import { renderAbsoluteKnightBoss } from './renderers/AbsoluteKnightRenderer';
import { ParrySystem } from './ParrySystem';
import { DamageSystem } from '../damage/DamageSystem';

interface Afterimage {
  x: number;
  y: number;
  alpha: number;
  facing: number;
  isShadow: boolean;
}

const KNIGHT_PHASE_TITLES: Partial<Record<BossPhase, string>> = {
  [BossPhase.PHASE_1]: 'Fase I • Mestre da Espada',
  [BossPhase.PHASE_2]: 'Fase II • O Despertar do Vazio',
  [BossPhase.PHASE_3]: 'Fase III • O Vazio Alado',
  [BossPhase.DEFEATED]: 'O Receptáculo Caiu'
};

const KNIGHT_DREAM_QUOTES = [
  '...Sem mente para pensar...',
  '...Sem vontade para quebrar...',
  '...Sem voz para clamar sofrimento...',
  '...Nascido de Deus e do Vazio...',
  '...Irmão... sele o destino...'
];

export class AbsoluteKnightAI extends BaseBoss {
  readonly bossId = 'absolute_knight';

  override x: number = 800;
  override y: number = GAME_HEIGHT - 50;
  override width: number = 55;
  override height: number = 85;
  facing: number = -1;

  override health: number = 2500;
  override maxHealth: number = 2500;
  override phase: BossPhase = BossPhase.PHASE_1;
  private atomicEnabled: boolean = false;

  memoryTracker: PlayerMemoryTracker = new PlayerMemoryTracker();

  // Projectiles specific to Absolute Knight
  groundWaves: AKGroundWave[] = [];
  spearRains: AKSpearRain[] = [];
  blackSpheres: AKBlackSphere[] = [];
  voidShards: AKVoidShard[] = [];

  // Visual Telegraph System
  telegraphType: 'NONE' | 'RUSH' | 'SLASH' | 'UPPERCUT' | 'PARRY' | 'DIVE' | 'GROUND_WAVE' | 'VOID_SPHERE' | 'SPEAR_RAIN' = 'NONE';
  telegraphTimer: number = 0;
  telegraphMaxTimer: number = 0.26;
  telegraphAimX: number = 0;
  telegraphAimY: number = 0;

  teleportTargetX: number = 800;
  teleportTargetY: number = GAME_HEIGHT - 50;
  teleportTimer: number = 0;

  // Knight specific physics & state
  vx: number = 0;
  vy: number = 0;
  isGrounded: boolean = true;

  currentAttack: BossAttackType = BossAttackType.IDLE;
  attackCooldown: number = 1.15;

  isParryable: boolean = false;
  parryStaggerTimer: number = 0;
  hasUnlockedWings: boolean = false;
  isPhase2Transforming: boolean = false;
  isPhase3Transforming: boolean = false;
  isAerialHovering: boolean = false;
  hoverTargetY: number = GAME_HEIGHT - 240;
  damageSinceStagger: number = 0;
  lastTrackedHealth: number = 2500;
  wingBurstTimer: number = 0;
  wingAngle: number = 0;

  // Animation & Visual FX
  afterimages: Afterimage[] = [];
  particles: Particle[] = [];
  slashHitbox: { x: number; y: number; w: number; h: number; active: boolean; life: number; type?: string } = {
    x: 0,
    y: 0,
    w: 0,
    h: 0,
    active: false,
    life: 0
  };
  bossNailAngle: number = 2.1;
  bossNailTargetAngle: number = 2.1;
  bossNailTrail: { angle: number; alpha: number }[] = [];
  capeWaveTime: number = 0;

  // Adaptive selector & combo tracking
  private attackSelector = new AntiRepetitionSelector<BossAttackType>(3, 0.1, 0.25);
  comboCount: number = 0;
  maxCombos: number = 2;

  constructor() {
    super();
    this.phase = BossPhase.PHASE_1;
    this.lastTrackedHealth = this.health;
  }

  override isAtomicMode(): boolean {
    return this.atomicEnabled;
  }

  override getHudMetadata(): BossHudMetadata {
    return {
      name: this.atomicEnabled ? 'Cavaleiro Absoluto • Atômico' : 'Cavaleiro Absoluto',
      title: formatBossPhaseTitle(this.phase, KNIGHT_PHASE_TITLES, 'Fase I • Mestre da Espada'),
      theme: this.atomicEnabled ? 'atomic' : 'knight'
    };
  }

  override getDreamDialogue(): string {
    return KNIGHT_DREAM_QUOTES[Math.floor(Math.random() * KNIGHT_DREAM_QUOTES.length)];
  }

  override onPlayerDash(facing: number): void {
    this.memoryTracker.recordDash(facing);
  }

  override onPlayerNailHit(player: any, engine: any): void {
    ParrySystem.checkParry(player, this, engine);
  }

  override getHitbox(): Rect | null {
    if (this.isDefeated) return null;
    if (this.isTeleporting && this.teleportAlpha < 0.3) return null;
    return { x: this.x - this.width / 2, y: this.y - this.height, w: this.width, h: this.height };
  }

  takeDamage(_amount: number, _isNail: boolean = true) {
    // Damage handled centrally by DamageSystem
  }

  override triggerDefeat(): void {
    this.isDefeated = true;
    this.phase = BossPhase.DEFEATED;
    this.currentAttack = BossAttackType.IDLE;
    this.slashHitbox.active = false;
    this.vx = 0;
    this.vy = 0;
    AudioManager.playFinalClimax();
  }

  override processPhaseThresholds(): { died: boolean; staggered: boolean } {
    if (this.health <= 0) {
      this.triggerDefeat();
      return { died: true, staggered: false };
    }

    // Track cumulative damage for natural Hollow Knight-style stagger/heal windows
    const dealt = Math.max(0, this.lastTrackedHealth - this.health);
    this.lastTrackedHealth = this.health;
    if (!this.isStaggered) {
      this.damageSinceStagger += dealt;
    }

    const p2Threshold = Math.round(this.maxHealth * 0.65);
    const p3Threshold = Math.round(this.maxHealth * 0.32);

    if (this.phase === BossPhase.PHASE_1 && this.health <= p2Threshold) {
      this.phase = BossPhase.PHASE_2;
      this.hasUnlockedWings = true;
      this.isPhase2Transforming = true;
      this.wingBurstTimer = 1.7;
      this.isAerialHovering = true;
      this.maxCombos = 2;
      this.damageSinceStagger = 0;
      this.currentAttack = BossAttackType.IDLE;
      this.slashHitbox.active = false;
      this.vx = 0;
      this.vy = 0;
      AudioManager.playBossStagger();
      AudioManager.playPhaseMusic(BossPhase.PHASE_2);
      return { died: false, staggered: true };
    } else if (this.phase === BossPhase.PHASE_2 && this.health <= p3Threshold) {
      this.phase = BossPhase.PHASE_3;
      this.isPhase3Transforming = true;
      this.wingBurstTimer = 1.4;
      this.hasUnlockedWings = true;
      this.isAerialHovering = true;
      this.maxCombos = 3;
      this.damageSinceStagger = 0;
      this.currentAttack = BossAttackType.IDLE;
      this.slashHitbox.active = false;
      this.vx = 0;
      this.vy = 0;
      AudioManager.playBossStagger();
      AudioManager.playPhaseMusic(BossPhase.PHASE_3);
      return { died: false, staggered: true };
    }

    // Natural mid-phase stagger window so the player can safely Focus/Heal!
    const staggerLimit = this.atomicEnabled ? 620 : 520;
    if (this.damageSinceStagger >= staggerLimit && !this.isStaggered && !this.isPhase2Transforming && !this.isPhase3Transforming) {
      this.damageSinceStagger = 0;
      this.triggerHealStagger(1.8);
      return { died: false, staggered: true };
    }

    return { died: false, staggered: false };
  }

  triggerHealStagger(duration: number = 2.25) {
    this.isStaggered = true;
    this.isAerialHovering = false;
    this.parryStaggerTimer = duration;
    this.currentAttack = BossAttackType.IDLE;
    this.slashHitbox.active = false;
    this.telegraphTimer = 0;
    this.telegraphType = 'NONE';
    this.isParryable = false;
    this.vx = -this.facing * 260;
    this.vy = -120;
    this.isGrounded = false;
    this.comboCount = 0;
    AudioManager.playBossStagger();
    this.spawnDust(this.x, this.y, 28);
  }

  override enableAtomic(): void {
    this.atomicEnabled = true;
    this.maxHealth = 3200;
    this.health = 3200;
    this.lastTrackedHealth = 3200;
    this.maxCombos = 3;
    this.attackCooldown = 0.6;
  }

  override update(dt: number, px: number, py: number, pvx: number, pvy: number): void {
    if (this.isDefeated) {
      this.stateTimer += dt;
      return;
    }

    this.stateTimer += dt;
    if (this.whiteFlashTimer > 0) this.whiteFlashTimer -= dt;
    if (this.telegraphTimer > 0) this.telegraphTimer -= dt;
    this.memoryTracker.recordSnapshot(px, py, pvx, pvy, 1, true, this.x, this.y, this.facing, dt);

    if (this.slashHitbox.active) {
      this.slashHitbox.life -= dt;
      if (this.slashHitbox.life <= 0) {
        this.slashHitbox.active = false;
      }
    }

    if (this.isPhase2Transforming || this.isPhase3Transforming) {
      this.wingBurstTimer -= dt;
      this.wingAngle += dt * (this.isPhase3Transforming ? 16 : 11);

      const floatY = this.isPhase3Transforming ? GAME_HEIGHT - 300 : GAME_HEIGHT - 245;
      if (this.y > floatY) {
        this.y -= 150 * dt;
      } else {
        this.y = floatY + Math.sin(this.stateTimer * 5) * 6;
      }
      this.vx = 0;
      this.vy = 0;
      this.isGrounded = false;

      if (Math.random() < 0.55) {
        const sparkColor = this.isPhase3Transforming
          ? (Math.random() < 0.5 ? '#fde047' : '#f97316')
          : (Math.random() < 0.5 ? '#fb923c' : '#0f172a');
        this.particles.push(new Particle(
          this.x + (Math.random() - 0.5) * 110,
          this.y - 45 + (Math.random() - 0.5) * 110,
          (Math.random() - 0.5) * 240,
          (Math.random() - 0.5) * 240,
          sparkColor,
          Math.random() * 4 + 2,
          0.55,
          0.55,
          'circle'
        ));
      }

      if (this.wingBurstTimer <= 0) {
        this.isPhase2Transforming = false;
        this.isPhase3Transforming = false;
        this.isAerialHovering = true;
        this.vy = 0;
        this.isGrounded = false;
        this.attackCooldown = 0.95;
        this.currentAttack = BossAttackType.IDLE;
        this.spawnDust(this.x, GAME_HEIGHT - 50, 26);
      }
      return;
    }

    if (this.isTeleporting) {
      this.teleportTimer += dt;
      if (this.teleportTimer < 0.2) {
        this.teleportAlpha = Math.max(0, 1 - this.teleportTimer / 0.2);
      } else if (this.teleportTimer < 0.25) {
        this.x = this.teleportTargetX;
        this.y = this.teleportTargetY;
        this.facing = px >= this.x ? 1 : -1;
      } else if (this.teleportTimer < 0.45) {
        this.teleportAlpha = Math.min(1, (this.teleportTimer - 0.25) / 0.2);
      } else {
        this.isTeleporting = false;
        this.teleportAlpha = 1;
        this.teleportTimer = 0;
        this.attackCooldown = 0.3;
        this.currentAttack = BossAttackType.IDLE;
      }
      return;
    }

    for (let i = this.groundWaves.length - 1; i >= 0; i--) {
      this.groundWaves[i].update(dt);
      if (!this.groundWaves[i].active) this.groundWaves.splice(i, 1);
    }
    for (let i = this.spearRains.length - 1; i >= 0; i--) {
      this.spearRains[i].update(dt);
      if (!this.spearRains[i].active) this.spearRains.splice(i, 1);
    }
    for (let i = this.blackSpheres.length - 1; i >= 0; i--) {
      const s = this.blackSpheres[i];
      s.update(dt, px, py);
      if (!s.active) {
        if (s.shouldBurst) {
          this.burstSphereShards(s.x, s.y);
        }
        this.blackSpheres.splice(i, 1);
      }
    }
    for (let i = this.voidShards.length - 1; i >= 0; i--) {
      this.voidShards[i].update(dt);
      if (!this.voidShards[i].active) this.voidShards.splice(i, 1);
    }

    const shouldHover =
      !this.isStaggered &&
      (this.phase === BossPhase.PHASE_2 || this.phase === BossPhase.PHASE_3) &&
      this.isAerialHovering &&
      this.currentAttack !== BossAttackType.AK_WING_DIVE &&
      this.currentAttack !== BossAttackType.AK_GROUND_WAVE &&
      this.currentAttack !== BossAttackType.LEAP_REPOSITION &&
      this.currentAttack !== BossAttackType.CLOSE_GRAB &&
      this.currentAttack !== BossAttackType.PARRY_STANCE;

    if (shouldHover) {
      this.hoverTargetY =
        (this.phase === BossPhase.PHASE_3 ? GAME_HEIGHT - 275 : GAME_HEIGHT - 210) +
        Math.sin(this.stateTimer * 3.1) * 26;
      const dy = this.hoverTargetY - this.y;
      this.vy += (dy * 7.5 - this.vy * 4.5) * dt;
      this.isGrounded = false;
    } else if (!this.isGrounded) {
      this.vy += 2400 * dt;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const floorY = GAME_HEIGHT - 50;
    if (this.y >= floorY) {
      if (!this.isGrounded && Math.abs(this.vy) > 200) {
        this.spawnDust(this.x, floorY, 15);
      }
      this.y = floorY;
      this.vy = 0;
      this.isGrounded = true;
      if (this.currentAttack === BossAttackType.IDLE) {
        this.vx *= Math.pow(0.01, dt);
      }
    }

    const minX = 90;
    const maxX = GAME_WIDTH - 90;
    if (this.x <= minX) {
      this.x = minX;
      if (this.vx < 0) {
        this.vx = 0;
        if (this.currentAttack === BossAttackType.DASH_REPOSITION || this.currentAttack === BossAttackType.AK_LASER_DASH) {
          this.endAttack(0.2);
        }
      }
    } else if (this.x >= maxX) {
      this.x = maxX;
      if (this.vx > 0) {
        this.vx = 0;
        if (this.currentAttack === BossAttackType.DASH_REPOSITION || this.currentAttack === BossAttackType.AK_LASER_DASH) {
          this.endAttack(0.2);
        }
      }
    }

    if (Math.abs(this.vx) > 300 || Math.abs(this.vy) > 300 || this.currentAttack === BossAttackType.AK_LASER_DASH) {
      if (Math.random() < 0.6) {
        this.afterimages.push({
          x: this.x,
          y: this.y,
          alpha: 0.6,
          facing: this.facing,
          isShadow: this.currentAttack === BossAttackType.AK_LASER_DASH || this.currentAttack === BossAttackType.WING_AIR_DODGE
        });
      }
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 3.5;
      if (this.afterimages[i].alpha <= 0) {
        this.afterimages.splice(i, 1);
      }
    }

    if (this.particles.length > 60) {
      this.particles.splice(0, this.particles.length - 40);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.update(dt);
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    if (this.parryStaggerTimer > 0) {
      this.parryStaggerTimer -= dt;
      this.isParryable = false;
      if (this.parryStaggerTimer <= 0) {
        this.isStaggered = false;
        this.attackCooldown = 0.5;
        this.currentAttack = BossAttackType.IDLE;
      }
      return;
    }

    if (this.currentAttack === BossAttackType.IDLE) {
      this.facing = px >= this.x ? 1 : -1;
      const distToPlayer = Math.abs(px - this.x);

      if (this.isGrounded) {
        let pursueSpeed = 190;
        let spacingSpeed = 120;
        if (this.phase === BossPhase.PHASE_2) {
          pursueSpeed = 240;
          spacingSpeed = 150;
        } else if (this.phase === BossPhase.PHASE_3) {
          pursueSpeed = 300;
          spacingSpeed = 185;
        }

        if (distToPlayer > 170) {
          this.vx = this.facing * pursueSpeed;
        } else if (distToPlayer < 80) {
          this.vx = -this.facing * spacingSpeed;
        } else {
          this.vx *= Math.pow(0.001, dt);
        }
      } else if (this.isAerialHovering) {
        // Winged gliding reposition in Phase 2 & 3
        const desiredDist = this.phase === BossPhase.PHASE_3 ? 280 : 240;
        const glideSpeed = this.phase === BossPhase.PHASE_3 ? 290 : 220;
        if (distToPlayer > desiredDist + 80) {
          this.vx += (this.facing * glideSpeed - this.vx) * Math.min(1, dt * 4);
        } else if (distToPlayer < desiredDist - 90) {
          this.vx += (-this.facing * glideSpeed * 0.85 - this.vx) * Math.min(1, dt * 4);
        } else {
          this.vx += (Math.sin(this.stateTimer * 2.2) * 90 - this.vx) * Math.min(1, dt * 3);
        }
      }
      this.attackCooldown -= dt;
      if (this.attackCooldown <= 0) {
        this.chooseNextAttack(px, py, pvy);
      }
    } else {
      this.updateAttack(dt, px, py);
    }

    this.capeWaveTime += dt;

    if (this.currentAttack === BossAttackType.UPWARD_SWORD_STRIKE) {
      this.bossNailTargetAngle = -1.55;
    } else if (this.currentAttack === BossAttackType.PARRY_STANCE) {
      this.bossNailTargetAngle = -0.92;
    } else if (this.currentAttack === BossAttackType.AK_LASER_DASH) {
      this.bossNailTargetAngle = 0.05;
    } else if (this.currentAttack === BossAttackType.AK_WING_DIVE) {
      this.bossNailTargetAngle = 1.57;
    } else if (this.slashHitbox.active) {
      this.bossNailTargetAngle = 0.25;
    } else {
      this.bossNailTargetAngle = 2.15 + Math.sin(this.stateTimer * 4) * 0.08;
    }
    this.bossNailAngle += (this.bossNailTargetAngle - this.bossNailAngle) * Math.min(1, dt * 14);

    if (this.slashHitbox.active || this.currentAttack === BossAttackType.AK_LASER_DASH) {
      this.bossNailTrail.push({ angle: this.bossNailAngle, alpha: 0.9 });
      if (this.bossNailTrail.length > 5) this.bossNailTrail.shift();
    } else if (this.bossNailTrail.length > 0) {
      for (let i = this.bossNailTrail.length - 1; i >= 0; i--) {
        this.bossNailTrail[i].alpha -= dt * 6;
        if (this.bossNailTrail[i].alpha <= 0) this.bossNailTrail.splice(i, 1);
      }
    }
  }

  triggerParryStagger(duration: number = 0.8) {
    this.isStaggered = true;
    this.parryStaggerTimer = duration;
    this.vx = -this.facing * 400;
    this.vy = -200;
    this.isGrounded = false;
    this.slashHitbox.active = false;
    this.comboCount = 0;
    AudioManager.playNailHit();
    this.spawnDust(this.x, this.y, 25);
  }

  triggerShadowTeleport(targetX: number, targetY: number = GAME_HEIGHT - 50) {
    this.isTeleporting = true;
    this.teleportTimer = 0;
    this.teleportTargetX = Math.max(120, Math.min(GAME_WIDTH - 120, targetX));
    this.teleportTargetY = targetY;
    this.vx = 0;
    this.vy = 0;
    this.slashHitbox.active = false;
    AudioManager.playDash();
    this.spawnDust(this.x, this.y, 20);
  }

  private chooseNextAttack(px: number, py: number, pvy: number) {
    const isNearLeftWall = this.x <= 200;
    const isNearRightWall = this.x >= GAME_WIDTH - 200;

    if ((isNearLeftWall || isNearRightWall) && Math.random() < 0.6) {
      const targetX = GAME_WIDTH / 2 + (Math.random() - 0.5) * 300;
      this.triggerShadowTeleport(targetX);
      return;
    }

    const isPlayerAbove = this.memoryTracker.isPlayerComingFromAbove(px, py, pvy, this.x, this.y);
    const avgDist = this.memoryTracker.getAverageDistance();
    const isAirborneExcessive = this.memoryTracker.isPlayerAirborneExcessive();
    const isBehind = this.memoryTracker.isPlayerBehindBoss(px, this.x, this.facing);
    const repeatedDash = this.memoryTracker.getRepeatedDashDirection();

    const weights: Partial<Record<BossAttackType, number>> = {
      [BossAttackType.DASH_REPOSITION]: 12,
      [BossAttackType.LEAP_REPOSITION]: 12,
      [BossAttackType.CLOSE_GRAB]: 14,
      [BossAttackType.UPWARD_SWORD_STRIKE]: 12,
      [BossAttackType.PARRY_STANCE]: 8,
      [BossAttackType.AK_GROUND_WAVE]: 12,
      [BossAttackType.AK_LASER_DASH]: 10,
      [BossAttackType.AK_BLACK_SPHERE]: 8
    };

    if (this.phase === BossPhase.PHASE_2) {
      weights[BossAttackType.AK_SPEAR_RAIN] = 20;
      weights[BossAttackType.AK_LASER_DASH] = 18;
      weights[BossAttackType.AK_WING_DIVE] = 18;
      weights[BossAttackType.AK_BLACK_SPHERE] = 14;
      weights[BossAttackType.WING_AIR_DODGE] = 10;
    }
    if (this.phase === BossPhase.PHASE_3) {
      weights[BossAttackType.AK_SPEAR_RAIN] = 22;
      weights[BossAttackType.AK_LASER_DASH] = 20;
      weights[BossAttackType.WING_AIR_DODGE] = 18;
      weights[BossAttackType.AK_WING_DIVE] = 28;
      weights[BossAttackType.AK_BLACK_SPHERE] = 18;
      weights[BossAttackType.CLOSE_GRAB] = 6;
    }

    if (isPlayerAbove) {
      if (this.hasUnlockedWings) {
        weights[BossAttackType.WING_AIR_DODGE] = (weights[BossAttackType.WING_AIR_DODGE] ?? 0) + 40;
      } else {
        weights[BossAttackType.UPWARD_SWORD_STRIKE] = (weights[BossAttackType.UPWARD_SWORD_STRIKE] ?? 0) + 50;
        weights[BossAttackType.DASH_REPOSITION] = (weights[BossAttackType.DASH_REPOSITION] ?? 0) + 30;
      }
    }

    if (avgDist > 450) {
      weights[BossAttackType.AK_BLACK_SPHERE] = (weights[BossAttackType.AK_BLACK_SPHERE] ?? 0) + 30;
      weights[BossAttackType.AK_LASER_DASH] = (weights[BossAttackType.AK_LASER_DASH] ?? 0) + 30;
      weights[BossAttackType.DASH_REPOSITION] = (weights[BossAttackType.DASH_REPOSITION] ?? 0) + 20;
      weights[BossAttackType.CLOSE_GRAB] = 0;
      weights[BossAttackType.UPWARD_SWORD_STRIKE] = 0;
    } else if (avgDist < 160) {
      weights[BossAttackType.CLOSE_GRAB] = (weights[BossAttackType.CLOSE_GRAB] ?? 0) + 45;
      weights[BossAttackType.PARRY_STANCE] = (weights[BossAttackType.PARRY_STANCE] ?? 0) + 25;
      weights[BossAttackType.AK_GROUND_WAVE] = (weights[BossAttackType.AK_GROUND_WAVE] ?? 0) + 20;
      weights[BossAttackType.AK_BLACK_SPHERE] = 0;
    }

    if (isAirborneExcessive) {
      weights[BossAttackType.UPWARD_SWORD_STRIKE] = (weights[BossAttackType.UPWARD_SWORD_STRIKE] ?? 0) + 35;
      if (this.phase !== BossPhase.PHASE_1) {
        weights[BossAttackType.AK_SPEAR_RAIN] = (weights[BossAttackType.AK_SPEAR_RAIN] ?? 0) + 30;
      }
    }

    if (isBehind) {
      weights[BossAttackType.DASH_REPOSITION] = (weights[BossAttackType.DASH_REPOSITION] ?? 0) + 25;
      weights[BossAttackType.CLOSE_GRAB] = (weights[BossAttackType.CLOSE_GRAB] ?? 0) + 15;
    }

    if (repeatedDash !== null) {
      weights[BossAttackType.AK_BLACK_SPHERE] = (weights[BossAttackType.AK_BLACK_SPHERE] ?? 0) + 25;
      weights[BossAttackType.AK_LASER_DASH] = (weights[BossAttackType.AK_LASER_DASH] ?? 0) + 25;
    }

    const chosen = this.attackSelector.pick(weights, BossAttackType.DASH_REPOSITION);
    this.currentAttack = chosen;
    this.stateTimer = 0;
    this.isParryable = false;

    this.telegraphMaxTimer = this.phase === BossPhase.PHASE_3 ? 0.32 : 0.40;
    this.telegraphTimer = this.telegraphMaxTimer;
    this.telegraphAimX = px;
    this.telegraphAimY = py;

    switch (chosen) {
      case BossAttackType.DASH_REPOSITION:
      case BossAttackType.AK_LASER_DASH:
        this.telegraphType = 'RUSH';
        break;
      case BossAttackType.CLOSE_GRAB:
        this.telegraphType = 'SLASH';
        break;
      case BossAttackType.UPWARD_SWORD_STRIKE:
        this.telegraphType = 'UPPERCUT';
        break;
      case BossAttackType.PARRY_STANCE:
        this.telegraphType = 'PARRY';
        break;
      case BossAttackType.AK_WING_DIVE:
        this.telegraphType = 'DIVE';
        break;
      case BossAttackType.AK_GROUND_WAVE:
        this.telegraphType = 'GROUND_WAVE';
        break;
      case BossAttackType.AK_BLACK_SPHERE:
        this.telegraphType = 'VOID_SPHERE';
        break;
      case BossAttackType.AK_SPEAR_RAIN:
        this.telegraphType = 'SPEAR_RAIN';
        break;
      default:
        this.telegraphType = 'NONE';
        break;
    }

    if (this.telegraphType !== 'NONE') {
      AudioManager.playBossTelegraph(this.phase === BossPhase.PHASE_3 ? 0.96 : 0.86);
    }

    this.memoryTracker.recordAction(chosen);

    switch (chosen) {
      case BossAttackType.DASH_REPOSITION:
        this.facing = px >= this.x ? 1 : -1;
        if (this.x < 150) this.facing = 1;
        if (this.x > GAME_WIDTH - 150) this.facing = -1;
        this.vx = this.facing * 1050;
        AudioManager.playDash();
        break;
      case BossAttackType.LEAP_REPOSITION: {
        this.facing = px >= this.x ? 1 : -1;
        this.vy = -850;
        let targetXLeap = px + (px >= this.x ? -60 : 60);
        targetXLeap = Math.max(120, Math.min(GAME_WIDTH - 120, targetXLeap));
        this.vx = (targetXLeap - this.x) * 1.6;
        this.isGrounded = false;
        AudioManager.playDash();
        break;
      }
      case BossAttackType.CLOSE_GRAB:
        this.facing = px >= this.x ? 1 : -1;
        this.vx = this.facing * 150;
        break;
      case BossAttackType.UPWARD_SWORD_STRIKE:
        this.facing = px >= this.x ? 1 : -1;
        this.vx = 0;
        break;
      case BossAttackType.PARRY_STANCE:
        this.facing = px >= this.x ? 1 : -1;
        this.vx = 0;
        break;
      case BossAttackType.WING_AIR_DODGE: {
        this.vy = -650;
        let dodgeDir = px > this.x ? -1 : 1;
        if (this.x < 200) dodgeDir = 1;
        if (this.x > GAME_WIDTH - 200) dodgeDir = -1;
        this.vx = dodgeDir * 650;
        this.isGrounded = false;
        AudioManager.playDash();
        break;
      }
      case BossAttackType.AK_WING_DIVE: {
        this.vy = -950;
        const diveTarget = Math.max(120, Math.min(GAME_WIDTH - 120, px));
        this.vx = (diveTarget - this.x) * 1.4;
        this.isGrounded = false;
        AudioManager.playDash();
        break;
      }
      case BossAttackType.AK_LASER_DASH:
        this.facing = px >= this.x ? 1 : -1;
        if (this.x < 150) this.facing = 1;
        if (this.x > GAME_WIDTH - 150) this.facing = -1;
        this.vy = -180;
        this.isGrounded = false;
        break;
      case BossAttackType.AK_BLACK_SPHERE:
        this.facing = px >= this.x ? 1 : -1;
        this.vx = 0;
        break;
      case BossAttackType.AK_GROUND_WAVE:
        this.facing = px >= this.x ? 1 : -1;
        this.vy = -400;
        this.isGrounded = false;
        break;
      case BossAttackType.AK_SPEAR_RAIN:
        this.vx = 0;
        this.vy = 0;
        AudioManager.playSound('apply');
        break;
    }
  }

  private updateAttack(dt: number, px: number, py: number) {
    switch (this.currentAttack) {
      case BossAttackType.DASH_REPOSITION:
        if (this.stateTimer > 0.22) {
          this.vx = 0;
          this.endAttack(0.2);
        }
        break;

      case BossAttackType.LEAP_REPOSITION:
        if (this.isGrounded && this.stateTimer > 0.35) {
          this.slashHitbox = { x: this.x + this.facing * 50 - 50, y: this.y - 50, w: 100, h: 90, active: true, life: 0.22, type: 'leap_slash' };
          AudioManager.playNailHit();
          this.spawnDust(this.x, this.y, 20);
          this.vx = 0;
          this.endAttack(0.5);
        }
        break;

      case BossAttackType.CLOSE_GRAB:
        if (this.stateTimer > 0.12 && this.stateTimer < 0.22) {
          this.isParryable = true;
        }
        if (this.stateTimer > 0.22 && !this.slashHitbox.active && this.stateTimer < 0.35) {
          this.isParryable = false;
          this.slashHitbox = { x: this.x + this.facing * 70 - 45, y: this.y - 50, w: 110, h: 90, active: true, life: 0.22, type: 'horizontal_slash' };
          AudioManager.playNailHit();
          this.vx = this.facing * 350;
        }
        if (this.stateTimer > 0.55) {
          this.vx = 0;
          this.endAttack(0.35);
        }
        break;

      case BossAttackType.UPWARD_SWORD_STRIKE:
        if (this.stateTimer > 0.15 && this.stateTimer < 0.3) {
          this.isParryable = true;
        }
        if (this.stateTimer > 0.3 && !this.slashHitbox.active && this.stateTimer < 0.45) {
          this.isParryable = false;
          this.slashHitbox = { x: this.x - 55, y: this.y - 150, w: 110, h: 140, active: true, life: 0.28, type: 'upward_strike' };
          AudioManager.playNailHit();
          this.vy = -350;
          this.isGrounded = false;
        }
        if (this.stateTimer > 0.75) {
          this.endAttack(0.45);
        }
        break;

      case BossAttackType.PARRY_STANCE:
        this.isParryable = true;
        if (this.stateTimer > 1.1) {
          this.isParryable = false;
          this.endAttack(0.25);
        }
        break;

      case BossAttackType.WING_AIR_DODGE:
        if (this.stateTimer > 0.35) {
          this.endAttack(0.25);
        }
        break;

      case BossAttackType.AK_WING_DIVE:
        if (this.stateTimer > 0.35 && this.stateTimer < 0.45) {
          this.vy = 0;
          this.vx = 0;
        }
        if (this.stateTimer > 0.45 && this.stateTimer < 0.55) {
          this.vy = 1600;
          this.slashHitbox = { x: this.x - 75, y: this.y - 10, w: 150, h: 130, active: true, life: 0.35, type: 'wing_dive' };
        }
        if (this.isGrounded && this.stateTimer > 0.55) {
          AudioManager.playNailHit();
          this.spawnDust(this.x, this.y, 30);
          this.groundWaves.push(new AKGroundWave(this.x, this.y, 1));
          this.groundWaves.push(new AKGroundWave(this.x, this.y, -1));
          this.endAttack(0.7);
        }
        break;

      case BossAttackType.AK_LASER_DASH:
        if (this.stateTimer > 0.25 && this.stateTimer < 0.35) {
          this.vy = 0;
          this.vx = this.facing * 1850;
          this.slashHitbox = { x: this.x - 50, y: this.y - 65, w: 100, h: 70, active: true, life: 0.22, type: 'laser_dash' };
          AudioManager.playDash();
        }
        if (this.stateTimer > 0.55) {
          this.vx = 0;
          this.endAttack(0.5);
        }
        break;

      case BossAttackType.AK_GROUND_WAVE:
        if (this.isGrounded && this.stateTimer > 0.35 && this.stateTimer < 0.45) {
          this.groundWaves.push(new AKGroundWave(this.x + this.facing * 40, this.y, this.facing));
          if (this.phase === BossPhase.PHASE_2 || this.phase === BossPhase.PHASE_3) {
            this.groundWaves.push(new AKGroundWave(this.x - this.facing * 40, this.y, -this.facing));
          }
          AudioManager.playNailHit();
          this.spawnDust(this.x + this.facing * 40, this.y, 15);
          this.slashHitbox = { x: this.x + this.facing * 40 - 25, y: this.y - 30, w: 70, h: 70, active: true, life: 0.22, type: 'ground_wave' };
          this.endAttack(0.45);
        }
        break;

      case BossAttackType.AK_BLACK_SPHERE:
        if (this.stateTimer > 0.45 && this.stateTimer < 0.55) {
          this.blackSpheres.push(new AKBlackSphere(this.x, this.y - 60, px, py));
          if (this.phase === BossPhase.PHASE_3) {
            this.blackSpheres.push(new AKBlackSphere(this.x - this.facing * 35, this.y - 110, px, py - 40));
          }
          AudioManager.playSound('apply');
          this.endAttack(0.55);
        }
        break;

      case BossAttackType.AK_SPEAR_RAIN:
        if (this.stateTimer > 0.3 && this.stateTimer < 0.4) {
          const spearCount = this.phase === BossPhase.PHASE_3 ? 8 : 6;
          for (let i = 0; i < spearCount; i++) {
            this.spearRains.push(new AKSpearRain(px + (Math.random() - 0.5) * 650, 50 + Math.random() * -200));
          }
          this.endAttack(0.75);
        }
        break;
    }
  }

  private endAttack(baseCooldown: number) {
    this.comboCount++;
    this.currentAttack = BossAttackType.IDLE;

    // Alternate hovering and grounded duel windows in Phase 2/3 for dramatic variety & fair punishes
    if (this.phase === BossPhase.PHASE_2) {
      if (this.comboCount === 0 || Math.random() < 0.65) {
        this.isAerialHovering = true;
      } else {
        this.isAerialHovering = false;
      }
    } else if (this.phase === BossPhase.PHASE_3) {
      this.isAerialHovering = Math.random() < 0.78;
    } else {
      this.isAerialHovering = false;
    }

    const chainChance = this.phase === BossPhase.PHASE_3 ? 0.68 : this.phase === BossPhase.PHASE_2 ? 0.54 : 0.34;
    const speedFactor = this.phase === BossPhase.PHASE_3 ? 0.72 : this.phase === BossPhase.PHASE_2 ? 0.80 : 1.05;

    if (this.comboCount < this.maxCombos && Math.random() < chainChance) {
      this.attackCooldown = this.phase === BossPhase.PHASE_3 ? 0.18 : 0.24;
    } else {
      this.comboCount = 0;
      this.attackCooldown = Math.max(0.38, baseCooldown * speedFactor + 0.12 + Math.random() * 0.20);
    }
    this.isParryable = false;
  }

  private burstSphereShards(sx: number, sy: number) {
    const baseAng = Math.random() * Math.PI * 2;
    for (let k = 0; k < 6; k++) {
      this.voidShards.push(new AKVoidShard(sx, sy, baseAng + (k * Math.PI * 2) / 6, 520));
    }
    this.spawnDust(sx, sy, 8);
  }

  private spawnDust(x: number, y: number, count: number = 15) {
    for (let i = 0; i < count; i++) {
      this.particles.push(new Particle(
        x + (Math.random() - 0.5) * 60,
        y - Math.random() * 10,
        (Math.random() - 0.5) * 200,
        -Math.random() * 150 - 50,
        Math.random() < 0.5 ? '#e2e8f0' : '#475569',
        Math.random() * 4 + 2,
        0.5,
        0.5,
        'circle'
      ));
    }
  }

  checkHit(hx: number, hy: number, hw: number, hh: number): boolean {
    if (this.isTeleporting && this.teleportAlpha < 0.3) return false;
    const rx = this.x - this.width / 2;
    const ry = this.y - this.height;
    return hx < rx + this.width && hx + hw > rx && hy < ry + this.height && hy + hh > ry;
  }

  override checkPlayerHazardCollisions(engine: any, isShadeInvuln: boolean): void {
    const player = engine.player;
    const mods = engine.modifiers;

    // Body Contact (disabled during stagger so player can safely heal!)
    if (!this.isStaggered && this.checkHit(player.x, player.y, player.w, player.h)) {
      const knockDir = player.x < this.x ? -300 : 300;
      DamageSystem.applyDamageToPlayer(player, 1, 'Cavaleiro Absoluto - Body Contact', knockDir, -200, mods, engine, 'boss_body');
      engine.screenShake = 0.15;
      if (player.x <= 20) {
        player.x = 25;
        this.x = Math.max(90, this.x + 40);
      } else if (player.x + player.w >= GAME_WIDTH - 20) {
        player.x = GAME_WIDTH - player.w - 25;
        this.x = Math.min(GAME_WIDTH - 90, this.x - 40);
      }
    }

    // Slash Hitbox
    if (this.slashHitbox.active && !isShadeInvuln) {
      const slashRect = {
        x: this.slashHitbox.x,
        y: this.slashHitbox.y,
        w: this.slashHitbox.w,
        h: this.slashHitbox.h
      };
      if (rectsIntersect(player, slashRect)) {
        const clashed = ParrySystem.checkBladeClash(player, slashRect, this, engine);
        if (!clashed) {
          DamageSystem.applyDamageToPlayer(player, 1, 'Cavaleiro Absoluto - Nail Slash', this.facing * 350, -250, mods, engine, 'nail_slash');
          engine.screenShake = 0.25;
        }
      }
    }

    // Ground Waves
    for (const wave of this.groundWaves) {
      if (wave.active && !isShadeInvuln && wave.checkHit(player.x, player.y, player.w, player.h)) {
        const clashed = ParrySystem.checkBladeClash(player, { x: wave.x - 20, y: wave.y - 20, w: 40, h: 40 }, this, engine);
        if (clashed) {
          wave.active = false;
        } else {
          DamageSystem.applyDamageToPlayer(player, 1, 'Cavaleiro Absoluto - Ground Wave', wave.facing * 300, -200, mods, engine, 'ground_wave');
          engine.screenShake = 0.2;
        }
      }
    }

    // Spear Rain
    for (const spear of this.spearRains) {
      if (spear.active && !isShadeInvuln && spear.checkHit(player.x, player.y, player.w, player.h)) {
        DamageSystem.applyDamageToPlayer(player, 1, 'Cavaleiro Absoluto - Spear Rain', 0, -150, mods, engine, 'spear_rain');
        engine.screenShake = 0.2;
      }
    }

    // Black Spheres
    for (const sphere of this.blackSpheres) {
      if (sphere.active && !isShadeInvuln && sphere.checkHit(player.x, player.y, player.w, player.h)) {
        DamageSystem.applyDamageToPlayer(player, 2, 'Cavaleiro Absoluto - Black Sphere', sphere.vx > 0 ? 250 : -250, -200, mods, engine, 'black_sphere');
        engine.screenShake = 0.25;
        this.burstSphereShards(sphere.x, sphere.y);
        sphere.active = false;
      }
    }

    // Burst Void Shards
    for (const shard of this.voidShards) {
      if (shard.active && !isShadeInvuln && shard.checkHit(player.x, player.y, player.w, player.h)) {
        DamageSystem.applyDamageToPlayer(player, 1, 'Cavaleiro Absoluto - Void Shard', shard.vx > 0 ? 220 : -220, -180, mods, engine, 'void_shard');
        engine.screenShake = 0.18;
        shard.active = false;
      }
    }
  }

  override draw(ctx: CanvasRenderingContext2D, camY: number = 0): void {
    renderAbsoluteKnightBoss(ctx, this, camY);
  }

  override onAttackEnd(_endedAttack: string): void {
    this.slashHitbox.active = false;
    this.bossNailTrail = [];
    if (this.afterimages.length > 0 && Math.abs(this.vx) <= 200) {
      this.afterimages = [];
    }
    if (this.particles.length > 16) {
      this.particles.splice(0, this.particles.length - 16);
    }
  }

  override destroy(): void {
    this.groundWaves = [];
    this.spearRains = [];
    this.blackSpheres = [];
    this.voidShards = [];
    this.afterimages = [];
    this.particles = [];
    this.attackSelector.clear();
    this.slashHitbox = { x: 0, y: 0, w: 0, h: 0, active: false, life: 0 };
  }
}
