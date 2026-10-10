import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, Sparkles, Flame, Skull, Swords, Sun, ShieldCheck, Moon, Zap, 
  Mountain, Crown, Key, Terminal, Eye, Bug, Users, ShieldAlert 
} from 'lucide-react';
import { Achievement, Achievements } from '../../game/achievements/AchievementManager';

const iconMap: Record<string, React.ReactNode> = {
  Trophy: <Trophy className="w-7 h-7" />,
  Sparkles: <Sparkles className="w-7 h-7" />,
  Flame: <Flame className="w-7 h-7" />,
  Skull: <Skull className="w-7 h-7" />,
  Swords: <Swords className="w-7 h-7" />,
  Sun: <Sun className="w-7 h-7" />,
  ShieldCheck: <ShieldCheck className="w-7 h-7" />,
  Moon: <Moon className="w-7 h-7" />,
  Zap: <Zap className="w-7 h-7" />,
  Mountain: <Mountain className="w-7 h-7" />,
  Crown: <Crown className="w-7 h-7" />,
  Key: <Key className="w-7 h-7" />,
  Terminal: <Terminal className="w-7 h-7" />,
  Eye: <Eye className="w-7 h-7" />,
  Bug: <Bug className="w-7 h-7" />,
  Users: <Users className="w-7 h-7" />,
  ShieldAlert: <ShieldAlert className="w-7 h-7" />
};

export function AchievementToast() {
  const [queue, setQueue] = useState<Achievement[]>([]);
  const [current, setCurrent] = useState<Achievement | null>(null);

  useEffect(() => {
    // Bind globally so GameEngine or any game script can trigger achievements
    if (!(window as any).Achievements) {
      (window as any).Achievements = Achievements;
    }

    const unsub = Achievements.subscribe((ach) => {
      setQueue((q) => [...q, ach]);
    });
    return unsub;
  }, []);

  useEffect(() => {
    // If no active achievement is displaying and there's one in queue, pop it
    if (!current && queue.length > 0) {
      const next = queue[0];
      setQueue((prev) => prev.slice(1));
      setCurrent(next);
    }
  }, [current, queue]);

  // Separate effect dedicated strictly to dismissing the active achievement after 4.2 seconds
  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => {
      setCurrent(null);
    }, 4200);
    return () => clearTimeout(timer);
  }, [current]);

  return (
    <div className="fixed bottom-4 right-4 z-[9999] pointer-events-none select-none font-sans">
      <AnimatePresence>
        {current && (
          <motion.div
            key={current.id}
            initial={{ opacity: 0, x: 120, y: 10, scale: 0.95 }}
            animate={{ 
              opacity: 1, 
              x: 0, 
              y: 0, 
              scale: 1,
              transition: { type: 'spring', stiffness: 420, damping: 28, mass: 0.8 }
            }}
            exit={{ 
              opacity: 0, 
              x: 80, 
              scale: 0.95, 
              transition: { duration: 0.3, ease: 'easeIn' } 
            }}
            onClick={() => setCurrent(null)}
            className="w-[340px] max-w-[calc(100vw-2rem)] rounded-md overflow-hidden bg-gradient-to-b from-[#1b2838] via-[#171a21] to-[#0e141b] border border-[#2a475e]/80 shadow-[0_12px_32px_rgba(0,0,0,0.85),0_0_1px_rgba(102,192,244,0.4)] backdrop-blur-md flex items-stretch pointer-events-auto cursor-pointer transition-opacity hover:opacity-95"
          >
            {/* Left Accent Stripe (Steam Blue) */}
            <div className="w-1.5 bg-gradient-to-b from-[#66c0f4] via-[#1999e3] to-[#104b7d] shrink-0" />

            {/* Achievement Icon Box */}
            <div className="p-3 flex items-center justify-center shrink-0">
              <div 
                className={`w-14 h-14 rounded-sm flex items-center justify-center border shadow-inner ${
                  current.rarity === 'platinum'
                    ? 'bg-gradient-to-br from-cyan-950/80 to-[#0b1b2b] border-cyan-400 text-cyan-300 drop-shadow-[0_0_10px_rgba(34,211,238,0.7)]'
                    : current.rarity === 'gold'
                    ? 'bg-gradient-to-br from-amber-950/80 to-[#1f1707] border-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.6)]'
                    : current.rarity === 'silver'
                    ? 'bg-gradient-to-br from-slate-800 to-[#18202b] border-slate-300 text-slate-200'
                    : 'bg-gradient-to-br from-[#121922] to-[#0a0f16] border-[#314358] text-[#8f98a0]'
                }`}
              >
                {iconMap[current.icon] || <Trophy className="w-7 h-7" />}
              </div>
            </div>

            {/* Content Area */}
            <div className="py-3 pr-4 pl-1 flex-1 flex flex-col justify-center min-w-0">
              {/* Header: Steam Logo + Label */}
              <div className="flex items-center gap-1.5 mb-1">
                {/* Official Steam Valve icon */}
                <svg className="w-3.5 h-3.5 text-[#66c0f4] shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M11.979 0C5.377 0 0 5.377 0 11.979c0 5.342 3.513 9.871 8.358 11.416l3.353-4.885a3.847 3.847 0 0 1-.365-1.636 3.87 3.87 0 0 1 3.87-3.87c.18 0 .356.012.529.036l2.908-4.228A6.388 6.388 0 0 0 12.016 5.6a6.417 6.417 0 0 0-6.416 6.416c0 .484.053.954.154 1.406L.266 15.68A11.966 11.966 0 0 0 11.979 24c6.602 0 11.979-5.377 11.979-11.979C23.958 5.377 18.58 0 11.979 0zm-4.7 17.518-2.613 3.805A10.276 10.276 0 0 1 1.77 12.016c0-5.637 4.587-10.224 10.224-10.224 5.637 0 10.224 4.587 10.224 10.224 0 5.637-4.587 10.224-10.224 10.224a10.237 10.237 0 0 1-4.715-1.15z"/>
                </svg>
                <span className="text-[10px] font-bold tracking-wider uppercase text-[#66c0f4]">
                  Conquista Desbloqueada!
                </span>
              </div>

              {/* Title */}
              <div className="text-[13px] font-bold text-[#ffffff] leading-snug truncate drop-shadow-sm">
                {current.title}
              </div>

              {/* Description */}
              <div className="text-[11px] text-[#8f98a0] leading-tight line-clamp-1 mt-0.5">
                {current.description}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

