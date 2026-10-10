import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  Trophy, Sparkles, Flame, Skull, Swords, Sun, ShieldCheck, Moon, Zap, 
  Mountain, Crown, X, Lock, Key, Terminal, Eye, Bug, Users, ShieldAlert,
  HelpCircle, Compass
} from 'lucide-react';
import { Achievement, Achievements } from '../../game/achievements/AchievementManager';
import { AudioManager } from '../../audio/AudioManager';

const iconMap: Record<string, React.ReactNode> = {
  Trophy: <Trophy className="w-8 h-8" />,
  Sparkles: <Sparkles className="w-8 h-8" />,
  Flame: <Flame className="w-8 h-8" />,
  Skull: <Skull className="w-8 h-8" />,
  Swords: <Swords className="w-8 h-8" />,
  Sun: <Sun className="w-8 h-8" />,
  ShieldCheck: <ShieldCheck className="w-8 h-8" />,
  Moon: <Moon className="w-8 h-8" />,
  Zap: <Zap className="w-8 h-8" />,
  Mountain: <Mountain className="w-8 h-8" />,
  Crown: <Crown className="w-8 h-8" />,
  Key: <Key className="w-8 h-8" />,
  Terminal: <Terminal className="w-8 h-8" />,
  Eye: <Eye className="w-8 h-8" />,
  Bug: <Bug className="w-8 h-8" />,
  Users: <Users className="w-8 h-8" />,
  ShieldAlert: <ShieldAlert className="w-8 h-8" />
};

interface Props {
  onClose: () => void;
}

export function AchievementsModal({ onClose }: Props) {
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [unlockedCount, setUnlockedCount] = useState(0);
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  useEffect(() => {
    setAchievements(Achievements.getAchievements());
    setUnlockedCount(Achievements.getUnlockedCount());
  }, []);

  const filtered = achievements.filter(a => {
    if (filter === 'unlocked') return a.unlocked;
    if (filter === 'locked') return !a.unlocked;
    return true;
  });

  const getRarityLabel = (rarity: string) => {
    switch(rarity) {
      case 'bronze': return 'Bronze';
      case 'silver': return 'Prata';
      case 'gold': return 'Ouro';
      case 'platinum': return 'Platina';
      default: return rarity;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6 bg-black/90 backdrop-blur-lg select-none"
    >
      <div className="w-full max-w-4xl max-h-[88vh] bg-slate-950 border-2 border-slate-700 rounded-3xl shadow-[0_0_80px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col font-serif">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between px-6 py-5 border-b border-slate-800 bg-slate-900/60 gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-amber-500/20 text-amber-400 rounded-2xl border border-amber-500/30">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-black text-amber-50 tracking-wider">
                  CONQUISTAS SECRETAS
                </h2>
                <span className="text-[10px] uppercase font-sans tracking-widest px-2 py-0.5 rounded bg-sky-950/80 border border-sky-500/40 text-sky-400 font-bold">
                  Estilo Steam
                </span>
              </div>
              <div className="text-xs font-sans text-slate-400 mt-1 flex items-center gap-3">
                <span>Desbloqueadas: <strong className="text-amber-400">{unlockedCount}</strong> / {achievements.length}</span>
                <span className="text-slate-600">•</span>
                <span>Todas as conquistas permanecem secretas até serem conquistadas!</span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-2 self-end sm:self-center">
            {/* Filter Pills */}
            <div className="flex bg-slate-900 border border-slate-800 rounded-xl p-1 text-xs font-sans">
              <button
                onClick={() => setFilter('all')}
                className={`px-3 py-1 rounded-lg transition-all ${filter === 'all' ? 'bg-slate-700 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
              >
                Todas ({achievements.length})
              </button>
              <button
                onClick={() => setFilter('unlocked')}
                className={`px-3 py-1 rounded-lg transition-all ${filter === 'unlocked' ? 'bg-amber-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
              >
                Desbloqueadas ({unlockedCount})
              </button>
              <button
                onClick={() => setFilter('locked')}
                className={`px-3 py-1 rounded-lg transition-all ${filter === 'locked' ? 'bg-slate-800 text-sky-300 font-bold' : 'text-slate-400 hover:text-slate-200'}`}
              >
                Secretas ({achievements.length - unlockedCount})
              </button>
            </div>

            <button
              onClick={() => {
                AudioManager.playSound('cancel');
                onClose();
              }}
              className="p-2.5 text-slate-400 hover:text-white bg-slate-800/50 hover:bg-slate-700 rounded-xl transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Achievement Grid */}
        <div className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((ach) => {
              const isBronze = ach.rarity === 'bronze';
              const isSilver = ach.rarity === 'silver';
              const isGold = ach.rarity === 'gold';
              const isPlat = ach.rarity === 'platinum';
              
              const rarityBadge = 
                isBronze ? 'bg-amber-950/80 text-amber-500 border-amber-800/60' :
                isSilver ? 'bg-slate-800 text-slate-300 border-slate-600' :
                isGold ? 'bg-yellow-950/80 text-yellow-400 border-yellow-500/60' :
                'bg-cyan-950/80 text-cyan-300 border-cyan-400/60';

              const unlockedCardStyle = 
                isBronze ? 'text-amber-500 border-amber-700/40 bg-gradient-to-br from-amber-950/20 via-slate-950 to-slate-900/60' :
                isSilver ? 'text-slate-300 border-slate-500/40 bg-gradient-to-br from-slate-900/50 via-slate-950 to-slate-900/60' :
                isGold ? 'text-yellow-400 border-yellow-500/50 bg-gradient-to-br from-yellow-950/30 via-slate-950 to-slate-900/80 shadow-[0_0_20px_rgba(234,179,8,0.1)]' :
                'text-cyan-300 border-cyan-400/50 bg-gradient-to-br from-cyan-950/40 via-slate-950 to-slate-900/80 shadow-[0_0_25px_rgba(34,211,238,0.15)]';

              return (
                <div 
                  key={ach.id}
                  className={`relative overflow-hidden p-4 rounded-2xl border flex items-start gap-4 transition-all ${
                    ach.unlocked 
                      ? unlockedCardStyle 
                      : 'border-slate-800/70 bg-gradient-to-b from-[#131924] to-[#0c1017] hover:border-slate-700/80'
                  }`}
                >
                  {/* Left Icon Box */}
                  <div className={`p-3.5 rounded-xl border flex items-center justify-center shrink-0 w-16 h-16 ${
                    ach.unlocked 
                      ? (isPlat ? 'bg-cyan-950/60 border-cyan-400 text-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.4)]' :
                         isGold ? 'bg-amber-950/60 border-amber-400 text-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.3)]' :
                         isSilver ? 'bg-slate-800 border-slate-400 text-slate-200' :
                         'bg-amber-950/40 border-amber-700 text-amber-500')
                      : 'border-slate-700/50 bg-slate-900/70 text-slate-500 shadow-inner'
                  }`}>
                    {ach.unlocked ? (iconMap[ach.icon] || <Trophy className="w-8 h-8" />) : <Lock className="w-7 h-7 text-slate-500" />}
                  </div>
                  
                  {/* Text Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h3 className={`text-base font-bold truncate ${
                        ach.unlocked 
                          ? (isPlat ? 'text-cyan-100 font-black' : isGold ? 'text-amber-100 font-black' : 'text-slate-100 font-bold') 
                          : 'text-slate-400 font-medium tracking-wide flex items-center gap-1.5'
                      }`}>
                        {ach.unlocked ? (
                          ach.title
                        ) : (
                          <>
                            <HelpCircle className="w-3.5 h-3.5 text-sky-400 inline" />
                            <span>Conquista Secreta</span>
                          </>
                        )}
                      </h3>

                      <span className={`text-[9px] uppercase font-sans font-bold px-2 py-0.5 rounded border shrink-0 ${rarityBadge}`}>
                        {getRarityLabel(ach.rarity)}
                      </span>
                    </div>

                    {/* Description or Secret Hint */}
                    {ach.unlocked ? (
                      <p className="text-xs font-sans text-slate-300 leading-relaxed">
                        {ach.description}
                      </p>
                    ) : (
                      <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-2 mt-1">
                        <div className="text-[10px] font-sans font-bold text-sky-400 uppercase tracking-wider flex items-center gap-1 mb-0.5">
                          <Compass className="w-3 h-3" />
                          <span>Dica de Desbloqueio:</span>
                        </div>
                        <p className="text-xs font-sans text-slate-400 italic leading-snug">
                          "{ach.hint}"
                        </p>
                      </div>
                    )}

                    {/* Unlock timestamp */}
                    {ach.unlocked && ach.unlockedAt && (
                      <div className="text-[10px] font-sans text-amber-500/80 mt-2 uppercase tracking-widest font-bold">
                        ✦ Desbloqueada em {new Date(ach.unlockedAt).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer info */}
        <div className="px-6 py-3 border-t border-slate-800/80 bg-slate-900/40 text-center text-[11px] font-sans text-slate-500">
          Todas as conquistas usam notificações estilo Steam e são salvas no seu navegador.
        </div>
        
      </div>
    </motion.div>
  );
}
