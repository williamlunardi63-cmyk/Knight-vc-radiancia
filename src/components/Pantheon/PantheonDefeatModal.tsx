import React from 'react';
import { motion } from 'motion/react';
import { Skull, RotateCcw, Home, Swords, Clock } from 'lucide-react';
import { AudioManager } from '../../audio/AudioManager';
import { BossMetadata } from '../../game/boss/BossRegistry';

interface PantheonDefeatModalProps {
  defeatedByBoss: BossMetadata | null;
  bossIndex: number;
  totalBosses: number;
  elapsedTimeFormatted: string;
  onRetryPantheon: () => void;
  onReturnToMenu: () => void;
}

export function PantheonDefeatModal({
  defeatedByBoss,
  bossIndex,
  totalBosses,
  elapsedTimeFormatted,
  onRetryPantheon,
  onReturnToMenu
}: PantheonDefeatModalProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-lg select-none font-serif"
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.9, y: 20 }}
        className="w-full max-w-lg bg-slate-950/95 border-2 border-red-950/80 hover:border-red-900/60 rounded-3xl p-6 md:p-8 shadow-[0_0_60px_rgba(220,38,38,0.2)] text-center relative overflow-hidden"
      >
        {/* Subtle background glow */}
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-64 h-64 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />

        {/* Skull Icon */}
        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-red-950/50 border border-red-500/40 flex items-center justify-center text-red-500 shadow-[0_0_25px_rgba(239,68,68,0.3)]">
          <Skull className="w-8 h-8 animate-pulse" />
        </div>

        {/* Main Title Required by User */}
        <h2 className="text-2xl md:text-3xl font-black text-slate-100 tracking-wider uppercase mb-3 drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
          Você não foi páreo para o Panteão do Vazio
        </h2>

        {/* Defeat Details */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5 mb-6 text-xs text-slate-300 font-sans flex flex-col gap-2">
          {defeatedByBoss && (
            <div className="flex items-center justify-between">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5 text-red-400" />
                Chefe Alcançado:
              </span>
              <span className="font-bold text-slate-200">
                {defeatedByBoss.name} ({bossIndex}/{totalBosses})
              </span>
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              Tempo até a Derrota:
            </span>
            <span className="font-mono font-bold text-amber-300">
              {elapsedTimeFormatted}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-3">
          <button
            id="btn-retry-pantheon"
            onClick={() => {
              AudioManager.playSound('apply');
              onRetryPantheon();
            }}
            className="w-full py-3.5 px-6 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-serif font-black text-sm uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(245,158,11,0.4)] hover:scale-[1.02] active:scale-[0.98] transition-all"
          >
            <RotateCcw className="w-4 h-4 fill-current" />
            <span>Tentar o Panteão novamente?</span>
          </button>

          <button
            id="btn-exit-to-menu"
            onClick={() => {
              AudioManager.playSound('select');
              onReturnToMenu();
            }}
            className="w-full py-3 px-6 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white font-serif text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 transition-all"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Voltar para o menu</span>
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
