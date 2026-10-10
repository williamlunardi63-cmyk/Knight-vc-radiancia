import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GameEngine, GameState } from '../game/engine';
import { GameUI } from './GameUI';
import { ControlsMenu } from './ControlsMenu';
import { GamepadMenu } from './GamepadMenu';
import { SettingsMenu } from './SettingsMenu';
import { CharmMenu } from './Charms/CharmMenu';
import { AbilitiesMenu } from './AbilitiesMenu';
import { MobileControls } from './MobileControls';
import { PantheonTimer } from './Pantheon/PantheonTimer';
import { PantheonVictoryModal } from './Pantheon/PantheonVictoryModal';
import { PantheonLeaderboardModal } from './Pantheon/PantheonLeaderboardModal';
import { PantheonTransitionBanner } from './Pantheon/PantheonTransitionBanner';
import { PantheonDefeatModal } from './Pantheon/PantheonDefeatModal';
import { PantheonManager } from '../game/pantheon/PantheonManager';
import { ReplayFrame } from '../game/pantheon/PantheonLeaderboard';
import { VideoRecorder } from '../utils/videoRecorder';
import { BossManager, BossMetadata } from '../game/boss/BossRegistry';
import { motion, AnimatePresence } from 'motion/react';
import { AudioManager } from '../audio/AudioManager';
import { downloadGamePackage } from '../utils/gameDownloader';
import { Sparkles, Sliders, Play, Zap, Maximize, Settings, Trophy, Home, Keyboard, LogOut, Download } from 'lucide-react';
import { SettingsManager } from '../game/settings';

interface GameCanvasProps {
  onGameOver: () => void;
  onVictory: () => void;
  onBackToMenu: () => void;
  key?: string;
}

export function GameCanvas({ onGameOver, onVictory, onBackToMenu }: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showGamepadMenu, setShowGamepadMenu] = useState(false);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [showCharms, setShowCharms] = useState(false);
  const [showAbilities, setShowAbilities] = useState(false);
  const [showAtomicConfirm, setShowAtomicConfirm] = useState(false);
  const [fps, setFps] = useState(60);
  const [showFps, setShowFps] = useState(() => SettingsManager.load().videoGraphics?.showFps ?? false);
  const [displayMode, setDisplayMode] = useState<'fit' | 'fill' | 'stretch'>(() => SettingsManager.load().videoGraphics?.displayMode ?? 'fit');
  const [canvasDimensions, setCanvasDimensions] = useState<{ w: number; h: number }>(() => {
    const vg = SettingsManager.load().videoGraphics;
    return {
      w: vg?.customWidth || Math.round(1600 * (vg?.resolutionScale ?? 1.0)),
      h: vg?.customHeight || Math.round(900 * (vg?.resolutionScale ?? 1.0))
    };
  });
  const sequenceState = useRef<number>(0);
  const cursorCodeState = useRef<number>(0);
  const [cursorCodeNotification, setCursorCodeNotification] = useState<string | null>(null);
  const videoRecorderRef = useRef<VideoRecorder | null>(null);
  const isRecordingRef = useRef(false);
  const touchEnabled = SettingsManager.load().touchControls;

  // Pantheon State
  const [battleIndex, setBattleIndex] = useState(0);
  const [transitionInfo, setTransitionInfo] = useState<{
    defeatedBossName: string;
    nextBossMetadata: BossMetadata;
    currentBossIndex: number;
    totalBosses: number;
    timeFormatted: string;
  } | null>(null);
  const [victoryInfo, setVictoryInfo] = useState<{
    finalTimeMs: number;
    finalTimeFormatted: string;
    replayFrames: ReplayFrame[];
    videoBlobUrl?: string;
  } | null>(null);
  const [defeatInfo, setDefeatInfo] = useState<{
    defeatedByBoss: BossMetadata | null;
    bossIndex: number;
    totalBosses: number;
    elapsedTimeFormatted: string;
  } | null>(null);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [highlightRecordId, setHighlightRecordId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = SettingsManager.subscribe((s) => {
      setShowFps(s.videoGraphics?.showFps ?? false);
      setDisplayMode(s.videoGraphics?.displayMode ?? 'fit');
      const vg = s.videoGraphics;
      const targetW = vg?.customWidth || Math.round(1600 * (vg?.resolutionScale ?? 1.0));
      const targetH = vg?.customHeight || Math.round(900 * (vg?.resolutionScale ?? 1.0));
      setCanvasDimensions({ w: targetW, h: targetH });
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!showFps) return;
    let frames = 0;
    let last = performance.now();
    let animId: number;
    const count = (now: number) => {
      frames++;
      if (now - last >= 1000) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      animId = requestAnimationFrame(count);
    };
    animId = requestAnimationFrame(count);
    return () => cancelAnimationFrame(animId);
  }, [showFps]);

  const requestFullscreen = () => {
    window.dispatchEvent(new CustomEvent('toggle-fullscreen'));
  };

  useEffect(() => {
    const handleResize = () => {
      if (!containerRef.current) return;
      containerRef.current.style.width = '100%';
      containerRef.current.style.height = '100%';
    };

    const handleOrientationChange = () => setTimeout(handleResize, 100);

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleOrientationChange);
    handleResize(); // Initial call

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientationChange);
    };
  }, []);

  // Initialize or re-initialize game engine for current boss
  useEffect(() => {
    if (!canvasRef.current) return;
    
    AudioManager.init();
    const activeBossId = BossManager.getActiveBossId();
    AudioManager.playBossMusic(activeBossId, 'PHASE_1');

    let isFinished = false;

    // Strict Anti-Cheat check for Pantheon mode
    if (PantheonManager.isActive()) {
      PantheonManager.disableAllCheatsAndCodes();
      
      // Start Video Recording at the beginning of the Pantheon (battleIndex 0)
      if (battleIndex === 0 && !isRecordingRef.current) {
        const audioStream = AudioManager.getAudioStream();
        videoRecorderRef.current = new VideoRecorder(canvasRef.current!, audioStream);
        videoRecorderRef.current.start();
        isRecordingRef.current = true;
        console.log("Pantheon recording started (Master)");
      }
    }

    const engine = new GameEngine(canvasRef.current!, (state) => {
      setGameState({ ...state });

      if (state.isGameOver && !isFinished) {
        isFinished = true;
        if (PantheonManager.isActive()) {
          // Cancel recording on death
          if (videoRecorderRef.current) {
            videoRecorderRef.current.cancel();
            videoRecorderRef.current = null;
            isRecordingRef.current = false;
          }

          const bossMeta = BossManager.getBossMetadata(BossManager.getActiveBossId());
          const bIndex = PantheonManager.getCurrentBossIndex() + 1;
          const totalB = PantheonManager.getTotalBosses();
          const elapsed = PantheonManager.getFormattedTime();
          PantheonManager.failPantheon();
          setTimeout(() => {
            setDefeatInfo({
              defeatedByBoss: bossMeta,
              bossIndex: bIndex,
              totalBosses: totalB,
              elapsedTimeFormatted: elapsed
            });
          }, 600);
          return;
        }
        setTimeout(onGameOver, 1000);
      }

      if (state.isVictory && !isFinished) {
        isFinished = true;
        if (PantheonManager.isActive()) {
          const currentMeta = BossManager.getBossMetadata(BossManager.getActiveBossId());
          const defeatedName = currentMeta.name;
          const currentIdx = PantheonManager.getCurrentBossIndex() + 1;
          const totalBosses = PantheonManager.getTotalBosses();
          const timeFormatted = PantheonManager.getFormattedTime();

          const next = PantheonManager.advanceToNextBoss();
          if (next.hasNext && next.nextBossId) {
            const nextMeta = BossManager.getBossMetadata(next.nextBossId);
            setTransitionInfo({
              defeatedBossName: defeatedName,
              nextBossMetadata: nextMeta,
              currentBossIndex: currentIdx,
              totalBosses,
              timeFormatted
            });
          } else {
            // Conquered Pantheon of the Void!
            if (videoRecorderRef.current) {
              videoRecorderRef.current.stop().then(blob => {
                const url = blob ? URL.createObjectURL(blob) : undefined;
                setVictoryInfo({
                  finalTimeMs: next.finalTimeMs || 0,
                  finalTimeFormatted: next.finalTimeFormatted || timeFormatted,
                  replayFrames: next.replayFrames || [],
                  videoBlobUrl: url
                });
                videoRecorderRef.current = null;
                isRecordingRef.current = false;
              });
            } else {
              setVictoryInfo({
                finalTimeMs: next.finalTimeMs || 0,
                finalTimeFormatted: next.finalTimeFormatted || timeFormatted,
                replayFrames: next.replayFrames || [],
              });
            }
          }
        } else {
          setTimeout(onVictory, 1500);
        }
      }
    });

    engineRef.current = engine;
    engine.start();
    
    return () => {
      engine.destroy();
      engineRef.current = null;
      AudioManager.stopMusic();
    };
  }, [battleIndex, onGameOver, onVictory]);

  const handleContinueNextBoss = useCallback(() => {
    setTransitionInfo(null);
    setBattleIndex(b => b + 1);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Secret sequence blocked in Pantheon Mode
      if (!PantheonManager.isActive()) {
        const code = e.code;
        const currentIdx = sequenceState.current;
        let matched = false;
        if (currentIdx === 0 && code === 'KeyQ') matched = true;
        else if (currentIdx === 1 && code === 'KeyQ') matched = true;
        else if (currentIdx === 2 && code === 'KeyR') matched = true;
        else if (currentIdx === 3 && code === 'KeyR') matched = true;
        else if (currentIdx === 4 && (code === 'Key2' || code === 'Digit2')) matched = true;

        if (matched) {
          sequenceState.current++;
          if (sequenceState.current >= 5) {
            sequenceState.current = 0;
            setShowAtomicConfirm(true);
            (window as any).Achievements?.onSecretCodeUsed('QQRR2');
          }
        } else {
          sequenceState.current = (code === 'KeyQ') ? 1 : 0;
        }

        // Secret code 44552: Arcane Cursor Combat
        const cIdx = cursorCodeState.current;
        let cMatched = false;
        const key = e.key;
        if (cIdx === 0 && (code === 'Digit4' || code === 'Numpad4' || key === '4')) cMatched = true;
        else if (cIdx === 1 && (code === 'Digit4' || code === 'Numpad4' || key === '4')) cMatched = true;
        else if (cIdx === 2 && (code === 'Digit5' || code === 'Numpad5' || key === '5')) cMatched = true;
        else if (cIdx === 3 && (code === 'Digit5' || code === 'Numpad5' || key === '5')) cMatched = true;
        else if (cIdx === 4 && (code === 'Digit2' || code === 'Numpad2' || key === '2')) cMatched = true;

        if (cMatched) {
          cursorCodeState.current++;
          if (cursorCodeState.current >= 5) {
            cursorCodeState.current = 0;
            (window as any).Achievements?.onSecretCodeUsed('44552');
            if (engineRef.current) {
              const nextVal = !engineRef.current.isCursorCombatActive;
              engineRef.current.isCursorCombatActive = nextVal;
              setCursorCodeNotification(
                nextVal
                  ? '✦ CÓDIGO 44552 ATIVADO: CURSOR DE COMBATE & MAGIAS ESPECIAIS! ✦'
                  : '✦ CURSOR DE COMBATE DESATIVADO ✦'
              );
              setTimeout(() => {
                setCursorCodeNotification(null);
              }, 4000);
            }
          }
        } else {
          cursorCodeState.current = (code === 'Digit4' || code === 'Numpad4' || key === '4') ? 1 : 0;
        }
      }

      if (e.code === 'Escape') {
        if (showOptionsMenu) {
          setShowOptionsMenu(false);
        } else if (showCharms) {
          setShowCharms(false);
        } else if (showAbilities) {
          setShowAbilities(false);
        } else if (showSettings) {
          setShowSettings(false);
        } else if (showLeaderboard) {
          setShowLeaderboard(false);
        } else if (!showAtomicConfirm) {
          setIsPaused(p => !p);
        }
      } else if (e.code === 'KeyC' || e.code === 'Tab') {
        e.preventDefault();
        setShowCharms(c => !c);
      } else if (e.code === 'KeyP') {
        e.preventDefault();
        setShowAbilities(a => !a);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showCharms, showAbilities, showSettings, showOptionsMenu, showAtomicConfirm, showLeaderboard]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const isAnyMenuOpen = isPaused || showSettings || showGamepadMenu || showOptionsMenu || showCharms || showAbilities || transitionInfo !== null || victoryInfo !== null || showLeaderboard || defeatInfo !== null;
    if (isAnyMenuOpen) {
      engine.running = false;
    } else {
      engine.input.reloadBindings();
      engine.refreshModifiers(); // Apply any changes from Charm menu
      const isDead = engine.player.health <= 0 && engine.player.lifeblood <= 0;
      if (!engine.running && !isDead && !engine.boss.isDefeated) {
        engine.start();
      }
    }
  }, [isPaused, showSettings, showGamepadMenu, showOptionsMenu, showCharms, showAbilities, transitionInfo, victoryInfo, showLeaderboard, defeatInfo]);

  return (
    <motion.div 
      ref={containerRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative w-full h-full w-screen h-screen overflow-hidden bg-[#020617] flex items-center justify-center"
    >
      <canvas 
        ref={canvasRef} 
        width={canvasDimensions.w} 
        height={canvasDimensions.h} 
        className={`w-full h-full block bg-[#020617] touch-none ${displayMode === 'fill' ? 'object-cover' : displayMode === 'stretch' ? 'object-fill' : 'object-contain'}`}
        style={{ imageRendering: 'pixelated' }}
        onContextMenu={(e) => e.preventDefault()}
      />
      {touchEnabled && <MobileControls />}
      {gameState && <GameUI state={gameState} />}

      {/* Global Pantheon Timer Overlay - Centered at Top */}
      {PantheonManager.isActive() && !gameState?.isGameOver && !gameState?.isVictory && (
        <div className="absolute top-8 right-1/2 translate-x-1/2 z-30 pointer-events-none drop-shadow-lg">
          <PantheonTimer />
        </div>
      )}

      {/* Top Right Quick Action Buttons */}
      <div className="absolute top-4 right-4 z-30 flex items-center gap-2">
        {PantheonManager.isActive() && (
          <button
            onClick={() => {
              AudioManager.playSound('select');
              setShowLeaderboard(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-serif tracking-wider uppercase text-amber-300 bg-slate-950/80 hover:bg-slate-900 border border-amber-500/50 hover:border-amber-400 rounded-full backdrop-blur-sm transition-all shadow-md"
            title="Placar de Líderes"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Placar</span>
          </button>
        )}

        <button
          onClick={() => {
            AudioManager.playSound('select');
            setIsPaused(p => !p);
          }}
          className="px-3 py-1.5 text-xs font-serif tracking-wider uppercase text-slate-300 bg-slate-950/70 hover:bg-slate-900 border border-slate-700 hover:border-slate-500 rounded-full backdrop-blur-sm transition-all shadow-md"
          title="Pausar [Esc]"
        >
          <span>Pausa</span>
        </button>
      </div>
      
      {/* FPS Display Overlay */}
      {showFps && (
        <div className="absolute top-4 right-32 z-30 bg-slate-950/80 border border-slate-800 text-amber-300 font-mono text-xs px-2.5 py-1 rounded backdrop-blur-sm pointer-events-none select-none shadow-md">
          {fps} FPS
        </div>
      )}

      {/* Pause Menu Modal */}
      <AnimatePresence>
        {isPaused && !showSettings && !showGamepadMenu && !showOptionsMenu && !showCharms && !showAbilities && (
          <motion.div
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm z-40 flex flex-col items-center justify-center select-none"
          >
            {/* Vignette effect */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(0,0,0,0.4)_100%)] pointer-events-none" />

            <motion.h2 
              initial={{ y: -10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="text-4xl md:text-5xl font-serif text-slate-100 tracking-[0.4em] uppercase mb-12 drop-shadow-[0_0_15px_rgba(255,255,255,0.2)]"
            >
              Pausado
            </motion.h2>
            
            <div className="flex flex-col items-center gap-1 w-full max-w-xs relative">
              {/* Vertical list of HK-style menu buttons */}
              <PauseMenuButton 
                label="Continuar" 
                onClick={() => setIsPaused(false)} 
                primary 
              />
              
              <div className="w-48 h-px bg-gradient-to-r from-transparent via-slate-700/50 to-transparent my-2" />

              <PauseMenuButton 
                label="Amuletos" 
                onClick={() => setShowCharms(true)} 
              />
              
              <PauseMenuButton 
                label="Ajustes de Vídeo" 
                onClick={() => setShowOptionsMenu(true)} 
              />

              <PauseMenuButton 
                label="Teclas de Atalho (Teclado)" 
                onClick={() => setShowSettings(true)} 
              />

              <PauseMenuButton 
                label="Configurar Controle (Gamepad)" 
                onClick={() => setShowGamepadMenu(true)} 
              />

              <PauseMenuButton 
                label="Tela Cheia" 
                onClick={requestFullscreen} 
              />

              <PauseMenuButton 
                label="Baixar Jogo para PC (Atalho: AA DD 22)" 
                onClick={async () => {
                  AudioManager.playSound('apply');
                  const res = await downloadGamePackage();
                  window.dispatchEvent(new CustomEvent('secret-download-triggered', { detail: { pwaPrompted: res.pwaPrompted } }));
                }} 
              />

              <div className="w-48 h-px bg-gradient-to-r from-transparent via-slate-700/50 to-transparent my-2" />

              <PauseMenuButton 
                label="Sair para o Menu" 
                onClick={onBackToMenu}
                danger
              />
            </div>
            
            {/* Bottom Flourish */}
            <div className="mt-16 flex items-center gap-4 opacity-30">
              <div className="w-12 h-0.5 bg-slate-500 rounded-full" />
              <div className="w-2 h-2 rounded-full border border-slate-400 rotate-45" />
              <div className="w-12 h-0.5 bg-slate-500 rounded-full" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Settings Options (Video/Audio/Graphics) Modal */}
      <AnimatePresence>
        {showOptionsMenu && (
          <SettingsMenu onClose={() => setShowOptionsMenu(false)} />
        )}
      </AnimatePresence>

      {/* Gamepad / Controller Settings Modal */}
      <AnimatePresence>
        {showGamepadMenu && (
          <GamepadMenu onClose={() => setShowGamepadMenu(false)} />
        )}
      </AnimatePresence>

      {/* Native Abilities Modal */}
      <AnimatePresence>
        {showAbilities && (
          <AbilitiesMenu onClose={() => setShowAbilities(false)} />
        )}
      </AnimatePresence>

      {/* Charm Menu Modal */}
      <AnimatePresence>
        {showCharms && (
          <CharmMenu 
            onClose={() => {
              setShowCharms(false);
              if (engineRef.current) {
                engineRef.current.refreshModifiers();
              }
            }} 
            inGame={true} 
          />
        )}
      </AnimatePresence>

      {/* Controls Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <ControlsMenu onClose={() => { setShowSettings(false); }} />
        )}
      </AnimatePresence>

      {/* Pantheon Boss Transition Banner */}
      <AnimatePresence>
        {transitionInfo && (
          <PantheonTransitionBanner
            defeatedBossName={transitionInfo.defeatedBossName}
            nextBossMetadata={transitionInfo.nextBossMetadata}
            currentBossIndex={transitionInfo.currentBossIndex}
            totalBosses={transitionInfo.totalBosses}
            timeFormatted={transitionInfo.timeFormatted}
            onContinue={handleContinueNextBoss}
          />
        )}
      </AnimatePresence>

      {/* Pantheon Victory Name Input Registration Modal */}
      <AnimatePresence>
        {victoryInfo && (
          <PantheonVictoryModal
            finalTimeMs={victoryInfo.finalTimeMs}
            finalTimeFormatted={victoryInfo.finalTimeFormatted}
            replayFrames={victoryInfo.replayFrames}
            videoBlobUrl={victoryInfo.videoBlobUrl}
            onSubmitted={(recordId) => {
              setVictoryInfo(null);
              setHighlightRecordId(recordId);
              setShowLeaderboard(true);
            }}
            onCancel={() => {
              setVictoryInfo(null);
              onVictory();
            }}
          />
        )}
      </AnimatePresence>

      {/* Pantheon Leaderboard Modal */}
      <AnimatePresence>
        {showLeaderboard && (
          <PantheonLeaderboardModal
            highlightRecordId={highlightRecordId}
            onClose={() => {
              setShowLeaderboard(false);
              if (victoryInfo === null && !PantheonManager.isActive()) {
                onVictory();
              }
            }}
          />
        )}
      </AnimatePresence>

      {/* Pantheon Defeat Modal */}
      <AnimatePresence>
        {defeatInfo && (
          <PantheonDefeatModal
            defeatedByBoss={defeatInfo.defeatedByBoss}
            bossIndex={defeatInfo.bossIndex}
            totalBosses={defeatInfo.totalBosses}
            elapsedTimeFormatted={defeatInfo.elapsedTimeFormatted}
            onRetryPantheon={() => {
              setDefeatInfo(null);
              PantheonManager.startPantheon();
              setBattleIndex(b => b + 1);
            }}
            onReturnToMenu={() => {
              setDefeatInfo(null);
              PantheonManager.cancelPantheon();
              onGameOver();
            }}
          />
        )}
      </AnimatePresence>

      {/* Secret Code 44552 Floating Toast Alert */}
      <AnimatePresence>
        {cursorCodeNotification && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="absolute top-6 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-6 py-2.5 bg-slate-950/90 border border-cyan-500/60 rounded-full backdrop-blur-md shadow-[0_0_30px_rgba(6,182,212,0.4)] text-center"
          >
            <span className="text-sm md:text-base font-serif font-bold text-cyan-300 tracking-wider">
              {cursorCodeNotification}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Atomic Confirmation Modal (Disabled in Pantheon mode) */}
      <AnimatePresence>
        {showAtomicConfirm && !PantheonManager.isActive() && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="absolute inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex flex-col items-center justify-center p-6 text-center"
          >
            <h2 className="text-3xl md:text-5xl font-serif text-cyan-400 tracking-wider uppercase mb-8 drop-shadow-[0_0_25px_rgba(6,182,212,0.6)]">
              vc quer MESMO FAZER ISSO!!!!!!!!!!!
            </h2>
            <div className="flex gap-6">
              <button
                onClick={() => {
                  setShowAtomicConfirm(false);
                  BossManager.setAtomic(true);
                  (window as any).Achievements?.onAtomicRadianceSeen();
                  if (engineRef.current) {
                    engineRef.current.enableAtomicRadiance();
                  }
                }}
                className="px-10 py-4 text-xl font-serif bg-cyan-600 hover:bg-cyan-500 text-slate-950 rounded-lg transition-all shadow-[0_0_25px_rgba(6,182,212,0.6)] font-bold tracking-widest uppercase"
              >
                Sim
              </button>
              <button
                onClick={() => {
                  setShowAtomicConfirm(false);
                }}
                className="px-10 py-4 text-xl font-serif bg-slate-900 hover:bg-slate-700 text-slate-200 rounded-lg transition-all border border-slate-600 font-bold tracking-widest uppercase"
              >
                Não
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// --- Hollow Knight Styled Menu Button Helper ---
function PauseMenuButton({ 
  label, 
  onClick, 
  primary = false, 
  danger = false 
}: { 
  label: string; 
  onClick: () => void; 
  primary?: boolean; 
  danger?: boolean;
}) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <button
      onClick={() => {
        AudioManager.playSound('select');
        onClick();
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`group relative flex items-center justify-center py-3 px-12 transition-all duration-300 w-full ${
        isHovered ? 'scale-110' : 'scale-100'
      }`}
    >
      {/* Selection Markers (Hollow Knight Style) */}
      <AnimatePresence>
        {isHovered && (
          <>
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className="absolute left-0 text-amber-400 font-serif text-2xl"
            >
              ✦
            </motion.div>
            <motion.div
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              className="absolute right-0 text-amber-400 font-serif text-2xl"
            >
              ✦
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <span className={`text-xl md:text-2xl font-serif tracking-[0.2em] uppercase font-bold transition-colors ${
        isHovered 
          ? 'text-amber-300 drop-shadow-[0_0_12px_rgba(251,191,36,0.5)]' 
          : danger 
            ? 'text-red-500/70' 
            : primary 
              ? 'text-slate-100' 
              : 'text-slate-400'
      }`}>
        {label}
      </span>
    </button>
  );
}

