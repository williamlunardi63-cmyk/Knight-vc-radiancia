import { CharmBuildState, CharmData, ComputedCharmModifiers } from './types';
import { CHARM_DATABASE } from './database';
import { SaveManager } from './SaveManager';
import { CharmEffectSystem } from './CharmEffectSystem';

type ChangeListener = (state: CharmBuildState, mods: ComputedCharmModifiers) => void;

class CharmManagerClass {
  private state: CharmBuildState;
  private listeners: Set<ChangeListener> = new Set();

  constructor() {
    this.state = SaveManager.load();
  }

  public reload() {
    this.state = SaveManager.load();
    const mods = this.getModifiers();
    this.listeners.forEach(l => l(this.getState(), mods));
  }

  public getState(): CharmBuildState {
    return { 
      ...this.state,
      equipped: [...this.state.equipped]
    };
  }

  public getCharm(id: string): CharmData | undefined {
    return CHARM_DATABASE.find(c => c.id === id);
  }

  public getAllCharms(): CharmData[] {
    return CHARM_DATABASE;
  }

  public getEquippedCharms(): CharmData[] {
    return this.state.equipped
      .map(id => this.getCharm(id))
      .filter((c): c is CharmData => Boolean(c));
  }

  public getUsedNotches(): number {
    return this.state.equipped.reduce((acc, id) => {
      const charm = this.getCharm(id);
      return acc + (charm ? charm.cost : 0);
    }, 0);
  }

  public getMaxNotches(): number {
    return this.state.maxNotches;
  }

  public setMaxNotches(count: number) {
    this.state.maxNotches = count;
    this.persistAndNotify();
  }

  public setOvercharm(enabled: boolean) {
    this.state.overcharmEnabled = enabled;
    this.persistAndNotify();
  }

  public isOvercharmEnabled(): boolean {
    return !!this.state.overcharmEnabled;
  }

  public isOvercharmed(): boolean {
    return this.getUsedNotches() > this.getMaxNotches();
  }

  public getFreeNotches(): number {
    return Math.max(0, this.getMaxNotches() - this.getUsedNotches());
  }

  public isEquipped(id: string): boolean {
    return this.state.equipped.includes(id);
  }

  public canEquip(id: string): { allowed: boolean; needed: number; free: number; willOvercharm: boolean } {
    const charm = this.getCharm(id);
    if (!charm) return { allowed: false, needed: 0, free: this.getFreeNotches(), willOvercharm: false };
    if (this.isEquipped(id)) return { allowed: false, needed: charm.cost, free: this.getFreeNotches(), willOvercharm: false };

    const free = this.getFreeNotches();
    const willOvercharm = charm.cost > free;
    
    // If overcharm mode is active or infinite notches (>= 50), always allow
    if (this.state.overcharmEnabled || this.state.maxNotches >= 50) {
      return { allowed: true, needed: charm.cost, free, willOvercharm: free < charm.cost };
    }

    // In Hollow Knight, overcharm is also permitted if player has at least 1 free notch
    const allowed = charm.cost <= free;
    return { allowed, needed: charm.cost, free, willOvercharm };
  }

  public equip(id: string, forceOvercharm: boolean = false): { success: boolean; message?: string; overcharmed?: boolean } {
    const charm = this.getCharm(id);
    if (!charm) return { success: false, message: 'Amuleto desconhecido.' };
    if (this.isEquipped(id)) return { success: false, message: 'Este amuleto já está equipado.' };

    const check = this.canEquip(id);
    if (!check.allowed && !forceOvercharm) {
      return { 
        success: false, 
        message: `SLOTS INSUFICIENTES: Este amuleto precisa de ${charm.cost} slot${charm.cost > 1 ? 's' : ''}, mas você tem ${check.free} livre${check.free === 1 ? '' : 's'}. Expanda os slots ou ative o Sobrecharme!` 
      };
    }

    this.state.equipped.push(id);
    this.persistAndNotify();
    return { success: true, overcharmed: this.isOvercharmed() };
  }

  public unequip(id: string): { success: boolean } {
    if (id === 'void_heart') {
      // Special lore check: Void Heart is unified with the Knight's soul
      // However allow toggling in prototype if user wishes, or keep it removable
    }
    const index = this.state.equipped.indexOf(id);
    if (index === -1) return { success: false };

    this.state.equipped.splice(index, 1);
    this.persistAndNotify();
    return { success: true };
  }

  public toggle(id: string): { success: boolean; message?: string } {
    if (this.isEquipped(id)) {
      return this.unequip(id);
    } else {
      return this.equip(id);
    }
  }

  public clearAll() {
    this.state.equipped = [];
    this.previousEquippedBeforeAll = null;
    this.persistAndNotify();
  }

  public unequipAll() {
    this.clearAll();
  }

  public disableAllCharms() {
    this.clearAll();
  }

  public equipAll() {
    this.state.equipped = CHARM_DATABASE.map(c => c.id);
    this.persistAndNotify();
  }

  private previousEquippedBeforeAll: string[] | null = null;

  public toggleEquipAll(): { equippedAll: boolean } {
    const allIds = CHARM_DATABASE.map(c => c.id);
    const isAllEquipped = allIds.length > 0 && allIds.every(id => this.state.equipped.includes(id));
    if (isAllEquipped) {
      this.clearAll();
      return { equippedAll: false };
    } else {
      this.equipAll();
      return { equippedAll: true };
    }
  }

  public applyPreset(presetIndex: number) {
    const preset = this.state.presets[presetIndex];
    if (!preset) return;
    
    // Verify notch constraint
    let totalCost = 0;
    const validCharms: string[] = [];
    for (const id of preset.charms) {
      const c = this.getCharm(id);
      if (c && totalCost + c.cost <= this.state.maxNotches) {
        validCharms.push(id);
        totalCost += c.cost;
      }
    }

    this.state.equipped = validCharms;
    this.persistAndNotify();
  }

  public getModifiers(): ComputedCharmModifiers {
    return CharmEffectSystem.computeModifiers(this.state.equipped);
  }

  public subscribe(listener: ChangeListener): () => void {
    this.listeners.add(listener);
    listener(this.getState(), this.getModifiers());
    return () => this.listeners.delete(listener);
  }

  private persistAndNotify() {
    SaveManager.save(this.state);
    const mods = this.getModifiers();
    this.listeners.forEach(l => l(this.getState(), mods));
  }
}

export const CharmManager = new CharmManagerClass();

if (typeof window !== 'undefined') {
  window.addEventListener('account-changed', () => CharmManager.reload());
}
