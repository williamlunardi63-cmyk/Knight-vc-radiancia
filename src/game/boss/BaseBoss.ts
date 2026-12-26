import { BossPhase } from './types';
import { BossHudMetadata, Rect } from './BossShared';

/**
 * Unified abstract base contract for all bosses in the engine.
 * Eliminates fragile `instanceof` branching, dummy projectile arrays,
 * and HP-guessing in UI HUD components.
 */
export abstract class BaseBoss {
  abstract readonly bossId: string;

  x: number = 600;
  y: number = 220;
  width: number = 100;
  height: number = 140;

  health: number = 2000;
  maxHealth: number = 2000;
  phase: BossPhase = BossPhase.PHASE_1;

  stateTimer: number = 0;
  invulnTimer: number = 0;
  whiteFlashTimer: number = 0;

  isStaggered: boolean = false;
  isDefeated: boolean = false;
  vulnerableToFinish: boolean = false;

  isTeleporting: boolean = false;
  teleportAlpha: number = 1;

  /**
   * Whether this boss instance currently runs in Atomic difficulty mode.
   */
  isAtomicMode(): boolean {
    return false;
  }

  /**
   * Whether the boss is currently invulnerable to player damage.
   */
  isInvulnerable(): boolean {
    return (
      this.invulnTimer > 0 ||
      this.phase === BossPhase.INTRO ||
      this.phase === BossPhase.TRANSITION_3_4 ||
      (this.isTeleporting && this.teleportAlpha < 0.4)
    );
  }

  abstract getHitbox(): Rect | null;

  abstract getHudMetadata(): BossHudMetadata;

  abstract getDreamDialogue(): string;

  abstract enableAtomic(): void;

  abstract processPhaseThresholds(): { died: boolean; staggered: boolean };

  abstract triggerDefeat(): void;

  abstract update(
    dt: number,
    px: number,
    py: number,
    pvx: number,
    pvy: number,
    arena?: any,
    engine?: any
  ): void;

  abstract draw(ctx: CanvasRenderingContext2D, camY?: number): void;

  abstract destroy(): void;

  /**
   * Optional hook invoked whenever the player takes damage-taking dash action.
   */
  onPlayerDash(_facing: number): void {}

  /**
   * Optional hook invoked immediately after a player nail strike connects with the boss hitbox.
   */
  onPlayerNailHit(_player: any, _engine: any): void {}

  /**
   * Optional hook invoked by DamageSystem when damage is applied to the boss.
   */
  onTakeDamage(_amount: number, _engine?: any): void {}

  /**
   * Optional lifecycle hook invoked when a boss attack completes and returns to IDLE.
   * Allows releasing inactive/transient attack buffers immediately.
   */
  onAttackEnd(_endedAttack: string): void {}

  /**
   * Polymorphic hook for handling player attacks (nail slashes, pogos, spells, minions)
   * against boss-specific sub-entities (orbs, swords, crystals, clones, clots, parry checks).
   */
  checkPlayerAttackCollisions(_hb: any, _engine: any): void {}

  /**
   * Polymorphic hook for Cursor Master slicing against boss-specific sub-entities.
   */
  checkCursorSlicing(
    _prevX: number,
    _prevY: number,
    _curX: number,
    _curY: number,
    _isLeftJustPressed: boolean,
    _isLeftDown: boolean,
    _engine: any
  ): boolean {
    return false;
  }

  /**
   * Polymorphic hook for checking all boss attacks, body contact, and environmental
   * hazards against the player.
   */
  abstract checkPlayerHazardCollisions(engine: any, isShadeInvuln: boolean, dt: number): void;
}
