import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Play, Pause, RotateCcw, X, Timer, Swords, Sparkles, User, ShieldCheck } from 'lucide-react';
import { PantheonRecord } from '../../game/pantheon/PantheonLeaderboard';
import { AudioManager } from '../../audio/AudioManager';

interface PantheonReplayModalProps {
  record: PantheonRecord;
  onClose: () => void;
}

export function PantheonReplayModal({ record, onClose }: PantheonReplayModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const totalDurationMs = record.timeMs || 10000;
  const frames = record.replayFrames || [];

  useEffect(() => {
    let animId: number;
    let lastTime = performance.now();

    const updateReplay = () => {
      const now = performance.now();
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      if (isPlaying) {
        setCurrentTimeMs(prev => {
          const next = prev + dt * 1000 * 1.5; // 1.5x speed replay
          if (next >= totalDurationMs) {
            return 0; // loop
          }
          return next;
        });
      }

      renderCanvas();
      animId = requestAnimationFrame(updateReplay);
    };

    animId = requestAnimationFrame(updateReplay);
    return () => cancelAnimationFrame(animId);
  }, [isPlaying, totalDurationMs, frames]);

  const renderCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    // Clear background (Void Temple aesthetic)
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, width, height);

    // Draw arena floor & pillars
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, height - 80, width, 80);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, height - 90, width, 10);

    // Find current frame interpolation
    let activeFrame = frames[0];
    for (let i = 0; i < frames.length; i++) {
      if (frames[i].timeMs <= currentTimeMs) {
        activeFrame = frames[i];
      } else {
        break;
      }
    }

    const bossId = activeFrame?.bossId || 'absolute_knight';
    const bossHp = activeFrame?.bossHpPercent ?? 100;
    const knightX = activeFrame ? (activeFrame.knightX / 1200) * width : width / 2;
    const knightY = activeFrame ? (activeFrame.knightY / 800) * height : height - 150;
    const action = activeFrame?.actionState || 'idle';

    // Draw Boss silhouette
    ctx.save();
    ctx.fillStyle = bossId === 'radiance' ? '#fef08a' : bossId === 'moon_lord' ? '#38bdf8' : '#f59e0b';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(width * 0.75, height * 0.45, 45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Boss Name & HP Bar
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 12px serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Chefe: ${bossId.replace('_', ' ').toUpperCase()}`, width * 0.75, height * 0.25);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(width * 0.65, height * 0.28, width * 0.2, 8);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(width * 0.65, height * 0.28, (width * 0.2) * (bossHp / 100), 8);

    // Draw Knight
    ctx.save();
    ctx.fillStyle = '#f8fafc';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = action !== 'idle' ? 15 : 5;
    ctx.beginPath();
    ctx.arc(knightX, knightY, 16, 0, Math.PI * 2);
    ctx.fill();

    // Action indicator effect
    if (action === 'slash') {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(knightX, knightY, 30, 0, Math.PI);
      ctx.stroke();
    } else if (action === 'dash') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.4)';
      ctx.fillRect(knightX - 35, knightY - 10, 50, 20);
    }
    ctx.restore();
  };

  const progressPercent = Math.min(100, (currentTimeMs / totalDurationMs) * 100);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6 bg-black/90 backdrop-blur-lg select-none font-serif"
    >
      <div className="w-full max-w-3xl bg-gradient-to-b from-slate-900 via-slate-950 to-black border-2 border-amber-500/70 rounded-3xl shadow-[0_0_80px_rgba(245,158,11,0.35)] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-amber-500/30 bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-500/20 text-amber-300 rounded-xl border border-amber-500/40">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-lg font-black text-amber-300 tracking-wider uppercase">
                Replay da Gameplay • {record.name}
              </h2>
              <p className="text-xs text-slate-400 font-sans">
                Data: {record.date} | Tempo: {record.timeFormatted}
              </p>
            </div>
          </div>
          <button
            onClick={() => { AudioManager.playSound('select'); onClose(); }}
            className="p-2 text-slate-400 hover:text-white bg-slate-800/60 hover:bg-slate-800 rounded-xl transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Replay Canvas Stage */}
        <div className="relative w-full aspect-[16/9] bg-slate-950 overflow-hidden flex items-center justify-center border-b border-slate-800">
          <canvas
            ref={canvasRef}
            width={800}
            height={450}
            className="w-full h-full object-contain"
          />

          <div className="absolute top-4 left-4 px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700 text-xs font-mono text-amber-300 backdrop-blur-md flex items-center gap-2">
            <Timer className="w-4 h-4 text-amber-400" />
            <span>{Math.floor(currentTimeMs / 1000)}s / {Math.floor(totalDurationMs / 1000)}s</span>
          </div>

          <div className="absolute top-4 right-4 px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700 text-xs font-sans text-slate-300 backdrop-blur-md">
            {record.hasCursorMaster ? (
              <span className="text-yellow-400 font-bold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Speedrun de Cursor
              </span>
            ) : (
              <span className="text-slate-400 font-bold">Speedrun Padrão</span>
            )}
          </div>
        </div>

        {/* Controls Bar */}
        <div className="p-6 bg-slate-900/90 flex flex-col gap-4">
          {/* Scrubber */}
          <div 
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const clickX = e.clientX - rect.left;
              const ratio = Math.max(0, Math.min(1, clickX / rect.width));
              setCurrentTimeMs(ratio * totalDurationMs);
            }}
            className="relative w-full h-3 bg-slate-950 rounded-full cursor-pointer border border-slate-800 overflow-hidden"
          >
            <div 
              className="absolute top-0 left-0 h-full bg-gradient-to-r from-amber-500 to-yellow-400 rounded-full transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => { AudioManager.playSound('select'); setIsPlaying(!isPlaying); }}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl font-bold font-serif text-xs uppercase tracking-wider transition-all flex items-center gap-2 shadow-[0_0_15px_rgba(245,158,11,0.3)]"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Pausar' : 'Reproduzir'}</span>
              </button>

              <button
                onClick={() => { AudioManager.playSound('select'); setCurrentTimeMs(0); setIsPlaying(true); }}
                className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-all"
                title="Reiniciar Replay"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-400 font-sans italic">
              Simulação de Replay baseada em frames de telemetria da tentativa.
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
