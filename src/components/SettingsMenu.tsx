import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  SettingsManager, 
  AudioSettings, 
  VideoGraphicsSettings, 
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
  Download
} from 'lucide-react';
import { downloadGamePackage } from '../utils/gameDownloader';
import { 
  detectPlatform, 
  registerAndApplyDesktopFraming, 
  setForcePlatformMode, 
  PlatformDetection 
} from '../utils/platformDetection';

interface SettingsMenuProps {
  onClose: () => void;
}

type TabType = 'audio' | 'graphics' | 'interface';

export function SettingsMenu({ onClose }: SettingsMenuProps) {
  const [activeTab, setActiveTab] = useState<TabType>('graphics');
  const [audio, setAudio] = useState<AudioSettings>(DEFAULT_AUDIO_SETTINGS);
  const [graphics, setGraphics] = useState<VideoGraphicsSettings>(DEFAULT_VIDEO_GRAPHICS_SETTINGS);
  const [saveToast, setSaveToast] = useState(false);
  const [platformInfo, setPlatformInfo] = useState<PlatformDetection>(() => detectPlatform());
  const [isFramingSuccess, setIsFramingSuccess] = useState(false);
  const [customWInput, setCustomWInput] = useState<string>('1600');
  const [customHInput, setCustomHInput] = useState<string>('900');
  const [resolutionFeedback, setResolutionFeedback] = useState<string | null>(null);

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
    window.addEventListener('platform-changed', handlePlatformChange);
    window.addEventListener('desktop-framing-applied', handlePlatformChange);
    return () => {
      window.removeEventListener('platform-changed', handlePlatformChange);
      window.removeEventListener('desktop-framing-applied', handlePlatformChange);
    };
  }, []);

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

  const handleApplyQualityPreset = (preset: 'ultra' | 'high' | 'medium' | 'low' | 'max_performance') => {
    AudioManager.playSound('apply');
    let updated: Partial<VideoGraphicsSettings> = {};
    if (preset === 'max_performance') {
      updated = {
        renderQuality: 'max_performance',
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
    AudioManager.playSound('apply');
    if (enabled) {
      handleApplyQualityPreset('max_performance');
    } else {
      handleApplyQualityPreset('high');
    }
  };

  const handleResolutionPreset = (preset: '4k' | '1440p' | '1080p' | '900p' | '720p' | '540p', w?: number, h?: number) => {
    AudioManager.playSound('select');
    const scaleMap: Record<string, number> = {
      '4k': 2.0,
      '1440p': 1.5,
      '1080p': 1.0,
      '900p': 0.85,
      '720p': 0.75,
      '540p': 0.5,
    };
    const resDims: Record<string, [number, number]> = {
      '4k': [3840, 2160],
      '1440p': [2560, 1440],
      '1080p': [1920, 1080],
      '900p': [1600, 900],
      '720p': [1280, 720],
      '540p': [960, 540],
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
    setResolutionFeedback(`Resolução real alterada para ${targetW}×${targetH} (${preset.toUpperCase()})`);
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

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8 bg-black/80 backdrop-blur-md font-serif select-none"
    >
      <div 
        id="settings-modal"
        className="w-full max-w-4xl bg-slate-900/95 border border-slate-700/80 rounded-2xl shadow-[0_0_50px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 md:px-8 py-5 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <Sliders className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-xl md:text-2xl font-bold tracking-widest text-slate-100 uppercase">
                Configurações &amp; Gráficos
              </h2>
              <p className="text-xs text-slate-400 font-sans tracking-wide">
                Ajuste resolução, V-Sync, taxa de quadros, som e efeitos visuais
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

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-800/90 bg-slate-950/30 px-6 md:px-8 gap-2 overflow-x-auto">
          <button
            id="tab-graphics-btn"
            onClick={() => { AudioManager.playSound('select'); setActiveTab('graphics'); }}
            className={`flex items-center gap-2.5 py-3.5 px-4 text-sm uppercase tracking-wider font-semibold border-b-2 transition-all whitespace-nowrap ${
              activeTab === 'graphics'
                ? 'border-amber-400 text-amber-300 bg-amber-400/5'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
            }`}
          >
            <Monitor className="w-4 h-4" />
            <span>Vídeo &amp; Gráficos (Resolução, V-Sync)</span>
          </button>

          <button
            id="tab-audio-btn"
            onClick={() => { AudioManager.playSound('select'); setActiveTab('audio'); }}
            className={`flex items-center gap-2.5 py-3.5 px-4 text-sm uppercase tracking-wider font-semibold border-b-2 transition-all whitespace-nowrap ${
              activeTab === 'audio'
                ? 'border-amber-400 text-amber-300 bg-amber-400/5'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
            }`}
          >
            <Volume2 className="w-4 h-4" />
            <span>Áudio &amp; Som</span>
          </button>

          <button
            id="tab-interface-btn"
            onClick={() => { AudioManager.playSound('select'); setActiveTab('interface'); }}
            className={`flex items-center gap-2.5 py-3.5 px-4 text-sm uppercase tracking-wider font-semibold border-b-2 transition-all whitespace-nowrap ${
              activeTab === 'interface'
                ? 'border-amber-400 text-amber-300 bg-amber-400/5'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
            }`}
          >
            <Eye className="w-4 h-4" />
            <span>Interface &amp; Efeitos</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
          {/* TAB 1: GRAPHICS & VIDEO (RESOLUTION, V-SYNC, FPS, PRESETS) */}
          {activeTab === 'graphics' && (
            <div className="space-y-6">
              {/* DESKTOP & NATIVEFIER ENVIRONMENT / SCREEN FRAMING */}
              <div className={`p-5 rounded-2xl border transition-all ${
                platformInfo.isDesktop
                  ? 'bg-gradient-to-r from-cyan-950/70 via-slate-900/90 to-slate-950/80 border-cyan-500/50 shadow-[0_0_25px_rgba(6,182,212,0.15)]'
                  : 'bg-slate-950/60 border-slate-800'
              }`}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className={`p-2.5 rounded-xl border ${
                      platformInfo.isDesktop
                        ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.4)]'
                        : 'bg-slate-800 border-slate-700 text-slate-300'
                    }`}>
                      {platformInfo.isNativefier ? (
                        <Monitor className="w-6 h-6" />
                      ) : platformInfo.isDesktop ? (
                        <Laptop className="w-6 h-6" />
                      ) : (
                        <Globe className="w-6 h-6" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-slate-100 tracking-wide font-serif">
                          Ambiente de Execução: {platformInfo.displayName}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-sans font-extrabold uppercase tracking-wider ${
                          platformInfo.isDesktop
                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}>
                          {platformInfo.isDesktop ? 'DESKTOP ATIVO' : 'NAVEGADOR WEB'}
                        </span>
                        {platformInfo.isDesktop && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-sans font-bold uppercase tracking-wider bg-emerald-950/70 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                            <CheckCircle2 className="w-2.5 h-2.5" /> Enquadramento Automático
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-slate-300 font-sans mt-1">
                        {platformInfo.isDesktop
                          ? 'O jogo detectou a execução em Desktop/Nativefier e aplicou o enquadramento proporcional de acordo com a resolução da sua tela.'
                          : 'O jogo está em execução no navegador web. Ao executar pelo Nativefier ou aplicativo Desktop, o jogo detecta e enquadra na tela automaticamente.'}
                      </div>

                      {/* Display Detected Stats */}
                      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
                        <div className="bg-slate-900/80 border border-slate-800 px-2.5 py-1.5 rounded-lg">
                          <span className="text-slate-400 block text-[9px] uppercase font-sans">Monitor</span>
                          <strong className="text-cyan-300">{platformInfo.resolution.screenWidth} × {platformInfo.resolution.screenHeight}</strong>
                        </div>
                        <div className="bg-slate-900/80 border border-slate-800 px-2.5 py-1.5 rounded-lg">
                          <span className="text-slate-400 block text-[9px] uppercase font-sans">Proporção</span>
                          <strong className="text-purple-300">{platformInfo.resolution.aspectRatio}</strong>
                        </div>
                        <div className="bg-slate-900/80 border border-slate-800 px-2.5 py-1.5 rounded-lg">
                          <span className="text-slate-400 block text-[9px] uppercase font-sans">Janela Interna</span>
                          <strong className="text-amber-300">{platformInfo.resolution.windowWidth} × {platformInfo.resolution.windowHeight}</strong>
                        </div>
                        <div className="bg-slate-900/80 border border-slate-800 px-2.5 py-1.5 rounded-lg">
                          <span className="text-slate-400 block text-[9px] uppercase font-sans">Resolução Atual</span>
                          <strong className="text-emerald-300">
                            {graphics.customWidth || Math.round(1600 * graphics.resolutionScale)} × {graphics.customHeight || Math.round(900 * graphics.resolutionScale)}
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row md:flex-col gap-2 shrink-0 self-end md:self-center">
                    <button
                      id="btn-redetect-desktop-res"
                      onClick={handleRedetectAndFrame}
                      className="flex items-center justify-center gap-2 px-4 py-2 bg-cyan-950/80 hover:bg-cyan-900/80 border border-cyan-500/60 hover:border-cyan-400 text-cyan-200 font-sans text-xs font-bold rounded-xl transition-all shadow-[0_0_12px_rgba(6,182,212,0.15)]"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isFramingSuccess ? 'animate-spin' : ''}`} />
                      <span>{isFramingSuccess ? 'Enquadrado!' : 'Reenquadrar Tela'}</span>
                    </button>

                    {/* Mode simulation selector for testing or forcing */}
                    <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 text-[10px]">
                      <span className="text-slate-500 px-1 font-sans">Simular:</span>
                      <button
                        onClick={() => handleForcePlatform(null)}
                        className={`px-2 py-1 rounded-lg transition-all font-sans ${
                          localStorage.getItem('knight_force_platform') === null
                            ? 'bg-slate-700 text-white font-bold'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                        title="Detecção Automática do Sistema"
                      >
                        Auto
                      </button>
                      <button
                        onClick={() => handleForcePlatform('nativefier')}
                        className={`px-2 py-1 rounded-lg transition-all font-sans ${
                          localStorage.getItem('knight_force_platform') === 'nativefier' || (platformInfo.isNativefier && !localStorage.getItem('knight_force_platform'))
                            ? 'bg-cyan-500 text-slate-950 font-bold'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                        title="Simular/Ativar Nativefier"
                      >
                        Nativefier
                      </button>
                      <button
                        onClick={() => handleForcePlatform('desktop')}
                        className={`px-2 py-1 rounded-lg transition-all font-sans ${
                          localStorage.getItem('knight_force_platform') === 'desktop'
                            ? 'bg-purple-500 text-slate-950 font-bold'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                        title="Simular/Ativar Desktop Geral"
                      >
                        Desktop
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* DOWNLOAD & INSTALL GAME CARD (SECRET CODE AA DD 22) */}
              <div className="p-5 rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-950/40 via-slate-900/90 to-slate-950/80 shadow-[0_0_20px_rgba(245,158,11,0.15)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="p-2.5 rounded-xl border bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-sm">
                    <Download className="w-6 h-6 text-amber-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold text-slate-100 tracking-wide font-serif">
                        Baixar &amp; Instalar Jogo Offline
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40 uppercase tracking-wider">
                        Atalho: AA DD 22
                      </span>
                    </div>
                    <div className="text-xs text-slate-300 font-sans mt-1">
                      Instale o jogo diretamente no seu computador/celular ou baixe o pacote portátil .html para jogar offline quando quiser.
                    </div>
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
                  className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-bold uppercase tracking-wider text-xs rounded-xl shadow-[0_0_20px_rgba(245,158,11,0.35)] transition-all flex items-center gap-2 self-start sm:self-auto flex-shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>Baixar Jogo Agora</span>
                </button>
              </div>

              {/* MAXIMUM OPTIMIZATION HERO CARD */}
              <div className={`p-5 rounded-2xl border transition-all ${
                graphics.maxOptimization
                  ? 'bg-gradient-to-r from-emerald-950/80 via-slate-900/90 to-teal-950/70 border-emerald-400 shadow-[0_0_25px_rgba(16,185,129,0.25)]'
                  : 'bg-gradient-to-r from-amber-950/40 via-slate-900/80 to-slate-950/70 border-amber-500/40'
              }`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className={`p-2.5 rounded-xl border ${
                      graphics.maxOptimization
                        ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.5)]'
                        : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    }`}>
                      <Zap className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold text-slate-100 tracking-wide font-serif">
                          MODO OTIMIZAÇÃO MÁXIMA
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-sans font-extrabold uppercase tracking-wider ${
                          graphics.maxOptimization
                            ? 'bg-emerald-500 text-slate-950 animate-pulse'
                            : 'bg-slate-800 text-slate-400'
                        }`}>
                          {graphics.maxOptimization ? 'ATIVADO' : 'DESATIVADO'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 font-sans mt-1">
                        Otimização extrema para rodar liso a 60+ FPS em qualquer PC ou celular fraco.
                      </div>
                      <div className="text-[11px] text-slate-400 font-sans mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                        <span className="flex items-center gap-1">✓ Sem sombras pesadas do Canvas</span>
                        <span className="flex items-center gap-1">✓ Fundo ultrarrápido</span>
                        <span className="flex items-center gap-1">✓ Resolução otimizada</span>
                        <span className="flex items-center gap-1">✓ Partículas essenciais</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <button
                      id="btn-toggle-max-opt"
                      onClick={() => handleToggleMaxOptimization(!graphics.maxOptimization)}
                      className={`px-4 py-2.5 rounded-xl text-xs font-serif uppercase tracking-wider font-bold transition-all border ${
                        graphics.maxOptimization
                          ? 'bg-emerald-500 text-slate-950 border-emerald-300 hover:bg-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.4)]'
                          : 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.2)]'
                      }`}
                    >
                      {graphics.maxOptimization ? '⚡ Otimização Ativa' : '⚡ Ativar Otimização Máxima'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick Preset Row */}
              <div className="bg-gradient-to-r from-amber-950/30 via-slate-900/80 to-slate-950/60 border border-amber-500/30 p-5 rounded-2xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5">
                    <Flame className="w-5 h-5 text-amber-400" />
                    <div>
                      <div className="text-base text-slate-100 font-semibold tracking-wide">
                        Predefinição Rápida de Desempenho
                      </div>
                      <div className="text-xs text-slate-400 font-sans">
                        Configura resolução, partículas, efeitos e taxa de quadros em 1 clique
                      </div>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <button
                    id="btn-preset-max-performance"
                    onClick={() => handleApplyQualityPreset('max_performance')}
                    className={`py-2.5 px-2 rounded-xl border text-xs font-serif uppercase tracking-wider transition-all flex flex-col items-center justify-center gap-1 col-span-2 sm:col-span-1 ${
                      graphics.renderQuality === 'max_performance' || graphics.maxOptimization
                        ? 'bg-emerald-500 text-slate-950 font-bold border-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.4)]'
                        : 'bg-emerald-950/40 border-emerald-700/50 text-emerald-300 hover:bg-emerald-900/60'
                    }`}
                  >
                    <span className="font-bold text-center leading-tight">⚡ Máx. Otimização</span>
                  </button>

                  {(['ultra', 'high', 'medium', 'low'] as const).map((preset) => (
                    <button
                      key={preset}
                      id={`btn-preset-${preset}`}
                      onClick={() => handleApplyQualityPreset(preset)}
                      className={`py-2.5 px-2 rounded-xl border text-xs font-serif uppercase tracking-wider transition-all flex flex-col items-center justify-center gap-1 ${
                        graphics.renderQuality === preset && !graphics.maxOptimization
                          ? 'bg-amber-500 text-slate-950 font-bold border-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.3)]'
                          : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <span className="font-bold text-center leading-tight">
                        {preset === 'ultra' ? 'Ultra' : preset === 'high' ? 'Alto' : preset === 'medium' ? 'Médio' : 'Baixo'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* EXTREME OPTIMIZATION TOGGLES */}
              <div className="bg-slate-950/50 border border-slate-800/80 p-5 rounded-2xl space-y-4">
                <div className="flex items-center gap-2.5">
                  <Gauge className="w-5 h-5 text-emerald-400" />
                  <div>
                    <div className="text-base text-slate-100 font-semibold tracking-wide">
                      Recursos de Alto Ganho de Desempenho (FPS)
                    </div>
                    <div className="text-xs text-slate-400 font-sans">
                      Ajustes finos para anular gargalos pesados da CPU e GPU
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-slate-900/70 border border-slate-800 p-3.5 rounded-xl flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-slate-200">Desativar Sombras do Canvas</div>
                      <div className="text-xs text-slate-400 font-sans">Elimina blur de sombras pesadas</div>
                    </div>
                    <input
                      id="checkbox-disable-shadows"
                      type="checkbox"
                      checked={!!graphics.disableCanvasShadows || !!graphics.maxOptimization}
                      onChange={(e) => handleGraphicsChange('disableCanvasShadows', e.target.checked)}
                      className="w-5 h-5 rounded bg-slate-800 border-slate-700 text-emerald-500 focus:ring-emerald-400 cursor-pointer"
                    />
                  </div>

                  <div className="bg-slate-900/70 border border-slate-800 p-3.5 rounded-xl flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-slate-200">Fundo Ultrarrápido</div>
                      <div className="text-xs text-slate-400 font-sans">Fundo limpo sem loops de luz</div>
                    </div>
                    <input
                      id="checkbox-simplified-bg"
                      type="checkbox"
                      checked={!!graphics.simplifiedBackground || !!graphics.maxOptimization}
                      onChange={(e) => handleGraphicsChange('simplifiedBackground', e.target.checked)}
                      className="w-5 h-5 rounded bg-slate-800 border-slate-700 text-emerald-500 focus:ring-emerald-400 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* REAL RESOLUTION & CUSTOM RESOLUTION SECTION */}
              <div className="bg-slate-950/50 border border-slate-800/80 p-5 rounded-2xl space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Tv className="w-6 h-6 text-sky-400 shrink-0" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base text-slate-100 font-semibold tracking-wide">
                          Resolução Real do Jogo
                        </span>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/40">
                          {graphics.customWidth || Math.round(1600 * graphics.resolutionScale)} × {graphics.customHeight || Math.round(900 * graphics.resolutionScale)} px
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 font-sans mt-0.5">
                        Altera fisicamente os pixels reais de renderização do jogo no Canvas.
                      </div>
                    </div>
                  </div>

                  {resolutionFeedback && (
                    <div className="text-xs font-medium text-emerald-300 bg-emerald-950/80 border border-emerald-500/50 px-3 py-1.5 rounded-xl animate-pulse">
                      {resolutionFeedback}
                    </div>
                  )}
                </div>

                {/* Standard Real Resolution Buttons */}
                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-2 uppercase tracking-wider flex items-center gap-1.5">
                    <Maximize className="w-3.5 h-3.5 text-sky-400" />
                    <span>Resoluções Padrão (16:9)</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                    {[
                      { id: '4k', label: '4K Ultra HD', w: 3840, h: 2160, desc: '3840 × 2160' },
                      { id: '1440p', label: '1440p QHD', w: 2560, h: 1440, desc: '2560 × 1440' },
                      { id: '1080p', label: '1080p Full HD', w: 1920, h: 1080, desc: '1920 × 1080' },
                      { id: '900p', label: '900p HD+', w: 1600, h: 900, desc: '1600 × 900' },
                      { id: '720p', label: '720p HD', w: 1280, h: 720, desc: '1280 × 720' },
                      { id: '540p', label: '540p SD', w: 960, h: 540, desc: '960 × 540' },
                    ].map((res) => {
                      const curW = graphics.customWidth || Math.round(1600 * graphics.resolutionScale);
                      const curH = graphics.customHeight || Math.round(900 * graphics.resolutionScale);
                      const isSelected = curW === res.w && curH === res.h;
                      return (
                        <button
                          key={res.id}
                          id={`btn-res-${res.id}`}
                          onClick={() => handleResolutionPreset(res.id as any, res.w, res.h)}
                          className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center justify-center gap-0.5 ${
                            isSelected
                              ? 'bg-sky-500 text-slate-950 border-sky-300 font-bold shadow-[0_0_15px_rgba(14,165,233,0.4)] ring-2 ring-sky-400/40'
                              : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white hover:border-slate-700'
                          }`}
                        >
                          <div className="text-xs font-serif font-bold uppercase tracking-wide">{res.label}</div>
                          <div className={`text-[11px] font-mono ${isSelected ? 'text-slate-950 font-bold' : 'text-slate-400'}`}>
                            {res.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Additional / Monitor Aspect Ratio Options */}
                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-2 uppercase tracking-wider flex items-center gap-1.5">
                    <Scale className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Resoluções de Monitores &amp; Laptops Específicos</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { label: 'Laptop 1366×768', w: 1366, h: 768, aspect: '16:9' },
                      { label: 'Monitor 1680×1050', w: 1680, h: 1050, aspect: '16:10' },
                      { label: 'MacBook 1920×1200', w: 1920, h: 1200, aspect: '16:10' },
                      { label: 'UltraWide 2560×1080', w: 2560, h: 1080, aspect: '21:9' },
                    ].map((alt) => {
                      const curW = graphics.customWidth || Math.round(1600 * graphics.resolutionScale);
                      const curH = graphics.customHeight || Math.round(900 * graphics.resolutionScale);
                      const isSelected = curW === alt.w && curH === alt.h;
                      return (
                        <button
                          key={`${alt.w}x${alt.h}`}
                          onClick={() => handleApplyCustomResolution(alt.w, alt.h)}
                          className={`p-2.5 rounded-xl border text-left transition-all ${
                            isSelected
                              ? 'bg-indigo-600 text-white border-indigo-400 font-bold shadow-[0_0_12px_rgba(99,102,241,0.3)]'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800/80 hover:text-white'
                          }`}
                        >
                          <div className="text-xs font-sans font-semibold">{alt.label}</div>
                          <div className="text-[10px] text-slate-400 font-mono flex justify-between">
                            <span>{alt.w} × {alt.h}</span>
                            <span className="text-indigo-400 font-sans">{alt.aspect}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* CUSTOM USER RESOLUTION INPUT */}
                <div className="bg-slate-900/90 border border-slate-800/90 p-4 rounded-xl space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-sky-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Sliders className="w-3.5 h-3.5 text-sky-400" />
                        <span>Resolução Personalizada (Digite qualquer largura x altura)</span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-sans mt-0.5">
                        Insira a resolução exata que você deseja aplicar ao jogo.
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-400">L:</span>
                      <input
                        id="input-custom-res-width"
                        type="number"
                        min="320"
                        max="7680"
                        step="1"
                        value={customWInput}
                        onChange={(e) => setCustomWInput(e.target.value)}
                        placeholder="Largura (ex: 1920)"
                        className="w-28 sm:w-32 bg-slate-950 border border-slate-700 focus:border-sky-400 rounded-lg px-3 py-1.5 text-sm font-mono text-white text-center focus:outline-none"
                      />
                      <span className="text-slate-400 font-bold">×</span>
                      <span className="text-xs font-mono text-slate-400">A:</span>
                      <input
                        id="input-custom-res-height"
                        type="number"
                        min="240"
                        max="4320"
                        step="1"
                        value={customHInput}
                        onChange={(e) => setCustomHInput(e.target.value)}
                        placeholder="Altura (ex: 1080)"
                        className="w-28 sm:w-32 bg-slate-950 border border-slate-700 focus:border-sky-400 rounded-lg px-3 py-1.5 text-sm font-mono text-white text-center focus:outline-none"
                      />
                      <span className="text-xs font-mono text-slate-400">px</span>
                    </div>

                    <button
                      id="btn-apply-custom-res"
                      onClick={() => handleApplyCustomResolution()}
                      className="px-4 py-2 bg-gradient-to-r from-sky-600 to-cyan-500 hover:from-sky-500 hover:to-cyan-400 text-slate-950 font-sans font-bold text-xs rounded-lg transition-all shadow-[0_0_12px_rgba(14,165,233,0.3)] flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Aplicar Resolução</span>
                    </button>

                    {/* Quick Native Monitor Button */}
                    <button
                      id="btn-apply-native-monitor-res"
                      onClick={() => {
                        const sw = window.screen?.width || window.innerWidth;
                        const sh = window.screen?.height || window.innerHeight;
                        handleApplyCustomResolution(sw, sh);
                      }}
                      className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 hover:border-slate-600 text-xs font-sans rounded-lg transition-all flex items-center gap-1.5"
                      title="Usar a resolução nativa do seu monitor atual"
                    >
                      <Monitor className="w-3.5 h-3.5 text-sky-400" />
                      <span>Usar Resolução do Monitor ({typeof window !== 'undefined' ? `${window.screen?.width || 1920}×${window.screen?.height || 1080}` : 'Nativa'})</span>
                    </button>
                  </div>
                </div>

                {/* Scaling Factor Slider */}
                <div className="pt-1">
                  <div className="flex justify-between text-xs text-slate-400 font-sans mb-1.5">
                    <span>Ajuste Rápido de Escala: {Math.round(graphics.resolutionScale * 100)}%</span>
                    <span className="font-mono text-sky-400">
                      {graphics.customWidth || Math.round(1600 * graphics.resolutionScale)}×{graphics.customHeight || Math.round(900 * graphics.resolutionScale)}px
                    </span>
                  </div>
                  <input
                    id="slider-resolution-scale"
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.05"
                    value={graphics.resolutionScale}
                    onChange={(e) => {
                      const scale = parseFloat(e.target.value);
                      const targetW = Math.round(1600 * scale);
                      const targetH = Math.round(900 * scale);
                      setCustomWInput(String(targetW));
                      setCustomHInput(String(targetH));
                      handleGraphicsChange('resolutionScale', scale);
                      handleGraphicsChange('resolutionPreset', 'custom');
                      handleGraphicsChange('customWidth', targetW);
                      handleGraphicsChange('customHeight', targetH);
                    }}
                    className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-400"
                  />
                </div>
              </div>

              {/* VSYNC & TARGET FPS SECTION */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* V-Sync */}
                <div className="bg-slate-950/50 border border-slate-800/80 p-5 rounded-2xl flex flex-col justify-between space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <Layers className="w-5 h-5 text-emerald-400" />
                      <div>
                        <div className="text-base text-slate-100 font-semibold tracking-wide">
                          Sincronização Vertical (V-Sync)
                        </div>
                        <div className="text-xs text-slate-400 font-sans mt-0.5">
                          Elimina cortes de tela (tearing) e sincroniza a taxa com seu monitor
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex rounded-xl bg-slate-900 border border-slate-700 p-1 w-full">
                    <button
                      id="btn-vsync-on"
                      onClick={() => handleGraphicsChange('vsync', true)}
                      className={`flex-1 py-2 text-xs font-sans uppercase tracking-wider rounded-lg font-bold transition-all ${
                        graphics.vsync
                          ? 'bg-emerald-500 text-slate-950 shadow'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Ativado (Recomendado)
                    </button>
                    <button
                      id="btn-vsync-off"
                      onClick={() => handleGraphicsChange('vsync', false)}
                      className={`flex-1 py-2 text-xs font-sans uppercase tracking-wider rounded-lg font-bold transition-all ${
                        !graphics.vsync
                          ? 'bg-rose-500 text-slate-950 shadow'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Desativado (Baixa Latência)
                    </button>
                  </div>
                </div>

                {/* FPS Limiter */}
                <div className="bg-slate-950/50 border border-slate-800/80 p-5 rounded-2xl flex flex-col justify-between space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <Gauge className="w-5 h-5 text-amber-400" />
                      <div>
                        <div className="text-base text-slate-100 font-semibold tracking-wide">
                          Limite de FPS (Taxa de Quadros)
                        </div>
                        <div className="text-xs text-slate-400 font-sans mt-0.5">
                          Limite máximo de quadros por segundo
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-amber-400">
                      {graphics.targetFps === 0 ? 'ILIMITADO' : `${graphics.targetFps} FPS`}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1 bg-slate-900 border border-slate-700 p-1 rounded-xl">
                    {[30, 60, 120, 144, 0].map((fpsVal) => (
                      <button
                        key={fpsVal}
                        id={`btn-target-fps-${fpsVal}`}
                        onClick={() => handleGraphicsChange('targetFps', fpsVal)}
                        className={`py-1.5 text-xs font-sans uppercase tracking-wider rounded-lg transition-all ${
                          graphics.targetFps === fpsVal
                            ? 'bg-amber-500 text-slate-950 font-bold shadow'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {fpsVal === 0 ? 'Max' : `${fpsVal}`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* DISPLAY MODE & TEXTURE SMOOTHING */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Display Aspect Ratio Mode */}
                <div className="bg-slate-950/50 border border-slate-800/80 p-5 rounded-2xl space-y-3">
                  <div className="flex items-center gap-2.5">
                    <Maximize2 className="w-5 h-5 text-purple-400" />
                    <div>
                      <div className="text-base text-slate-100 font-semibold tracking-wide">
                        Modo de Enquadramento
                      </div>
                      <div className="text-xs text-slate-400 font-sans">
                        Proporção de aspecto da tela de jogo
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1 bg-slate-900 border border-slate-700 p-1 rounded-xl">
                    {[
                      { id: 'fit', label: '16:9 Cinema' },
                      { id: 'fill', label: 'Preencher' },
                      { id: 'stretch', label: 'Esticar' }
                    ].map((mode) => (
                      <button
                        key={mode.id}
                        id={`btn-display-mode-${mode.id}`}
                        onClick={() => handleGraphicsChange('displayMode', mode.id as any)}
                        className={`py-1.5 text-xs font-sans uppercase tracking-wider rounded-lg transition-all ${
                          graphics.displayMode === mode.id
                            ? 'bg-purple-500 text-slate-950 font-bold shadow'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Texture Smoothing */}
                <div className="bg-slate-950/50 border border-slate-800/80 p-5 rounded-2xl flex items-center justify-between">
                  <div>
                    <div className="text-base text-slate-100 font-semibold tracking-wide">
                      Filtro de Textura &amp; Suavização
                    </div>
                    <div className="text-xs text-slate-400 font-sans">
                      {graphics.imageSmoothing ? 'Bilinear Suave (Cinemático)' : 'Pixel Art Nítido (Crisp / Nearest)'}
                    </div>
                  </div>
                  <button
                    id="btn-toggle-smoothing"
                    onClick={() => handleGraphicsChange('imageSmoothing', !graphics.imageSmoothing)}
                    className={`px-4 py-2 text-xs font-sans uppercase tracking-wider rounded-xl font-bold border transition-all ${
                      graphics.imageSmoothing
                        ? 'bg-cyan-950/60 border-cyan-500/60 text-cyan-200 shadow-[0_0_10px_rgba(6,182,212,0.2)]'
                        : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:bg-slate-700'
                    }`}
                  >
                    {graphics.imageSmoothing ? 'Suave' : 'Nítido'}
                  </button>
                </div>
              </div>

              {/* Particle Quality */}
              <div className="bg-slate-950/40 border border-slate-800/70 p-5 rounded-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-base text-slate-100 font-semibold tracking-wide">
                      Densidade de Partículas
                    </div>
                    <div className="text-xs text-slate-400 font-sans">
                      Impacta faíscas de lâmina, esporos de cura e poeira do abismo
                    </div>
                  </div>
                  <div className="flex rounded-lg bg-slate-900 border border-slate-700 p-1">
                    {(['off', 'low', 'medium', 'high'] as const).map((q) => (
                      <button
                        key={q}
                        id={`btn-particles-${q}`}
                        onClick={() => handleGraphicsChange('particlesQuality', q)}
                        className={`px-2.5 py-1.5 text-xs font-sans uppercase tracking-wider rounded transition-all ${
                          graphics.particlesQuality === q
                            ? 'bg-amber-500 text-slate-950 font-bold shadow'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {q === 'off' ? 'Off (Mín.)' : q === 'low' ? 'Baixo' : q === 'medium' ? 'Médio' : 'Alto'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Screen Shake Intensity */}
              <div className="bg-slate-950/40 border border-slate-800/70 p-5 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Activity className="w-5 h-5 text-amber-400" />
                    <div>
                      <div className="text-base text-slate-100 font-semibold tracking-wide">
                        Tremor de Tela (Screen Shake)
                      </div>
                      <div className="text-xs text-slate-400 font-sans">
                        Intensidade do abalo da câmera durante impactos e golpes fortes
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-sm text-amber-300 w-16 text-right">
                    {graphics.screenShake === 0 ? 'Desligado' : `${Math.round(graphics.screenShake * 100)}%`}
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
              </div>

              {/* Hitstop Strength & Hit Flash */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-slate-950/40 border border-slate-800/70 p-4 rounded-xl">
                  <div className="text-sm text-slate-200 font-semibold mb-1">Pausa de Impacto (Hit-Stop)</div>
                  <div className="text-xs text-slate-400 font-sans mb-3">Congelamento ao acertar golpes</div>
                  <div className="flex rounded-lg bg-slate-900 border border-slate-700 p-1">
                    {(['off', 'reduced', 'normal'] as const).map((h) => (
                      <button
                        key={h}
                        id={`btn-hitstop-${h}`}
                        onClick={() => handleGraphicsChange('hitstopStrength', h)}
                        className={`flex-1 py-1 text-xs font-sans uppercase tracking-wider rounded transition-all ${
                          graphics.hitstopStrength === h
                            ? 'bg-amber-500 text-slate-950 font-bold shadow'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {h === 'off' ? 'Off' : h === 'reduced' ? 'Reduz.' : 'Normal'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-950/40 border border-slate-800/70 p-4 rounded-xl">
                  <div className="text-sm text-slate-200 font-semibold mb-1">Flash de Dano (Hit Flash)</div>
                  <div className="text-xs text-slate-400 font-sans mb-3">Brilho ao receber dano</div>
                  <div className="flex rounded-lg bg-slate-900 border border-slate-700 p-1">
                    {(['off', 'soft', 'normal'] as const).map((f) => (
                      <button
                        key={f}
                        id={`btn-flash-${f}`}
                        onClick={() => handleGraphicsChange('flashEffects', f)}
                        className={`flex-1 py-1 text-xs font-sans uppercase tracking-wider rounded transition-all ${
                          graphics.flashEffects === f
                            ? 'bg-amber-500 text-slate-950 font-bold shadow'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {f === 'off' ? 'Off' : f === 'soft' ? 'Suave' : 'Normal'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Atmosphere Color Grading */}
              <div className="bg-slate-950/40 border border-slate-800/70 p-5 rounded-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-base text-slate-100 font-semibold tracking-wide">
                      Filtro de Atmosfera (Color Grading)
                    </div>
                    <div className="text-xs text-slate-400 font-sans">
                      Tonalidade cromática da arena de batalha
                    </div>
                  </div>
                  <div className="flex rounded-lg bg-slate-900 border border-slate-700 p-1">
                    {(['off', 'classic', 'radiance', 'void'] as const).map((filter) => (
                      <button
                        key={filter}
                        id={`btn-filter-${filter}`}
                        onClick={() => handleGraphicsChange('atmosphereFilter', filter)}
                        className={`px-3 py-1.5 text-xs font-sans uppercase tracking-wider rounded transition-all ${
                          graphics.atmosphereFilter === filter
                            ? 'bg-amber-500 text-slate-950 font-bold shadow'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {filter === 'off' ? 'Off' : filter === 'classic' ? 'Clássico' : filter === 'radiance' ? 'Âmbar Dourado' : 'Abismo Escuro'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Toggle Switches: God Rays, Vignette */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-slate-950/40 border border-slate-800/70 p-4 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Sun className="w-4 h-4 text-amber-400" />
                    <div>
                      <div className="text-sm text-slate-200 font-semibold">Raios de Luz (God Rays)</div>
                      <div className="text-xs text-slate-400 font-sans">Flashes de luz volumétrica</div>
                    </div>
                  </div>
                  <input
                    id="checkbox-god-rays"
                    type="checkbox"
                    checked={graphics.godRays}
                    onChange={(e) => handleGraphicsChange('godRays', e.target.checked)}
                    className="w-5 h-5 rounded bg-slate-800 border-slate-700 text-amber-500 focus:ring-amber-400 cursor-pointer"
                  />
                </div>

                <div className="bg-slate-950/40 border border-slate-800/70 p-4 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Compass className="w-4 h-4 text-slate-400" />
                    <div>
                      <div className="text-sm text-slate-200 font-semibold">Vinheta Cinemática</div>
                      <div className="text-xs text-slate-400 font-sans">Bordas escuras atmosféricas</div>
                    </div>
                  </div>
                  <input
                    id="checkbox-vignette"
                    type="checkbox"
                    checked={graphics.vignette}
                    onChange={(e) => handleGraphicsChange('vignette', e.target.checked)}
                    className="w-5 h-5 rounded bg-slate-800 border-slate-700 text-amber-500 focus:ring-amber-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: AUDIO */}
          {activeTab === 'audio' && (
            <div className="space-y-6">
              {/* Master Volume */}
              <div className="bg-slate-950/40 border border-slate-800/70 p-5 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {audio.muted ? (
                      <VolumeX className="w-5 h-5 text-rose-400" />
                    ) : (
                      <Volume2 className="w-5 h-5 text-amber-400" />
                    )}
                    <div>
                      <div className="text-base text-slate-100 font-semibold tracking-wide">
                        Volume Geral
                      </div>
                      <div className="text-xs text-slate-400 font-sans">
                        Controla o volume global de todos os canais de áudio
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm text-amber-300 w-12 text-right">
                      {audio.muted ? 'MUDO' : `${Math.round(audio.masterVolume * 100)}%`}
                    </span>
                    <button
                      id="btn-toggle-mute"
                      onClick={() => handleAudioChange('muted', !audio.muted)}
                      className={`px-3 py-1 text-xs rounded uppercase tracking-wider font-sans border transition-all ${
                        audio.muted
                          ? 'bg-rose-950/60 border-rose-500/60 text-rose-200'
                          : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-700/60'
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
              <div className="bg-slate-950/40 border border-slate-800/70 p-5 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Music className="w-5 h-5 text-indigo-400" />
                    <div>
                      <div className="text-base text-slate-100 font-semibold tracking-wide">
                        Volume da Música
                      </div>
                      <div className="text-xs text-slate-400 font-sans">
                        Trilhas sinfônicas, harpas celestiais e temas de chefes
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-sm text-indigo-300 w-12 text-right">
                    {Math.round(audio.musicVolume * 100)}%
                  </span>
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
              <div className="bg-slate-950/40 border border-slate-800/70 p-5 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Sparkles className="w-5 h-5 text-emerald-400" />
                    <div>
                      <div className="text-base text-slate-100 font-semibold tracking-wide">
                        Efeitos Sonoros (SFX)
                      </div>
                      <div className="text-xs text-slate-400 font-sans">
                        Golpes de ferrão, passos, magias, aparadas e impactos
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm text-emerald-300 w-12 text-right">
                      {Math.round(audio.sfxVolume * 100)}%
                    </span>
                    <button
                      id="btn-test-sfx"
                      onClick={handleTestSfx}
                      className="px-3 py-1 text-xs rounded uppercase tracking-wider font-sans border border-slate-700 bg-slate-800/60 text-slate-300 hover:text-white hover:bg-slate-700/60 flex items-center gap-1.5 transition-all"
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

          {/* TAB 3: INTERFACE & CURSOR */}
          {activeTab === 'interface' && (
            <div className="space-y-6">
              {/* Damage Numbers */}
              <div className="bg-slate-950/40 border border-slate-800/70 p-5 rounded-xl flex items-center justify-between">
                <div>
                  <div className="text-base text-slate-100 font-semibold tracking-wide">
                    Números de Dano Flutuantes
                  </div>
                  <div className="text-xs text-slate-400 font-sans">
                    Exibe os valores numéricos de golpes comuns, feitiços e acertos críticos
                  </div>
                </div>
                <input
                  id="checkbox-damage-numbers"
                  type="checkbox"
                  checked={graphics.damageNumbers}
                  onChange={(e) => handleGraphicsChange('damageNumbers', e.target.checked)}
                  className="w-5 h-5 rounded bg-slate-800 border-slate-700 text-amber-500 focus:ring-amber-400 cursor-pointer"
                />
              </div>

              {/* Custom Cursor Effects */}
              <div className="bg-slate-950/40 border border-slate-800/70 p-5 rounded-xl flex items-center justify-between">
                <div>
                  <div className="text-base text-slate-100 font-semibold tracking-wide">
                    Efeitos &amp; Rastro do Cursor Personalizado
                  </div>
                  <div className="text-xs text-slate-400 font-sans">
                    Partículas de alma mística e cortes dinâmicos ao clicar com o mouse
                  </div>
                </div>
                <input
                  id="checkbox-cursor-trail"
                  type="checkbox"
                  checked={graphics.customCursorTrail}
                  onChange={(e) => handleGraphicsChange('customCursorTrail', e.target.checked)}
                  className="w-5 h-5 rounded bg-slate-800 border-slate-700 text-amber-500 focus:ring-amber-400 cursor-pointer"
                />
              </div>

              {/* Show FPS Display */}
              <div className="bg-slate-950/40 border border-slate-800/70 p-5 rounded-xl flex items-center justify-between">
                <div>
                  <div className="text-base text-slate-100 font-semibold tracking-wide">
                    Exibir Medidor de FPS
                  </div>
                  <div className="text-xs text-slate-400 font-sans">
                    Mostra a taxa de quadros por segundo no canto superior direito
                  </div>
                </div>
                <input
                  id="checkbox-show-fps"
                  type="checkbox"
                  checked={graphics.showFps}
                  onChange={(e) => handleGraphicsChange('showFps', e.target.checked)}
                  className="w-5 h-5 rounded bg-slate-800 border-slate-700 text-amber-500 focus:ring-amber-400 cursor-pointer"
                />
              </div>

              {/* Background Selection */}
              <div className="bg-slate-950/40 border border-slate-800/70 p-5 rounded-xl space-y-4">
                <div className="flex items-center gap-2.5">
                  <Layers className="w-5 h-5 text-indigo-400" />
                  <div>
                    <div className="text-base text-slate-100 font-semibold tracking-wide">
                      Fundo da Arena (Menu & Jogo)
                    </div>
                    <div className="text-xs text-slate-400 font-sans">
                      Escolha o fundo que será exibido durante suas batalhas e no menu
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'default', name: 'Padrão', achievementId: null, color: 'bg-slate-800' },
                    { id: 'pantheon', name: 'Panteão', achievementId: 'pantheon_clear', color: 'bg-amber-900/60' },
                    { id: 'radiance', name: 'Radiância', achievementId: 'defeat_radiance', color: 'bg-yellow-700/60' },
                    { id: 'atomic', name: 'Atômica', achievementId: 'defeat_atomic_radiance', color: 'bg-emerald-900/60' },
                    { id: 'void', name: 'Lorde da Lua', achievementId: 'defeat_moon', color: 'bg-purple-900/60' },
                    { id: 'eternal', name: 'Aura Eterna', achievementId: 'defeat_aura', color: 'bg-sky-900/60' },
                  ].map((bg) => {
                    const isUnlocked = !bg.achievementId || Achievements.getAchievements().find(a => a.id === bg.achievementId)?.unlocked;
                    const isSelected = graphics.selectedBackground === bg.id;

                    return (
                      <button
                        key={bg.id}
                        disabled={!isUnlocked}
                        onClick={() => {
                          AudioManager.playSound('select');
                          handleGraphicsChange('selectedBackground', bg.id as any);
                        }}
                        className={`relative p-3 rounded-xl border-2 transition-all flex flex-col items-center justify-center gap-2 overflow-hidden ${
                          isSelected 
                            ? 'border-amber-400 bg-amber-400/10' 
                            : isUnlocked 
                              ? 'border-slate-800 bg-slate-900 hover:border-slate-600' 
                              : 'border-slate-800/50 bg-slate-950 opacity-60 grayscale cursor-not-allowed'
                        }`}
                      >
                        <div className={`w-full h-8 rounded-lg ${bg.color} border border-white/10`} />
                        <span className={`text-[11px] font-bold uppercase tracking-wider ${isSelected ? 'text-amber-400' : 'text-slate-300'}`}>
                          {bg.name}
                        </span>
                        {!isUnlocked && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-[1px]">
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
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 md:px-8 py-4 border-t border-slate-800 bg-slate-950/70">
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
                  className="text-xs text-emerald-400 flex items-center gap-1.5 font-sans"
                >
                  <Check className="w-3.5 h-3.5" />
                  Padrões restaurados!
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          <button
            id="btn-confirm-settings"
            onClick={handleClose}
            className="flex items-center gap-2 px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-full font-bold uppercase tracking-widest text-xs transition-all hover:scale-105 shadow-md shadow-amber-500/20"
          >
            <Check className="w-4 h-4" />
            Salvar &amp; Concluir
          </button>
        </div>
      </div>
    </motion.div>
  );
}
