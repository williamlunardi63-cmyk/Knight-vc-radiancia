import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { BossPhase, BossAttackType, BOSS_TOTAL_HEALTH, PHASE_THRESHOLDS, BossPositionNode } from './types';
import { BeamBurstRay, RadialSword, FallingSword, SwordWallEntity, WallOfLightEntity, HomingOrb, BigBeamLaser, Particle } from './Projectiles';
import { ArenaManager } from './ArenaManager';
import { AudioManager } from '../../audio/AudioManager';

export class BossAI {
  x: number = 600;
  y: number = 220;
  targetX: number = 600;
  targetY: number = 220;
  width: number = 110;
  height: number = 140;
  
  // Health System: 2181 total HP
  health: number = BOSS_TOTAL_HEALTH;
  maxHealth: number = BOSS_TOTAL_HEALTH;
  damageTakenThisPhase: number = 0;

  phase: BossPhase = BossPhase.INTRO;
  currentAttack: BossAttackType = BossAttackType.IDLE;
  
  // Timers & States
  stateTimer: number = 0;
  teleportCooldown: number = 2.2;
  attackCooldown: number = 1.0;
  isTeleporting: boolean = false;
  teleportAlpha: number = 1;
  teleportProgress: number = 0;
  teleportDuration: number = 0.65;
  teleportOriginX: number = 600;
  teleportOriginY: number = 250;
  teleportScaleX: number = 1;
  teleportScaleY: number = 1;
  teleportFlashIntensity: number = 0;
  whiteFlashTimer: number = 0; // Pure white damage flash on hit
  invulnTimer: number = 0;
  isStaggered: boolean = false;
  vulnerableToFinish: boolean = false;
  isDefeated: boolean = false;
  isAtomicRadiance: boolean = false;

  enableAtomic() {
    this.isAtomicRadiance = true;
    this.health = 3000;
    this.maxHealth = 3000;
    this.teleportCooldown = 0.5;
    this.attackCooldown = 0.15;
    this.invulnTimer = 0;
    if (this.phase === BossPhase.INTRO) {
      this.transitionToPhase(BossPhase.PHASE_1);
    }
  }

  // Projectile Collections
  beams: BeamBurstRay[] = [];
  radialSwords: RadialSword[] = [];
  fallingSwords: FallingSword[] = [];
  swordWalls: SwordWallEntity[] = [];
  wallsOfLight: WallOfLightEntity[] = [];
  orbs: HomingOrb[] = [];
  bigBeams: BigBeamLaser[] = [];
  particles: Particle[] = [];

  // Attack Selection & Anti-Repetition
  recentAttacks: BossAttackType[] = [];
  attackWeights: Record<BossAttackType, number> = {
    [BossAttackType.IDLE]: 0,
    [BossAttackType.TELEPORT]: 0,
    [BossAttackType.BEAM_BURST]: 20,
    [BossAttackType.SWORD_BURST]: 18,
    [BossAttackType.SWORD_RAIN]: 20,
    [BossAttackType.SWORD_WALL]: 16,
    [BossAttackType.WALL_OF_LIGHT]: 14,
    [BossAttackType.ORB]: 18,
    [BossAttackType.SPIKE_FLOOR]: 15,
    [BossAttackType.BIG_BEAM]: 0,
    [BossAttackType.ORB_BARRAGE]: 0,
    [BossAttackType.UPWARD_SWORD_STRIKE]: 0,
    [BossAttackType.LEAP_REPOSITION]: 0,
    [BossAttackType.DASH_REPOSITION]: 0,
    [BossAttackType.CLOSE_GRAB]: 0,
    [BossAttackType.WING_AIR_DODGE]: 0,
    [BossAttackType.PARRY_STANCE]: 0,
    [BossAttackType.AK_LASER_DASH]: 0,
    [BossAttackType.AK_SPEAR_RAIN]: 0,
    [BossAttackType.AK_GROUND_WAVE]: 0,
    [BossAttackType.AK_BLACK_SPHERE]: 0,
    [BossAttackType.AK_WING_DIVE]: 0,
    [BossAttackType.HIRAISHIN]: 0
  };

  // Teleport Spawn Nodes per phase
  phase1Nodes: BossPositionNode[] = [
    { x: 300, y: 220, id: 'top_left' },
    { x: 600, y: 180, id: 'top_center' },
    { x: 900, y: 220, id: 'top_right' },
    { x: 260, y: 380, id: 'mid_left' },
    { x: 600, y: 320, id: 'mid_center' },
    { x: 940, y: 380, id: 'mid_right' }
  ];

  phase4Nodes: BossPositionNode[] = [
    { x: 235, y: 380, id: 'plat_1' },
    { x: 465, y: 260, id: 'plat_2' },
    { x: 735, y: 260, id: 'plat_3' },
    { x: 965, y: 380, id: 'plat_4' },
    { x: 600, y: 150, id: 'plat_5' }
  ];

  phase6Nodes: BossPositionNode[] = [
    { x: 290, y: 280, id: 'summit_left' },
    { x: 600, y: 200, id: 'summit_center' },
    { x: 910, y: 280, id: 'summit_right' }
  ];

  lastNodeId: string = '';

  // Visual Animation Variables
  wingAngle: number = 0;
  haloRotation: number = 0;
  shudderOffset: number = 0;
  crownGlow: number = 1;
  voidTendrilProg: number = 0;
  attackSafetyTimer: number = 0;

  constructor() {
    this.startIntro();
  }

  startIntro() {
    this.phase = BossPhase.INTRO;
    this.stateTimer = 0;
    this.x = 600;
    this.y = 220;
    AudioManager.playPhaseMusic(BossPhase.INTRO);
  }

  getHitbox(): { x: number; y: number; w: number; h: number } | null {
    if (this.isDefeated || this.phase === BossPhase.TRANSITION_3_4) {
      return null;
    }
    if (this.phase === BossPhase.INTRO && this.stateTimer < 1.0) {
      return null;
    }
    if (this.isTeleporting && this.teleportAlpha < 0.15) {
      return null;
    }
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height / 2,
      w: this.width,
      h: this.height
    };
  }

  processPhaseThresholds(): { died: boolean; staggered: boolean } {
    if (this.health <= 0) {
      this.triggerDefeat();
      return { died: true, staggered: false };
    }

    const scale = this.maxHealth / BOSS_TOTAL_HEALTH;
    const p1Threshold = this.maxHealth - (PHASE_THRESHOLDS.PHASE_1 * scale);
    const p2Threshold = this.maxHealth - ((PHASE_THRESHOLDS.PHASE_1 + PHASE_THRESHOLDS.PHASE_2) * scale);
    const p3Threshold = this.maxHealth - ((PHASE_THRESHOLDS.PHASE_1 + PHASE_THRESHOLDS.PHASE_2 + PHASE_THRESHOLDS.PHASE_3) * scale);
    const p4Threshold = PHASE_THRESHOLDS.PHASE_6 * scale;

    // Check Phase Transitions
    if (this.phase === BossPhase.PHASE_1 && this.health <= p1Threshold) {
      this.transitionToPhase(BossPhase.PHASE_2);
      return { died: false, staggered: true };
    } else if (this.phase === BossPhase.PHASE_2 && this.health <= p2Threshold) {
      this.transitionToPhase(BossPhase.PHASE_3);
      return { died: false, staggered: true };
    } else if (this.phase === BossPhase.PHASE_3 && this.health <= p3Threshold) {
      this.transitionToPhase(BossPhase.TRANSITION_3_4);
      return { died: false, staggered: true };
    } else if (this.phase === BossPhase.PHASE_4 && this.health <= p4Threshold) {
      this.transitionToPhase(BossPhase.PHASE_5);
      return { died: false, staggered: true };
    } else if (this.phase === BossPhase.PHASE_6 && this.health <= Math.max(40, PHASE_THRESHOLDS.FINAL_EXECUTE_THRESHOLD * scale)) {
      this.transitionToPhase(BossPhase.FINAL_VULNERABLE);
      return { died: false, staggered: true };
    }

    return { died: false, staggered: false };
  }

  takeDamage(amount: number, isNail: boolean = true): { died: boolean; staggered: boolean } {
    if (this.isDefeated || this.phase === BossPhase.TRANSITION_3_4) {
      return { died: false, staggered: false };
    }

    if (this.phase === BossPhase.INTRO && this.stateTimer < 1.0) {
      return { died: false, staggered: false };
    }

    if (this.invulnTimer > 0) {
      return { died: false, staggered: false };
    }

    // Final execution phase requires nail or health reaching 0
    if (this.vulnerableToFinish || this.phase === BossPhase.FINAL_VULNERABLE) {
      if (isNail || this.health <= 0) {
        this.health = 0;
        this.triggerDefeat();
        return { died: true, staggered: false };
      }
      return { died: false, staggered: false };
    }

    this.health = Math.max(0, this.health - amount);
    this.damageTakenThisPhase += amount;

    return this.processPhaseThresholds();
  }

  transitionToPhase(nextPhase: BossPhase) {
    this.phase = nextPhase;
    this.stateTimer = 0;
    this.invulnTimer = 0;
    this.isStaggered = false;
    this.vulnerableToFinish = false;
    this.currentAttack = BossAttackType.IDLE;
    this.damageTakenThisPhase = 0;
    AudioManager.playPhaseMusic(nextPhase);

    // Clear immediate projectiles
    this.beams = [];
    this.bigBeams = [];

    if (nextPhase === BossPhase.PHASE_3) {
      // Fix position in center for continuous sword rain phase
      this.x = 600;
      this.y = 220;
      this.isTeleporting = false;
      this.teleportAlpha = 1;
    } else if (nextPhase === BossPhase.TRANSITION_3_4) {
      this.isStaggered = true;
      this.voidTendrilProg = 0;
      AudioManager.playBossStagger();
    } else if (nextPhase === BossPhase.PHASE_5) {
      // Ascend
      this.x = 600;
      this.y = -2500;
    } else if (nextPhase === BossPhase.PHASE_6) {
      this.x = 600;
      this.y = 200;
      this.isTeleporting = false;
      this.teleportAlpha = 1;
    } else if (nextPhase === BossPhase.FINAL_VULNERABLE) {
      this.x = 600;
      this.y = 260;
      this.isTeleporting = false;
      this.teleportAlpha = 1;
      this.vulnerableToFinish = true;
    }
  }

  triggerDefeat() {
    this.isDefeated = true;
    this.phase = BossPhase.DEFEATED;
    this.stateTimer = 0;
    this.beams = [];
    this.orbs = [];
    this.radialSwords = [];
    this.fallingSwords = [];
    this.swordWalls = [];
    this.wallsOfLight = [];
    AudioManager.playFinalClimax();
  }

  update(dt: number, px: number, py: number, pvx: number, pvy: number, arena?: any, engine?: any) {
    this.stateTimer += dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.whiteFlashTimer > 0) this.whiteFlashTimer -= dt;
    this.wingAngle += dt * 3.5;
    this.haloRotation += dt * 1.5;

    // Watchdog safety safeguard: if boss is stuck in an attack for > 3.5 seconds without returning to IDLE
    if (this.currentAttack !== BossAttackType.IDLE) {
      this.attackSafetyTimer += dt;
      if (this.attackSafetyTimer > 3.5) {
        console.warn('[BossAI Watchdog] Boss stuck in attack state', this.currentAttack, '- resetting to IDLE');
        this.currentAttack = BossAttackType.IDLE;
        this.attackCooldown = 0.5;
        this.attackSafetyTimer = 0;
      }
    } else {
      this.attackSafetyTimer = 0;
    }

    // Visual particles
    if (this.particles.length > 50) {
      this.particles.splice(0, this.particles.length - 35);
    }
    if (Math.random() < 0.12 && !this.isDefeated) {
      this.particles.push({
        x: this.x + (Math.random() - 0.5) * 80,
        y: this.y + (Math.random() - 0.5) * 80,
        vx: (Math.random() - 0.5) * 40,
        vy: -30 - Math.random() * 40,
        life: 0,
        maxLife: 1.2,
        color: '#fef08a',
        size: 3 + Math.random() * 4,
        alpha: 1,
        shape: 'feather'
      });
    }

    // Update Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = 1 - p.life / p.maxLife;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
      }
    }

    // Update Projectiles
    this.beams = this.beams.filter(b => b.update(dt));
    this.radialSwords = this.radialSwords.filter(s => s.update(dt));
    this.fallingSwords = this.fallingSwords.filter(s => s.update(dt));
    this.swordWalls = this.swordWalls.filter(w => w.update(dt));
    this.wallsOfLight = this.wallsOfLight.filter(w => w.update(dt));
    this.orbs = this.orbs.filter(o => o.update(dt, px, py, arena.platforms));
    this.bigBeams = this.bigBeams.filter(bb => bb.update(dt, px, py));

    // Specific Phase Logic
    switch (this.phase) {
      case BossPhase.INTRO:
        if (this.stateTimer > 3.0) {
          this.transitionToPhase(BossPhase.PHASE_1);
        }
        break;

      case BossPhase.PHASE_1:
      case BossPhase.PHASE_2:
        this.updateStandardPhases(dt, px, py, arena);
        break;

      case BossPhase.PHASE_3:
        this.updatePhase3(dt, px, arena);
        break;

      case BossPhase.TRANSITION_3_4:
        this.updateTransitionCutscene(dt, py, arena);
        break;

      case BossPhase.PHASE_4:
        this.updatePhase4(dt, px, py, arena);
        break;

      case BossPhase.PHASE_5:
        this.updatePhase5Climb(dt, px, py, pvx, pvy, arena);
        break;

      case BossPhase.PHASE_6:
        this.updatePhase6Summit(dt, px, py);
        break;

      case BossPhase.FINAL_VULNERABLE:
        // Pulsate with radiant fracture cracks, spawn occasional weak orbs
        if (this.stateTimer > 2.0 && this.orbs.length < 2) {
          const spawnX = px + (Math.random() > 0.5 ? 1 : -1) * (200 + Math.random() * 300);
          const spawnY = py - 100 - Math.random() * 300;
          this.orbs.push(new HomingOrb(spawnX, spawnY, Math.random() * Math.PI * 2, 280));
        }
        break;

      case BossPhase.DEFEATED:
        // Slow-mo and void tendrils ascending
        break;
    }
  }

  updateStandardPhases(dt: number, px: number, py: number, arena: any) {
    this.attackCooldown -= dt;
    this.teleportCooldown -= dt;

    // Teleport logic
    if (this.teleportCooldown <= 0 && !this.isTeleporting && this.currentAttack === BossAttackType.IDLE) {
      this.executeTeleport(this.phase1Nodes);
    }

    // Teleport animation execution
    if (this.updateTeleport(dt)) {
      return;
    }

    // Attack execution
    if (this.attackCooldown <= 0 && this.currentAttack === BossAttackType.IDLE) {
      this.chooseNextAttack(arena, px, py);
    }
  }

  updatePhase3(dt: number, px: number, arena: any) {
    // Phase 3: Fixed center, continuous falling swords & edge spikes
    arena.triggerSpikeFloor('all_edges');

    this.attackCooldown -= dt;
    if (this.attackCooldown <= 0) {
      this.executeSwordRain(px, 1.2);
      this.attackCooldown = 2.4;
    }
  }

  updateTransitionCutscene(dt: number, py: number, arena: any) {
    this.voidTendrilProg += dt * 0.35;
    this.shudderOffset = (Math.random() - 0.5) * 8;
    this.y += Math.sin(this.stateTimer * 2) * 10 * dt;

    // The void is rising. Wait at least 4s, AND wait until the player jumps to platforms (py < 550) 
    // before dropping the main floor completely.
    if (this.stateTimer > 4.0 && py < 550) {
      this.isStaggered = false;
      arena.setPhase(BossPhase.PHASE_4);
      this.transitionToPhase(BossPhase.PHASE_4);
    } else if (this.stateTimer > 15.0) {
      // Force it after 15 seconds so they can't wait forever
      this.isStaggered = false;
      arena.setPhase(BossPhase.PHASE_4);
      this.transitionToPhase(BossPhase.PHASE_4);
    }
  }

  updatePhase4(dt: number, px: number, py: number, arena: any) {
    this.attackCooldown -= dt;
    this.teleportCooldown -= dt;

    if (this.teleportCooldown <= 0 && !this.isTeleporting && this.currentAttack === BossAttackType.IDLE) {
      this.executeTeleport(this.phase4Nodes);
    }

    if (this.updateTeleport(dt)) {
      return;
    }

    if (this.attackCooldown <= 0 && this.currentAttack === BossAttackType.IDLE) {
      this.chooseNextAttack(arena, px, py);
    }
  }

  updatePhase5Climb(dt: number, px: number, py: number, pvx: number, pvy: number, arena: any) {
    // Boss stays at summit and fires Big Beam laser periodically
    this.attackCooldown -= dt;
    this.x = 600;
    this.y = arena.camY - 150; // Perched right above camera view

    if (this.attackCooldown <= 0) {
      this.executeBigBeam(px, py, pvx, pvy);
      this.attackCooldown = 2.8;
    }

    // Check if player climbed all the way to top platform (y <= -2200)
    if (py <= -2150) {
      arena.setPhase(BossPhase.PHASE_6);
      this.transitionToPhase(BossPhase.PHASE_6);
    }
  }

  updatePhase6Summit(dt: number, px: number, py: number) {
    this.attackCooldown -= dt;
    this.teleportCooldown -= dt;

    // Fast teleport across 3 platforms
    if (this.teleportCooldown <= 0 && !this.isTeleporting) {
      this.executeTeleport(this.phase6Nodes);
      this.teleportCooldown = 3.5;
    }

    if (this.updateTeleport(dt)) {
      return;
    }

    // Orb Barrage
    if (this.attackCooldown <= 0) {
      this.executeOrbBarrage(px, py);
      this.attackCooldown = 2.1;
    }
  }

  executeTeleport(nodes: BossPositionNode[]) {
    // Pick random node different from current
    const availableNodes = nodes.filter(n => n.id !== this.lastNodeId);
    const chosen = availableNodes[Math.floor(Math.random() * availableNodes.length)] || nodes[0];
    
    this.lastNodeId = chosen.id;
    this.targetX = chosen.x;
    this.targetY = chosen.y;
    this.teleportOriginX = this.x;
    this.teleportOriginY = this.y;
    this.isTeleporting = true;
    this.teleportProgress = 0;
    this.teleportDuration = this.isAtomicRadiance ? 0.45 : 0.65;
    this.teleportAlpha = 1;
    this.teleportScaleX = 1;
    this.teleportScaleY = 1;
    this.teleportFlashIntensity = 1;
    this.teleportCooldown = (this.isAtomicRadiance ? 1.0 : 2.5) + Math.random() * 0.8;
    AudioManager.playBossTeleport();

    // Initial burst of divine motes and feathers ascending from origin
    for (let i = 0; i < 22; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.8;
      const spd = 70 + Math.random() * 200;
      this.particles.push({
        x: this.teleportOriginX + (Math.random() - 0.5) * 50,
        y: this.teleportOriginY + (Math.random() - 0.5) * 50,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 60,
        alpha: 1,
        life: 0.7 + Math.random() * 0.3,
        maxLife: 1.0,
        color: Math.random() > 0.35 ? '#fde047' : '#ffffff',
        size: 3 + Math.random() * 4,
      });
    }
  }

  updateTeleport(dt: number): boolean {
    if (!this.isTeleporting) return false;

    this.teleportProgress += dt / this.teleportDuration;
    const p = this.teleportProgress;
    this.teleportFlashIntensity = Math.max(0, this.teleportFlashIntensity - dt * 2.5);

    // STAGE 1: Dissolving at Origin (0 -> 0.45)
    if (p < 0.45) {
      const sub = p / 0.45; // 0 to 1
      this.x = this.teleportOriginX;
      this.y = this.teleportOriginY;
      // Stretch vertically into celestial needle and narrow horizontally
      this.teleportScaleX = Math.max(0.06, 1 - sub * 0.94);
      this.teleportScaleY = 1 + sub * 1.8;
      this.teleportAlpha = Math.max(0.05, 1 - Math.pow(sub, 1.6));

      // Golden moth dust emission while dissolving
      if (Math.random() < 0.65) {
        this.particles.push({
          x: this.teleportOriginX + (Math.random() - 0.5) * 35 * this.teleportScaleX,
          y: this.teleportOriginY + (Math.random() - 0.5) * 90,
          vx: (Math.random() - 0.5) * 80,
          vy: -140 - Math.random() * 150,
          alpha: 1,
          life: 0.55,
          maxLife: 0.55,
          color: '#fef08a',
          size: 2.5 + Math.random() * 3,
        });
      }
    } 
    // STAGE 2: Re-manifesting at Destination (0.45 -> 1.0)
    else {
      const sub = (p - 0.45) / 0.55; // 0 to 1
      this.x = this.targetX;
      this.y = this.targetY;
      // Expand outward from radiant sphere with wide wing flap
      this.teleportScaleX = Math.min(1, 0.2 + Math.sin(sub * Math.PI * 0.5) * 0.8);
      this.teleportScaleY = Math.min(1, 0.35 + Math.sin(sub * Math.PI * 0.5) * 0.65);
      this.teleportAlpha = Math.min(1, 0.15 + sub * 0.85);

      // Flap wings dynamically
      this.wingAngle += dt * 20;

      // Spawn arrival blast of light motes right when reaching target
      if (p - dt / this.teleportDuration < 0.45) {
        for (let i = 0; i < 20; i++) {
          const angle = Math.random() * Math.PI * 2;
          const spd = 90 + Math.random() * 220;
          this.particles.push({
            x: this.targetX,
            y: this.targetY,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd,
            alpha: 1,
            life: 0.65,
            maxLife: 0.65,
            color: Math.random() > 0.3 ? '#fef08a' : '#ffffff',
            size: 3 + Math.random() * 4,
          });
        }
      }
    }

    if (this.teleportProgress >= 1) {
      this.x = this.targetX;
      this.y = this.targetY;
      this.isTeleporting = false;
      this.teleportAlpha = 1;
      this.teleportScaleX = 1;
      this.teleportScaleY = 1;
      this.teleportFlashIntensity = 0;
      this.attackCooldown = this.isAtomicRadiance ? 0.2 : 0.4;
    }

    return true;
  }

  chooseNextAttack(arena: any, px: number, py: number) {
    const candidates: { type: BossAttackType; weight: number }[] = [];
    const pool = this.phase === BossPhase.PHASE_2 ? [
      BossAttackType.BEAM_BURST,
      BossAttackType.SWORD_BURST,
      BossAttackType.SWORD_RAIN,
      BossAttackType.SWORD_WALL,
      BossAttackType.WALL_OF_LIGHT,
      BossAttackType.ORB,
      BossAttackType.SPIKE_FLOOR
    ] : [
      BossAttackType.BEAM_BURST,
      BossAttackType.SWORD_BURST,
      BossAttackType.SWORD_RAIN,
      BossAttackType.SWORD_WALL,
      BossAttackType.WALL_OF_LIGHT,
      BossAttackType.ORB
    ];

    let totalWeight = 0;
    for (const atk of pool) {
      let w = this.attackWeights[atk];
      const recentIndex = this.recentAttacks.indexOf(atk);
      if (recentIndex !== -1) {
        w *= Math.max(0.1, recentIndex / (this.recentAttacks.length + 1));
      }
      candidates.push({ type: atk, weight: w });
      totalWeight += w;
    }

    let rand = Math.random() * totalWeight;
    let chosen = candidates[0].type;
    for (const c of candidates) {
      if (rand < c.weight) {
        chosen = c.type;
        break;
      }
      rand -= c.weight;
    }

    this.recentAttacks.push(chosen);
    if (this.recentAttacks.length > 3) this.recentAttacks.shift();

    this.currentAttack = chosen;
    switch (chosen) {
      case BossAttackType.BEAM_BURST:
        this.executeBeamBurst();
        break;
      case BossAttackType.SWORD_BURST:
        this.executeSwordBurst();
        break;
      case BossAttackType.SWORD_RAIN:
        this.executeSwordRain(px);
        break;
      case BossAttackType.SWORD_WALL:
        this.executeSwordWall(px);
        break;
      case BossAttackType.WALL_OF_LIGHT:
        this.executeWallOfLight(px);
        break;
      case BossAttackType.ORB:
        this.executeOrbs(px, py);
        break;
      case BossAttackType.SPIKE_FLOOR:
        this.executeSpikeFloor(arena, px);
        break;
      default:
        this.attackCooldown = 1.0;
        this.currentAttack = BossAttackType.IDLE;
        break;
    }

    if (this.isAtomicRadiance) {
      this.attackCooldown *= 0.25;
      setTimeout(() => {
        if (!this.isDefeated) {
          this.orbs.push(new HomingOrb(this.x, this.y, Math.random() * Math.PI * 2, 420));
        }
      }, 150);
      setTimeout(() => {
        if (!this.isDefeated) {
          this.executeSwordRain(px, 1.5);
        }
      }, 350);
    }
  }

  executeBeamBurst() {
    AudioManager.playBeamTelegraph();
    // 3 waves of 8 beams rotated with distinct safe angles
    const baseAngles = [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4, Math.PI, (5 * Math.PI) / 4, (3 * Math.PI) / 2, (7 * Math.PI) / 4];
    
    // Wave 1
    baseAngles.forEach(a => {
      this.beams.push(new BeamBurstRay(this.x, this.y, a + 0.1));
    });

    // Wave 2 with rotation offset
    setTimeout(() => {
      if (this.isDefeated) return;
      AudioManager.playBeamFire();
      baseAngles.forEach(a => {
        this.beams.push(new BeamBurstRay(this.x, this.y, a + Math.PI / 8));
      });
    }, 450);

    // Wave 3
    setTimeout(() => {
      if (this.isDefeated) return;
      AudioManager.playBeamFire();
      baseAngles.forEach(a => {
        this.beams.push(new BeamBurstRay(this.x, this.y, a + Math.PI / 16));
      });
      this.currentAttack = BossAttackType.IDLE;
      this.attackCooldown = 1.4;
    }, 900);
  }

  executeSwordBurst() {
    AudioManager.playSwordBurst();
    // Two concentric alternating rings of 8 swords
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      this.radialSwords.push(new RadialSword(this.x, this.y, angle, 0));
      this.radialSwords.push(new RadialSword(this.x, this.y, angle + Math.PI / 8, 0.45));
    }
    this.currentAttack = BossAttackType.IDLE;
    this.attackCooldown = 1.6;
  }

  executeSwordRain(px: number, speedMultiplier: number = 1.0) {
    AudioManager.playSwordBurst();
    // Generate 12 falling swords across arena with guaranteed safe space around player
    const columns = 14;
    const spacing = GAME_WIDTH / columns;
    const safeCol = Math.floor(px / spacing);

    for (let i = 0; i < columns; i++) {
      // Leave gap around player
      if (i === safeCol || i === (safeCol + 4) % columns) continue;
      const sx = i * spacing + spacing / 2;
      const delay = Math.random() * 0.35;
      const sword = new FallingSword(sx, -50, delay);
      sword.speed *= speedMultiplier;
      this.fallingSwords.push(sword);
    }
    this.currentAttack = BossAttackType.IDLE;
    this.attackCooldown = 1.8;
  }

  executeSwordWall(py: number) {
    AudioManager.playSwordWall();
    const dir = Math.random() < 0.5 ? 'left' : 'right';
    // Calculate gap safe slot around player's height or slightly adjusted
    const gapY = Math.max(160, Math.min(640, py + (Math.random() - 0.5) * 80));
    this.swordWalls.push(new SwordWallEntity(dir, gapY, 520));
    
    this.currentAttack = BossAttackType.IDLE;
    this.attackCooldown = 2.4;
  }

  executeWallOfLight(px: number) {
    AudioManager.playWallOfLight();
    // Spawn from opposite side of player to sweep arena
    const dir = px > GAME_WIDTH / 2 ? 'left' : 'right';
    this.wallsOfLight.push(new WallOfLightEntity(dir, 420));

    this.currentAttack = BossAttackType.IDLE;
    this.attackCooldown = 2.8;
  }

  executeOrbs(px: number, py: number) {
    AudioManager.playOrbSpawn();
    // Spawn 3 tracking orbs with 0.8s interval
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        if (this.isDefeated) return;
        // Random location on the screen, generally above and away from player
        const spawnX = px + (Math.random() > 0.5 ? 1 : -1) * (250 + Math.random() * 450);
        const spawnY = py - 100 - Math.random() * 400;
        
        const angle = Math.atan2(py - spawnY, px - spawnX) + (Math.random() - 0.5) * 0.4;
        this.orbs.push(new HomingOrb(spawnX, spawnY, angle, 360));
      }, i * 750);
    }
    this.currentAttack = BossAttackType.IDLE;
    this.attackCooldown = 2.6;
  }

  executeOrbBarrage(px: number, py: number) {
    AudioManager.playOrbSpawn();
    const spawnX = px + (Math.random() > 0.5 ? 1 : -1) * (200 + Math.random() * 300);
    const spawnY = py - 100 - Math.random() * 350;
    const angle = Math.atan2(py - spawnY, px - spawnX) + (Math.random() - 0.5) * 0.4;
    this.orbs.push(new HomingOrb(spawnX, spawnY, angle, 320));
    this.currentAttack = BossAttackType.IDLE;
    this.attackCooldown = 2.1;
  }

  executeBigBeam(px: number, py: number, pvx: number, pvy: number) {
    AudioManager.playBigBeamCharge();
    this.bigBeams.push(new BigBeamLaser(this.x, this.y, px, py, pvx, pvy));
    this.currentAttack = BossAttackType.IDLE;
    this.attackCooldown = 2.8;
  }

  executeSpikeFloor(arena: any, px: number) {
    AudioManager.playSpikesErupt();
    // Choose zone not trapping player completely
    const zone = px < GAME_WIDTH / 2 ? 'left' : 'right';
    arena.triggerSpikeFloor(zone);
    this.currentAttack = BossAttackType.IDLE;
    this.attackCooldown = 2.0;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    if (this.isDefeated) {
      this.drawDefeatedCinematic(ctx, camY);
      return;
    }

    // 1. Draw Projectiles at full opacity
    this.beams.forEach(b => b.draw(ctx, camY));
    this.radialSwords.forEach(s => s.draw(ctx, camY));
    this.fallingSwords.forEach(f => f.draw(ctx, camY));
    this.swordWalls.forEach(w => w.draw(ctx, camY));
    this.wallsOfLight.forEach(wl => wl.draw(ctx, camY));
    this.orbs.forEach(o => o.draw(ctx, camY));
    this.bigBeams.forEach(bb => bb.draw(ctx, camY));

    // 2. Draw Floating Feathers / Particles
    this.particles.forEach(p => {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - camY, p.size, p.size * 2, p.life * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 3. Draw Teleport Divine Animation Effects
    if (this.isTeleporting) {
      const p = this.teleportProgress;
      const originScreenY = this.teleportOriginY - camY;
      const targetScreenY = this.targetY - camY;

      // --- Departure Effect at Origin (Stage 1: 0 -> 0.5) ---
      if (p < 0.55) {
        const sub = Math.min(1, p / 0.45);
        const invSub = 1 - sub;

        ctx.save();
        // Searing vertical pillar of pure divine light shooting upward
        const beamWidth = 70 * invSub;
        const gradCol = ctx.createLinearGradient(this.teleportOriginX - beamWidth, 0, this.teleportOriginX + beamWidth, 0);
        gradCol.addColorStop(0, 'rgba(254, 240, 138, 0)');
        gradCol.addColorStop(0.5, `rgba(255, 255, 255, ${0.9 * invSub})`);
        gradCol.addColorStop(1, 'rgba(234, 179, 8, 0)');
        ctx.fillStyle = gradCol;
        ctx.fillRect(this.teleportOriginX - beamWidth, originScreenY - 600, beamWidth * 2, 800);

        // Imploding golden shockwave ring at departure
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.85 * invSub})`;
        ctx.lineWidth = 4 * invSub;
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.arc(this.teleportOriginX, originScreenY, 20 + invSub * 60, 0, Math.PI * 2);
        ctx.stroke();

        // Inner searing starburst
        ctx.fillStyle = `rgba(255, 255, 255, ${invSub})`;
        ctx.beginPath();
        ctx.arc(this.teleportOriginX, originScreenY, 15 * invSub, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // --- Arrival Effect at Target (Stage 2: 0.35 -> 1.0) ---
      if (p >= 0.35) {
        const sub = Math.min(1, (p - 0.35) / 0.65);

        ctx.save();
        // Descending celestial beacon from heavens
        const arrivalWidth = (40 + Math.sin(sub * Math.PI) * 50);
        const arrivalAlpha = Math.sin(sub * Math.PI) * 0.95;
        const arrGrad = ctx.createLinearGradient(this.targetX - arrivalWidth, 0, this.targetX + arrivalWidth, 0);
        arrGrad.addColorStop(0, 'rgba(254, 240, 138, 0)');
        arrGrad.addColorStop(0.3, `rgba(253, 224, 71, ${arrivalAlpha * 0.7})`);
        arrGrad.addColorStop(0.5, `rgba(255, 255, 255, ${arrivalAlpha})`);
        arrGrad.addColorStop(0.7, `rgba(253, 224, 71, ${arrivalAlpha * 0.7})`);
        arrGrad.addColorStop(1, 'rgba(234, 179, 8, 0)');
        ctx.fillStyle = arrGrad;
        ctx.fillRect(this.targetX - arrivalWidth, targetScreenY - 800, arrivalWidth * 2, 1000);

        // Expanding concentric summoning rings with divine glyph marks
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 22;

        const ringR1 = sub * 85;
        ctx.strokeStyle = `rgba(254, 240, 138, ${Math.sin(sub * Math.PI) * 0.9})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.targetX, targetScreenY, ringR1, 0, Math.PI * 2);
        ctx.stroke();

        // Outer glyph ring
        const ringR2 = sub * 125;
        ctx.strokeStyle = `rgba(234, 179, 8, ${Math.sin(sub * Math.PI) * 0.6})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.arc(this.targetX, targetScreenY, ringR2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Radial golden spokes
        for (let s = 0; s < 8; s++) {
          const ang = (s / 8) * Math.PI * 2 + p * 3;
          ctx.strokeStyle = `rgba(255, 255, 255, ${Math.sin(sub * Math.PI) * 0.7})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(this.targetX + Math.cos(ang) * (ringR1 * 0.6), targetScreenY + Math.sin(ang) * (ringR1 * 0.6));
          ctx.lineTo(this.targetX + Math.cos(ang) * ringR1, targetScreenY + Math.sin(ang) * ringR1);
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    const drawX = this.x + this.shudderOffset;
    const drawY = this.y - camY;

    // 4. Draw Boss Entity with dynamic stretch/fade transformations
    ctx.save();
    ctx.translate(drawX, drawY);
    ctx.scale(this.teleportScaleX, this.teleportScaleY);
    ctx.globalAlpha = Math.max(0, Math.min(1, this.teleportAlpha));

    // A. Draw Celestial Sun Halo behind Boss
    ctx.save();
    ctx.translate(0, -20);
    ctx.rotate(this.haloRotation);
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 24;

    const haloRays = 12;
    for (let i = 0; i < haloRays; i++) {
      ctx.rotate((Math.PI * 2) / haloRays);
      ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#fde047';
      ctx.beginPath();
      ctx.moveTo(40, -4);
      ctx.lineTo(85, 0);
      ctx.lineTo(40, 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // B. Draw Divine Wings
    ctx.save();
    ctx.translate(0, -10);
    const wingFlap = Math.sin(this.wingAngle) * 0.18;

    // Left Wing
    ctx.save();
    ctx.rotate(-0.35 + wingFlap);
    this.drawDetailedWing(ctx, -1);
    ctx.restore();

    // Right Wing
    ctx.save();
    ctx.rotate(0.35 - wingFlap);
    this.drawDetailedWing(ctx, 1);
    ctx.restore();
    ctx.restore();

    // C. Divine Robe & Body (Goddess of Light)
    // Glowing Aura
    const bodyGlow = ctx.createRadialGradient(0, 0, 10, 0, 0, this.isAtomicRadiance ? 90 : 70);
    if (this.isAtomicRadiance) {
      bodyGlow.addColorStop(0, '#ffffff');
      bodyGlow.addColorStop(0.3, '#06b6d4');
      bodyGlow.addColorStop(0.7, '#f97316');
      bodyGlow.addColorStop(1, 'rgba(6, 182, 212, 0)');
    } else {
      bodyGlow.addColorStop(0, '#ffffff');
      bodyGlow.addColorStop(0.4, '#fef08a');
      bodyGlow.addColorStop(0.8, '#eab308');
      bodyGlow.addColorStop(1, 'rgba(234, 179, 8, 0)');
    }
    ctx.fillStyle = bodyGlow;
    ctx.beginPath();
    ctx.arc(0, 0, this.isAtomicRadiance ? 90 : 70, 0, Math.PI * 2);
    ctx.fill();

    if (this.isAtomicRadiance) {
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 65 + Math.sin(this.stateTimer * 15) * 12, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(249, 115, 22, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 85 + Math.cos(this.stateTimer * 12) * 15, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Flowing Robes
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, -35);
    ctx.bezierCurveTo(45, 0, 35, 75, 0, 85);
    ctx.bezierCurveTo(-35, 75, -45, 0, 0, -35);
    ctx.closePath();
    ctx.fill();

    // Crown & Face Mask
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, -35, 26, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing Golden Eyes
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(-10, -35, 4, 10, -0.15, 0, Math.PI * 2);
    ctx.ellipse(10, -35, 4, 10, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Radiant Crown Antlers / Horns
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-12, -60);
    ctx.quadraticCurveTo(-35, -95, -50, -110);
    ctx.moveTo(12, -60);
    ctx.quadraticCurveTo(35, -95, 50, -110);
    ctx.stroke();

    // Cracks if in final execution phase
    if (this.vulnerableToFinish) {
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-15, -45);
      ctx.lineTo(0, -30);
      ctx.lineTo(12, -50);
      ctx.lineTo(5, -15);
      ctx.stroke();
    }

    ctx.restore(); // Restore Boss Entity transform

    // 5. Draw Transition Stagger Void Tendrils
    if (this.phase === BossPhase.TRANSITION_3_4) {
      ctx.save();
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 6;
      ctx.shadowColor = '#000000';
      ctx.shadowBlur = 12;
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const dist = 50 * (1 - this.voidTendrilProg);
        ctx.beginPath();
        ctx.moveTo(drawX + Math.cos(angle) * 120, drawY + 180);
        ctx.quadraticCurveTo(drawX, drawY + 40, drawX + Math.cos(angle) * dist, drawY + Math.sin(angle) * dist);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawDetailedWing(ctx: CanvasRenderingContext2D, dir: number) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 20;

    // 5 Layered Feather Prongs with harmonic independent feather articulation
    for (let f = 0; f < 5; f++) {
      const featherLag = Math.sin(this.wingAngle + f * 0.45) * 7;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(
        dir * (40 + f * 18), -20 - f * 14 + featherLag,
        dir * (85 + f * 22), -38 - f * 16 + featherLag,
        dir * (120 + f * 26), -18 - f * 8 + featherLag
      );
      ctx.bezierCurveTo(
        dir * (75 + f * 18), 12 + f * 10 + featherLag,
        dir * (30 + f * 8), 22 + f * 5,
        0, 0
      );
      ctx.fill();

      // Golden quill spine on each feather
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Shimmering stardust quill highlight
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(dir * (110 + f * 24), -18 - f * 8 + featherLag);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawDefeatedCinematic(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const drawX = this.x;
    const drawY = this.y - camY;
    const prog = Math.min(1, this.stateTimer / 3.0);

    ctx.save();
    // Radial light explosion being swallowed by Void
    ctx.fillStyle = `rgba(255, 255, 255, ${1 - prog})`;
    ctx.beginPath();
    ctx.arc(drawX, drawY, prog * 300, 0, Math.PI * 2);
    ctx.fill();

    // Black Void tendrils surging inward
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 10;
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const reach = (1 - prog) * 250;
      ctx.beginPath();
      ctx.moveTo(drawX + Math.cos(angle) * 350, drawY + Math.sin(angle) * 350);
      ctx.lineTo(drawX + Math.cos(angle) * reach, drawY + Math.sin(angle) * reach);
      ctx.stroke();
    }
    ctx.restore();
  }

  destroy() {
    this.beams = [];
    this.radialSwords = [];
    this.fallingSwords = [];
    this.swordWalls = [];
    this.wallsOfLight = [];
    this.orbs = [];
    this.bigBeams = [];
    this.particles = [];
    this.recentAttacks = [];
  }
}
