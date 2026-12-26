import { purgeAllGraphicsCaches, releaseFxScope } from './graphics/GlowCache';

const activePlayerAbilities = new Set<string>();
const activeBossAttacks = new Set<string>();

/**
 * Coordinates on-demand loading & immediate purging of temporary graphics/FX caches
 * for player abilities, boss attacks, and fight sessions.
 */
export const OnDemandLifecycle = {
  enterPlayerAbility(abilityKey: string): void {
    if (!abilityKey) return;
    activePlayerAbilities.add(abilityKey);
  },

  exitPlayerAbility(abilityKey: string): void {
    if (!abilityKey || !activePlayerAbilities.has(abilityKey)) return;
    activePlayerAbilities.delete(abilityKey);
    releaseFxScope(`player:${abilityKey}`);
  },

  isPlayerAbilityActive(abilityKey: string): boolean {
    return activePlayerAbilities.has(abilityKey);
  },

  enterBossAttack(bossId: string, attackKey: string): void {
    if (!bossId || !attackKey || attackKey === 'IDLE') return;
    activeBossAttacks.add(`${bossId}:${attackKey}`);
  },

  exitBossAttack(bossId: string, attackKey: string): void {
    if (!bossId || !attackKey || attackKey === 'IDLE') return;
    const scope = `${bossId}:${attackKey}`;
    if (!activeBossAttacks.has(scope)) return;
    activeBossAttacks.delete(scope);
    releaseFxScope(`boss:${scope}`);
  },

  purgeFightSession(): void {
    for (const ability of activePlayerAbilities) {
      releaseFxScope(`player:${ability}`);
    }
    for (const attack of activeBossAttacks) {
      releaseFxScope(`boss:${attack}`);
    }
    activePlayerAbilities.clear();
    activeBossAttacks.clear();
    purgeAllGraphicsCaches();
  },
};
