import { BossManager, BossMetadata, BOSS_REGISTRY } from '../boss/BossRegistry';
import { AbilityManager } from '../abilities';
import { CharmManager } from '../../charms/manager';
import { ReplayFrame } from './PantheonLeaderboard';

export const PANTHEON_BOSS_SEQUENCE: string[] = [
  'absolute_knight', // 1. O Cavaleiro Absoluto
  'moon_lord',        // 2. Moon Lord (Senhor Cósmico)
  'aura_eterna',      // 3. Aura Eterna (Deusa Celestial do Templo Sagrado)
  'radiance'          // 4. Radiância Suprema (Chefe Final Definitivo)
];

export type PantheonListener = (data: {
  isActive: boolean;
  currentBossIndex: number;
  currentBossId: string;
  totalBosses: number;
  elapsedMs: number;
  timeFormatted: string;
  isCompleted: boolean;
  isFailed: boolean;
}) => void;

class PantheonManagerClass {
  private active: boolean = false;
  private currentBossIndex: number = 0;
  private startTime: number = 0;
  private accumulatedTime: number = 0;
  private timerInterval: any = null;
  private listeners: Set<PantheonListener> = new Set();
  private completed: boolean = false;
  private failed: boolean = false;
  private codesUnlockedInPantheon: boolean = false;
  private leaderboardEligible: boolean = true;
  private replayFrames: ReplayFrame[] = [];
  private lastRecordTime: number = 0;

  public areCodesUnlockedInPantheon(): boolean {
    return this.codesUnlockedInPantheon;
  }

  public isLeaderboardEligible(): boolean {
    return this.leaderboardEligible;
  }

  public unlockCodesForPantheon(): boolean {
    this.codesUnlockedInPantheon = true;
    this.leaderboardEligible = false;
    this.notify();
    return true;
  }

  public markLeaderboardIneligible() {
    this.leaderboardEligible = false;
  }

  public isActive(): boolean {
    return this.active;
  }

  public getCurrentBossIndex(): number {
    return this.currentBossIndex;
  }

  public getTotalBosses(): number {
    return PANTHEON_BOSS_SEQUENCE.length;
  }

  public getCurrentBossId(): string {
    return PANTHEON_BOSS_SEQUENCE[this.currentBossIndex] || 'absolute_knight';
  }

  public getCurrentBossMetadata(): BossMetadata {
    return BossManager.getBossMetadata(this.getCurrentBossId());
  }

  public getElapsedMs(): number {
    if (!this.active) return this.accumulatedTime;
    return this.accumulatedTime + (performance.now() - this.startTime);
  }

  public getFormattedTime(): string {
    const ms = this.getElapsedMs();
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const hundredths = Math.floor((ms % 1000) / 10);
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
  }

  public recordFrame(knightX: number, knightY: number, bossHpPercent: number, actionState: string = 'idle', bossX?: number, bossY?: number, bossState?: string, knightDir?: number) {
    if (!this.active) return;
    const nowMs = this.getElapsedMs();
    if (nowMs - this.lastRecordTime > 100 || this.replayFrames.length === 0) {
      this.lastRecordTime = nowMs;
      this.replayFrames.push({
        timeMs: nowMs,
        knightX,
        knightY,
        bossHpPercent,
        bossId: this.getCurrentBossId(),
        actionState,
        bossX,
        bossY,
        bossState,
        knightDir
      });
    }
  }

  public getReplayFrames(): ReplayFrame[] {
    return [...this.replayFrames];
  }

  /**
   * Start the Pantheon of the Void
   * Strictly deactivates all cheats, codes, and god-modes
   */
  public startPantheon(): string {
    this.disableAllCheatsAndCodes();

    this.active = true;
    this.currentBossIndex = 0;
    this.completed = false;
    this.failed = false;
    this.codesUnlockedInPantheon = false;
    this.leaderboardEligible = true;
    this.accumulatedTime = 0;
    this.startTime = performance.now();
    this.replayFrames = [];
    this.lastRecordTime = 0;

    if ((window as any).Achievements) {
      (window as any).Achievements.onPantheonRunStarted();
    }

    const firstBoss = PANTHEON_BOSS_SEQUENCE[0];
    BossManager.setActiveBoss(firstBoss);

    this.notify();
    return firstBoss;
  }

  /**
   * Called when a boss in the pantheon is defeated.
   * Returns true if there is a next boss, or false if the whole Pantheon is completed!
   */
  public advanceToNextBoss(): { hasNext: boolean; nextBossId?: string; finalTimeMs?: number; finalTimeFormatted?: string; replayFrames?: ReplayFrame[] } {
    if (!this.active) return { hasNext: false };

    if (this.currentBossIndex + 1 < PANTHEON_BOSS_SEQUENCE.length) {
      this.currentBossIndex++;
      const nextBossId = PANTHEON_BOSS_SEQUENCE[this.currentBossIndex];
      BossManager.setActiveBoss(nextBossId);
      this.notify();
      return { hasNext: true, nextBossId };
    } else {
      // Pantheon conquered!
      if ((window as any).Achievements) {
        const equipped = CharmManager.getEquippedCharms();
        const hasPets = equipped.some(c => ['grimmchild', 'weaversong', 'glowing_womb'].includes(c.id));
        (window as any).Achievements.onPantheonCleared(hasPets);
      }
      this.completed = true;
      const finalMs = this.getElapsedMs();
      const finalTimeFormatted = this.getFormattedTime();
      this.accumulatedTime = finalMs;
      this.active = false;
      this.notify();
      return { hasNext: false, finalTimeMs: finalMs, finalTimeFormatted, replayFrames: this.getReplayFrames() };
    }
  }

  public failPantheon() {
    this.failed = true;
    this.active = false;
    this.notify();
  }

  public cancelPantheon() {
    this.active = false;
    this.currentBossIndex = 0;
    this.completed = false;
    this.failed = false;
    this.accumulatedTime = 0;
    this.notify();
  }

  /**
   * Rigidly resets and disables all cheats, developer codes, or illegitimate hacks.
   */
  public disableAllCheatsAndCodes() {
    // Reset standard abilities
    const standardAbilities = {
      dash: true,
      shadeCloak: true,
      doubleJump: true,
      desolateDive: true,
      descendingDark: true,
      dreamNail: true
    };
    AbilityManager.save(standardAbilities);

    // Refresh and clean charm state if invalid
    const charmState = CharmManager.getState();
    const maxNotches = CharmManager.getMaxNotches();
    const usedNotches = CharmManager.getUsedNotches();

    // If overcharmed without overcharm enabled or exceeding max capacity, sanitize
    if (usedNotches > maxNotches && !charmState.overcharmEnabled) {
      CharmManager.setOvercharm(true);
    }
  }

  public subscribe(listener: PantheonListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    const payload = {
      isActive: this.active,
      currentBossIndex: this.currentBossIndex,
      currentBossId: this.getCurrentBossId(),
      totalBosses: this.getTotalBosses(),
      elapsedMs: this.getElapsedMs(),
      timeFormatted: this.getFormattedTime(),
      isCompleted: this.completed,
      isFailed: this.failed
    };
    this.listeners.forEach(l => l(payload));
  }
}

export const PantheonManager = new PantheonManagerClass();
