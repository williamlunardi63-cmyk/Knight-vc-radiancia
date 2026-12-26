import { AccountManager } from './pantheon/AccountManager';
import { GamepadSettings, DEFAULT_GAMEPAD_SETTINGS } from './gamepadManager';

export interface ControlBindings {
  LEFT: string;
  RIGHT: string;
  UP: string;
  DOWN: string;
  JUMP: string;
  ATTACK: string;
  DASH: string;
  SPELL: string;
  FOCUS: string;
  DESCENDING_DARK: string;
  DREAM_NAIL: string;
}

export const DEFAULT_CONTROLS: ControlBindings = {
  LEFT: 'ArrowLeft',
  RIGHT: 'ArrowRight',
  UP: 'ArrowUp',
  DOWN: 'ArrowDown',
  JUMP: 'Space',
  ATTACK: 'KeyX',
  DASH: 'KeyC',
  SPELL: 'KeyB',
  FOCUS: 'KeyV',
  DESCENDING_DARK: 'KeyS',
  DREAM_NAIL: 'KeyD',
};

export const isTouchDevice = () => {
  return typeof window !== 'undefined' && (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    (window.matchMedia && window.matchMedia("(pointer: coarse)").matches)
  );
};

export interface MobileUIConfig {
  dpadType: 'dpad' | 'joystick';
  iconTheme: 'text' | 'icons' | 'minimal';
  scale: number;
  leftX: number;
  leftY: number;
  rightX: number;
  rightY: number;
  dpadScale: number;
  actionScale: number;
}

export const DEFAULT_MOBILE_UI: MobileUIConfig = {
  dpadType: 'dpad',
  iconTheme: 'text',
  scale: 1,
  leftX: 0,
  leftY: 0,
  rightX: 0,
  rightY: 0,
  dpadScale: 1,
  actionScale: 1,
};

export interface AudioSettings {
  masterVolume: number; // 0.0 - 1.0
  musicVolume: number;  // 0.0 - 1.0
  sfxVolume: number;    // 0.0 - 1.0
  muted: boolean;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterVolume: 0.85,
  musicVolume: 0.80,
  sfxVolume: 0.90,
  muted: false,
};

export interface VideoGraphicsSettings {
  resolutionScale: number; // 0.5 (540p), 0.75 (720p), 1.0 (1080p Nativo), 1.33 (1440p), 2.0 (4K UHD)
  resolutionPreset: '4k' | '1440p' | '1080p' | '900p' | '720p' | '540p' | 'custom';
  resolutionMode?: 'fullscreen_stretch' | 'fixed_window' | 'responsive_fit'; // Modo de resolução (tela cheia ajustada, janela fixa com resolução exata, etc)
  customWidth?: number; // Largura customizada real (ex: 1920, 1280, 800, 2560)
  customHeight?: number; // Altura customizada real (ex: 1080, 720, 600, 1440)
  vsync: boolean; // Sincronização Vertical
  targetFps: number; // 0 = Ilimitado, 30, 60, 120, 144, 240
  displayMode: 'fit' | 'fill' | 'stretch'; // 16:9 Letterbox, Preencher Tela, Esticar
  imageSmoothing: boolean; // Suavização Bilinear vs Pixel Nítido Crisp
  renderQuality: 'ultra' | 'high' | 'medium' | 'low' | 'max_performance' | 'ultra_optimization' | 'custom';
  particlesQuality: 'high' | 'medium' | 'low' | 'off';
  screenShake: number; // 1.0 (100%), 0.5 (50%), 0.0 (Desativado)
  vignette: boolean;
  godRays: boolean;
  atmosphereFilter: 'classic' | 'radiance' | 'void' | 'off';
  flashEffects: 'normal' | 'soft' | 'off';
  hitstopStrength: 'normal' | 'reduced' | 'off';
  showFps: boolean;
  damageNumbers: boolean;
  customCursorTrail: boolean;
  maxOptimization: boolean; // Otimização Máxima (Modo Batata / Ultra Fluido 60+ FPS)
  ultraOptimization?: boolean; // Ultra Otimização (Máximo absoluto de FPS, 360p, zero partículas e zero pós-efeitos)
  disableCanvasShadows: boolean; // Desativa sombras pesadas do Canvas (shadowBlur)
  simplifiedBackground: boolean; // Fundo minimalista ultra rápido (sem gradientes múltiplos nem god rays)
  selectedBackground: 'default' | 'pantheon' | 'atomic' | 'radiance' | 'void' | 'eternal'; // Fundo selecionado
  knightSkin?: KnightSkinMode; // Visual do Cavaleiro (Reconstruído inspirado ou Original Clássico)
  autoOptimize?: boolean; // Detectar hardware e ajustar automaticamente ao iniciar / trocar de monitor
  uiZoom?: number; // Escala da interface (0.60 - 1.25)
  uiZoomMode?: 'auto' | 'manual';
  maxParticlesBudget?: number; // Limite dinâmico de partículas calculado para o PC
  maxCacheEntriesBudget?: number; // Limite dinâmico de cache gráfico em RAM
  ramBudgetMb?: number; // Orçamento de memória alvo em MB
}

export type KnightSkinMode = 'reconstructed' | 'classic';

export const DEFAULT_VIDEO_GRAPHICS_SETTINGS: VideoGraphicsSettings = {
  resolutionScale: 1.0,
  resolutionPreset: '1080p',
  resolutionMode: 'responsive_fit',
  customWidth: 1600,
  customHeight: 900,
  vsync: true,
  targetFps: 60,
  displayMode: 'fit',
  imageSmoothing: true,
  renderQuality: 'high',
  particlesQuality: 'high',
  screenShake: 1.0,
  vignette: true,
  godRays: true,
  atmosphereFilter: 'classic',
  flashEffects: 'normal',
  hitstopStrength: 'normal',
  showFps: false,
  damageNumbers: true,
  customCursorTrail: true,
  maxOptimization: false,
  ultraOptimization: false,
  disableCanvasShadows: false,
  simplifiedBackground: false,
  selectedBackground: 'default',
  knightSkin: 'reconstructed',
  autoOptimize: false,
  uiZoom: 1.0,
  uiZoomMode: 'auto',
};

export interface SettingsData {
  version: number;
  audio: AudioSettings;
  videoGraphics: VideoGraphicsSettings;
  controls: ControlBindings;
  touchControls: boolean;
  touchExplicitlySet?: boolean;
  mobileUI?: MobileUIConfig;
  gamepadSettings?: GamepadSettings;
}

type SettingsListener = (settings: SettingsData) => void;
const listeners: Set<SettingsListener> = new Set();
let cachedSettingsData: SettingsData | null = null;

export const SettingsManager = {
  subscribe(listener: SettingsListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  clearCache() {
    cachedSettingsData = null;
  },

  reload() {
    this.clearCache();
    const data = this.load();
    listeners.forEach(fn => {
      try {
        fn(data);
      } catch (e) {}
    });
    return data;
  },

  load(): SettingsData {
    if (cachedSettingsData) {
      return cachedSettingsData;
    }
    try {
      const account = AccountManager.getCurrentAccount();
      let data = account?.settings ? JSON.stringify(account.settings) : localStorage.getItem('vazio_e_luz_settings');
      if (data) {
        const parsed = JSON.parse(data);
        if (parsed.version === 1) {
          const isTouch = isTouchDevice();
          // Touch controls are automatically active on mobile, and disabled on PC
          const touchVal = isTouch ? (parsed.touchExplicitlySet ? !!parsed.touchControls : true) : false;
          const isElectron = typeof window !== 'undefined' && window.desktopAPI?.isElectron === true;
          const mergedVideo: VideoGraphicsSettings = {
            ...DEFAULT_VIDEO_GRAPHICS_SETTINGS,
            ...(parsed.videoGraphics || {}),
          };
          if (!isElectron) {
            mergedVideo.autoOptimize = false;
            mergedVideo.uiZoom = 1.0;
            mergedVideo.uiZoomMode = 'auto';
            delete mergedVideo.maxParticlesBudget;
            delete mergedVideo.maxCacheEntriesBudget;
            delete mergedVideo.ramBudgetMb;
          }

          cachedSettingsData = {
            version: 1,
            audio: { ...DEFAULT_AUDIO_SETTINGS, ...(parsed.audio || {}) },
            videoGraphics: mergedVideo,
            controls: { ...DEFAULT_CONTROLS, ...parsed.controls },
            touchControls: touchVal,
            touchExplicitlySet: parsed.touchExplicitlySet,
            mobileUI: { ...DEFAULT_MOBILE_UI, ...parsed.mobileUI },
            gamepadSettings: { ...DEFAULT_GAMEPAD_SETTINGS, ...parsed.gamepadSettings }
          };
          return cachedSettingsData;
        }
      }
    } catch (e) {
      console.error('Error loading settings', e);
    }
    const isTouch = isTouchDevice();
    cachedSettingsData = { 
      version: 1, 
      audio: { ...DEFAULT_AUDIO_SETTINGS },
      videoGraphics: { ...DEFAULT_VIDEO_GRAPHICS_SETTINGS },
      controls: { ...DEFAULT_CONTROLS }, 
      touchControls: isTouch, 
      touchExplicitlySet: false, 
      mobileUI: { ...DEFAULT_MOBILE_UI },
      gamepadSettings: { ...DEFAULT_GAMEPAD_SETTINGS }
    };
    return cachedSettingsData;
  },

  save(data: SettingsData) {
    cachedSettingsData = data;
    try {
      localStorage.setItem('vazio_e_luz_settings', JSON.stringify(data));
      AccountManager.updateUserSettings(data);
      listeners.forEach(fn => {
        try {
          fn(data);
        } catch (err) {
          console.error('Error in settings listener', err);
        }
      });
    } catch (e) {
      console.error('Error saving settings', e);
    }
  },

  updateAudio(partial: Partial<AudioSettings>) {
    const current = this.load();
    current.audio = { ...current.audio, ...partial };
    this.save(current);
  },

  updateVideoGraphics(partial: Partial<VideoGraphicsSettings>) {
    const current = this.load();
    current.videoGraphics = { ...current.videoGraphics, ...partial };
    this.save(current);
  },

  applyMaxOptimization(): VideoGraphicsSettings {
    const maxOptSettings: Partial<VideoGraphicsSettings> = {
      ultraOptimization: false,
      maxOptimization: true,
      renderQuality: 'max_performance',
      resolutionPreset: '540p',
      resolutionScale: 0.6,
      customWidth: 960,
      customHeight: 540,
      particlesQuality: 'off',
      disableCanvasShadows: true,
      simplifiedBackground: true,
      godRays: false,
      vignette: false,
      screenShake: 0,
      hitstopStrength: 'off',
      flashEffects: 'off',
      customCursorTrail: false,
      atmosphereFilter: 'off',
      imageSmoothing: true,
      vsync: true,
      targetFps: 60
    };
    this.updateVideoGraphics(maxOptSettings);
    return { ...this.load().videoGraphics, ...maxOptSettings };
  },

  applyUltraOptimization(): VideoGraphicsSettings {
    const ultraOptSettings: Partial<VideoGraphicsSettings> = {
      ultraOptimization: true,
      maxOptimization: true,
      renderQuality: 'ultra_optimization',
      resolutionPreset: 'custom',
      resolutionScale: 0.4,
      customWidth: 640,
      customHeight: 360,
      particlesQuality: 'off',
      disableCanvasShadows: true,
      simplifiedBackground: true,
      godRays: false,
      vignette: false,
      screenShake: 0,
      hitstopStrength: 'off',
      flashEffects: 'off',
      customCursorTrail: false,
      atmosphereFilter: 'off',
      imageSmoothing: false,
      vsync: true,
      targetFps: 60,
      damageNumbers: true
    };
    this.updateVideoGraphics(ultraOptSettings);
    return { ...this.load().videoGraphics, ...ultraOptSettings };
  }
};

if (typeof window !== 'undefined') {
  window.addEventListener('account-changed', () => SettingsManager.reload());
}
