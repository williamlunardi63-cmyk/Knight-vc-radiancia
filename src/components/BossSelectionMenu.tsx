import React from 'react';
import { motion } from 'motion/react';
import { BOSS_REGISTRY, BossManager, BossMetadata } from '../game/boss/BossRegistry';
import { AudioManager } from '../audio/AudioManager';
import { ShieldAlert, Swords, X, Cpu, Zap, Sparkles, Flame, Trophy, ShieldCheck } from 'lucide-react';
import { PantheonManager } from '../game/pantheon/PantheonManager';

interface BossSelectionMenuProps {
  onClose: () => void;
  onStartFight: (bossId: string) => void;
  onStartPantheon?: () => void;
  onOpenLeaderboard?: () => void;
}

export function BossSelectionMenu({ onClose, onStartFight, onStartPantheon, onOpenLeaderboard }: BossSelectionMenuProps) {
  const activeBossId = BossManager.getActiveBossId();

  const handleSelect = (boss: BossMetadata) => {
    AudioManager.playSound('select');
    PantheonManager.cancelPantheon();
    BossManager.setActiveBoss(boss.id);
    onStartFight(boss.id);
  };

  const handlePantheonStart = () => {
    AudioManager.playSound('apply');
    if (onStartPantheon) {
      onStartPantheon();
    } else {
      const firstBoss = PantheonManager.startPantheon();
      onStartFight(firstBoss);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex items-center justify-center p-4 select-none overflow-y-auto"
    >
      <div className="bg-slate-900 border border-slate-700/60 rounded-3xl max-w-5xl w-full p-6 md:p-8 relative shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center mb-5 pb-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <Swords className="w-7 h-7 text-yellow-500" />
            <div>
              <h2 className="text-2xl md:text-3xl font-serif text-slate-100 tracking-wider">
                SELEÇÃO DE DESAFIOS
              </h2>
              <p className="text-slate-400 text-xs md:text-sm">
                Batalhas Individuais ou o Desafio Supremo: Panteão do Vazio
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-all"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="overflow-y-auto pr-1 space-y-6 flex-1">
          {/* Featured Grand Pantheon Banner Card */}
          <div className="bg-gradient-to-r from-amber-950/50 via-slate-950 to-amber-950/50 border-2 border-amber-500/70 rounded-2xl p-5 md:p-6 relative overflow-hidden shadow-[0_0_40px_rgba(245,158,11,0.25)]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-2 max-w-2xl">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2.5 py-0.5 rounded-full uppercase font-sans font-bold flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                    Modo Boss Rush Supremo
                  </span>
                  <span className="text-[10px] bg-emerald-950/60 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full uppercase font-sans flex items-center gap-1 font-semibold">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    Sem Trapaças
                  </span>
                </div>

                <h3 className="text-2xl md:text-3xl font-serif font-black text-amber-300 uppercase tracking-widest drop-shadow-[0_0_15px_rgba(251,191,36,0.4)]">
                  Panteão do Vazio
                </h3>

                <p className="text-slate-300 text-xs md:text-sm leading-relaxed font-sans">
                  Derrote todos os <strong>4 chefes em sequência sem morrer</strong> (O Cavaleiro &rarr; Moon Lord &rarr; Aura Eterna &rarr; Radiância Suprema). 
                  Inclui cronômetro ao vivo no canto inferior direito e gravação no <strong>Placar dos Campeões</strong> com sua build de amuletos!
                </p>
              </div>

              <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
                <button
                  id="btn-start-pantheon-modal"
                  onClick={handlePantheonStart}
                  className="px-6 py-3.5 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-serif font-black text-sm uppercase tracking-widest rounded-xl flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(245,158,11,0.5)] transition-all hover:scale-105"
                >
                  <Flame className="w-4 h-4 fill-current" />
                  <span>Iniciar Panteão</span>
                </button>

                {onOpenLeaderboard && (
                  <button
                    onClick={() => { AudioManager.playSound('select'); onOpenLeaderboard(); }}
                    className="px-5 py-2.5 bg-slate-900/90 hover:bg-slate-800 border border-amber-500/40 text-amber-300 font-serif text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Trophy className="w-3.5 h-3.5 text-amber-400" />
                    <span>Ver Placar de Líderes</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Section Divider */}
          <div className="flex items-center gap-3">
            <span className="text-xs uppercase tracking-widest font-sans font-bold text-slate-400">
              Ou escolha um chefe individual para treinar:
            </span>
            <div className="h-px bg-slate-800 flex-1" />
          </div>

          {/* Boss Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {BOSS_REGISTRY.map((boss) => {
              const isActive = boss.id === activeBossId && !PantheonManager.isActive();

              return (
                <motion.div
                  key={boss.id}
                  whileHover={{ scale: 1.01, translateY: -2 }}
                  transition={{ duration: 0.2 }}
                  className={`flex flex-col justify-between bg-gradient-to-b ${boss.themeColor} border ${
                    isActive ? 'border-yellow-400 shadow-[0_0_25px_rgba(234,179,8,0.25)]' : 'border-slate-800 hover:border-slate-600'
                  } rounded-2xl p-5 relative overflow-hidden`}
                >
                  <div>
                    {/* Top Badge */}
                    <div className="flex justify-between items-start mb-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center border border-white/20 shadow-lg"
                        style={{ backgroundColor: `${boss.iconColor}25`, borderColor: boss.iconColor }}
                      >
                        <Sparkles className="w-5 h-5" style={{ color: boss.iconColor }} />
                      </div>
                      <span
                        className={`text-[10px] px-2.5 py-1 rounded-full font-bold uppercase tracking-wider ${
                          boss.difficulty === 'Absoluto'
                            ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/40'
                            : boss.difficulty === 'Pesadelo'
                            ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                            : 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        }`}
                      >
                        {boss.difficulty}
                      </span>
                    </div>

                    {/* Title */}
                    <h3 className="text-xl font-serif text-slate-100 font-bold mb-0.5">
                      {boss.name}
                    </h3>
                    <p className="text-xs text-yellow-500/90 italic mb-2.5">
                      {boss.subtitle}
                    </p>

                    {/* Description */}
                    <p className="text-slate-300 text-xs leading-relaxed mb-4">
                      {boss.description}
                    </p>
                  </div>

                  <div>
                    {/* Specs & Capabilities */}
                    <div className="flex flex-wrap gap-1.5 mb-4 text-[10px]">
                      <span className="flex items-center gap-1 bg-slate-950/60 text-slate-300 px-2 py-0.5 rounded-md border border-slate-800">
                        <Zap className="w-3 h-3 text-yellow-400" />
                        {boss.phaseCount} Fases
                      </span>
                      {boss.hasAdaptiveAI && (
                        <span className="flex items-center gap-1 bg-amber-950/50 text-amber-300 px-2 py-0.5 rounded-md border border-amber-800/60 font-semibold">
                          <Cpu className="w-3 h-3 text-amber-400" />
                          IA Adaptativa
                        </span>
                      )}
                      {boss.hasParry && (
                        <span className="flex items-center gap-1 bg-cyan-950/50 text-cyan-300 px-2 py-0.5 rounded-md border border-cyan-800/60">
                          <ShieldAlert className="w-3 h-3 text-cyan-400" />
                          Parry
                        </span>
                      )}
                    </div>

                    {/* Start Button */}
                    <button
                      onClick={() => handleSelect(boss)}
                      className={`w-full py-2.5 rounded-xl font-serif font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                        isActive
                          ? 'bg-yellow-500 text-slate-950 hover:bg-yellow-400 shadow-[0_0_15px_rgba(234,179,8,0.4)]'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white border border-slate-700'
                      }`}
                    >
                      <Swords className="w-3.5 h-3.5" />
                      <span>Desafiar {boss.name}</span>
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Footer info */}
        <div className="text-center text-[11px] text-slate-500 border-t border-slate-800/80 pt-3 mt-4 shrink-0">
          No Panteão do Vazio, todos os códigos, trapaças e poderes adulterados são neutralizados para garantir uma corrida legítima.
        </div>
      </div>
    </motion.div>
  );
}

