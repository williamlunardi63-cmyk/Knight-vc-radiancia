import React from 'react';
import { AbilityManager, NativeAbility } from '../game/abilities';
import { motion } from 'motion/react';
import { Shield, Sparkles, Wind, ArrowDownCircle, Check, X } from 'lucide-react';
import { AudioManager } from '../audio/AudioManager';

interface AbilitiesMenuProps {
  onClose: () => void;
}

export function AbilitiesMenu({ onClose }: AbilitiesMenuProps) {
  const abilities = AbilityManager.getAllAbilities();
  const [, forceUpdate] = React.useReducer(x => x + 1, 0);

  const toggle = (ability: NativeAbility) => {
    AudioManager.playCharmEquip();
    if (ability.unlocked) {
      AbilityManager.lockAbility(ability.id);
    } else {
      AbilityManager.unlockAbility(ability.id);
    }
    forceUpdate();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex items-center justify-center p-6"
    >
      <motion.div
        initial={{ scale: 0.95, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 10 }}
        className="w-full max-w-xl bg-slate-900 border border-slate-700/80 rounded-2xl p-6 shadow-2xl flex flex-col gap-5 text-slate-100"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-2xl font-serif tracking-[0.18em] uppercase text-purple-300 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-400" />
              Poderes Nativos
            </h2>
            <p className="text-xs text-slate-400 mt-1 font-sans">
              Habilidades permanentes do personagem (independentes de amuletos).
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col gap-3 max-h-[60vh] overflow-y-auto pr-1">
          {abilities.map((ability) => {
            const isUnlocked = ability.unlocked;
            const isVoid = ability.element === 'void';

            return (
              <div
                key={ability.id}
                className={`flex items-center justify-between p-4 rounded-xl border transition-all ${
                  isUnlocked
                    ? isVoid
                      ? 'bg-purple-950/25 border-purple-600/50 shadow-[0_0_15px_rgba(168,85,247,0.15)]'
                      : 'bg-slate-800/60 border-sky-500/40 shadow-[0_0_15px_rgba(56,189,248,0.1)]'
                    : 'bg-slate-950/50 border-slate-800 opacity-60'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center border ${
                      isUnlocked
                        ? isVoid
                          ? 'bg-purple-900/40 border-purple-400 text-purple-300 shadow-inner'
                          : 'bg-sky-900/40 border-sky-400 text-sky-300 shadow-inner'
                        : 'bg-slate-800 border-slate-700 text-slate-500'
                    }`}
                  >
                    {ability.id === 'SHADE_CLOAK' && <Wind className="w-6 h-6" />}
                    {ability.id === 'DESOLATE_DIVE' && <ArrowDownCircle className="w-6 h-6" />}
                    {ability.id === 'DESCENDING_DARK' && <Shield className="w-6 h-6" />}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-serif text-base tracking-wide font-semibold text-slate-100">
                        {ability.name}
                      </h3>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-mono uppercase font-bold tracking-wider ${
                          isVoid
                            ? 'bg-purple-900/70 text-purple-300 border border-purple-700/50'
                            : 'bg-sky-900/70 text-sky-300 border border-sky-700/50'
                        }`}
                      >
                        {ability.element}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1 max-w-sm leading-relaxed">
                      {ability.description}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => toggle(ability)}
                  className={`px-4 py-2 rounded-lg text-xs font-serif tracking-wider uppercase transition-all flex items-center gap-1.5 ${
                    isUnlocked
                      ? 'bg-purple-600 hover:bg-purple-500 text-white font-semibold shadow-md'
                      : 'border border-slate-700 text-slate-400 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  {isUnlocked ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Ativo</span>
                    </>
                  ) : (
                    <span>Desbloquear</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs text-slate-400">
          <span>Dash do Vazio atravessa feixes e paredes de luz.</span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-serif transition-colors"
          >
            Fechar
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
