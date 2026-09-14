/**
 * High-performance generic Object Pool to eliminate GC stutter during heavy particle/projectile barrages.
 */
export class ObjectPool<T> {
  private pool: T[] = [];
  private factory: () => T;
  private resetFn: (item: T) => void;

  constructor(factory: () => T, resetFn: (item: T) => void, initialSize: number = 20) {
    this.factory = factory;
    this.resetFn = resetFn;
    for (let i = 0; i < initialSize; i++) {
      this.pool.push(this.factory());
    }
  }

  get(): T {
    if (this.pool.length > 0) {
      const item = this.pool.pop()!;
      this.resetFn(item);
      return item;
    }
    const item = this.factory();
    this.resetFn(item);
    return item;
  }

  release(item: T) {
    this.resetFn(item);
    if (this.pool.length < 150) {
      this.pool.push(item);
    }
  }

  clear() {
    this.pool = [];
  }
}
