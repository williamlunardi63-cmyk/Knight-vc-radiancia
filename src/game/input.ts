import { SettingsManager, ControlBindings, DEFAULT_CONTROLS } from './settings';
import { GamepadBindings, DEFAULT_GAMEPAD_BINDINGS } from './gamepadManager';

export class Input {
  keys = new Set<string>();
  justPressed = new Set<string>();
  bindings: ControlBindings;
  gamepadBindings: GamepadBindings;
  gamepadPrevButtons: boolean[] = [];
  gamepadCurrButtons: boolean[] = [];
  mouseX: number = 0;
  mouseY: number = 0;
  prevMouseX: number = 0;
  prevMouseY: number = 0;
  mouseDeltaX: number = 0;
  mouseDeltaY: number = 0;
  mouseGestureX: number = 0;
  mouseGestureY: number = 0;

  constructor() {
    const settings = SettingsManager.load();
    this.bindings = settings.controls;
    this.gamepadBindings = settings.gamepadSettings?.bindings || DEFAULT_GAMEPAD_BINDINGS;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('auxclick', this.onAuxClick);
  }

  reloadBindings() {
    const settings = SettingsManager.load();
    this.bindings = settings.controls;
    this.gamepadBindings = settings.gamepadSettings?.bindings || this.gamepadBindings;
  }

  destroy() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('auxclick', this.onAuxClick);
  }

  onKeyDown = (e: KeyboardEvent) => {
    if (!this.keys.has(e.code)) {
      this.justPressed.add(e.code);
    }
    this.keys.add(e.code);
  };

  onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  onMouseMove = (e: MouseEvent) => {
    this.mouseDeltaX = e.clientX - this.mouseX;
    this.mouseDeltaY = e.clientY - this.mouseY;
    this.mouseGestureX += this.mouseDeltaX;
    this.mouseGestureY += this.mouseDeltaY;
    this.prevMouseX = this.mouseX;
    this.prevMouseY = this.mouseY;
    this.mouseX = e.clientX;
    this.mouseY = e.clientY;
  };

  private cachedCanvasRect: DOMRect | null = null;
  private lastRectTime: number = 0;

  invalidateRectCache() {
    this.cachedCanvasRect = null;
    this.lastRectTime = 0;
  }

  getCanvasMousePos(canvas: HTMLCanvasElement): { x: number; y: number } {
    const now = performance.now();
    if (!this.cachedCanvasRect || now - this.lastRectTime > 250) {
      this.cachedCanvasRect = canvas.getBoundingClientRect();
      this.lastRectTime = now;
    }
    const rect = this.cachedCanvasRect;
    const targetAspect = 1600 / 900;
    const elementAspect = rect.width / (rect.height || 1);

    let renderW = rect.width;
    let renderH = rect.height;
    let offsetX = 0;
    let offsetY = 0;

    // Detect letterbox / pillarbox from object-contain
    if (elementAspect > targetAspect) {
      // Pillarbox (black bars on left/right)
      renderW = rect.height * targetAspect;
      offsetX = (rect.width - renderW) / 2;
    } else {
      // Letterbox (black bars on top/bottom)
      renderH = rect.width / targetAspect;
      offsetY = (rect.height - renderH) / 2;
    }

    const mouseInRenderX = this.mouseX - rect.left - offsetX;
    const mouseInRenderY = this.mouseY - rect.top - offsetY;

    const scaleX = 1600 / (renderW || 1);
    const scaleY = 900 / (renderH || 1);

    return {
      x: Math.max(0, Math.min(1600, mouseInRenderX * scaleX)),
      y: Math.max(0, Math.min(900, mouseInRenderY * scaleY))
    };
  }

  onMouseDown = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    const isUI = target && (
      target.tagName === 'BUTTON' || 
      target.tagName === 'INPUT' || 
      target.tagName === 'SELECT' || 
      target.tagName === 'TEXTAREA' || 
      target.closest('.z-50') || 
      target.closest('button')
    );

    // Block original browser functions for right click, middle click, side buttons, etc.
    if (e.button !== 0 || !isUI) {
      e.preventDefault();
    }

    if (isUI && e.button === 0) {
      return;
    }

    const code = `Mouse${e.button}`;
    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);
  };

  onMouseUp = (e: MouseEvent) => {
    if (e.button !== 0) {
      e.preventDefault();
    }
    const code = `Mouse${e.button}`;
    this.keys.delete(code);
  };

  onAuxClick = (e: MouseEvent) => {
    e.preventDefault();
  };

  onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  simulateKeyOrMouse(code: string, down: boolean) {
    if (down) {
      if (!this.keys.has(code)) {
        this.justPressed.add(code);
      }
      this.keys.add(code);
    } else {
      this.keys.delete(code);
    }
  }

  pollGamepad() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const gamepads = navigator.getGamepads();
    let activeGp: Gamepad | null = null;
    for (let i = 0; i < gamepads.length; i++) {
      if (gamepads[i] && gamepads[i]!.connected) {
        activeGp = gamepads[i];
        break;
      }
    }

    if (!activeGp) {
      this.gamepadCurrButtons = [];
      this.gamepadPrevButtons = [];
      return;
    }

    this.gamepadPrevButtons = [...this.gamepadCurrButtons];
    this.gamepadCurrButtons = activeGp.buttons.map(b => b.pressed);
  }

  isGamepadButtonDown(btnIndex: number): boolean {
    return !!this.gamepadCurrButtons[btnIndex];
  }

  isGamepadButtonJustPressed(btnIndex: number): boolean {
    return !!this.gamepadCurrButtons[btnIndex] && !this.gamepadPrevButtons[btnIndex];
  }

  isGamepadAxisLeft(): boolean {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return false;
    const gamepads = navigator.getGamepads();
    for (let i = 0; i < gamepads.length; i++) {
      const gp = gamepads[i];
      if (gp && gp.connected) {
        if (gp.axes[0] < -0.5 || (gp.buttons[14] && gp.buttons[14].pressed)) return true;
      }
    }
    return false;
  }

  isGamepadAxisRight(): boolean {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return false;
    const gamepads = navigator.getGamepads();
    for (let i = 0; i < gamepads.length; i++) {
      const gp = gamepads[i];
      if (gp && gp.connected) {
        if (gp.axes[0] > 0.5 || (gp.buttons[15] && gp.buttons[15].pressed)) return true;
      }
    }
    return false;
  }

  isGamepadAxisUp(): boolean {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return false;
    const gamepads = navigator.getGamepads();
    for (let i = 0; i < gamepads.length; i++) {
      const gp = gamepads[i];
      if (gp && gp.connected) {
        if (gp.axes[1] < -0.5 || (gp.buttons[12] && gp.buttons[12].pressed)) return true;
      }
    }
    return false;
  }

  isGamepadAxisDown(): boolean {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return false;
    const gamepads = navigator.getGamepads();
    for (let i = 0; i < gamepads.length; i++) {
      const gp = gamepads[i];
      if (gp && gp.connected) {
        if (gp.axes[1] > 0.5 || (gp.buttons[13] && gp.buttons[13].pressed)) return true;
      }
    }
    return false;
  }

  postUpdate() {
    this.justPressed.clear();
    this.pollGamepad();
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.mouseGestureX *= 0.88;
    this.mouseGestureY *= 0.88;
  }

  isDown(code: string) {
    return this.keys.has(code);
  }

  isJustPressed(code: string) {
    return this.justPressed.has(code);
  }

  isActionDown(action: keyof ControlBindings): boolean {
    const code = this.bindings[action];
    const keyMatch = code ? this.isDown(code) : false;

    // Check gamepad action mapping
    let gpMatch = false;
    if (action === 'LEFT') gpMatch = this.isGamepadAxisLeft();
    else if (action === 'RIGHT') gpMatch = this.isGamepadAxisRight();
    else if (action === 'UP') gpMatch = this.isGamepadAxisUp();
    else if (action === 'DOWN') gpMatch = this.isGamepadAxisDown();
    else {
      const btnIdx = (this.gamepadBindings as any)[action];
      if (btnIdx !== undefined) {
        gpMatch = this.isGamepadButtonDown(btnIdx);
      }
    }

    return keyMatch || gpMatch;
  }

  isActionJustPressed(action: keyof ControlBindings): boolean {
    const code = this.bindings[action];
    const keyMatch = code ? this.isJustPressed(code) : false;

    // Check gamepad action mapping (just pressed)
    let gpMatch = false;
    if (action === 'LEFT') {
      // For axes, we approximate just pressed by checking current axis
      gpMatch = this.isGamepadAxisLeft(); // Simplified or add edge detection if needed
    } else if (action === 'RIGHT') {
      gpMatch = this.isGamepadAxisRight();
    } else if (action === 'UP') {
      gpMatch = this.isGamepadAxisUp();
    } else if (action === 'DOWN') {
      gpMatch = this.isGamepadAxisDown();
    } else {
      const btnIdx = (this.gamepadBindings as any)[action];
      if (btnIdx !== undefined) {
        gpMatch = this.isGamepadButtonJustPressed(btnIdx);
      }
    }

    return keyMatch || gpMatch;
  }

  getLeft() { return this.isActionDown('LEFT'); }
  getRight() { return this.isActionDown('RIGHT'); }
  getUp() { return this.isActionDown('UP'); }
  getDown() { return this.isActionDown('DOWN'); }
  getJump() { return this.isActionJustPressed('JUMP'); }
  getJumpHold() { return this.isActionDown('JUMP'); }
  getAttack() { return this.isActionJustPressed('ATTACK'); }
  getDash() { return this.isActionJustPressed('DASH'); }
  getFocus() { return this.isActionDown('FOCUS'); }
  getSpell() { return this.isActionJustPressed('SPELL'); }
  getDescendingDark() {
    return (this.isActionJustPressed('DESCENDING_DARK') && this.bindings['DESCENDING_DARK'] !== this.bindings['DOWN']) || (this.getDown() && this.getSpell());
  }
  getDreamNail() { return this.isActionJustPressed('DREAM_NAIL'); }
  getDreamNailHold() { return this.isActionDown('DREAM_NAIL'); }
}
