import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { BossPhase, BossAttackType, BOSS_TOTAL_HEALTH, PHASE_THRESHOLDS } from './types';
import { AudioManager } from '../../audio/AudioManager';
import { PlayerMemoryTracker } from './PlayerMemoryTracker';
import { Particle } from '../engine';
import { AKGroundWave, AKSpearRain, AKBlackSphere } from './AKProjectiles';

interface Afterimage {
  x: number;
  y: number;
  alpha: number;
  facing: number;
  isShadow: boolean;
}

export class AbsoluteKnightAI {
  x: number = 800;
  y: number = GAME_HEIGHT - 50; // Terrestrial floor height
  width: number = 55;
  height: number = 85;
  facing: number = -1;

  health: number = BOSS_TOTAL_HEALTH;
  maxHealth: number = BOSS_TOTAL_HEALTH;
  phase: BossPhase = BossPhase.PHASE_1;
  isDefeated: boolean = false;
  isStaggered: boolean = false;
  
  memoryTracker: PlayerMemoryTracker = new PlayerMemoryTracker();

  // Projectiles specific to Absolute Knight
  groundWaves: AKGroundWave[] = [];
  spearRains: AKSpearRain[] = [];
  blackSpheres: AKBlackSphere[] = [];

  // Telegraph Warning System for Instant Attack Recognition
  telegraphType: 'NONE' | 'RUSH' | 'SLASH' | 'UPPERCUT' | 'PARRY' | 'DIVE' | 'GROUND_WAVE' | 'VOID_SPHERE' | 'SPEAR_RAIN' = 'NONE';
  telegraphTimer: number = 0;
  telegraphMaxTimer: number = 0.26;
  telegraphAimX: number = 0;
  telegraphAimY: number = 0;

  // Engine compat properties
  invulnTimer: number = 0;
  whiteFlashTimer: number = 0; // Pure white damage flash on hit
  isTeleporting: boolean = false;
  teleportAlpha: number = 1;
  teleportTargetX: number = 800;
  teleportTargetY: number = GAME_HEIGHT - 50;
  teleportTimer: number = 0;

  orbs: any[] = [];
  beams: any[] = [];
  radialSwords: any[] = [];
  fallingSwords: any[] = [];
  swordWalls: any[] = [];
  wallsOfLight: any[] = [];
  bigBeams: any[] = [];

  // Knight specific physics & state
  vx: number = 0;
  vy: number = 0;
  isGrounded: boolean = true;
  
  stateTimer: number = 0;
  currentAttack: BossAttackType = BossAttackType.IDLE;
  attackCooldown: number = 1.8;
  
  isParryable: boolean = false;
  parryStaggerTimer: number = 0;
  hasUnlockedWings: boolean = false;
  isPhase3Transforming: boolean = false;
  wingBurstTimer: number = 0;
  wingAngle: number = 0;

  // Animation & Visual FX
  afterimages: Afterimage[] = [];
  particles: Particle[] = [];
  slashHitbox: { x: number, y: number, w: number, h: number, active: boolean, life: number, type?: string } = { x: 0, y: 0, w: 0, h: 0, active: false, life: 0 };
  bossNailAngle: number = 2.1;
  bossNailTargetAngle: number = 2.1;
  capeWaveTime: number = 0;
  
  // AI Weights & History
  recentAttacks: BossAttackType[] = [];
  comboCount: number = 0;
  maxCombos: number = 1;

  vulnerableToFinish: boolean = false;

  constructor() {
    this.phase = BossPhase.PHASE_1;
  }

  getHitbox() {
    if (this.isTeleporting && this.teleportAlpha < 0.3) return null;
    return { x: this.x - this.width/2, y: this.y - this.height, w: this.width, h: this.height };
  }

  takeDamage(amount: number, isNail: boolean = true) {
    // Damage handled centrally by DamageSystem
  }

  triggerDefeat() {
    this.isDefeated = true;
    this.currentAttack = BossAttackType.IDLE;
    this.slashHitbox.active = false;
    this.vx = 0;
    this.vy = 0;
    AudioManager.playFinalClimax();
  }

  processPhaseThresholds(): { died: boolean; staggered: boolean } {
    if (this.health <= 0) {
      this.triggerDefeat();
      return { died: true, staggered: false };
    }

    if (this.phase === BossPhase.PHASE_1 && this.health <= BOSS_TOTAL_HEALTH - PHASE_THRESHOLDS.PHASE_1) {
      this.phase = BossPhase.PHASE_2;
      this.hasUnlockedWings = false; // Strictly NO wings in Phase 2
      this.maxCombos = 2;
      return { died: false, staggered: true };
    } else if (this.phase === BossPhase.PHASE_2 && this.health <= BOSS_TOTAL_HEALTH - PHASE_THRESHOLDS.PHASE_1 - PHASE_THRESHOLDS.PHASE_2) {
      this.phase = BossPhase.PHASE_3;
      this.isPhase3Transforming = true;
      this.wingBurstTimer = 2.5;
      this.hasUnlockedWings = true; // Wings unlocked ONLY in Phase 3!
      this.maxCombos = 3;
      this.currentAttack = BossAttackType.IDLE;
      this.vx = 0;
      this.vy = 0;
      AudioManager.playBossStagger();
      return { died: false, staggered: true };
    }
    return { died: false, staggered: false };
  }

  enableAtomic() {}

  update(dt: number, px: number, py: number, pvx: number, pvy: number, arena?: any, engine?: any) {
    if (this.isDefeated) {
      this.stateTimer += dt;
      return;
    }

    this.stateTimer += dt;
    if (this.whiteFlashTimer > 0) this.whiteFlashTimer -= dt;
    this.memoryTracker.recordSnapshot(px, py, pvx, pvy, 1, true, this.x, this.y, this.facing, dt);

    // Update slash hitbox
    if (this.slashHitbox.active) {
      this.slashHitbox.life -= dt;
      if (this.slashHitbox.life <= 0) {
        this.slashHitbox.active = false;
      }
    }

    // Phase 3 transformation sequence (Handled early before physics/gravity)
    if (this.isPhase3Transforming) {
      this.wingBurstTimer -= dt;
      this.wingAngle += dt * 15;
      
      const floatY = GAME_HEIGHT - 280;
      if (this.y > floatY) {
        this.y -= 120 * dt;
      } else {
        this.y = floatY;
      }
      this.vx = 0;
      this.vy = 0;
      this.isGrounded = false;

      if (Math.random() < 0.6) {
        this.particles.push(new Particle(
          this.x + (Math.random() - 0.5) * 100,
          this.y - 40 + (Math.random() - 0.5) * 100,
          (Math.random() - 0.5) * 220,
          (Math.random() - 0.5) * 220,
          Math.random() < 0.5 ? '#a855f7' : '#facc15',
          Math.random() * 4 + 2,
          0.6,
          0.6,
          'circle'
        ));
      }

      if (this.wingBurstTimer <= 0) {
        this.isPhase3Transforming = false;
        this.y = GAME_HEIGHT - 50;
        this.vy = 0;
        this.isGrounded = true;
        this.attackCooldown = 0.8;
        this.currentAttack = BossAttackType.IDLE;
        this.spawnDust(this.x, this.y, 25);
      }
      return;
    }

    // Handle Teleporting state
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

    // Update Projectiles
    this.groundWaves.forEach(w => w.update(dt));
    this.groundWaves = this.groundWaves.filter(w => w.active);
    
    this.spearRains.forEach(s => s.update(dt));
    this.spearRains = this.spearRains.filter(s => s.active);
    
    this.blackSpheres.forEach(s => s.update(dt, px, py));
    this.blackSpheres = this.blackSpheres.filter(s => s.active);

    // Gravity (Only when not grounded)
    if (!this.isGrounded) {
      this.vy += 2400 * dt;
    }
    
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Floor collision
    const floorY = GAME_HEIGHT - 50;
    if (this.y >= floorY) {
      if (!this.isGrounded && Math.abs(this.vy) > 200) {
        this.spawnDust(this.x, floorY, 15);
      }
      this.y = floorY;
      this.vy = 0;
      this.isGrounded = true;
      if (this.currentAttack === BossAttackType.IDLE) {
        this.vx *= Math.pow(0.01, dt); // Friction
      }
    }

    // Wall Bounds Clamping & Wall Collision Resolution (prevents wall sticking)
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

    // Afterimage tracking for high-speed movements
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
    // Update afterimages
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 3.5;
      if (this.afterimages[i].alpha <= 0) {
        this.afterimages.splice(i, 1);
      }
    }

    // Particles update
    this.particles = this.particles.filter(p => {
      p.update(dt);
      return p.life > 0;
    });

    // Parry stagger timer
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



    // Attack AI State Machine
    if (this.currentAttack === BossAttackType.IDLE) {
      if (this.isGrounded) {
        this.facing = px >= this.x ? 1 : -1;
        const distToPlayer = Math.abs(px - this.x);
        
        // Scale pursuit speed dynamically based on the current phase
        let pursueSpeed = 190;
        let spacingSpeed = 120;
        if (this.phase === BossPhase.PHASE_2) {
          pursueSpeed = 260;
          spacingSpeed = 160;
        } else if (this.phase === BossPhase.PHASE_3) {
          pursueSpeed = 340;
          spacingSpeed = 200;
        }

        // Active pursue & stance positioning
        if (distToPlayer > 170) {
          this.vx = this.facing * pursueSpeed; // Active ground pursuit
        } else if (distToPlayer < 80) {
          this.vx = -this.facing * spacingSpeed; // Tactical spacing backstep
        } else {
          this.vx *= Math.pow(0.001, dt);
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

    // Smooth Boss Great Nail Kinematics (Zero Teleportation)
    if (this.currentAttack === BossAttackType.UPWARD_SWORD_STRIKE) {
      this.bossNailTargetAngle = -1.55; // Straight up towards sky
    } else if (this.currentAttack === BossAttackType.PARRY_STANCE) {
      this.bossNailTargetAngle = -0.92; // High angled guard stance
    } else if (this.currentAttack === BossAttackType.AK_LASER_DASH) {
      this.bossNailTargetAngle = 0.05; // Leveled laser thrust
    } else if (this.currentAttack === BossAttackType.AK_WING_DIVE) {
      this.bossNailTargetAngle = 1.57; // Plunging downward spike
    } else if (this.slashHitbox.active) {
      this.bossNailTargetAngle = 0.25; // Forward cleaving slice
    } else {
      // Idle resting pose slung diagonally across shoulder with natural breathing
      this.bossNailTargetAngle = 2.15 + Math.sin(this.stateTimer * 4) * 0.08;
    }
    this.bossNailAngle += (this.bossNailTargetAngle - this.bossNailAngle) * Math.min(1, dt * 14);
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
    // Check if boss is trapped near wall bounds
    const isNearLeftWall = this.x <= 200;
    const isNearRightWall = this.x >= GAME_WIDTH - 200;

    // If cornered at wall, high chance to Shadow Teleport to center or behind player!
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

    let weights: Record<string, number> = {
      [BossAttackType.DASH_REPOSITION]: 12,
      [BossAttackType.LEAP_REPOSITION]: 12,
      [BossAttackType.CLOSE_GRAB]: 14, // Fast Slash
      [BossAttackType.UPWARD_SWORD_STRIKE]: 12,
      [BossAttackType.PARRY_STANCE]: 8,
      [BossAttackType.AK_GROUND_WAVE]: 12,
      [BossAttackType.AK_LASER_DASH]: 10,
      [BossAttackType.AK_BLACK_SPHERE]: 8,
    };

    if (this.phase === BossPhase.PHASE_2 || this.phase === BossPhase.PHASE_3) {
      weights[BossAttackType.AK_SPEAR_RAIN] = 15;
      weights[BossAttackType.AK_LASER_DASH] = 16;
    }
    if (this.phase === BossPhase.PHASE_3) {
      weights[BossAttackType.WING_AIR_DODGE] = 20;
      weights[BossAttackType.AK_WING_DIVE] = 22;
    }

    // Adaptive Weight Adjustments
    if (isPlayerAbove) {
      if (this.hasUnlockedWings) {
        weights[BossAttackType.WING_AIR_DODGE] += 40;
      } else {
        weights[BossAttackType.UPWARD_SWORD_STRIKE] += 50;
        weights[BossAttackType.DASH_REPOSITION] += 30;
      }
    }

    if (avgDist > 450) {
      weights[BossAttackType.AK_BLACK_SPHERE] += 30;
      weights[BossAttackType.AK_LASER_DASH] += 30;
      weights[BossAttackType.DASH_REPOSITION] += 20;
      weights[BossAttackType.CLOSE_GRAB] = 0;
      weights[BossAttackType.UPWARD_SWORD_STRIKE] = 0;
    } else if (avgDist < 160) {
      weights[BossAttackType.CLOSE_GRAB] += 45;
      weights[BossAttackType.PARRY_STANCE] += 25;
      weights[BossAttackType.AK_GROUND_WAVE] += 20;
      weights[BossAttackType.AK_BLACK_SPHERE] = 0;
    }

    if (isAirborneExcessive) {
      weights[BossAttackType.UPWARD_SWORD_STRIKE] += 35;
      if (this.phase !== BossPhase.PHASE_1) {
        weights[BossAttackType.AK_SPEAR_RAIN] += 30;
      }
    }

    if (isBehind) {
      weights[BossAttackType.DASH_REPOSITION] += 25;
      weights[BossAttackType.CLOSE_GRAB] += 15;
    }

    if (repeatedDash !== null) {
      weights[BossAttackType.AK_BLACK_SPHERE] += 25;
      weights[BossAttackType.AK_LASER_DASH] += 25;
    }

    // Anti-repetition penalty
    this.recentAttacks.forEach(att => {
      if (weights[att]) {
        weights[att] *= 0.1;
      }
    });

    let totalWeight = 0;
    for (const key in weights) totalWeight += weights[key];
    
    let randomVal = Math.random() * totalWeight;
    let chosen: BossAttackType = BossAttackType.DASH_REPOSITION;
    
    for (const key in weights) {
      randomVal -= weights[key];
      if (randomVal <= 0) {
        chosen = key as BossAttackType;
        break;
      }
    }

    this.currentAttack = chosen;
    this.stateTimer = 0;
    this.isParryable = false;

    this.telegraphMaxTimer = this.phase === BossPhase.PHASE_3 ? 0.22 : 0.28;
    this.telegraphTimer = this.telegraphMaxTimer;
    this.telegraphAimX = px;
    this.telegraphAimY = py;

    // Set precise telegraph visual type for player recognition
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

    this.recentAttacks.push(chosen);
    if (this.recentAttacks.length > 3) this.recentAttacks.shift();
    this.memoryTracker.recordAction(chosen);

    // Initial setups for attacks
    switch (chosen) {
      case BossAttackType.DASH_REPOSITION:
        this.facing = px >= this.x ? 1 : -1;
        // Ensure dash direction moves away from walls if too close
        if (this.x < 150) this.facing = 1;
        if (this.x > GAME_WIDTH - 150) this.facing = -1;
        this.vx = this.facing * 1050;
        AudioManager.playDash();
        break;
      case BossAttackType.LEAP_REPOSITION:
        this.facing = px >= this.x ? 1 : -1;
        this.vy = -850;
        let targetXLeap = px + (px >= this.x ? -60 : 60);
        targetXLeap = Math.max(120, Math.min(GAME_WIDTH - 120, targetXLeap));
        this.vx = (targetXLeap - this.x) * 1.6;
        this.isGrounded = false;
        AudioManager.playDash();
        break;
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
      case BossAttackType.WING_AIR_DODGE:
        this.vy = -650;
        let dodgeDir = px > this.x ? -1 : 1;
        if (this.x < 200) dodgeDir = 1;
        if (this.x > GAME_WIDTH - 200) dodgeDir = -1;
        this.vx = dodgeDir * 650;
        this.isGrounded = false;
        AudioManager.playDash();
        break;
      case BossAttackType.AK_WING_DIVE:
        this.vy = -950;
        let diveTarget = Math.max(120, Math.min(GAME_WIDTH - 120, px));
        this.vx = (diveTarget - this.x) * 1.4;
        this.isGrounded = false;
        AudioManager.playDash();
        break;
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

      case BossAttackType.CLOSE_GRAB: // Fast Nail Slash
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
          this.vy = -350; // Small upward pop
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
          AudioManager.playNailHit();
          this.spawnDust(this.x + this.facing * 40, this.y, 15);
          this.slashHitbox = { x: this.x + this.facing * 40 - 25, y: this.y - 30, w: 70, h: 70, active: true, life: 0.22, type: 'ground_wave' };
          this.endAttack(0.55);
        }
        break;

      case BossAttackType.AK_BLACK_SPHERE:
        if (this.stateTimer > 0.45 && this.stateTimer < 0.55) {
          this.blackSpheres.push(new AKBlackSphere(this.x, this.y - 60, px, py));
          AudioManager.playSound('apply');
          this.endAttack(0.65);
        }
        break;

      case BossAttackType.AK_SPEAR_RAIN:
        if (this.stateTimer > 0.3 && this.stateTimer < 0.4) {
          for (let i = 0; i < 6; i++) {
            this.spearRains.push(new AKSpearRain(
              px + (Math.random() - 0.5) * 600, 
              50 + Math.random() * -200
            ));
          }
          this.endAttack(0.9);
        }
        break;
    }
  }

  private endAttack(baseCooldown: number) {
    this.comboCount++;
    this.currentAttack = BossAttackType.IDLE;
    
    if (this.comboCount < this.maxCombos && Math.random() < 0.75) {
      this.attackCooldown = 0.08; // Fluid chain combo
    } else {
      this.comboCount = 0;
      this.attackCooldown = baseCooldown + Math.random() * 0.35;
    }
    this.isParryable = false;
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

  getProjectiles() {
    return [
      ...this.groundWaves,
      ...this.spearRains,
      ...this.blackSpheres
    ];
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const drawX = this.x;
    const drawY = this.y - camY;


    
    // Draw projectiles
    this.groundWaves.forEach(w => w.draw(ctx, camY));
    this.spearRains.forEach(s => s.draw(ctx, camY));
    this.blackSpheres.forEach(s => s.draw(ctx, camY));

    // Draw particles
    this.particles.forEach(p => p.draw(ctx));

    // Render High-Visibility Pure Visual Telegraphs (No text badges, pure animation FX)
    if (this.telegraphTimer > 0 && this.currentAttack !== BossAttackType.IDLE) {
      ctx.save();
      const pulse = 0.6 + Math.sin(this.stateTimer * 30) * 0.4;
      
      switch (this.telegraphType) {
        case 'RUSH': {
          // Sharp red laser trajectory guide line across the floor with pulsing energy nodes
          ctx.save();
          ctx.strokeStyle = `rgba(239, 68, 68, ${pulse * 0.9})`;
          ctx.lineWidth = 3.5;
          ctx.shadowColor = '#ef4444';
          ctx.shadowBlur = 18;
          ctx.setLineDash([12, 6]);
          ctx.beginPath();
          ctx.moveTo(this.x, this.y - 25 - camY);
          const lineEndX = this.facing > 0 ? Math.min(GAME_WIDTH - 60, this.x + 900) : Math.max(60, this.x - 900);
          ctx.lineTo(lineEndX, this.y - 25 - camY);
          ctx.stroke();

          // Crackling crimson sparks along the charge line
          ctx.fillStyle = '#fca5a5';
          for (let i = 1; i <= 6; i++) {
            const sparkX = this.x + this.facing * (i * 110) + Math.sin(this.stateTimer * 25 + i) * 10;
            if (sparkX > 50 && sparkX < GAME_WIDTH - 50) {
              ctx.beginPath();
              ctx.arc(sparkX, this.y - 25 - camY + (Math.sin(i * 3) * 6), 3.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
          break;
        }
        case 'SLASH': {
          // Golden Crescent Threat Arc spinning around the blade tip
          ctx.save();
          ctx.strokeStyle = `rgba(250, 204, 21, ${pulse * 0.95})`;
          ctx.lineWidth = 4;
          ctx.shadowColor = '#eab308';
          ctx.shadowBlur = 22;
          ctx.beginPath();
          ctx.arc(this.x + this.facing * 55, this.y - 45 - camY, 70, -Math.PI * 0.45, Math.PI * 0.45, this.facing < 0);
          ctx.stroke();

          // Concentrated blade glimmer spark
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(this.x + this.facing * 90, this.y - 45 - camY, 6 * pulse, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        }
        case 'UPPERCUT': {
          // Violet Rising Anti-Air Wind Vortex
          ctx.save();
          ctx.fillStyle = `rgba(168, 85, 247, ${pulse * 0.22})`;
          ctx.strokeStyle = `rgba(192, 132, 252, ${pulse * 0.9})`;
          ctx.lineWidth = 3;
          ctx.shadowColor = '#a855f7';
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.moveTo(this.x - 35, this.y - camY);
          ctx.lineTo(this.x - 55, this.y - 200 - camY);
          ctx.lineTo(this.x + 55, this.y - 200 - camY);
          ctx.lineTo(this.x + 35, this.y - camY);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Upward rising particle wisps
          ctx.fillStyle = '#e9d5ff';
          for (let p = 0; p < 4; p++) {
            const py = this.y - camY - ((this.stateTimer * 300 + p * 50) % 200);
            ctx.beginPath();
            ctx.arc(this.x + (Math.sin(p * 2 + this.stateTimer * 10) * 25), py, 3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          break;
        }
        case 'PARRY': {
          // Crystal Cyan Hexagonal Parry Barrier shimmering
          ctx.save();
          ctx.strokeStyle = `rgba(56, 189, 248, ${pulse * 0.95})`;
          ctx.lineWidth = 3;
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 24;
          const barrierR = 65 + Math.sin(this.stateTimer * 20) * 4;
          ctx.beginPath();
          for (let h = 0; h < 6; h++) {
            const ang = (Math.PI / 3) * h + this.stateTimer * 2;
            const hx = this.x + Math.cos(ang) * barrierR;
            const hy = this.y - 60 - camY + Math.sin(ang) * barrierR;
            if (h === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 'DIVE': {
          // Golden Vertical Drop Column to Floor with radiant ground epicenter
          ctx.save();
          ctx.fillStyle = `rgba(251, 191, 36, ${pulse * 0.28})`;
          ctx.strokeStyle = `rgba(245, 158, 11, ${pulse})`;
          ctx.lineWidth = 3;
          ctx.shadowColor = '#f59e0b';
          ctx.shadowBlur = 20;
          ctx.fillRect(this.x - 45, this.y - camY - 400, 90, 450);
          ctx.strokeRect(this.x - 45, this.y - camY - 400, 90, 450);

          // Impact target ground circle
          ctx.beginPath();
          ctx.ellipse(this.x, this.y - camY - 5, 80, 20, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 'GROUND_WAVE': {
          // Seismic Orange Wave Arrow on Floor
          ctx.save();
          ctx.strokeStyle = `rgba(249, 115, 22, ${pulse})`;
          ctx.lineWidth = 4;
          ctx.shadowColor = '#ea580c';
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.moveTo(this.x, this.y - camY - 10);
          ctx.lineTo(this.x + this.facing * 220, this.y - camY - 10);
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 'VOID_SPHERE': {
          // Swirling Violet Void Flare Singularity
          ctx.save();
          ctx.strokeStyle = `rgba(147, 51, 234, ${pulse})`;
          ctx.lineWidth = 3;
          ctx.shadowColor = '#9333ea';
          ctx.shadowBlur = 22;
          ctx.beginPath();
          ctx.arc(this.x, this.y - 60 - camY, 45 + Math.sin(this.stateTimer * 20) * 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 'SPEAR_RAIN': {
          // Spectral Swords descending indicator
          ctx.save();
          ctx.strokeStyle = `rgba(56, 189, 248, ${pulse * 0.8})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 8]);
          for (let sp = 0; sp < 5; sp++) {
            const spx = this.x - 200 + sp * 100;
            ctx.beginPath();
            ctx.moveTo(spx, 0);
            ctx.lineTo(spx, GAME_HEIGHT);
            ctx.stroke();
          }
          ctx.restore();
          break;
        }
      }
      ctx.restore();
    }

    // Render Afterimages (High Speed / Shadow Trails)
    for (const ghost of this.afterimages) {
      ctx.save();
      ctx.globalAlpha = ghost.alpha * 0.45;
      ctx.translate(ghost.x, ghost.y - camY);
      ctx.scale(ghost.facing, 1);
      
      ctx.fillStyle = ghost.isShadow ? '#000000' : '#475569';
      ctx.shadowColor = ghost.isShadow ? '#9333ea' : '#38bdf8';
      ctx.shadowBlur = 12;

      // Silhouette of Vessel
      ctx.beginPath();
      ctx.ellipse(0, -65, 20, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      
      // Horn silhouettes
      ctx.beginPath();
      ctx.moveTo(-12, -85);
      ctx.quadraticCurveTo(-25, -105, -20, -120);
      ctx.quadraticCurveTo(-10, -100, -3, -90);
      ctx.moveTo(12, -85);
      ctx.quadraticCurveTo(25, -105, 20, -120);
      ctx.quadraticCurveTo(10, -100, 3, -90);
      ctx.fill();

      ctx.restore();
    }

    // Render Slash Hitbox Crescent Arc Effects
    if (this.slashHitbox.active) {
      ctx.save();
      const sx = this.slashHitbox.x + this.slashHitbox.w / 2;
      const sy = this.slashHitbox.y - camY + this.slashHitbox.h / 2;
      const progress = 1 - (this.slashHitbox.life / 0.25);

      ctx.translate(sx, sy);
      ctx.scale(this.facing, 1);

      if (this.slashHitbox.type === 'upward_strike') {
        // Enormous Vertical Anti-Air Arc
        ctx.fillStyle = 'rgba(248, 250, 252, 0.95)';
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 25;
        ctx.beginPath();
        ctx.arc(0, 0, 85, -Math.PI * 0.7, Math.PI * 0.2, false);
        ctx.quadraticCurveTo(0, -20, 0, 0);
        ctx.fill();
      } else if (this.slashHitbox.type === 'laser_dash') {
        // Laser Dash Void Trail
        ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
        ctx.shadowColor = '#a855f7';
        ctx.shadowBlur = 30;
        ctx.beginPath();
        ctx.ellipse(0, 0, 90, 25, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Standard Horizontal Luminous Crescent
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.shadowColor = '#cbd5e1';
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.arc(0, 0, 75, -Math.PI * 0.4, Math.PI * 0.4, false);
        ctx.quadraticCurveTo(10, 0, -20, -Math.PI * 0.4);
        ctx.fill();
      }

      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = this.teleportAlpha;
    ctx.translate(drawX, drawY);

    // Phase 3 Burst Animation
    if (this.isPhase3Transforming) {
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 4 + Math.sin(this.stateTimer * 20) * 2;
      ctx.beginPath();
      ctx.arc(0, -this.height/2, 100 + Math.sin(this.stateTimer * 30) * 15, 0, Math.PI * 2);
      ctx.stroke();
      
      for(let i = 0; i < 8; i++) {
        ctx.beginPath();
        const a = (Math.PI * 2 / 8) * i + this.wingAngle;
        ctx.moveTo(Math.cos(a)*50, -this.height/2 + Math.sin(a)*50);
        ctx.lineTo(Math.cos(a)*150, -this.height/2 + Math.sin(a)*150);
        ctx.stroke();
      }
    }

    // Parry Shield Animation
    if (this.isParryable) {
      ctx.save();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3.5;
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 20;
      
      const shieldPulse = Math.sin(this.stateTimer * 25) * 6;
      ctx.beginPath();
      ctx.arc(0, -this.height/2, 60 + shieldPulse, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating inner parry glyph lines
      ctx.rotate(this.stateTimer * 4);
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(0, -50);
        ctx.lineTo(0, -65);
        ctx.stroke();
        ctx.rotate(Math.PI / 2);
      }
      ctx.restore();
    }

    // Render Void & Radiant Wings (Phases 2 & 3)
    if (this.hasUnlockedWings) {
      ctx.save();
      const wingFlap = !this.isGrounded ? Math.sin(this.stateTimer * 14) * 0.45 : Math.sin(this.stateTimer * 3.5) * 0.12;
      const wingCount = this.phase === BossPhase.PHASE_3 ? 3 : 1;
      
      for (let w = 0; w < wingCount; w++) {
        const wingOffsetAngle = (w - (wingCount - 1) / 2) * 0.35;
        // Left Wing
        ctx.save();
        ctx.translate(-15, -60);
        ctx.rotate(-0.5 + wingFlap + wingOffsetAngle);
        this.drawVoidWing(ctx, -1, this.phase === BossPhase.PHASE_3);
        ctx.restore();
        // Right Wing
        ctx.save();
        ctx.translate(15, -60);
        ctx.rotate(0.5 - wingFlap - wingOffsetAngle);
        this.drawVoidWing(ctx, 1, this.phase === BossPhase.PHASE_3);
        ctx.restore();
      }
      ctx.restore();
    }

    // Animated Body Bobbing & Movement Tilt
    const bodyBob = this.isGrounded ? Math.sin(this.stateTimer * 6) * 2.5 : 0;
    const bodyTilt = this.vx !== 0 ? (this.vx > 0 ? 0.08 : -0.08) : 0;

    ctx.translate(0, bodyBob);
    ctx.rotate(bodyTilt);
    ctx.scale(this.facing, 1); 

    // Pure Stark White Silhouette Hit Flash on Damage (Entire character contour turns white for ~10-25ms)
    if (this.whiteFlashTimer > 0) {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 12;

      // Cloak
      ctx.beginPath();
      ctx.moveTo(0, -60);
      const capeSwayFlash = (this.vx * -0.02) + Math.sin(this.stateTimer * 8) * 3;
      ctx.quadraticCurveTo(32 + capeSwayFlash, -30, 42 + capeSwayFlash, 0);
      ctx.lineTo(-42 + capeSwayFlash, 0);
      ctx.quadraticCurveTo(-32 + capeSwayFlash, -30, 0, -60);
      ctx.fill();

      // Mask & Horns
      ctx.beginPath();
      ctx.ellipse(0, -70, 22, 28, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-15, -90);
      ctx.quadraticCurveTo(-32, -112, -26, -132);
      ctx.quadraticCurveTo(-14, -110, -5, -95);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(15, -90);
      ctx.quadraticCurveTo(32, -112, 26, -132);
      ctx.quadraticCurveTo(14, -110, 5, -95);
      ctx.fill();

      // Nail
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(20, -30);
      ctx.lineTo(95, -35);
      ctx.stroke();

      ctx.restore();
      ctx.restore();
      return;
    }

    // Dynamic Cloak
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(0, -60);
    const capeSway = (this.vx * -0.02) + Math.sin(this.stateTimer * 8) * 3;
    ctx.quadraticCurveTo(32 + capeSway, -30, 42 + capeSway, 0);
    ctx.lineTo(-42 + capeSway, 0);
    ctx.quadraticCurveTo(-32 + capeSway, -30, 0, -60);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Mask / Head Structure
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(0, -70, 22, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Horns
    ctx.beginPath();
    ctx.moveTo(-15, -90);
    ctx.quadraticCurveTo(-32, -112, -26, -132);
    ctx.quadraticCurveTo(-14, -110, -5, -95);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(15, -90);
    ctx.quadraticCurveTo(32, -112, 26, -132);
    ctx.quadraticCurveTo(14, -110, 5, -95);
    ctx.fill();

    // Void Eyes
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(-8, -75, 6, 9, -0.2, 0, Math.PI * 2);
    ctx.ellipse(8, -75, 6, 9, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Eye Flares & Motion Trails
    const eyeColor = this.phase === BossPhase.PHASE_3 ? '#fde047' : '#38bdf8';
    ctx.fillStyle = eyeColor;
    ctx.shadowColor = eyeColor;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(-8, -75, 2.5, 0, Math.PI * 2);
    ctx.arc(8, -75, 2.5, 0, Math.PI * 2);
    ctx.fill();

    if (this.currentAttack !== BossAttackType.IDLE || Math.abs(this.vx) > 200) {
      ctx.strokeStyle = this.phase === BossPhase.PHASE_3 ? 'rgba(250, 204, 21, 0.7)' : 'rgba(56, 189, 248, 0.7)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-8, -75);
      ctx.lineTo(-24 - Math.abs(this.vx) * 0.02, -75 - Math.sin(this.stateTimer * 10) * 4);
      ctx.moveTo(8, -75);
      ctx.lineTo(-12 - Math.abs(this.vx) * 0.02, -75 - Math.sin(this.stateTimer * 10) * 4);
      ctx.stroke();
    }

    // Smooth Articulated Forged Great Nail (No Snapping or Teleporting)
    ctx.save();
    ctx.translate(12, -45); // Hand/Shoulder anchor
    ctx.rotate(this.bossNailAngle);

    const greatBladeLen = 92;
    const isPhase3 = this.phase === BossPhase.PHASE_3;

    // Pommel & Heavy Handle
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(-14, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-12, -3.5, 12, 7);

    // Heavy Forged Crossguard
    ctx.fillStyle = isPhase3 ? '#facc15' : '#64748b';
    ctx.shadowColor = isPhase3 ? '#fde047' : '#94a3b8';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.ellipse(0, 0, 5, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Great Nail Blade
    const bladeGrad = ctx.createLinearGradient(0, -9, 0, 9);
    if (isPhase3) {
      bladeGrad.addColorStop(0, '#ffffff');
      bladeGrad.addColorStop(0.3, '#fef08a');
      bladeGrad.addColorStop(0.7, '#f59e0b');
      bladeGrad.addColorStop(1, '#b45309');
    } else {
      bladeGrad.addColorStop(0, '#ffffff');
      bladeGrad.addColorStop(0.4, '#e2e8f0');
      bladeGrad.addColorStop(0.8, '#94a3b8');
      bladeGrad.addColorStop(1, '#475569');
    }
    ctx.fillStyle = bladeGrad;
    ctx.shadowColor = isPhase3 ? '#facc15' : '#38bdf8';
    ctx.shadowBlur = this.slashHitbox.active ? 20 : 8;

    ctx.beginPath();
    ctx.moveTo(3, -9);
    ctx.lineTo(greatBladeLen * 0.72, -7);
    ctx.lineTo(greatBladeLen, 0); // Lethal spearhead tip
    ctx.lineTo(greatBladeLen * 0.72, 7);
    ctx.lineTo(3, 9);
    ctx.closePath();
    ctx.fill();

    // Void / Starlight Spine Groove
    ctx.strokeStyle = isPhase3 ? '#ffffff' : '#f8fafc';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(greatBladeLen * 0.78, 0);
    ctx.stroke();

    ctx.restore();

    ctx.restore();
  }

  drawTelegraphBadge(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, color: string, pulse: number) {
    ctx.save();
    ctx.font = 'bold 13px "Cinzel", "Playfair Display", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    const textWidth = ctx.measureText(text).width;
    const badgeW = textWidth + 24;
    const badgeH = 26;

    // Background pill
    ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12 * pulse;

    ctx.beginPath();
    ctx.roundRect(x - badgeW / 2, y - badgeH / 2, badgeW, badgeH, 13);
    ctx.fill();
    ctx.stroke();

    // Glowing alert text
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  drawVoidWing(ctx: CanvasRenderingContext2D, dir: number, isRadiant: boolean = false) {
    ctx.save();
    ctx.fillStyle = isRadiant ? '#0f172a' : '#1e293b';
    ctx.strokeStyle = isRadiant ? '#fde047' : '#cbd5e1';
    ctx.lineWidth = isRadiant ? 3 : 2.5;
    if (isRadiant) {
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 15;
    }
    for (let f = 0; f < 3; f++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(dir * (35 + f * 15), -12 - f * 10, dir * (65 + f * 20), -24 - f * 15, dir * (85 + f * 25), -12 - f * 5);
      ctx.bezierCurveTo(dir * (55 + f * 15), 6 + f * 5, dir * (25 + f * 10), 12 + f * 5, 0, 0);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  destroy() {
    this.groundWaves = [];
    this.spearRains = [];
    this.blackSpheres = [];
    this.afterimages = [];
    this.particles = [];
    this.slashHitbox = { x: 0, y: 0, w: 0, h: 0, active: false, life: 0 };
  }
}
