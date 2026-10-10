import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ControlsMenu } from './ControlsMenu';
import { GamepadMenu } from './GamepadMenu';
import { CharmMenu } from './Charms/CharmMenu';
import { MobileSettingsMenu } from './MobileSettingsMenu';
import { BossSelectionMenu } from './BossSelectionMenu';
import { SettingsMenu } from './SettingsMenu';
import { PantheonLeaderboardModal } from './Pantheon/PantheonLeaderboardModal';
import { PantheonAuthModal } from './Pantheon/PantheonAuthModal';
import { UpdatesModal } from './UpdatesModal';
import { AudioManager } from '../audio/AudioManager';
import { Sparkles, Sliders, Play, Smartphone, Monitor, Maximize, Settings2, Gamepad2, Swords, ChevronRight, Volume2, Keyboard, Download, FolderDown, Flame, Trophy, ShieldCheck, User, LogOut, Info, Laptop } from 'lucide-react';
import { downloadGamePackage } from '../utils/gameDownloader';
import { detectPlatform, PlatformDetection } from '../utils/platformDetection';
import { CharmManager } from '../charms/manager';
import { SettingsManager, isTouchDevice } from '../game/settings';
import { GamepadSystem, ConnectedGamepadInfo } from '../game/gamepadManager';
import { BossManager } from '../game/boss/BossRegistry';
import { PantheonManager } from '../game/pantheon/PantheonManager';
import { AccountManager } from '../game/pantheon/AccountManager';
import { AchievementsModal } from './Achievements/AchievementsModal';

export function StartScreen({ onStart }: { onStart: () => void; key?: string }) {
  const [showSettings, setShowSettings] = useState(false);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [showGamepadMenu, setShowGamepadMenu] = useState(false);
  const [showMobileSettings, setShowMobileSettings] = useState(false);
  const [showCharms, setShowCharms] = useState(false);
  const [showBossSelection, setShowBossSelection] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showUpdates, setShowUpdates] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isJustLoginModal, setIsJustLoginModal] = useState(false);
  const [currentUser, setCurrentUser] = useState(() => AccountManager.getCurrentUser());
  const [equippedCount, setEquippedCount] = useState(CharmManager.getState().equipped.length);
  const [touchEnabled, setTouchEnabled] = useState(SettingsManager.load().touchControls);
  const [detectedGamepads, setDetectedGamepads] = useState<ConnectedGamepadInfo[]>([]);
  const [showControllerPrompt, setShowControllerPrompt] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [platformInfo, setPlatformInfo] = useState<PlatformDetection>(() => detectPlatform());
  const menuButtonsRef = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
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

  useEffect(() => {
    let lastDirTime = 0;
    let prevButtons: boolean[] = [];

    const interval = setInterval(() => {
      if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
      const gamepads = navigator.getGamepads();
      let gp: Gamepad | null = null;
      for (let i = 0; i < gamepads.length; i++) {
        if (gamepads[i] && gamepads[i]!.connected) {
          gp = gamepads[i];
          break;
        }
      }

      if (!gp) return;

      const now = Date.now();
      const axisY = gp.axes[1] || (gp.buttons[12]?.pressed ? -1 : 0) || (gp.buttons[13]?.pressed ? 1 : 0);
      
      if (Math.abs(axisY) > 0.5 && now - lastDirTime > 250) {
        lastDirTime = now;
        AudioManager.playSound('select');
        setSelectedIndex(prev => {
          const total = touchEnabled ? 9 : 8;
          if (axisY > 0) return (prev + 1) % total;
          return (prev - 1 + total) % total;
        });
      }

      const btnA = gp.buttons[0]?.pressed;
      const prevA = prevButtons[0];
      prevButtons = gp.buttons.map(b => b.pressed);

      if (btnA && !prevA) {
        AudioManager.playSound('select');
        if (menuButtonsRef.current[selectedIndex]) {
          menuButtonsRef.current[selectedIndex]?.click();
        }
      }
    }, 100);

    return () => clearInterval(interval);
  }, [selectedIndex, touchEnabled]);

  const toggleTouchControls = () => {
    const settings = SettingsManager.load();
    settings.touchControls = !settings.touchControls;
    settings.touchExplicitlySet = true;
    SettingsManager.save(settings);
    setTouchEnabled(settings.touchControls);
  };

  const requestFullscreen = () => {
    window.dispatchEvent(new CustomEvent('toggle-fullscreen'));
  };

  const handleStart = () => {
    AudioManager.playSound('select');
    PantheonManager.cancelPantheon();
    if (touchEnabled) {
      requestFullscreen();
    }
    onStart();
  };

  const handleStartPantheon = () => {
    AudioManager.playSound('select');
    const currentUser = AccountManager.getCurrentUser();
    if (currentUser) {
      executeStartPantheon(currentUser.username);
    } else {
      setIsJustLoginModal(false);
      setShowAuthModal(true);
    }
  };

  const executeStartPantheon = (username?: string) => {
    setShowAuthModal(false);
    if (username) {
      AccountManager.setCurrentUser(username);
    } else {
      AccountManager.setCurrentUser(null); // Guest mode
    }
    AudioManager.playSound('apply');
    PantheonManager.startPantheon();
    if (touchEnabled) {
      requestFullscreen();
    }
    onStart();
  };

  useEffect(() => {
    AudioManager.init();
    if ((window as any).Achievements) {
      (window as any).Achievements.onMenuEntered();
    }
    AudioManager.playMenuMusic();
    const unsub = CharmManager.subscribe((state) => {
      setEquippedCount(state.equipped.length);
    });

    const handleAccountChange = () => {
      setCurrentUser(AccountManager.getCurrentUser());
    };
    window.addEventListener('account-changed', handleAccountChange);

    // Check connected gamepads on start
    const gps = GamepadSystem.getConnectedGamepads();
    setDetectedGamepads(gps);
    if (gps.length > 0) {
      const settings = SettingsManager.load();
      // If no active controller saved yet, show prompt
      if (!settings.gamepadSettings?.activeControllerId) {
        setShowControllerPrompt(true);
      }
    }

    // Also listen to gamepad connection events
    const handleGpConnected = () => {
      const updated = GamepadSystem.getConnectedGamepads();
      setDetectedGamepads(updated);
    };
    window.addEventListener('gamepadconnected', handleGpConnected);
    window.addEventListener('gamepaddisconnected', handleGpConnected);

    return () => {
      unsub();
      window.removeEventListener('account-changed', handleAccountChange);
      window.removeEventListener('gamepadconnected', handleGpConnected);
      window.removeEventListener('gamepaddisconnected', handleGpConnected);
    };
  }, []);

  const handleAuthButtonClick = () => {
    AudioManager.playSound('select');
    if (currentUser) {
      AccountManager.setCurrentUser(null);
    } else {
      setIsJustLoginModal(true);
      setShowAuthModal(true);
    }
  };

  const activeBossName = BossManager.getBossMetadata(BossManager.getActiveBossId()).name;

  return (
    <>
      <div className="absolute top-4 right-4 z-20">
        <button
          onClick={handleAuthButtonClick}
          className="flex items-center gap-2 px-4 py-2 bg-slate-900/80 hover:bg-slate-800 border border-slate-700/60 hover:border-amber-500/50 rounded-full text-sm font-serif transition-all backdrop-blur-sm group shadow-[0_0_15px_rgba(0,0,0,0.5)]"
        >
          {currentUser ? (
            <>
              <div className="w-6 h-6 rounded-full bg-amber-900/40 border border-amber-500/30 flex items-center justify-center shrink-0">
                <User className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <span className="text-amber-100 font-bold max-w-[120px] truncate">{currentUser.username}</span>
              <div className="w-px h-4 bg-slate-700 mx-1" />
              <LogOut className="w-4 h-4 text-slate-400 group-hover:text-red-400 transition-colors" />
            </>
          ) : (
            <>
              <User className="w-4 h-4 text-slate-400 group-hover:text-amber-400 transition-colors" />
              <span className="text-slate-300 group-hover:text-amber-100 transition-colors">Entrar</span>
            </>
          )}
        </button>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -15 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="flex flex-col items-center text-center max-w-xl mx-auto relative z-10 select-none px-4 py-6 mt-8"
      >
        {/* Ornate Ancient Hallownest Header */}
        <div className="flex items-center gap-3 text-xs tracking-[0.3em] uppercase text-amber-300/80 mb-2 font-serif">
          <span className="w-8 h-px bg-gradient-to-r from-transparent to-amber-400/60" />
          <span>A Deusa da Luz • Hallownest</span>
          <span className="w-8 h-px bg-gradient-to-l from-transparent to-amber-400/60" />
        </div>

        <h1 className="text-6xl md:text-8xl font-serif text-slate-100 mb-3 tracking-widest drop-shadow-[0_10px_25px_rgba(0,0,0,0.8)] flex items-center justify-center gap-4">
          <span>VAZIO</span>
          <span className="text-amber-400 text-4xl md:text-6xl font-light italic opacity-90">&amp;</span>
          <span>LUZ</span>
        </h1>

        <div className="flex items-center justify-center gap-3 w-full max-w-xs mb-8 opacity-70">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent to-amber-300/40" />
          <div className="w-2 h-2 rotate-45 border border-amber-300/60 bg-amber-400/20" />
          <div className="h-px flex-1 bg-gradient-to-l from-transparent to-amber-300/40" />
        </div>

        {/* Action Center */}
        <div className="flex flex-col gap-4 w-full">
          {/* Pantheon of the Void Special Highlight Card */}
          <div className="p-4 bg-gradient-to-r from-amber-950/70 via-slate-900/90 to-amber-950/70 border-2 border-amber-500/60 hover:border-amber-400 rounded-2xl text-left shadow-[0_0_30px_rgba(245,158,11,0.25)] transition-all relative overflow-hidden group">
            <div className="flex items-center justify-between gap-3 mb-2.5">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500/20 border border-amber-500/50 text-amber-300">
                  <Flame className="w-5 h-5 text-amber-400 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-serif font-black text-amber-300 uppercase tracking-wider">Panteão do Vazio</span>
                    <span className="text-[9px] bg-emerald-950 text-emerald-400 border border-emerald-500/40 px-2 py-0.5 rounded-full font-sans font-bold uppercase">
                      Sem Códigos
                    </span>
                  </div>
                  <div className="text-xs text-slate-300 font-sans mt-0.5">
                    Boss Rush • 4 Chefes em Sequência (O Cavaleiro &rarr; Moon Lord &rarr; Aura Eterna &rarr; Radiância Suprema)
                  </div>
                </div>
              </div>

              <button
                onClick={() => { AudioManager.playSound('select'); setShowLeaderboard(true); }}
                className="px-3 py-1.5 rounded-xl bg-slate-950/80 hover:bg-amber-950/80 border border-amber-500/40 text-amber-300 hover:text-amber-200 transition-all flex items-center gap-1.5 shrink-0 text-xs font-serif"
                title="Ver Placar de Líderes"
              >
                <Trophy className="w-4 h-4 text-amber-400" />
                <span className="hidden sm:inline">Placar</span>
              </button>
            </div>

            <div className="flex gap-2 mt-3">
              <button
                id="btn-start-pantheon-direct"
                onClick={handleStartPantheon}
                className="w-full py-3 px-4 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-serif font-black text-xs uppercase tracking-widest rounded-xl flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(245,158,11,0.4)] transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <Flame className="w-4 h-4 fill-current" />
                <span>Desafiar o Panteão do Vazio</span>
              </button>
            </div>
          </div>

          {/* Primary Challenge Button */}
          <button 
            ref={el => menuButtonsRef.current[0] = el}
            onClick={handleStart}
            className={`group relative flex items-center justify-center gap-3 w-full py-3.5 text-lg font-serif bg-gradient-to-r from-slate-100 via-amber-50 to-slate-100 text-slate-950 hover:scale-[1.01] active:scale-[0.98] transition-all duration-300 rounded-xl shadow-[0_0_25px_rgba(251,191,36,0.2)] font-semibold border border-amber-200/50 overflow-hidden ${selectedIndex === 0 ? 'ring-4 ring-cyan-400 scale-[1.01]' : ''}`}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-in-out" />
            <Play className="w-4 h-4 fill-slate-950 text-slate-950 transition-transform group-hover:scale-110" />
            <span className="tracking-wide">Treinar Chefe Individual ({activeBossName})</span>
          </button>

          {/* Quick Preparation Row (Boss & Amuletos) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
            {/* Boss Selection Card */}
            <button 
              ref={el => menuButtonsRef.current[1] = el}
              onClick={() => setShowBossSelection(true)}
              className={`flex items-center justify-between p-3.5 text-left font-serif rounded-xl border border-amber-500/30 bg-slate-950/60 hover:bg-amber-950/40 hover:border-amber-400/60 transition-all duration-200 backdrop-blur-sm group ${selectedIndex === 1 ? 'ring-2 ring-cyan-400 bg-amber-950/50 border-amber-400' : ''}`}
            >
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="p-2 rounded-lg bg-amber-950/60 border border-amber-500/40 text-amber-400 group-hover:scale-105 transition-transform">
                  <Swords className="w-4 h-4" />
                </div>
                <div className="truncate">
                  <div className="text-[11px] uppercase tracking-wider text-amber-400/70 font-sans font-medium">Desafio Ativo</div>
                  <div className="text-sm text-slate-200 font-medium truncate group-hover:text-amber-200">{activeBossName}</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-amber-400/50 group-hover:text-amber-300 group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
            </button>

            {/* Charms Card */}
            <button 
              ref={el => menuButtonsRef.current[2] = el}
              onClick={() => setShowCharms(true)}
              className={`flex items-center justify-between p-3.5 text-left font-serif rounded-xl border border-sky-500/30 bg-slate-950/60 hover:bg-sky-950/40 hover:border-sky-400/60 transition-all duration-200 backdrop-blur-sm group ${selectedIndex === 2 ? 'ring-2 ring-cyan-400 bg-sky-950/50 border-sky-400' : ''}`}
            >
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="p-2 rounded-lg bg-sky-950/60 border border-sky-500/40 text-sky-400 group-hover:scale-105 transition-transform">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-sky-400/70 font-sans font-medium">Amuletos</div>
                  <div className="text-sm text-slate-200 font-medium group-hover:text-sky-200">
                    {equippedCount} {equippedCount === 1 ? 'Equipado' : 'Equipados'}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-sky-400/50 group-hover:text-sky-300 group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
            </button>
          </div>

          {/* Settings & Tools Deck */}
          <div className="mt-2 pt-4 border-t border-slate-800/80 w-full">
            <div className="text-[10px] uppercase tracking-[0.25em] text-slate-500 mb-3 font-sans font-semibold">
              Configurações &amp; Dispositivos
            </div>

            <div className={`grid ${isTouchDevice() ? 'grid-cols-2 sm:grid-cols-7' : 'grid-cols-2 sm:grid-cols-6'} gap-2.5 w-full`}>
              {/* Conquistas */}
              <button 
                onClick={() => setShowAchievements(true)}
                className={`flex flex-col items-center justify-center p-3 text-xs font-serif rounded-xl border border-amber-500/40 bg-amber-950/20 hover:bg-amber-950/40 hover:border-amber-400 text-amber-300 hover:text-amber-100 transition-all duration-200`}
              >
                <Trophy className="w-4 h-4 mb-1.5 text-amber-400" />
                <span>Conquistas</span>
              </button>

              {/* Updates / News */}
              <button 
                ref={el => menuButtonsRef.current[10] = el}
                onClick={() => setShowUpdates(true)}
                className={`flex flex-col items-center justify-center p-3 text-xs font-serif rounded-xl border border-blue-500/40 bg-blue-950/20 hover:bg-blue-950/40 hover:border-blue-400 text-blue-300 hover:text-blue-100 transition-all duration-200 ${selectedIndex === 10 ? 'ring-2 ring-blue-400 bg-blue-900/50 text-white' : ''}`}
              >
                <Info className="w-4 h-4 mb-1.5 text-blue-400" />
                <span>Novidades</span>
              </button>

              {/* Settings (Audio, Video, Graphics, Effects) */}
              <button 
                ref={el => menuButtonsRef.current[3] = el}
                onClick={() => setShowOptionsMenu(true)}
                className={`flex flex-col items-center justify-center p-3 text-xs font-serif rounded-xl border border-amber-500/40 bg-amber-950/20 hover:bg-amber-950/40 hover:border-amber-400 text-amber-300 hover:text-amber-100 transition-all duration-200 ${selectedIndex === 3 ? 'ring-2 ring-amber-400 bg-amber-900/50 text-white' : ''}`}
              >
                <Sliders className="w-4 h-4 mb-1.5 text-amber-400" />
                <span>Opções &amp; Vídeo</span>
              </button>

              {/* Keyboard */}
              <button 
                ref={el => menuButtonsRef.current[4] = el}
                onClick={() => setShowSettings(true)}
                className={`flex flex-col items-center justify-center p-3 text-xs font-serif rounded-xl border border-slate-800 bg-slate-950/50 hover:bg-slate-900 hover:border-slate-700 text-slate-400 hover:text-slate-200 transition-all duration-200 ${selectedIndex === 4 ? 'ring-2 ring-cyan-400 bg-slate-800 text-white' : ''}`}
              >
                <Keyboard className="w-4 h-4 mb-1.5 text-slate-400" />
                <span>Teclado</span>
              </button>

              {/* Gamepad */}
              <button 
                ref={el => menuButtonsRef.current[5] = el}
                onClick={() => setShowGamepadMenu(true)}
                className={`flex flex-col items-center justify-center p-3 text-xs font-serif rounded-xl border transition-all duration-200 ${detectedGamepads.length > 0 ? 'border-cyan-500/40 bg-cyan-950/20 text-cyan-300 hover:bg-cyan-950/40 hover:border-cyan-400' : 'border-slate-800 bg-slate-950/50 text-slate-400 hover:bg-slate-900 hover:border-slate-700 hover:text-slate-200'} ${selectedIndex === 5 ? 'ring-2 ring-cyan-400 bg-cyan-900/50' : ''}`}
              >
                <Gamepad2 className={`w-4 h-4 mb-1.5 ${detectedGamepads.length > 0 ? 'text-cyan-400 animate-pulse' : 'text-slate-400'}`} />
                <span>Controle</span>
              </button>

              {/* Download Game (Shortcut: AA DD 22) */}
              <button 
                ref={el => menuButtonsRef.current[6] = el}
                onClick={async () => {
                  AudioManager.playSound('apply');
                  const res = await downloadGamePackage();
                  window.dispatchEvent(new CustomEvent('secret-download-triggered', { detail: { pwaPrompted: res.pwaPrompted } }));
                }}
                className={`flex flex-col items-center justify-center p-3 text-xs font-serif rounded-xl border border-amber-500/50 bg-gradient-to-b from-amber-950/30 to-slate-950 hover:bg-amber-950/50 hover:border-amber-400 text-amber-300 hover:text-amber-100 transition-all duration-200 shadow-[0_0_15px_rgba(245,158,11,0.15)] ${selectedIndex === 6 ? 'ring-2 ring-amber-400 bg-amber-900/50 text-white' : ''}`}
                title="Baixar jogo completo para PC (Atalho no teclado: AA DD 22)"
              >
                <Download className="w-4 h-4 mb-1 text-amber-400 animate-pulse" />
                <span className="font-bold">Baixar Jogo</span>
                <span className="text-[9px] text-amber-400/90 font-mono tracking-tight mt-0.5">Atalho: AA DD 22</span>
              </button>

              {/* Fullscreen */}
              <button 
                ref={el => menuButtonsRef.current[7] = el}
                onClick={requestFullscreen}
                className={`flex flex-col items-center justify-center p-3 text-xs font-serif rounded-xl border border-slate-800 bg-slate-950/50 hover:bg-slate-900 hover:border-slate-700 text-slate-400 hover:text-slate-200 transition-all duration-200 ${selectedIndex === 7 ? 'ring-2 ring-cyan-400 bg-slate-800 text-white' : ''}`}
              >
                <Maximize className="w-4 h-4 mb-1.5 text-slate-400" />
                <span>Tela Cheia</span>
              </button>

              {/* Touch Controls - Only shown on mobile/touch devices */}
              {isTouchDevice() && (
                <button 
                  ref={el => menuButtonsRef.current[8] = el}
                  onClick={toggleTouchControls}
                  className={`flex flex-col items-center justify-center p-3 text-xs font-serif rounded-xl border transition-all duration-200 ${touchEnabled ? 'border-emerald-600/40 bg-emerald-950/20 text-emerald-300 hover:bg-emerald-950/40' : 'border-slate-800 bg-slate-950/50 text-slate-400 hover:bg-slate-900 hover:border-slate-700 hover:text-slate-200'} ${selectedIndex === 8 ? 'ring-2 ring-cyan-400 bg-slate-800' : ''}`}
                >
                  {touchEnabled ? <Smartphone className="w-4 h-4 mb-1.5 text-emerald-400" /> : <Monitor className="w-4 h-4 mb-1.5 text-slate-400" />}
                  <span>Touch: {touchEnabled ? 'ATIVO' : 'DESLIGADO'}</span>
                </button>
              )}
            </div>

            {isTouchDevice() && touchEnabled && (
              <div className="mt-2 flex justify-center">
                <button 
                  ref={el => menuButtonsRef.current[8] = el}
                  onClick={() => setShowMobileSettings(true)}
                  className={`flex items-center gap-2 px-4 py-1.5 text-xs font-serif text-slate-400 border border-slate-800 hover:text-slate-200 hover:border-slate-600 hover:bg-slate-900/60 transition-all duration-200 rounded-full ${selectedIndex === 8 ? 'ring-2 ring-cyan-400 bg-slate-800 text-white' : ''}`}
                >
                  <Settings2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Personalizar Layout dos Botões Touch</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </motion.div>

      <AnimatePresence>
        {showControllerPrompt && detectedGamepads.length > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="absolute inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex items-center justify-center p-6 text-center"
          >
            <div className="bg-slate-900 border border-cyan-500/50 rounded-2xl p-8 max-w-lg w-full shadow-[0_0_30px_rgba(6,182,212,0.3)]">
              <div className="flex justify-center mb-4">
                <div className="p-4 bg-cyan-950/60 rounded-full border border-cyan-500/40 text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.4)]">
                  <Gamepad2 className="w-10 h-10 animate-bounce" />
                </div>
              </div>
              <h3 className="text-2xl font-serif text-slate-100 uppercase tracking-wider mb-2">
                Controle Detectado no PC
              </h3>
              <p className="text-slate-300 text-sm mb-6">
                Identificamos o controle <span className="text-cyan-400 font-bold">"{detectedGamepads[0].name}"</span> conectado ao seu computador. Este é o controle que você deseja usar?
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <button
                  onClick={() => {
                    const settings = SettingsManager.load();
                    settings.gamepadSettings = {
                      ...(settings.gamepadSettings || { enabled: true, bindings: { JUMP: 0, ATTACK: 2, DASH: 1, SPELL: 3, FOCUS: 4, DESCENDING_DARK: 5, DREAM_NAIL: 6 } }),
                      activeControllerId: detectedGamepads[0].id
                    };
                    SettingsManager.save(settings);
                    setShowControllerPrompt(false);
                  }}
                  className="px-6 py-3 bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-serif font-bold rounded-xl transition-all shadow-[0_0_15px_rgba(6,182,212,0.5)]"
                >
                  Sim, Usar Este
                </button>
                <button
                  onClick={() => {
                    setShowControllerPrompt(false);
                    setShowGamepadMenu(true);
                  }}
                  className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-serif rounded-xl border border-slate-700 transition-all"
                >
                  Não / Mapear Botões
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showBossSelection && (
          <BossSelectionMenu
            onClose={() => setShowBossSelection(false)}
            onStartFight={(bossId) => {
              setShowBossSelection(false);
              handleStart();
            }}
            onStartPantheon={() => {
              setShowBossSelection(false);
              handleStartPantheon();
            }}
            onOpenLeaderboard={() => {
              setShowBossSelection(false);
              setShowLeaderboard(true);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showLeaderboard && (
          <PantheonLeaderboardModal onClose={() => setShowLeaderboard(false)} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showCharms && (
          <CharmMenu onClose={() => setShowCharms(false)} inGame={false} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showOptionsMenu && (
          <SettingsMenu onClose={() => setShowOptionsMenu(false)} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSettings && (
          <ControlsMenu onClose={() => setShowSettings(false)} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showGamepadMenu && (
          <GamepadMenu onClose={() => setShowGamepadMenu(false)} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showUpdates && (
          <UpdatesModal onClose={() => setShowUpdates(false)} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAchievements && (
          <AchievementsModal onClose={() => setShowAchievements(false)} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAuthModal && (
          <PantheonAuthModal
            isJustLogin={isJustLoginModal}
            onStartWithAccount={(username) => executeStartPantheon(username)}
            onStartAsGuest={() => executeStartPantheon()}
            onClose={() => setShowAuthModal(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showMobileSettings && (
          <MobileSettingsMenu onClose={() => setShowMobileSettings(false)} />
        )}
      </AnimatePresence>
    </>
  );
}
