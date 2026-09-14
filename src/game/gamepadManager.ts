export interface GamepadBindings {
  JUMP: number;      // default 0 (A/Cross)
  ATTACK: number;    // default 2 (X/Square)
  DASH: number;      // default 1 (B/Circle)
  SPELL: number;     // default 3 (Y/Triangle)
  FOCUS: number;     // default 4 (LB/L1)
  DESCENDING_DARK: number; // default 5 (RB/R1)
  DREAM_NAIL: number; // default 8 (Back/Select or LT/RT)
}

export const DEFAULT_GAMEPAD_BINDINGS: GamepadBindings = {
  JUMP: 0,
  ATTACK: 2,
  DASH: 1,
  SPELL: 3,
  FOCUS: 4,
  DESCENDING_DARK: 5,
  DREAM_NAIL: 8,
};

export const NINTENDO_GAMEPAD_BINDINGS: GamepadBindings = {
  JUMP: 1,      // B acts as A
  ATTACK: 3,    // Y acts as X
  DASH: 0,      // A acts as B
  SPELL: 2,     // X acts as Y
  FOCUS: 4,
  DESCENDING_DARK: 5,
  DREAM_NAIL: 8,
};

export interface GamepadSettings {
  enabled: boolean;
  activeControllerId: string;
  bindings: GamepadBindings;
}

export const DEFAULT_GAMEPAD_SETTINGS: GamepadSettings = {
  enabled: true,
  activeControllerId: '',
  bindings: DEFAULT_GAMEPAD_BINDINGS,
};

export interface ConnectedGamepadInfo {
  index: number;
  id: string;
  name: string;
}

export class GamepadSystem {
  static getConnectedGamepads(): ConnectedGamepadInfo[] {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return [];
    const gamepads = navigator.getGamepads();
    const list: ConnectedGamepadInfo[] = [];
    for (let i = 0; i < gamepads.length; i++) {
      const gp = gamepads[i];
      if (gp) {
        list.push({
          index: gp.index,
          id: gp.id,
          name: gp.id.split('(')[0].trim() || `Controle #${gp.index + 1}`
        });
      }
    }
    return list;
  }

  static getActiveGamepad(): Gamepad | null {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    const gamepads = navigator.getGamepads();
    for (let i = 0; i < gamepads.length; i++) {
      const gp = gamepads[i];
      if (gp && gp.connected) {
        return gp;
      }
    }
    return null;
  }
}
