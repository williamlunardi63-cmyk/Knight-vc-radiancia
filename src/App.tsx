/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { StartScreen } from './components/StartScreen';
import { CustomCursorEffects } from './components/CustomCursorEffects';
import { MenuGamepadController } from './game/MenuGamepadController';
import { motion, AnimatePresence } from 'motion/react';
import { usePWAInstall } from './hooks/usePWAInstall';
import { BossManager } from './game/boss/BossRegistry';

export default function App() {
  const [view, setView] = useState<'start' | 'playing' | 'gameover' | 'victory'>('start');
  const [globalError, setGlobalError] = useState<string | null>(null);
  usePWAInstall(); // Initialize PWA globally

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
    const handleError = (event: ErrorEvent) => {
      setGlobalError(event.message || 'Erro desconhecido');
    };
    const handleRejection = (event: PromiseRejectionEvent) => {
      setGlobalError(String(event.reason || 'Erro em promessa'));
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
    const handleToggle = () => {
      setIsAppFullscreen(prev => !prev);
      try {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
      } catch (e) {}
    };

    window.addEventListener('toggle-fullscreen', handleToggle);
    return () => window.removeEventListener('toggle-fullscreen', handleToggle);
  }, []);

  return (
    <div className={`w-screen h-screen w-full h-[100dvh] bg-black text-slate-100 flex items-center justify-center p-0 m-0 selection:bg-slate-800 font-sans overflow-hidden ${isAppFullscreen ? 'fixed inset-0 z-[9999]' : ''}`}>
      <CustomCursorEffects />
      <MenuGamepadController />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900/40 via-black to-black pointer-events-none" />
      
      <div className="z-10 w-full h-full flex items-center justify-center">
        <AnimatePresence mode="wait">
          {view === 'start' && (
            <StartScreen key="start" onStart={() => setView('playing')} />
          )}
          
          {view === 'playing' && (
            <GameCanvas 
              key="playing"
              onGameOver={() => setView('gameover')} 
              onVictory={() => setView('victory')} 
            />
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
    </div>
  );
}
