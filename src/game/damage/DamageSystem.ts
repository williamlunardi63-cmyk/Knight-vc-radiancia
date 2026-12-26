import { ComputedCharmModifiers } from '../../charms/types';
import { AudioManager } from '../../audio/AudioManager';
import { MAX_SOUL, GAME_WIDTH } from '../constants';
import type { Player, GameEngine } from '../engine';
import type { BaseBoss } from '../boss/BaseBoss';
import { BossPhase } from '../boss/types';

export interface DamageResult {
  applied: boolean;
  damage: number;
  previousHealth: number;
  newHealth: number;
  died: boolean;
  blocked?: boolean;
}

export class HitRegistry {
  private static hits = new Map<string, number>();

  static canHit(attackKey: string, cooldownSec: number = 0.5): boolean {
    const now = performance.now() / 1000;
    const lastHit = this.hits.get(attackKey);
    if (lastHit !== undefined && now - lastHit < cooldownSec) {
      return false;
    }
    this.hits.set(attackKey, now);
    return true;
  }

  static recordHit(attackKey: string): void {
    this.hits.set(attackKey, performance.now() / 1000);
  }

  static clear(): void {
    this.hits.clear();
  }
}

export class DamageSystem {
  /**
   * Centralized damage handler for the Player
   */
  static applyDamageToPlayer(
    player: Player,
    amount: number,
    source: string,
    knockX: number = 0,
    knockY: number = -240,
    mods: ComputedCharmModifiers,
    engine: GameEngine,
    attackKey?: string
  ): DamageResult {
    const totalHealth = player.health + player.lifeblood;
    if (totalHealth <= 0) {
      return { applied: false, damage: 0, previousHealth: 0, newHealth: 0, died: true };
    }

    // Check invulnerability (Shade Cloak / Descending Dark / Post-hit i-frames)
    if (player.isAnyInvulnerable) {
      return { applied: false, damage: 0, previousHealth: totalHealth, newHealth: totalHealth, died: false };
    }

    // Check hit registry for continuous hazards if a key is provided
    if (attackKey && !HitRegistry.canHit(attackKey, 0.4)) {
      return { applied: false, damage: 0, previousHealth: totalHealth, newHealth: totalHealth, died: false };
    }

    // Carefree Melody block chance
    if (mods.blockChance > 0 && Math.random() < mods.blockChance) {
      AudioManager.playSound('bind');
      engine.spawnParticles(player.x + player.w / 2, player.y + player.h / 2, 20, '#a78bfa', 'circle');
      player.invulnTimer = 0.6;
      console.log(`[Damage Blocked] Carefree Melody shielded player from ${source}`);
      return { applied: false, damage: 0, previousHealth: totalHealth, newHealth: totalHealth, died: false, blocked: true };
    }

    // Baldur Shell during focus
    if (mods.baldurShellDuringFocus && player.focusTimer > 0) {
      AudioManager.playPogo();
      engine.spawnParticles(player.x + player.w / 2, player.y + player.h / 2, 20, '#94a3b8', 'square');
      player.invulnTimer = 0.5;
      console.log(`[Damage Blocked] Baldur Shell shielded player from ${source}`);
      return { applied: false, damage: 0, previousHealth: totalHealth, newHealth: totalHealth, died: false, blocked: true };
    }

    if ((window as any).Achievements) {
      (window as any).Achievements.onPlayerTookDamage();
    }

    const prevHP = player.health;
    const prevLifeblood = player.lifeblood;
    const prevDisplayHealth = prevHP + prevLifeblood;

    // Apply damage strictly as integer masks: first from lifeblood, then base health
    let remainingDmg = Math.round(amount);
    if (player.lifeblood > 0) {
      const absorbed = Math.min(player.lifeblood, remainingDmg);
      player.lifeblood -= absorbed;
      remainingDmg -= absorbed;
    }
    if (remainingDmg > 0) {
      player.health = Math.max(0, player.health - remainingDmg);
    }

    const newDisplayHealth = player.health + player.lifeblood;
    player.timeSinceLastHit = 0;

    // Post-hit invulnerability timer (I-frames)
    player.invulnTimer = mods.invulnerabilityDuration || 1.0;

    // Log damage with required format
    console.log(`[Damage] Target: Player | Amount: ${amount} | Previous HP: ${prevDisplayHealth} | New HP: ${newDisplayHealth} | Source: ${source}`);

    // Knockback with wall bounce prevention
    if (knockX !== 0 || knockY !== 0) {
      if (player.x < 120 && knockX < 0) {
        knockX = 350; // Bounce into arena from left wall
      } else if (player.x > GAME_WIDTH - 120 && knockX > 0) {
        knockX = -350; // Bounce into arena from right wall
      }
      player.vx = knockX;
      player.vy = knockY;
      player.knockbackTimer = 0.15;
      player.isGrounded = false;
    }

    // Soul gain on hit taken (Grubsong)
    if (mods.soulOnHitTaken > 0) {
      player.soul = Math.min(MAX_SOUL, player.soul + mods.soulOnHitTaken);
    }

    // Thorns of Agony eruption
    if (mods.thornsOnHurt) {
      engine.spawnParticles(player.x + player.w / 2, player.y + player.h / 2, 15, '#1e293b', 'feather');
    }

    AudioManager.playPlayerHurt();
    engine.spawnParticles(player.x + player.w / 2, player.y + player.h / 2, 25, '#ffffff', 'circle');

    if (engine.combatFx) {
      engine.combatFx.spawnFlash(player.x + player.w / 2, player.y + player.h / 2, 120, 'rgba(239, 68, 68, 0.45)');
      engine.combatFx.spawnShockwave(player.x + player.w / 2, player.y + player.h / 2, 70, '#f87171', '#dc2626');
    }

    const died = player.health <= 0 && player.lifeblood <= 0;
    if (died) {
      player.health = 0;
      player.lifeblood = 0;
      console.log(`[Death] Player died.`);
    }

    return {
      applied: true,
      damage: amount,
      previousHealth: prevDisplayHealth,
      newHealth: newDisplayHealth,
      died
    };
  }

  /**
   * Centralized damage handler for all Bosses via BaseBoss
   */
  static applyDamageToBoss(
    boss: BaseBoss,
    amount: number,
    source: string,
    isNail: boolean = true,
    engine?: GameEngine
  ): { applied: boolean; died: boolean; staggered: boolean; previousHealth: number; newHealth: number } {
    if (boss.isDefeated || boss.phase === BossPhase.TRANSITION_3_4) {
      return { applied: false, died: false, staggered: false, previousHealth: boss.health, newHealth: boss.health };
    }

    if (boss.phase === BossPhase.INTRO && boss.stateTimer < 1.0) {
      return { applied: false, died: false, staggered: false, previousHealth: boss.health, newHealth: boss.health };
    }

    if (boss.invulnTimer > 0) {
      return { applied: false, died: false, staggered: false, previousHealth: boss.health, newHealth: boss.health };
    }

    const prevHP = boss.health;
    const targetName = typeof boss.getHudMetadata === 'function' ? boss.getHudMetadata().name : 'Boss';

    // Check Final Execution Phase
    if (boss.phase === BossPhase.FINAL_VULNERABLE || boss.vulnerableToFinish) {
      if (isNail || boss.health <= 0) {
        boss.health = 0;
        boss.triggerDefeat();
        console.log(`[Damage] Target: ${targetName} | Amount: ${amount} | Previous HP: ${prevHP} | New HP: 0 | Source: ${source}`);
        console.log(`[Death] ${targetName} defeated.`);
        return { applied: true, died: true, staggered: false, previousHealth: prevHP, newHealth: 0 };
      }
      return { applied: false, died: false, staggered: false, previousHealth: prevHP, newHealth: prevHP };
    }

    // Apply Damage
    boss.health = Math.max(0, boss.health - amount);
    boss.whiteFlashTimer = 0.08;
    if (typeof boss.onTakeDamage === 'function') {
      boss.onTakeDamage(amount, engine);
    }
    const newHP = boss.health;

    if (engine && engine.player) {
      engine.player.hitImpactAnimTimer = 0.12;
    }

    console.log(`[Damage] Target: ${targetName} | Amount: ${amount} | Previous HP: ${prevHP} | New HP: ${newHP} | Source: ${source}`);

    if (engine && engine.combatFx) {
      const isSpell = source.includes('Spell') || source.includes('spell') || source.includes('dive') || source.includes('Dark');
      const isCrit = amount >= 25 || source.includes('Counter') || source.includes('Fury') || source.includes('Finisher');
      const type = isCrit ? 'crit' : (isSpell ? 'spell' : 'normal');
      const dmgNumbersOn = engine?.getVideoSettings ? engine.getVideoSettings()?.damageNumbers !== false : undefined;
      engine.combatFx.spawnDamageNumber(boss.x, boss.y - 25, amount, type, dmgNumbersOn);
      engine.combatFx.spawnFlash(boss.x, boss.y, 90, isCrit ? 'rgba(254, 240, 138, 0.45)' : 'rgba(255, 255, 255, 0.35)');
      if (isCrit) {
        engine.combatFx.spawnShockwave(boss.x, boss.y, 110, '#fde047', '#eab308');
      }
    }

    // Check for boss death if health is 0 in standard phases
    if (boss.health <= 0) {
      boss.triggerDefeat();
      console.log(`[Death] ${targetName} defeated.`);
      return { applied: true, died: true, staggered: false, previousHealth: prevHP, newHealth: 0 };
    }

    // Process Phase transitions
    const result = typeof boss.processPhaseThresholds === 'function'
      ? boss.processPhaseThresholds()
      : { died: boss.health <= 0, staggered: false };

    return {
      applied: true,
      died: result.died,
      staggered: result.staggered,
      previousHealth: prevHP,
      newHealth: newHP
    };
  }
}
