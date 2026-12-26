import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Timer, Flame } from 'lucide-react';
import { PantheonManager } from '../../game/pantheon/PantheonManager';

export function PantheonTimer() {
  const timeRef = useRef<HTMLSpanElement>(null);
  const [bossInfo, setBossInfo] = useState(() => ({
    index: PantheonManager.getCurrentBossIndex() + 1,
    total: PantheonManager.getTotalBosses(),
    metadata: PantheonManager.getCurrentBossMetadata()
  }));

  useEffect(() => {
    let lastBossIdx = PantheonManager.getCurrentBossIndex();
    const tick = () => {
      if (!PantheonManager.isActive()) return;
      if (timeRef.current) {
        timeRef.current.textContent = PantheonManager.getFormattedTime();
      }
      const curIdx = PantheonManager.getCurrentBossIndex();
      if (curIdx !== lastBossIdx) {
        lastBossIdx = curIdx;
        setBossInfo({
          index: curIdx + 1,
          total: PantheonManager.getTotalBosses(),
          metadata: PantheonManager.getCurrentBossMetadata()
        });
      }
    };
    tick();
    const timerId = window.setInterval(tick, 85);
    return () => window.clearInterval(timerId);
  }, []);

  if (!PantheonManager.isActive()) return null;

  return (
    <motion.div
      id="pantheon-hud-timer"
      initial={{ opacity: 0, y: 15, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 15 }}
      className="fixed bottom-3 right-3 z-40 select-none pointer-events-none"
    >
      <div className="bg-slate-950/92 border border-amber-500/40 rounded-xl px-3 py-1.5 shadow-[0_0_20px_rgba(0,0,0,0.8)] flex items-center gap-2.5 text-xs">
        {/* Left: Flame & Boss Progress */}
        <div className="flex items-center gap-1.5 pr-2 border-r border-slate-800">
          <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="font-serif text-[11px] text-amber-300 font-bold tracking-wider">
            {bossInfo.index}/{bossInfo.total}
          </span>
        </div>

        {/* Center: Live Running Compact Timer */}
        <div className="flex items-center gap-1.5">
          <Timer className="w-3 h-3 text-slate-400 shrink-0" />
          <span ref={timeRef} className="font-mono text-xs md:text-sm font-bold text-amber-300 tracking-wider tabular-nums">
            00:00.00
          </span>
        </div>

        {/* Right: Boss Name */}
        <div 
          className="text-[10px] font-serif truncate max-w-[90px] font-semibold pl-1.5 border-l border-slate-800"
          style={{ color: bossInfo.metadata?.iconColor || '#e2e8f0' }}
          title={bossInfo.metadata?.name}
        >
          {bossInfo.metadata?.name || 'Chefe'}
        </div>
      </div>
    </motion.div>
  );
}
