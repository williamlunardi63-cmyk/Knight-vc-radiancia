import { SettingsManager, VideoGraphicsSettings } from '../game/settings';
import { AccountManager } from '../game/pantheon/AccountManager';
import { setGraphicsCacheLimit } from '../game/graphics/GlowCache';

export type InternalHardwareTier =
  | 'very_low'
  | 'low'
  | 'medium'
  | 'high'
  | 'very_high';

export interface HardwareReport {
  /** Internal classification used by the app only (never shown directly as a harsh label). */
  tier: InternalHardwareTier;
  score: number;
  cpuCores: number;
  cpuSpeedMhz: number;
  totalRamGb: number;
  freeRamGb: number;
  gpuName: string;
  gpuClass: 'software' | 'integrated_low' | 'integrated_modern' | 'dedicated_mid' | 'dedicated_high';
  screenWidth: number;
  screenHeight: number;
  workAreaWidth: number;
  workAreaHeight: number;
  scaleFactor: number;
  aspectRatioLabel: string;
  aspectRatio: number;
  refreshRateHz: number;
  recommendedWidth: number;
  recommendedHeight: number;
  recommendedScale: number;
  recommendedFps: number;
  recommendedZoom: number;
  resourceBudget: {
    cpuPercent: number;
    gpuPercent: number;
    ramMb: number;
    maxParticles: number;
    maxCacheEntries: number;
  };
  signature: string;
  analyzedAt: number;
  isElectronNative: boolean;
}

const STORAGE_HW_REPORT = 'vazio_e_luz_hw_report';
const STORAGE_HW_SIGNATURE = 'vazio_e_luz_hw_signature';

let cachedReport: HardwareReport | null = null;
const reportListeners = new Set<(report: HardwareReport) => void>();

export function subscribeHardwareReport(listener: (report: HardwareReport) => void): () => void {
  reportListeners.add(listener);
  return () => {
    reportListeners.delete(listener);
  };
}

export function getCachedHardwareReport(): HardwareReport | null {
  if (cachedReport) return cachedReport;
  try {
    const raw = localStorage.getItem(STORAGE_HW_REPORT);
    if (raw) {
      cachedReport = JSON.parse(raw) as HardwareReport;
      return cachedReport;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function snapRefreshRate(hz: number): number {
  const standards = [60, 75, 90, 100, 120, 144, 165, 240];
  if (!Number.isFinite(hz) || hz < 45) return 60;
  let closest = 60;
  let minDiff = Infinity;
  for (const s of standards) {
    const diff = Math.abs(hz - s);
    if (diff < minDiff) {
      minDiff = diff;
      closest = s;
    }
  }
  return closest;
}

function detectGpuInfo(): { name: string; gpuClass: HardwareReport['gpuClass'] } {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);

    if (!gl) {
      return { name: 'Software / 2D', gpuClass: 'software' };
    }

    let renderer = '';
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      renderer = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
    }
    if (!renderer) {
      renderer = String(gl.getParameter(gl.RENDERER) || 'GPU Padrão');
    }

    // Release temporary WebGL context immediately to save VRAM
    const lose = gl.getExtension('WEBGL_lose_context');
    lose?.loseContext();

    const lower = renderer.toLowerCase();
    if (/swiftshader|llvmpipe|software|microsoft basic render/i.test(lower)) {
      return { name: renderer, gpuClass: 'software' };
    }
    if (/rtx\s*(20|30|40|50)|rx\s*(6[6-9]|7[6-9]|90)|radeon pro w|gtx\s*(10[78]|1660|980)|arc\s*a(7|5)/i.test(lower)) {
      return { name: renderer, gpuClass: 'dedicated_high' };
    }
    if (/nvidia|geforce|gtx|rx\s*\d{3,4}|radeon\s*(r9|rx)|arc\s*a3/i.test(lower)) {
      return { name: renderer, gpuClass: 'dedicated_mid' };
    }
    if (/iris|xe\b|vega\s*[6-9]|radeon\s*(680|780|760|660)|apple m\d|uhd\s*7/i.test(lower)) {
      return { name: renderer, gpuClass: 'integrated_modern' };
    }
    if (/intel|hd graphics|uhd|radeon|adreno|mali/i.test(lower)) {
      return { name: renderer, gpuClass: 'integrated_low' };
    }
    return { name: renderer, gpuClass: 'integrated_modern' };
  } catch {
    return { name: 'GPU Padrão', gpuClass: 'integrated_low' };
  }
}

function formatAspectRatio(w: number, h: number): { label: string; ratio: number } {
  const ratio = w / Math.max(1, h);
  if (Math.abs(ratio - 16 / 9) < 0.06) return { label: '16:9', ratio };
  if (Math.abs(ratio - 16 / 10) < 0.06) return { label: '16:10', ratio };
  if (Math.abs(ratio - 21 / 9) < 0.12) return { label: '21:9', ratio };
  if (Math.abs(ratio - 4 / 3) < 0.06) return { label: '4:3', ratio };
  if (Math.abs(ratio - 5 / 4) < 0.06) return { label: '5:4', ratio };
  return { label: `${ratio.toFixed(2)}:1`, ratio };
}

/**
 * Estimates display refresh rate via requestAnimationFrame cadence when OS IPC isn't available.
 */
function probeRefreshRateHz(maxDurationMs = 340): Promise<number> {
  if (typeof window === 'undefined' || !window.requestAnimationFrame) {
    return Promise.resolve(60);
  }
  return new Promise((resolve) => {
    const timestamps: number[] = [];
    const start = performance.now();

    const step = (now: number) => {
      timestamps.push(now);
      if (timestamps.length >= 20 || now - start >= maxDurationMs) {
        if (timestamps.length < 5) {
          resolve(60);
          return;
        }
        const deltas: number[] = [];
        for (let i = 1; i < timestamps.length; i++) {
          const d = timestamps[i] - timestamps[i - 1];
          if (d >= 3 && d <= 45) deltas.push(d);
        }
        if (deltas.length < 3) {
          resolve(60);
          return;
        }
        deltas.sort((a, b) => a - b);
        const median = deltas[Math.floor(deltas.length / 2)];
        resolve(snapRefreshRate(1000 / median));
        return;
      }
      requestAnimationFrame(step);
    };

    requestAnimationFrame(step);
  });
}

/**
 * Calculates a pleasant UI zoom so small PC screens never look cramped or stuck together.
 */
export function computeOptimalUiZoom(workAreaW: number, workAreaH: number): number {
  if (workAreaW <= 960 || workAreaH <= 580) return 0.70;
  if (workAreaW <= 1080 || workAreaH <= 640) return 0.74;
  if (workAreaW <= 1280 || workAreaH <= 720) return 0.80;
  if (workAreaW <= 1366 || workAreaH <= 768) return 0.84;
  if (workAreaW <= 1536 || workAreaH <= 864) return 0.90;
  if (workAreaW <= 1680 || workAreaH <= 960) return 0.95;
  return 1.0;
}

/**
 * Applies UI zoom cleanly: native Chromium zoomFactor inside Electron, CSS zoom fallback on Web.
 */
export function applyUiZoom(factor: number): number {
  const clamped = Math.max(0.6, Math.min(1.25, Math.round(factor * 100) / 100));
  try {
    const rootEl = document.getElementById('root');
    if (rootEl && (rootEl.style as any).zoom) {
      (rootEl.style as any).zoom = '';
    }
    if (window.desktopAPI?.isElectron && window.desktopAPI?.setZoomFactor) {
      window.desktopAPI.setZoomFactor(clamped).catch(() => {});
    }
  } catch {
    // ignore zoom failures
  }
  return clamped;
}

function classifyHardware(
  cpuCores: number,
  totalRamGb: number,
  gpuClass: HardwareReport['gpuClass'],
  cpuSpeedMhz: number
): { tier: InternalHardwareTier; score: number } {
  let score = 0;

  // CPU contribution (0 - 30)
  if (cpuCores >= 12) score += 28;
  else if (cpuCores >= 8) score += 24;
  else if (cpuCores >= 6) score += 19;
  else if (cpuCores >= 4) score += 13;
  else if (cpuCores >= 2) score += 7;
  else score += 2;
  if (cpuSpeedMhz >= 3200) score += 2;

  // RAM contribution (0 - 28)
  if (totalRamGb >= 24) score += 28;
  else if (totalRamGb >= 15) score += 24;
  else if (totalRamGb >= 11) score += 18;
  else if (totalRamGb >= 7) score += 13;
  else if (totalRamGb >= 3.5) score += 7;
  else score += 2;

  // GPU contribution (0 - 42)
  switch (gpuClass) {
    case 'dedicated_high':
      score += 42;
      break;
    case 'dedicated_mid':
      score += 32;
      break;
    case 'integrated_modern':
      score += 21;
      break;
    case 'integrated_low':
      score += 11;
      break;
    case 'software':
    default:
      score += 2;
      break;
  }

  score = Math.max(0, Math.min(100, score));

  let tier: InternalHardwareTier = 'medium';
  if (score < 24) tier = 'very_low';
  else if (score < 42) tier = 'low';
  else if (score < 62) tier = 'medium';
  else if (score < 82) tier = 'high';
  else tier = 'very_high';

  return { tier, score };
}

function buildResourceBudget(
  tier: InternalHardwareTier,
  totalRamGb: number,
  freeRamGb: number,
  monitorHz: number
): HardwareReport['resourceBudget'] & { targetFps: number; targetHeight: number } {
  const safeFreeMb = Math.max(256, Math.round(freeRamGb * 1024));
  const totalMb = Math.max(1024, Math.round(totalRamGb * 1024));

  switch (tier) {
    case 'very_low':
      return {
        cpuPercent: 55,
        gpuPercent: 50,
        ramMb: Math.min(Math.round(totalMb * 0.14), Math.round(safeFreeMb * 0.35), 320),
        maxParticles: 0,
        maxCacheEntries: 16,
        targetFps: Math.min(monitorHz, 60),
        targetHeight: 360,
      };
    case 'low':
      return {
        cpuPercent: 62,
        gpuPercent: 58,
        ramMb: Math.min(Math.round(totalMb * 0.16), Math.round(safeFreeMb * 0.40), 480),
        maxParticles: 32,
        maxCacheEntries: 28,
        targetFps: Math.min(monitorHz, 75),
        targetHeight: 540,
      };
    case 'medium':
      return {
        cpuPercent: 70,
        gpuPercent: 68,
        ramMb: Math.min(Math.round(totalMb * 0.18), Math.round(safeFreeMb * 0.45), 768),
        maxParticles: 70,
        maxCacheEntries: 48,
        targetFps: Math.min(monitorHz, 90),
        targetHeight: 720,
      };
    case 'high':
      return {
        cpuPercent: 78,
        gpuPercent: 78,
        ramMb: Math.min(Math.round(totalMb * 0.20), Math.round(safeFreeMb * 0.50), 1024),
        maxParticles: 115,
        maxCacheEntries: 64,
        targetFps: Math.min(monitorHz, 144),
        targetHeight: 900,
      };
    case 'very_high':
    default:
      return {
        cpuPercent: 85,
        gpuPercent: 85,
        ramMb: Math.min(Math.round(totalMb * 0.22), Math.round(safeFreeMb * 0.55), 1536),
        maxParticles: 160,
        maxCacheEntries: 96,
        targetFps: Math.min(monitorHz, 240),
        targetHeight: 1080,
      };
  }
}

export async function analyzeHardwareAndDisplay(): Promise<HardwareReport> {
  const desktopHw = window.desktopAPI?.getHardwareInfo
    ? await window.desktopAPI.getHardwareInfo().catch(() => null)
    : null;

  const isElectronNative = Boolean(desktopHw);
  const cpuCores = desktopHw?.cpuCores ?? (navigator.hardwareConcurrency || 4);
  const cpuSpeedMhz = desktopHw?.cpuSpeedMhz ?? 0;
  const navMem = (navigator as any).deviceMemory;
  const totalRamGb = desktopHw?.totalRamGb ?? (typeof navMem === 'number' ? navMem : 8);
  const freeRamGb = desktopHw?.freeRamGb ?? Math.round(totalRamGb * 0.45 * 10) / 10;

  const screenWidth = desktopHw?.display?.width ?? window.screen.width ?? 1280;
  const screenHeight = desktopHw?.display?.height ?? window.screen.height ?? 720;
  const workAreaWidth = desktopHw?.display?.workAreaWidth ?? window.screen.availWidth ?? window.innerWidth ?? screenWidth;
  const workAreaHeight = desktopHw?.display?.workAreaHeight ?? window.screen.availHeight ?? window.innerHeight ?? screenHeight;
  const scaleFactor = desktopHw?.display?.scaleFactor ?? (window.devicePixelRatio || 1);

  const rawOsHz = desktopHw?.display?.refreshRate;
  const refreshRateHz =
    typeof rawOsHz === 'number' && rawOsHz >= 45
      ? snapRefreshRate(rawOsHz)
      : await probeRefreshRateHz();

  const { name: gpuName, gpuClass } = detectGpuInfo();
  const { label: aspectRatioLabel, ratio: aspectRatio } = formatAspectRatio(screenWidth, screenHeight);
  const { tier, score } = classifyHardware(cpuCores, totalRamGb, gpuClass, cpuSpeedMhz);
  const budget = buildResourceBudget(tier, totalRamGb, freeRamGb, refreshRateHz);

  // Pick optimal internal render resolution keeping the monitor's natural aspect ratio
  const maxNativeH = Math.min(screenHeight, budget.targetHeight);
  const recommendedHeight = Math.max(360, Math.round(maxNativeH / 2) * 2);
  const recommendedWidth = Math.max(
    640,
    Math.round((recommendedHeight * Math.max(1.25, Math.min(2.4, aspectRatio))) / 2) * 2
  );
  const recommendedScale = Math.round((recommendedWidth / 1600) * 100) / 100;
  const recommendedZoom = computeOptimalUiZoom(workAreaWidth, workAreaHeight);

  const signature = [
    cpuCores,
    Math.round(totalRamGb),
    gpuClass,
    `${screenWidth}x${screenHeight}`,
    `${workAreaWidth}x${workAreaHeight}`,
    refreshRateHz,
    scaleFactor,
  ].join('|');

  const report: HardwareReport = {
    tier,
    score,
    cpuCores,
    cpuSpeedMhz,
    totalRamGb,
    freeRamGb,
    gpuName,
    gpuClass,
    screenWidth,
    screenHeight,
    workAreaWidth,
    workAreaHeight,
    scaleFactor,
    aspectRatioLabel,
    aspectRatio,
    refreshRateHz,
    recommendedWidth,
    recommendedHeight,
    recommendedScale,
    recommendedFps: budget.targetFps,
    recommendedZoom,
    resourceBudget: {
      cpuPercent: budget.cpuPercent,
      gpuPercent: budget.gpuPercent,
      ramMb: budget.ramMb,
      maxParticles: budget.maxParticles,
      maxCacheEntries: budget.maxCacheEntries,
    },
    signature,
    analyzedAt: Date.now(),
    isElectronNative,
  };

  cachedReport = report;
  try {
    localStorage.setItem(STORAGE_HW_REPORT, JSON.stringify(report));
  } catch {
    // ignore storage errors
  }
  reportListeners.forEach((fn) => {
    try {
      fn(report);
    } catch {
      // ignore listener error
    }
  });
  return report;
}

export function buildSettingsForReport(report: HardwareReport): Partial<VideoGraphicsSettings> {
  const { tier, recommendedWidth, recommendedHeight, recommendedScale, recommendedFps, recommendedZoom, resourceBudget } = report;

  const base: Partial<VideoGraphicsSettings> = {
    autoOptimize: true,
    resolutionPreset: 'custom',
    customWidth: recommendedWidth,
    customHeight: recommendedHeight,
    resolutionScale: recommendedScale,
    displayMode: Math.abs(report.aspectRatio - 16 / 9) < 0.08 ? 'fit' : 'fill',
    targetFps: recommendedFps,
    vsync: true,
    uiZoom: recommendedZoom,
    uiZoomMode: 'auto',
    maxParticlesBudget: resourceBudget.maxParticles,
    maxCacheEntriesBudget: resourceBudget.maxCacheEntries,
    ramBudgetMb: resourceBudget.ramMb,
  };

  switch (tier) {
    case 'very_low':
      return {
        ...base,
        renderQuality: 'ultra_optimization',
        ultraOptimization: true,
        maxOptimization: true,
        disableCanvasShadows: true,
        simplifiedBackground: true,
        particlesQuality: 'off',
        godRays: false,
        vignette: false,
        screenShake: 0,
        hitstopStrength: 'off',
        flashEffects: 'off',
        customCursorTrail: false,
        atmosphereFilter: 'off',
        imageSmoothing: false,
      };
    case 'low':
      return {
        ...base,
        renderQuality: 'max_performance',
        ultraOptimization: false,
        maxOptimization: true,
        disableCanvasShadows: true,
        simplifiedBackground: true,
        particlesQuality: 'low',
        godRays: false,
        vignette: false,
        screenShake: 0.35,
        hitstopStrength: 'reduced',
        flashEffects: 'soft',
        customCursorTrail: false,
        atmosphereFilter: 'off',
        imageSmoothing: true,
      };
    case 'medium':
      return {
        ...base,
        renderQuality: 'medium',
        ultraOptimization: false,
        maxOptimization: false,
        disableCanvasShadows: true,
        simplifiedBackground: false,
        particlesQuality: 'medium',
        godRays: false,
        vignette: true,
        screenShake: 0.75,
        hitstopStrength: 'normal',
        flashEffects: 'soft',
        customCursorTrail: true,
        atmosphereFilter: 'classic',
        imageSmoothing: true,
      };
    case 'high':
      return {
        ...base,
        renderQuality: 'high',
        ultraOptimization: false,
        maxOptimization: false,
        disableCanvasShadows: false,
        simplifiedBackground: false,
        particlesQuality: 'high',
        godRays: true,
        vignette: true,
        screenShake: 1.0,
        hitstopStrength: 'normal',
        flashEffects: 'normal',
        customCursorTrail: true,
        atmosphereFilter: 'classic',
        imageSmoothing: true,
      };
    case 'very_high':
    default:
      return {
        ...base,
        renderQuality: 'ultra',
        ultraOptimization: false,
        maxOptimization: false,
        disableCanvasShadows: false,
        simplifiedBackground: false,
        particlesQuality: 'high',
        godRays: true,
        vignette: true,
        screenShake: 1.0,
        hitstopStrength: 'normal',
        flashEffects: 'normal',
        customCursorTrail: true,
        atmosphereFilter: 'classic',
        imageSmoothing: true,
      };
  }
}

export function applyHardwareReport(report: HardwareReport, forceOverwrite = true): VideoGraphicsSettings {
  const current = SettingsManager.load().videoGraphics;
  const patch = buildSettingsForReport(report);

  // Respect manual zoom preference unless forceOverwrite is requested
  if (!forceOverwrite && current.uiZoomMode === 'manual' && typeof current.uiZoom === 'number') {
    patch.uiZoom = current.uiZoom;
    patch.uiZoomMode = 'manual';
  }

  setGraphicsCacheLimit(report.resourceBudget.maxCacheEntries);
  SettingsManager.updateVideoGraphics(patch);
  applyUiZoom(patch.uiZoom ?? report.recommendedZoom);

  try {
    localStorage.setItem(STORAGE_HW_SIGNATURE, report.signature);
  } catch {
    // ignore
  }

  return SettingsManager.load().videoGraphics;
}

/**
 * Runs on app startup ONLY inside the native Windows Electron (.exe) app.
 * Web previews never run hardware probes or apply CSS zoom so layout & FPS remain untouched.
 */
export async function initSmartHardwareCalibration(): Promise<HardwareReport | null> {
  // Always remove any leftover CSS zoom that could distort the web preview layout
  try {
    const rootEl = document.getElementById('root');
    if (rootEl && (rootEl.style as any).zoom) {
      (rootEl.style as any).zoom = '';
    }
    if ((document.documentElement.style as any).zoom) {
      (document.documentElement.style as any).zoom = '';
    }
    if (document.body && (document.body.style as any).zoom) {
      (document.body.style as any).zoom = '';
    }
    document.documentElement.style.removeProperty('--app-ui-zoom');
  } catch {
    // ignore
  }

  if (!window.desktopAPI?.isElectron) {
    // Ensure web preview always gets the full default offscreen cache size (never stuck at 16)
    setGraphicsCacheLimit(64);

    // Clean up any report & overwritten settings accidentally saved in a web preview session
    try {
      let hadWebReport = false;
      const raw = localStorage.getItem(STORAGE_HW_REPORT);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<HardwareReport>;
        if (!parsed.isElectronNative) {
          hadWebReport = true;
          localStorage.removeItem(STORAGE_HW_REPORT);
          localStorage.removeItem(STORAGE_HW_SIGNATURE);
        }
      }

      const currentSettings = SettingsManager.load();
      const rawSettings = localStorage.getItem('vazio_e_luz_settings');
      const rawLocalVg = rawSettings ? JSON.parse(rawSettings)?.videoGraphics : null;
      const rawAccountVg = AccountManager.getCurrentAccount()?.settings?.videoGraphics || null;
      const vg = rawAccountVg || rawLocalVg || currentSettings.videoGraphics;
      const wasStampedByAdvisor =
        vg &&
        (vg.maxParticlesBudget !== undefined ||
          vg.maxCacheEntriesBudget !== undefined ||
          vg.ramBudgetMb !== undefined ||
          (hadWebReport && vg.resolutionPreset === 'custom' && vg.uiZoomMode === 'auto'));

      if (wasStampedByAdvisor) {
        const keepOpt = Boolean(vg.ultraOptimization || vg.maxOptimization);
        const cleanedVg: VideoGraphicsSettings = {
          ...currentSettings.videoGraphics,
          ...vg,
          autoOptimize: false,
          uiZoom: 1.0,
          uiZoomMode: 'auto',
        };
        delete cleanedVg.maxParticlesBudget;
        delete cleanedVg.maxCacheEntriesBudget;
        delete cleanedVg.ramBudgetMb;

        if (!keepOpt) {
          // Restore smooth, balanced web preview settings instead of advisor-guessed heavy 1080p/144Hz/ultra
          cleanedVg.resolutionPreset = '720p';
          cleanedVg.resolutionScale = 0.8;
          cleanedVg.customWidth = 1280;
          cleanedVg.customHeight = 720;
          cleanedVg.targetFps = 60;
          cleanedVg.vsync = true;
          cleanedVg.displayMode = 'fit';
          cleanedVg.renderQuality = 'medium';
          cleanedVg.particlesQuality = 'medium';
          cleanedVg.disableCanvasShadows = true;
          cleanedVg.simplifiedBackground = false;
          cleanedVg.godRays = false;
          cleanedVg.vignette = true;
          cleanedVg.customCursorTrail = true;
          cleanedVg.imageSmoothing = true;
        }

        SettingsManager.save({
          ...currentSettings,
          videoGraphics: cleanedVg,
        });
      }
    } catch {
      // ignore storage cleanup errors
    }
    return null;
  }

  const settings = SettingsManager.load().videoGraphics;
  const report = await analyzeHardwareAndDisplay();

  // Always enforce cache limit from hardware budget
  setGraphicsCacheLimit(settings.maxCacheEntriesBudget ?? report.resourceBudget.maxCacheEntries);

  let prevSig: string | null = null;
  try {
    prevSig = localStorage.getItem(STORAGE_HW_SIGNATURE);
  } catch {
    prevSig = null;
  }

  const isFirstRun = !prevSig;
  const hardwareChanged = Boolean(prevSig && prevSig !== report.signature);
  const autoEnabled = settings.autoOptimize !== false;

  if (isFirstRun || (hardwareChanged && autoEnabled)) {
    applyHardwareReport(report, isFirstRun);
  } else {
    // Re-apply saved native Electron zoom cleanly on startup
    const zoomToApply =
      settings.uiZoomMode === 'manual' && typeof settings.uiZoom === 'number'
        ? settings.uiZoom
        : report.recommendedZoom;
    applyUiZoom(zoomToApply);
  }

  return report;
}
