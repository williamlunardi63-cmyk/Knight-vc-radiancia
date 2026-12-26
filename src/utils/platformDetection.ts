import { SettingsManager } from '../game/settings';

export type PlatformEnvironment = 'nativefier' | 'electron' | 'desktop_standalone' | 'web_browser';

export interface DesktopResolutionData {
  screenWidth: number;
  screenHeight: number;
  availWidth: number;
  availHeight: number;
  windowWidth: number;
  windowHeight: number;
  dpr: number;
  aspectRatio: string;
  aspectRatioValue: number;
  recommendedPreset: '4k' | '1440p' | '1080p' | '900p' | '720p' | '540p';
  recommendedScale: number;
  recommendedDisplayMode: 'fit' | 'fill' | 'stretch';
  registeredAt: string;
}

export interface PlatformDetection {
  isDesktop: boolean;
  isNativefier: boolean;
  isBrowser: boolean;
  environment: PlatformEnvironment;
  displayName: string;
  os: string;
  resolution: DesktopResolutionData;
}

const STORAGE_KEY_DESKTOP_RESOLUTION = 'knight_desktop_registered_resolution';
const STORAGE_KEY_FORCE_PLATFORM = 'knight_force_platform';

/**
 * Calcula a razão de proporção aproximada simplificada (ex: 16:9, 16:10, 21:9, 4:3)
 */
function calculateAspectRatio(w: number, h: number): { label: string; ratio: number } {
  if (!w || !h) return { label: '16:9', ratio: 16 / 9 };
  const ratio = w / h;
  
  if (Math.abs(ratio - 16 / 9) < 0.05) return { label: '16:9', ratio };
  if (Math.abs(ratio - 16 / 10) < 0.05) return { label: '16:10', ratio };
  if (Math.abs(ratio - 21 / 9) < 0.1) return { label: '21:9 UltraWide', ratio };
  if (Math.abs(ratio - 32 / 9) < 0.15) return { label: '32:9 Super UltraWide', ratio };
  if (Math.abs(ratio - 4 / 3) < 0.05) return { label: '4:3', ratio };
  
  return { label: `${ratio.toFixed(2)}:1`, ratio };
}

/**
 * Detecta o sistema operacional com base no User Agent e navigator
 */
export function detectOperatingSystem(): string {
  if (typeof window === 'undefined') return 'Desconhecido';
  const ua = navigator.userAgent || '';
  const platform = (navigator as any).userAgentData?.platform || navigator.platform || '';

  if (/win/i.test(platform) || /windows/i.test(ua)) return 'Windows';
  if (/mac/i.test(platform) || /macintosh|mac os x/i.test(ua)) return 'macOS';
  if (/linux/i.test(platform) || /linux/i.test(ua)) return 'Linux';
  if (/android/i.test(ua)) return 'Android';
  if (/iphone|ipad|ipod/i.test(ua)) return 'iOS';
  return 'Desktop / Web';
}

/**
 * Identifica se a execução é no Nativefier, Electron, App Desktop Standalone ou Navegador Web
 */
export function detectPlatform(): PlatformDetection {
  if (typeof window === 'undefined') {
    return {
      isDesktop: false,
      isNativefier: false,
      isBrowser: true,
      environment: 'web_browser',
      displayName: 'Navegador Web',
      os: 'Desconhecido',
      resolution: getFallbackResolution()
    };
  }

  const ua = navigator.userAgent || '';
  const os = detectOperatingSystem();
  
  // 1. Suporte a simulação/forçar para testes ou preferência do usuário
  let forcedPlatform: string | null = null;
  try {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('nativefier')) forcedPlatform = 'nativefier';
    else if (urlParams.has('desktop')) forcedPlatform = 'desktop';
    else if (urlParams.has('browser')) forcedPlatform = 'browser';
    
    if (!forcedPlatform) {
      forcedPlatform = localStorage.getItem(STORAGE_KEY_FORCE_PLATFORM);
    }
  } catch (e) {}

  // 2. Detecção de Nativefier específica
  const hasNativefierUA = /nativefier/i.test(ua);
  const hasNativefierGlobal = (window as any).isNativefier === true || (window as any).__NATIVEFIER__ !== undefined;
  const isNativefier = forcedPlatform === 'nativefier' || hasNativefierUA || hasNativefierGlobal;

  // 3. Detecção de Electron (Base de Nativefier e Apps Desktop)
  const hasElectronUA = /electron/i.test(ua);
  const hasElectronBridge = window.desktopAPI?.isElectron === true;
  const hasElectronProcess = (window as any).process?.versions?.electron !== undefined || (window as any).process?.type !== undefined;
  const isElectron = forcedPlatform === 'electron' || hasElectronBridge || hasElectronUA || hasElectronProcess;

  // 4. Detecção de modo Standalone / Desktop App (PWA instalado no Windows/Mac/Linux ou janela dedicada)
  const isStandalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
  const isNavigatorStandalone = (navigator as any).standalone === true;
  const isDesktopOS = os === 'Windows' || os === 'macOS' || os === 'Linux';
  const isDesktopStandalone = (isStandalone || isNavigatorStandalone) && isDesktopOS;

  let environment: PlatformEnvironment = 'web_browser';
  let isDesktop = false;
  let displayName = 'Navegador Web (Site)';

  if (forcedPlatform === 'browser') {
    environment = 'web_browser';
    isDesktop = false;
    displayName = 'Navegador Web (Site)';
  } else if (isNativefier) {
    environment = 'nativefier';
    isDesktop = true;
    displayName = 'Nativefier (Desktop App)';
  } else if (isElectron) {
    environment = 'electron';
    isDesktop = true;
    displayName = 'Electron Desktop';
  } else if (isDesktopStandalone || forcedPlatform === 'desktop') {
    environment = 'desktop_standalone';
    isDesktop = true;
    displayName = 'Aplicativo Desktop (Standalone)';
  }

  const resolution = detectCurrentResolution();

  return {
    isDesktop,
    isNativefier,
    isBrowser: !isDesktop,
    environment,
    displayName,
    os,
    resolution
  };
}

/**
 * Mede com precisão a resolução atual da tela, do monitor e da janela
 */
export function detectCurrentResolution(): DesktopResolutionData {
  if (typeof window === 'undefined') return getFallbackResolution();

  const screenWidth = window.screen?.width || window.innerWidth || 1920;
  const screenHeight = window.screen?.height || window.innerHeight || 1080;
  const availWidth = window.screen?.availWidth || screenWidth;
  const availHeight = window.screen?.availHeight || screenHeight;
  const windowWidth = window.innerWidth || screenWidth;
  const windowHeight = window.innerHeight || screenHeight;
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);

  const { label: aspectRatio, ratio: aspectRatioValue } = calculateAspectRatio(screenWidth, screenHeight);

  // Calcula a resolução física real aproximada do monitor
  const physicalWidth = Math.round(screenWidth * (dpr >= 1.25 ? dpr : 1));
  const physicalHeight = Math.round(screenHeight * (dpr >= 1.25 ? dpr : 1));

  // Determinação da melhor escala e preset de renderização para enquadramento nítido
  let recommendedPreset: DesktopResolutionData['recommendedPreset'] = '1080p';
  let recommendedScale = 1.0;

  if (physicalWidth >= 3400 || physicalHeight >= 1900 || screenWidth >= 3400) {
    recommendedPreset = '4k';
    recommendedScale = 2.0;
  } else if (physicalWidth >= 2300 || physicalHeight >= 1300 || screenWidth >= 2300) {
    recommendedPreset = '1440p';
    recommendedScale = 1.5;
  } else if (screenWidth >= 1700 || screenHeight >= 950) {
    recommendedPreset = '1080p';
    recommendedScale = 1.0;
  } else if (screenWidth >= 1400 || screenHeight >= 800) {
    recommendedPreset = '900p';
    recommendedScale = 0.9;
  } else {
    recommendedPreset = '720p';
    recommendedScale = 0.8;
  }

  // Se a proporção for 16:9 tradicional (1.777), o modo 'fit' preenche 100% sem nenhuma distorção.
  // Se for ultra-wide ou 16:10, 'fit' preserva o campo visual correto das arenas de boss.
  const recommendedDisplayMode: DesktopResolutionData['recommendedDisplayMode'] = 'fit';

  return {
    screenWidth,
    screenHeight,
    availWidth,
    availHeight,
    windowWidth,
    windowHeight,
    dpr,
    aspectRatio,
    aspectRatioValue,
    recommendedPreset,
    recommendedScale,
    recommendedDisplayMode,
    registeredAt: new Date().toISOString()
  };
}

function getFallbackResolution(): DesktopResolutionData {
  return {
    screenWidth: 1920,
    screenHeight: 1080,
    availWidth: 1920,
    availHeight: 1080,
    windowWidth: 1920,
    windowHeight: 1080,
    dpr: 1,
    aspectRatio: '16:9',
    aspectRatioValue: 16 / 9,
    recommendedPreset: '1080p',
    recommendedScale: 1.0,
    recommendedDisplayMode: 'fit',
    registeredAt: new Date().toISOString()
  };
}

/**
 * Salva a resolução detectada no registro persistente do Desktop
 */
export function registerDesktopResolution(data: DesktopResolutionData) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_DESKTOP_RESOLUTION, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent('desktop-resolution-registered', { detail: data }));
  } catch (e) {
    console.warn('Não foi possível registrar a resolução do desktop no localStorage:', e);
  }
}

/**
 * Retorna a última resolução registrada do Desktop
 */
export function getRegisteredDesktopResolution(): DesktopResolutionData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DESKTOP_RESOLUTION);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

/**
 * Registra a resolução que a pessoa usa e aplica automaticamente ao jogo
 * para enquadrar perfeitamente com a tela no Desktop / Nativefier
 */
export function registerAndApplyDesktopFraming(forceAlways = false): {
  applied: boolean;
  platform: PlatformDetection;
} {
  const platform = detectPlatform();

  // Só aplica automaticamente se for Desktop/Nativefier OU se solicitado explicitamente
  if (!platform.isDesktop && !forceAlways) {
    return { applied: false, platform };
  }

  const res = platform.resolution;

  // 1. Salvar no registro local
  registerDesktopResolution(res);

  // 2. Aplicar configurações gráficas e de enquadramento ao jogo
  try {
    SettingsManager.updateVideoGraphics({
      resolutionPreset: res.recommendedPreset,
      resolutionScale: res.recommendedScale,
      customWidth: res.screenWidth,
      customHeight: res.screenHeight,
      displayMode: res.recommendedDisplayMode,
    });

    // 3. Notificar a aplicação de que o enquadramento de tela do Desktop foi ativado
    window.dispatchEvent(
      new CustomEvent('desktop-framing-applied', {
        detail: {
          platform,
          resolution: res
        }
      })
    );
  } catch (err) {
    console.error('Erro ao aplicar enquadramento de tela do Desktop:', err);
  }

  return { applied: true, platform };
}

/**
 * Permite alternar o modo de teste (forçar Desktop / Nativefier / Browser)
 */
export function setForcePlatformMode(mode: 'nativefier' | 'desktop' | 'browser' | null) {
  if (typeof window === 'undefined') return;
  if (mode === null) {
    localStorage.removeItem(STORAGE_KEY_FORCE_PLATFORM);
  } else {
    localStorage.setItem(STORAGE_KEY_FORCE_PLATFORM, mode);
  }
  window.dispatchEvent(new CustomEvent('platform-changed'));
}
