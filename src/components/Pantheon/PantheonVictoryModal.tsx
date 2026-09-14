import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Trophy, Sparkles, Timer, Check, Flame, Swords, ShieldCheck, ArrowRight, AlertTriangle } from 'lucide-react';
import { CharmManager } from '../../charms/manager';
import { PantheonLeaderboard, ReplayFrame } from '../../game/pantheon/PantheonLeaderboard';
import { AccountManager } from '../../game/pantheon/AccountManager';
import { AudioManager } from '../../audio/AudioManager';

interface PantheonVictoryModalProps {
  finalTimeMs: number;
  finalTimeFormatted: string;
  replayFrames?: ReplayFrame[];
  onSubmitted: (newRecordId: string) => void;
  onCancel: () => void;
}

export function PantheonVictoryModal({
  finalTimeMs,
  finalTimeFormatted,
  replayFrames = [],
  onSubmitted,
  onCancel
}: PantheonVictoryModalProps) {
  const currentUser = AccountManager.getCurrentUser();
  const [playerName, setPlayerName] = useState(currentUser?.username || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const equippedCharms = CharmManager.getEquippedCharms();
  const isGuest = !currentUser;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) return;
    AudioManager.playSound('apply');
    setIsSubmitting(true);
    const finalName = playerName.trim() || currentUser?.username || 'Guerreiro do Vazio';
    const newRecord = await PantheonLeaderboard.addRecord(finalName, finalTimeMs, finalTimeFormatted, replayFrames);
    setTimeout(() => {
      onSubmitted(newRecord.id);
    }, 400);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6 bg-black/90 backdrop-blur-lg font-serif select-none"
    >
      <div 
        id="pantheon-victory-modal"
        className="w-full max-w-2xl bg-gradient-to-b from-slate-900 via-slate-950 to-black border-2 border-amber-500/70 rounded-3xl shadow-[0_0_80px_rgba(245,158,11,0.35)] overflow-hidden flex flex-col"
      >
        {/* Top Victory Banner */}
        <div className="bg-gradient-to-r from-amber-600/30 via-yellow-500/20 to-amber-600/30 border-b border-amber-500/40 p-6 text-center relative overflow-hidden">
          <motion.div
            initial={{ scale: 0.8, y: -10 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: 'spring', damping: 12 }}
            className="flex flex-col items-center gap-2"
          >
            <div className="w-16 h-16 rounded-3xl bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300 shadow-[0_0_30px_rgba(251,191,36,0.6)]">
              <Trophy className="w-9 h-9 animate-bounce" />
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-amber-300 tracking-[0.2em] uppercase drop-shadow-[0_0_20px_rgba(251,191,36,0.6)]">
              Panteão do Vazio Conquistado!
            </h1>
            <p className="text-xs md:text-sm text-slate-300 font-sans tracking-wide">
              Você derrotou todos os 4 chefes supremos em sequência sem morrer!
            </p>
          </motion.div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-6">
          {/* Time & Build Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Time Card */}
            <div className="bg-slate-900/90 border border-amber-500/40 p-4 rounded-2xl flex items-center justify-between shadow-inner">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-500/10 rounded-xl text-amber-400 border border-amber-500/30">
                  <Timer className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-sans tracking-widest text-slate-400 font-bold block">
                    Tempo Registrado
                  </span>
                  <span className="text-2xl font-black font-mono text-amber-300 tabular-nums">
                    {finalTimeFormatted}
                  </span>
                </div>
              </div>
            </div>

            {/* Bosses Cleared Card */}
            <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-2xl flex items-center justify-between shadow-inner">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-500/10 rounded-xl text-purple-400 border border-purple-500/30">
                  <Swords className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-sans tracking-widest text-slate-400 font-bold block">
                    Chefes Vencidos
                  </span>
                  <span className="text-xl font-bold font-serif text-slate-200">
                    4 / 4 (Sequência Perfeita)
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Charms Build Used (Bild de amuletos usado) */}
          <div className="bg-slate-950/60 border border-slate-800/80 p-4 rounded-2xl space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400 font-sans font-bold">
              <span className="flex items-center gap-1.5 uppercase tracking-wider text-amber-400">
                <Sparkles className="w-3.5 h-3.5" />
                Build de Amuletos Utilizada:
              </span>
              <span>{equippedCharms.length} amuletos equipados</span>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {equippedCharms.length > 0 ? (
                equippedCharms.map((c) => (
                  <span
                    key={c.id}
                    className="text-[11px] font-sans px-2.5 py-1 rounded-lg border flex items-center gap-1.5 bg-slate-900"
                    style={{
                      borderColor: `${c.palette?.primary || '#facc15'}60`,
                      color: c.palette?.primary || '#facc15'
                    }}
                  >
                    <span 
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: c.palette?.primary || '#facc15' }}
                    />
                    <span className="font-semibold">{c.name}</span>
                    <span className="text-[9px] text-slate-400 font-mono">({c.cost})</span>
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-500 italic font-sans">
                  Sem amuletos equipados (Desafio Puro do Ferrão)
                </span>
              )}
            </div>
          </div>

          {/* Name Input Field or Guest Warning */}
          {isGuest ? (
            <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/50 flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-200 font-sans leading-relaxed">
                <span className="font-bold text-amber-300 block mb-1">Modo Convidado (Sem Conta)</span>
                Você concluiu o Panteão do Vazio com sucesso, mas como está jogando sem conta, <span className="text-red-400 font-bold">seu recorde não pode ser salvo no Placar de Líderes</span>. Para salvar e atualizar seus recordes futuros, jogue logado em uma conta!
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <label 
                htmlFor="player-name-input"
                className="text-xs uppercase font-sans tracking-widest text-amber-300 font-bold flex items-center gap-2"
              >
                <span>Seu Nome para o Placar dos Campeões:</span>
              </label>
              <input
                id="player-name-input"
                type="text"
                required
                maxLength={26}
                readOnly
                value={playerName}
                className="w-full bg-slate-900 border-2 border-amber-500/50 rounded-xl px-4 py-3 text-base text-amber-200 font-serif shadow-lg cursor-not-allowed opacity-90"
              />
              <span className="text-[11px] text-slate-400 font-sans block">
                Gravando recorde para sua conta. Caso este tempo supere seu recorde anterior, ele será automaticamente atualizado.
              </span>
            </div>
          )}

          {/* Submit Button */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-5 py-2.5 text-xs font-serif uppercase tracking-widest text-slate-400 hover:text-white transition-colors"
            >
              {isGuest ? 'Retornar ao Menu' : 'Pular'}
            </button>

            {!isGuest && (
              <button
                id="btn-submit-pantheon-record"
                type="submit"
                disabled={isSubmitting}
                className="px-8 py-3 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 rounded-xl font-bold uppercase tracking-widest text-xs font-serif flex items-center gap-2 transition-all hover:scale-105 shadow-[0_0_25px_rgba(245,158,11,0.4)] disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>Gravar no Placar de Líderes</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      </div>
    </motion.div>
  );
}
