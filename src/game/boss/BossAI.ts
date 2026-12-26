import { GAME_WIDTH } from '../constants';
import { BossPhase, BossAttackType, BOSS_TOTAL_HEALTH, PHASE_THRESHOLDS, BossPositionNode } from './types';
import { BeamBurstRay, RadialSword, FallingSword, SwordWallEntity, WallOfLightEntity, HomingOrb, BigBeamLaser, Particle } from './Projectiles';
import { AudioManager } from '../../audio/AudioManager';
import { BaseBoss } from './BaseBoss';
import { AntiRepetitionSelector, BossHudMetadata, Rect, formatBossPhaseTitle, rectsIntersect } from './BossShared';
import { renderRadianceBoss } from './renderers/RadianceRenderer';
import { DamageSystem } from '../damage/DamageSystem';
import { POGO_BOUNCE } from '../constants';

const RADIANCE_PHASE_TITLES: Partial<Record<BossPhase, string>> = {
  [BossPhase.INTRO]: 'O Despertar',
  [BossPhase.PHASE_1]: 'Fase I • Tempestade de Luz',
  [BossPhase.PHASE_2]: 'Fase II • Solo de Espinhos',
  [BossPhase.PHASE_3]: 'Fase III • Chuva Perpétua',
  [BossPhase.TRANSITION_3_4]: 'Queda no Vazio...',
  [BossPhase.PHASE_4]: 'Fase IV • O Santuário dos Céus',
  [BossPhase.PHASE_5]: 'Fase V • A Grande Ascensão',
  [BossPhase.PHASE_6]: 'Fase VI • O Duelo no Ápice',
  [BossPhase.FINAL_VULNERABLE]: 'Golpe Final no Vazio',
  [BossPhase.DEFEATED]: 'A Luz Extinguida'
};

const RADIANCE_DREAM_QUOTES = [
  '...A LUZ... NUNCA SE APAGARÁ...',
  '...ME LEMBREM...',
  '...EU SOU O AMANHECER DO MUNDO...',
  '...ANTIGOS... VOCÊS CAÍRAM...',
  '...O VAZIO NÃO PODE ME CONSUMIR...'
];

export class BossAI extends BaseBoss {
  readonly bossId = 'radiance';

  targetX: number = 600;
  targetY: number = 220;
  override width: number = 110;
  override height: number = 140;

  override health: number = BOSS_TOTAL_HEALTH;
  override maxHealth: number = BOSS_TOTAL_HEALTH;
  damageTakenThisPhase: number = 0;

  override phase: BossPhase = BossPhase.INTRO;
  currentAttack: BossAttackType = BossAttackType.IDLE;

  // Timers & States
  teleportCooldown: number = 2.2;
  attackCooldown: number = 1.0;
  teleportProgress: number = 0;
  teleportDuration: number = 0.65;
  teleportOriginX: number = 600;
  teleportOriginY: number = 250;
  teleportScaleX: number = 1;
  teleportScaleY: number = 1;
  teleportFlashIntensity: number = 0;
  isAtomicRadiance: boolean = false;

  // Projectile Collections
  beams: BeamBurstRay[] = [];
  radialSwords: RadialSword[] = [];
  fallingSwords: FallingSword[] = [];
  swordWalls: SwordWallEntity[] = [];
  wallsOfLight: WallOfLightEntity[] = [];
  orbs: HomingOrb[] = [];
  bigBeams: BigBeamLaser[] = [];
  particles: Particle[] = [];

  // Modular Attack Selector
  private attackSelector = new AntiRepetitionSelector<BossAttackType>(3, 0.1, 0.35);

  // Teleport Spawn Nodes per phase (centered for 1600px wide arena)
  phase1Nodes: BossPositionNode[] = [
    { x: 360, y: 240, id: 'top_left' },
    { x: 800, y: 190, id: 'top_center' },
    { x: 1240, y: 240, id: 'top_right' },
    { x: 320, y: 400, id: 'mid_left' },
    { x: 800, y: 340, id: 'mid_center' },
    { x: 1280, y: 400, id: 'mid_right' }
  ];

  phase4Nodes: BossPositionNode[] = [
    { x: 350, y: 390, id: 'plat_1' },
    { x: 610, y: 260, id: 'plat_2' },
    { x: 990, y: 260, id: 'plat_3' },
    { x: 1250, y: 390, id: 'plat_4' },
    { x: 800, y: 165, id: 'plat_5' }
  ];

  phase6Nodes: BossPositionNode[] = [
    { x: 430, y: 280, id: 'summit_left' },
    { x: 800, y: 200, id: 'summit_center' },
    { x: 1170, y: 280, id: 'summit_right' }
  ];

  lastNodeId: string = '';

  // Visual Animation Variables
  wingAngle: number = 0;
  haloRotation: number = 0;
  shudderOffset: number = 0;
  crownGlow: number = 1;
  voidTendrilProg: number = 0;
  attackSafetyTimer: number = 0;
  attackBusyTimer: number = 0;
  attackFlareTimer: number = 0;
  private phase3Cycle: number = 0;
  private phase6Cycle: number = 0;
  private scheduledActions: { remaining: number; fn: () => void }[] = [];

  constructor() {
    super();
    this.startIntro();
  }

  override isAtomicMode(): boolean {
    return this.isAtomicRadiance;
  }

  override getHudMetadata(): BossHudMetadata {
    if (this.isAtomicRadiance) {
      return {
        name: 'Radiação Atômica',
        title: `Modo Atômico • ${formatBossPhaseTitle(this.phase, RADIANCE_PHASE_TITLES, 'Nível Extremo')}`,
        theme: 'atomic'
      };
    }
    return {
      name: 'A Radiância Primordial',
      title: formatBossPhaseTitle(this.phase, RADIANCE_PHASE_TITLES, 'Golpe Final no Vazio'),
      theme: 'radiance'
    };
  }

  override getDreamDialogue(): string {
    return RADIANCE_DREAM_QUOTES[Math.floor(Math.random() * RADIANCE_DREAM_QUOTES.length)];
  }

  override enableAtomic(): void {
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

  startIntro() {
    this.phase = BossPhase.INTRO;
    this.stateTimer = 0;
    this.x = 800;
    this.y = 220;
    this.targetX = 800;
    this.teleportOriginX = 800;
    AudioManager.playPhaseMusic(BossPhase.INTRO);
  }

  override getHitbox(): Rect | null {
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

  override processPhaseThresholds(): { died: boolean; staggered: boolean } {
    if (this.health <= 0) {
      this.triggerDefeat();
      return { died: true, staggered: false };
    }

    const scale = this.maxHealth / BOSS_TOTAL_HEALTH;
    const p1Threshold = this.maxHealth - PHASE_THRESHOLDS.PHASE_1 * scale;
    const p2Threshold = this.maxHealth - (PHASE_THRESHOLDS.PHASE_1 + PHASE_THRESHOLDS.PHASE_2) * scale;
    const p3Threshold = this.maxHealth - (PHASE_THRESHOLDS.PHASE_1 + PHASE_THRESHOLDS.PHASE_2 + PHASE_THRESHOLDS.PHASE_3) * scale;
    const p4Threshold = PHASE_THRESHOLDS.PHASE_6 * scale;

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

  transitionToPhase(nextPhase: BossPhase, arena?: any) {
    this.phase = nextPhase;
    this.stateTimer = 0;
    this.invulnTimer = 0;
    this.isStaggered = false;
    this.vulnerableToFinish = false;
    this.currentAttack = BossAttackType.IDLE;
    this.attackBusyTimer = 0;
    this.damageTakenThisPhase = 0;
    // Always reset teleport scale/alpha so Radiance never stays stretched across transitions
    this.isTeleporting = false;
    this.teleportProgress = 0;
    this.teleportScaleX = 1;
    this.teleportScaleY = 1;
    this.teleportAlpha = 1;
    this.teleportFlashIntensity = 0;
    AudioManager.playPhaseMusic(nextPhase);

    this.beams = [];
    this.bigBeams = [];
    this.scheduledActions = [];
    this.phase3Cycle = 0;
    this.phase6Cycle = 0;

    if (nextPhase === BossPhase.PHASE_3) {
      this.x = 800;
      this.y = 220;
      this.attackCooldown = 0.5;
    } else if (nextPhase === BossPhase.TRANSITION_3_4) {
      this.x = 800;
      this.y = 260;
      this.isStaggered = true;
      this.voidTendrilProg = 0;
      if (arena && typeof arena.setPhase === 'function') {
        arena.setPhase(BossPhase.TRANSITION_3_4);
      }
      AudioManager.playBossStagger();
    } else if (nextPhase === BossPhase.PHASE_5) {
      this.x = 800;
      this.y = -2500;
    } else if (nextPhase === BossPhase.PHASE_6) {
      this.x = 800;
      this.y = 200;
      this.attackCooldown = 0.55;
      this.teleportCooldown = 2.2;
    } else if (nextPhase === BossPhase.FINAL_VULNERABLE) {
      this.x = 800;
      this.y = 260;
      this.vulnerableToFinish = true;
    }
  }

  override triggerDefeat(): void {
    this.isDefeated = true;
    this.phase = BossPhase.DEFEATED;
    this.stateTimer = 0;
    this.scheduledActions = [];
    this.beams = [];
    this.orbs = [];
    this.radialSwords = [];
    this.fallingSwords = [];
    this.swordWalls = [];
    this.wallsOfLight = [];
    AudioManager.playFinalClimax();
  }

  override update(dt: number, px: number, py: number, pvx: number, pvy: number, arena?: any): void {
    this.stateTimer += dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.whiteFlashTimer > 0) this.whiteFlashTimer -= dt;
    if (this.attackFlareTimer > 0) this.attackFlareTimer = Math.max(0, this.attackFlareTimer - dt);
    if (this.attackBusyTimer > 0) this.attackBusyTimer = Math.max(0, this.attackBusyTimer - dt);
    this.wingAngle += dt * (this.attackFlareTimer > 0 ? 5.2 : 3.5);
    this.haloRotation += dt * (this.attackFlareTimer > 0 ? 3.0 : 1.5);

    // Deterministic timer queue (replaces leaky setTimeout spawns)
    for (let i = this.scheduledActions.length - 1; i >= 0; i--) {
      const act = this.scheduledActions[i];
      act.remaining -= dt;
      if (act.remaining <= 0) {
        this.scheduledActions.splice(i, 1);
        if (!this.isDefeated) act.fn();
      }
    }

    if (this.currentAttack !== BossAttackType.IDLE) {
      this.attackSafetyTimer += dt;
      if (this.attackSafetyTimer > 3.2) {
        this.currentAttack = BossAttackType.IDLE;
        this.attackCooldown = 0.45;
        this.attackSafetyTimer = 0;
      }
    } else {
      this.attackSafetyTimer = 0;
    }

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

    // Zero-allocation in-place projectile updates
    const platforms = arena?.platforms ?? [];
    for (let i = this.beams.length - 1; i >= 0; i--) {
      if (!this.beams[i].update(dt)) this.beams.splice(i, 1);
    }
    for (let i = this.radialSwords.length - 1; i >= 0; i--) {
      if (!this.radialSwords[i].update(dt)) this.radialSwords.splice(i, 1);
    }
    for (let i = this.fallingSwords.length - 1; i >= 0; i--) {
      if (!this.fallingSwords[i].update(dt)) this.fallingSwords.splice(i, 1);
    }
    for (let i = this.swordWalls.length - 1; i >= 0; i--) {
      if (!this.swordWalls[i].update(dt)) this.swordWalls.splice(i, 1);
    }
    for (let i = this.wallsOfLight.length - 1; i >= 0; i--) {
      if (!this.wallsOfLight[i].update(dt)) this.wallsOfLight.splice(i, 1);
    }
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      if (!this.orbs[i].update(dt, px, py, platforms)) this.orbs.splice(i, 1);
    }
    for (let i = this.bigBeams.length - 1; i >= 0; i--) {
      if (!this.bigBeams[i].update(dt, px, py)) this.bigBeams.splice(i, 1);
    }

    switch (this.phase) {
      case BossPhase.INTRO:
        if (this.stateTimer > 2.6) {
          this.transitionToPhase(BossPhase.PHASE_1);
        }
        break;

      case BossPhase.PHASE_1:
      case BossPhase.PHASE_2:
        this.updateStandardPhases(dt, px, py, arena);
        break;

      case BossPhase.PHASE_3:
        this.updatePhase3(dt, px, py, arena);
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
        if (this.stateTimer > 1.8 && this.orbs.length < 2) {
          const spawnX = px + (Math.random() > 0.5 ? 1 : -1) * (200 + Math.random() * 300);
          const spawnY = py - 100 - Math.random() * 300;
          this.orbs.push(new HomingOrb(spawnX, spawnY, Math.random() * Math.PI * 2, 290));
        }
        break;

      case BossPhase.DEFEATED:
        break;
    }
  }

  private schedule(delay: number, fn: () => void) {
    this.scheduledActions.push({ remaining: delay, fn });
  }

  private updateStandardPhases(dt: number, px: number, py: number, arena: any) {
    this.attackCooldown -= dt;
    this.teleportCooldown -= dt;

    // Never teleport while an active attack is still executing!
    const isIdleAndFree = this.currentAttack === BossAttackType.IDLE && this.attackBusyTimer <= 0;

    if (this.teleportCooldown <= 0 && !this.isTeleporting && isIdleAndFree) {
      this.executeTeleport(this.phase1Nodes);
    }

    if (this.updateTeleport(dt)) return;

    if (this.attackCooldown <= 0 && isIdleAndFree) {
      this.chooseNextAttack(arena, px, py);
    }
  }

  private updatePhase3(dt: number, px: number, py: number, arena: any) {
    arena.triggerSpikeFloor('all_edges');
    this.x = 800 + Math.sin(this.stateTimer * 0.85) * 140;
    this.y = 215 + Math.cos(this.stateTimer * 1.1) * 16;
    this.attackCooldown -= dt;
    if (this.attackCooldown <= 0) {
      this.phase3Cycle++;
      if (this.phase3Cycle % 3 === 1) {
        this.executeSwordRain(px, this.isAtomicRadiance ? 1.5 : 1.32);
        this.executeBeamBurst();
      } else if (this.phase3Cycle % 3 === 2) {
        // Signature Phase 3 escalating attack: double cross-wall + homing orbs
        this.executeSwordWall(py);
        this.schedule(0.35, () => this.spawnSafeOrb(px, py, 415));
      } else {
        // Dramatic radial sun-burst sword ring + rain
        this.executeSwordBurst();
        this.schedule(0.35, () => this.executeSwordRain(px, 1.3));
      }
      this.attackCooldown = this.isAtomicRadiance ? 1.1 : 1.7;
    }
  }

  private updateTransitionCutscene(dt: number, py: number, arena: any) {
    if (arena && arena.currentPhase !== BossPhase.TRANSITION_3_4) {
      arena.setPhase(BossPhase.TRANSITION_3_4);
    }
    this.voidTendrilProg += dt * 0.35;
    this.shudderOffset = (Math.random() - 0.5) * 8;
    this.y += Math.sin(this.stateTimer * 2) * 10 * dt;

    // Wait long enough for player to see the warning and climb onto a floating platform before floor disappears
    const playerOnUpperPlatform = py < 610;
    if ((this.stateTimer > 2.6 && playerOnUpperPlatform) || this.stateTimer > 6.0) {
      this.isStaggered = false;
      arena.setPhase(BossPhase.PHASE_4);
      this.transitionToPhase(BossPhase.PHASE_4, arena);
    }
  }

  private updatePhase4(dt: number, px: number, py: number, arena: any) {
    this.attackCooldown -= dt;
    this.teleportCooldown -= dt;

    const isIdleAndFree = this.currentAttack === BossAttackType.IDLE && this.attackBusyTimer <= 0;

    if (this.teleportCooldown <= 0 && !this.isTeleporting && isIdleAndFree) {
      this.executeTeleport(this.phase4Nodes);
    }

    if (this.updateTeleport(dt)) return;

    if (this.attackCooldown <= 0 && isIdleAndFree) {
      this.chooseNextAttack(arena, px, py);
    }
  }

  private updatePhase5Climb(dt: number, px: number, py: number, pvx: number, pvy: number, arena: any) {
    this.attackCooldown -= dt;
    this.x = 800;
    this.y = arena.camY - 150;

    if (this.attackCooldown <= 0) {
      this.executeBigBeam(px, py, pvx, pvy);
      this.attackCooldown = this.isAtomicRadiance ? 1.7 : 2.35;
    }

    if (py <= -2150) {
      arena.setPhase(BossPhase.PHASE_6);
      this.transitionToPhase(BossPhase.PHASE_6, arena);
    }
  }

  private updatePhase6Summit(dt: number, px: number, py: number) {
    this.attackCooldown -= dt;
    this.teleportCooldown -= dt;

    const isIdleAndFree = this.currentAttack === BossAttackType.IDLE && this.attackBusyTimer <= 0;

    if (this.teleportCooldown <= 0 && !this.isTeleporting && isIdleAndFree) {
      this.executeTeleport(this.phase6Nodes);
      this.teleportCooldown = this.isAtomicRadiance ? 1.5 : 2.3;
    }

    if (this.updateTeleport(dt)) return;

    if (this.attackCooldown <= 0 && isIdleAndFree) {
      this.phase6Cycle++;
      if (this.phase6Cycle % 3 === 1) {
        this.executeOrbBarrage(px, py);
        this.schedule(0.45, () => this.executeOrbBarrage(px, py));
        this.attackBusyTimer = 1.05;
        this.attackCooldown = this.isAtomicRadiance ? 1.0 : 1.45;
      } else if (this.phase6Cycle % 3 === 2) {
        this.executeBeamBurst();
        this.attackCooldown = this.isAtomicRadiance ? 1.05 : 1.45;
      } else {
        this.executeSwordBurst();
        this.attackCooldown = this.isAtomicRadiance ? 0.9 : 1.3;
      }
    }
  }

  executeTeleport(nodes: BossPositionNode[]) {
    const availableNodes = nodes.filter(n => n.id !== this.lastNodeId);
    const chosen = availableNodes[Math.floor(Math.random() * availableNodes.length)] || nodes[0];

    this.lastNodeId = chosen.id;
    this.targetX = chosen.x;
    this.targetY = chosen.y;
    this.teleportOriginX = this.x;
    this.teleportOriginY = this.y;
    this.isTeleporting = true;
    this.teleportProgress = 0;
    this.teleportDuration = this.isAtomicRadiance ? 0.42 : 0.6;
    this.teleportAlpha = 1;
    this.teleportScaleX = 1;
    this.teleportScaleY = 1;
    this.teleportFlashIntensity = 1;
    this.teleportCooldown = (this.isAtomicRadiance ? 0.9 : 2.0) + Math.random() * 0.65;
    AudioManager.playBossTeleport();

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

  private updateTeleport(dt: number): boolean {
    if (!this.isTeleporting) return false;

    this.teleportProgress += dt / this.teleportDuration;
    const p = this.teleportProgress;
    this.teleportFlashIntensity = Math.max(0, this.teleportFlashIntensity - dt * 2.5);

    if (p < 0.45) {
      const sub = p / 0.45;
      this.x = this.teleportOriginX;
      this.y = this.teleportOriginY;
      this.teleportScaleX = Math.max(0.06, 1 - sub * 0.94);
      this.teleportScaleY = 1 + sub * 1.8;
      this.teleportAlpha = Math.max(0.05, 1 - Math.pow(sub, 1.6));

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
    } else {
      const sub = (p - 0.45) / 0.55;
      this.x = this.targetX;
      this.y = this.targetY;
      this.teleportScaleX = Math.min(1, 0.2 + Math.sin(sub * Math.PI * 0.5) * 0.8);
      this.teleportScaleY = Math.min(1, 0.35 + Math.sin(sub * Math.PI * 0.5) * 0.65);
      this.teleportAlpha = Math.min(1, 0.15 + sub * 0.85);
      this.wingAngle += dt * 20;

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

  private chooseNextAttack(arena: any, px: number, py: number) {
    const weights: Partial<Record<BossAttackType, number>> = {
      [BossAttackType.BEAM_BURST]: 20,
      [BossAttackType.SWORD_BURST]: 18,
      [BossAttackType.SWORD_RAIN]: 20,
      [BossAttackType.SWORD_WALL]: 16,
      [BossAttackType.WALL_OF_LIGHT]: 14,
      [BossAttackType.ORB]: 18
    };
    if (this.phase === BossPhase.PHASE_2) {
      weights[BossAttackType.SPIKE_FLOOR] = 15;
    }

    const chosen = this.attackSelector.pick(weights, BossAttackType.BEAM_BURST);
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
        this.executeSwordWall(py);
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
      this.schedule(0.15, () => {
        this.orbs.push(new HomingOrb(this.x, this.y, Math.random() * Math.PI * 2, 420));
      });
      this.schedule(0.35, () => {
        this.executeSwordRain(px, 1.5);
      });
    }
  }

  private spawnSafeOrb(px: number, py: number, speed: number) {
    // Always spawn safely away from player (>= 220px) and clearly inside the visible arena
    let sx = px;
    let sy = py - 240;
    for (let attempt = 0; attempt < 8; attempt++) {
      const side = Math.random() > 0.5 ? 1 : -1;
      const candX = Math.max(120, Math.min(GAME_WIDTH - 120, px + side * (250 + Math.random() * 380)));
      const candY = Math.max(110, Math.min(720, py - 140 + (Math.random() - 0.5) * 280));
      if (Math.hypot(candX - px, candY - py) >= 220) {
        sx = candX;
        sy = candY;
        break;
      }
    }
    const angle = Math.atan2(py - sy, px - sx);
    AudioManager.playOrbSpawn();
    this.orbs.push(new HomingOrb(sx, sy, angle, speed));
  }

  executeBeamBurst() {
    this.attackFlareTimer = 0.7;
    this.attackBusyTimer = 1.25;
    AudioManager.playBeamTelegraph();
    const baseAngles = [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4, Math.PI, (5 * Math.PI) / 4, (3 * Math.PI) / 2, (7 * Math.PI) / 4];

    for (let i = 0; i < baseAngles.length; i++) {
      this.beams.push(new BeamBurstRay(this.x, this.y, baseAngles[i] + 0.1));
    }

    this.schedule(0.42, () => {
      AudioManager.playBeamFire();
      for (let i = 0; i < baseAngles.length; i++) {
        this.beams.push(new BeamBurstRay(this.x, this.y, baseAngles[i] + Math.PI / 8));
      }
    });

    this.schedule(0.84, () => {
      AudioManager.playBeamFire();
      for (let i = 0; i < baseAngles.length; i++) {
        this.beams.push(new BeamBurstRay(this.x, this.y, baseAngles[i] + Math.PI / 16));
      }
      this.currentAttack = BossAttackType.IDLE;
      this.attackCooldown = this.phase === BossPhase.PHASE_2 ? 0.78 : 0.95;
    });
  }

  executeSwordBurst() {
    this.attackFlareTimer = 0.55;
    this.attackBusyTimer = 1.05;
    AudioManager.playSwordBurst();
    const ringCount = this.phase === BossPhase.PHASE_2 ? 10 : 8;
    for (let i = 0; i < ringCount; i++) {
      const angle = (i / ringCount) * Math.PI * 2;
      this.radialSwords.push(new RadialSword(this.x, this.y, angle, 0));
      this.radialSwords.push(new RadialSword(this.x, this.y, angle + Math.PI / ringCount, 0.38));
    }
    this.currentAttack = BossAttackType.IDLE;
    this.attackCooldown = this.phase === BossPhase.PHASE_2 ? 0.85 : 1.05;
  }

  executeSwordRain(px: number, speedMultiplier: number = 1.0) {
    this.attackFlareTimer = 0.45;
    this.attackBusyTimer = 1.1;
    AudioManager.playSwordBurst();
    const columns = this.phase === BossPhase.PHASE_2 ? 16 : 14;
    const spacing = GAME_WIDTH / columns;
    const safeCol = Math.floor(px / spacing);

    for (let i = 0; i < columns; i++) {
      if (i === safeCol || i === (safeCol + 4) % columns) continue;
      const sx = i * spacing + spacing / 2;
      const delay = Math.random() * 0.28;
      const sword = new FallingSword(sx, -50, delay);
      sword.speed *= speedMultiplier * (this.phase === BossPhase.PHASE_2 ? 1.15 : 1.0);
      this.fallingSwords.push(sword);
    }
    this.currentAttack = BossAttackType.IDLE;
    this.attackCooldown = this.phase === BossPhase.PHASE_2 ? 0.95 : 1.2;
  }

  executeSwordWall(py: number) {
    this.attackFlareTimer = 0.45;
    this.attackBusyTimer = this.phase === BossPhase.PHASE_2 ? 1.45 : 1.1;
    AudioManager.playSwordWall();
    const dir = Math.random() < 0.5 ? 'left' : 'right';
    const gapY = Math.max(180, Math.min(720, py + (Math.random() - 0.5) * 90));
    this.swordWalls.push(new SwordWallEntity(dir, gapY, this.phase === BossPhase.PHASE_2 ? 600 : 540));

    // Phase 2 Signature Escalation: follow-up opposite cross-wall!
    if (this.phase === BossPhase.PHASE_2) {
      const oppDir = dir === 'left' ? 'right' : 'left';
      const oppGapY = Math.max(200, Math.min(700, gapY + (gapY > 450 ? -180 : 180)));
      this.schedule(0.75, () => {
        AudioManager.playSwordWall();
        this.swordWalls.push(new SwordWallEntity(oppDir, oppGapY, 610));
      });
    }

    this.currentAttack = BossAttackType.IDLE;
    this.attackCooldown = this.phase === BossPhase.PHASE_2 ? 1.15 : 1.45;
  }

  executeWallOfLight(px: number) {
    this.attackFlareTimer = 0.5;
    this.attackBusyTimer = 1.25;
    AudioManager.playWallOfLight();
    const dir = px > GAME_WIDTH / 2 ? 'left' : 'right';
    this.wallsOfLight.push(new WallOfLightEntity(dir, this.phase === BossPhase.PHASE_2 ? 500 : 450));
    this.currentAttack = BossAttackType.IDLE;
    this.attackCooldown = this.phase === BossPhase.PHASE_2 ? 1.3 : 1.65;
  }

  executeOrbs(px: number, py: number) {
    this.attackFlareTimer = 0.65;
    const count = this.phase === BossPhase.PHASE_2 ? 4 : 3;
    this.attackBusyTimer = 0.55 + count * 0.48;
    for (let i = 0; i < count; i++) {
      this.schedule(i * 0.52, () => {
        this.spawnSafeOrb(px, py, this.phase === BossPhase.PHASE_2 ? 420 : 390);
      });
    }
    this.currentAttack = BossAttackType.IDLE;
    this.attackCooldown = this.phase === BossPhase.PHASE_2 ? 1.2 : 1.45;
  }

  executeOrbBarrage(px: number, py: number) {
    this.attackFlareTimer = 0.45;
    this.attackBusyTimer = 0.75;
    this.spawnSafeOrb(px, py, 375);
    this.currentAttack = BossAttackType.IDLE;
    this.attackCooldown = 1.25;
  }

  executeBigBeam(px: number, py: number, pvx: number, pvy: number) {
    this.attackFlareTimer = 0.6;
    this.attackBusyTimer = 1.2;
    AudioManager.playBigBeamCharge();
    this.bigBeams.push(new BigBeamLaser(this.x, this.y, px, py, pvx, pvy));
    this.currentAttack = BossAttackType.IDLE;
    this.attackCooldown = 1.7;
  }

  executeSpikeFloor(arena: any, px: number) {
    this.attackFlareTimer = 0.45;
    this.attackBusyTimer = 0.9;
    AudioManager.playSpikesErupt();
    const zone = px < GAME_WIDTH / 2 ? 'left' : 'right';
    arena.triggerSpikeFloor(zone);
    this.currentAttack = BossAttackType.IDLE;
    this.attackCooldown = 1.15;
  }

  override checkPlayerAttackCollisions(hb: any, engine: any): void {
    if (!hb.active || hb.type !== 'nail_down') return;

    for (const orb of this.orbs) {
      if (orb.active && rectsIntersect(hb, { x: orb.x - orb.radius, y: orb.y - orb.radius, w: orb.radius * 2, h: orb.radius * 2 })) {
        engine.player.vy = POGO_BOUNCE;
        engine.player.hasDoubleJump = true;
        engine.player.canDash = true;
        hb.hasHitBoss = true;
        orb.active = false;
        AudioManager.playPogo();
        engine.spawnParticles(orb.x, orb.y, 20, '#fde047', 'circle');
      }
    }

    for (const sword of this.radialSwords) {
      if (sword.active && rectsIntersect(hb, { x: sword.x - 15, y: sword.y - 15, w: 30, h: 30 })) {
        engine.player.vy = POGO_BOUNCE;
        engine.player.hasDoubleJump = true;
        engine.player.canDash = true;
        hb.hasHitBoss = true;
        AudioManager.playPogo();
        engine.spawnParticles(sword.x, sword.y, 15, '#ffffff', 'circle');
      }
    }
  }

  override checkPlayerHazardCollisions(engine: any, isShadeInvuln: boolean): void {
    const px = engine.player.x + engine.player.w / 2;
    const py = engine.player.y + engine.player.h / 2;
    const mods = engine.modifiers;

    for (const beam of this.beams) {
      if (beam.checkCollision(px, py, 14)) {
        DamageSystem.applyDamageToPlayer(engine.player, 2, 'Absolute Radiance - Beam Burst', engine.player.facing * -200, -220, mods, engine, 'beam');
        engine.screenShake = 0.22;
        break;
      }
    }

    for (const sword of this.radialSwords) {
      if (sword.checkCollision(px, py, 14)) {
        DamageSystem.applyDamageToPlayer(engine.player, 2, 'Absolute Radiance - Radial Sword', Math.cos(sword.angle) > 0 ? 250 : -250, -200, mods, engine, 'radial_sword');
        engine.screenShake = 0.18;
        break;
      }
    }

    for (const fSword of this.fallingSwords) {
      if (fSword.checkCollision(px, py, 14)) {
        DamageSystem.applyDamageToPlayer(engine.player, 2, 'Absolute Radiance - Falling Sword', 0, -200, mods, engine, 'falling_sword');
        engine.screenShake = 0.18;
        break;
      }
    }

    for (const sWall of this.swordWalls) {
      if (sWall.checkCollision(px, py, 14, isShadeInvuln)) {
        DamageSystem.applyDamageToPlayer(engine.player, 2, 'Absolute Radiance - Sword Wall', sWall.direction === 'left' ? 300 : -300, -200, mods, engine, 'sword_wall');
        engine.screenShake = 0.2;
        break;
      }
    }

    for (const lWall of this.wallsOfLight) {
      if (lWall.checkCollision(px, py, isShadeInvuln)) {
        DamageSystem.applyDamageToPlayer(engine.player, 2, 'Absolute Radiance - Wall of Light', lWall.direction === 'left' ? 350 : -350, -200, mods, engine, 'wall_of_light');
        engine.screenShake = 0.22;
        break;
      }
    }

    for (const orb of this.orbs) {
      if (orb.checkCollision(px, py, 14)) {
        if (isShadeInvuln) {
          orb.active = false;
          AudioManager.playNailHit();
          engine.spawnParticles(orb.x, orb.y, 15, '#94a3b8', 'square');
        } else {
          orb.active = false;
          DamageSystem.applyDamageToPlayer(engine.player, 2, 'Absolute Radiance - Homing Orb', orb.vx > 0 ? 250 : -250, -200, mods, engine, 'homing_orb');
          engine.screenShake = 0.2;
          engine.spawnParticles(orb.x, orb.y, 25, '#fde047', 'circle');
        }
        break;
      }
    }

    for (const bBeam of this.bigBeams) {
      if (bBeam.checkCollision(px, py, 14)) {
        DamageSystem.applyDamageToPlayer(engine.player, 2, 'Absolute Radiance - Big Beam', 0, -260, mods, engine, 'big_beam');
        engine.screenShake = 0.28;
        break;
      }
    }
  }

  override draw(ctx: CanvasRenderingContext2D, camY: number = 0): void {
    renderRadianceBoss(ctx, this, camY);
  }

  override onAttackEnd(_endedAttack: string): void {
    this.scheduledActions = [];
    if (this.particles.length > 16) {
      this.particles.splice(0, this.particles.length - 16);
    }
  }

  override destroy(): void {
    this.scheduledActions = [];
    this.beams = [];
    this.radialSwords = [];
    this.fallingSwords = [];
    this.swordWalls = [];
    this.wallsOfLight = [];
    this.orbs = [];
    this.bigBeams = [];
    this.particles = [];
    this.attackSelector.clear();
  }
}
