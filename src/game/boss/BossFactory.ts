import { BaseBoss } from './BaseBoss';
import type { Platform } from './ArenaManager';
import { BossPhase } from './types';

export interface BossArena {
  platforms: Platform[];
  hasFloor: boolean;
  update(dt: number, playerY?: number): void;
  draw(ctx: CanvasRenderingContext2D, camY?: number): void;
  checkSpikeCollision(px: number, py: number, pRadius?: number): boolean;
  getVoidPitY(): number;
  breakPlatformsAt(impactX: number, impactY: number, radius?: number): Platform[];
  setPhase?(phase: BossPhase): void;
  setPhase2?(isP2: boolean): void;
  destroy?(): void;
}

export interface BossEncounter {
  boss: BaseBoss;
  arena: BossArena;
}

/**
 * Dynamically imports and instantiates ONLY the selected boss AI & its matching arena.
 * Unused bosses and arenas are never loaded into memory during a fight.
 */
export async function createBossEncounterAsync(bossId: string, isAtomic: boolean = false): Promise<BossEncounter> {
  let boss: BaseBoss;
  let arena: BossArena;

  switch (bossId) {
    case 'aura_eterna': {
      const [{ AuraEternaAI }, { AuraEternaArena }] = await Promise.all([
        import('./AuraEternaAI'),
        import('./AuraEternaArena'),
      ]);
      boss = new AuraEternaAI();
      arena = new AuraEternaArena();
      break;
    }
    case 'absolute_knight': {
      const [{ AbsoluteKnightAI }, { AbsoluteKnightArena }] = await Promise.all([
        import('./AbsoluteKnightAI'),
        import('./AbsoluteKnightArena'),
      ]);
      boss = new AbsoluteKnightAI();
      arena = new AbsoluteKnightArena();
      break;
    }
    case 'moon_lord': {
      const [{ MoonLordAI }, { MoonLordArena }] = await Promise.all([
        import('./MoonLordAI'),
        import('./MoonLordArena'),
      ]);
      boss = new MoonLordAI();
      arena = new MoonLordArena();
      break;
    }
    case 'radiance':
    default: {
      const [{ BossAI }, { ArenaManager }] = await Promise.all([
        import('./BossAI'),
        import('./ArenaManager'),
      ]);
      boss = new BossAI();
      arena = new ArenaManager();
      break;
    }
  }

  if (isAtomic) {
    boss.enableAtomic();
  }

  return { boss, arena };
}
