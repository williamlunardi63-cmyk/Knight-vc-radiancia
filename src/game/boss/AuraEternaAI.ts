import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { BossPhase } from './types';
import { AudioManager } from '../../audio/AudioManager';
import { Particle } from '../engine';
import {
  AuraLightBurst,
  CelestialSpear,
  LightSphereRain,
  LightSpecter,
  WingDiveTrail,
  RadiantVortex,
  FinalRay,
  AuraCrystal,
  HomingCrystalBolt
} from './AuraEternaProjectiles';

interface Afterimage {
  x: number;
  y: number;
  alpha: number;
  rotation: number;
  scaleX: number;
}

interface MirrorClone {
  x: number;
  y: number;
  alpha: number;
  facing: number;
  timer: number;
  maxTimer: number;
  attackVariant: string;
}

export type AuraCombatStance = 'AERIAL_SANCTUM' | 'DIVINE_PURSUER' | 'SOLAR_CALAMITY';

export class AuraEternaAI {
  // Coordinates & Dimensions
  x: number = GAME_WIDTH / 2;
  y: number = 210;
  width: number = 88;
  height: number = 135;
  facing: number = 1;

  // Boss Stats (2800 HP default, 3400 HP Atomic Mode)
  health: number = 2800;
  maxHealth: number = 2800;
  phase: BossPhase = BossPhase.PHASE_1;
  isDefeated: boolean = false;
  invulnTimer: number = 0;
  whiteFlashTimer: number = 0;

  // Adaptive Combat Brain & Stance Machine
  stance: AuraCombatStance = 'AERIAL_SANCTUM';
  stanceTimer: number = 0;
  attacksInCurrentStance: number = 0;
  stanceSwitchThreshold: number = 3;

  // State Machine & Timers
  currentAttack: string = 'IDLE';
  currentVariant: string = '';
  stateTimer: number = 0;
  attackCooldown: number = 0.35;
  attackTelegraphTimer: number = 0;
  isTelegraphing: boolean = false;
  plannedAttack: string = '';
  plannedVariant: string = '';

  // Scripted / Dynamic Combo Queue
  comboQueue: { attack: string; variant?: string }[] = [];
  comboStep: number = 0;

  // Tactical Player Analysis & Behavioral Adaptation Counters
  playerGroundTime: number = 0;
  playerAirTime: number = 0;
  playerLeftSideTime: number = 0;
  playerRightSideTime: number = 0;
  playerStillTime: number = 0;
  playerDistance: number = 0;
  playerIsHealing: boolean = false;

  // Anti-Repetition History Tracker (Prevents identical consecutive moves)
  recentAttacks: string[] = [];
  recentVariants: string[] = [];

  // Consecutive Attacks Counter before giving player an intentional opening
  attacksSinceRest: number = 0;
  requiredAttacksBeforeRest: number = 3;

  // Vulnerability & Punishment Window (Rewarding the player for dodging combos)
  isVulnerable: boolean = false;
  vulnerableTimer: number = 0;
  wingDroopAngle: number = 0;

  // Divine Parry / Counter Stance
  isParryStance: boolean = false;
  parryTimer: number = 0;

  // Defeat Cinematic System
  defeatTimer: number = 0;
  defeatStage: 'unravel' | 'fizzle' | 'dissolve' | 'done' = 'unravel';
  defeatFragments: { x: number; y: number; vx: number; vy: number; rot: number; vRot: number; size: number; alpha: number }[] = [];

  // Tracked player position & trajectory for predictive targeting
  cachedPlayerX: number = 0;
  cachedPlayerY: number = 0;
  cachedPlayerVx: number = 0;
  cachedPlayerVy: number = 0;

  // Dynamic Flight & Aerial Repositioning (Boss Never Stays Still)
  flightTargetX: number = GAME_WIDTH / 2;
  flightTargetY: number = 190;
  vx: number = 0;
  vy: number = 0;
  flightTimer: number = 0;
  flightRerollInterval: number = 2.0;
  bodyTilt: number = 0;

  // Anti-Camping & Reaction Evasion
  underneathTimer: number = 0;
  recentDamageCount: number = 0;
  recentDamageTimer: number = 0;

  // Teleportation States
  isTeleporting: boolean = false;
  teleportTimer: number = 0;
  teleportAlpha: number = 1.0;
  teleportTargetX: number = 0;
  teleportTargetY: number = 0;
  multiTeleportCount: number = 0;

  // Phase 2 & Phase 3 (Ascended Climax)
  isPhase2Transition: boolean = false;
  phase2TransitionTimer: number = 0;
  hasTransitionedToPhase2: boolean = false;
  isAscendedClimax: boolean = false; // Triggered at < 25% HP

  // Animation Rigging & Dynamic Kinematics
  wingFlapTime: number = 0;
  wingBreathingTime: number = 0;
  haloRotation: number = 0;
  haloCounterRotation: number = 0;
  orbitDiamondsAngle: number = 0;
  bodyBobTime: number = 0;
  archBackProgress: number = 0;
  heartPulseTime: number = 0;
  clothWaveTime: number = 0;
  diveAngle: number = 0;

  // Active Projectiles & Hazards
  lightBursts: AuraLightBurst[] = [];
  celestialSpears: CelestialSpear[] = [];
  lightSpheres: LightSphereRain[] = [];
  lightSpecters: LightSpecter[] = [];
  wingDiveTrails: WingDiveTrail[] = [];
  vortices: RadiantVortex[] = [];
  finalRays: FinalRay[] = [];

  // Dynamic Crystals (Blue every 7s for massive damage, Green every 10s for damage + 2 lives heal)
  crystals: AuraCrystal[] = [];
  homingBolts: HomingCrystalBolt[] = [];
  blueCrystalSpawnTimer: number = 0; // Exactly every 7.0s
  greenCrystalSpawnTimer: number = 0; // Exactly every 10.0s

  // Mirror Clones / Illusions
  mirrorClones: MirrorClone[] = [];

  // Compatibility empty arrays for generic engine hooks
  orbs: any[] = [];
  beams: any[] = [];
  radialSwords: any[] = [];
  fallingSwords: any[] = [];
  swordWalls: any[] = [];
  wallsOfLight: any[] = [];
  bigBeams: any[] = [];

  // Attack-Specific Movement Tracking
  diveStartX: number = 0;
  diveStartY: number = 0;
  diveTargetX: number = 0;
  diveTargetY: number = 0;
  diveProgress: number = 0;
  isDiving: boolean = false;
  diveChainRemaining: number = 0;
  isZigZagDive: boolean = false;
  isFakeoutDive: boolean = false;
  fakeoutTriggered: boolean = false;

  afterimages: Afterimage[] = [];
  particles: Particle[] = [];

  constructor() {
    this.phase = BossPhase.PHASE_1;
    this.pickStance('AERIAL_SANCTUM');
  }

  get isVortexActive(): boolean {
    return this.vortices.some(v => v.active);
  }
  get vortex(): RadiantVortex | null {
    return this.vortices.find(v => v.active) || null;
  }

  takeDamage(amount: number): { died: boolean; staggered: boolean } {
    // If boss is in Divine Parry stance, absorb damage and trigger instant retaliatory starburst!
    if (this.isParryStance && !this.isDefeated) {
      this.triggerDivineParryCounter();
      return { died: false, staggered: false };
    }

    this.health = Math.max(0, this.health - amount);
    this.whiteFlashTimer = 0.08;
    this.onTakeDamage(amount);
    return this.processPhaseThresholds();
  }

  processPhaseThresholds(): { died: boolean; staggered: boolean } {
    if (this.health <= 0) {
      if (!this.isDefeated) {
        this.triggerDefeat();
      }
      return { died: true, staggered: false };
    }

    if (this.health <= 1680 && !this.hasTransitionedToPhase2 && !this.isPhase2Transition) {
      this.startPhase2Transition();
      return { died: false, staggered: true };
    }

    return { died: false, staggered: false };
  }

  enableAtomic() {
    this.maxHealth = 3400;
    this.health = 3400;
  }

  getHitbox() {
    if (this.isDefeated) return null;
    if (this.isTeleporting && this.teleportAlpha < 0.3) return null;
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height / 2,
      w: this.width,
      h: this.height
    };
  }

  shatterCrystal(crystal: AuraCrystal, player?: any, engine?: any) {
    if (!crystal.active || crystal.shattered) return;
    const bolt = crystal.shatter();
    this.homingBolts.push(bolt);
    AudioManager.playCustomSound(crystal.type === 'blue' ? 'laser' : 'focus_charge');
    if (engine && engine.combatFx) {
      const color = crystal.type === 'blue' ? '#38bdf8' : '#4ade80';
      engine.combatFx.spawnShockwave(crystal.x, crystal.y, 65, color, '#ffffff', true);
      engine.combatFx.spawnFlash(crystal.x, crystal.y, 45, color);
    }
  }

  checkCrystalHit(hitbox: { x: number; y: number; w: number; h: number }, player?: any, engine?: any): boolean {
    for (const c of this.crystals) {
      if (!c.active || c.shattered) continue;
      const chb = c.getHitbox();
      if (chb && (
        hitbox.x < chb.x + chb.w &&
        hitbox.x + hitbox.w > chb.x &&
        hitbox.y < chb.y + chb.h &&
        hitbox.y + hitbox.h > chb.y
      )) {
        this.shatterCrystal(c, player, engine);
        return true;
      }
    }
    return false;
  }

  getRandomCrystalPosition(): { x: number; y: number } {
    // Generate reachable positions across the arena (platforms, jump height, double jump reach, dash zones)
    // Main Floor is at Y ~ 545. Platforms are at Y: 400 (lower sides) and Y: 280 (upper center).
    const spawnPresets = [
      // Left Platform lower (Platform 1: x: 160..340, y: 400) -> Crystal reachable hovering right above
      { x: 190 + Math.random() * 120, y: 310 + Math.random() * 35 },
      // Right Platform lower (Platform 2: x: 720..900, y: 400) -> Crystal reachable hovering right above
      { x: 740 + Math.random() * 120, y: 310 + Math.random() * 35 },
      // Left Platform upper (Platform 3: x: 340..530, y: 280) -> Crystal reachable hovering right above
      { x: 370 + Math.random() * 120, y: 190 + Math.random() * 35 },
      // Right Platform upper (Platform 4: x: 530..720, y: 280) -> Crystal reachable hovering right above
      { x: 560 + Math.random() * 120, y: 190 + Math.random() * 35 },
      // Mid-air Jump reach from center / lower platforms
      { x: 450 + Math.random() * 160, y: 320 + Math.random() * 50 },
      // Left floor jump reach (easily hit by jumping or dash-jump from floor)
      { x: 220 + Math.random() * 160, y: 440 + Math.random() * 35 },
      // Right floor jump reach (easily hit by jumping or dash-jump from floor)
      { x: 680 + Math.random() * 160, y: 440 + Math.random() * 35 },
      // Center ground reach (hit with basic jump or up-slash)
      { x: 470 + Math.random() * 120, y: 430 + Math.random() * 40 }
    ];
    return spawnPresets[Math.floor(Math.random() * spawnPresets.length)];
  }

  onTakeDamage(amount: number, engine?: any) {
    if (this.whiteFlashTimer <= 0) this.whiteFlashTimer = 0.08;

    // 40% chance to tactical teleport upon taking damage / sword strike (60% chance to stay in place)
    // Never teleport if vulnerable (punish state) or during phase transition or already teleporting/diving
    if (!this.isDefeated && !this.isVulnerable && !this.isPhase2Transition && !this.isTeleporting && !this.isDiving) {
      if (Math.random() < 0.40) {
        // High speed tactical repositioning without annoying the player
        const flankX = this.x > GAME_WIDTH / 2 ? 260 + Math.random() * 120 : GAME_WIDTH - 380 + Math.random() * 120;
        const flankY = 150 + Math.random() * 90;
        this.startTeleport(flankX, flankY);
      }
    }

    // Trigger Phase 2 at 60% HP (1680 HP)
    if (this.health <= 1680 && !this.hasTransitionedToPhase2 && !this.isPhase2Transition) {
      this.startPhase2Transition();
    }

    // Trigger Ascended Climax at 25% HP (700 HP)
    if (this.health <= 700 && !this.isAscendedClimax && this.phase === BossPhase.PHASE_2) {
      this.isAscendedClimax = true;
      AudioManager.playCustomSound('radiance_scream');
      this.comboQueue = [
        { attack: 'RADIANT_VORTEX', variant: 'VORTEX_TWIN_BINARY' },
        { attack: 'FINAL_RAY', variant: 'SWEEPING_SOLAR_BEAM' }
      ];
    }

    if (this.health <= 0 && !this.isDefeated) {
      this.triggerDefeat();
    }
  }

  private triggerDivineParryCounter() {
    this.isParryStance = false;
    this.parryTimer = 0;
    AudioManager.playCustomSound('parry');
    AudioManager.playCustomSound('laser');

    // Teleport directly above the player and unleash a 6-javelin ring!
    const counterX = this.cachedPlayerX;
    const counterY = Math.max(140, this.cachedPlayerY - 180);
    this.startTeleport(counterX, counterY);

    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI * 2) / 8;
      this.lightBursts.push(new AuraLightBurst(counterX, counterY, angle, 620));
    }
  }

  private startPhase2Transition() {
    this.isPhase2Transition = true;
    this.hasTransitionedToPhase2 = true;
    this.phase2TransitionTimer = 3.0;
    this.invulnTimer = 3.0;
    this.currentAttack = 'PHASE_TRANSITION';
    this.comboQueue = [];
    this.x = GAME_WIDTH / 2;
    this.y = 190;
    this.stance = 'SOLAR_CALAMITY';
    AudioManager.playCustomSound('radiance_scream');
    AudioManager.playCustomSound('laser');
  }

  triggerDefeat() {
    this.isDefeated = true;
    this.phase = BossPhase.DEFEATED;
    this.health = 0;
    this.currentAttack = 'DEFEATED';
    this.defeatTimer = 0;
    this.defeatStage = 'unravel';
    this.isTelegraphing = false;
    this.isDiving = false;
    this.isParryStance = false;
    this.comboQueue = [];
    this.mirrorClones = [];
    AudioManager.playCustomSound('radiance_defeat');
  }

  enterVulnerableState(duration: number) {
    this.isVulnerable = true;
    this.vulnerableTimer = duration;
    this.currentAttack = 'VULNERABLE';
    this.isTelegraphing = false;
    this.isDiving = false;
    this.isParryStance = false;
    AudioManager.playCustomSound('focus_heal');
  }

  private pickStance(forcedStance?: AuraCombatStance) {
    if (forcedStance) {
      this.stance = forcedStance;
    } else {
      const isP2 = this.phase === BossPhase.PHASE_2;
      const stances: AuraCombatStance[] = isP2
        ? ['AERIAL_SANCTUM', 'DIVINE_PURSUER', 'SOLAR_CALAMITY']
        : ['AERIAL_SANCTUM', 'DIVINE_PURSUER'];
      
      const available = stances.filter(s => s !== this.stance);
      this.stance = available[Math.floor(Math.random() * available.length)];
    }

    this.stanceTimer = 0;
    this.attacksInCurrentStance = 0;
    this.stanceSwitchThreshold = 2 + Math.floor(Math.random() * 2); // 2 to 3 attacks per stance
  }

  update(dt: number, playerX: number, playerY: number, playerVx: number = 0, playerVy: number = 0, arena?: any, engine?: any) {
    if (this.isDefeated) {
      this.updateDefeated(dt);
      return;
    }

    // ------------------------------------------------------------------------
    // Crystal Spawn Logic (Blue Crystal every 7.0s, Green Crystal every 10.0s)
    // Spawns randomly throughout the arena at player-reachable heights
    // ------------------------------------------------------------------------
    this.blueCrystalSpawnTimer += dt;
    if (this.blueCrystalSpawnTimer >= 7.0) {
      this.blueCrystalSpawnTimer -= 7.0;
      const pos = this.getRandomCrystalPosition();
      this.crystals.push(new AuraCrystal('blue', pos.x, pos.y));
      AudioManager.playCustomSound('laser');
      if (engine && engine.combatFx) {
        engine.combatFx.spawnAlert(pos.x, pos.y - 30, '✦ CRISTAL AZUL (7s)', 'counter');
      }
    }

    this.greenCrystalSpawnTimer += dt;
    if (this.greenCrystalSpawnTimer >= 10.0) {
      this.greenCrystalSpawnTimer -= 10.0;
      const pos = this.getRandomCrystalPosition();
      this.crystals.push(new AuraCrystal('green', pos.x, pos.y));
      AudioManager.playCustomSound('focus_charge');
      if (engine && engine.combatFx) {
        engine.combatFx.spawnAlert(pos.x, pos.y - 30, '✦ CRISTAL VERDE (10s)', 'heal');
      }
    }

    // Cache player telemetry
    this.cachedPlayerX = playerX;
    this.cachedPlayerY = playerY;
    this.cachedPlayerVx = playerVx;
    this.cachedPlayerVy = playerVy;

    // 1. Tactical Player Analysis & Behavioral Adaptation
    const isGround = playerY >= GAME_HEIGHT - 95 || (Math.abs(playerVy) < 8 && playerY > 400);
    if (isGround) {
      this.playerGroundTime += dt;
      this.playerAirTime = Math.max(0, this.playerAirTime - dt * 0.8);
    } else {
      this.playerAirTime += dt;
      this.playerGroundTime = Math.max(0, this.playerGroundTime - dt * 0.8);
    }

    if (playerX < GAME_WIDTH / 2 - 120) {
      this.playerLeftSideTime += dt;
      this.playerRightSideTime = Math.max(0, this.playerRightSideTime - dt * 0.6);
    } else if (playerX > GAME_WIDTH / 2 + 120) {
      this.playerRightSideTime += dt;
      this.playerLeftSideTime = Math.max(0, this.playerLeftSideTime - dt * 0.6);
    } else {
      this.playerLeftSideTime = Math.max(0, this.playerLeftSideTime - dt * 0.4);
      this.playerRightSideTime = Math.max(0, this.playerRightSideTime - dt * 0.4);
    }

    const speed = Math.hypot(playerVx, playerVy);
    if (speed < 25) {
      this.playerStillTime += dt;
    } else {
      this.playerStillTime = Math.max(0, this.playerStillTime - dt * 1.5);
    }

    this.playerDistance = Math.hypot(playerX - this.x, playerY - this.y);

    // Animation Clocks
    const animSpeed = this.isAscendedClimax ? 1.35 : 1.0;
    this.wingFlapTime += dt * 4.2 * animSpeed;
    this.wingBreathingTime += dt * 2.1 * animSpeed;
    this.haloRotation += dt * 0.75 * animSpeed;
    this.haloCounterRotation -= dt * 0.55 * animSpeed;
    this.orbitDiamondsAngle += dt * 1.6 * animSpeed;
    this.bodyBobTime += dt * 2.3 * animSpeed;
    this.heartPulseTime += dt * 6.5 * animSpeed;
    this.clothWaveTime += dt * 3.4 * animSpeed;

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.whiteFlashTimer > 0) this.whiteFlashTimer -= dt;

    // Divine Parry / Counter Stance Timer
    if (this.isParryStance) {
      this.parryTimer -= dt;
      if (this.parryTimer <= 0) {
        this.isParryStance = false;
        this.currentAttack = 'IDLE';
        this.attackCooldown = 0.25;
      }
      this.updateProjectiles(dt, playerX, playerY, playerVx, playerVy, engine);
      return;
    }

    // Vulnerable State Window
    if (this.isVulnerable) {
      this.vulnerableTimer -= dt;
      this.wingDroopAngle = Math.min(0.58, this.wingDroopAngle + dt * 2.2);

      // Float gently downward toward nail striking range
      const targetVulnY = Math.min(310, GAME_HEIGHT - 260);
      this.y += (targetVulnY - this.y) * dt * 2.5;

      if (Math.random() < 0.3) {
        this.particles.push(new Particle(
          this.x + (Math.random() - 0.5) * 50,
          this.y + 20,
          (Math.random() - 0.5) * 35,
          Math.random() * 40 + 20,
          '#fef08a', 2, 2, 1.2, 'circle'
        ));
      }

      if (this.vulnerableTimer <= 0) {
        this.isVulnerable = false;
        this.currentAttack = 'IDLE';
        this.attackCooldown = this.phase === BossPhase.PHASE_2 ? 0.28 : 0.45;
        this.attacksSinceRest = 0;
      }
      this.updateProjectiles(dt, playerX, playerY, playerVx, playerVy, engine);
      return;
    } else {
      this.wingDroopAngle = Math.max(0, this.wingDroopAngle - dt * 3.0);
    }

    // Phase 2 Transition Cinematic
    if (this.isPhase2Transition) {
      this.phase2TransitionTimer -= dt;
      if (arena && typeof arena.setPhase2 === 'function') {
        arena.setPhase2(true);
      }
      this.archBackProgress = Math.min(1.0, this.archBackProgress + dt * 2.0);
      if (this.phase2TransitionTimer <= 0) {
        this.isPhase2Transition = false;
        this.archBackProgress = 0;
        this.phase = BossPhase.PHASE_2;
        this.attackCooldown = 0.45;
        this.currentAttack = 'IDLE';
        this.pickStance('SOLAR_CALAMITY');
        this.comboQueue = [
          { attack: 'LIGHT_BURSTS', variant: 'BURST_SPIRAL_FLOWER' },
          { attack: 'CELESTIAL_SPEARS', variant: 'SPEAR_CASCADE_WAVE' },
          { attack: 'FINAL_RAY', variant: 'SWEEPING_SOLAR_BEAM' }
        ];
      }
      this.updateProjectiles(dt, playerX, playerY, playerVx, playerVy, engine);
      return;
    }

    if (this.currentAttack !== 'FINAL_RAY') {
      this.archBackProgress = Math.max(0, this.archBackProgress - dt * 3.0);
    }

    if (this.recentDamageTimer > 0) {
      this.recentDamageTimer -= dt;
      if (this.recentDamageTimer <= 0) {
        this.recentDamageCount = 0;
      }
    }

    // Facing player (except during dive)
    if (!this.isDiving) {
      this.facing = playerX > this.x ? 1 : -1;
    }

    // Dynamic flight & repositioning
    if (!this.isDiving && !this.isTeleporting && (this.currentAttack !== 'FINAL_RAY' || this.stateTimer < 0.6)) {
      this.updateFlight(dt, playerX, playerY);
    }

    // Update Afterimages
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 2.6;
      if (this.afterimages[i].alpha <= 0) {
        this.afterimages.splice(i, 1);
      }
    }

    // Update Mirror Clones
    for (let i = this.mirrorClones.length - 1; i >= 0; i--) {
      const clone = this.mirrorClones[i];
      clone.timer -= dt;
      clone.alpha = Math.max(0, clone.timer / clone.maxTimer);
      if (clone.timer <= 0) {
        this.mirrorClones.splice(i, 1);
      }
    }

    // Update Teleportation
    if (this.isTeleporting) {
      this.updateTeleport(dt);
      this.updateProjectiles(dt, playerX, playerY, playerVx, playerVy, engine);
      return;
    }

    // Update Telegraph Phase
    if (this.isTelegraphing) {
      this.attackTelegraphTimer -= dt;
      if (this.attackTelegraphTimer <= 0) {
        this.isTelegraphing = false;
        this.initiateAttack(this.plannedAttack, this.plannedVariant, playerX, playerY);
      }
      this.updateProjectiles(dt, playerX, playerY, playerVx, playerVy, engine);
      return;
    }

    // Update Active Attack
    this.stateTimer += dt;
    this.executeCurrentAttack(dt, playerX, playerY);

    // AI Decision Clock (When IDLE)
    if (this.currentAttack === 'IDLE') {
      this.attackCooldown -= dt;
      if (this.attackCooldown <= 0) {
        this.chooseNextAction(playerX, playerY);
      }
    }

    // Update Projectiles
    this.updateProjectiles(dt, playerX, playerY, playerVx, playerVy, engine);
  }

  private updateFlight(dt: number, playerX: number, playerY: number) {
    const isP2 = this.phase === BossPhase.PHASE_2;
    this.flightTimer += dt;

    const distToTarget = Math.hypot(this.flightTargetX - this.x, this.flightTargetY - this.y);
    if (this.flightTimer >= this.flightRerollInterval || distToTarget < 50) {
      this.flightTimer = 0;
      this.flightRerollInterval = isP2 ? (1.3 + Math.random() * 0.9) : (1.8 + Math.random() * 1.0);
      this.pickNewFlightAnchor(playerX, playerY);
    }

    const targetYWithBob = this.flightTargetY + Math.sin(this.bodyBobTime * 2.2) * 22;
    const dx = this.flightTargetX - this.x;
    const dy = targetYWithBob - this.y;
    const dist = Math.hypot(dx, dy);

    const maxSpeed = isP2 ? 360 : 260;
    if (dist > 10) {
      const targetVx = (dx / dist) * Math.min(maxSpeed, dist * 3.4);
      const targetVy = (dy / dist) * Math.min(maxSpeed * 0.75, dist * 2.6);
      this.vx += (targetVx - this.vx) * dt * (isP2 ? 6.0 : 4.5);
      this.vy += (targetVy - this.vy) * dt * (isP2 ? 6.0 : 4.5);
    } else {
      this.vx *= 0.85;
      this.vy *= 0.85;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.x = Math.max(130, Math.min(GAME_WIDTH - 130, this.x));
    this.y = Math.max(120, Math.min(410, this.y));

    this.bodyTilt = (this.vx / maxSpeed) * 0.16;

    if (Math.abs(this.vx) > 130 && Math.random() < 0.35) {
      this.afterimages.push({
        x: this.x,
        y: this.y,
        alpha: 0.35,
        rotation: this.bodyTilt,
        scaleX: this.facing
      });
    }

    // Anti-camping / Anti-underneath check
    if (Math.abs(playerX - this.x) < 95 && playerY > this.y && playerY - this.y < 230) {
      this.underneathTimer += dt;
      if (this.underneathTimer > 0.28) {
        this.underneathTimer = 0;
        this.flightTargetX = playerX > GAME_WIDTH / 2 ? 240 : GAME_WIDTH - 240;
        this.flightTargetY = 160;
        this.vx = playerX > GAME_WIDTH / 2 ? -380 : 380;
        AudioManager.playCustomSound('dash');
        for (let s = -1; s <= 1; s++) {
          this.lightBursts.push(new AuraLightBurst(this.x + s * 25, this.y + 40, Math.PI / 2 + s * 0.18, 620));
        }
      }
    } else {
      this.underneathTimer = Math.max(0, this.underneathTimer - dt);
    }
  }

  private pickNewFlightAnchor(playerX: number, playerY: number) {
    const anchors = [
      { x: 260, y: 170 },
      { x: 240, y: 280 },
      { x: 440, y: 190 },
      { x: GAME_WIDTH / 2, y: 150 },
      { x: GAME_WIDTH / 2, y: 240 },
      { x: GAME_WIDTH - 440, y: 190 },
      { x: GAME_WIDTH - 240, y: 280 },
      { x: GAME_WIDTH - 260, y: 170 },
    ];

    const valid = anchors.filter(a => Math.hypot(a.x - this.x, a.y - this.y) > 150);
    const chosen = valid.length > 0 ? valid[Math.floor(Math.random() * valid.length)] : anchors[0];
    this.flightTargetX = chosen.x;
    this.flightTargetY = chosen.y;
  }

  private updateTeleport(dt: number) {
    this.teleportTimer += dt;
    if (this.teleportTimer < 0.16) {
      this.teleportAlpha = Math.max(0, 1 - this.teleportTimer / 0.16);
    } else if (this.teleportTimer < 0.26) {
      this.x = this.teleportTargetX;
      this.y = this.teleportTargetY;
      this.teleportAlpha = 0;
    } else if (this.teleportTimer < 0.42) {
      this.teleportAlpha = Math.min(1, (this.teleportTimer - 0.26) / 0.16);
    } else {
      this.isTeleporting = false;
      this.teleportAlpha = 1.0;
      this.x = this.teleportTargetX;
      this.y = this.teleportTargetY;

      // Offensive shockwave ring
      const ringMotes = this.phase === BossPhase.PHASE_2 ? 8 : 6;
      for (let i = 0; i < ringMotes; i++) {
        const angle = (i * Math.PI * 2) / ringMotes;
        this.lightBursts.push(new AuraLightBurst(this.x, this.y, angle, this.phase === BossPhase.PHASE_2 ? 480 : 400));
      }
      AudioManager.playCustomSound('laser');

      if (this.phase === BossPhase.PHASE_2 && this.multiTeleportCount > 0) {
        this.multiTeleportCount--;
        const nextX = Math.random() > 0.5 ? 240 + Math.random() * 200 : GAME_WIDTH - 440 + Math.random() * 200;
        const nextY = 150 + Math.random() * 180;
        this.startTeleport(nextX, nextY);
      } else {
        this.attackCooldown = this.phase === BossPhase.PHASE_2 ? 0.16 : 0.28;
        if (this.comboQueue.length > 0) {
          this.attackCooldown = 0.10;
        }
      }
    }
  }

  startTeleport(targetX: number, targetY: number) {
    this.isTeleporting = true;
    this.teleportTimer = 0;
    this.teleportAlpha = 1.0;
    this.teleportTargetX = Math.max(120, Math.min(GAME_WIDTH - 120, targetX));
    this.teleportTargetY = Math.max(130, Math.min(GAME_HEIGHT - 190, targetY));
    AudioManager.playCustomSound('teleport');

    this.afterimages.push({
      x: this.x,
      y: this.y,
      alpha: 0.85,
      rotation: 0,
      scaleX: this.facing
    });
  }

  // ==========================================================================
  // ADAPTIVE DECISION ENGINE & NON-REPETITIVE COMBO WEAVER
  // ==========================================================================
  private chooseNextAction(playerX: number, playerY: number) {
    const isP2 = this.phase === BossPhase.PHASE_2;

    // 1. Process active combo queue
    if (this.comboQueue.length > 0) {
      const next = this.comboQueue.shift()!;
      this.startTelegraph(next.attack, next.variant || '', playerX, playerY);
      return;
    }

    // 2. Check if it's time for an intentional Vulnerability / Punishment pause
    this.attacksSinceRest++;
    if (this.attacksSinceRest >= this.requiredAttacksBeforeRest) {
      this.attacksSinceRest = 0;
      this.requiredAttacksBeforeRest = 3 + Math.floor(Math.random() * 2);
      this.enterVulnerableState(isP2 ? 1.3 : 1.8);
      return;
    }

    // 3. Stance Management (Evolve combat personality dynamically)
    this.attacksInCurrentStance++;
    if (this.attacksInCurrentStance >= this.stanceSwitchThreshold) {
      this.pickStance();
    }

    // 4. Decide between a Single Tactical Move or a Dynamic Combo
    const shouldCombo = Math.random() < (isP2 ? 0.65 : 0.45);

    if (shouldCombo) {
      this.generateDynamicCombo(playerX, playerY);
    } else {
      const { attack, variant } = this.selectNonRepetitiveAttack(playerX, playerY);
      this.startTelegraph(attack, variant, playerX, playerY);
    }
  }

  private generateDynamicCombo(playerX: number, playerY: number) {
    const isP2 = this.phase === BossPhase.PHASE_2;

    // Context-aware dynamic combo sequences based on live battlefield analysis
    if (this.playerAirTime > 1.2) {
      // Player is airborne: intercept with predictive needles + cascading spears
      this.comboQueue = [
        { attack: 'CELESTIAL_SPEARS', variant: 'SPEAR_CASCADE_WAVE' }
      ];
      this.startTelegraph('LIGHT_BURSTS', 'BURST_PREDICTIVE_STREAM', playerX, playerY);
    } else if (this.playerGroundTime > 1.8) {
      // Player is staying on ground: drop pincer spears + shockwave dive
      this.comboQueue = [
        { attack: 'WING_DIVE', variant: 'DIVE_DIRECT_SHOCKWAVE' }
      ];
      this.startTelegraph('CELESTIAL_SPEARS', 'SPEAR_PINCER_WALL', playerX, playerY);
    } else if (this.playerStillTime > 1.2) {
      // Player is camping: trigger sinusoidal rain + sweeping ray
      if (isP2) {
        this.comboQueue = [
          { attack: 'FINAL_RAY', variant: 'SWEEPING_SOLAR_BEAM' }
        ];
        this.startTelegraph('LIGHT_RAIN', 'RAIN_SINE_CURTAIN', playerX, playerY);
      } else {
        this.comboQueue = [
          { attack: 'LIGHT_BURSTS', variant: 'BURST_SPIRAL_FLOWER' }
        ];
        this.startTelegraph('LIGHT_RAIN', 'RAIN_SINE_CURTAIN', playerX, playerY);
      }
    } else if (this.stance === 'DIVINE_PURSUER') {
      // Aggressive pursuit combo: Teleport feint -> Zigzag dive -> Counter ring
      this.comboQueue = [
        { attack: 'WING_DIVE', variant: 'DIVE_ZIGZAG_FALCON' }
      ];
      this.startTelegraph('TELEPORT', 'TELEPORT_FEINT_STRIKE', playerX, playerY);
    } else if (this.stance === 'SOLAR_CALAMITY' && isP2) {
      // Calamity combo: Twin vortices -> Sweeping beam -> Starburst
      this.comboQueue = [
        { attack: 'FINAL_RAY', variant: 'SWEEPING_SOLAR_BEAM' },
        { attack: 'CELESTIAL_SPEARS', variant: 'SPEAR_STARBURST' }
      ];
      this.startTelegraph('RADIANT_VORTEX', 'VORTEX_TWIN_BINARY', playerX, playerY);
    } else {
      // Standard harmonic 2-step combo
      const moveA = this.selectNonRepetitiveAttack(playerX, playerY);
      const moveB = this.selectNonRepetitiveAttack(playerX, playerY, [moveA.attack]);
      this.comboQueue = [{ attack: moveB.attack, variant: moveB.variant }];
      this.startTelegraph(moveA.attack, moveA.variant, playerX, playerY);
    }
  }

  private selectNonRepetitiveAttack(playerX: number, playerY: number, excludeAttacks: string[] = []): { attack: string; variant: string } {
    const isP2 = this.phase === BossPhase.PHASE_2;

    // Full catalog of distinct attack types & variations
    const attackCatalog: { attack: string; variant: string; p2Only?: boolean; stanceWeight: Record<AuraCombatStance, number> }[] = [
      // 1. Light Bursts (Rajadas de Luz)
      { attack: 'LIGHT_BURSTS', variant: 'BURST_PREDICTIVE_STREAM', stanceWeight: { AERIAL_SANCTUM: 18, DIVINE_PURSUER: 12, SOLAR_CALAMITY: 14 } },
      { attack: 'LIGHT_BURSTS', variant: 'BURST_SPIRAL_FLOWER', stanceWeight: { AERIAL_SANCTUM: 20, DIVINE_PURSUER: 10, SOLAR_CALAMITY: 16 } },
      { attack: 'LIGHT_BURSTS', variant: 'BURST_CROSS_MATRIX', stanceWeight: { AERIAL_SANCTUM: 16, DIVINE_PURSUER: 8, SOLAR_CALAMITY: 14 } },

      // 2. Celestial Spears (Lanças Celestiais)
      { attack: 'CELESTIAL_SPEARS', variant: 'SPEAR_CASCADE_WAVE', stanceWeight: { AERIAL_SANCTUM: 20, DIVINE_PURSUER: 10, SOLAR_CALAMITY: 18 } },
      { attack: 'CELESTIAL_SPEARS', variant: 'SPEAR_PINCER_WALL', stanceWeight: { AERIAL_SANCTUM: 18, DIVINE_PURSUER: 12, SOLAR_CALAMITY: 15 } },
      { attack: 'CELESTIAL_SPEARS', variant: 'SPEAR_STARBURST', stanceWeight: { AERIAL_SANCTUM: 14, DIVINE_PURSUER: 16, SOLAR_CALAMITY: 16 } },

      // 3. Wing Dives (Golpe Alado)
      { attack: 'WING_DIVE', variant: 'DIVE_DIRECT_SHOCKWAVE', stanceWeight: { AERIAL_SANCTUM: 10, DIVINE_PURSUER: 22, SOLAR_CALAMITY: 12 } },
      { attack: 'WING_DIVE', variant: 'DIVE_ZIGZAG_FALCON', stanceWeight: { AERIAL_SANCTUM: 8, DIVINE_PURSUER: 24, SOLAR_CALAMITY: 14 } },
      { attack: 'WING_DIVE', variant: 'DIVE_FAKEOUT_TELEPORT', stanceWeight: { AERIAL_SANCTUM: 6, DIVINE_PURSUER: 20, SOLAR_CALAMITY: 10 } },

      // 4. Light Rain (Chuva de Luz)
      { attack: 'LIGHT_RAIN', variant: 'RAIN_SINE_CURTAIN', stanceWeight: { AERIAL_SANCTUM: 20, DIVINE_PURSUER: 6, SOLAR_CALAMITY: 16 } },
      { attack: 'LIGHT_RAIN', variant: 'RAIN_HOMING_ORBS', stanceWeight: { AERIAL_SANCTUM: 16, DIVINE_PURSUER: 10, SOLAR_CALAMITY: 14 } },

      // 5. Specters & Illusions (Espectros e Miragens)
      { attack: 'LIGHT_SPECTERS', variant: 'SPECTER_PHANTOM_DUO', stanceWeight: { AERIAL_SANCTUM: 14, DIVINE_PURSUER: 14, SOLAR_CALAMITY: 12 } },
      { attack: 'LIGHT_SPECTERS', variant: 'SPECTER_MIRROR_CLONES', stanceWeight: { AERIAL_SANCTUM: 16, DIVINE_PURSUER: 12, SOLAR_CALAMITY: 18 } },

      // 6. Divine Parry Stance
      { attack: 'DIVINE_PARRY', variant: 'DIVINE_COUNTER_PARRY', stanceWeight: { AERIAL_SANCTUM: 6, DIVINE_PURSUER: 18, SOLAR_CALAMITY: 8 } },

      // 7. Radiant Vortex (Vórtice Radiante - Phase 2)
      { attack: 'RADIANT_VORTEX', variant: 'VORTEX_CENTRAL_SUPERNOVA', p2Only: true, stanceWeight: { AERIAL_SANCTUM: 10, DIVINE_PURSUER: 10, SOLAR_CALAMITY: 22 } },
      { attack: 'RADIANT_VORTEX', variant: 'VORTEX_TWIN_BINARY', p2Only: true, stanceWeight: { AERIAL_SANCTUM: 8, DIVINE_PURSUER: 8, SOLAR_CALAMITY: 24 } },

      // 8. Final Ray & Sweeping Laser (Raio Final e Varredura - Phase 2)
      { attack: 'FINAL_RAY', variant: 'FINAL_RAY_PILLAR', p2Only: true, stanceWeight: { AERIAL_SANCTUM: 10, DIVINE_PURSUER: 6, SOLAR_CALAMITY: 20 } },
      { attack: 'FINAL_RAY', variant: 'SWEEPING_SOLAR_BEAM', p2Only: true, stanceWeight: { AERIAL_SANCTUM: 12, DIVINE_PURSUER: 8, SOLAR_CALAMITY: 26 } }
    ];

    // Filter available attacks based on Phase and Exclusions
    const candidates = attackCatalog.filter(item => {
      if (item.p2Only && !isP2) return false;
      if (excludeAttacks.includes(item.attack)) return false;
      return true;
    });

    // Score and weigh each candidate based on stance, player behavior, and anti-repetition
    const scoredCandidates = candidates.map(item => {
      let score = item.stanceWeight[this.stance] || 10;

      // Heavy anti-repetition penalty for recently used attacks & variants
      if (this.recentAttacks.includes(item.attack)) {
        const index = this.recentAttacks.indexOf(item.attack);
        score -= (this.recentAttacks.length - index) * 12;
      }
      if (this.recentVariants.includes(item.variant)) {
        score -= 28;
      }

      // Behavioral adaptation bonuses
      if (this.playerAirTime > 1.2 && (item.variant.includes('PREDICTIVE') || item.variant.includes('CASCADE'))) {
        score += 15;
      }
      if (this.playerGroundTime > 1.5 && (item.variant.includes('SHOCKWAVE') || item.variant.includes('PINCER'))) {
        score += 15;
      }
      if (this.playerDistance > 480 && (item.attack === 'WING_DIVE' || item.variant.includes('PREDICTIVE'))) {
        score += 12;
      }
      if (this.playerDistance < 140 && (item.attack === 'DIVINE_PARRY' || item.variant.includes('STARBURST'))) {
        score += 16;
      }

      return { item, score: Math.max(1, score) };
    });

    // Weighted random selection among top scoring candidates
    scoredCandidates.sort((a, b) => b.score - a.score);
    const topChoices = scoredCandidates.slice(0, Math.min(4, scoredCandidates.length));
    const totalScore = topChoices.reduce((sum, c) => sum + c.score, 0);

    let randomVal = Math.random() * totalScore;
    let chosen = topChoices[0].item;
    for (const c of topChoices) {
      randomVal -= c.score;
      if (randomVal <= 0) {
        chosen = c.item;
        break;
      }
    }

    // Update history tracker
    this.recentAttacks.push(chosen.attack);
    if (this.recentAttacks.length > 5) this.recentAttacks.shift();

    this.recentVariants.push(chosen.variant);
    if (this.recentVariants.length > 5) this.recentVariants.shift();

    return { attack: chosen.attack, variant: chosen.variant };
  }

  private startTelegraph(attack: string, variant: string, playerX: number, playerY: number) {
    this.isTelegraphing = true;
    this.plannedAttack = attack;
    this.plannedVariant = variant;
    this.attackTelegraphTimer = this.phase === BossPhase.PHASE_2 ? 0.22 : 0.32;
  }

  private initiateAttack(attack: string, variant: string, playerX: number, playerY: number) {
    this.currentAttack = attack;
    this.currentVariant = variant;
    this.stateTimer = 0;
    const isP2 = this.phase === BossPhase.PHASE_2;

    switch (attack) {
      case 'LIGHT_BURSTS':
        AudioManager.playCustomSound('laser');
        break;

      case 'CELESTIAL_SPEARS':
        AudioManager.playCustomSound('spell');
        if (variant === 'SPEAR_STARBURST') {
          // Radial burst of 10 spears outward from chest
          const count = isP2 ? 10 : 8;
          for (let i = 0; i < count; i++) {
            const angle = (i * Math.PI * 2) / count;
            this.lightBursts.push(new AuraLightBurst(this.x, this.y, angle, isP2 ? 650 : 540));
          }
        }
        break;

      case 'TELEPORT': {
        this.multiTeleportCount = isP2 ? Math.floor(Math.random() * 2) + 1 : 0;
        const flankX = playerX > GAME_WIDTH / 2 ? playerX - 220 : playerX + 220;
        const flankY = Math.max(140, playerY - 140);
        this.startTeleport(flankX, flankY);
        break;
      }

      case 'WING_DIVE': {
        this.isDiving = true;
        this.diveStartX = this.x;
        this.diveStartY = this.y;
        this.diveTargetX = Math.max(100, Math.min(GAME_WIDTH - 100, playerX + this.cachedPlayerVx * 0.15));
        this.diveTargetY = Math.min(GAME_HEIGHT - 65, Math.max(180, playerY));
        this.diveProgress = 0;
        this.diveAngle = Math.atan2(this.diveTargetY - this.diveStartY, this.diveTargetX - this.diveStartX);
        this.isZigZagDive = variant === 'DIVE_ZIGZAG_FALCON';
        this.isFakeoutDive = variant === 'DIVE_FAKEOUT_TELEPORT';
        this.fakeoutTriggered = false;
        this.diveChainRemaining = (this.isZigZagDive && isP2) ? 1 : 0;
        AudioManager.playCustomSound('dive');
        break;
      }

      case 'LIGHT_RAIN':
        this.startTeleport(GAME_WIDTH / 2, 140);
        break;

      case 'LIGHT_SPECTERS':
        AudioManager.playCustomSound('dream_nail');
        if (variant === 'SPECTER_MIRROR_CLONES') {
          this.spawnMirrorClones();
        } else {
          this.spawnSpecters(isP2 ? 3 : 2);
        }
        this.attackCooldown = isP2 ? 0.22 : 0.35;
        this.currentAttack = 'IDLE';
        break;

      case 'DIVINE_PARRY':
        this.isParryStance = true;
        this.parryTimer = 0.45;
        AudioManager.playCustomSound('focus_charge');
        break;

      case 'RADIANT_VORTEX':
        if (variant === 'VORTEX_TWIN_BINARY') {
          this.startTeleport(GAME_WIDTH / 2, 170);
          this.vortices.push(new RadiantVortex(280, 360));
          this.vortices.push(new RadiantVortex(GAME_WIDTH - 280, 360));
        } else {
          this.startTeleport(GAME_WIDTH / 2, 200);
          this.vortices.push(new RadiantVortex(GAME_WIDTH / 2, 380));
        }
        AudioManager.playCustomSound('focus_charge');
        break;

      case 'FINAL_RAY':
        if (variant === 'SWEEPING_SOLAR_BEAM') {
          const sweepFromLeft = playerX > GAME_WIDTH / 2;
          const startX = sweepFromLeft ? 200 : GAME_WIDTH - 200;
          const endX = sweepFromLeft ? GAME_WIDTH - 200 : 200;
          this.startTeleport(GAME_WIDTH / 2, 150);
          this.finalRays.push(new FinalRay(startX, true, endX, 320, 1.2));
        } else {
          this.startTeleport(GAME_WIDTH / 2, 160);
          const beamX = Math.max(260, Math.min(GAME_WIDTH - 260, playerX));
          this.finalRays.push(new FinalRay(beamX, false, beamX, 440, 1.35));
        }
        AudioManager.playCustomSound('charge');
        break;
    }
  }

  private executeCurrentAttack(dt: number, playerX: number, playerY: number) {
    const isP2 = this.phase === BossPhase.PHASE_2;

    switch (this.currentAttack) {
      case 'LIGHT_BURSTS': {
        if (this.currentVariant === 'BURST_SPIRAL_FLOWER') {
          // Sacred Fibonacci Spiral Burst
          const totalPetals = isP2 ? 14 : 10;
          const interval = 0.08;
          const petalIndex = Math.floor(this.stateTimer / interval);
          if (petalIndex < totalPetals && this.stateTimer % interval < dt) {
            const spiralAngle = (petalIndex * 0.48) + (this.facing > 0 ? 0 : Math.PI);
            this.lightBursts.push(new AuraLightBurst(this.x, this.y, spiralAngle, isP2 ? 680 : 580));
            AudioManager.playCustomSound('nail_hit');
          }
          if (this.stateTimer > totalPetals * interval + 0.2) {
            this.currentAttack = 'IDLE';
            this.attackCooldown = isP2 ? 0.20 : 0.32;
          }
        } else if (this.currentVariant === 'BURST_CROSS_MATRIX') {
          // Dual Converging Diagonal Barrages
          const waves = isP2 ? 4 : 3;
          const interval = 0.16;
          const waveIdx = Math.floor(this.stateTimer / interval);
          if (waveIdx < waves && this.stateTimer % interval < dt) {
            this.lightBursts.push(new AuraLightBurst(120, 120, Math.PI / 4, 620));
            this.lightBursts.push(new AuraLightBurst(GAME_WIDTH - 120, 120, (3 * Math.PI) / 4, 620));
            AudioManager.playCustomSound('laser');
          }
          if (this.stateTimer > waves * interval + 0.2) {
            this.currentAttack = 'IDLE';
            this.attackCooldown = isP2 ? 0.22 : 0.35;
          }
        } else {
          // BURST_PREDICTIVE_STREAM: High velocity needle stream leading jump apex
          const totalBursts = isP2 ? 12 : 8;
          const interval = isP2 ? 0.07 : 0.10;
          const index = Math.floor(this.stateTimer / interval);

          if (index < totalBursts && this.stateTimer % interval < dt) {
            const leadX = this.cachedPlayerX + this.cachedPlayerVx * 0.22;
            const leadY = this.cachedPlayerY + Math.min(50, Math.max(-50, this.cachedPlayerVy * 0.15));
            const baseAngle = Math.atan2(leadY - this.y, leadX - this.x);
            const spread = isP2 ? (index % 3 - 1) * 0.14 : (Math.random() - 0.5) * 0.12;
            this.lightBursts.push(new AuraLightBurst(this.x, this.y, baseAngle + spread, isP2 ? 740 : 620));
            AudioManager.playCustomSound('nail_hit');
          }

          if (this.stateTimer > totalBursts * interval + 0.2) {
            this.currentAttack = 'IDLE';
            this.attackCooldown = isP2 ? 0.20 : 0.32;
          }
        }
        break;
      }

      case 'CELESTIAL_SPEARS': {
        if (this.currentVariant === 'SPEAR_CASCADE_WAVE') {
          // Cascading Wave of Spears across screen with a surfable moving gap
          const spearCount = isP2 ? 8 : 6;
          const interval = 0.11;
          const spearIndex = Math.floor(this.stateTimer / interval);
          const sweepLeftToRight = this.facing > 0;

          if (spearIndex < spearCount && this.stateTimer % interval < dt) {
            const progress = spearIndex / spearCount;
            const spawnX = sweepLeftToRight
              ? 120 + progress * (GAME_WIDTH - 240)
              : (GAME_WIDTH - 120) - progress * (GAME_WIDTH - 240);
            this.celestialSpears.push(new CelestialSpear(spawnX, -40, GAME_HEIGHT - 55, isP2));
          }

          if (this.stateTimer > spearCount * interval + 0.3) {
            this.currentAttack = 'IDLE';
            this.attackCooldown = isP2 ? 0.22 : 0.35;
          }
        } else if (this.currentVariant === 'SPEAR_PINCER_WALL') {
          // Pincer spears closing in from both flanks, leaving center safe
          const pairs = isP2 ? 4 : 3;
          const interval = 0.14;
          const pairIdx = Math.floor(this.stateTimer / interval);

          if (pairIdx < pairs && this.stateTimer % interval < dt) {
            const offset = pairIdx * 110;
            this.celestialSpears.push(new CelestialSpear(100 + offset, -40, GAME_HEIGHT - 55, isP2));
            this.celestialSpears.push(new CelestialSpear(GAME_WIDTH - 100 - offset, -40, GAME_HEIGHT - 55, isP2));
          }

          if (this.stateTimer > pairs * interval + 0.3) {
            this.currentAttack = 'IDLE';
            this.attackCooldown = isP2 ? 0.22 : 0.35;
          }
        } else {
          // Default lane distribution
          const spearCount = isP2 ? 6 : 4;
          const interval = 0.13;
          const idx = Math.floor(this.stateTimer / interval);
          if (idx < spearCount && this.stateTimer % interval < dt) {
            const spawnX = 140 + idx * ((GAME_WIDTH - 280) / (spearCount - 1)) + (Math.random() - 0.5) * 30;
            this.celestialSpears.push(new CelestialSpear(spawnX, -40, GAME_HEIGHT - 55, isP2));
          }
          if (this.stateTimer > spearCount * interval + 0.3) {
            this.currentAttack = 'IDLE';
            this.attackCooldown = isP2 ? 0.22 : 0.35;
          }
        }
        break;
      }

      case 'WING_DIVE': {
        // Fakeout Dive: blinks midway through dive to catch player off guard
        if (this.isFakeoutDive && !this.fakeoutTriggered && this.diveProgress >= 0.45) {
          this.fakeoutTriggered = true;
          const surpriseX = playerX + (this.facing > 0 ? -160 : 160);
          this.startTeleport(surpriseX, Math.max(160, playerY - 70));
          this.comboQueue = [{ attack: 'LIGHT_BURSTS', variant: 'BURST_PREDICTIVE_STREAM' }];
          this.isDiving = false;
          return;
        }

        this.diveProgress += dt * (isP2 ? 3.6 : 2.8);
        this.x = this.diveStartX + (this.diveTargetX - this.diveStartX) * this.diveProgress;
        this.y = this.diveStartY + (this.diveTargetY - this.diveStartY) * this.diveProgress;

        if (Math.random() < 0.55) {
          this.wingDiveTrails.push(new WingDiveTrail(this.x, this.y, this.diveAngle));
        }

        if (this.diveProgress >= 1.0) {
          this.isDiving = false;
          AudioManager.playCustomSound('impact');

          // DIVE_DIRECT_SHOCKWAVE: sends floor shockwaves across the platform
          this.lightBursts.push(new AuraLightBurst(this.x, this.y, 0, 520));
          this.lightBursts.push(new AuraLightBurst(this.x, this.y, Math.PI, 520));

          if (this.diveChainRemaining > 0) {
            this.diveChainRemaining--;
            const flankX = playerX > GAME_WIDTH / 2 ? playerX - 220 : playerX + 220;
            this.startTeleport(flankX, 180);
            this.comboQueue = [{ attack: 'WING_DIVE', variant: 'DIVE_DIRECT_SHOCKWAVE' }];
          } else {
            this.currentAttack = 'IDLE';
            this.attackCooldown = isP2 ? 0.22 : 0.38;
          }
        }
        break;
      }

      case 'LIGHT_RAIN': {
        const rainDuration = isP2 ? 2.2 : 1.7;
        const spawnRate = isP2 ? 0.08 : 0.14;

        if (this.stateTimer % spawnRate < dt) {
          const rx = Math.random() * (GAME_WIDTH - 200) + 100;
          this.lightSpheres.push(new LightSphereRain(rx, -25, GAME_HEIGHT - 55, isP2));
        }

        if (this.stateTimer > rainDuration) {
          this.currentAttack = 'IDLE';
          this.attackCooldown = isP2 ? 0.22 : 0.35;
        }
        break;
      }

      case 'RADIANT_VORTEX': {
        if (this.stateTimer > 2.8 && this.vortices.length > 0 && !this.vortices[0].hasFiredSpears) {
          this.vortices[0].hasFiredSpears = true;
          AudioManager.playCustomSound('laser');
          const ringCount = 18;
          for (let i = 0; i < ringCount; i++) {
            const angle = (i * Math.PI * 2) / ringCount;
            this.lightBursts.push(new AuraLightBurst(this.vortices[0].x, this.vortices[0].y, angle, 500));
          }
        }

        if (this.stateTimer > 3.6) {
          this.currentAttack = 'IDLE';
          this.attackCooldown = 0.32;
        }
        break;
      }

      case 'FINAL_RAY': {
        this.archBackProgress = Math.min(1.0, this.archBackProgress + dt * 2.8);
        if (this.stateTimer > 3.2) {
          this.currentAttack = 'IDLE';
          this.enterVulnerableState(isP2 ? 1.4 : 2.0);
        }
        break;
      }
    }
  }

  private spawnSpecters(count: number) {
    const isP2 = this.phase === BossPhase.PHASE_2;
    const archetypes: ('chaser' | 'sentinel' | 'proximity' | 'barrier')[] = isP2
      ? ['chaser', 'sentinel', 'proximity', 'barrier']
      : ['chaser', 'sentinel'];

    for (let i = 0; i < count; i++) {
      const arch = archetypes[i % archetypes.length];
      let sx = this.x + (i % 2 === 0 ? -110 - i * 40 : 110 + i * 40);
      let sy = this.y - 40 - (i % 2) * 35;

      if (arch === 'sentinel') {
        sx = i % 2 === 0 ? 320 : GAME_WIDTH - 320;
        sy = 270;
      } else if (arch === 'barrier') {
        sx = GAME_WIDTH / 2;
        sy = 360;
      }

      this.lightSpecters.push(new LightSpecter(sx, sy, isP2, arch));
    }
  }

  private spawnMirrorClones() {
    this.mirrorClones = [
      {
        x: this.x - 220,
        y: this.y - 30,
        alpha: 0.8,
        facing: 1,
        timer: 1.6,
        maxTimer: 1.6,
        attackVariant: 'BURST_SPIRAL_FLOWER'
      },
      {
        x: this.x + 220,
        y: this.y - 30,
        alpha: 0.8,
        facing: -1,
        timer: 1.6,
        maxTimer: 1.6,
        attackVariant: 'BURST_SPIRAL_FLOWER'
      }
    ];

    // Fire dual auxiliary bursts from mirror copies!
    for (let i = 0; i < 6; i++) {
      const angleA = (i * Math.PI * 2) / 6;
      this.lightBursts.push(new AuraLightBurst(this.x - 220, this.y - 30, angleA, 420));
      this.lightBursts.push(new AuraLightBurst(this.x + 220, this.y - 30, angleA, 420));
    }
  }

  private updateProjectiles(dt: number, playerX: number, playerY: number, playerVx: number, playerVy: number, engine?: any) {
    // Update Arena Floating Crystals
    for (let i = this.crystals.length - 1; i >= 0; i--) {
      if (!this.crystals[i].update(dt)) {
        this.crystals.splice(i, 1);
      }
    }

    // Update Homing Crystal Bolts
    const playerRef = (engine && engine.player) ? engine.player : { x: playerX, y: playerY, w: 32, h: 42, health: 9, maxHealth: 9 };
    for (let i = this.homingBolts.length - 1; i >= 0; i--) {
      if (!this.homingBolts[i].update(dt, this, playerRef, engine)) {
        this.homingBolts.splice(i, 1);
      }
    }

    for (let i = this.lightBursts.length - 1; i >= 0; i--) {
      if (!this.lightBursts[i].update(dt)) this.lightBursts.splice(i, 1);
    }
    for (let i = this.celestialSpears.length - 1; i >= 0; i--) {
      if (!this.celestialSpears[i].update(dt)) this.celestialSpears.splice(i, 1);
    }
    for (let i = this.lightSpheres.length - 1; i >= 0; i--) {
      if (!this.lightSpheres[i].update(dt)) this.lightSpheres.splice(i, 1);
    }
    for (let i = this.lightSpecters.length - 1; i >= 0; i--) {
      if (!this.lightSpecters[i].update(dt, playerX, playerY)) this.lightSpecters.splice(i, 1);
    }
    for (let i = this.wingDiveTrails.length - 1; i >= 0; i--) {
      if (!this.wingDiveTrails[i].update(dt)) this.wingDiveTrails.splice(i, 1);
    }
    for (let i = this.vortices.length - 1; i >= 0; i--) {
      if (!this.vortices[i].update(dt, { x: playerX - 16, y: playerY - 16, vx: playerVx, vy: playerVy, w: 32, h: 32 })) {
        this.vortices.splice(i, 1);
      }
    }
    for (let i = this.finalRays.length - 1; i >= 0; i--) {
      if (!this.finalRays[i].update(dt)) this.finalRays.splice(i, 1);
    }
  }

  private updateDefeated(dt: number) {
    this.defeatTimer += dt;
    this.vx *= 0.9;
    this.vy *= 0.9;

    if (this.defeatTimer < 1.5) {
      this.defeatStage = 'unravel';
      this.wingFlapTime += dt * 8.0;
      this.heartPulseTime += dt * 16.0;

      if (Math.random() < 0.45) {
        this.defeatFragments.push({
          x: this.x + (Math.random() - 0.5) * 80,
          y: this.y + (Math.random() - 0.5) * 60,
          vx: (Math.random() - 0.5) * 120,
          vy: Math.random() * 80 + 30,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 6,
          size: Math.random() * 10 + 4,
          alpha: 1.0
        });
      }
    } else if (this.defeatTimer < 2.8) {
      if (this.defeatStage !== 'fizzle') {
        this.defeatStage = 'fizzle';
        AudioManager.playCustomSound('focus_heal');
      }
      this.archBackProgress = Math.min(0.8, this.archBackProgress + dt * 1.8);

      if (this.defeatTimer >= 2.1 && this.defeatTimer - dt < 2.1) {
        AudioManager.playCustomSound('dash');
        for (let i = 0; i < 16; i++) {
          const a = Math.random() * Math.PI * 2;
          const s = Math.random() * 70 + 20;
          this.defeatFragments.push({
            x: this.x,
            y: this.y - 15,
            vx: Math.cos(a) * s,
            vy: Math.sin(a) * s,
            rot: 0,
            vRot: 1,
            size: 3.5,
            alpha: 0.9
          });
        }
      }
    } else if (this.defeatTimer < 5.0) {
      this.defeatStage = 'dissolve';
      this.teleportAlpha = Math.max(0, 1.0 - (this.defeatTimer - 2.8) / 2.0);

      if (Math.random() < 0.6) {
        this.defeatFragments.push({
          x: this.x + (Math.random() - 0.5) * 60,
          y: this.y + (Math.random() - 0.5) * 80,
          vx: (Math.random() - 0.5) * 30,
          vy: -Math.random() * 50 - 20,
          rot: 0,
          vRot: 0,
          size: Math.random() * 4 + 2,
          alpha: 1.0
        });
      }
    } else {
      this.defeatStage = 'done';
      this.teleportAlpha = 0;
    }

    for (let i = this.defeatFragments.length - 1; i >= 0; i--) {
      const f = this.defeatFragments[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.rot += f.vRot * dt;
      f.alpha -= dt * 0.40;
      if (f.alpha <= 0) {
        this.defeatFragments.splice(i, 1);
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    // 1. Draw Environmental Projectiles & Hazards First
    this.vortices.forEach(v => v.draw(ctx, camY));
    this.finalRays.forEach(r => r.draw(ctx, camY));
    this.wingDiveTrails.forEach(t => t.draw(ctx, camY));
    this.celestialSpears.forEach(s => s.draw(ctx, camY));
    this.lightSpheres.forEach(sp => sp.draw(ctx, camY));
    this.lightBursts.forEach(b => b.draw(ctx, camY));
    this.lightSpecters.forEach(sp => sp.draw(ctx, camY));
    this.homingBolts.forEach(hb => hb.draw(ctx, camY));
    this.crystals.forEach(c => c.draw(ctx, camY));

    // Draw Mirror Clones
    for (const clone of this.mirrorClones) {
      this.drawBossBody(ctx, clone.x, clone.y - camY, clone.alpha * 0.5, true, clone.facing);
    }

    // Draw Defeat Shards
    if (this.defeatFragments.length > 0) {
      ctx.save();
      for (const frag of this.defeatFragments) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, frag.alpha));
        ctx.translate(frag.x, frag.y - camY);
        ctx.rotate(frag.rot);

        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#fbbf24';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(0, -frag.size);
        ctx.lineTo(frag.size * 0.6, 0);
        ctx.lineTo(0, frag.size);
        ctx.lineTo(-frag.size * 0.6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    if (this.teleportAlpha <= 0) return;

    const drawY = this.y - camY;
    const isP2 = this.phase === BossPhase.PHASE_2;

    ctx.save();
    ctx.globalAlpha = this.teleportAlpha;

    // Draw Afterimages
    for (const ai of this.afterimages) {
      this.drawBossBody(ctx, ai.x, ai.y - camY, ai.alpha * 0.35, isP2, ai.scaleX);
    }

    // Divine Parry Golden Shield Aura
    if (this.isParryStance) {
      ctx.save();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.arc(this.x, drawY, 68 + Math.sin(this.stateTimer * 20) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw Main Boss Figure
    this.drawBossBody(ctx, this.x, drawY, 1.0, isP2, this.facing);

    ctx.restore();
  }

  private drawBossBody(
    ctx: CanvasRenderingContext2D,
    bx: number,
    by: number,
    alpha: number,
    isP2: boolean,
    scaleX: number
  ) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(bx, by);

    if (this.archBackProgress > 0) {
      ctx.rotate(-0.25 * this.archBackProgress * scaleX);
    } else if (this.isDiving) {
      ctx.rotate(this.diveAngle + (scaleX < 0 ? Math.PI : 0));
    } else if (Math.abs(this.bodyTilt) > 0.005) {
      ctx.rotate(this.bodyTilt * scaleX);
    }

    ctx.scale(scaleX, 1);

    const isFlash = this.whiteFlashTimer > 0;

    // 1. Ornate Solar Halo & Orbiting Sacred Diamonds
    this.drawSolarMandalaHalo(ctx, isP2);

    // 2. Orbiting Sacred Diamonds
    this.drawOrbitingDiamonds(ctx, isP2);

    // 3. 6 Majestic Crystalline Feather-Blade Wings
    this.drawDivineAngelicWings(ctx, isP2, isFlash);

    // 4. Void Silk Robe & Flowing Tattered Ribbons
    this.drawVoidSilkRobes(ctx, isP2, isFlash);

    // 5. Radiant Chest Heart Gem & Golden Gorget Collar
    this.drawRadiantChestCore(ctx, isP2, isFlash);

    // 6. Sacred Horned Vessel Mask with Triple Crown Spike
    this.drawSacredTripleHornMask(ctx, isP2, isFlash);

    ctx.restore();
  }

  private drawSolarMandalaHalo(ctx: CanvasRenderingContext2D, isP2: boolean) {
    ctx.save();
    ctx.translate(0, -36);

    const haloR = isP2 ? (this.isAscendedClimax ? 96 : 88) : 74;

    ctx.save();
    ctx.rotate(this.haloRotation);

    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8;
      const isMajor = i % 2 === 0;
      const inner = haloR * 0.76;
      const outer = haloR + (isMajor ? (this.isAscendedClimax ? 44 : 36) : 18);

      ctx.strokeStyle = isMajor ? (isP2 ? '#fbbf24' : '#fef08a') : 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = isMajor ? 3.5 : 1.8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
      ctx.stroke();

      if (isMajor) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * outer, Math.sin(angle) * outer, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.strokeStyle = isP2 ? 'rgba(251, 191, 36, 0.9)' : 'rgba(254, 240, 138, 0.75)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();

    ctx.save();
    ctx.rotate(this.haloCounterRotation);

    ctx.strokeStyle = isP2 ? 'rgba(217, 70, 239, 0.55)' : 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, haloR * 0.68, 0, Math.PI * 2);
    ctx.stroke();

    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI * 2) / 12;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (haloR * 0.62), Math.sin(a) * (haloR * 0.62));
      ctx.lineTo(Math.cos(a) * (haloR * 0.72), Math.sin(a) * (haloR * 0.72));
      ctx.stroke();
    }
    ctx.restore();

    if (isP2) {
      ctx.fillStyle = 'rgba(192, 132, 252, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, haloR * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawOrbitingDiamonds(ctx: CanvasRenderingContext2D, isP2: boolean) {
    ctx.save();
    const count = isP2 ? (this.isAscendedClimax ? 8 : 6) : 4;
    const orbitR = this.isAscendedClimax ? 112 : 100;

    for (let i = 0; i < count; i++) {
      const angle = this.orbitDiamondsAngle + (i * Math.PI * 2) / count;
      const dx = Math.cos(angle) * orbitR;
      const dy = Math.sin(angle) * (orbitR * 0.42) - 22;

      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(angle + Math.PI / 4);

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isP2 ? '#f59e0b' : '#fef08a';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
    }
    ctx.restore();
  }

  private drawDivineAngelicWings(ctx: CanvasRenderingContext2D, isP2: boolean, isFlash: boolean) {
    ctx.save();

    const droop = this.wingDroopAngle + (this.isDefeated ? 0.75 : 0);
    const baseFlap = this.isVulnerable || this.isDefeated ? 0 : Math.sin(this.wingFlapTime) * 0.22;
    const breathe = this.isVulnerable || this.isDefeated ? 0 : Math.sin(this.wingBreathingTime) * 0.08;

    const wingLayers = [
      { angle: -0.9 + baseFlap + breathe + droop * 0.85, length: 125, width: 32, spread: 0.15 },
      { angle: -0.48 + baseFlap * 0.8 + droop * 0.95, length: 105, width: 28, spread: 0.12 },
      { angle: -0.06 + baseFlap * 0.6 - breathe + droop * 1.1, length: 85, width: 22, spread: 0.1 }
    ];

    if (this.isDiving) {
      wingLayers[0].angle = -0.2;
      wingLayers[1].angle = -0.05;
      wingLayers[2].angle = 0.1;
    }

    for (let side = -1; side <= 1; side += 2) {
      for (let wIdx = 0; wIdx < wingLayers.length; wIdx++) {
        const w = wingLayers[wIdx];
        ctx.save();
        ctx.translate(side * 14, -18 + wIdx * 6);
        ctx.rotate(side * w.angle);

        for (let f = 0; f < 4; f++) {
          const fRatio = 1 - f * 0.16;
          const fLen = w.length * fRatio;
          const fWidth = w.width * (1 - f * 0.12);
          const fAngle = side * (f * w.spread);

          ctx.save();
          ctx.rotate(fAngle);

          const grad = ctx.createLinearGradient(0, 0, side * fLen, 0);
          if (isFlash) {
            grad.addColorStop(0, '#ffffff');
            grad.addColorStop(1, '#ffffff');
          } else if (isP2) {
            grad.addColorStop(0, '#9333ea');
            grad.addColorStop(0.35, '#d946ef');
            grad.addColorStop(0.75, '#fbbf24');
            grad.addColorStop(1, '#ffffff');
          } else {
            grad.addColorStop(0, '#7e22ce');
            grad.addColorStop(0.4, '#c084fc');
            grad.addColorStop(0.8, '#fde047');
            grad.addColorStop(1, '#ffffff');
          }

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(side * (fLen * 0.45), -fWidth * 0.8, side * fLen, 0);
          ctx.quadraticCurveTo(side * (fLen * 0.5), fWidth * 0.5, 0, 0);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = isFlash ? '#ffffff' : (isP2 ? '#f59e0b' : '#eab308');
          ctx.lineWidth = 2.2;
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(side * (fLen * 0.88), -1);
          ctx.stroke();

          ctx.restore();
        }

        ctx.restore();
      }
    }
    ctx.restore();
  }

  private drawVoidSilkRobes(ctx: CanvasRenderingContext2D, isP2: boolean, isFlash: boolean) {
    ctx.save();
    const wind = Math.sin(this.clothWaveTime);

    ctx.fillStyle = isFlash ? '#ffffff' : '#070a12';
    ctx.beginPath();
    ctx.moveTo(-18, -12);
    ctx.lineTo(18, -12);
    ctx.lineTo(26, 42);
    ctx.lineTo(18 + wind * 4, 82);
    ctx.lineTo(9 + wind * 2, 50);
    ctx.lineTo(0 + wind * 6, 94);
    ctx.lineTo(-9 + wind * 2, 52);
    ctx.lineTo(-18 + wind * 4, 80);
    ctx.lineTo(-26, 42);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isP2 ? '#a855f7' : '#6b21a8';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-14, 8);
    ctx.lineTo(0, 32);
    ctx.lineTo(14, 8);
    ctx.stroke();

    ctx.restore();
  }

  private drawRadiantChestCore(ctx: CanvasRenderingContext2D, isP2: boolean, isFlash: boolean) {
    ctx.save();
    ctx.translate(0, -6);

    ctx.fillStyle = isFlash ? '#ffffff' : '#ca8a04';
    ctx.beginPath();
    ctx.moveTo(-16, -14);
    ctx.lineTo(16, -14);
    ctx.lineTo(11, 4);
    ctx.lineTo(-11, 4);
    ctx.closePath();
    ctx.fill();

    const pulse = 1 + Math.sin(this.heartPulseTime) * 0.18;
    const r = (isP2 ? 9 : 7.5) * pulse;

    ctx.fillStyle = isP2 ? 'rgba(217, 70, 239, 0.45)' : 'rgba(251, 191, 36, 0.45)';
    ctx.beginPath();
    ctx.arc(0, -4, r * 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -4, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isP2 ? '#fef08a' : '#facc15';
    ctx.beginPath();
    ctx.arc(0, -4, r * 0.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawSacredTripleHornMask(ctx: CanvasRenderingContext2D, isP2: boolean, isFlash: boolean) {
    ctx.save();
    ctx.translate(0, -34);

    ctx.fillStyle = isFlash ? '#ffffff' : '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(0, 0, 19, 23, 0, 0, Math.PI * 2);
    ctx.fill();

    // 1. Central Crown Horn
    ctx.fillStyle = isFlash ? '#ffffff' : '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(-6, -18);
    ctx.lineTo(0, -46);
    ctx.lineTo(6, -18);
    ctx.closePath();
    ctx.fill();

    // 2. Left Curved Vessel Horn
    ctx.beginPath();
    ctx.moveTo(-12, -14);
    ctx.quadraticCurveTo(-28, -38, -36, -72);
    ctx.quadraticCurveTo(-18, -46, -5, -20);
    ctx.closePath();
    ctx.fill();

    // 3. Right Curved Vessel Horn
    ctx.beginPath();
    ctx.moveTo(12, -14);
    ctx.quadraticCurveTo(28, -38, 36, -72);
    ctx.quadraticCurveTo(18, -46, 5, -20);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-16, -26);
    ctx.lineTo(-24, -48);
    ctx.moveTo(16, -26);
    ctx.lineTo(24, -48);
    ctx.stroke();

    if (isP2) {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(0, -10);
      ctx.moveTo(-4, -14);
      ctx.lineTo(4, -14);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -14, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#05070c';
    ctx.beginPath();
    ctx.ellipse(-7, 2, 4.2, 7.5, -0.22, 0, Math.PI * 2);
    ctx.ellipse(7, 2, 4.2, 7.5, 0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isP2 ? '#fef08a' : '#ffffff';
    ctx.beginPath();
    ctx.arc(-7, 2, 1.8, 0, Math.PI * 2);
    ctx.arc(7, 2, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  destroy() {
    this.crystals = [];
    this.homingBolts = [];
    this.lightBursts = [];
    this.celestialSpears = [];
    this.lightSpheres = [];
    this.lightSpecters = [];
    this.wingDiveTrails = [];
    this.vortices = [];
    this.finalRays = [];
    this.defeatFragments = [];
    this.afterimages = [];
    this.mirrorClones = [];
    this.comboQueue = [];
    this.recentAttacks = [];
    this.recentVariants = [];
    this.orbs = [];
    this.beams = [];
    this.radialSwords = [];
    this.fallingSwords = [];
    this.swordWalls = [];
    this.wallsOfLight = [];
    this.bigBeams = [];
  }
}
