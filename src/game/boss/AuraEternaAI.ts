import { GAME_WIDTH, GAME_HEIGHT, MAX_SOUL, POGO_BOUNCE } from '../constants';
import { BossPhase } from './types';
import { AudioManager } from '../../audio/AudioManager';
import { Particle } from '../engine';
import { BaseBoss } from './BaseBoss';
import {
  BossHudMetadata,
  Rect,
  formatBossPhaseTitle,
  lineIntersectsRect,
  rectsIntersect
} from './BossShared';
import { renderAuraEternaBoss } from './renderers/AuraEternaRenderer';
import { DamageSystem } from '../damage/DamageSystem';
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

export interface MirrorClone {
  x: number;
  y: number;
  alpha: number;
  facing: number;
  timer: number;
  maxTimer: number;
  attackVariant: string;
}

export type AuraCombatStance = 'AERIAL_SANCTUM' | 'DIVINE_PURSUER' | 'SOLAR_CALAMITY';

const AURA_PHASE_TITLES: Partial<Record<BossPhase, string>> = {
  [BossPhase.PHASE_1]: 'Fase I • A Luz Divina',
  [BossPhase.PHASE_2]: 'Fase II • O Vórtice Sagrado',
  [BossPhase.DEFEATED]: 'A Luz Eterna Desvanece'
};

const AURA_DREAM_QUOTES = [
  '...A Luz que transcende o tempo...',
  '...Eterna vigília nos céus divinos...',
  '...Harmonia imaculada entre Sol e Vazio...',
  '...A alma resplandece na infinidade...'
];

export class AuraEternaAI extends BaseBoss {
  readonly bossId = 'aura_eterna';

  // Coordinates & Dimensions
  override x: number = GAME_WIDTH / 2;
  override y: number = 210;
  override width: number = 88;
  override height: number = 135;
  facing: number = 1;

  // Boss Stats (2800 HP default, 3400 HP Atomic Mode)
  override health: number = 2800;
  override maxHealth: number = 2800;
  override phase: BossPhase = BossPhase.PHASE_1;
  override isDefeated: boolean = false;
  override invulnTimer: number = 0;
  override whiteFlashTimer: number = 0;
  private atomicEnabled: boolean = false;

  // Adaptive Combat Brain & Stance Machine
  stance: AuraCombatStance = 'AERIAL_SANCTUM';
  stanceTimer: number = 0;
  attacksInCurrentStance: number = 0;
  stanceSwitchThreshold: number = 3;

  // State Machine & Timers
  currentAttack: string = 'IDLE';
  currentVariant: string = '';
  override stateTimer: number = 0;
  attackCooldown: number = 0.65;
  attackTelegraphTimer: number = 0;
  attackTelegraphMax: number = 0.54;
  isTelegraphing: boolean = false;
  plannedAttack: string = '';
  plannedVariant: string = '';
  teleportOnHitCooldown: number = 0;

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
  override isTeleporting: boolean = false;
  teleportTimer: number = 0;
  override teleportAlpha: number = 1.0;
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
    super();
    this.phase = BossPhase.PHASE_1;
    this.pickStance('AERIAL_SANCTUM');
  }

  get isVortexActive(): boolean {
    return this.vortices.some(v => v.active);
  }
  get vortex(): RadiantVortex | null {
    return this.vortices.find(v => v.active) || null;
  }

  override isAtomicMode(): boolean {
    return this.atomicEnabled;
  }

  override getHudMetadata(): BossHudMetadata {
    const baseTitle = this.isAscendedClimax && !this.isDefeated
      ? 'Fase II • Clímax Ascendido'
      : formatBossPhaseTitle(this.phase, AURA_PHASE_TITLES, 'Fase I • A Luz Divina');

    return {
      name: this.atomicEnabled ? 'Aura Eterna • Atômica' : 'Aura Eterna',
      title: baseTitle,
      theme: this.atomicEnabled ? 'atomic' : 'aura_eterna'
    };
  }

  override getDreamDialogue(): string {
    return AURA_DREAM_QUOTES[Math.floor(Math.random() * AURA_DREAM_QUOTES.length)];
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

  override processPhaseThresholds(): { died: boolean; staggered: boolean } {
    if (this.health <= 0) {
      if (!this.isDefeated) {
        this.triggerDefeat();
      }
      return { died: true, staggered: false };
    }

    const phase2Threshold = Math.round(this.maxHealth * 0.6);
    if (this.health <= phase2Threshold && !this.hasTransitionedToPhase2 && !this.isPhase2Transition) {
      this.startPhase2Transition();
      return { died: false, staggered: true };
    }

    return { died: false, staggered: false };
  }

  override enableAtomic(): void {
    this.atomicEnabled = true;
    this.maxHealth = 3400;
    this.health = 3400;
  }

  override getHitbox(): Rect | null {
    if (this.isDefeated) return null;
    if (this.isTeleporting && this.teleportAlpha < 0.3) return null;
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height / 2,
      w: this.width,
      h: this.height
    };
  }

  shatterCrystal(crystal: AuraCrystal, _player?: any, engine?: any) {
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
      if (chb && rectsIntersect(hitbox, chb)) {
        this.shatterCrystal(c, player, engine);
        return true;
      }
    }
    return false;
  }

  getRandomCrystalPosition(): { x: number; y: number } {
    const spawnPresets = [
      { x: 190 + Math.random() * 120, y: 310 + Math.random() * 35 },
      { x: 740 + Math.random() * 120, y: 310 + Math.random() * 35 },
      { x: 370 + Math.random() * 120, y: 190 + Math.random() * 35 },
      { x: 560 + Math.random() * 120, y: 190 + Math.random() * 35 },
      { x: 450 + Math.random() * 160, y: 320 + Math.random() * 50 },
      { x: 220 + Math.random() * 160, y: 440 + Math.random() * 35 },
      { x: 680 + Math.random() * 160, y: 440 + Math.random() * 35 },
      { x: 470 + Math.random() * 120, y: 430 + Math.random() * 40 }
    ];
    return spawnPresets[Math.floor(Math.random() * spawnPresets.length)];
  }

  override onTakeDamage(_amount: number, _engine?: any): void {
    if (this.whiteFlashTimer <= 0) this.whiteFlashTimer = 0.08;

    // Occasional tactical teleport on hit (with cooldown so combos feel rewarding instead of chasing spam)
    if (!this.isDefeated && !this.isVulnerable && !this.isPhase2Transition && !this.isTeleporting && !this.isDiving && !this.isParryStance) {
      if (this.teleportOnHitCooldown <= 0 && Math.random() < 0.16) {
        this.teleportOnHitCooldown = 3.8;
        const flankX = this.x > GAME_WIDTH / 2 ? 260 + Math.random() * 120 : GAME_WIDTH - 380 + Math.random() * 120;
        const flankY = 150 + Math.random() * 90;
        this.startTeleport(flankX, flankY);
      }
    }

    const phase2Threshold = Math.round(this.maxHealth * 0.6);
    if (this.health <= phase2Threshold && !this.hasTransitionedToPhase2 && !this.isPhase2Transition) {
      this.startPhase2Transition();
    }

    const climaxThreshold = Math.round(this.maxHealth * 0.25);
    if (this.health <= climaxThreshold && !this.isAscendedClimax && this.phase === BossPhase.PHASE_2) {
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
    AudioManager.playPhaseMusic(BossPhase.PHASE_2);
    // Dramatic golden burst marking the shift into Phase 2
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      this.lightBursts.push(new AuraLightBurst(this.x, this.y, a, 520));
    }
  }

  override triggerDefeat(): void {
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
    this.stanceSwitchThreshold = 2 + Math.floor(Math.random() * 2);
  }

  override update(
    dt: number,
    playerX: number,
    playerY: number,
    playerVx: number = 0,
    playerVy: number = 0,
    arena?: any,
    engine?: any
  ): void {
    if (this.isDefeated) {
      this.updateDefeated(dt);
      return;
    }

    this.blueCrystalSpawnTimer += dt;
    if (this.blueCrystalSpawnTimer >= 7.5) {
      const hasBlue = this.crystals.some(c => c.type === 'blue');
      if (!hasBlue) {
        this.blueCrystalSpawnTimer = 0;
        const pos = this.getRandomCrystalPosition();
        this.crystals.push(new AuraCrystal('blue', pos.x, pos.y));
        AudioManager.playCustomSound('laser');
        if (engine && engine.combatFx) {
          engine.combatFx.spawnAlert(pos.x, pos.y - 30, '✦ CRISTAL AZUL', 'counter');
        }
      } else {
        this.blueCrystalSpawnTimer = 5.5;
      }
    }

    this.greenCrystalSpawnTimer += dt;
    if (this.greenCrystalSpawnTimer >= 10.5) {
      const hasGreen = this.crystals.some(c => c.type === 'green');
      if (!hasGreen) {
        this.greenCrystalSpawnTimer = 0;
        const pos = this.getRandomCrystalPosition();
        this.crystals.push(new AuraCrystal('green', pos.x, pos.y));
        AudioManager.playCustomSound('focus_charge');
        if (engine && engine.combatFx) {
          engine.combatFx.spawnAlert(pos.x, pos.y - 30, '✦ CRISTAL VERDE', 'heal');
        }
      } else {
        this.greenCrystalSpawnTimer = 8.0;
      }
    }

    this.cachedPlayerX = playerX;
    this.cachedPlayerY = playerY;
    this.cachedPlayerVx = playerVx;
    this.cachedPlayerVy = playerVy;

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
    if (this.teleportOnHitCooldown > 0) this.teleportOnHitCooldown -= dt;

    if (this.isParryStance) {
      this.parryTimer -= dt;
      if (this.parryTimer <= 0) {
        this.isParryStance = false;
        this.currentAttack = 'IDLE';
        this.attackCooldown = 0.55;
      }
      this.updateProjectiles(dt, playerX, playerY, playerVx, playerVy, engine);
      return;
    }

    if (this.isVulnerable) {
      this.vulnerableTimer -= dt;
      this.wingDroopAngle = Math.min(0.58, this.wingDroopAngle + dt * 2.2);

      const targetVulnY = Math.min(310, GAME_HEIGHT - 260);
      this.y += (targetVulnY - this.y) * dt * 2.5;

      if (Math.random() < 0.3 && this.particles.length < 50) {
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
        const climaxMult = this.isAscendedClimax ? 0.85 : 1.0;
        this.attackCooldown = (this.phase === BossPhase.PHASE_2 ? 0.52 : 0.72) * climaxMult;
        this.attacksSinceRest = 0;
      }
      this.updateProjectiles(dt, playerX, playerY, playerVx, playerVy, engine);
      return;
    } else {
      this.wingDroopAngle = Math.max(0, this.wingDroopAngle - dt * 3.0);
    }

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

    if (!this.isDiving) {
      this.facing = playerX > this.x ? 1 : -1;
    }

    if (!this.isDiving && !this.isTeleporting && (this.currentAttack !== 'FINAL_RAY' || this.stateTimer < 0.6)) {
      this.updateFlight(dt, playerX, playerY);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 2.6;
      if (this.afterimages[i].alpha <= 0) {
        this.afterimages.splice(i, 1);
      }
    }

    for (let i = this.mirrorClones.length - 1; i >= 0; i--) {
      const clone = this.mirrorClones[i];
      clone.timer -= dt;
      clone.alpha = Math.max(0, clone.timer / clone.maxTimer);
      if (clone.timer <= 0) {
        this.mirrorClones.splice(i, 1);
      }
    }

    if (this.isTeleporting) {
      this.updateTeleport(dt);
      this.updateProjectiles(dt, playerX, playerY, playerVx, playerVy, engine);
      return;
    }

    if (this.isTelegraphing) {
      this.attackTelegraphTimer -= dt;
      if (this.attackTelegraphTimer <= 0) {
        this.isTelegraphing = false;
        this.initiateAttack(this.plannedAttack, this.plannedVariant, playerX, playerY);
      }
      this.updateProjectiles(dt, playerX, playerY, playerVx, playerVy, engine);
      return;
    }

    this.stateTimer += dt;
    this.executeCurrentAttack(dt, playerX, playerY);

    if (this.currentAttack === 'IDLE') {
      this.attackCooldown -= dt;
      if (this.attackCooldown <= 0) {
        this.chooseNextAction(playerX, playerY);
      }
    }

    this.updateProjectiles(dt, playerX, playerY, playerVx, playerVy, engine);
  }

  private updateFlight(dt: number, playerX: number, playerY: number) {
    const isP2 = this.phase === BossPhase.PHASE_2;
    this.flightTimer += dt;

    const distToTarget = Math.hypot(this.flightTargetX - this.x, this.flightTargetY - this.y);
    if (this.flightTimer >= this.flightRerollInterval || distToTarget < 50) {
      this.flightTimer = 0;
      this.flightRerollInterval = isP2 ? (1.3 + Math.random() * 0.9) : (1.8 + Math.random() * 1.0);
      this.pickNewFlightAnchor();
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

    if (Math.abs(this.vx) > 140 && Math.random() < 0.28 && this.afterimages.length < 10) {
      this.afterimages.push({
        x: this.x,
        y: this.y,
        alpha: 0.35,
        rotation: this.bodyTilt,
        scaleX: this.facing
      });
    }

    if (Math.abs(playerX - this.x) < 95 && playerY > this.y && playerY - this.y < 230) {
      this.underneathTimer += dt;
      if (this.underneathTimer > 0.65) {
        this.underneathTimer = 0;
        this.flightTargetX = playerX > GAME_WIDTH / 2 ? 240 : GAME_WIDTH - 240;
        this.flightTargetY = 160;
        this.vx = playerX > GAME_WIDTH / 2 ? -320 : 320;
        AudioManager.playCustomSound('dash');
        // Reposition gracefully instead of firing zero-telegraph point-blank bursts
      }
    } else {
      this.underneathTimer = Math.max(0, this.underneathTimer - dt);
    }
  }

  private pickNewFlightAnchor() {
    const anchors = [
      { x: 260, y: 170 },
      { x: 240, y: 280 },
      { x: 440, y: 190 },
      { x: GAME_WIDTH / 2, y: 150 },
      { x: GAME_WIDTH / 2, y: 240 },
      { x: GAME_WIDTH - 440, y: 190 },
      { x: GAME_WIDTH - 240, y: 280 },
      { x: GAME_WIDTH - 260, y: 170 }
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

      // No un-telegraphed projectile spam on reposition teleports; give readable recovery beat
      if (this.phase === BossPhase.PHASE_2 && this.multiTeleportCount > 0) {
        this.multiTeleportCount--;
        const nextX = Math.random() > 0.5 ? 240 + Math.random() * 200 : GAME_WIDTH - 440 + Math.random() * 200;
        const nextY = 150 + Math.random() * 180;
        this.startTeleport(nextX, nextY);
      } else {
        this.attackCooldown = this.phase === BossPhase.PHASE_2 ? 0.42 : 0.62;
        if (this.comboQueue.length > 0) {
          this.attackCooldown = 0.28;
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

  private chooseNextAction(playerX: number, playerY: number) {
    const isP2 = this.phase === BossPhase.PHASE_2;

    if (this.comboQueue.length > 0) {
      const next = this.comboQueue.shift()!;
      this.startTelegraph(next.attack, next.variant || '');
      return;
    }

    this.attacksSinceRest++;
    if (this.attacksSinceRest >= this.requiredAttacksBeforeRest) {
      this.attacksSinceRest = 0;
      this.requiredAttacksBeforeRest = (isP2 ? 5 : 3) + Math.floor(Math.random() * 2);
      const restDuration = this.isAscendedClimax ? 0.85 : isP2 ? 1.15 : 1.60;
      this.enterVulnerableState(restDuration);
      return;
    }

    this.attacksInCurrentStance++;
    if (this.attacksInCurrentStance >= this.stanceSwitchThreshold) {
      this.pickStance();
    }

    const comboChance = this.isAscendedClimax ? 0.78 : isP2 ? 0.65 : 0.40;
    const shouldCombo = Math.random() < comboChance;
    if (shouldCombo) {
      this.generateDynamicCombo(playerX, playerY);
    } else {
      const { attack, variant } = this.selectNonRepetitiveAttack();
      this.startTelegraph(attack, variant);
    }
  }

  private generateDynamicCombo(playerX: number, playerY: number) {
    const isP2 = this.phase === BossPhase.PHASE_2;

    if (this.playerAirTime > 1.2) {
      this.comboQueue = [{ attack: 'CELESTIAL_SPEARS', variant: 'SPEAR_CASCADE_WAVE' }];
      this.startTelegraph('LIGHT_BURSTS', 'BURST_PREDICTIVE_STREAM');
    } else if (this.playerGroundTime > 1.8) {
      this.comboQueue = [{ attack: 'WING_DIVE', variant: 'DIVE_DIRECT_SHOCKWAVE' }];
      this.startTelegraph('CELESTIAL_SPEARS', 'SPEAR_PINCER_WALL');
    } else if (this.playerStillTime > 1.2) {
      if (isP2) {
        this.comboQueue = [{ attack: 'FINAL_RAY', variant: 'SWEEPING_SOLAR_BEAM' }];
        this.startTelegraph('LIGHT_RAIN', 'RAIN_SINE_CURTAIN');
      } else {
        this.comboQueue = [{ attack: 'LIGHT_BURSTS', variant: 'BURST_SPIRAL_FLOWER' }];
        this.startTelegraph('LIGHT_RAIN', 'RAIN_SINE_CURTAIN');
      }
    } else if (this.stance === 'DIVINE_PURSUER') {
      this.comboQueue = [{ attack: 'WING_DIVE', variant: 'DIVE_ZIGZAG_FALCON' }];
      this.startTelegraph('TELEPORT', 'TELEPORT_FEINT_STRIKE');
    } else if (this.stance === 'SOLAR_CALAMITY' && isP2) {
      this.comboQueue = [
        { attack: 'FINAL_RAY', variant: 'SWEEPING_SOLAR_BEAM' },
        { attack: 'CELESTIAL_SPEARS', variant: 'SPEAR_STARBURST' }
      ];
      this.startTelegraph('RADIANT_VORTEX', 'VORTEX_TWIN_BINARY');
    } else {
      const moveA = this.selectNonRepetitiveAttack();
      const moveB = this.selectNonRepetitiveAttack([moveA.attack]);
      this.comboQueue = [{ attack: moveB.attack, variant: moveB.variant }];
      this.startTelegraph(moveA.attack, moveA.variant);
    }
    void playerX;
    void playerY;
  }

  private selectNonRepetitiveAttack(excludeAttacks: string[] = []): { attack: string; variant: string } {
    const isP2 = this.phase === BossPhase.PHASE_2;

    const attackCatalog: { attack: string; variant: string; p2Only?: boolean; stanceWeight: Record<AuraCombatStance, number> }[] = [
      { attack: 'LIGHT_BURSTS', variant: 'BURST_PREDICTIVE_STREAM', stanceWeight: { AERIAL_SANCTUM: 18, DIVINE_PURSUER: 12, SOLAR_CALAMITY: 14 } },
      { attack: 'LIGHT_BURSTS', variant: 'BURST_SPIRAL_FLOWER', stanceWeight: { AERIAL_SANCTUM: 20, DIVINE_PURSUER: 10, SOLAR_CALAMITY: 16 } },
      { attack: 'LIGHT_BURSTS', variant: 'BURST_CROSS_MATRIX', stanceWeight: { AERIAL_SANCTUM: 16, DIVINE_PURSUER: 8, SOLAR_CALAMITY: 14 } },

      { attack: 'CELESTIAL_SPEARS', variant: 'SPEAR_CASCADE_WAVE', stanceWeight: { AERIAL_SANCTUM: 20, DIVINE_PURSUER: 10, SOLAR_CALAMITY: 18 } },
      { attack: 'CELESTIAL_SPEARS', variant: 'SPEAR_PINCER_WALL', stanceWeight: { AERIAL_SANCTUM: 18, DIVINE_PURSUER: 12, SOLAR_CALAMITY: 15 } },
      { attack: 'CELESTIAL_SPEARS', variant: 'SPEAR_STARBURST', stanceWeight: { AERIAL_SANCTUM: 14, DIVINE_PURSUER: 16, SOLAR_CALAMITY: 16 } },

      { attack: 'WING_DIVE', variant: 'DIVE_DIRECT_SHOCKWAVE', stanceWeight: { AERIAL_SANCTUM: 10, DIVINE_PURSUER: 22, SOLAR_CALAMITY: 12 } },
      { attack: 'WING_DIVE', variant: 'DIVE_ZIGZAG_FALCON', stanceWeight: { AERIAL_SANCTUM: 8, DIVINE_PURSUER: 24, SOLAR_CALAMITY: 14 } },
      { attack: 'WING_DIVE', variant: 'DIVE_FAKEOUT_TELEPORT', stanceWeight: { AERIAL_SANCTUM: 6, DIVINE_PURSUER: 20, SOLAR_CALAMITY: 10 } },

      { attack: 'LIGHT_RAIN', variant: 'RAIN_SINE_CURTAIN', stanceWeight: { AERIAL_SANCTUM: 20, DIVINE_PURSUER: 6, SOLAR_CALAMITY: 16 } },
      { attack: 'LIGHT_RAIN', variant: 'RAIN_HOMING_ORBS', stanceWeight: { AERIAL_SANCTUM: 16, DIVINE_PURSUER: 10, SOLAR_CALAMITY: 14 } },

      { attack: 'LIGHT_SPECTERS', variant: 'SPECTER_PHANTOM_DUO', stanceWeight: { AERIAL_SANCTUM: 14, DIVINE_PURSUER: 14, SOLAR_CALAMITY: 12 } },
      { attack: 'LIGHT_SPECTERS', variant: 'SPECTER_MIRROR_CLONES', stanceWeight: { AERIAL_SANCTUM: 16, DIVINE_PURSUER: 12, SOLAR_CALAMITY: 18 } },

      { attack: 'DIVINE_PARRY', variant: 'DIVINE_COUNTER_PARRY', stanceWeight: { AERIAL_SANCTUM: 6, DIVINE_PURSUER: 18, SOLAR_CALAMITY: 8 } },

      { attack: 'RADIANT_VORTEX', variant: 'VORTEX_CENTRAL_SUPERNOVA', p2Only: true, stanceWeight: { AERIAL_SANCTUM: 20, DIVINE_PURSUER: 16, SOLAR_CALAMITY: 32 } },
      { attack: 'RADIANT_VORTEX', variant: 'VORTEX_TWIN_BINARY', p2Only: true, stanceWeight: { AERIAL_SANCTUM: 18, DIVINE_PURSUER: 16, SOLAR_CALAMITY: 34 } },

      { attack: 'FINAL_RAY', variant: 'FINAL_RAY_PILLAR', p2Only: true, stanceWeight: { AERIAL_SANCTUM: 20, DIVINE_PURSUER: 14, SOLAR_CALAMITY: 30 } },
      { attack: 'FINAL_RAY', variant: 'SWEEPING_SOLAR_BEAM', p2Only: true, stanceWeight: { AERIAL_SANCTUM: 22, DIVINE_PURSUER: 16, SOLAR_CALAMITY: 36 } }
    ];

    const candidates = attackCatalog.filter(item => {
      if (item.p2Only && !isP2) return false;
      if (excludeAttacks.includes(item.attack)) return false;
      return true;
    });

    const scoredCandidates = candidates.map(item => {
      let score = item.stanceWeight[this.stance] || 10;

      if (this.recentAttacks.includes(item.attack)) {
        const index = this.recentAttacks.indexOf(item.attack);
        score -= (this.recentAttacks.length - index) * 12;
      }
      if (this.recentVariants.includes(item.variant)) {
        score -= 28;
      }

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

    this.recentAttacks.push(chosen.attack);
    if (this.recentAttacks.length > 5) this.recentAttacks.shift();

    this.recentVariants.push(chosen.variant);
    if (this.recentVariants.length > 5) this.recentVariants.shift();

    return { attack: chosen.attack, variant: chosen.variant };
  }

  private startTelegraph(attack: string, variant: string) {
    this.isTelegraphing = true;
    this.plannedAttack = attack;
    this.plannedVariant = variant;
    const climaxScale = this.isAscendedClimax ? 0.82 : 1.0;
    this.attackTelegraphMax = (this.phase === BossPhase.PHASE_2 ? 0.34 : 0.48) * climaxScale;
    this.attackTelegraphTimer = this.attackTelegraphMax;
    AudioManager.playBossTelegraph(this.phase === BossPhase.PHASE_2 ? 1.24 : 1.08);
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
        this.diveChainRemaining = this.isZigZagDive && isP2 ? 1 : 0;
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
        this.attackCooldown = isP2 ? 0.48 : 0.68;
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
          const totalPetals = isP2 ? 14 : 10;
          const interval = 0.08;
          const petalIndex = Math.floor(this.stateTimer / interval);
          if (petalIndex < totalPetals && this.stateTimer % interval < dt) {
            const spiralAngle = petalIndex * 0.48 + (this.facing > 0 ? 0 : Math.PI);
            this.lightBursts.push(new AuraLightBurst(this.x, this.y, spiralAngle, isP2 ? 680 : 580));
            AudioManager.playCustomSound('nail_hit');
          }
          if (this.stateTimer > totalPetals * interval + 0.16) {
            this.currentAttack = 'IDLE';
            this.attackCooldown = isP2 ? 0.34 : 0.58;
          }
        } else if (this.currentVariant === 'BURST_CROSS_MATRIX') {
          const waves = isP2 ? 4 : 3;
          const interval = 0.15;
          const waveIdx = Math.floor(this.stateTimer / interval);
          if (waveIdx < waves && this.stateTimer % interval < dt) {
            this.lightBursts.push(new AuraLightBurst(120, 120, Math.PI / 4, isP2 ? 700 : 620));
            this.lightBursts.push(new AuraLightBurst(GAME_WIDTH - 120, 120, (3 * Math.PI) / 4, isP2 ? 700 : 620));
            AudioManager.playCustomSound('laser');
          }
          if (this.stateTimer > waves * interval + 0.16) {
            this.currentAttack = 'IDLE';
            this.attackCooldown = isP2 ? 0.36 : 0.62;
          }
        } else {
          const totalBursts = isP2 ? 13 : 8;
          const interval = isP2 ? 0.075 : 0.11;
          const index = Math.floor(this.stateTimer / interval);

          if (index < totalBursts && this.stateTimer % interval < dt) {
            const leadX = this.cachedPlayerX + this.cachedPlayerVx * 0.25;
            const leadY = this.cachedPlayerY + Math.min(50, Math.max(-50, this.cachedPlayerVy * 0.15));
            const baseAngle = Math.atan2(leadY - this.y, leadX - this.x);
            const spread = isP2 ? ((index % 3) - 1) * 0.13 : (Math.random() - 0.5) * 0.12;
            this.lightBursts.push(new AuraLightBurst(this.x, this.y, baseAngle + spread, isP2 ? 780 : 610));
            AudioManager.playCustomSound('nail_hit');
          }

          if (this.stateTimer > totalBursts * interval + 0.16) {
            this.currentAttack = 'IDLE';
            this.attackCooldown = isP2 ? 0.34 : 0.58;
          }
        }
        break;
      }

      case 'CELESTIAL_SPEARS': {
        if (this.currentVariant === 'SPEAR_CASCADE_WAVE') {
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
            this.attackCooldown = isP2 ? 0.50 : 0.72;
          }
        } else if (this.currentVariant === 'SPEAR_PINCER_WALL') {
          const pairs = isP2 ? 4 : 3;
          const interval = 0.16;
          const pairIdx = Math.floor(this.stateTimer / interval);

          if (pairIdx < pairs && this.stateTimer % interval < dt) {
            const offset = pairIdx * 110;
            this.celestialSpears.push(new CelestialSpear(100 + offset, -40, GAME_HEIGHT - 55, isP2));
            this.celestialSpears.push(new CelestialSpear(GAME_WIDTH - 100 - offset, -40, GAME_HEIGHT - 55, isP2));
          }

          if (this.stateTimer > pairs * interval + 0.3) {
            this.currentAttack = 'IDLE';
            this.attackCooldown = isP2 ? 0.52 : 0.74;
          }
        } else {
          const spearCount = isP2 ? 6 : 4;
          const interval = 0.15;
          const idx = Math.floor(this.stateTimer / interval);
          if (idx < spearCount && this.stateTimer % interval < dt) {
            const spawnX = 140 + idx * ((GAME_WIDTH - 280) / (spearCount - 1)) + (Math.random() - 0.5) * 30;
            this.celestialSpears.push(new CelestialSpear(spawnX, -40, GAME_HEIGHT - 55, isP2));
          }
          if (this.stateTimer > spearCount * interval + 0.3) {
            this.currentAttack = 'IDLE';
            this.attackCooldown = isP2 ? 0.50 : 0.72;
          }
        }
        break;
      }

      case 'WING_DIVE': {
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

          this.lightBursts.push(new AuraLightBurst(this.x, this.y, 0, 520));
          this.lightBursts.push(new AuraLightBurst(this.x, this.y, Math.PI, 520));

          if (this.diveChainRemaining > 0) {
            this.diveChainRemaining--;
            const flankX = playerX > GAME_WIDTH / 2 ? playerX - 220 : playerX + 220;
            this.startTeleport(flankX, 180);
            this.comboQueue = [{ attack: 'WING_DIVE', variant: 'DIVE_DIRECT_SHOCKWAVE' }];
          } else {
            this.currentAttack = 'IDLE';
            this.attackCooldown = isP2 ? 0.54 : 0.78;
          }
        }
        break;
      }

      case 'LIGHT_RAIN': {
        const rainDuration = isP2 ? 2.2 : 1.7;
        const spawnRate = isP2 ? 0.12 : 0.19;

        if (this.stateTimer % spawnRate < dt) {
          const rx = Math.random() * (GAME_WIDTH - 200) + 100;
          this.lightSpheres.push(new LightSphereRain(rx, -25, GAME_HEIGHT - 55, isP2));
        }

        if (this.stateTimer > rainDuration) {
          this.currentAttack = 'IDLE';
          this.attackCooldown = isP2 ? 0.52 : 0.74;
        }
        break;
      }

      case 'RADIANT_VORTEX': {
        if (this.stateTimer > 2.6 && this.vortices.length > 0 && !this.vortices[0].hasFiredSpears) {
          AudioManager.playCustomSound('laser');
          const ringCount = this.isAscendedClimax ? 18 : 14;
          for (let vIdx = 0; vIdx < this.vortices.length; vIdx++) {
            const v = this.vortices[vIdx];
            v.hasFiredSpears = true;
            for (let i = 0; i < ringCount; i++) {
              const angle = (i * Math.PI * 2) / ringCount;
              this.lightBursts.push(new AuraLightBurst(v.x, v.y, angle, 500));
            }
          }
        }

        if (this.stateTimer > 3.3) {
          this.currentAttack = 'IDLE';
          this.attackCooldown = this.isAscendedClimax ? 0.48 : 0.65;
        }
        break;
      }

      case 'FINAL_RAY': {
        this.archBackProgress = Math.min(1.0, this.archBackProgress + dt * 2.8);
        if (this.stateTimer > 3.1) {
          this.currentAttack = 'IDLE';
          const rayRest = this.isAscendedClimax ? 0.9 : isP2 ? 1.15 : 1.55;
          this.enterVulnerableState(rayRest);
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

    for (let i = 0; i < 6; i++) {
      const angleA = (i * Math.PI * 2) / 6;
      this.lightBursts.push(new AuraLightBurst(this.x - 220, this.y - 30, angleA, 420));
      this.lightBursts.push(new AuraLightBurst(this.x + 220, this.y - 30, angleA, 420));
    }
  }

  private updateProjectiles(
    dt: number,
    playerX: number,
    playerY: number,
    playerVx: number,
    playerVy: number,
    engine?: any
  ) {
    for (let i = this.crystals.length - 1; i >= 0; i--) {
      if (!this.crystals[i].update(dt)) {
        this.crystals.splice(i, 1);
      }
    }

    const playerRef = engine && engine.player ? engine.player : { x: playerX, y: playerY, w: 32, h: 42, health: 9, maxHealth: 9 };
    for (let i = this.homingBolts.length - 1; i >= 0; i--) {
      if (!this.homingBolts[i].update(dt, this, playerRef, engine)) {
        this.homingBolts.splice(i, 1);
      }
    }

    if (this.lightBursts.length > 36) {
      this.lightBursts.splice(0, this.lightBursts.length - 36);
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
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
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

  override checkCursorSlicing(
    prevX: number,
    prevY: number,
    curX: number,
    curY: number,
    isLeftJustPressed: boolean,
    isLeftDown: boolean,
    engine: any
  ): boolean {
    let sliced = false;
    const mouseDist = Math.hypot(curX - prevX, curY - prevY);

    // 1. Direct cursor slicing on Light Specters
    for (const specter of this.lightSpecters) {
      if (specter.active && !specter.destroyed) {
        const sRect: Rect = {
          x: specter.x - specter.radius,
          y: specter.y - specter.radius,
          w: specter.radius * 2,
          h: specter.radius * 2
        };
        const lineCrossed = lineIntersectsRect(prevX, prevY, curX, curY, sRect);
        const isInside = curX >= sRect.x && curX <= sRect.x + sRect.w && curY >= sRect.y && curY <= sRect.y + sRect.h;

        if ((lineCrossed || isInside) && (mouseDist > 6 || isLeftJustPressed || isLeftDown)) {
          specter.takeDamage(24);
          AudioManager.playNailSlash();
          AudioManager.playNailHit();
          engine.spawnParticles(specter.x, specter.y, 16, '#fef08a', 'circle');
          engine.spawnParticles(specter.x, specter.y, 8, '#ffffff', 'feather');
          engine.combatFx.spawnDamageNumber(specter.x, specter.y - 20, 24, 'crit');
          engine.player.soul = Math.min(MAX_SOUL, engine.player.soul + 8);
          sliced = true;
          break;
        }
      }
    }

    // 2. Direct cursor slicing on Mirror Clones
    for (let i = this.mirrorClones.length - 1; i >= 0; i--) {
      const clone = this.mirrorClones[i];
      const cRect: Rect = { x: clone.x - 45, y: clone.y - 65, w: 90, h: 130 };
      const lineCrossed = lineIntersectsRect(prevX, prevY, curX, curY, cRect);
      const isInside = curX >= cRect.x && curX <= cRect.x + cRect.w && curY >= cRect.y && curY <= cRect.y + cRect.h;

      if ((lineCrossed || isInside) && (mouseDist > 6 || isLeftJustPressed || isLeftDown)) {
        this.mirrorClones.splice(i, 1);
        AudioManager.playNailSlash();
        AudioManager.playCustomSound('impact');
        engine.spawnParticles(clone.x, clone.y, 25, '#fef08a', 'circle');
        engine.spawnParticles(clone.x, clone.y, 15, '#ffffff', 'feather');
        engine.combatFx.spawnAlert(clone.x, clone.y - 30, '✦ CLONE DISSIPADO!', 'counter');
        engine.player.soul = Math.min(MAX_SOUL, engine.player.soul + 10);
        sliced = true;
        break;
      }
    }

    // 3. Direct cursor slicing on Arena Crystals
    for (const crystal of this.crystals) {
      if (crystal.active && !crystal.shattered) {
        const chb = crystal.getHitbox();
        if (chb) {
          const lineCrossed = lineIntersectsRect(prevX, prevY, curX, curY, chb);
          const isInside = curX >= chb.x && curX <= chb.x + chb.w && curY >= chb.y && curY <= chb.y + chb.h;

          if ((lineCrossed || isInside) && (mouseDist > 8 || isLeftJustPressed || isLeftDown)) {
            this.shatterCrystal(crystal, engine.player, engine);
            AudioManager.playNailSlash();
            AudioManager.playNailHit();
            engine.spawnParticles(crystal.x, crystal.y, 22, crystal.type === 'blue' ? '#38bdf8' : '#4ade80', 'circle');
            engine.spawnParticles(crystal.x, crystal.y, 14, '#ffffff', 'feather');
            engine.combatFx.spawnAlert(crystal.x, crystal.y - 25, 'CRISTAL CORTADO!', 'counter');
            engine.player.soul = Math.min(MAX_SOUL, engine.player.soul + 10);
            sliced = true;
            break;
          }
        }
      }
    }

    return sliced;
  }

  override checkPlayerAttackCollisions(hb: any, engine: any): void {
    if (!hb.active) return;

    // 1. Light Specters
    for (const specter of this.lightSpecters) {
      if (specter.active && !specter.destroyed) {
        const sRect: Rect = {
          x: specter.x - specter.radius,
          y: specter.y - specter.radius,
          w: specter.radius * 2,
          h: specter.radius * 2
        };
        if (rectsIntersect(hb, sRect)) {
          const dmg = hb.damage > 0 ? hb.damage : 24;
          specter.takeDamage(dmg);
          AudioManager.playNailHit();
          engine.spawnParticles(specter.x, specter.y, 16, '#fef08a', 'circle');
          engine.combatFx.spawnDamageNumber(specter.x, specter.y - 20, dmg, 'normal');
          if (hb.type === 'nail_down') {
            engine.player.vy = POGO_BOUNCE;
            engine.player.hasDoubleJump = true;
            engine.player.canDash = true;
            AudioManager.playPogo();
          }
          if (!hb.type.startsWith('spell') && !hb.type.includes('cursor')) {
            engine.player.soul = Math.min(MAX_SOUL, engine.player.soul + 8);
          }
          if (hb.type === 'cursor_homing_missile' || hb.type === 'minion_fireball' || hb.type === 'grubberfly_beam') {
            hb.destroyed = true;
          }
          break;
        }
      }
    }

    // 2. Mirror Clones
    for (let i = this.mirrorClones.length - 1; i >= 0; i--) {
      const clone = this.mirrorClones[i];
      const cRect: Rect = { x: clone.x - 45, y: clone.y - 65, w: 90, h: 130 };
      if (rectsIntersect(hb, cRect)) {
        this.mirrorClones.splice(i, 1);
        AudioManager.playNailHit();
        AudioManager.playCustomSound('impact');
        engine.spawnParticles(clone.x, clone.y, 25, '#fef08a', 'circle');
        engine.spawnParticles(clone.x, clone.y, 15, '#ffffff', 'feather');
        engine.combatFx.spawnAlert(clone.x, clone.y - 30, '✦ CLONE DISSIPADO!', 'counter');
        if (!hb.type.startsWith('spell') && !hb.type.includes('cursor')) {
          engine.player.soul = Math.min(MAX_SOUL, engine.player.soul + 10);
        }
        if (hb.type === 'cursor_homing_missile' || hb.type === 'minion_fireball' || hb.type === 'grubberfly_beam') {
          hb.destroyed = true;
        }
        break;
      }
    }

    // 3. Arena Crystals
    for (const crystal of this.crystals) {
      if (crystal.active && !crystal.shattered) {
        const chb = crystal.getHitbox();
        if (chb && rectsIntersect(hb, chb)) {
          this.shatterCrystal(crystal, engine.player, engine);
          AudioManager.playNailHit();
          engine.spawnParticles(crystal.x, crystal.y, 24, crystal.type === 'blue' ? '#38bdf8' : '#4ade80', 'circle');
          engine.spawnParticles(crystal.x, crystal.y, 14, '#ffffff', 'feather');
          engine.combatFx.spawnAlert(
            crystal.x,
            crystal.y - 25,
            crystal.type === 'blue' ? '✦ CRISTAL AZUL ATIVADO!' : '✦ CRISTAL VERDE ATIVADO!',
            'counter'
          );

          if (hb.type === 'nail_down') {
            engine.player.vy = POGO_BOUNCE;
            engine.player.hasDoubleJump = true;
            engine.player.canDash = true;
            AudioManager.playPogo();
          }
          if (!hb.type.startsWith('spell') && !hb.type.includes('cursor')) {
            engine.player.soul = Math.min(MAX_SOUL, engine.player.soul + 12);
          }
          if (hb.type === 'cursor_homing_missile' || hb.type === 'minion_fireball' || hb.type === 'grubberfly_beam') {
            hb.destroyed = true;
          }
          break;
        }
      }
    }
  }

  override checkPlayerHazardCollisions(engine: any, isShadeInvuln: boolean, dt: number): void {
    const player = engine.player;
    const mods = engine.modifiers;
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    const pr = 14;

    // 0. Body Contact (Presença Radiante)
    if (!this.isDefeated && rectsIntersect(player, {
      x: this.x - this.width / 2,
      y: this.y - this.height / 2,
      w: this.width,
      h: this.height
    })) {
      DamageSystem.applyDamageToPlayer(
        player,
        2,
        'Aura Eterna - Presença Radiante',
        player.x < this.x ? -280 : 280,
        -220,
        mods,
        engine,
        'boss_body'
      );
      engine.screenShake = 0.2;
      engine.spawnParticles(px, py, 16, '#fef08a', 'circle');
    }

    // 1. Light Bursts
    for (const burst of this.lightBursts) {
      if (burst.checkCollision(px, py, pr)) {
        burst.active = false;
        if (!isShadeInvuln) {
          DamageSystem.applyDamageToPlayer(player, 1, 'Aura Eterna - Rajada de Luz', burst.vx > 0 ? 250 : -250, -180, mods, engine, 'aura_burst');
          engine.screenShake = 0.18;
        }
        break;
      }
    }

    // 2. Celestial Spears
    for (const spear of this.celestialSpears) {
      if (spear.checkCollision(px, py, pr)) {
        if (!isShadeInvuln) {
          const dmg = spear.state === 'exploding' ? 2 : 1;
          DamageSystem.applyDamageToPlayer(player, dmg, 'Aura Eterna - Lança Celestial', 0, -200, mods, engine, 'celestial_spear');
          engine.screenShake = 0.22;
        }
        break;
      }
    }

    // 3. Light Sphere Rain
    for (const sphere of this.lightSpheres) {
      if (sphere.checkCollision(px, py, pr)) {
        sphere.active = false;
        if (!isShadeInvuln) {
          DamageSystem.applyDamageToPlayer(player, 1, 'Aura Eterna - Chuva de Luz', 0, -180, mods, engine, 'light_rain');
          engine.screenShake = 0.2;
        }
        break;
      }
    }

    // 4. Light Specters
    for (const specter of this.lightSpecters) {
      if (specter.checkCollision(px, py, pr)) {
        if (!isShadeInvuln) {
          DamageSystem.applyDamageToPlayer(player, 1, 'Aura Eterna - Espectro de Luz', specter.vx > 0 ? 200 : -200, -160, mods, engine, 'light_specter');
          engine.screenShake = 0.18;
        }
        specter.triggerExplosion();
        break;
      }
    }

    // 5. Wing Dive Trails
    for (const trail of this.wingDiveTrails) {
      if (trail.checkCollision(px, py, pr)) {
        if (!isShadeInvuln) {
          DamageSystem.applyDamageToPlayer(player, 1, 'Aura Eterna - Rastro Alado', 0, -140, mods, engine, 'dive_trail');
          engine.screenShake = 0.15;
        }
        break;
      }
    }

    // 6. Wing Dive Direct Body Hit
    if (this.isDiving && !isShadeInvuln) {
      const hb = this.getHitbox();
      if (hb && rectsIntersect(player, hb)) {
        DamageSystem.applyDamageToPlayer(player, 2, 'Aura Eterna - Golpe Alado', this.facing * 350, -240, mods, engine, 'wing_dive');
        engine.screenShake = 0.28;
      }
    }

    // 7. Radiant Vortex Pull & Collision
    if (this.isVortexActive && this.vortex) {
      const v = this.vortex;
      const vdx = v.x - px;
      const vdy = v.y - py;
      const vdist = Math.hypot(vdx, vdy);
      if (vdist > 20 && vdist < 380 && !isShadeInvuln) {
        const pullForce = (1 - vdist / 380) * 260 * dt;
        player.x += (vdx / vdist) * pullForce;
        player.y += (vdy / vdist) * pullForce * 0.5;
      }
      if (vdist < 45 && !isShadeInvuln) {
        DamageSystem.applyDamageToPlayer(player, 2, 'Aura Eterna - Vórtice Radiante', vdx > 0 ? -260 : 260, -200, mods, engine, 'radiant_vortex');
        engine.screenShake = 0.25;
      }
    }

    // 8. Final Ray
    for (const ray of this.finalRays) {
      if (ray.checkCollision(px, py, pr)) {
        if (!isShadeInvuln) {
          DamageSystem.applyDamageToPlayer(player, 2, 'Aura Eterna - Raio Final', 0, -280, mods, engine, 'final_ray');
          engine.screenShake = 0.32;
        }
        break;
      }
    }
  }

  override draw(ctx: CanvasRenderingContext2D, camY: number = 0): void {
    renderAuraEternaBoss(ctx, this, camY);
  }

  override onAttackEnd(_endedAttack: string): void {
    if (this.particles.length > 16) {
      this.particles.splice(0, this.particles.length - 16);
    }
    if (!this.isDiving && this.afterimages.length > 0) {
      this.afterimages = [];
    }
  }

  override destroy(): void {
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
    this.particles = [];
  }
}
