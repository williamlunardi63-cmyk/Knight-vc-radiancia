import { AudioManager } from '../../audio/AudioManager';
import type { AbsoluteKnightAI } from './AbsoluteKnightAI';
import type { Player, GameEngine } from '../engine';

export class ParrySystem {
  static checkParry(
    player: Player,
    boss: any,
    engine: GameEngine
  ): boolean {
    if (boss.isParryable && !boss.isStaggered && !boss.isDefeated) {
      if (typeof boss.triggerParryStagger === 'function') {
        boss.triggerParryStagger(0.75);
      }
      return this.onParrySuccess(player, boss, engine);
    }
    return false;
  }

  static onParrySuccess(
    player: Player,
    boss: any,
    engine: GameEngine,
    clashX?: number,
    clashY?: number
  ): boolean {
    if ((window as any).Achievements) {
      (window as any).Achievements.onParry();
    }
    player.invulnTimer = 0.55;
    player.hasCounterBuff = true;
    player.counterBuffTimer = 2.8;
    player.soul = Math.min(99, player.soul + 18);

    AudioManager.playParryClash();

    const sparkX = clashX ?? (player.x + player.w / 2 + boss.x) / 2;
    const sparkY = clashY ?? (player.y + player.h / 2 + boss.y) / 2;

    engine.spawnParticles(sparkX, sparkY, 40, '#fef08a', 'feather');
    engine.spawnParticles(sparkX, sparkY, 30, '#ffffff', 'circle');
    engine.spawnParticles(sparkX, sparkY, 20, '#38bdf8', 'square');

    engine.screenShake = 0.38;
    engine.hitStopTimer = 0.08;

    if (engine.combatFx) {
      engine.combatFx.spawnAlert(sparkX, sparkY - 30, 'PARRY!', 'parry');
      engine.combatFx.spawnShockwave(sparkX, sparkY, 140, '#fde047', '#facc15');
      engine.combatFx.spawnFlash(sparkX, sparkY, 220, 'rgba(254, 240, 138, 0.6)');
    }

    console.log('[PARRY SUCCESS] Perfect parry executed! Counter-Attack primed.');
    return true;
  }

  /**
   * Check if player nail swing clashes with an incoming melee blade/attack
   */
  static checkBladeClash(
    player: Player,
    attackArea: { x: number; y: number; w: number; h: number },
    boss: any,
    engine: GameEngine
  ): boolean {
    // Player must be actively swinging their nail (first 0.12s of attack)
    if (player.attackAnimTimer > 0.03) {
      const pNailHb = engine.playerHitboxes.find(hb => hb.active && hb.type.startsWith('nail'));
      if (pNailHb) {
        // Successful blade clash!
        const clashX = (pNailHb.x + pNailHb.w / 2 + attackArea.x + attackArea.w / 2) / 2;
        const clashY = (pNailHb.y + pNailHb.h / 2 + attackArea.y + attackArea.h / 2) / 2;
        this.onParrySuccess(player, boss, engine, clashX, clashY);
        return true;
      }
    }
    return false;
  }
}

