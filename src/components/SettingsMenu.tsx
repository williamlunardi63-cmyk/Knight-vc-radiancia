import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  SettingsManager,
  AudioSettings,
  VideoGraphicsSettings,
  KnightSkinMode,
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_VIDEO_GRAPHICS_SETTINGS
} from '../game/settings';
import { AudioManager } from '../audio/AudioManager';
import { Achievements } from '../game/achievements/AchievementManager';
import {
  Volume2,
  VolumeX,
  Music,
  Sparkles,
  Monitor,
  Sliders,
  Eye,
  RotateCcw,
  X,
  Check,
  Play,
  Activity,
  Sun,
  Compass,
  Zap,
  Gauge,
  Tv,
  Layers,
  Flame,
  Maximize2,
  Laptop,
  Globe,
  RefreshCw,
  CheckCircle2,
  Maximize,
  Scale,
  Download,
  Keyboard
} from 'lucide-react';
import { downloadGamePackage } from '../utils/gameDownloader';
import {
  detectPlatform,
  registerAndApplyDesktopFraming,
  setForcePlatformMode,
  PlatformDetection
} from '../utils/platformDetection';
import {
  analyzeHardwareAndDisplay,
  applyHardwareReport,
  applyUiZoom,
  getCachedHardwareReport,
  subscribeHardwareReport,
  computeOptimalUiZoom,
  HardwareReport
} from '../utils/hardwareAdvisor';

interface SettingsMenuProps {
  onClose: () => void;
}

type TabType = 'optimization' | 'audio' | 'graphics' | 'interface';

export function SettingsMenu({ onClose }: SettingsMenuProps) {
  const [activeTab, setActiveTab] = useState<TabType>('optimization');
  const [audio, setAudio] = useState<AudioSettings>(DEFAULT_AUDIO_SETTINGS);
  const [graphics, setGraphics] = useState<VideoGraphicsSettings>(DEFAULT_VIDEO_GRAPHICS_SETTINGS);
  const [saveToast, setSaveToast] = useState(false);
  const [platformInfo, setPlatformInfo] = useState<PlatformDetection>(() => detectPlatform());
  const [isFramingSuccess, setIsFramingSuccess] = useState(false);
  const [customWInput, setCustomWInput] = useState<string>('1600');
  const [customHInput, setCustomHInput] = useState<string>('900');
  const [resolutionFeedback, setResolutionFeedback] = useState<string | null>(null);
  const [hwReport, setHwReport] = useState<HardwareReport | null>(() => getCachedHardwareReport());
  const [isAnalyzingHw, setIsAnalyzingHw] = useState(false);

  useEffect(() => {
    const loaded = SettingsManager.load();
    setAudio(loaded.audio);
    setGraphics(loaded.videoGraphics);
    if (loaded.videoGraphics?.customWidth) {
      setCustomWInput(String(loaded.videoGraphics.customWidth));
    }
    if (loaded.videoGraphics?.customHeight) {
      setCustomHInput(String(loaded.videoGraphics.customHeight));
    }

    const handlePlatformChange = () => {
      setPlatformInfo(detectPlatform());
    };
    const unsubHw = subscribeHardwareReport((rep) => setHwReport(rep));
    const unsubSettings = SettingsManager.subscribe((s) => {
      setGraphics(s.videoGraphics);
    });
    window.addEventListener('platform-changed', handlePlatformChange);
    window.addEventListener('desktop-framing-applied', handlePlatformChange);
    return () => {
      unsubHw();
      unsubSettings();
      window.removeEventListener('platform-changed', handlePlatformChange);
      window.removeEventListener('desktop-framing-applied', handlePlatformChange);
    };
  }, []);

  const handleSmartReanalyze = async () => {
    AudioManager.playSound('apply');
    setIsAnalyzingHw(true);
    try {
      const report = await analyzeHardwareAndDisplay();
      const applied = applyHardwareReport(report, true);
      setHwReport(report);
      setGraphics(applied);
      setCustomWInput(String(applied.customWidth || report.recommendedWidth));
      setCustomHInput(String(applied.customHeight || report.recommendedHeight));
      setResolutionFeedback(
        `Ajuste automático aplicado: ${report.recommendedWidth}×${report.recommendedHeight} • ${report.recommendedFps} Hz • Zoom ${Math.round(report.recommendedZoom * 100)}%.`
      );
      setTimeout(() => setResolutionFeedback(null), 4500);
    } finally {
      setIsAnalyzingHw(false);
    }
  };

  const handleUiZoomChange = (val: number, mode: 'auto' | 'manual' = 'manual') => {
    const clamped = applyUiZoom(val);
    handleGraphicsChange('uiZoom', clamped);
    handleGraphicsChange('uiZoomMode', mode);
  };

  const handleRedetectAndFrame = () => {
    AudioManager.playSound('apply');
    const res = registerAndApplyDesktopFraming(true);
    setPlatformInfo(res.platform);
    setGraphics(SettingsManager.load().videoGraphics);
    setIsFramingSuccess(true);
    setTimeout(() => setIsFramingSuccess(false), 3000);
  };

  const handleForcePlatform = (mode: 'nativefier' | 'desktop' | 'browser' | null) => {
    AudioManager.playSound('select');
    setForcePlatformMode(mode);
    const plat = detectPlatform();
    setPlatformInfo(plat);
    if (plat.isDesktop) {
      registerAndApplyDesktopFraming(true);
    }
    setGraphics(SettingsManager.load().videoGraphics);
  };

  const handleAudioChange = <K extends keyof AudioSettings>(key: K, value: AudioSettings[K]) => {
    const updated = { ...audio, [key]: value };
    setAudio(updated);
    SettingsManager.updateAudio({ [key]: value });
  };

  const handleGraphicsChange = <K extends keyof VideoGraphicsSettings>(key: K, value: VideoGraphicsSettings[K]) => {
    const updated = { ...graphics, [key]: value };
    setGraphics(updated);
    SettingsManager.updateVideoGraphics({ [key]: value });
  };

  const handleApplyQualityPreset = (
    preset: 'ultra' | 'high' | 'medium' | 'low' | 'max_performance' | 'ultra_optimization'
  ) => {
    AudioManager.playSound('apply');
    let updated: Partial<VideoGraphicsSettings> = {};
    if (preset === 'ultra_optimization') {
      const applied = SettingsManager.applyUltraOptimization();
      setGraphics(applied);
      setCustomWInput(String(applied.customWidth || 640));
      setCustomHInput(String(applied.customHeight || 360));
      setResolutionFeedback('Ultra Otimização ativada (640×360 • 0 Partículas • FPS Máximo).');
      setTimeout(() => setResolutionFeedback(null), 4000);
      return;
    } else if (preset === 'max_performance') {
      updated = {
        renderQuality: 'max_performance',
        ultraOptimization: false,
        maxOptimization: true,
        disableCanvasShadows: true,
        simplifiedBackground: true,
        resolutionScale: 0.6,
        resolutionPreset: '540p',
        customWidth: 960,
        customHeight: 540,
        particlesQuality: 'off',
        screenShake: 0,
        godRays: false,
        vignette: false,
        hitstopStrength: 'off',
        flashEffects: 'off',
        customCursorTrail: false,
        atmosphereFilter: 'off',
        imageSmoothing: true,
        vsync: true,
        targetFps: 60
      };
    } else if (preset === 'ultra') {
      updated = {
        renderQuality: 'ultra',
        ultraOptimization: false,
        maxOptimization: false,
        disableCanvasShadows: false,
        simplifiedBackground: false,
        resolutionScale: 1.5,
        resolutionPreset: '1440p',
        customWidth: 2560,
        customHeight: 1440,
        particlesQuality: 'high',
        screenShake: 1.0,
        godRays: true,
        vignette: true,
        hitstopStrength: 'normal',
        flashEffects: 'normal',
        imageSmoothing: true,
        vsync: true,
        targetFps: 144
      };
    } else if (preset === 'high') {
      updated = {
        renderQuality: 'high',
        ultraOptimization: false,
        maxOptimization: false,
        disableCanvasShadows: false,
        simplifiedBackground: false,
        resolutionScale: 1.0,
        resolutionPreset: '1080p',
        customWidth: 1920,
        customHeight: 1080,
        particlesQuality: 'high',
        screenShake: 1.0,
        godRays: true,
        vignette: true,
        hitstopStrength: 'normal',
        flashEffects: 'normal',
        imageSmoothing: true,
        vsync: true,
        targetFps: 60
      };
    } else if (preset === 'medium') {
      updated = {
        renderQuality: 'medium',
        ultraOptimization: false,
        maxOptimization: false,
        disableCanvasShadows: false,
        simplifiedBackground: false,
        resolutionScale: 0.85,
        resolutionPreset: '900p',
        customWidth: 1600,
        customHeight: 900,
        particlesQuality: 'medium',
        screenShake: 0.8,
        godRays: false,
        vignette: true,
        hitstopStrength: 'normal',
        flashEffects: 'soft',
        imageSmoothing: true,
        vsync: true,
        targetFps: 60
      };
    } else if (preset === 'low') {
      updated = {
        renderQuality: 'low',
        ultraOptimization: false,
        maxOptimization: false,
        disableCanvasShadows: false,
        simplifiedBackground: false,
        resolutionScale: 0.65,
        resolutionPreset: '540p',
        customWidth: 960,
        customHeight: 540,
        particlesQuality: 'low',
        screenShake: 0.5,
        godRays: false,
        vignette: false,
        hitstopStrength: 'reduced',
        flashEffects: 'off',
        imageSmoothing: false,
        vsync: true,
        targetFps: 60
      };
    }
    const full = { ...graphics, ...updated };
    setGraphics(full);
    SettingsManager.updateVideoGraphics(updated);
  };

  const handleToggleMaxOptimization = (enabled: boolean) => {
    if (enabled) {
      handleApplyQualityPreset('max_performance');
    } else {
      handleApplyQualityPreset('high');
    }
  };

  const handleToggleUltraOptimization = (enabled: boolean) => {
    if (enabled) {
      handleApplyQualityPreset('ultra_optimization');
    } else {
      handleApplyQualityPreset('high');
    }
  };

  const handleResolutionPreset = (
    preset: '4k' | '1440p' | '1080p' | '900p' | '720p' | '540p',
    w?: number,
    h?: number
  ) => {
    AudioManager.playSound('select');
    const scaleMap: Record<string, number> = {
      '4k': 2.0,
      '1440p': 1.5,
      '1080p': 1.0,
      '900p': 0.85,
      '720p': 0.75,
      '540p': 0.5
    };
    const resDims: Record<string, [number, number]> = {
      '4k': [3840, 2160],
      '1440p': [2560, 1440],
      '1080p': [1920, 1080],
      '900p': [1600, 900],
      '720p': [1280, 720],
      '540p': [960, 540]
    };
    const scale = scaleMap[preset] || 1.0;
    const targetW = w || resDims[preset]?.[0] || 1600;
    const targetH = h || resDims[preset]?.[1] || 900;
    setCustomWInput(String(targetW));
    setCustomHInput(String(targetH));
    const updated: VideoGraphicsSettings = {
      ...graphics,
      resolutionPreset: preset,
      resolutionScale: scale,
      customWidth: targetW,
      customHeight: targetH
    };
    setGraphics(updated);
    SettingsManager.updateVideoGraphics({
      resolutionPreset: preset,
      resolutionScale: scale,
      customWidth: targetW,
      customHeight: targetH
    });
    setResolutionFeedback(`Resolução alterada para ${targetW}×${targetH} (${preset.toUpperCase()})`);
    setTimeout(() => setResolutionFeedback(null), 3000);
  };

  const handleApplyCustomResolution = (wVal?: number, hVal?: number) => {
    AudioManager.playSound('apply');
    const width = Math.max(320, Math.min(7680, wVal || parseInt(customWInput, 10) || 1600));
    const height = Math.max(240, Math.min(4320, hVal || parseInt(customHInput, 10) || 900));

    setCustomWInput(String(width));
    setCustomHInput(String(height));

    const updated: VideoGraphicsSettings = {
      ...graphics,
      resolutionPreset: 'custom',
      customWidth: width,
      customHeight: height,
      resolutionScale: Number((width / 1600).toFixed(2))
    };
    setGraphics(updated);
    SettingsManager.updateVideoGraphics({
      resolutionPreset: 'custom',
      customWidth: width,
      customHeight: height,
      resolutionScale: Number((width / 1600).toFixed(2))
    });
    setResolutionFeedback(`Resolução personalizada aplicada: ${width}×${height}px!`);
    setTimeout(() => setResolutionFeedback(null), 3000);
  };

  const handleTestSfx = () => {
    AudioManager.playSound('apply');
  };

  const handleTestMusic = () => {
    AudioManager.playTestMusicNote();
  };

  const handleReset = () => {
    AudioManager.playSound('select');
    setAudio(DEFAULT_AUDIO_SETTINGS);
    setGraphics(DEFAULT_VIDEO_GRAPHICS_SETTINGS);
    SettingsManager.updateAudio(DEFAULT_AUDIO_SETTINGS);
    SettingsManager.updateVideoGraphics(DEFAULT_VIDEO_GRAPHICS_SETTINGS);

    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2000);
  };

  const handleClose = () => {
    AudioManager.playSound('select');
    onClose();
  };

  const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: 'optimization', label: 'Otimização', icon: <Zap className="w-4 h-4" /> },
    { id: 'audio', label: 'Áudio', icon: <Volume2 className="w-4 h-4" /> },
    { id: 'graphics', label: 'Gráficos', icon: <Monitor className="w-4 h-4" /> },
    { id: 'interface', label: 'Geral', icon: <Eye className="w-4 h-4" /> }
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6 bg-black/80 backdrop-blur-md font-serif select-none"
    >
      <div
        id="settings-modal"
        className="w-full max-w-4xl bg-slate-900/95 border border-slate-700/80 rounded-2xl shadow-[0_0_50px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 md:px-8 py-4 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center gap-3">
            <Sliders className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-xl md:text-2xl font-bold tracking-widest text-slate-100 uppercase">
                Configurações
              </h2>
              <p className="text-xs text-slate-400 font-sans tracking-wide">
                Tudo separado por abas: otimização, áudio, gráficos e geral
              </p>
            </div>
          </div>

          <button
            id="settings-close-btn"
            onClick={handleClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800/80 transition-colors"
            title="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Always-Visible Quick Volume Bar (never have to hunt for volume) */}
        <div className="px-6 md:px-8 py-2.5 border-b border-slate-800/80 bg-slate-950/45 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => handleAudioChange('muted', !audio.muted)}
            className="flex items-center gap-1.5 text-xs font-sans font-semibold text-slate-200 hover:text-amber-300 transition-colors"
            title={audio.muted ? 'Desmutar áudio' : 'Silenciar áudio'}
          >
            {audio.muted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-amber-400" />
            )}
            <span>{audio.muted ? 'Mudo' : 'Volume Geral'}</span>
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            disabled={audio.muted}
            value={audio.masterVolume}
            onChange={(e) => handleAudioChange('masterVolume', parseFloat(e.target.value))}
            className="w-36 sm:w-52 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400 disabled:opacity-40"
          />
          <span className="font-mono text-xs text-amber-300 w-11">
            {audio.muted ? '0%' : `${Math.round(audio.masterVolume * 100)}%`}
          </span>
        </div>

        {/* Clean 4-Tab Bar */}
        <div className="grid grid-cols-4 border-b border-slate-800/90 bg-slate-950/30">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`tab-${tab.id}-btn`}
                onClick={() => {
                  AudioManager.playSound('select');
                  setActiveTab(tab.id);
                }}
                className={`flex items-center justify-center gap-2 py-3.5 px-2 text-xs sm:text-sm uppercase tracking-wider font-semibold border-b-2 transition-all whitespace-nowrap ${
                  isActive
                    ? 'border-amber-400 text-amber-300 bg-amber-400/10'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-5">
          {/* TAB 1: DEDICATED OPTIMIZATION */}
          {activeTab === 'optimization' && (
            <div className="space-y-5">
              {resolutionFeedback && (
                <div className="text-xs font-sans font-medium text-emerald-300 bg-emerald-950/80 border border-emerald-500/50 px-4 py-2 rounded-xl">
                  {resolutionFeedback}
                </div>
              )}

              {/* SMART AUTO HARDWARE & ZOOM CARD — Windows Desktop (.exe) Only */}
              {window.desktopAPI?.isElectron && (
              <div className="p-4 sm:p-5 rounded-2xl border border-amber-500/40 bg-slate-950/75 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 shrink-0">
                      <Gauge className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-amber-200 uppercase tracking-wider">
                        Ajuste Inteligente do PC &amp; Tela
                      </div>
                      <p className="text-xs font-sans text-slate-400 mt-0.5 leading-snug">
                        Lê monitor, taxa de atualização (Hz), proporção, CPU, GPU e RAM para equilibrar fluidez e zoom sem apertar os menus.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleSmartReanalyze}
                    disabled={isAnalyzingHw}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-sans font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isAnalyzingHw ? 'animate-spin' : ''}`} />
                    <span>{isAnalyzingHw ? 'Analisando...' : 'Reanalisar e Aplicar'}</span>
                  </button>
                </div>

                {hwReport && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-sans">
                    <div className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800">
                      <div className="text-slate-500 uppercase text-[9px] tracking-wider">Monitor</div>
                      <div className="text-slate-100 font-mono font-semibold">
                        {hwReport.screenWidth}×{hwReport.screenHeight} ({hwReport.aspectRatioLabel})
                      </div>
                    </div>
                    <div className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800">
                      <div className="text-slate-500 uppercase text-[9px] tracking-wider">Meta Fluida</div>
                      <div className="text-amber-300 font-mono font-semibold">
                        {hwReport.refreshRateHz} Hz • Alvo {graphics.targetFps || hwReport.recommendedFps} FPS
                      </div>
                    </div>
                    <div className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800">
                      <div className="text-slate-500 uppercase text-[9px] tracking-wider">Uso CPU / GPU</div>
                      <div className="text-cyan-300 font-mono font-semibold">
                        {hwReport.resourceBudget.cpuPercent}% / {hwReport.resourceBudget.gpuPercent}%
                      </div>
                    </div>
                    <div className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800">
                      <div className="text-slate-500 uppercase text-[9px] tracking-wider">Orçamento RAM</div>
                      <div className="text-emerald-300 font-mono font-semibold">
                        até {graphics.ramBudgetMb ?? hwReport.resourceBudget.ramMb} MB
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                  <div className="flex-1 flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs font-sans">
                      <span className="text-slate-200 font-semibold">
                        Zoom da Interface <span className="text-slate-500 font-normal">(ou segure Ctrl + Scroll)</span>
                      </span>
                      <span className="font-mono text-amber-300">
                        {Math.round((graphics.uiZoom ?? 1) * 100)}%
                        {graphics.uiZoomMode === 'auto' ? ' • Auto' : ''}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.65"
                      max="1.25"
                      step="0.01"
                      value={graphics.uiZoom ?? 1}
                      onChange={(e) => handleUiZoomChange(parseFloat(e.target.value), 'manual')}
                      className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400"
                    />
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const autoZoom = hwReport
                          ? hwReport.recommendedZoom
                          : computeOptimalUiZoom(window.screen.availWidth, window.screen.availHeight);
                        handleUiZoomChange(autoZoom, 'auto');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-sans text-xs font-bold"
                    >
                      Zoom Auto
                    </button>
                    <label className="flex items-center gap-2 text-xs font-sans text-slate-300 cursor-pointer select-none pl-1">
                      <input
                        type="checkbox"
                        checked={graphics.autoOptimize !== false}
                        onChange={(e) => handleGraphicsChange('autoOptimize', e.target.checked)}
                        className="w-4 h-4 accent-amber-400 cursor-pointer"
                      />
                      <span>Auto ao abrir</span>
                    </label>
                  </div>
                </div>
              </div>
              )}

              {/* ULTRA OPTIMIZATION HERO CARD */}
              <div
                className={`p-5 rounded-2xl border-2 transition-all ${
                  graphics.ultraOptimization
                    ? 'bg-gradient-to-r from-cyan-950/90 via-slate-900/95 to-emerald-950/80 border-cyan-400 shadow-[0_0_25px_rgba(6,182,212,0.28)]'
                    : 'bg-gradient-to-r from-cyan-950/35 via-slate-900/80 to-slate-950/80 border-cyan-500/40'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`p-2.5 rounded-xl border ${
                        graphics.ultraOptimization
                          ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                          : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                      }`}
                    >
                      <Gauge className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-slate-100 tracking-wide font-serif">
                          Ultra Otimização
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-sans font-extrabold uppercase tracking-wider ${
                            graphics.ultraOptimization
                              ? 'bg-cyan-400 text-slate-950'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {graphics.ultraOptimization ? 'ATIVA' : 'OFF'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 font-sans mt-1">
                        Máximo desempenho possível (640×360, zero partículas e arena simples) para rodar liso sem travamentos.
                      </p>
                    </div>
                  </div>

                  <button
                    id="btn-toggle-ultra-opt"
                    onClick={() => handleToggleUltraOptimization(!graphics.ultraOptimization)}
                    className={`px-4 py-2.5 rounded-xl text-xs font-serif uppercase tracking-wider font-bold transition-all border shrink-0 ${
                      graphics.ultraOptimization
                        ? 'bg-cyan-400 text-slate-950 border-cyan-200 hover:bg-cyan-300'
                        : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 border-cyan-300'
                    }`}
                  >
                    {graphics.ultraOptimization ? 'Desativar Ultra' : 'Ativar Ultra'}
                  </button>
                </div>
              </div>

              {/* MAX OPTIMIZATION CARD */}
              <div
                className={`p-5 rounded-2xl border transition-all ${
                  graphics.maxOptimization && !graphics.ultraOptimization
                    ? 'bg-gradient-to-r from-emerald-950/80 via-slate-900/90 to-teal-950/70 border-emerald-400'
                    : 'bg-slate-950/50 border-slate-800'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`p-2.5 rounded-xl border ${
                        graphics.maxOptimization && !graphics.ultraOptimization
                          ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                          : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      }`}
                    >
                      <Zap className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold text-slate-100 tracking-wide font-serif">
                          Otimização Máxima (Equilibrada)
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-sans font-extrabold uppercase tracking-wider ${
                            graphics.maxOptimization && !graphics.ultraOptimization
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {graphics.maxOptimization && !graphics.ultraOptimization ? 'ATIVA' : 'OFF'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 font-sans mt-1">
                        Resolução 540p, sem sombras pesadas e fundo leve mantendo nitidez visual.
                      </p>
                    </div>
                  </div>

                  <button
                    id="btn-toggle-max-opt"
                    onClick={() =>
                      handleToggleMaxOptimization(!(graphics.maxOptimization && !graphics.ultraOptimization))
                    }
                    className={`px-4 py-2.5 rounded-xl text-xs font-serif uppercase tracking-wider font-bold transition-all border shrink-0 ${
                      graphics.maxOptimization && !graphics.ultraOptimization
                        ? 'bg-emerald-500 text-slate-950 border-emerald-300 hover:bg-emerald-400'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-300'
                    }`}
                  >
                    {graphics.maxOptimization && !graphics.ultraOptimization ? 'Desativar' : 'Ativar'}
                  </button>
                </div>
              </div>

              {/* Quick Preset Row */}
              <div className="bg-slate-950/50 border border-slate-800/80 p-5 rounded-2xl">
                <div className="flex items-center gap-2.5 mb-3">
                  <Flame className="w-5 h-5 text-amber-400" />
                  <div>
                    <div className="text-base text-slate-100 font-semibold tracking-wide">
                      Perfis Rápidos de Desempenho
                    </div>
                    <div className="text-xs text-slate-400 font-sans">
                      Escolha o equilíbrio ideal entre leveza e visual em 1 clique
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                  <button
                    id="btn-preset-ultra-optimization"
                    onClick={() => handleApplyQualityPreset('ultra_optimization')}
                    className={`py-2.5 px-2 rounded-xl border text-xs font-serif uppercase tracking-wider transition-all ${
                      graphics.renderQuality === 'ultra_optimization' || graphics.ultraOptimization
                        ? 'bg-cyan-400 text-slate-950 font-bold border-cyan-200'
                        : 'bg-cyan-950/40 border-cyan-700/50 text-cyan-300 hover:bg-cyan-900/60'
                    }`}
                  >
                    Ultra Otim.
                  </button>
                  <button
                    id="btn-preset-max-performance"
                    onClick={() => handleApplyQualityPreset('max_performance')}
                    className={`py-2.5 px-2 rounded-xl border text-xs font-serif uppercase tracking-wider transition-all ${
                      (graphics.renderQuality === 'max_performance' || graphics.maxOptimization) &&
                      !graphics.ultraOptimization
                        ? 'bg-emerald-500 text-slate-950 font-bold border-emerald-300'
                        : 'bg-emerald-950/40 border-emerald-700/50 text-emerald-300 hover:bg-emerald-900/60'
                    }`}
                  >
                    Máx. Otim.
                  </button>
                  {(['low', 'medium', 'high', 'ultra'] as const).map((preset) => (
                    <button
                      key={preset}
                      id={`btn-preset-${preset}`}
                      onClick={() => handleApplyQualityPreset(preset)}
                      className={`py-2.5 px-2 rounded-xl border text-xs font-serif uppercase tracking-wider transition-all ${
                        graphics.renderQuality === preset && !graphics.maxOptimization && !graphics.ultraOptimization
                          ? 'bg-amber-500 text-slate-950 font-bold border-amber-300'
                          : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      {preset === 'ultra' ? 'Ultra' : preset === 'high' ? 'Alto' : preset === 'medium' ? 'Médio' : 'Baixo'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Individual Performance Switches */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="bg-slate-950/50 border border-slate-800/80 p-4 rounded-xl flex items-center justify-between cursor-pointer hover:border-slate-700 transition-colors">
                  <div>
                    <div className="text-sm font-semibold text-slate-100">Desativar Sombras do Canvas</div>
                    <div className="text-xs text-slate-400 font-sans">Remove blur pesado nas magias e chefes</div>
                  </div>
                  <input
                    id="checkbox-disable-shadows"
                    type="checkbox"
                    checked={!!graphics.disableCanvasShadows || !!graphics.maxOptimization || !!graphics.ultraOptimization}
                    onChange={(e) => handleGraphicsChange('disableCanvasShadows', e.target.checked)}
                    className="w-5 h-5 rounded bg-slate-800 border-slate-700 text-emerald-500 accent-emerald-500 cursor-pointer"
                  />
                </label>

                <label className="bg-slate-950/50 border border-slate-800/80 p-4 rounded-xl flex items-center justify-between cursor-pointer hover:border-slate-700 transition-colors">
                  <div>
                    <div className="text-sm font-semibold text-slate-100">Fundo Ultrarrápido</div>
                    <div className="text-xs text-slate-400 font-sans">Arena mais limpa para ganhar FPS</div>
                  </div>
                  <input
                    id="checkbox-simplified-bg"
                    type="checkbox"
                    checked={!!graphics.simplifiedBackground || !!graphics.maxOptimization || !!graphics.ultraOptimization}
                    onChange={(e) => handleGraphicsChange('simplifiedBackground', e.target.checked)}
                    className="w-5 h-5 rounded bg-slate-800 border-slate-700 text-emerald-500 accent-emerald-500 cursor-pointer"
                  />
                </label>

                <label className="bg-slate-950/50 border border-slate-800/80 p-4 rounded-xl flex items-center justify-between cursor-pointer hover:border-slate-700 transition-colors">
                  <div>
                    <div className="text-sm font-semibold text-slate-100">Exibir Medidor de FPS</div>
                    <div className="text-xs text-slate-400 font-sans">Mostra o FPS no canto superior direito</div>
                  </div>
                  <input
                    id="checkbox-show-fps"
                    type="checkbox"
                    checked={graphics.showFps}
                    onChange={(e) => handleGraphicsChange('showFps', e.target.checked)}
                    className="w-5 h-5 rounded bg-slate-800 border-slate-700 text-amber-500 accent-amber-400 cursor-pointer"
                  />
                </label>

                <div className="bg-slate-950/50 border border-slate-800/80 p-4 rounded-xl flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-100">Limite de FPS</span>
                    <span className="font-mono text-xs font-bold text-amber-400">
                      {graphics.targetFps === 0 ? 'ILIMITADO' : `${graphics.targetFps} FPS`}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1 bg-slate-900 border border-slate-700 p-1 rounded-lg">
                    {[30, 60, 120, 144, 0].map((fpsVal) => (
                      <button
                        key={fpsVal}
                        id={`btn-target-fps-${fpsVal}`}
                        onClick={() => handleGraphicsChange('targetFps', fpsVal)}
                        className={`py-1 text-xs font-sans rounded transition-all ${
                          graphics.targetFps === fpsVal
                            ? 'bg-amber-500 text-slate-950 font-bold'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {fpsVal === 0 ? 'Max' : fpsVal}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Particle Quality */}
              <div className="bg-slate-950/50 border border-slate-800/80 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-100">Densidade de Partículas</div>
                  <div className="text-xs text-slate-400 font-sans">Faíscas de golpes, poeira e efeitos de magia</div>
                </div>
                <div className="flex rounded-lg bg-slate-900 border border-slate-700 p-1">
                  {(['off', 'low', 'medium', 'high'] as const).map((q) => (
                    <button
                      key={q}
                      id={`btn-particles-${q}`}
                      onClick={() => handleGraphicsChange('particlesQuality', q)}
                      className={`px-3 py-1.5 text-xs font-sans uppercase tracking-wider rounded transition-all ${
                        graphics.particlesQuality === q
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {q === 'off' ? 'Off' : q === 'low' ? 'Baixo' : q === 'medium' ? 'Médio' : 'Alto'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: AUDIO */}
          {activeTab === 'audio' && (
            <div className="space-y-5">
              {/* Master Volume */}
              <div className="bg-slate-950/50 border border-slate-800/80 p-5 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {audio.muted ? (
                      <VolumeX className="w-5 h-5 text-rose-400" />
                    ) : (
                      <Volume2 className="w-5 h-5 text-amber-400" />
                    )}
                    <div>
                      <div className="text-base text-slate-100 font-semibold tracking-wide">Volume Geral</div>
                      <div className="text-xs text-slate-400 font-sans">Controla música e efeitos sonoros juntos</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm text-amber-300 w-12 text-right">
                      {audio.muted ? 'MUDO' : `${Math.round(audio.masterVolume * 100)}%`}
                    </span>
                    <button
                      id="btn-toggle-mute"
                      onClick={() => handleAudioChange('muted', !audio.muted)}
                      className={`px-3 py-1.5 text-xs rounded-lg uppercase tracking-wider font-sans border transition-all ${
                        audio.muted
                          ? 'bg-rose-950/60 border-rose-500/60 text-rose-200'
                          : 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      {audio.muted ? 'Desmutar' : 'Silenciar'}
                    </button>
                  </div>
                </div>
                <input
                  id="slider-master-volume"
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  disabled={audio.muted}
                  value={audio.masterVolume}
                  onChange={(e) => handleAudioChange('masterVolume', parseFloat(e.target.value))}
                  className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400 disabled:opacity-40"
                />
              </div>

              {/* Music Volume */}
              <div className="bg-slate-950/50 border border-slate-800/80 p-5 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Music className="w-5 h-5 text-indigo-400" />
                    <div>
                      <div className="text-base text-slate-100 font-semibold tracking-wide">Volume da Música</div>
                      <div className="text-xs text-slate-400 font-sans">Trilhas épicas dos chefes e menus</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm text-indigo-300 w-12 text-right">
                      {Math.round(audio.musicVolume * 100)}%
                    </span>
                    <button
                      id="btn-test-music"
                      onClick={handleTestMusic}
                      className="px-3 py-1.5 text-xs rounded-lg uppercase tracking-wider font-sans border border-slate-700 bg-slate-800/80 text-slate-200 hover:text-white hover:bg-slate-700 flex items-center gap-1.5 transition-all"
                    >
                      <Play className="w-3 h-3" />
                      Testar
                    </button>
                  </div>
                </div>
                <input
                  id="slider-music-volume"
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  disabled={audio.muted}
                  value={audio.musicVolume}
                  onChange={(e) => handleAudioChange('musicVolume', parseFloat(e.target.value))}
                  className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-400 disabled:opacity-40"
                />
              </div>

              {/* SFX Volume */}
              <div className="bg-slate-950/50 border border-slate-800/80 p-5 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Sparkles className="w-5 h-5 text-emerald-400" />
                    <div>
                      <div className="text-base text-slate-100 font-semibold tracking-wide">Efeitos Sonoros (SFX)</div>
                      <div className="text-xs text-slate-400 font-sans">Golpes, avisos de chefe, dashes, magias e vitória</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm text-emerald-300 w-12 text-right">
                      {Math.round(audio.sfxVolume * 100)}%
                    </span>
                    <button
                      id="btn-test-sfx"
                      onClick={handleTestSfx}
                      className="px-3 py-1.5 text-xs rounded-lg uppercase tracking-wider font-sans border border-slate-700 bg-slate-800/80 text-slate-200 hover:text-white hover:bg-slate-700 flex items-center gap-1.5 transition-all"
                    >
                      <Play className="w-3 h-3" />
                      Testar
                    </button>
                  </div>
                </div>
                <input
                  id="slider-sfx-volume"
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  disabled={audio.muted}
                  value={audio.sfxVolume}
                  onChange={(e) => handleAudioChange('sfxVolume', parseFloat(e.target.value))}
                  className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-400 disabled:opacity-40"
                />
              </div>
            </div>
          )}

          {/* TAB 3: GRAPHICS & VISUALS */}
          {activeTab === 'graphics' && (
            <div className="space-y-5">
              {/* KNIGHT VISUAL SKIN SELECTOR */}
              <div className="p-5 rounded-2xl border border-indigo-500/35 bg-gradient-to-r from-indigo-950/35 via-slate-900/90 to-slate-950/85 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="p-2.5 rounded-xl border bg-indigo-500/20 text-indigo-300 border-indigo-500/40">
                    <Sparkles className="w-6 h-6 text-indigo-300" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-slate-100 tracking-wide font-serif">
                        Visual do Cavaleiro (Knight)
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider border bg-indigo-500/20 text-indigo-200 border-indigo-400/40">
                        {(graphics.knightSkin ?? 'reconstructed') === 'reconstructed' ? 'Reconstruído' : 'Original'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 font-sans mt-1">
                      Alterne entre o novo visual reconstruído e o visual original clássico a qualquer momento.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 self-start sm:self-center shrink-0">
                  {([
                    { id: 'reconstructed', label: 'Reconstruído' },
                    { id: 'classic', label: 'Original' }
                  ] as const).map((opt) => {
                    const isSelected = (graphics.knightSkin ?? 'reconstructed') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => {
                          AudioManager.playSound('select');
                          handleGraphicsChange('knightSkin', opt.id as KnightSkinMode);
                        }}
                        className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-all whitespace-nowrap ${
                          isSelected
                            ? 'bg-indigo-500 text-white border-indigo-300'
                            : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* REAL RESOLUTION */}
              <div className="bg-slate-950/50 border border-slate-800/80 p-5 rounded-2xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <Tv className="w-5 h-5 text-sky-400 shrink-0" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base text-slate-100 font-semibold tracking-wide">
                          Resolução do Jogo
                        </span>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/40">
                          {graphics.customWidth || Math.round(1600 * graphics.resolutionScale)} ×{' '}
                          {graphics.customHeight || Math.round(900 * graphics.resolutionScale)} px
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 font-sans">Resoluções menores aumentam bastante o FPS.</p>
                    </div>
                  </div>

                  {resolutionFeedback && (
                    <div className="text-xs font-medium text-emerald-300 bg-emerald-950/80 border border-emerald-500/50 px-3 py-1 rounded-lg">
                      {resolutionFeedback}
                    </div>
                  )}
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-2 uppercase tracking-wider flex items-center gap-1.5">
                    <Maximize className="w-3.5 h-3.5 text-sky-400" />
                    <span>Padrão (16:9)</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                    {[
                      { id: '4k', label: '4K', w: 3840, h: 2160, desc: '3840×2160' },
                      { id: '1440p', label: '1440p', w: 2560, h: 1440, desc: '2560×1440' },
                      { id: '1080p', label: '1080p', w: 1920, h: 1080, desc: '1920×1080' },
                      { id: '900p', label: '900p', w: 1600, h: 900, desc: '1600×900' },
                      { id: '720p', label: '720p', w: 1280, h: 720, desc: '1280×720' },
                      { id: '540p', label: '540p', w: 960, h: 540, desc: '960×540' }
                    ].map((res) => {
                      const curW = graphics.customWidth || Math.round(1600 * graphics.resolutionScale);
                      const curH = graphics.customHeight || Math.round(900 * graphics.resolutionScale);
                      const isSelected = curW === res.w && curH === res.h;
                      return (
                        <button
                          key={res.id}
                          id={`btn-res-${res.id}`}
                          onClick={() => handleResolutionPreset(res.id as any, res.w, res.h)}
                          className={`p-2.5 rounded-xl border text-center transition-all ${
                            isSelected
                              ? 'bg-sky-500 text-slate-950 border-sky-300 font-bold'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          <div className="text-xs font-serif font-bold uppercase">{res.label}</div>
                          <div className={`text-[10px] font-mono ${isSelected ? 'text-slate-950' : 'text-slate-400'}`}>
                            {res.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Resolution Row */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Scale className="w-3.5 h-3.5 text-indigo-400" />
                  <input
                    id="input-custom-res-width"
                    type="number"
                    min="320"
                    max="7680"
                    value={customWInput}
                    onChange={(e) => setCustomWInput(e.target.value)}
                    className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-white text-center"
                  />
                  <span className="text-slate-400 text-xs">×</span>
                  <input
                    id="input-custom-res-height"
                    type="number"
                    min="240"
                    max="4320"
                    value={customHInput}
                    onChange={(e) => setCustomHInput(e.target.value)}
                    className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-white text-center"
                  />
                  <button
                    id="btn-apply-custom-res"
                    onClick={() => handleApplyCustomResolution()}
                    className="px-3 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-sans font-bold text-xs rounded-lg"
                  >
                    Aplicar
                  </button>
                  <button
                    id="btn-apply-native-monitor-res"
                    onClick={() => {
                      const sw = window.screen?.width || window.innerWidth;
                      const sh = window.screen?.height || window.innerHeight;
                      handleApplyCustomResolution(sw, sh);
                    }}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-sans rounded-lg"
                  >
                    Usar Monitor
                  </button>
                </div>
              </div>

              {/* V-Sync & Display Mode */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-950/50 border border-slate-800/80 p-4 rounded-xl space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                    <Layers className="w-4 h-4 text-emerald-400" />
                    <span>V-Sync</span>
                  </div>
                  <div className="flex rounded-lg bg-slate-900 border border-slate-700 p-1">
                    <button
                      id="btn-vsync-on"
                      onClick={() => handleGraphicsChange('vsync', true)}
                      className={`flex-1 py-1.5 text-xs font-sans rounded font-bold transition-all ${
                        graphics.vsync ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Ativado
                    </button>
                    <button
                      id="btn-vsync-off"
                      onClick={() => handleGraphicsChange('vsync', false)}
                      className={`flex-1 py-1.5 text-xs font-sans rounded font-bold transition-all ${
                        !graphics.vsync ? 'bg-rose-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Desativado
                    </button>
                  </div>
                </div>

                <div className="bg-slate-950/50 border border-slate-800/80 p-4 rounded-xl space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                    <Maximize2 className="w-4 h-4 text-purple-400" />
                    <span>Enquadramento</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 bg-slate-900 border border-slate-700 p-1 rounded-lg">
                    {[
                      { id: 'fit', label: '16:9' },
                      { id: 'fill', label: 'Preencher' },
                      { id: 'stretch', label: 'Esticar' }
                    ].map((mode) => (
                      <button
                        key={mode.id}
                        id={`btn-display-mode-${mode.id}`}
                        onClick={() => handleGraphicsChange('displayMode', mode.id as any)}
                        className={`py-1.5 text-xs font-sans rounded transition-all ${
                          graphics.displayMode === mode.id
                            ? 'bg-purple-500 text-slate-950 font-bold'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Combat Feel & Atmosphere */}
              <div className="bg-slate-950/50 border border-slate-800/80 p-5 rounded-xl space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Activity className="w-4 h-4 text-amber-400" />
                    <span className="text-sm font-semibold text-slate-100">Tremor de Tela (Screen Shake)</span>
                  </div>
                  <span className="font-mono text-xs text-amber-300">
                    {graphics.screenShake === 0 ? 'Off' : `${Math.round(graphics.screenShake * 100)}%`}
                  </span>
                </div>
                <input
                  id="slider-screen-shake"
                  type="range"
                  min="0"
                  max="1.5"
                  step="0.1"
                  value={graphics.screenShake}
                  onChange={(e) => handleGraphicsChange('screenShake', parseFloat(e.target.value))}
                  className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="text-xs font-semibold text-slate-300 mb-1.5">Pausa de Impacto (Hit-Stop)</div>
                    <div className="flex rounded-lg bg-slate-900 border border-slate-700 p-1">
                      {(['off', 'reduced', 'normal'] as const).map((h) => (
                        <button
                          key={h}
                          id={`btn-hitstop-${h}`}
                          onClick={() => handleGraphicsChange('hitstopStrength', h)}
                          className={`flex-1 py-1 text-xs font-sans rounded ${
                            graphics.hitstopStrength === h ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400'
                          }`}
                        >
                          {h === 'off' ? 'Off' : h === 'reduced' ? 'Reduz.' : 'Normal'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-300 mb-1.5">Flash de Dano</div>
                    <div className="flex rounded-lg bg-slate-900 border border-slate-700 p-1">
                      {(['off', 'soft', 'normal'] as const).map((f) => (
                        <button
                          key={f}
                          id={`btn-flash-${f}`}
                          onClick={() => handleGraphicsChange('flashEffects', f)}
                          className={`flex-1 py-1 text-xs font-sans rounded ${
                            graphics.flashEffects === f ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400'
                          }`}
                        >
                          {f === 'off' ? 'Off' : f === 'soft' ? 'Suave' : 'Normal'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <label className="flex items-center justify-between bg-slate-900/70 border border-slate-800 px-3.5 py-2.5 rounded-xl cursor-pointer">
                    <span className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                      <Sun className="w-3.5 h-3.5 text-amber-400" />
                      Raios de Luz
                    </span>
                    <input
                      id="checkbox-god-rays"
                      type="checkbox"
                      checked={graphics.godRays}
                      onChange={(e) => handleGraphicsChange('godRays', e.target.checked)}
                      className="w-4 h-4 accent-amber-400 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between bg-slate-900/70 border border-slate-800 px-3.5 py-2.5 rounded-xl cursor-pointer">
                    <span className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                      <Compass className="w-3.5 h-3.5 text-slate-400" />
                      Vinheta
                    </span>
                    <input
                      id="checkbox-vignette"
                      type="checkbox"
                      checked={graphics.vignette}
                      onChange={(e) => handleGraphicsChange('vignette', e.target.checked)}
                      className="w-4 h-4 accent-amber-400 cursor-pointer"
                    />
                  </label>

                  <button
                    id="btn-toggle-smoothing"
                    onClick={() => handleGraphicsChange('imageSmoothing', !graphics.imageSmoothing)}
                    className={`px-3 py-2 text-xs font-sans uppercase tracking-wider rounded-xl font-bold border transition-all ${
                      graphics.imageSmoothing
                        ? 'bg-cyan-950/60 border-cyan-500/60 text-cyan-200'
                        : 'bg-slate-800 border-slate-700 text-slate-300'
                    }`}
                  >
                    Textura: {graphics.imageSmoothing ? 'Suave' : 'Nítida'}
                  </button>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-1.5">Filtro de Atmosfera</div>
                  <div className="flex flex-wrap gap-1 rounded-lg bg-slate-900 border border-slate-700 p-1">
                    {(['off', 'classic', 'radiance', 'void'] as const).map((filter) => (
                      <button
                        key={filter}
                        id={`btn-filter-${filter}`}
                        onClick={() => handleGraphicsChange('atmosphereFilter', filter)}
                        className={`flex-1 py-1.5 px-2 text-xs font-sans rounded transition-all ${
                          graphics.atmosphereFilter === filter
                            ? 'bg-amber-500 text-slate-950 font-bold'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {filter === 'off' ? 'Off' : filter === 'classic' ? 'Clássico' : filter === 'radiance' ? 'Âmbar' : 'Abismo'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Background Selection */}
              <div className="bg-slate-950/50 border border-slate-800/80 p-5 rounded-xl space-y-3">
                <div className="flex items-center gap-2.5">
                  <Layers className="w-5 h-5 text-indigo-400" />
                  <div className="text-base text-slate-100 font-semibold tracking-wide">Fundo da Arena</div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'default', name: 'Padrão', achievementId: null, color: 'bg-slate-800' },
                    { id: 'pantheon', name: 'Panteão', achievementId: 'pantheon_clear', color: 'bg-amber-900/60' },
                    { id: 'radiance', name: 'Radiância', achievementId: 'defeat_radiance', color: 'bg-yellow-700/60' },
                    { id: 'atomic', name: 'Atômica', achievementId: 'defeat_atomic_radiance', color: 'bg-emerald-900/60' },
                    { id: 'void', name: 'Lorde da Lua', achievementId: 'defeat_moon', color: 'bg-purple-900/60' },
                    { id: 'eternal', name: 'Aura Eterna', achievementId: 'defeat_aura', color: 'bg-sky-900/60' }
                  ].map((bg) => {
                    const isUnlocked =
                      !bg.achievementId ||
                      Achievements.getAchievements().find((a) => a.id === bg.achievementId)?.unlocked;
                    const isSelected = graphics.selectedBackground === bg.id;
                    return (
                      <button
                        key={bg.id}
                        disabled={!isUnlocked}
                        onClick={() => {
                          AudioManager.playSound('select');
                          handleGraphicsChange('selectedBackground', bg.id as any);
                        }}
                        className={`relative p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1.5 overflow-hidden ${
                          isSelected
                            ? 'border-amber-400 bg-amber-400/10'
                            : isUnlocked
                            ? 'border-slate-800 bg-slate-900 hover:border-slate-600'
                            : 'border-slate-800/50 bg-slate-950 opacity-60 grayscale cursor-not-allowed'
                        }`}
                      >
                        <div className={`w-full h-7 rounded-md ${bg.color} border border-white/10`} />
                        <span className={`text-[11px] font-bold uppercase tracking-wider ${isSelected ? 'text-amber-400' : 'text-slate-300'}`}>
                          {bg.name}
                        </span>
                        {!isUnlocked && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                            <span className="text-[9px] font-sans font-bold text-slate-400 uppercase">Bloqueado</span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: GENERAL / INTERFACE / SYSTEM */}
          {activeTab === 'interface' && (
            <div className="space-y-4">
              {/* Quick Controls Note */}
              <div className="bg-slate-950/50 border border-amber-500/30 p-4 rounded-xl flex items-start gap-3">
                <Keyboard className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs font-sans text-slate-300 leading-relaxed">
                  <strong className="text-amber-300">Atalhos rápidos:</strong> <code className="px-1.5 py-0.5 bg-slate-800 rounded text-slate-100">C</code> faz <strong>Dash</strong> (não abre mais os amuletos), <code className="px-1.5 py-0.5 bg-slate-800 rounded text-slate-100">Tab</code> abre os <strong>Amuletos</strong> e <code className="px-1.5 py-0.5 bg-slate-800 rounded text-slate-100">Esc</code> pausa o jogo. Para trocar teclas, abra <em>Teclas de Atalho</em> no menu de pausa.
                </div>
              </div>

              <label className="bg-slate-950/50 border border-slate-800/80 p-4 rounded-xl flex items-center justify-between cursor-pointer hover:border-slate-700">
                <div>
                  <div className="text-sm font-semibold text-slate-100">Números de Dano Flutuantes</div>
                  <div className="text-xs text-slate-400 font-sans">Exibe o valor numérico dos golpes e feitiços</div>
                </div>
                <input
                  id="checkbox-damage-numbers"
                  type="checkbox"
                  checked={graphics.damageNumbers}
                  onChange={(e) => handleGraphicsChange('damageNumbers', e.target.checked)}
                  className="w-5 h-5 accent-amber-400 cursor-pointer"
                />
              </label>

              <label className="bg-slate-950/50 border border-slate-800/80 p-4 rounded-xl flex items-center justify-between cursor-pointer hover:border-slate-700">
                <div>
                  <div className="text-sm font-semibold text-slate-100">Rastro do Cursor Personalizado</div>
                  <div className="text-xs text-slate-400 font-sans">Partículas ao clicar com o mouse</div>
                </div>
                <input
                  id="checkbox-cursor-trail"
                  type="checkbox"
                  checked={graphics.customCursorTrail}
                  onChange={(e) => handleGraphicsChange('customCursorTrail', e.target.checked)}
                  className="w-5 h-5 accent-amber-400 cursor-pointer"
                />
              </label>

              {/* Desktop / Nativefier Framing */}
              <div className="bg-slate-950/50 border border-slate-800/80 p-4 rounded-xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-slate-800 text-cyan-300 border border-slate-700">
                      {platformInfo.isNativefier ? (
                        <Monitor className="w-5 h-5" />
                      ) : platformInfo.isDesktop ? (
                        <Laptop className="w-5 h-5" />
                      ) : (
                        <Globe className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-100">{platformInfo.displayName}</span>
                        {platformInfo.isDesktop && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-sans font-bold uppercase bg-emerald-950/70 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                            <CheckCircle2 className="w-2.5 h-2.5" /> Enquadramento Auto
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                        Monitor {platformInfo.resolution.screenWidth}×{platformInfo.resolution.screenHeight} ({platformInfo.resolution.aspectRatio})
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      id="btn-redetect-desktop-res"
                      onClick={handleRedetectAndFrame}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/50 text-cyan-200 font-sans text-xs font-bold rounded-lg"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isFramingSuccess ? 'animate-spin' : ''}`} />
                      <span>{isFramingSuccess ? 'Enquadrado!' : 'Reenquadrar'}</span>
                    </button>
                    <button
                      onClick={() => handleForcePlatform(null)}
                      className="px-2.5 py-1.5 text-[11px] font-sans rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                    >
                      Auto
                    </button>
                  </div>
                </div>
              </div>

              {/* Desktop Window Controls (Electron) or Offline Download (Web) */}
              {window.desktopAPI?.isElectron ? (
                <div className="p-4 rounded-xl border border-emerald-500/35 bg-gradient-to-r from-emerald-950/35 via-slate-900/90 to-slate-950/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Monitor className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div>
                      <div className="text-sm font-bold text-slate-100">Versão Desktop Windows (Offline)</div>
                      <div className="text-xs text-slate-400 font-sans">Atalhos: F11 ou Alt+Enter para Tela Cheia • Execução local sem navegador</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => window.desktopAPI?.toggleFullscreen()}
                      className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 font-sans font-bold uppercase tracking-wider text-xs rounded-lg"
                    >
                      Tela Cheia
                    </button>
                    <button
                      onClick={() => window.desktopAPI?.minimizeWindow()}
                      className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-sans font-bold uppercase tracking-wider text-xs rounded-lg"
                    >
                      Minimizar
                    </button>
                    <button
                      onClick={() => window.desktopAPI?.quitApp()}
                      className="px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white font-sans font-bold uppercase tracking-wider text-xs rounded-lg"
                    >
                      Sair
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-amber-500/35 bg-gradient-to-r from-amber-950/35 via-slate-900/90 to-slate-950/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Download className="w-5 h-5 text-amber-400 shrink-0" />
                    <div>
                      <div className="text-sm font-bold text-slate-100">Baixar Jogo Offline</div>
                      <div className="text-xs text-slate-400 font-sans">Pacote portátil .html (atalho: AA DD 22)</div>
                    </div>
                  </div>
                  <button
                    id="btn-download-game-options"
                    onClick={async () => {
                      AudioManager.playSound('apply');
                      const res = await downloadGamePackage();
                      setResolutionFeedback(
                        res.pwaPrompted
                          ? 'Instalação do Aplicativo solicitada!'
                          : 'Pacote offline (.html) baixado com sucesso!'
                      );
                      setTimeout(() => setResolutionFeedback(null), 4000);
                    }}
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-sans font-bold uppercase tracking-wider text-xs rounded-lg flex items-center gap-2 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Baixar</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 md:px-8 py-3.5 border-t border-slate-800 bg-slate-950/70">
          <div className="flex items-center gap-3">
            <button
              id="btn-reset-settings"
              onClick={handleReset}
              className="flex items-center gap-2 text-slate-400 hover:text-slate-200 transition-colors text-xs uppercase tracking-widest font-sans"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar Padrões</span>
            </button>
            <AnimatePresence>
              {saveToast && (
                <motion.span
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  className="text-xs text-emerald-400 flex items-center gap-1 font-sans"
                >
                  <Check className="w-3.5 h-3.5" />
                  Restaurado!
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          <button
            id="btn-confirm-settings"
            onClick={handleClose}
            className="flex items-center gap-2 px-6 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-full font-bold uppercase tracking-widest text-xs transition-all hover:scale-105"
          >
            <Check className="w-4 h-4" />
            Concluir
          </button>
        </div>
      </div>
    </motion.div>
  );
}
