export interface PlayerStateSnapshot {
  timestamp: number;
  relX: number; // player.x - boss.x
  relY: number; // player.y - boss.y
  dist: number;
  isAirborne: boolean;
  isAbove: boolean;
  isBehind: boolean;
  facing: number;
  vx: number;
  vy: number;
  lastAction?: string;
}

export class PlayerMemoryTracker {
  private snapshots: PlayerStateSnapshot[] = [];
  private dashDirections: number[] = [];
  private actionSequence: string[] = [];
  private sampleTimer: number = 0;

  recordSnapshot(px: number, py: number, pvx: number, pvy: number, pFacing: number, isGrounded: boolean, bossX: number, bossY: number, bossFacing: number, dt: number) {
    this.sampleTimer += dt;
    if (this.sampleTimer >= 0.25) {
      this.sampleTimer = 0;
      const relX = px - bossX;
      const relY = py - bossY;
      const dist = Math.sqrt(relX * relX + relY * relY);
      const isAbove = py < bossY - 60;
      const isBehind = (bossFacing > 0 && px < bossX) || (bossFacing < 0 && px > bossX);
      const isAirborne = !isGrounded;

      const snap: PlayerStateSnapshot = {
        timestamp: performance.now(),
        relX,
        relY,
        dist,
        isAirborne,
        isAbove,
        isBehind,
        facing: pFacing,
        vx: pvx,
        vy: pvy
      };

      this.snapshots.push(snap);
      if (this.snapshots.length > 10) {
        this.snapshots.shift();
      }
    }
  }

  recordDash(direction: number) {
    this.dashDirections.push(direction);
    if (this.dashDirections.length > 6) {
      this.dashDirections.shift();
    }
    this.recordAction('dash');
  }

  recordAction(action: string) {
    this.actionSequence.push(action);
    if (this.actionSequence.length > 8) {
      this.actionSequence.shift();
    }
  }

  isPlayerComingFromAbove(px: number, py: number, pvy: number, bossX: number, bossY: number): boolean {
    const isHorizClose = Math.abs(px - bossX) < 140;
    const isAbove = py < bossY - 40;
    const isFallingOrDescending = pvy > -100; // descending toward boss
    return isHorizClose && isAbove && isFallingOrDescending;
  }

  isPlayerAirborneExcessive(): boolean {
    if (this.snapshots.length < 4) return false;
    const airborneCount = this.snapshots.filter(s => s.isAirborne).length;
    return (airborneCount / this.snapshots.length) >= 0.7;
  }

  isPlayerBehindBoss(px: number, bossX: number, bossFacing: number): boolean {
    if (bossFacing > 0) return px < bossX - 40;
    return px > bossX + 40;
  }

  getAverageDistance(): number {
    if (this.snapshots.length === 0) return 300;
    const sum = this.snapshots.reduce((acc, s) => acc + s.dist, 0);
    return sum / this.snapshots.length;
  }

  getRepeatedDashDirection(): number | null {
    if (this.dashDirections.length < 3) return null;
    const lefts = this.dashDirections.filter(d => d < 0).length;
    const rights = this.dashDirections.filter(d => d > 0).length;
    if (lefts >= 3) return -1;
    if (rights >= 3) return 1;
    return null;
  }

  hasRepeatedCombo(comboPattern: string[]): boolean {
    if (this.actionSequence.length < comboPattern.length) return false;
    const recent = this.actionSequence.slice(-comboPattern.length);
    return recent.every((act, idx) => act === comboPattern[idx]);
  }

  clear() {
    this.snapshots = [];
    this.dashDirections = [];
    this.actionSequence = [];
    this.sampleTimer = 0;
  }
}
