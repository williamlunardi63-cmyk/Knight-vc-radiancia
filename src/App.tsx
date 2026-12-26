/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, Suspense } from 'react';
import { StartScreen } from './components/StartScreen';
import { motion, AnimatePresence } from 'motion/react';
import { usePWAInstall } from './hooks/usePWAInstall';
import { BossManager } from './game/boss/BossRegistry';
import { AudioManager } from './audio/AudioManager';
import { Download, Sparkles } from 'lucide-react';
import { SettingsManager } from './game/settings';
import { initSmartHardwareCalibration, applyUiZoom, getCachedHardwareReport, computeOptimalUiZoom } from './utils/hardwareAdvisor';

const GameCanvas = React.lazy(() => import('./components/GameCanvas').then(m => ({ default: m.GameCanvas })));
const CustomCursorEffects = React.lazy(() => import('./components/CustomCursorEffects').then(m => ({ default: m.CustomCursorEffects })));
const MenuGamepadController = React.lazy(() => import('./game/MenuGamepadController').then(m => ({ default: m.MenuGamepadController })));
const AchievementToast = React.lazy(() => import('./components/Achievements/AchievementToast').then(m => ({ default: m.AchievementToast })));
const PCInstallModal = React.lazy(() => import('./components/PCInstallModal').then(m => ({ default: m.PCInstallModal })));

export default function App() {
  const [view, setView] = useState<'start' | 'playing' | 'gameover' | 'victory'>('start');
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [downloadToast, setDownloadToast] = useState<{ message: string; pwaPrompted: boolean } | null>(null);
  const [showPCInstallModal, setShowPCInstallModal] = useState(false);
  usePWAInstall(); // Initialize PWA globally

  // Secret code: 'aa dd 22' to download/install game
  useEffect(() => {
    let keyBuffer: string[] = [];
    let isTriggering = false;

    const handleKeyDown = async (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }

      let char: string | null = null;
      if (e.key) {
        const k = e.key.toLowerCase();
        if (k === 'a' || k === 'd' || k === '2' || k === ' ') {
          char = k;
        }
      }
      if (!char) {
        if (e.code === 'KeyA') char = 'a';
        else if (e.code === 'KeyD') char = 'd';
        else if (e.code === 'Digit2' || e.code === 'Numpad2') char = '2';
        else if (e.code === 'Space') char = ' ';
      }

      if (char) {
        // Prevent space from accidentally clicking a focused button if typing the secret code
        const currentClean = keyBuffer.join('').replace(/\s+/g, '');
        if (char === ' ' && currentClean.includes('aa')) {
          e.preventDefault();
        }

        keyBuffer.push(char);
        if (keyBuffer.length > 20) {
          keyBuffer.shift();
        }

        const clean = keyBuffer.join('').replace(/\s+/g, '');
        if (clean.endsWith('aadd22') && !isTriggering) {
          isTriggering = true;
          keyBuffer = [];
          AudioManager.playSound('achievement');
          if ((window as any).Achievements) {
            (window as any).Achievements.onSecretCodeUsed('AADD22');
          }

          setShowPCInstallModal(true);
          const { downloadGamePackage } = await import('./utils/gameDownloader');
          const result = await downloadGamePackage();

          setDownloadToast({
            message: '✦ CÓDIGO "AA DD 22" ATIVADO: JOGO BAIXADO PARA O SEU COMPUTADOR! ✦ Pacote Completo (.zip) e Inicializador (.bat) prontos!',
            pwaPrompted: result.pwaPrompted
          });

          setTimeout(() => {
            isTriggering = false;
          }, 3000);

          setTimeout(() => {
            setDownloadToast(null);
          }, 7000);
        }
      }
    };

    const handleSecretDownloadEvent = (e: any) => {
      const pwaPrompted = e.detail?.pwaPrompted;
      setShowPCInstallModal(true);
      setDownloadToast({
        message: '✦ CÓDIGO "AA DD 22" ATIVADO: JOGO BAIXADO PARA O SEU COMPUTADOR! ✦ Pacote Completo (.zip) e Inicializador (.bat) prontos!',
        pwaPrompted: !!pwaPrompted
      });
      setTimeout(() => {
        setDownloadToast(null);
      }, 7000);
    };

    const handleOpenPCModal = () => {
      setShowPCInstallModal(true);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('secret-download-triggered', handleSecretDownloadEvent);
    window.addEventListener('open-pc-install-modal', handleOpenPCModal);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('secret-download-triggered', handleSecretDownloadEvent);
      window.removeEventListener('open-pc-install-modal', handleOpenPCModal);
    };
  }, []);

  const renderVictoryScreen = () => {
    const activeBoss = BossManager.getActiveBossId();
    
    let title = "A Luz foi<br/>Extinta";
    let subtitle = "A infecção terminou.";
    let textColorClass = "text-yellow-500";
    let dropShadowClass = "drop-shadow-[0_0_30px_rgba(234,179,8,0.5)]";
    let buttonClass = "border-yellow-700 text-yellow-500 hover:bg-yellow-900/30 hover:text-yellow-400";

    switch (activeBoss) {
      case 'absolute_knight':
        title = "O Rei<br/>Destronado";
        subtitle = "A lenda do cavaleiro supremo encontrou seu fim.";
        textColorClass = "text-slate-300";
        dropShadowClass = "drop-shadow-[0_0_30px_rgba(148,163,184,0.5)]";
        buttonClass = "border-slate-600 text-slate-300 hover:bg-slate-800 hover:text-white";
        break;
      case 'moon_lord':
        title = "O Pesadelo<br/>Encerrado";
        subtitle = "O ser cósmico não dominará este reino.";
        textColorClass = "text-purple-400";
        dropShadowClass = "drop-shadow-[0_0_30px_rgba(168,85,247,0.5)]";
        buttonClass = "border-purple-800 text-purple-400 hover:bg-purple-900/30 hover:text-purple-300";
        break;
      case 'colosseum_warrior':
        title = "Campeão do<br/>Coliseu";
        subtitle = "A arena grita o seu nome. Você é o guerreiro supremo.";
        textColorClass = "text-amber-500";
        dropShadowClass = "drop-shadow-[0_0_30px_rgba(245,158,11,0.5)]";
        buttonClass = "border-amber-700 text-amber-500 hover:bg-amber-900/30 hover:text-amber-400";
        break;
      case 'radiance':
        if (BossManager.isAtomic()) {
          title = "A Deusa<br/>Colapsada";
          subtitle = "A Radiância Atômica foi extinta.";
          textColorClass = "text-cyan-400";
          dropShadowClass = "drop-shadow-[0_0_40px_rgba(6,182,212,0.6)]";
          buttonClass = "border-cyan-700 text-cyan-400 hover:bg-cyan-900/30 hover:text-cyan-300";
        }
        break;
      case 'aura_eterna':
      default:
        // Defaults to Aura Eterna/Radiance style
        break;
    }

    return (
      <motion.div 
        key="victory"
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
        className="text-center"
      >
        <h1 
          className={`text-6xl md:text-8xl font-serif mb-8 tracking-[0.2em] uppercase ${textColorClass} ${dropShadowClass}`}
          dangerouslySetInnerHTML={{ __html: title }}
        />
        <p className="text-slate-400 text-xl mb-12 font-serif italic">{subtitle}</p>
        <button 
          onClick={() => setView('start')} 
          className={`px-10 py-4 text-xl font-serif border transition-all rounded-full ${buttonClass}`}
        >
          Retornar ao Início
        </button>
      </motion.div>
    );
  };

  useEffect(() => {
    // Unregister any stale service workers in development environment
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator && (import.meta as any).env?.DEV) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const reg of registrations) {
          reg.unregister().catch(() => {});
        }
      }).catch(() => {});
    }

    const isIgnoredError = (msg: string) => {
      if (!msg) return true;
      const lower = msg.toLowerCase();
      return (
        lower.includes('serviceworker') ||
        lower.includes('service worker') ||
        lower.includes('dev-sw') ||
        lower.includes('redirect') ||
        lower.includes('script error') ||
        lower.includes('websocket') ||
        lower.includes('failed to register a serviceworker')
      );
    };

    const handleError = (event: ErrorEvent) => {
      const msg = event.message || event.error?.message || '';
      if (isIgnoredError(msg)) {
        console.warn('Ignored non-fatal background error:', msg);
        return;
      }
      setGlobalError(msg || 'Erro desconhecido');
    };
    const handleRejection = (event: PromiseRejectionEvent) => {
      const msg = String(event.reason?.message || event.reason || '');
      if (isIgnoredError(msg)) {
        console.warn('Ignored non-fatal background rejection:', msg);
        return;
      }
      setGlobalError(msg || 'Erro em promessa');
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleAuxClick = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleMouseDown = (e: MouseEvent) => {
      // Prevent browser default actions for secondary mouse buttons (right click, middle click, side buttons)
      if (e.button !== 0) {
        e.preventDefault();
      }
    };

    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('auxclick', handleAuxClick);
    window.addEventListener('mousedown', handleMouseDown);

    return () => {
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('auxclick', handleAuxClick);
      window.removeEventListener('mousedown', handleMouseDown);
    };
  }, []);

  const [isAppFullscreen, setIsAppFullscreen] = useState(false);

  useEffect(() => {
    const desktop = window.desktopAPI;
    let unsubFullscreen: (() => void) | undefined;

    if (desktop?.isElectron) {
      desktop.isFullscreen().then((val) => setIsAppFullscreen(val)).catch(() => {});
      unsubFullscreen = desktop.onFullscreenChange((val) => setIsAppFullscreen(val));
    }

    const handleToggle = () => {
      if (desktop?.isElectron) {
        desktop.toggleFullscreen().then((val) => setIsAppFullscreen(val)).catch(() => {});
        return;
      }
      setIsAppFullscreen(prev => !prev);
      try {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
      } catch (e) {}
    };

    const handleF11Web = (e: KeyboardEvent) => {
      if (!desktop?.isElectron && e.key === 'F11') {
        e.preventDefault();
        handleToggle();
      }
    };

    const handleBrowserFsChange = () => {
      if (!desktop?.isElectron) {
        setIsAppFullscreen(Boolean(document.fullscreenElement));
      }
    };

    window.addEventListener('toggle-fullscreen', handleToggle);
    window.addEventListener('keydown', handleF11Web);
    document.addEventListener('fullscreenchange', handleBrowserFsChange);
    return () => {
      window.removeEventListener('toggle-fullscreen', handleToggle);
      window.removeEventListener('keydown', handleF11Web);
      document.removeEventListener('fullscreenchange', handleBrowserFsChange);
      unsubFullscreen?.();
    };
  }, []);

  // Smart PC hardware calibration & adaptive zoom — strictly for the Windows Electron (.exe) app
  useEffect(() => {
    let active = true;
    const desktop = window.desktopAPI;

    // Ensure web preview never inherits CSS zoom
    const rootEl = document.getElementById('root');
    if (rootEl && (rootEl.style as any).zoom) {
      (rootEl.style as any).zoom = '';
    }

    if (!desktop?.isElectron) {
      initSmartHardwareCalibration().catch(() => {});
      return;
    }

    initSmartHardwareCalibration().catch(() => {});

    const saveZoom = (next: number, mode: 'auto' | 'manual') => {
      const clamped = applyUiZoom(next);
      SettingsManager.updateVideoGraphics({ uiZoom: clamped, uiZoomMode: mode });
    };

    const handleWheelZoom = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const current = SettingsManager.load().videoGraphics.uiZoom ?? 1.0;
      const step = e.deltaY < 0 ? 0.05 : -0.05;
      saveZoom(current + step, 'manual');
    };

    const unsubZoomChange = desktop.onZoomChange?.((factor) => {
      if (!active) return;
      SettingsManager.updateVideoGraphics({ uiZoom: factor, uiZoomMode: 'manual' });
    });

    const unsubZoomReset = desktop.onZoomResetAuto?.(() => {
      if (!active) return;
      const rep = getCachedHardwareReport();
      const autoZoom = rep ? rep.recommendedZoom : computeOptimalUiZoom(window.screen.availWidth, window.screen.availHeight);
      saveZoom(autoZoom, 'auto');
    });

    window.addEventListener('wheel', handleWheelZoom, { passive: false });
    return () => {
      active = false;
      window.removeEventListener('wheel', handleWheelZoom);
      unsubZoomChange?.();
      unsubZoomReset?.();
    };
  }, []);

  return (
    <div className={`w-screen h-screen w-full h-[100dvh] bg-black text-slate-100 flex items-center justify-center p-0 m-0 selection:bg-slate-800 font-sans overflow-hidden ${isAppFullscreen ? 'fixed inset-0 z-[9999]' : ''}`}>
      <Suspense fallback={null}>
        <CustomCursorEffects />
        <MenuGamepadController />
      </Suspense>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900/40 via-black to-black pointer-events-none" />
      
      <div className="z-10 w-full h-full flex items-center justify-center">
        <AnimatePresence mode="wait">
          {view === 'start' && (
            <StartScreen key="start" onStart={() => setView('playing')} />
          )}
          
          {view === 'playing' && (
            <motion.div
              key="playing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full h-full"
            >
              <Suspense
                fallback={
                  <div className="w-full h-full flex items-center justify-center bg-[#020617] text-amber-200/80 font-serif text-sm tracking-[0.25em] uppercase select-none">
                    Carregando Combate...
                  </div>
                }
              >
                <GameCanvas 
                  onGameOver={() => setView('gameover')} 
                  onVictory={() => setView('victory')} 
                  onBackToMenu={() => setView('start')}
                />
              </Suspense>
            </motion.div>
          )}

          {view === 'gameover' && (
            <motion.div 
              key="gameover"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="text-center px-4"
            >
              <h1 className="text-6xl md:text-8xl font-serif text-slate-600 mb-8 tracking-widest uppercase">
                O Vazio te<br/>Consumiu
              </h1>
              <div className="flex flex-col items-center gap-4">
                <button 
                  onClick={() => setView('playing')} 
                  className="px-10 py-4 text-xl font-serif border border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white transition-all rounded-full shadow-lg"
                >
                  Tentar Novamente
                </button>
                <button 
                  onClick={() => setView('start')} 
                  className="px-8 py-3 text-lg font-serif border border-slate-800 text-slate-400 hover:bg-slate-900 hover:text-white hover:border-slate-600 transition-all rounded-full"
                >
                  Voltar para o Menu
                </button>
              </div>
            </motion.div>
          )}

          {view === 'victory' && renderVictoryScreen()}
        </AnimatePresence>
      </div>

      {globalError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md select-none font-serif">
          <div className="max-w-md p-8 rounded-3xl bg-slate-900 border-2 border-amber-500/50 shadow-[0_0_50px_rgba(245,158,11,0.3)] text-center">
            <h2 className="text-xl font-black text-amber-300 uppercase tracking-widest mb-3">
              Recuperação do Jogo
            </h2>
            <p className="text-xs text-slate-300 font-sans mb-4 leading-relaxed">
              Ocorreu um erro no jogo. Clique abaixo para reiniciar a sessão e retornar ao menu.
            </p>
            <div className="p-3 mb-6 bg-red-950/50 border border-red-500/40 rounded-xl text-[11px] font-mono text-red-300 text-left overflow-x-auto max-h-32">
              {globalError}
            </div>
            <button
              onClick={() => {
                setGlobalError(null);
                setView('start');
                window.location.reload();
              }}
              className="px-6 py-3 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-bold uppercase tracking-widest text-xs rounded-xl shadow-[0_0_20px_rgba(245,158,11,0.4)] transition-all"
            >
              Recarregar Jogo
            </button>
          </div>
        </div>
      )}
      {downloadToast && (
        <motion.div
          initial={{ opacity: 0, y: -40, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -30, scale: 0.95 }}
          className="fixed top-6 z-[10000] px-6 py-4 bg-slate-900/95 border-2 border-amber-400 rounded-2xl shadow-[0_0_40px_rgba(251,191,36,0.45)] backdrop-blur-md flex items-center gap-4 text-amber-200 select-none max-w-lg mx-4"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400 flex items-center justify-center text-amber-300 flex-shrink-0">
            <Download className="w-5 h-5 animate-bounce" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-serif font-black tracking-widest text-amber-300 uppercase flex items-center gap-1.5 mb-0.5">
              <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
              <span>Sequência Secreta Reconhecida</span>
            </div>
            <p className="text-xs font-serif text-slate-200 leading-snug">
              {downloadToast.message}
            </p>
          </div>
          <button
            onClick={() => setDownloadToast(null)}
            className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            ✕
          </button>
        </motion.div>
      )}

      <Suspense fallback={null}>
        {showPCInstallModal && (
          <PCInstallModal 
            isOpen={true} 
            onClose={() => setShowPCInstallModal(false)} 
          />
        )}

        <AchievementToast />
      </Suspense>
    </div>
  );
}
