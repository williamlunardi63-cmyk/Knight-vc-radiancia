import { GAME_WIDTH, GAME_HEIGHT, GRAVITY, MAX_FALL_SPEED, MOVE_SPEED, JUMP_VELOCITY, DOUBLE_JUMP_VELOCITY, DASH_SPEED, DASH_DURATION, DASH_COOLDOWN, ATTACK_DURATION, ATTACK_COOLDOWN, POGO_BOUNCE, MAX_HEALTH, MAX_SOUL, SOUL_PER_HIT, SOUL_COST, FOCUS_TIME } from './constants';
import { Input } from './input';
import { AudioManager } from '../audio/AudioManager';
import { CharmManager } from '../charms/manager';
import { ComputedCharmModifiers } from '../charms/types';
import { AbilityManager } from './abilities';
import { BossManager } from './boss/BossRegistry';
import { BaseBoss } from './boss/BaseBoss';
import type { BossArena, BossEncounter } from './boss/BossFactory';
import { lineIntersectsRect } from './boss/BossShared';
import { drawSelectedBackground } from './backgrounds';
import { BossPhase } from './boss/types';
import { DamageSystem } from './damage/DamageSystem';
import { CombatFxManager } from './combatFx';
import { SettingsManager, KnightSkinMode } from './settings';
import { PantheonManager } from './pantheon/PantheonManager';
import { drawAdditiveGlow, drawForegroundFrame, getHorizontalGradientSprite, getMaskSprite, getVerticalGradientSprite, getVignetteSprite, runWithFxScope } from './graphics/GlowCache';
import { OnDemandLifecycle } from './OnDemandLifecycle';
import { drawPlayerEntity, drawPlayerHitboxEntity } from './graphics/PlayerRenderer';

import { VideoRecorder } from '../utils/videoRecorder';

export enum PlayerState {
  NORMAL = 'NORMAL',
  DASHING = 'DASHING',
  SHADE_DASHING = 'SHADE_DASHING',
  DIVING = 'DIVING',
  DESCENDING_DARK = 'DESCENDING_DARK',
  STUNNED = 'STUNNED',
  HURT = 'HURT',
}

export const SHADE_CLOAK_DURATION = 0.28;
export const SHADE_CLOAK_INVULN_START = 0.0;
export const SHADE_CLOAK_INVULN_END = 0.28;
export const SHADE_CLOAK_COOLDOWN = 1.5;
export const SHADE_CLOAK_SPEED = 1520;

export const DIVE_STALL_TIME = 0.12;
export const DIVE_FALL_SPEED = 1900;
export const DIVE_IMPACT_INVULN = 0.45;
export const DESOLATE_DIVE_DAMAGE = 45;
export const DESCENDING_DARK_DAMAGE = 75;

export type GameState = {
  playerHealth: number;
  playerMaxHealth: number;
  playerLifeblood: number;
  playerSoul: number;
  bossHealth: number;
  bossMaxHealth: number;
  bossPhase: BossPhase;
  phaseName: string;
  isGameOver: boolean;
  isVictory: boolean;
  equippedCharms: string[];
  shadeCloakCooldown: number;
  shadeCloakMaxCooldown: number;
  hasShadeCloak: boolean;
  hasDive: boolean;
  isDescendingDark: boolean;
  playerState: PlayerState;
  playerInvulnerable: boolean;
  playerInvulnTimer: number;
  playerInvulnReason: string;
  bossInvulnerable: boolean;
  bossInvulnTimer: number;
  bossName?: string;
  bossTitle?: string;
  bossTheme?: string;
};

export function rectIntersect(r1: { x: number; y: number; w: number; h: number }, r2: { x: number; y: number; w: number; h: number }) {
  return !(r2.x > r1.x + r1.w || 
           r2.x + r2.w < r1.x || 
           r2.y > r1.y + r1.h ||
           r2.y + r2.h < r1.y);
}

export class Particle {
  constructor(
    public x: number, public y: number, 
    public vx: number, public vy: number,
    public color: string, 
    public life: number, public maxLife: number, 
    public size: number,
    public shape: 'square' | 'circle' | 'feather' | 'spore' = 'square'
  ) {}

  update(dt: number) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.life <= 0 || this.x < -40 || this.x > GAME_WIDTH + 40 || this.y < -4000 || this.y > GAME_HEIGHT + 100) return;
    const alpha = Math.max(0, this.life / this.maxLife);
    if (alpha <= 0.01) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;

    if (this.shape === 'circle' || this.shape === 'spore') {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.shape === 'feather') {
      ctx.beginPath();
      ctx.ellipse(this.x, this.y, this.size, this.size * 2.5, Math.PI / 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
    }
  }
}

export class PlayerHitbox {
  destroyed = false;
  hasHitBoss = false;
  hitCount = 0;
  lastHitTime = -999;

  constructor(
    public x: number, public y: number, 
    public w: number, public h: number,
    public vx: number, public vy: number,
    public maxTime: number,
    public type: string,
    public damage: number,
    public facing: number = 1,
    public timer: number = 0,
    public scale: number = 1.0
  ) {}

  get active() { return this.timer < this.maxTime && !this.destroyed; }

  update(dt: number) {
    this.timer += dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.timer >= this.maxTime) this.destroyed = true;
  }

  draw(ctx: CanvasRenderingContext2D) {
    drawPlayerHitboxEntity(ctx, this);
  }
}

export class Player {
  x = GAME_WIDTH / 2;
  y = GAME_HEIGHT - 160;
  w = 30;
  h = 50;
  vx = 0;
  vy = 0;
  facing = 1;
  
  health = MAX_HEALTH;
  maxHealth = MAX_HEALTH;
  lifeblood = 0;
  soul = 0;
  
  isGrounded = false;
  hasDoubleJump = true;
  canDash = true;

  // Precision Platforming Timers (Coyote Time & Input Buffers)
  coyoteTimer = 0;
  jumpBufferTimer = 0;
  dashBufferTimer = 0;
  attackBufferTimer = 0;
  spellBufferTimer = 0;
  diveBufferTimer = 0;
  wasJumpHeld = false;
  
  // State Machine
  state: PlayerState = PlayerState.NORMAL;
  dashTimer = 0;
  dashCooldownTimer = 0;
  shadeCloakCooldownTimer = 0;
  
  // Dive / Descending Dark
  diveStallTimer = 0;
  diveType: 'desolate_dive' | 'descending_dark' = 'desolate_dive';
  diveStartX = 0;

  // Afterimages / Ghost Trail
  afterimages: { x: number; y: number; facing: number; alpha: number; maxAlpha: number; isShade: boolean }[] = [];
  afterimageSpawnTimer = 0;
  
  invulnTimer = 0;
  knockbackTimer = 0;
  attackCooldown = 0;
  focusTimer = 0;
  hitFlashTimer = 0;

  get isDashing(): boolean {
    return this.state === PlayerState.DASHING || this.state === PlayerState.SHADE_DASHING;
  }

  get isShadeInvulnerable(): boolean {
    if (this.state === PlayerState.SHADE_DASHING) {
      const elapsed = SHADE_CLOAK_DURATION - this.dashTimer;
      return elapsed >= SHADE_CLOAK_INVULN_START && elapsed <= SHADE_CLOAK_INVULN_END;
    }
    if (this.state === PlayerState.DIVING || this.state === PlayerState.DESCENDING_DARK) {
      return this.diveStallTimer <= 0; // Completely invulnerable while falling vertically
    }
    return false;
  }

  get isAnyInvulnerable(): boolean {
    return this.invulnTimer > 0 || this.isShadeInvulnerable;
  }

  // Timers & Stats
  doubleJumpAnimTimer = 0;
  attackAnimTimer = 0;
  attackAnimDuration = 0.20;
  hitImpactAnimTimer = 0;
  pogoRecoilAnimTimer = 0;
  attackType = 'nail_side';
  timeSinceLastHit = 0;

  // Fluid Procedural Animation State
  animTime = 0;
  runBlend = 0;
  landAnimTimer = 0;
  turnAnimTimer = 0;
  prevFacing = 1;

  // Squash & Stretch Kinematics
  squashX = 1.0;
  squashY = 1.0;

  // Smooth Articulated Nail Kinematics (Eliminating Teleports)
  nailAngle = 0.42;
  nailTargetAngle = 0.42;
  nailTrailHistory: { angle: number; alpha: number }[] = [];

  // Ferrão dos Sonhos (Dream Nail)
  isChargingDreamNail = false;
  dreamNailChargeTimer = 0;

  // 3-Hit Dynamic Combo String
  comboStep = 0; // 0: Slash 1, 1: Slash 2, 2: Heavy Finisher
  comboResetTimer = 0;

  // Counter Buff after Parry/Clash
  hasCounterBuff = false;
  counterBuffTimer = 0;

  // Safe respawn checkpoint coordinates (for Void / Spike fall recovery)
  lastSafeX = GAME_WIDTH / 2;
  lastSafeY = GAME_HEIGHT - 150;

  // Orbitals & Minions state
  dreamshieldAngle = 0;
  grimmchildTimer = 0;
  weaverSpiders: { x: number; y: number; vx: number; jumpTimer: number }[] = [];
  wombTimer = 0;
  escutaCooldownTimer = 0;

  diveTimeoutTimer = 0;

  initStats(mods: ComputedCharmModifiers) {
    this.maxHealth = MAX_HEALTH + mods.bonusMaxHealth;
    if (mods.jonisBlessing) {
      this.health = 0;
      this.lifeblood = Math.round((this.maxHealth + mods.lifebloodHealth) * 1.4);
    } else {
      this.health = this.maxHealth;
      this.lifeblood = mods.lifebloodHealth;
    }
  }

  applyCharmModifiers(mods: ComputedCharmModifiers) {
    this.maxHealth = MAX_HEALTH + mods.bonusMaxHealth;
    if (mods.jonisBlessing) {
      if (this.health > 0) {
        this.lifeblood += Math.round(this.health * 1.4);
        this.health = 0;
      }
    } else {
      this.health = Math.min(this.health, this.maxHealth);
    }
  }

  takeDamage(amt: number, knockX: number = 0, knockY: number = -240, mods: ComputedCharmModifiers, engine: GameEngine, source: string = 'Attack') {
    return DamageSystem.applyDamageToPlayer(this, amt, source, knockX, knockY, mods, engine);
  }

  respawnAtSafePoint(mods: ComputedCharmModifiers, engine: GameEngine) {
    if (this.invulnTimer > 0) {
      this.invulnTimer = 0;
    }
    DamageSystem.applyDamageToPlayer(this, 2, 'Abyss Void Pit', 0, -200, mods, engine);
    if ((window as any).Achievements) {
      (window as any).Achievements.onWitnessGlitch();
    }

    const voidY = engine.arena.getVoidPitY();
    const safePlatforms = (engine.arena.platforms || []).filter(
      (p: any) => !p.isBroken && p.y < voidY - 40
    );

    if (safePlatforms.length > 0) {
      let best = safePlatforms[0];
      let bestDist = Infinity;
      for (const p of safePlatforms) {
        const cx = p.x + p.w * 0.5;
        const d = Math.hypot(cx - this.lastSafeX, p.y - this.lastSafeY);
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
      this.x = best.x + best.w * 0.5 - this.w * 0.5;
      this.y = best.y - this.h - 24;
      this.lastSafeX = this.x;
      this.lastSafeY = best.y - this.h;
    } else {
      this.x = GAME_WIDTH / 2 - this.w / 2;
      this.y = Math.min(this.lastSafeY - 60, voidY - 220);
    }

    this.vx = 0;
    this.vy = -120;
    this.isGrounded = false;
    this.hasDoubleJump = true;
    this.canDash = true;
    this.invulnTimer = Math.max(this.invulnTimer, 1.15);
    engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 24, '#0f172a', 'circle');
  }

  update(dt: number, engine: GameEngine, mods: ComputedCharmModifiers) {
    const input = engine.input;
    this.timeSinceLastHit += dt;
    this.animTime += dt;

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.hitFlashTimer > 0) this.hitFlashTimer -= dt;
    if (this.knockbackTimer > 0) this.knockbackTimer -= dt;
    if (this.dashCooldownTimer > 0) this.dashCooldownTimer -= dt;
    if (this.shadeCloakCooldownTimer > 0) this.shadeCloakCooldownTimer -= dt;
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.attackAnimTimer > 0) this.attackAnimTimer -= dt;
    if (this.hitImpactAnimTimer > 0) this.hitImpactAnimTimer -= dt;
    if (this.pogoRecoilAnimTimer > 0) this.pogoRecoilAnimTimer -= dt;
    if (this.doubleJumpAnimTimer > 0) this.doubleJumpAnimTimer -= dt;
    if (this.landAnimTimer > 0) this.landAnimTimer -= dt;
    if (this.turnAnimTimer > 0) this.turnAnimTimer -= dt;

    // Smooth squash & stretch spring return to baseline
    this.squashX += (1.0 - this.squashX) * Math.min(1, dt * 18);
    this.squashY += (1.0 - this.squashY) * Math.min(1, dt * 18);

    // Coyote time & input buffer decay
    if (this.isGrounded) {
      this.coyoteTimer = 0.11;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer -= dt;
    }
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (this.dashBufferTimer > 0) this.dashBufferTimer -= dt;
    if (this.attackBufferTimer > 0) this.attackBufferTimer -= dt;
    if (this.spellBufferTimer > 0) this.spellBufferTimer -= dt;
    if (this.diveBufferTimer > 0) this.diveBufferTimer -= dt;

    // Latch fresh inputs into short precision buffers so no press is dropped during cooldown/landing
    if (input.getJump()) this.jumpBufferTimer = 0.13;
    if (input.getDash()) this.dashBufferTimer = 0.12;
    if (input.getAttack()) this.attackBufferTimer = 0.11;
    if (input.getDescendingDark()) this.diveBufferTimer = 0.11;
    else if (input.getSpell()) {
      if (input.getDown()) this.diveBufferTimer = 0.11;
      else this.spellBufferTimer = 0.11;
    }

    // Combo reset timer
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) {
        this.comboStep = 0;
      }
    }

    // Counter buff timer
    if (this.counterBuffTimer > 0) {
      this.counterBuffTimer -= dt;
      if (this.counterBuffTimer <= 0) {
        this.hasCounterBuff = false;
      }
    }

    // Update afterimages / shadow trail (fade out and remove properly)
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const ghost = this.afterimages[i];
      ghost.alpha -= dt * 3.8; // Smooth rapid fade out
      if (ghost.alpha <= 0) {
        this.afterimages.splice(i, 1);
      }
    }

    // Death check - freeze controls
    if (this.health <= 0 && this.lifeblood <= 0) {
      this.vx = 0;
      this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL_SPEED);
      this.y += this.vy * dt;
      return;
    }

    // Passive Soul Regen (Kingsoul)
    if (mods.passiveSoulRegenRate > 0) {
      this.soul = Math.min(MAX_SOUL, this.soul + mods.passiveSoulRegenRate * dt);
    }

    // Hiveblood slow regeneration (regenerate 1 mask after 6s of no damage)
    if (mods.hivebloodRegen && !mods.jonisBlessing && this.health < this.maxHealth && this.timeSinceLastHit >= 6.0) {
      this.health = Math.min(this.maxHealth, this.health + 1);
      this.timeSinceLastHit = 0;
      AudioManager.playHealComplete();
      engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 20, '#f59e0b', 'circle');
    }

    // Escuta Charm Aura Damage System (Dedicated short cooldown, continuous damage)
    if (mods.escutaAura) {
      if (this.escutaCooldownTimer > 0) {
        this.escutaCooldownTimer -= dt;
      }

      // Visual particles emitted from Escuta aura (optimized rate)
      if (Math.random() < 0.15) {
        engine.particles.push(new Particle(
          this.x + this.w/2 + (Math.random() - 0.5) * 160,
          this.y + this.h/2 + (Math.random() - 0.5) * 160,
          (Math.random() - 0.5) * 30,
          (Math.random() - 0.5) * 30,
          '#38bdf8',
          0.3, 0.3, 4, 'spore'
        ));
      }

      const bossHitbox = engine.boss.getHitbox();
      if (bossHitbox) {
        const auraArea = {
          x: this.x + this.w / 2 - 110,
          y: this.y + this.h / 2 - 110,
          w: 220,
          h: 220
        };

        const isInRange = rectIntersect(auraArea, bossHitbox);
        if (isInRange && this.escutaCooldownTimer <= 0) {
          DamageSystem.applyDamageToBoss(engine.boss, 8, 'Amuleto Escuta (Aura)', false, engine);
          AudioManager.playNailHit();
          engine.spawnParticles(engine.boss.x, engine.boss.y, 3, '#38bdf8', 'feather');
          this.escutaCooldownTimer = 0.28; // Consistent 0.28s cooldown without rapid reset stutter
        }
      }
    }

    // Defender's Crest passive aura
    if (mods.defendersCrestAura && Math.random() < 0.25) {
      engine.particles.push(new Particle(
        this.x + (Math.random() - 0.5) * 40,
        this.y + (Math.random() - 0.5) * 40,
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 20,
        '#ca8a04',
        0.5, 0.5, 6, 'spore'
      ));
    }

    // Companions update (Grimmchild, Weaversong, Glowing Womb, Dreamshield)
    if (mods.dreamshield) {
      this.dreamshieldAngle += dt * 3.5;
      let shieldX = this.x + this.w/2 + Math.cos(this.dreamshieldAngle) * 65 - 15;
      let shieldY = this.y + this.h/2 + Math.sin(this.dreamshieldAngle) * 65 - 15;
      let shieldRect = { x: shieldX, y: shieldY, w: 30, h: 30 };

      // Hit boss with dreamshield
      const bossHitbox = engine.boss.getHitbox();
      if (bossHitbox && rectIntersect(shieldRect, bossHitbox) && engine.boss.invulnTimer <= 0) {
        DamageSystem.applyDamageToBoss(engine.boss, 12, 'Charm - Dreamshield', false, engine);
        if ((window as any).Achievements) {
          (window as any).Achievements.onPetHitBoss();
        }
        AudioManager.playNailHit();
        engine.spawnParticles(shieldX + 15, shieldY + 15, 15, '#f472b6', 'feather');
      }
    }

    if (mods.grimmchild) {
      this.grimmchildTimer += dt;
      if (this.grimmchildTimer >= 2.2) {
        this.grimmchildTimer = 0;
        let gcx = this.x - this.facing * 35;
        let gcy = this.y - 25;
        let dx = (engine.boss.x) - gcx;
        let dy = (engine.boss.y) - gcy;
        let dist = Math.sqrt(dx*dx + dy*dy) || 1;
        let fvx = (dx / dist) * 600;
        let fvy = (dy / dist) * 600;
        engine.playerHitboxes.push(new PlayerHitbox(gcx, gcy, 18, 18, fvx, fvy, 1.5, 'minion_fireball', 18));
        AudioManager.playNailSlash();
      }
    }

    if (mods.glowingWomb && this.soul >= 8) {
      this.wombTimer += dt;
      if (this.wombTimer >= 4.0) {
        this.wombTimer = 0;
        this.soul -= 8;
        let gwx = this.x;
        let gwy = this.y;
        let dx = (engine.boss.x) - gwx;
        let dy = (engine.boss.y) - gwy;
        let dist = Math.sqrt(dx*dx + dy*dy) || 1;
        engine.playerHitboxes.push(new PlayerHitbox(gwx, gwy, 16, 16, (dx / dist) * 700, (dy / dist) * 700, 1.5, 'minion_fireball', 22));
        AudioManager.playFocusTick();
      }
    }

    if (mods.weaversong) {
      if (this.weaverSpiders.length === 0) {
        this.weaverSpiders = [
          { x: GAME_WIDTH / 2 - 50, y: GAME_HEIGHT - 60, vx: 120, jumpTimer: 1.0 },
          { x: GAME_WIDTH / 2, y: GAME_HEIGHT - 60, vx: -140, jumpTimer: 1.5 },
          { x: GAME_WIDTH / 2 + 50, y: GAME_HEIGHT - 60, vx: 130, jumpTimer: 2.0 }
        ];
      }
      for (let spider of this.weaverSpiders) {
        spider.x += spider.vx * dt;
        if (spider.x < 100 || spider.x > GAME_WIDTH - 100) spider.vx *= -1;
        spider.jumpTimer -= dt;
        if (spider.jumpTimer <= 0) {
          spider.jumpTimer = 1.0 + Math.random();
          let sRect = { x: spider.x - 10, y: spider.y - 10, w: 20, h: 20 };
          const bossHitbox = engine.boss.getHitbox();
          if (bossHitbox && rectIntersect(sRect, bossHitbox) && engine.boss.invulnTimer <= 0) {
            DamageSystem.applyDamageToBoss(engine.boss, 6, 'Charm - Weaversong', false, engine);
            if ((window as any).Achievements) {
              (window as any).Achievements.onPetHitBoss();
            }
            this.soul = Math.min(MAX_SOUL, this.soul + 3);
            AudioManager.playNailHit();
          }
        }
      }
    } else if (this.weaverSpiders.length > 0) {
      this.weaverSpiders = [];
    }

    // State machine update
    if (this.state === PlayerState.SHADE_DASHING) {
      this.dashTimer -= dt;
      this.vy = 0;
      const sSpeed = SHADE_CLOAK_SPEED * (mods.sharpShadow ? 1.25 : 1.0);
      this.vx = this.facing * sSpeed;

      // Spawn shadow afterimages
      this.afterimageSpawnTimer += dt;
      if (this.afterimageSpawnTimer >= 0.035) {
        this.afterimageSpawnTimer = 0;
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.75, maxAlpha: 0.75, isShade: true });
      }

      // Shadow particles
      engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 2, '#020617', 'circle');
      if (Math.random() < 0.35) {
        engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 1, '#a855f7', 'feather');
      }

      // Sharp shadow hitbox
      const bossHitbox = engine.boss.getHitbox();
      if (mods.sharpShadow && bossHitbox && rectIntersect(this, bossHitbox) && engine.boss.invulnTimer <= 0) {
        DamageSystem.applyDamageToBoss(engine.boss, 20, 'Charm - Sharp Shadow (Shade Dash)', false, engine);
        AudioManager.playNailHit();
        engine.spawnParticles(engine.boss.x, engine.boss.y, 25, '#c084fc', 'feather');
      }

      if (this.dashTimer <= 0) {
        this.state = PlayerState.NORMAL;
        this.vx = 0;
      }
    } else if (this.state === PlayerState.DASHING) {
      this.dashTimer -= dt;
      this.vy = 0;
      const dSpeed = DASH_SPEED * (mods.sharpShadow ? 1.25 : 1.0);
      this.vx = this.facing * dSpeed;

      this.afterimageSpawnTimer += dt;
      if (this.afterimageSpawnTimer >= 0.05) {
        this.afterimageSpawnTimer = 0;
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.45, maxAlpha: 0.45, isShade: false });
      }

      engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 2, mods.sharpShadow ? '#581c87' : '#1e293b', 'circle');

      const bossHitbox = engine.boss.getHitbox();
      if (mods.sharpShadow && bossHitbox && rectIntersect(this, bossHitbox) && engine.boss.invulnTimer <= 0) {
        DamageSystem.applyDamageToBoss(engine.boss, 20, 'Charm - Sharp Shadow (Dash)', false, engine);
        AudioManager.playNailHit();
        engine.spawnParticles(engine.boss.x, engine.boss.y, 25, '#c084fc', 'feather');
      }

      if (this.dashTimer <= 0) {
        this.state = PlayerState.NORMAL;
        this.vx = 0;
      }
    } else if (this.state === PlayerState.DIVING || this.state === PlayerState.DESCENDING_DARK) {
      const isDark = this.diveType === 'descending_dark';
      this.diveTimeoutTimer += dt;
      if (this.diveTimeoutTimer > 2.2) {
        this.state = PlayerState.NORMAL;
        this.diveTimeoutTimer = 0;
        this.invulnTimer = 0.3;
      } else if (this.diveStallTimer > 0) {
        this.diveStallTimer -= dt;
        this.vx = 0;
        this.vy = -60 * (this.diveStallTimer / DIVE_STALL_TIME);
        engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 2, isDark ? '#020617' : '#ffffff', 'circle');
      } else {
        // High-speed vertical plummet
        this.vx = 0;
        this.vy = DIVE_FALL_SPEED;
        engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 3, isDark ? '#020617' : '#e0f2fe', 'circle');
        if (isDark && Math.random() < 0.4) {
          engine.spawnParticles(this.x + this.w/2, this.y, 1, '#a855f7', 'feather');
        }
      }
    } else {
      this.diveTimeoutTimer = 0;
      // Focus / Heal
      const canHeal = !mods.jonisBlessing && this.health < this.maxHealth;
      if (input.getFocus() && this.isGrounded && this.soul >= SOUL_COST && canHeal) {
        OnDemandLifecycle.enterPlayerAbility('focus');
        this.vx = 0;
        this.focusTimer += dt;
        
        if (Math.random() < 0.3) {
          AudioManager.playFocusTick();
        }
        let angle = Math.random() * Math.PI * 2;
        let dist = 40 + Math.random() * 20;
        engine.particles.push(new Particle(
          this.x + this.w/2 + Math.cos(angle) * dist,
          this.y + this.h/2 + Math.sin(angle) * dist,
          -Math.cos(angle) * 120,
          -Math.sin(angle) * 120,
          '#ffffff',
          0.3, 0.3, 3, 'circle'
        ));

        const requiredTime = FOCUS_TIME * mods.healSpeedMultiplier;
        if (this.focusTimer >= requiredTime) {
          if ((window as any).Achievements) {
            (window as any).Achievements.onHeal();
          }
          this.health = Math.min(this.maxHealth, this.health + mods.healMasksPerFocus);
          this.soul -= SOUL_COST;
          this.focusTimer = 0;
          AudioManager.playHealComplete();
          engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 40, '#ffffff', 'circle');

          // Spore Shroom cloud
          if (mods.sporeShroomCloud) {
            for (let s = 0; s < 30; s++) {
              engine.particles.push(new Particle(
                this.x + (Math.random() - 0.5) * 80,
                this.y + (Math.random() - 0.5) * 60,
                (Math.random() - 0.5) * 40,
                (Math.random() - 0.5) * 40,
                '#a3e635',
                1.5, 1.5, 8, 'spore'
              ));
            }
            const bossHb = engine.boss.getHitbox();
            if (bossHb && rectIntersect({ x: this.x - 60, y: this.y - 60, w: 150, h: 150 }, bossHb)) {
              DamageSystem.applyDamageToBoss(engine.boss, 25, 'Charm - Spore Shroom', false, engine);
            }
          }
        }
      } else {
        this.focusTimer = 0;
        
        // Movement
        if (this.knockbackTimer <= 0) {
          const runSpeed = MOVE_SPEED * mods.moveSpeedMultiplier;
          if (input.getLeft()) {
            this.vx = -runSpeed;
            this.facing = -1;
          } else if (input.getRight()) {
            this.vx = runSpeed;
            this.facing = 1;
          } else {
            this.vx = 0;
          }
        }
        if (this.facing !== this.prevFacing) {
          this.turnAnimTimer = 0.12;
          this.prevFacing = this.facing;
        }

        // Jump & Double Jump (with Coyote Time & Jump Buffer for frame-accurate feel)
        if (this.jumpBufferTimer > 0) {
          if (this.isGrounded || this.coyoteTimer > 0) {
            this.vy = JUMP_VELOCITY;
            this.isGrounded = false;
            this.coyoteTimer = 0;
            this.jumpBufferTimer = 0;
            this.squashX = 0.82;
            this.squashY = 1.26;
            AudioManager.playJump();
            engine.spawnParticles(this.x + this.w/2, this.y + this.h, 4, '#cbd5e1', 'circle');
          } else if (this.hasDoubleJump) {
            this.vy = DOUBLE_JUMP_VELOCITY;
            this.hasDoubleJump = false;
            this.jumpBufferTimer = 0;
            this.doubleJumpAnimTimer = 0.35;
            this.squashX = 0.78;
            this.squashY = 1.30;
            AudioManager.playDoubleJump();
            engine.spawnParticles(this.x + this.w/2, this.y + this.h, 16, '#ffffff', 'feather');
          }
        }

        // Crisp Variable Jump Height (immediate short-hop cut on release)
        const jumpHeld = input.getJumpHold();
        if (!jumpHeld && this.wasJumpHeld && this.vy < -260) {
          this.vy *= 0.58;
        } else if (!jumpHeld && this.vy < 0) {
          this.vy += GRAVITY * dt * 2.15;
        }
        this.wasJumpHeld = jumpHeld;

        // Dash (buffered + instant turnaround facing before launch)
        const dashCd = DASH_COOLDOWN * mods.dashCooldownMultiplier;
        if (this.dashBufferTimer > 0 && this.canDash && this.dashCooldownTimer <= 0) {
          if (input.getLeft()) this.facing = -1;
          else if (input.getRight()) this.facing = 1;
          this.dashBufferTimer = 0;
          OnDemandLifecycle.enterPlayerAbility('dash');
          engine.boss.onPlayerDash(this.facing);
          this.squashX = 1.38;
          this.squashY = 0.72;
          const hasShade = AbilityManager.hasAbility('SHADE_CLOAK');
          if (hasShade && this.shadeCloakCooldownTimer <= 0) {
            this.state = PlayerState.SHADE_DASHING;
            this.dashTimer = SHADE_CLOAK_DURATION;
            this.shadeCloakCooldownTimer = SHADE_CLOAK_COOLDOWN;
            this.dashCooldownTimer = dashCd;
            this.canDash = false;
            AudioManager.playShadeCloakDash();
            engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 20, '#000000', 'circle');
            engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 12, '#c084fc', 'feather');
          } else {
            this.state = PlayerState.DASHING;
            this.dashTimer = DASH_DURATION;
            this.dashCooldownTimer = dashCd;
            this.canDash = false;
            AudioManager.playDash();
            engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 12, mods.sharpShadow ? '#581c87' : '#1e293b', 'circle');
          }
        }

        // Dive Spell (Desolate Dive / Descending Dark — buffered)
        const hasDD = AbilityManager.hasAbility('DESCENDING_DARK');
        const hasDive = hasDD || AbilityManager.hasAbility('DESOLATE_DIVE');
        const spellCost = Math.max(15, SOUL_COST - mods.spellCostDiscount);
        const isDiveInput = this.diveBufferTimer > 0 || input.getDescendingDark() || (input.getDown() && input.getSpell());

        if (hasDive && isDiveInput && this.soul >= spellCost) {
          this.diveBufferTimer = 0;
          this.spellBufferTimer = 0;
          OnDemandLifecycle.enterPlayerAbility('dive');
          if ((window as any).Achievements) (window as any).Achievements.onSpellUsed('dive');
          this.soul -= spellCost;
          this.diveType = hasDD ? 'descending_dark' : 'desolate_dive';
          this.state = hasDD ? PlayerState.DESCENDING_DARK : PlayerState.DIVING;
          this.diveStallTimer = DIVE_STALL_TIME;
          this.diveStartX = this.x;
          this.vx = 0;
          this.vy = -180;
          this.isGrounded = false;
          if (hasDD) {
            AudioManager.playDescendingDarkStall();
            engine.spawnParticles(this.x + this.w/2, this.y, 25, '#020617', 'circle');
            engine.spawnParticles(this.x + this.w/2, this.y, 15, '#c084fc', 'feather');
          } else {
            AudioManager.playDesolateDiveStall();
            engine.spawnParticles(this.x + this.w/2, this.y, 20, '#ffffff', 'circle');
          }
        } else {
          // Nail Attack (buffered for seamless combos & pogo timing)
          const atkCd = ATTACK_COOLDOWN * mods.nailCooldownMultiplier;
          const isAttackRequested = mods.autoAttack ? input.isActionDown('ATTACK') : (this.attackBufferTimer > 0 || input.getAttack());
          if (isAttackRequested && this.attackCooldown <= 0) {
            this.attackBufferTimer = 0;
            OnDemandLifecycle.enterPlayerAbility('nail');
            this.attackCooldown = atkCd;
            this.attackAnimDuration = ATTACK_DURATION + 0.05;
            this.attackAnimTimer = this.attackAnimDuration;
            this.nailTrailHistory = [];
            if ((window as any).Achievements) {
              (window as any).Achievements.onNailUsed();
            }
            AudioManager.playNailSlash();

            let rScale = mods.nailRangeMultiplier;
            let hw = 135 * rScale;
            let hh = 115 * rScale;
            let type = 'nail_side';
            let hx = this.x;
            let hy = this.y - 25;
            
            let baseDamage = 16;
            let mult = mods.nailDamageMultiplier;
            if (mods.furyOfTheFallen && this.health === 1) {
              mult += 0.75;
            }

            // Check if player has primed Counter-Attack buff from parrying/clashing
            const isCounterStrike = this.hasCounterBuff;
            if (isCounterStrike) {
              mult *= 1.5;
              this.hasCounterBuff = false;
              this.counterBuffTimer = 0;
              if (engine.combatFx) {
                engine.combatFx.spawnAlert(this.x + this.w / 2, this.y - 25, 'COUNTER!', 'counter');
                engine.combatFx.spawnShockwave(this.x + this.w / 2, this.y + this.h / 2, 90, '#facc15', '#eab308');
              }
            }

            if (input.getUp()) {
              type = 'nail_up';
              this.attackType = 'nail_up';
              this.squashX = 0.86;
              this.squashY = 1.24;
              hw = 140 * rScale;
              hh = 150 * rScale;
              hx = this.x + this.w / 2 - hw / 2;
              hy = this.y - hh + 15;
              this.comboStep = 0;
            } else if (input.getDown() && !this.isGrounded) {
              type = 'nail_down';
              this.attackType = 'nail_down';
              this.squashX = 0.88;
              this.squashY = 1.20;
              hw = 130 * rScale;
              hh = 125 * rScale;
              hx = this.x + this.w / 2 - hw / 2;
              hy = this.y + this.h - 15;
              this.comboStep = 0;
            } else {
              // 3-Hit Dynamic Combo String
              if (this.comboStep === 0) {
                type = 'nail_side';
                this.attackType = 'nail_side';
                this.squashX = 1.20;
                this.squashY = 0.86;
                this.comboStep = 1;
              } else if (this.comboStep === 1) {
                type = 'nail_slash_2';
                this.attackType = 'nail_slash_2';
                this.squashX = 1.15;
                this.squashY = 0.90;
                mult *= 1.15;
                this.comboStep = 2;
              } else {
                type = 'nail_finisher';
                this.attackType = 'nail_finisher';
                this.attackAnimDuration = ATTACK_DURATION + 0.09;
                this.attackAnimTimer = this.attackAnimDuration;
                this.squashX = 1.28;
                this.squashY = 0.80;
                mult *= 1.4;
                hw *= 1.25;
                hh *= 1.2;
                this.comboStep = 0;
                AudioManager.playComboFinisher();
                engine.screenShake = 0.2;
                if (engine.combatFx) {
                  engine.combatFx.spawnShockwave(this.x + (this.facing === 1 ? 65 : -65), this.y + this.h / 2, 95, '#fde047', '#facc15');
                }
              }

              this.comboResetTimer = 0.55;

              // Forward combat lunge step on ground
              if (this.isGrounded && this.knockbackTimer <= 0) {
                this.vx = this.facing * (this.attackType === 'nail_finisher' ? 210 : 145);
              }

              if (this.facing === 1) {
                hx = this.x + 5;
              } else {
                hx = this.x + this.w - 5 - hw;
              }
              hy = this.y - 25;
            }

            let dmg = Math.round(baseDamage * mult);
            engine.playerHitboxes.push(new PlayerHitbox(hx, hy, hw, hh, 0, 0, ATTACK_DURATION, type, dmg, this.facing, 0, rScale));

            // Grubberfly's Elegy beam if full health or Fury active
            if (mods.nailBeamFullHealth && (this.health >= this.maxHealth || (mods.furyOfTheFallen && this.health === 1))) {
              let bvx = this.facing * 1000;
              engine.playerHitboxes.push(new PlayerHitbox(this.x, this.y, 60, 30, bvx, 0, 0.8, 'grubberfly_beam', Math.round(dmg * 0.7), this.facing));
            }
          }

          // Ferrão dos Sonhos (Dream Nail)
          const hasDreamNailAbility = AbilityManager.hasAbility('DREAM_NAIL');
          if (hasDreamNailAbility) {
            const isDreamNailHeld = input.getDreamNailHold();
            const isDreamNailJustPressed = input.getDreamNail();
            const chargeTarget = mods.hasDreamWielder ? 0.45 : 0.85;

            if ((isDreamNailHeld || isDreamNailJustPressed) && !this.isChargingDreamNail && this.attackCooldown <= 0 && this.state === PlayerState.NORMAL) {
              OnDemandLifecycle.enterPlayerAbility('dream_nail');
              this.isChargingDreamNail = true;
              this.dreamNailChargeTimer = 0;
              AudioManager.playDreamNailCharge();
            }

            if (this.isChargingDreamNail) {
              this.vx = 0; // Finca os pés firmes no chão na postura de canalização
              this.dreamNailChargeTimer += dt;

              // Partículas de essência dos sonhos atraídas para o ferrão
              if (Math.random() < 0.45) {
                const px = this.x + this.w / 2 + (Math.random() - 0.5) * 60;
                const py = this.y + this.h / 2 + (Math.random() - 0.5) * 60;
                engine.spawnParticles(px, py, 1, '#f472b6', 'feather');
              }

              const canRelease = this.dreamNailChargeTimer >= chargeTarget;
              if (canRelease || (!isDreamNailHeld && this.dreamNailChargeTimer >= chargeTarget * 0.75)) {
                this.isChargingDreamNail = false;
                this.dreamNailChargeTimer = 0;
                this.attackCooldown = 0.32;
                this.attackAnimDuration = 0.32;
                this.attackAnimTimer = 0.32;
                this.attackType = 'dream_nail';
                this.nailTrailHistory = [];
                this.squashX = 1.22;
                this.squashY = 0.85;
                AudioManager.playDreamNailSlash();
                if ((window as any).Achievements) {
                  (window as any).Achievements.onNailUsed();
                }

                const rScale = mods.nailRangeMultiplier * (mods.hasDreamWielder ? 1.4 : 1.2);
                const dw = 145 * rScale;
                const dh = 110 * rScale;
                const dx = this.facing === 1 ? this.x + 15 : this.x - dw + 15;
                const dy = this.y - 25;

                engine.playerHitboxes.push(new PlayerHitbox(
                  dx, dy, dw, dh, 0, 0, 0.28, 'dream_nail_slash', 0, this.facing, 0, rScale
                ));

                if (engine.combatFx) {
                  engine.combatFx.spawnShockwave(this.x + this.w / 2 + this.facing * 45, this.y + this.h / 2, 85, '#f472b6', '#fde047');
                }
              } else if (!isDreamNailHeld) {
                // Cancelado antes do tempo mínimo de carga
                this.isChargingDreamNail = false;
                this.dreamNailChargeTimer = 0;
              }
            }
          }

          // Other Spells (Shriek & Soul Fireball — buffered)
          if ((this.spellBufferTimer > 0 || input.getSpell()) && this.soul >= spellCost && !isDiveInput) {
            this.spellBufferTimer = 0;
            OnDemandLifecycle.enterPlayerAbility('spell');
            this.soul -= spellCost;
            let sDmgMult = mods.spellDamageMultiplier;
            let sSizeMult = mods.spellSizeMultiplier;

            if (input.getUp()) {
              if ((window as any).Achievements) (window as any).Achievements.onSpellUsed('scream');
              AudioManager.playSpellShriek();
              engine.screenShake = 0.25;
              let shriekDmg = Math.round(32 * sDmgMult);
              engine.playerHitboxes.push(new PlayerHitbox(
                this.x - 55 * sSizeMult, 
                this.y - 180 * sSizeMult, 
                140 * sSizeMult, 
                190 * sSizeMult, 
                0, 0, 0.5, 'spell_shriek', shriekDmg, this.facing
              ));
              engine.spawnParticles(this.x + this.w/2, this.y - 40, 25, '#c084fc', 'circle');
            } else {
              if ((window as any).Achievements) (window as any).Achievements.onSpellUsed('fireball');
              AudioManager.playSpellSoul();
              let soulDmg = Math.round(42 * sDmgMult);

              if (mods.flukenestStyle) {
                for (let f = 0; f < 5; f++) {
                  let fvx = this.facing * (900 + Math.random() * 300);
                  let fvy = (Math.random() - 0.5) * 250;
                  engine.playerHitboxes.push(new PlayerHitbox(
                    this.x, this.y + (f - 2) * 8, 24, 16, fvx, fvy, 0.8, 'fluke_maggot', Math.round(soulDmg / 3.5), this.facing
                  ));
                }
              } else {
                let svx = this.facing * 1200;
                engine.playerHitboxes.push(new PlayerHitbox(
                  this.x, this.y - 5, 120 * sSizeMult, 45 * sSizeMult, svx, 0, 1.0, 'spell_soul', soulDmg, this.facing
                ));
              }
              engine.spawnParticles(this.x + this.w/2, this.y + this.h/2, 15, '#c084fc', 'circle');
            }
          }
        }
      }

      if (this.state !== PlayerState.DIVING && this.state !== PlayerState.DESCENDING_DARK) {
        // Apex hang boost (lighter gravity near jump peak) + crisp landing fall weight
        let gravScale = 1.0;
        if (!this.isGrounded && Math.abs(this.vy) < 115 && input.getJumpHold()) {
          gravScale = 0.82;
        } else if (this.vy > 0) {
          gravScale = 1.12;
        }
        this.vy += GRAVITY * gravScale * dt;
        if (this.vy > MAX_FALL_SPEED) this.vy = MAX_FALL_SPEED;
      }
    }

    const prevY = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const wasGrounded = this.isGrounded;
    let landed = false;

    // Platform collision
    for (const plat of engine.arena.platforms) {
      if (plat.isBroken) continue;
      if (
        this.vy >= 0 &&
        prevY + this.h <= plat.y + 14 &&
        this.y + this.h >= plat.y &&
        this.x + this.w > plat.x &&
        this.x < plat.x + plat.w
      ) {
        this.y = plat.y - this.h;
        this.vy = 0;
        this.isGrounded = true;
        this.hasDoubleJump = true;
        this.canDash = true;
        landed = true;
        this.lastSafeX = this.x;
        this.lastSafeY = plat.y - this.h;

        if (this.state === PlayerState.DIVING || this.state === PlayerState.DESCENDING_DARK) {
          this.onDiveImpact(engine, mods);
        }
        break;
      }
    }

    // Main floor collision (Phase 1, 2, 3)
    if (!landed && engine.arena.hasFloor) {
      if (this.y + this.h >= GAME_HEIGHT - 50) {
        this.y = GAME_HEIGHT - 50 - this.h;
        this.vy = 0;
        this.isGrounded = true;
        this.hasDoubleJump = true;
        this.canDash = true;
        landed = true;
        this.lastSafeX = this.x;
        this.lastSafeY = this.y;

        if (this.state === PlayerState.DIVING || this.state === PlayerState.DESCENDING_DARK) {
          this.onDiveImpact(engine, mods);
        }
      }
    }

    if (!landed) {
      this.isGrounded = false;
    } else if (!wasGrounded) {
      // Impact landing squash e faíscas suaves de poeira do impacto
      this.squashX = 1.26;
      this.squashY = 0.74;
      this.landAnimTimer = 0.16;
      AudioManager.playLanding();
      engine.spawnParticles(this.x + this.w / 2, this.y + this.h, 5, '#cbd5e1', 'circle');
    }
    
    // Bounds clamping & Wall Resolution
    if (this.x < 0) {
      this.x = 0;
      if (this.vx < 0) this.vx = 0;
      this.knockbackTimer = 0;
    }
    if (this.x + this.w > GAME_WIDTH) {
      this.x = GAME_WIDTH - this.w;
      if (this.vx > 0) this.vx = 0;
      this.knockbackTimer = 0;
    }

    // Void pit check (in Phase 4, 5, 6 where floor is gone or ascending)
    const voidY = engine.arena.getVoidPitY();
    if (this.y > voidY) {
      this.respawnAtSafePoint(mods, engine);
    }

    if (this.y < -150 || this.x < -100 || this.x > GAME_WIDTH + 100) {
      if ((window as any).Achievements) {
        (window as any).Achievements.onWitnessGlitch();
      }
    }

    // ----------------------------------------------------
    // Fluid Directional Nail Kinematics & Run Blend
    // ----------------------------------------------------
    const isMoving = Math.abs(this.vx) > 15;
    const targetRunBlend = (this.isGrounded && isMoving && this.state === PlayerState.NORMAL && this.focusTimer <= 0) ? 1 : 0;
    this.runBlend += (targetRunBlend - this.runBlend) * Math.min(1, dt * 16);

    if (this.attackAnimTimer > 0) {
      const totalDur = this.attackAnimDuration > 0 ? this.attackAnimDuration : (this.attackType === 'dream_nail' ? 0.32 : 0.20);
      const progress = Math.max(0, Math.min(1, 1 - (this.attackAnimTimer / totalDur)));

      // 3-phase explosive swing curve:
      // 0..0.14 = rapid coil anticipation (-0.08..0), 0.14..0.55 = whip snap (0..0.94), 0.55..1.0 = settle (0.94..1.0)
      let whip = 0;
      if (progress < 0.14) {
        whip = -0.10 * (progress / 0.14);
      } else if (progress < 0.55) {
        const t = (progress - 0.14) / 0.41;
        whip = -0.10 + 1.05 * (1 - Math.pow(1 - t, 3));
      } else {
        const t = (progress - 0.55) / 0.45;
        whip = 0.95 + 0.05 * Math.sin(t * Math.PI * 0.5);
      }

      let swingAngle = 0;
      if (this.attackType === 'nail_up') {
        // Ataque para cima: recua baixo (-0.25) e dispara arco vertical completo (-2.35 rad)
        swingAngle = -0.25 + (-2.35 - (-0.25)) * whip;
      } else if (this.attackType === 'nail_down') {
        // Ataque para baixo (pogo): recua lateral (+0.25) e estoca em arco para baixo (+1.85 rad)
        swingAngle = 0.25 + (1.85 - 0.25) * whip;
      } else if (this.attackType === 'nail_finisher') {
        // Combo finalizador: arco amplo pesado de cima para baixo (-2.05 rad -> +1.15 rad)
        swingAngle = -2.05 + (1.15 - (-2.05)) * whip;
      } else if (this.attackType === 'nail_slash_2') {
        // Combo 2: corte ascendente rápido de baixo para cima (+1.05 rad -> -1.20 rad)
        swingAngle = 1.05 + (-1.20 - 1.05) * whip;
      } else if (this.attackType === 'dream_nail') {
        // Ferrão dos Sonhos: corte etéreo amplo (-1.95 rad -> +1.25 rad)
        swingAngle = -1.95 + (1.25 - (-1.95)) * whip;
      } else {
        // Ataque frontal 1: recuo no ombro (-1.35 rad) e corte chicoteado (+0.92 rad)
        swingAngle = -1.35 + (0.92 - (-1.35)) * whip;
      }
      this.nailAngle = swingAngle;

      // Rastro contínuo do ferrão durante a janela de corte
      if (progress > 0.08 && progress < 0.85) {
        this.nailTrailHistory.push({ angle: this.nailAngle, alpha: Math.max(0.15, 1.05 - progress) });
        if (this.nailTrailHistory.length > 7) this.nailTrailHistory.shift();
      }
    } else if (this.isChargingDreamNail) {
      // Posição de carga do Ferrão dos Sonhos: ferrão recuado horizontalmente pronto para o golpe
      const dreamPoiseAngle = -0.75 + Math.sin(this.animTime * 12) * 0.08;
      this.nailAngle += (dreamPoiseAngle - this.nailAngle) * Math.min(1, dt * 14);
      this.nailTrailHistory = [];
    } else {
      // Ferrão na posição neutra de descanso (embainhado/apoiado ao lado da capa)
      const restBase = 0.44;
      const cadence = isMoving ? Math.sin(this.animTime * 15) * 0.12 : Math.sin(this.animTime * 2.6) * 0.04;
      const restTarget = restBase + cadence;
      this.nailAngle += (restTarget - this.nailAngle) * Math.min(1, dt * 15);
      if (this.nailTrailHistory.length > 0) {
        for (let i = this.nailTrailHistory.length - 1; i >= 0; i--) {
          this.nailTrailHistory[i].alpha -= dt * 6.5;
          if (this.nailTrailHistory[i].alpha <= 0) {
            this.nailTrailHistory.splice(i, 1);
          }
        }
      }
    }
  }

  onDiveImpact(engine: GameEngine, mods: ComputedCharmModifiers) {
    const isDark = this.diveType === 'descending_dark';
    this.state = PlayerState.NORMAL;
    this.invulnTimer = DIVE_IMPACT_INVULN;
    engine.screenShake = isDark ? 0.45 : 0.32;

    if (isDark) {
      AudioManager.playDescendingDarkImpact();
    } else {
      AudioManager.playDesolateDiveImpact();
    }

    const baseDmg = isDark ? DESCENDING_DARK_DAMAGE : DESOLATE_DIVE_DAMAGE;
    const dmg = Math.round(baseDmg * mods.spellDamageMultiplier);
    const hw = (isDark ? 280 : 200) * mods.spellSizeMultiplier;
    const hh = 120 * mods.spellSizeMultiplier;

    engine.playerHitboxes.push(new PlayerHitbox(
      this.x + this.w/2 - hw/2,
      this.y + this.h - hh,
      hw, hh, 0, 0, 0.45,
      isDark ? 'descending_dark_impact' : 'desolate_dive_impact',
      dmg, this.facing
    ));

    // Check breakable platforms
    const broken = engine.arena.breakPlatformsAt(this.x + this.w/2, this.y + this.h, isDark ? 140 : 100);
    if (broken.length > 0) {
      AudioManager.playFloorBreak();
      engine.spawnParticles(this.x + this.w/2, this.y + this.h, 45, '#475569', 'square');
    }

    // Impact particles
    engine.spawnParticles(this.x + this.w/2, this.y + this.h, 35, isDark ? '#020617' : '#ffffff', 'circle');
    engine.spawnParticles(this.x + this.w/2, this.y + this.h, 25, isDark ? '#a855f7' : '#cbd5e1', 'feather');
  }

  draw(ctx: CanvasRenderingContext2D, mods: ComputedCharmModifiers, flashSetting: 'normal' | 'soft' | 'off' = 'normal', knightSkin: KnightSkinMode = 'reconstructed') {
    drawPlayerEntity(ctx, this, mods, flashSetting, knightSkin);
  }

  destroy() {
    this.afterimages = [];
    this.weaverSpiders = [];
  }
}

export class GameEngine {
  input = new Input();
  player = new Player();
  arena: BossArena;
  boss: BaseBoss;

  playerHitboxes: PlayerHitbox[] = [];
  particles: Particle[] = [];
  combatFx = new CombatFxManager();
  
  running = false;
  rafId = 0;
  lastTime = 0;
  private _screenShake = 0;
  get screenShake(): number {
    return this._screenShake;
  }
  set screenShake(val: number) {
    if (val <= 0) {
      this._screenShake = 0;
      return;
    }
    const mult = this.cachedVideoSettings?.screenShake ?? 1.0;
    this._screenShake = val * mult;
  }

  private _hitStopTimer = 0;
  get hitStopTimer(): number {
    return this._hitStopTimer;
  }
  set hitStopTimer(val: number) {
    if (val <= 0) {
      this._hitStopTimer = 0;
      return;
    }
    const strength = this.cachedVideoSettings?.hitstopStrength ?? 'normal';
    if (strength === 'off') {
      this._hitStopTimer = 0;
      return;
    }
    const mult = strength === 'reduced' ? 0.5 : 1.0;
    this._hitStopTimer = val * mult;
  }
  cameraY = 0; // Vertical camera for Phase 5 climb
  modifiers: ComputedCharmModifiers;

  // Code 44552: Arcane Cursor Combat System
  isCursorCombatActive: boolean = false;
  cursorTrail: { x: number; y: number; time: number }[] = [];
  cursorSlashCooldown: number = 0;
  cursorAttackAnimTimer: number = 0;
  cursorAttackFacing: number = 0;
  cursorAttackPattern: 'slash_down' | 'slash_up' | 'thrust' = 'slash_down';
  cursorComboCount: number = 0;
  prevWorldMouseX: number = 0;
  prevWorldMouseY: number = 0;
  cursorMagicAnimTimer: number = 0;
  cursorMagicType: 'ground' | 'up' | 'missile' | null = null;
  cursorMagicOriginX: number = 0;
  cursorMagicOriginY: number = 0;

  // 2º Cursor Fantasma: Surge na tela e ataca exatamente 10 vezes o chefe
  spectralCursorActive: boolean = false;
  spectralCursorX: number = 0;
  spectralCursorY: number = 0;
  spectralCursorAttacksRemaining: number = 0;
  spectralCursorSlashInterval: number = 0;
  spectralCursorAngle: number = 0;
  spectralCursorFlash: number = 0;
  cloneTimer: number = 0;
  private recorder: VideoRecorder | null = null;
  private isRecording: boolean = false;
  
  private lastStateBroadcastTime = 0;
  private lastBroadcastHealth = -1;
  private lastBroadcastLifeblood = -1;
  private lastBroadcastMaxHealth = -1;
  private lastBroadcastBossHealth = -1;
  private lastBroadcastPhase = '';
  private lastBroadcastSoul = -1;
  private lastBroadcastShadeCd = -1;
  private lastBroadcastInvuln = false;
  private lastBroadcastInvulnTenth = -1;
  private lastBroadcastBossInvuln = false;
  private cachedVideoSettings = SettingsManager.load().videoGraphics;
  private unsubSettings: (() => void) | null = null;
  private ctx: CanvasRenderingContext2D;
  private boundLoop = (t: number) => this.loop(t);
  private bossHudName: string;
  private activeBossAttackKey: string = 'IDLE';

  constructor(public canvas: HTMLCanvasElement, public onStateChange: (s: GameState) => void, encounter: BossEncounter) {
    this.ctx = this.canvas.getContext('2d', { alpha: false }) || this.canvas.getContext('2d')!;
    this.applyResolutionSettings(this.cachedVideoSettings);
    this.unsubSettings = SettingsManager.subscribe((s) => {
      this.cachedVideoSettings = s.videoGraphics;
      this.applyResolutionSettings(this.cachedVideoSettings);
    });
    if ((window as any).Achievements) {
      (window as any).Achievements.onFightStart();
    }
    const activeBossId = BossManager.getActiveBossId();
    this.bossHudName = BossManager.getBossMetadata(activeBossId).name.toUpperCase();
    this.boss = encounter.boss;
    this.arena = encounter.arena;
    this.modifiers = CharmManager.getModifiers();
    this.isCursorCombatActive = CharmManager.isEquipped('cursor_master');
    this.player.initStats(this.modifiers);
    AudioManager.playBossMusic(activeBossId, 'PHASE_1');
  }

  getVideoSettings() {
    return this.cachedVideoSettings;
  }

  refreshModifiers() {
    this.modifiers = CharmManager.getModifiers();
    this.isCursorCombatActive = CharmManager.isEquipped('cursor_master');
    this.player.applyCharmModifiers(this.modifiers);
  }

  enableAtomicRadiance() {
    this.boss.enableAtomic();
  }

  getBossDreamDialogue(): string {
    return this.boss ? this.boss.getDreamDialogue() : '...';
  }

  spawnParticles(x: number, y: number, count: number, color: string, shape: 'square' | 'circle' | 'feather' | 'spore' = 'square') {
    const settings = this.cachedVideoSettings;
    if (settings?.ultraOptimization) return;
    const isMaxOpt = !!settings?.maxOptimization;
    const quality = settings?.particlesQuality ?? 'high';

    if (isMaxOpt || quality === 'off') {
      // In max optimization mode, strictly clamp particles to 0-2 for vital hit feedback only
      if (this.particles.length > 8) return;
      const safeCount = Math.min(count, 2);
      for (let i = 0; i < safeCount; i++) {
        let angle = Math.random() * Math.PI * 2;
        let speed = Math.random() * 180 + 30;
        let size = 2;
        let life = 0.15;
        this.particles.push(new Particle(x, y, Math.cos(angle)*speed, Math.sin(angle)*speed, color, life, life, size, shape));
      }
      return;
    }

    const isElectron = typeof window !== 'undefined' && window.desktopAPI?.isElectron === true;
    const budgetMax = isElectron && typeof settings?.maxParticlesBudget === 'number' && settings.maxParticlesBudget >= 0
      ? settings.maxParticlesBudget
      : (quality === 'low' ? 35 : quality === 'medium' ? 75 : 140);
    if (budgetMax <= 0) return;
    const maxLimit = Math.min(budgetMax, quality === 'low' ? 40 : quality === 'medium' ? 85 : 160);
    const factor = quality === 'low' ? 0.35 : quality === 'medium' ? 0.65 : 1.0;

    if (this.particles.length > maxLimit) {
      this.particles.splice(0, this.particles.length - Math.floor(maxLimit * 0.7));
    }
    const safeCount = Math.max(1, Math.min(Math.round(count * factor), 20));
    for (let i = 0; i < safeCount; i++) {
      let angle = Math.random() * Math.PI * 2;
      let speed = Math.random() * 300 + 50;
      let size = Math.random() * 5 + 2;
      let life = Math.random() * 0.35 + 0.15;
      this.particles.push(new Particle(x, y, Math.cos(angle)*speed, Math.sin(angle)*speed, color, life, life, size, shape));
    }
  }

  update(dt: number) {
    if (PantheonManager.isActive()) {
      const bossHpPct = this.boss.maxHealth > 0 ? (this.boss.health / this.boss.maxHealth) * 100 : 100;
      let actionState = 'idle';
      if (this.player.isDashing) actionState = 'dash';
      else if (this.player.attackAnimTimer > 0) actionState = 'slash';
      else if (Math.abs(this.player.vx) > 100) actionState = 'move';
      
      const bossX = (this.boss as any).x || GAME_WIDTH / 2;
      const bossY = (this.boss as any).y || GAME_HEIGHT / 2;
      const bossState = (this.boss as any).currentAttack || 'IDLE';
      const knightDir = this.player.facing;

      PantheonManager.recordFrame(this.player.x, this.player.y, bossHpPct, actionState, bossX, bossY, bossState, knightDir);
    }

    const isPlayerDead = this.player.health <= 0 && this.player.lifeblood <= 0;
    if (isPlayerDead) return;

    this.combatFx.update(dt);

    if (this._screenShake > 0) {
      this._screenShake -= dt;
      if (this._screenShake < 0) this._screenShake = 0;
    }

    if (this._hitStopTimer > 0) {
      this._hitStopTimer -= dt;
      return; // Freeze the game world temporarily
    }

    // Ambient floating golden essence motes (optimized rate)
    const settings = this.cachedVideoSettings;
    const isMaxOpt = !!settings?.maxOptimization;
    if (!isMaxOpt && settings?.particlesQuality !== 'off') {
      const moteRate = settings?.particlesQuality === 'low' ? 0 : settings?.particlesQuality === 'medium' ? 0.04 : 0.10;
      if (moteRate > 0 && Math.random() < moteRate) {
        this.particles.push(new Particle(
          Math.random() * GAME_WIDTH, 
          GAME_HEIGHT + this.cameraY, 
          (Math.random() - 0.5) * 60, 
          -Math.random() * 150 - 50, 
          '#fef08a', 
          3, 3, 
          Math.random() * 4 + 2,
          'circle'
        ));
      }
    }

    // 1. Update Arena
    this.arena.update(dt, this.player.y);

    // 2. Update Player
    this.player.update(dt, this, this.modifiers);

    // 3. Update Boss AI & track per-attack resource lifecycle
    this.boss.update(dt, this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, this.player.vx, this.player.vy, this.arena, this);
    const nextAttackKey = String((this.boss as any).currentAttack || 'IDLE');
    if (nextAttackKey !== this.activeBossAttackKey) {
      if (this.activeBossAttackKey !== 'IDLE') {
        this.boss.onAttackEnd?.(this.activeBossAttackKey);
        OnDemandLifecycle.exitBossAttack(this.boss.bossId, this.activeBossAttackKey);
      }
      if (nextAttackKey !== 'IDLE') {
        OnDemandLifecycle.enterBossAttack(this.boss.bossId, nextAttackKey);
      }
      this.activeBossAttackKey = nextAttackKey;
    }

    // 4. Update Camera for Vertical Climb in Phase 5
    if (this.boss.phase === BossPhase.PHASE_5) {
      // Target camera centers around player vertical position smoothly
      const targetCamY = Math.min(0, this.player.y - 450);
      this.cameraY += (targetCamY - this.cameraY) * Math.min(1, dt * 6);
    } else if (this.boss.phase === BossPhase.PHASE_6 || this.boss.phase === BossPhase.FINAL_VULNERABLE) {
      this.cameraY = -3400; // Summit position
    } else {
      this.cameraY += (0 - this.cameraY) * Math.min(1, dt * 5);
    }

    // 5. Update Particles & Smart Entity Culling
    const camTop = this.cameraY - 120;
    const camBottom = this.cameraY + GAME_HEIGHT + 120;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      let p = this.particles[i];
      p.update(dt);
      if (p.life <= 0 || p.x < -100 || p.x > GAME_WIDTH + 100 || p.y < camTop - 250 || p.y > camBottom + 250) {
        this.particles.splice(i, 1);
      }
    }

    // Smart Particle Pool Limit: respeita orçamento de hardware no Desktop (.exe) e mantém FPS estável
    const defaultMax = isMaxOpt ? 45 : (settings?.particlesQuality === 'low' ? 35 : (settings?.particlesQuality === 'medium' ? 65 : 85));
    const isElectron = typeof window !== 'undefined' && window.desktopAPI?.isElectron === true;
    const maxParticles = isElectron && typeof settings?.maxParticlesBudget === 'number'
      ? Math.min(defaultMax, Math.max(0, settings.maxParticlesBudget))
      : defaultMax;
    if (this.particles.length > maxParticles) {
      this.particles.splice(0, this.particles.length - maxParticles);
    }

    // 6. Player Hitbox Collisions with Boss and Projectiles
    const bossHitbox = this.boss.getHitbox();

    // Homing missiles auto-steering towards Boss
    if (bossHitbox) {
      const bTargetX = bossHitbox.x + bossHitbox.w / 2;
      const bTargetY = bossHitbox.y + bossHitbox.h / 2;
      for (const hb of this.playerHitboxes) {
        if (hb.active && hb.type === 'cursor_homing_missile') {
          const dx = bTargetX - (hb.x + hb.w / 2);
          const dy = bTargetY - (hb.y + hb.h / 2);
          const angle = Math.atan2(dy, dx);
          const speed = 980;
          hb.vx += (Math.cos(angle) * speed - hb.vx) * Math.min(1, dt * 10);
          hb.vy += (Math.sin(angle) * speed - hb.vy) * Math.min(1, dt * 10);
        }
      }
    }

    // Cursor Combat Mode (Code 44552)
    if (this.isCursorCombatActive) {
      const mouseCanvasPos = this.input.getCanvasMousePos(this.canvas);
      const worldMouseX = mouseCanvasPos.x;
      const worldMouseY = mouseCanvasPos.y + this.cameraY;

      if (this.prevWorldMouseX === 0 && this.prevWorldMouseY === 0) {
        this.prevWorldMouseX = worldMouseX;
        this.prevWorldMouseY = worldMouseY;
      }

      // Update animation timers
      if (this.cursorAttackAnimTimer > 0) {
        this.cursorAttackAnimTimer -= dt;
      }
      if (this.cursorMagicAnimTimer > 0) {
        this.cursorMagicAnimTimer -= dt;
      }
      if (this.spectralCursorFlash > 0) {
        this.spectralCursorFlash -= dt;
      }

      // Update trailing ribbon in-place (zero allocation)
      const nowMs = performance.now();
      this.cursorTrail.push({ x: worldMouseX, y: worldMouseY, time: nowMs });
      while (this.cursorTrail.length > 0 && nowMs - this.cursorTrail[0].time > 240) {
        this.cursorTrail.shift();
      }

      if (this.cursorSlashCooldown > 0) {
        this.cursorSlashCooldown -= dt;
      }

      // Detect if cursor line segment passed through the boss or clicked directly
      const isLeftDown = this.input.isDown('Mouse0');
      const isLeftJustPressed = this.input.isJustPressed('Mouse0');

      if (bossHitbox) {
        const lineCrossedBoss = lineIntersectsRect(
          this.prevWorldMouseX, this.prevWorldMouseY,
          worldMouseX, worldMouseY,
          bossHitbox
        );

        const isCursorInsideBoss = (
          worldMouseX >= bossHitbox.x && worldMouseX <= bossHitbox.x + bossHitbox.w &&
          worldMouseY >= bossHitbox.y && worldMouseY <= bossHitbox.y + bossHitbox.h
        );

        const mouseMovedDist = Math.hypot(worldMouseX - this.prevWorldMouseX, worldMouseY - this.prevWorldMouseY);

        if ((lineCrossedBoss || isCursorInsideBoss) && mouseMovedDist > 15 && this.cursorSlashCooldown <= 0) {
          this.cursorSlashCooldown = 0.22;

          // Alternate attack pattern: 0 -> slash_down (corte baixo), 1 -> slash_up (corte cima), 2 -> thrust (pontada)
          this.cursorComboCount = (this.cursorComboCount + 1) % 3;
          if (this.cursorComboCount === 0) {
            this.cursorAttackPattern = 'slash_down';
          } else if (this.cursorComboCount === 1) {
            this.cursorAttackPattern = 'slash_up';
          } else {
            this.cursorAttackPattern = 'thrust';
          }

          const moveAngle = Math.atan2(worldMouseY - this.prevWorldMouseY, worldMouseX - this.prevWorldMouseX);
          this.cursorAttackFacing = (mouseMovedDist > 2) ? moveAngle : 0;
          this.cursorAttackAnimTimer = 0.25;

          // Apply fixed damage directly at the cursor / knife tip
          const slashDmg = 18; // Fixed damage (independent of charms)
          DamageSystem.applyDamageToBoss(this.boss, slashDmg, 'Corte do Cursor', true, this);
          AudioManager.playNailSlash();
          AudioManager.playNailHit();
          this.player.soul = Math.min(MAX_SOUL, this.player.soul + 5);

          // Spawn visual slash hitbox at the exact hotspot
          const slashHb = new PlayerHitbox(
            worldMouseX - 35, worldMouseY - 35, 70, 70,
            0, 0, 0.16, 'cursor_slash', slashDmg, this.cursorAttackFacing
          );
          this.playerHitboxes.push(slashHb);

          this.spawnParticles(worldMouseX, worldMouseY, 12, '#38bdf8', 'feather');
          this.spawnParticles(worldMouseX, worldMouseY, 8, '#ffffff', 'circle');
          this.combatFx.spawnDamageNumber(worldMouseX, worldMouseY - 20, slashDmg, this.cursorAttackPattern === 'thrust' ? 'crit' : 'normal', this.cachedVideoSettings?.damageNumbers !== false);
        }
      }

      if (this.boss.checkCursorSlicing(this.prevWorldMouseX, this.prevWorldMouseY, worldMouseX, worldMouseY, isLeftJustPressed, isLeftDown, this)) {
        this.cursorAttackAnimTimer = 0.2;
      }

      
      // Right Click Special Soul Magic Attacks (2 homing projectiles that cost soul)
      if (this.input.isJustPressed('Mouse2')) {
        const spellCost = 33;
        if (this.player.soul < spellCost) {
          this.combatFx.spawnAlert(worldMouseX, worldMouseY - 30, 'SEM ALMA!', 'counter');
        } else {
          this.player.soul -= spellCost;
          AudioManager.playSpellSoul();
          this.screenShake = 0.15;
          let soulDmg = 33; // base damage

          // Dispara 2 projeteis teleguiados
          for (let i = -1; i <= 1; i += 2) { 
            let sideDir = (bossHitbox && (bossHitbox.x + bossHitbox.w / 2 < worldMouseX)) ? -1 : 1;
            let svx = sideDir * 780;
            let svy = i * 200; 
            const missile = new PlayerHitbox(
              worldMouseX - 15, worldMouseY - 15, 30, 30,
              svx, svy, 3.5, 'cursor_homing_missile', Math.round(soulDmg * 0.8), 1
            );
            this.playerHitboxes.push(missile);
          }
          this.spawnParticles(worldMouseX, worldMouseY, 25, '#38bdf8', 'circle');
          this.spawnParticles(worldMouseX, worldMouseY, 15, '#c084fc', 'feather');
          this.combatFx.spawnAlert(worldMouseX, worldMouseY - 25, 'PROJÉTEIS (2x)!', 'counter');
        }
      }

      this.prevWorldMouseX = worldMouseX;
      this.prevWorldMouseY = worldMouseY;

      // Update 2º Cursor Fantasma Autônomo (Executa exatamente 10 ATAQUES no Chefe)
      if (this.spectralCursorActive && this.spectralCursorAttacksRemaining > 0) {
        if (bossHitbox) {
          const bCenterX = bossHitbox.x + bossHitbox.w / 2;
          const bCenterY = bossHitbox.y + bossHitbox.h / 2;

          // Voa agilmente ao redor do chefe para desferir golpes
          const targetX = bCenterX + Math.cos(this.spectralCursorAngle) * 55;
          const targetY = bCenterY + Math.sin(this.spectralCursorAngle) * 45;
          this.spectralCursorX += (targetX - this.spectralCursorX) * Math.min(1, dt * 14);
          this.spectralCursorY += (targetY - this.spectralCursorY) * Math.min(1, dt * 14);

          this.spectralCursorSlashInterval -= dt;
          if (this.spectralCursorSlashInterval <= 0) {
            this.spectralCursorAttacksRemaining--;
            this.spectralCursorSlashInterval = 0.20; // 200ms entre cada um dos 10 ataques
            this.spectralCursorAngle = Math.random() * Math.PI * 2;
            this.spectralCursorFlash = 0.15;

            // Executa 1 ataque no chefe
            DamageSystem.applyDamageToBoss(this.boss, 18, '2º Cursor Fantasma', true, this);
            AudioManager.playNailSlash();
            AudioManager.playNailHit();
            this.player.soul = Math.min(MAX_SOUL, this.player.soul + 2);
            
            // Efeitos e hitbox de corte
            this.spawnParticles(this.spectralCursorX, this.spectralCursorY, 12, '#fde047', 'feather');
            this.spawnParticles(this.spectralCursorX, this.spectralCursorY, 8, '#ffffff', 'circle');
            const phantomSlash = new PlayerHitbox(
              this.spectralCursorX - 35, this.spectralCursorY - 35, 70, 70,
              0, 0, 0.14, 'cursor_slash', 18, Math.random() * Math.PI * 2
            );
            this.playerHitboxes.push(phantomSlash);

            // Alerta do golpe atual (10x -> 1x)
            this.combatFx.spawnDamageNumber(this.spectralCursorX, this.spectralCursorY - 20, 18, 'crit', this.cachedVideoSettings?.damageNumbers !== false);

            // Se completou os 10 ataques, detona final
            if (this.spectralCursorAttacksRemaining <= 0) {
              this.spectralCursorActive = false;
              AudioManager.playParryClash();
              this.screenShake = 0.25;
              this.spawnParticles(this.spectralCursorX, this.spectralCursorY, 30, '#facc15', 'circle');
              this.combatFx.spawnShockwave(this.spectralCursorX, this.spectralCursorY, 110, '#fde047', '#ffffff');
              this.combatFx.spawnAlert(this.spectralCursorX, this.spectralCursorY - 30, 'COMBO 10x CONCLUÍDO!', 'counter');
            }
          }
        }
      }

      // Update Clone Timer
      if (this.cloneTimer > 0) {
        this.cloneTimer -= dt;
        if (Math.random() < 0.25) {
          this.spawnParticles(this.player.x - 50 * this.player.facing, this.player.y + 20, 2, '#38bdf8', 'feather');
        }
      }
    }

    for (let i = this.playerHitboxes.length - 1; i >= 0; i--) {
      let hb = this.playerHitboxes[i];
      hb.update(dt);
      
      // Hit Boss
      if (hb.active && hb.damage > 0 && bossHitbox && rectIntersect(hb, bossHitbox) && this.boss.invulnTimer <= 0) {
        const isSpellShriek = hb.type === 'spell_shriek';
        const canHit = isSpellShriek ? (hb.hitCount < 3 && (hb.timer - hb.lastHitTime >= 0.1)) : !hb.hasHitBoss;

        if (canHit) {
          const isMinion = hb.type.startsWith('minion_');
          const isSpell = hb.type.startsWith('spell');
          const isNail = !isSpell && !isMinion && !hb.type.startsWith('cursor_');

          const sourceName = isMinion ? 'Companheiro (Pet)' : (isNail ? 'Player Nail' : `Player Spell (${hb.type})`);
          DamageSystem.applyDamageToBoss(this.boss, hb.damage, sourceName, isNail, this);
          AudioManager.playNailHit();
          this.spawnParticles(this.boss.x, this.boss.y, 25, isMinion ? '#f43f5e' : '#ffffff', 'feather');
          
          if ((window as any).Achievements) {
            if (isMinion) {
              (window as any).Achievements.onPetHitBoss();
            } else if (isSpell) {
              (window as any).Achievements.onSpellHitBoss();
            } else if (isNail) {
              (window as any).Achievements.onNailHitBoss();
            }
          }
          
          if (isNail) {
             this.boss.onPlayerNailHit(this.player, this);
             const isFinisher = hb.type === 'nail_finisher';
             this.hitStopTimer = isFinisher ? 0.09 : 0.05; // Hitstop effect!
             this.screenShake = isFinisher ? 0.22 : 0.12;   // Screen shake effect!
             let gain = SOUL_PER_HIT + this.modifiers.soulPerHitBonus;
             this.player.soul = Math.min(MAX_SOUL, this.player.soul + gain);
             
             // Pogo bounce
             if (hb.type === 'nail_down') {
                this.hitStopTimer = 0.08; // More hitstop for pogo
                this.screenShake = 0.16;  // More screenshake for pogo
                this.player.vy = POGO_BOUNCE;
                this.player.hasDoubleJump = true;
                this.player.canDash = true;
                this.player.squashX = 0.78;
                this.player.squashY = 1.32;
                AudioManager.playPogo();
                this.spawnParticles(this.player.x + this.player.w/2, this.player.y + this.player.h, 25, '#ffffff', 'circle');
                if (this.combatFx) {
                  this.combatFx.spawnShockwave(this.player.x + this.player.w / 2, this.player.y + this.player.h, 65, '#ffffff', '#e0f2fe', true);
                }
             }
          }

          if (isSpellShriek) {
            hb.hitCount++;
            hb.lastHitTime = hb.timer;
            if (hb.hitCount >= 3) {
              hb.hasHitBoss = true;
            }
          } else {
            hb.hasHitBoss = true;
            if (hb.type === 'cursor_homing_missile') {
              hb.destroyed = true;
              this.spawnParticles(hb.x + hb.w/2, hb.y + hb.h/2, 15, '#c084fc', 'circle');
              if (this.combatFx) {
                this.combatFx.spawnFlash(hb.x + hb.w/2, hb.y + hb.h/2, 40, 'rgba(192, 132, 252, 0.6)');
              }
            }
          }
        }
      }

      // Ferrão dos Sonhos (Dream Nail Hit on Boss)
      if (hb.active && hb.type === 'dream_nail_slash' && !hb.hasHitBoss && bossHitbox && rectIntersect(hb, bossHitbox)) {
        hb.hasHitBoss = true;
        AudioManager.playDreamNailHit();
        this.screenShake = 0.22;
        this.hitStopTimer = 0.08;

        const hasDreamWielder = this.modifiers.hasDreamWielder;
        const soulGained = hasDreamWielder ? 66 : 33;
        this.player.soul = Math.min(MAX_SOUL, this.player.soul + soulGained);

        // Subconscious thought reading
        const dialogue = this.getBossDreamDialogue();
        if (this.combatFx && dialogue) {
          this.combatFx.spawnDreamDialogue(this.boss.x, this.boss.y - 95, dialogue);
        }

        // Shimmering dream essence explosion & alert
        this.spawnParticles(this.boss.x, this.boss.y, 45, '#f472b6', 'feather');
        this.spawnParticles(this.boss.x, this.boss.y, 30, '#fde047', 'circle');
        if (this.combatFx) {
          this.combatFx.spawnShockwave(this.boss.x, this.boss.y, 110, '#f472b6', '#fde047');
          this.combatFx.spawnAlert(this.boss.x, this.boss.y - 130, `+${soulGained} ALMA`, 'counter');
        }
      }

      // Sub-entities / Pogoable hazards handled polymorphically by active Boss
      if (hb.active) {
        this.boss.checkPlayerAttackCollisions(hb, this);
      }

      if (hb.destroyed) this.playerHitboxes.splice(i, 1);
    }

    // 7. Check Boss & Arena Hazards Collision with Player
    if (!this.player.isAnyInvulnerable) {
      const isShadeInvuln = this.player.isShadeInvulnerable;

      // Arena Spikes / Abyss Boundary
      if (this.arena.checkSpikeCollision(this.player.x + this.player.w/2, this.player.y + this.player.h/2, 16)) {
        const bossLabel = this.boss.getHudMetadata().name;
        DamageSystem.applyDamageToPlayer(this.player, 2, `${bossLabel} - Spike Floor`, this.player.x < GAME_WIDTH / 2 ? 320 : -320, -280, this.modifiers, this, 'spikes');
        this.screenShake = 0.2;
      }

      // All boss attacks, projectiles, clones, waves & contact checks via polymorphic contract
      this.boss.checkPlayerHazardCollisions(this, isShadeInvuln, dt);
    }

    this.syncPlayerAbilityLifecycles();
    this.input.postUpdate();
  }

  private syncPlayerAbilityLifecycles() {
    let hasDiveImpact = false;
    let hasSpellHb = false;
    let hasDreamNailHb = false;
    let hasNailHb = false;

    for (let i = 0; i < this.playerHitboxes.length; i++) {
      const t = this.playerHitboxes[i].type;
      if (t === 'desolate_dive_impact' || t === 'descending_dark_impact') hasDiveImpact = true;
      else if (t === 'spell_shriek' || t === 'spell_soul' || t === 'fluke_maggot') hasSpellHb = true;
      else if (t === 'dream_nail_slash') hasDreamNailHb = true;
      else if (t.startsWith('nail_') || t === 'grubberfly_beam') hasNailHb = true;
    }

    const p = this.player;
    const isDashingState = p.state === PlayerState.DASHING || p.state === PlayerState.SHADE_DASHING;
    if (!isDashingState && p.afterimages.length === 0) {
      OnDemandLifecycle.exitPlayerAbility('dash');
    }
    const isDivingState = p.state === PlayerState.DIVING || p.state === PlayerState.DESCENDING_DARK;
    if (!isDivingState && !hasDiveImpact) {
      OnDemandLifecycle.exitPlayerAbility('dive');
    }
    if (!hasSpellHb) {
      OnDemandLifecycle.exitPlayerAbility('spell');
    }
    if (!p.isChargingDreamNail && !hasDreamNailHb) {
      OnDemandLifecycle.exitPlayerAbility('dream_nail');
    }
    if (p.attackAnimTimer <= 0 && !hasNailHb) {
      OnDemandLifecycle.exitPlayerAbility('nail');
    }
    if (p.focusTimer <= 0) {
      OnDemandLifecycle.exitPlayerAbility('focus');
    }
  }

  applyResolutionSettings(preloaded?: ReturnType<typeof SettingsManager.load>['videoGraphics']) {
    const settings = preloaded ?? this.cachedVideoSettings;
    let targetW = 1600;
    let targetH = 900;

    if (settings?.customWidth && settings?.customHeight && settings.customWidth > 0 && settings.customHeight > 0) {
      targetW = Math.round(settings.customWidth);
      targetH = Math.round(settings.customHeight);
    } else {
      const scale = Math.max(0.4, Math.min(2.5, settings?.resolutionScale ?? 1.0));
      targetW = Math.round(GAME_WIDTH * scale);
      targetH = Math.round(GAME_HEIGHT * scale);
    }

    targetW = Math.max(320, Math.min(3840, targetW));
    targetH = Math.max(180, Math.min(2160, targetH));

    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  }

  draw(preloadedSettings?: ReturnType<typeof SettingsManager.load>['videoGraphics']) {
    const ctx = this.ctx;
    const settings = preloadedSettings ?? this.cachedVideoSettings;
    const isUltraOpt = !!settings?.ultraOptimization;
    const isMaxOpt = isUltraOpt || !!settings?.maxOptimization;
    const noShadows = isMaxOpt || !!settings?.disableCanvasShadows;
    const simpleBg = isMaxOpt || !!settings?.simplifiedBackground;

    ctx.imageSmoothingEnabled = isUltraOpt ? false : settings?.imageSmoothing !== false;

    ctx.save();

    // Scale canvas to match internal GAME_WIDTH x GAME_HEIGHT (1600x900)
    const scaleX = this.canvas.width / GAME_WIDTH;
    const scaleY = this.canvas.height / GAME_HEIGHT;
    ctx.scale(scaleX, scaleY);

    if (this.screenShake > 0 && !isMaxOpt) {
      const shakeMult = settings?.screenShake ?? 1.0;
      const shakeAmt = this.screenShake * 18 * shakeMult;
      ctx.translate((Math.random() - 0.5) * shakeAmt, (Math.random() - 0.5) * shakeAmt);
    }

    // Opaque canvas base fill (faster than clearRect on { alpha: false } backing store)
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    
    // Apply camera transform for vertical climb
    ctx.save();
    ctx.translate(0, -this.cameraY);

    const time = performance.now() / 1000;

    // Custom background selection override
    const hasCustomBg = drawSelectedBackground(ctx, settings, this.cameraY, time);

    if (hasCustomBg) {
      this.arena.draw(ctx);
    } else if (this.boss.bossId !== 'radiance') {
      this.arena.draw(ctx, this.cameraY);
    } else {
      const skyTop = this.cameraY - 20;
      const skyH = GAME_HEIGHT + 40;
      const skyKey = isUltraOpt
        ? 'radiance_ultra_sky'
        : simpleBg
          ? 'radiance_simple_sky'
          : 'radiance_full_sky';
      const skyStops: Array<[number, string]> = isUltraOpt
        ? [
            [0, '#b45309'],
            [0.35, '#78350f'],
            [0.72, '#3b1d0d'],
            [1, '#120a18']
          ]
        : simpleBg
          ? [
              [0, '#fef9c3'],
              [0.25, '#fde047'],
              [0.55, '#f59e0b'],
              [0.85, '#92400e'],
              [1, '#1e1b4b']
            ]
          : [
              [0, '#fef08a'],
              [0.2, '#f59e0b'],
              [0.5, '#78350f'],
              [0.8, '#0f172a'],
              [1, '#020617']
            ];

      const skySprite = getVerticalGradientSprite(skyKey, skyStops);
      if (skySprite) {
        ctx.drawImage(skySprite, 0, skyTop, GAME_WIDTH, skyH);
      } else {
        ctx.fillStyle = isUltraOpt ? '#78350f' : '#f59e0b';
        ctx.fillRect(0, skyTop, GAME_WIDTH, skyH);
      }

      if (isUltraOpt) {
        // Ultra-cheap atmospheric sun disc & 4 distant pillars (zero blur, zero loops)
        ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
        ctx.beginPath();
        ctx.arc(GAME_WIDTH / 2, this.cameraY + 260, 150, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(30, 15, 8, 0.32)';
        ctx.fillRect(140, skyTop, 72, skyH);
        ctx.fillRect(460, skyTop, 56, skyH);
        ctx.fillRect(GAME_WIDTH - 516, skyTop, 56, skyH);
        ctx.fillRect(GAME_WIDTH - 212, skyTop, 72, skyH);
      } else if (simpleBg) {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.25)';
        ctx.beginPath();
        ctx.arc(GAME_WIDTH / 2, this.cameraY + 265, 190, 0, Math.PI * 2);
        ctx.fill();

        if (!isMaxOpt) {
          drawAdditiveGlow(ctx, GAME_WIDTH / 2, 280 + this.cameraY * 0.4, 420, '#fef08a', 0.38);
        }

        ctx.fillStyle = '#fef08a';
        ctx.globalAlpha = 0.08;
        for (let i = 0; i < 6; i++) {
          const px = ((i * 360) + (time * -6)) % (GAME_WIDTH + 720) - 360;
          ctx.fillRect(px, skyTop, 75, skyH);
        }
        ctx.globalAlpha = 1.0;
      } else {
        if (!isMaxOpt) {
          drawAdditiveGlow(ctx, GAME_WIDTH / 2, 280 + this.cameraY * 0.4, 460, '#fef08a', 0.42);
        }

        ctx.fillStyle = '#fef08a';
        ctx.globalAlpha = 0.12;
        for (let i = 0; i < 8; i++) {
          const px = ((i * 320) + (time * -10)) % (GAME_WIDTH + 640) - 320;
          ctx.fillRect(px, skyTop, 90, skyH);
        }
        ctx.globalAlpha = 1.0;

        if (settings?.godRays !== false) {
          ctx.fillStyle = '#fef08a';
          for (let r = 0; r < 5; r++) {
            const rayAngle = -0.35 + r * 0.18;
            const rayX = 150 + r * 260 + Math.sin(time * 0.5 + r) * 40;
            ctx.globalAlpha = 0.055 + Math.sin(time * 0.8 + r * 1.5) * 0.025;
            ctx.beginPath();
            ctx.moveTo(rayX - 35, skyTop - 200);
            ctx.lineTo(rayX + 35, skyTop - 200);
            ctx.lineTo(rayX + 160 + Math.sin(rayAngle) * 1200, skyTop + skyH + 200);
            ctx.lineTo(rayX - 160 + Math.sin(rayAngle) * 1200, skyTop + skyH + 200);
            ctx.fill();
          }
          ctx.globalAlpha = 1.0;
        }
      }

      this.arena.draw(ctx);
    }

    // Dynamic Player Light Aura via cached sprite
    if (!isMaxOpt) {
      drawAdditiveGlow(ctx, this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, 110, '#38bdf8', 0.22);
    }

    // Render Particles (Frustum Culled - batched without per-particle save/restore)
    const viewMinY = this.cameraY - 60;
    const viewMaxY = this.cameraY + GAME_HEIGHT + 60;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.x >= -30 && p.x <= GAME_WIDTH + 30 && p.y >= viewMinY && p.y <= viewMaxY) {
        p.draw(ctx);
      }
    }
    ctx.globalAlpha = 1.0;

    // Render Boss and Projectiles (scoped per active attack so temporary glow sprites free when IDLE)
    if (this.activeBossAttackKey !== 'IDLE') {
      runWithFxScope(`boss:${this.boss.bossId}:${this.activeBossAttackKey}`, () => {
        this.boss.draw(ctx);
      });
    } else {
      this.boss.draw(ctx);
    }

    // Render Player Hitboxes & Player (Frustum Culled & ability-scoped)
    for (let i = 0; i < this.playerHitboxes.length; i++) {
      const hb = this.playerHitboxes[i];
      if (hb.active && hb.x + hb.w >= -40 && hb.x <= GAME_WIDTH + 40 && hb.y + hb.h >= viewMinY && hb.y <= viewMaxY) {
        const hbScope =
          hb.type === 'desolate_dive_impact' || hb.type === 'descending_dark_impact'
            ? 'player:dive'
            : hb.type === 'spell_shriek' || hb.type === 'spell_soul' || hb.type === 'fluke_maggot'
              ? 'player:spell'
              : hb.type === 'dream_nail_slash'
                ? 'player:dream_nail'
                : hb.type.startsWith('nail_') || hb.type === 'grubberfly_beam'
                  ? 'player:nail'
                  : null;
        if (hbScope) {
          runWithFxScope(hbScope, () => hb.draw(ctx));
        } else {
          hb.draw(ctx);
        }
      }
    }

    // Render Shadow Clone if active
    if (this.isCursorCombatActive && this.cloneTimer > 0) {
      ctx.save();
      const cloneX = this.player.x - 52 * this.player.facing;
      const cloneY = this.player.y;
      ctx.translate(cloneX + this.player.w / 2, cloneY + this.player.h / 2);
      ctx.scale(this.player.facing, 1);

      if (!noShadows) {
        drawAdditiveGlow(ctx, 0, 0, 36, '#818cf8', 0.45);
      }

      // Shadow clone body silhouette
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing cyan clone eyes
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(5, -6, 3, 5, 0.1, 0, Math.PI * 2);
      ctx.ellipse(-3, -6, 3, 5, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Cloak
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 4, 18, 0, Math.PI);
      ctx.stroke();

      ctx.restore();
    }

    const playerActiveScope =
      this.player.state === PlayerState.DIVING || this.player.state === PlayerState.DESCENDING_DARK
        ? 'player:dive'
        : this.player.state === PlayerState.DASHING || this.player.state === PlayerState.SHADE_DASHING || this.player.afterimages.length > 0
          ? 'player:dash'
          : this.player.focusTimer > 0
            ? 'player:focus'
            : this.player.isChargingDreamNail
              ? 'player:dream_nail'
              : null;
    const knightSkin: KnightSkinMode = settings?.knightSkin ?? 'reconstructed';
    if (playerActiveScope) {
      runWithFxScope(playerActiveScope, () => {
        this.player.draw(ctx, this.modifiers, settings?.flashEffects ?? 'normal', knightSkin);
      });
    } else {
      this.player.draw(ctx, this.modifiers, settings?.flashEffects ?? 'normal', knightSkin);
    }

    // Render High-Fidelity Combat FX (Damage Numbers, Clash Rings, Alerts)
    this.combatFx.draw(ctx);

    // Render Arcane Cursor System (Code 44552)
    if (this.isCursorCombatActive) {
      const mouseCanvasPos = this.input.getCanvasMousePos(this.canvas);
      const curX = mouseCanvasPos.x;
      const curY = mouseCanvasPos.y + this.cameraY;

      // Draw Cutting Ribbon Trail
      if (this.cursorTrail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const nowMs = performance.now();

        for (let i = 1; i < this.cursorTrail.length; i++) {
          const ptA = this.cursorTrail[i - 1];
          const ptB = this.cursorTrail[i];
          const ageRatio = Math.max(0, 1 - (nowMs - ptB.time) / 220);
          ctx.strokeStyle = `rgba(56, 189, 248, ${ageRatio * 0.85})`;
          ctx.lineWidth = 9 * ageRatio;
          ctx.beginPath();
          ctx.moveTo(ptA.x, ptA.y);
          ctx.lineTo(ptB.x, ptB.y);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 255, ${ageRatio * 0.95})`;
          ctx.lineWidth = 3 * ageRatio;
          ctx.beginPath();
          ctx.moveTo(ptA.x, ptA.y);
          ctx.lineTo(ptB.x, ptB.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw Arcane Targeting Reticle & Knife Tip Center
      ctx.save();
      ctx.translate(curX, curY);
      const isLeftDown = this.input.isDown('Mouse0');
      const rotAngle = (performance.now() / 600) % (Math.PI * 2);
      if (!noShadows) {
        drawAdditiveGlow(ctx, 0, 0, 26, isLeftDown ? '#f43f5e' : '#38bdf8', 0.45);
      }
      ctx.rotate(rotAngle);

      // Outer Rune Ring
      ctx.strokeStyle = isLeftDown ? 'rgba(244, 63, 94, 0.92)' : 'rgba(56, 189, 248, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.stroke();

      // Crosshairs & Runes
      for (let r = 0; r < 4; r++) {
        const rad = (r * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(rad) * 11, Math.sin(rad) * 11);
        ctx.lineTo(Math.cos(rad) * 24, Math.sin(rad) * 24);
        ctx.stroke();
      }

      // Glowing Center Spark (Razor Tip Hotspot)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, isLeftDown ? 5.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // 1. Knife Attack Slash Animation (Emanates directly from the knife tip with distinct attack patterns)
      if (this.cursorAttackAnimTimer > 0) {
        const atkProg = 1 - this.cursorAttackAnimTimer / 0.25; // 0 to 1
        const atkAlpha = Math.max(0, 1 - atkProg);

        ctx.save();
        ctx.translate(curX, curY);
        ctx.rotate(this.cursorAttackFacing);

        if (this.cursorAttackPattern === 'slash_down') {
          const startAng = -Math.PI * 0.75 + atkProg * 0.4;
          const endAng = Math.PI * 0.45;
          if (!noShadows) {
            ctx.strokeStyle = `rgba(56, 189, 248, ${atkAlpha * 0.34})`;
            ctx.lineWidth = 22 * (1 - atkProg * 0.3);
            ctx.beginPath();
            ctx.arc(0, 0, 38 + atkProg * 16, startAng, endAng);
            ctx.stroke();
          }
          ctx.strokeStyle = `rgba(255, 255, 255, ${atkAlpha * 0.98})`;
          ctx.lineWidth = 10 * (1 - atkProg * 0.35);
          ctx.beginPath();
          ctx.arc(0, 0, 38 + atkProg * 16, startAng, endAng);
          ctx.stroke();

          ctx.strokeStyle = `rgba(56, 189, 248, ${atkAlpha * 0.85})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, 46 + atkProg * 16, startAng - 0.2, endAng + 0.1);
          ctx.stroke();
        } else if (this.cursorAttackPattern === 'slash_up') {
          const startAng = Math.PI * 0.75 - atkProg * 0.4;
          const endAng = -Math.PI * 0.45;
          if (!noShadows) {
            ctx.strokeStyle = `rgba(103, 232, 249, ${atkAlpha * 0.34})`;
            ctx.lineWidth = 22 * (1 - atkProg * 0.3);
            ctx.beginPath();
            ctx.arc(0, 0, 38 + atkProg * 16, endAng, startAng);
            ctx.stroke();
          }
          ctx.strokeStyle = `rgba(255, 255, 255, ${atkAlpha * 0.98})`;
          ctx.lineWidth = 10 * (1 - atkProg * 0.35);
          ctx.beginPath();
          ctx.arc(0, 0, 38 + atkProg * 16, endAng, startAng);
          ctx.stroke();

          ctx.strokeStyle = `rgba(168, 85, 247, ${atkAlpha * 0.85})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, 46 + atkProg * 16, endAng - 0.1, startAng + 0.2);
          ctx.stroke();
        } else {
          const thrustDist = (1 - Math.abs(atkProg - 0.4) * 1.5) * 56;
          if (!noShadows) {
            drawAdditiveGlow(ctx, thrustDist * 0.6, 0, 34, '#facc15', atkAlpha * 0.45);
          }
          ctx.strokeStyle = `rgba(250, 204, 21, ${atkAlpha * 0.55})`;
          ctx.lineWidth = 16 * (1 - atkProg * 0.4);
          ctx.beginPath();
          ctx.moveTo(-10, 0);
          ctx.lineTo(thrustDist, 0);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 255, ${atkAlpha * 0.98})`;
          ctx.lineWidth = 8 * (1 - atkProg * 0.4);
          ctx.beginPath();
          ctx.moveTo(-10, 0);
          ctx.lineTo(thrustDist, 0);
          ctx.stroke();

          ctx.fillStyle = `rgba(254, 240, 138, ${atkAlpha})`;
          ctx.beginPath();
          ctx.arc(thrustDist, 0, 7 * (1 - atkProg * 0.5), 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `rgba(255, 255, 255, ${atkAlpha * 0.9})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(thrustDist - 14, 0);
          ctx.lineTo(thrustDist + 14, 0);
          ctx.moveTo(thrustDist, -14);
          ctx.lineTo(thrustDist, 14);
          ctx.stroke();
        }

        ctx.restore();
      }

      // 2. Arcane Magic Casting Animation (Runic Sigil & Elemental Burst)
      if (this.cursorMagicAnimTimer > 0) {
        const magProg = 1 - this.cursorMagicAnimTimer / 0.40; // 0 to 1
        const magAlpha = Math.max(0, 1 - magProg);
        const ringRad = 20 + magProg * 75;

        ctx.save();
        ctx.translate(this.cursorMagicOriginX, this.cursorMagicOriginY);

        const colorA = this.cursorMagicType === 'ground' ? '#a855f7' : this.cursorMagicType === 'up' ? '#818cf8' : '#38bdf8';
        const colorB = this.cursorMagicType === 'ground' ? '#c084fc' : this.cursorMagicType === 'up' ? '#c084fc' : '#7dd3fc';
        if (!noShadows) {
          drawAdditiveGlow(ctx, 0, 0, ringRad * 1.15, colorB, magAlpha * 0.48);
        }

        const sigilRot = (performance.now() / 250) % (Math.PI * 2);
        ctx.rotate(sigilRot);

        ctx.strokeStyle = colorA;
        ctx.globalAlpha = magAlpha * 0.85;
        ctx.lineWidth = 3 * (1 - magProg * 0.5);
        ctx.beginPath();
        ctx.arc(0, 0, ringRad, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, ringRad * 0.65, 0, Math.PI * 2);
        ctx.stroke();

        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * (ringRad * 0.4), Math.sin(ang) * (ringRad * 0.4));
          ctx.lineTo(Math.cos(ang) * ringRad, Math.sin(ang) * ringRad);
          ctx.stroke();
        }

        if (this.cursorMagicType === 'ground') {
          ctx.strokeStyle = `rgba(192, 132, 252, ${magAlpha * 0.9})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo((Math.random() - 0.5) * 20, 90 * magProg);
          ctx.stroke();
        } else if (this.cursorMagicType === 'up') {
          ctx.fillStyle = `rgba(129, 140, 248, ${magAlpha * 0.4})`;
          ctx.beginPath();
          ctx.ellipse(-ringRad * 0.6, -10, ringRad * 0.5, ringRad * 0.25, -0.4, 0, Math.PI * 2);
          ctx.ellipse(ringRad * 0.6, -10, ringRad * 0.5, ringRad * 0.25, 0.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(255, 255, 255, ${magAlpha * 0.95})`;
          for (let s = 0; s < 3; s++) {
            const sAng = (s * Math.PI * 2) / 3 + sigilRot * 2;
            ctx.beginPath();
            ctx.arc(Math.cos(sAng) * ringRad * 0.8, Math.sin(sAng) * ringRad * 0.8, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.restore();
      }

      // 3. Draw 2º Cursor Fantasma Autônomo
      if (this.spectralCursorActive && this.spectralCursorAttacksRemaining > 0) {
        ctx.save();
        ctx.translate(this.spectralCursorX, this.spectralCursorY);

        const isFlashing = this.spectralCursorFlash > 0;
        const attacksLeft = this.spectralCursorAttacksRemaining;

        if (!noShadows) {
          drawAdditiveGlow(ctx, 0, 0, 42, isFlashing ? '#ffffff' : '#facc15', 0.55);
        }

        const auraPulse = Math.sin(performance.now() / 80) * 4;
        ctx.strokeStyle = isFlashing ? '#ffffff' : 'rgba(250, 204, 21, 0.92)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 28 + auraPulse, 0, Math.PI * 2);
        ctx.stroke();

        // 3 Orbiting Celestial Crests
        const specRot = (performance.now() / 280) % (Math.PI * 2);
        for (let b = 0; b < 3; b++) {
          const bAngle = (b * Math.PI * 2) / 3 + specRot;
          ctx.fillStyle = isFlashing ? '#ffffff' : '#fde047';
          ctx.beginPath();
          ctx.ellipse(Math.cos(bAngle) * 32, Math.sin(bAngle) * 32, 4, 12, bAngle, 0, Math.PI * 2);
          ctx.fill();
        }

        // Authentic Full Spectral Nail Knife Cursor Drawing
        ctx.save();
        ctx.rotate(this.spectralCursorAngle + Math.PI / 4);
        ctx.scale(1.4, 1.4);

        // Blade Inked Silhouette
        ctx.fillStyle = isFlashing ? '#ffffff' : '#080c14';
        ctx.strokeStyle = isFlashing ? '#ffffff' : '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0); // Tip
        ctx.lineTo(3, 8);
        ctx.lineTo(6, 15);
        ctx.lineTo(9, 18);
        ctx.lineTo(13, 23);
        ctx.lineTo(16, 20);
        ctx.lineTo(14, 14);
        ctx.lineTo(12, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (!isFlashing) {
          // Blade Left Facet (Pale Ivory)
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(3, 8);
          ctx.lineTo(6, 15);
          ctx.lineTo(10, 12);
          ctx.closePath();
          ctx.fill();

          // Blade Right Facet (Void Steel Gold Tint)
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(10, 12);
          ctx.lineTo(14, 14);
          ctx.lineTo(12, 6);
          ctx.closePath();
          ctx.fill();

          // Center Ridge Line
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(10, 12);
          ctx.stroke();
        }

        ctx.restore();

        // Floating Attack Counter Pill Badge ([10x] ... [1x])
        ctx.save();
        ctx.translate(0, -38);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-24, -12, 48, 24, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 13px "Cinzel", "Playfair Display", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${attacksLeft}x`, 0, 1);
        ctx.restore();

        ctx.restore();
      }
    }

    ctx.restore(); // Restore camera transform

    // Atmospheric Foreground Silhouettes & Chains
    if (!isMaxOpt && !simpleBg) {
      drawForegroundFrame(ctx, time);
    }

    // Cached Cinematic Vignette
    if (!isMaxOpt && settings?.vignette !== false) {
      const vigSprite = getVignetteSprite();
      if (vigSprite) {
        ctx.save();
        ctx.globalAlpha = 0.58;
        ctx.drawImage(vigSprite, 0, 0, GAME_WIDTH, GAME_HEIGHT);
        ctx.restore();
      }
    }

    // Atmospheric Tint Filter
    if (!isMaxOpt && settings?.atmosphereFilter && settings.atmosphereFilter !== 'off') {
      if (settings?.atmosphereFilter === 'radiance') {
        ctx.save();
        ctx.fillStyle = 'rgba(245, 158, 11, 0.06)';
        ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
        ctx.restore();
      } else if (settings?.atmosphereFilter === 'void') {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
        ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
        ctx.restore();
      }
    }

    ctx.restore(); // Restore screenshake
  }

  drawHUD(ctx: CanvasRenderingContext2D, noShadows: boolean = false) {
    ctx.save();
    // Reset any transform for HUD
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const scaleX = this.canvas.width / GAME_WIDTH;
    const scaleY = this.canvas.height / GAME_HEIGHT;
    ctx.scale(scaleX, scaleY);

    const nowMs = performance.now();
    const soulPercent = Math.min(100, Math.max(0, (this.player.soul / MAX_SOUL) * 100));
    const isSoulFull = this.player.soul >= MAX_SOUL;

    // 1. Soul Vessel
    const vx = 65, vy = 65, vr = 42;

    if (isSoulFull && !noShadows) {
      const pulse = Math.sin(nowMs / 250) * 6;
      drawAdditiveGlow(ctx, vx, vy, vr + 20 + pulse, '#38bdf8', 0.45);
    }

    // Outer Frame (Deep dark steel with subtle rim)
    ctx.fillStyle = '#05070d';
    ctx.strokeStyle = isSoulFull ? '#7dd3fc' : '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(vx, vy, vr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Decorative Notches
    ctx.fillStyle = '#94a3b8';
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(vx + Math.cos(ang) * vr, vy + Math.sin(ang) * vr, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Inner Well
    ctx.save();
    ctx.beginPath();
    ctx.arc(vx, vy, vr * 0.82, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#090d16';
    ctx.fill();

    // Soul Fill (ultra-fast flat fill when shadows/effects disabled, animated wave otherwise)
    if (soulPercent > 0) {
      const innerR = vr * 0.82;
      const fillHeight = (soulPercent / 100) * (innerR * 2);
      const topY = vy + innerR - fillHeight;
      const bottomY = vy + innerR + 4;

      if (noShadows) {
        ctx.fillStyle = isSoulFull ? '#ffffff' : '#e0f2fe';
        ctx.fillRect(vx - innerR - 2, topY, innerR * 2 + 4, bottomY - topY);
      } else {
        const wavePhase = nowMs / 220;
        const waveAmp = soulPercent >= 99 ? 1.2 : 3.2;

        ctx.fillStyle = isSoulFull ? '#ffffff' : '#e0f2fe';
        ctx.beginPath();
        ctx.moveTo(vx - innerR - 4, bottomY);
        for (let xOff = -innerR - 4; xOff <= innerR + 4; xOff += 8) {
          const wy = topY + Math.sin(wavePhase + xOff * 0.14) * waveAmp;
          ctx.lineTo(vx + xOff, wy);
        }
        ctx.lineTo(vx + innerR + 4, bottomY);
        ctx.closePath();
        ctx.fill();

        // Soft brighter meniscus lip
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let xOff = -innerR; xOff <= innerR; xOff += 8) {
          const wy = topY + Math.sin(wavePhase + xOff * 0.14) * waveAmp;
          if (xOff === -innerR) ctx.moveTo(vx + xOff, wy);
          else ctx.lineTo(vx + xOff, wy);
        }
        ctx.stroke();

        // Tiny ascending soul bubbles inside liquid
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        for (let b = 0; b < 3; b++) {
          const bCycle = ((nowMs / 950 + b * 0.33) % 1);
          const by = bottomY - bCycle * fillHeight;
          if (by > topY + 3) {
            const bx = vx + Math.sin(b * 2.1 + bCycle * 5) * 14;
            ctx.beginPath();
            ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Reflection highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.beginPath();
        ctx.ellipse(vx - 11, vy - 10, 7, 14, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 2. Health Masks
    const mx = 135, my = 50;
    for (let i = 0; i < this.player.maxHealth; i++) {
      const isFull = i < this.player.health;
      this.drawMask(ctx, mx + i * 38, my, isFull, false, noShadows);
    }
    // Lifeblood
    if (this.player.lifeblood > 0) {
      for (let i = 0; i < this.player.lifeblood; i++) {
        this.drawMask(ctx, mx + (this.player.maxHealth + i) * 38, my, true, true, noShadows);
      }
    }

    // 3. Boss Health Bar (Bottom Center)
    if (this.boss && !this.boss.isDefeated) {
      const bw = 700, bh = 14;
      const bx = GAME_WIDTH / 2 - bw / 2, by = GAME_HEIGHT - 65;
      const hpRatio = Math.max(0, this.boss.health / this.boss.maxHealth);

      // Frame
      ctx.fillStyle = '#030712';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 7);
      ctx.fill();
      ctx.stroke();

      // Fill (cached horizontal gradient sprite cropped cleanly without stencil clip())
      if (hpRatio > 0) {
        const fillW = Math.max(4, (bw - 4) * hpRatio);
        const hpSprite = getHorizontalGradientSprite('boss_hp_amber', [
          [0, '#ea580c'],
          [0.5, '#f59e0b'],
          [1, '#fef3c7']
        ], 256);

        if (hpSprite) {
          const srcW = Math.max(1, Math.round(hpSprite.width * hpRatio));
          ctx.drawImage(hpSprite, 0, 0, srcW, hpSprite.height, bx + 2, by + 2, fillW, bh - 4);
        } else {
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(bx + 2, by + 2, fillW, bh - 4);
        }
        // Subtle top bevel shine
        ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.fillRect(bx + 2, by + 2, fillW, 3);

        if (!noShadows) {
          drawAdditiveGlow(ctx, bx + 2 + fillW, by + bh / 2, 18, '#fde047', 0.4);
        }
      }

      // Boss Name with clean dark outline instead of shadowBlur
      ctx.font = 'bold 16px serif';
      ctx.textAlign = 'center';
      ctx.letterSpacing = '2px';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 3.5;
      ctx.lineJoin = 'round';
      ctx.strokeText(this.bossHudName, GAME_WIDTH / 2, by - 12);
      ctx.fillStyle = '#fde047';
      ctx.fillText(this.bossHudName, GAME_WIDTH / 2, by - 12);
    }

    ctx.restore();
  }

  private drawMask(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    isFull: boolean,
    isLifeblood: boolean,
    noShadows: boolean
  ) {
    const sprite = getMaskSprite(isFull ? (isLifeblood ? 'lifeblood' : 'full') : 'empty');
    if (sprite) {
      if (isFull && isLifeblood && !noShadows) {
        drawAdditiveGlow(ctx, x, y, 22, '#38bdf8', 0.42);
      }
      ctx.drawImage(sprite, x - 24, y - 26);
      return;
    }

    ctx.save();
    ctx.translate(x, y);
    if (isFull) {
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2.4;
      ctx.fillStyle = isLifeblood ? '#0ea5e9' : '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.bezierCurveTo(12, -18, 14, 8, 0, 18);
      ctx.bezierCurveTo(-14, 8, -12, -18, 0, -18);
      ctx.stroke();
      ctx.fill();
    } else {
      ctx.globalAlpha = 0.4;
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.bezierCurveTo(12, -18, 14, 8, 0, 18);
      ctx.bezierCurveTo(-14, 8, -12, -18, 0, -18);
      ctx.stroke();
    }
    ctx.restore();
  }

  startRecording() {
    if (this.isRecording) return;
    const audioStream = AudioManager.getAudioStream();
    this.recorder = new VideoRecorder(this.canvas, audioStream);
    this.recorder.start();
    this.isRecording = true;
    console.log("Recording started");
  }

  async stopRecording(): Promise<Blob | null> {
    if (!this.isRecording || !this.recorder) return null;
    const blob = await this.recorder.stop();
    this.isRecording = false;
    this.recorder = null;
    return blob;
  }

  cancelRecording() {
    if (this.recorder) {
      this.recorder.cancel();
    }
    this.isRecording = false;
    this.recorder = null;
  }

  loop(time: number) {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.boundLoop);

    const settings = this.cachedVideoSettings;
    const targetFps = settings?.targetFps ?? 60;
    
    // If targetFps > 0, lock frame rate smoothly
    if (targetFps > 0) {
      const minInterval = 1000 / targetFps;
      const elapsed = time - this.lastTime;
      if (elapsed < minInterval - 1.2) {
        return; // Wait for next tick to enforce smooth FPS
      }
    }

    let dt = (time - this.lastTime) / 1000;
    this.lastTime = time;
    if (dt > 0.08) dt = 0.08;
    if (dt < 0.001) dt = 0.001;
    
    this.update(dt);
    this.draw(settings);
    
    const isPlayerDead = this.player.health <= 0 && this.player.lifeblood <= 0;
    const isVictory = this.boss.isDefeated;

    const soulRounded = Math.round(this.player.soul);
    const shadeCdTenth = Math.ceil(Math.max(0, this.player.shadeCloakCooldownTimer) * 10);
    const invulnTenth = Math.ceil(Math.max(0, this.player.invulnTimer) * 10);
    const playerInvulnFlag = this.player.isAnyInvulnerable;
    const isBossInvuln = this.boss.isInvulnerable();

    const hasImmediateDelta = isPlayerDead || isVictory ||
      this.player.health !== this.lastBroadcastHealth ||
      this.player.lifeblood !== this.lastBroadcastLifeblood ||
      this.player.maxHealth !== this.lastBroadcastMaxHealth ||
      this.boss.health !== this.lastBroadcastBossHealth ||
      this.boss.phase !== this.lastBroadcastPhase ||
      playerInvulnFlag !== this.lastBroadcastInvuln ||
      isBossInvuln !== this.lastBroadcastBossInvuln;

    const hasThrottledDelta =
      soulRounded !== this.lastBroadcastSoul ||
      shadeCdTenth !== this.lastBroadcastShadeCd ||
      invulnTenth !== this.lastBroadcastInvulnTenth;

    if (hasImmediateDelta || (hasThrottledDelta && (time - this.lastStateBroadcastTime >= 110))) {
      this.lastStateBroadcastTime = time;
      this.lastBroadcastHealth = this.player.health;
      this.lastBroadcastLifeblood = this.player.lifeblood;
      this.lastBroadcastMaxHealth = this.player.maxHealth;
      this.lastBroadcastBossHealth = this.boss.health;
      this.lastBroadcastPhase = this.boss.phase;
      this.lastBroadcastSoul = soulRounded;
      this.lastBroadcastShadeCd = shadeCdTenth;
      this.lastBroadcastInvuln = playerInvulnFlag;
      this.lastBroadcastInvulnTenth = invulnTenth;
      this.lastBroadcastBossInvuln = isBossInvuln;

      let invulnReason = 'NONE';
      if (this.player.invulnTimer > 0) {
        invulnReason = 'I_FRAMES';
      } else if (this.player.state === PlayerState.SHADE_DASHING && this.player.isShadeInvulnerable) {
        invulnReason = 'SHADE_CLOAK';
      } else if ((this.player.state === PlayerState.DIVING || this.player.state === PlayerState.DESCENDING_DARK) && this.player.isShadeInvulnerable) {
        invulnReason = 'DIVE';
      }

      const hudMeta = this.boss.getHudMetadata();

      this.onStateChange({
        playerHealth: this.player.health,
        playerMaxHealth: this.player.maxHealth,
        playerLifeblood: this.player.lifeblood,
        playerSoul: this.player.soul,
        bossHealth: this.boss.health,
        bossMaxHealth: this.boss.maxHealth,
        bossPhase: this.boss.phase,
        phaseName: hudMeta.title || this.boss.phase,
        isGameOver: isPlayerDead,
        isVictory: isVictory,
        equippedCharms: CharmManager.getState().equipped,
        shadeCloakCooldown: this.player.shadeCloakCooldownTimer,
        shadeCloakMaxCooldown: SHADE_CLOAK_COOLDOWN,
        hasShadeCloak: AbilityManager.hasAbility('SHADE_CLOAK'),
        hasDive: AbilityManager.hasAbility('DESOLATE_DIVE') || AbilityManager.hasAbility('DESCENDING_DARK'),
        isDescendingDark: AbilityManager.hasAbility('DESCENDING_DARK'),
        playerState: this.player.state,
        playerInvulnerable: playerInvulnFlag,
        playerInvulnTimer: Math.max(0, this.player.invulnTimer),
        playerInvulnReason: invulnReason,
        bossInvulnerable: isBossInvuln,
        bossInvulnTimer: Math.max(0, this.boss.invulnTimer),
        bossName: hudMeta.name,
        bossTitle: hudMeta.title,
        bossTheme: hudMeta.theme
      });
    }
    
    if (isPlayerDead || isVictory) {
      if ((window as any).Achievements) {
        if (isPlayerDead) {
          (window as any).Achievements.onPlayerDeath();
        }
        if (isVictory) {
          const isAtomic = this.boss.isAtomicMode();
          const equippedCharms = CharmManager.getState().equipped;
          const charmCount = equippedCharms.length;
          const hasCheats = !!this.isCursorCombatActive;
          const hasPetsEquipped = ['grimmchild', 'weaversong', 'glowing_womb', 'dreamshield'].some(id => equippedCharms.includes(id));
          (window as any).Achievements.onBossDefeated(BossManager.getActiveBossId(), {
            isAtomic,
            charmCount,
            hasCheats,
            hasPetsEquipped
          });
        }
      }

      if (isPlayerDead) {
        this.stop();
      }
    }
  }

  start() {
    if (this.running) return;
    if ((window as any).Achievements) {
      (window as any).Achievements.onFightStart(PantheonManager.isActive());
    }
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.boundLoop);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.input.destroy();
  }

  destroy() {
    this.stop();
    if (this.unsubSettings) {
      this.unsubSettings();
      this.unsubSettings = null;
    }
    this.cleanup();
  }

  cleanup() {
    this.activeBossAttackKey = 'IDLE';
    if (this.boss && typeof (this.boss as any).destroy === 'function') {
      try { (this.boss as any).destroy(); } catch (e) {}
    }
    if (this.arena && typeof (this.arena as any).destroy === 'function') {
      try { (this.arena as any).destroy(); } catch (e) {}
    }
    if (this.player && typeof (this.player as any).destroy === 'function') {
      try { (this.player as any).destroy(); } catch (e) {}
    }
    this.playerHitboxes = [];
    this.particles = [];
    this.cursorTrail = [];
    if (this.combatFx) {
      try { this.combatFx.clear(); } catch (e) {}
    }
    OnDemandLifecycle.purgeFightSession();
  }
}
