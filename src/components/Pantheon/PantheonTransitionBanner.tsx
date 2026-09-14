import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Swords, Heart, Sparkles, ArrowRight, ShieldCheck, Flame } from 'lucide-react';
import { BossMetadata } from '../../game/boss/BossRegistry';
import { AudioManager } from '../../audio/AudioManager';

interface PantheonTransitionBannerProps {
  defeatedBossName: string;
  nextBossMetadata: BossMetadata;
  currentBossIndex: number;
  totalBosses: number;
  timeFormatted: string;
  onContinue: () => void;
}

export function PantheonTransitionBanner({
  defeatedBossName,
  nextBossMetadata,
  currentBossIndex,
  totalBosses,
  timeFormatted,
  onContinue
}: PantheonTransitionBannerProps) {
  const [countdown, setCountdown] = useState(4);

  useEffect(() => {
    AudioManager.playSound('apply');
    const interval = setInterval(() => {
      setCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (countdown === 0) {
      onContinue();
    }
  }, [countdown, onContinue]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md select-none font-serif"
    >
      <div className="w-full max-w-xl bg-slate-950 border border-amber-500/60 rounded-3xl p-6 md:p-8 text-center space-y-6 shadow-[0_0_80px_rgba(245,158,11,0.3)]">
        {/* Top Tag */}
        <div className="flex items-center justify-center gap-2 text-xs font-sans uppercase tracking-widest text-amber-400 font-bold">
          <Flame className="w-4 h-4 text-amber-500 animate-pulse" />
          <span>Panteão do Vazio • Sequência em Andamento</span>
        </div>

        {/* Defeated Boss */}
        <div className="space-y-1">
          <span className="text-xs text-slate-400 uppercase tracking-widest font-sans">
            Chefe Derrotado ({currentBossIndex}/{totalBosses})
          </span>
          <h2 className="text-2xl md:text-3xl font-bold text-slate-100 uppercase tracking-wider">
            {defeatedBossName}
          </h2>
        </div>

        {/* Divider */}
        <div className="h-px bg-gradient-to-r from-transparent via-amber-500/40 to-transparent my-2" />

        {/* Next Boss Announcement */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-2">
          <span className="text-xs text-amber-400 uppercase tracking-widest font-sans font-bold flex items-center justify-center gap-1.5">
            <Swords className="w-4 h-4" />
            Próximo Oponente ({currentBossIndex + 1}/{totalBosses}):
          </span>
          <h3 
            className="text-2xl md:text-3xl font-bold tracking-wide"
            style={{ color: nextBossMetadata.iconColor || '#facc15' }}
          >
            {nextBossMetadata.name}
          </h3>
          <p className="text-xs text-slate-400 font-sans italic">
            "{nextBossMetadata.subtitle}"
          </p>
        </div>

        {/* Status: HP & Soul Replenished */}
        <div className="flex items-center justify-center gap-4 text-xs font-sans text-emerald-400 bg-emerald-950/40 border border-emerald-500/30 py-2.5 px-4 rounded-xl">
          <div className="flex items-center gap-1.5">
            <Heart className="w-4 h-4 text-emerald-400" />
            <span>Vitalidade & Alma Restauradas</span>
          </div>
          <span className="text-slate-600">•</span>
          <div className="flex items-center gap-1.5 font-mono text-amber-300">
            <span>Tempo: {timeFormatted}</span>
          </div>
        </div>

        {/* Action Button & Countdown */}
        <div className="pt-2">
          <button
            id="btn-pantheon-continue"
            onClick={() => { AudioManager.playSound('apply'); onContinue(); }}
            className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 rounded-xl font-bold uppercase tracking-widest text-sm flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(245,158,11,0.4)] transition-all hover:scale-[1.02]"
          >
            <span>Entrar na Arena ({countdown}s)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}
