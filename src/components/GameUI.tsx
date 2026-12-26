import React, { useState, useEffect, useRef } from 'react';
import { GameState } from '../game/engine';
import { Bug, ChevronDown, ChevronUp } from 'lucide-react';
import { MAX_SOUL } from '../game/constants';
import { motion } from 'motion/react';
import { CharmManager } from '../charms/manager';
import { CharmIcon } from './Charms/CharmIcon';

// Custom Hollow Knight-inspired Ivory Bone Mask SVG (memoized, zero SVG blur filters)
const HollowKnightMask = React.memo<{
  isFull: boolean;
  isLifeblood?: boolean;
}>(({ isFull, isLifeblood = false }) => {
  return (
    <div
      className={`relative w-7 h-9 flex items-center justify-center select-none transition-transform duration-150 ${
        isFull ? 'scale-100 opacity-100' : 'scale-95 opacity-85'
      }`}
    >
      <svg viewBox="0 0 32 40" className="w-full h-full overflow-visible">
        {isFull ? (
          isLifeblood ? (
            /* Lifeblood Cyan Crystal Mask */
            <g>
              <path
                d="M 16 38 C 9 38 4 30 4 21 C 4 13 8 9 10 3 C 11.5 8 13.5 10 16 10 C 18.5 10 20.5 8 22 3 C 24 9 28 13 28 21 C 28 30 23 38 16 38 Z"
                fill="url(#hk-lifeblood-grad)"
                stroke="#7dd3fc"
                strokeWidth="1.6"
              />
              <path d="M 11 12 C 12 6 15 4 16 4" fill="none" stroke="#e0f2fe" strokeWidth="1" opacity="0.8" />
              <path d="M 21 12 C 20 6 17 4 16 4" fill="none" stroke="#e0f2fe" strokeWidth="1" opacity="0.8" />
              <ellipse cx="11.5" cy="21" rx="2.5" ry="4" transform="rotate(-8 11.5 21)" fill="#082f49" />
              <ellipse cx="20.5" cy="21" rx="2.5" ry="4" transform="rotate(8 20.5 21)" fill="#082f49" />
              <circle cx="11.5" cy="20" r="1.2" fill="#ffffff" />
              <circle cx="20.5" cy="20" r="1.2" fill="#ffffff" />
            </g>
          ) : (
            /* Intact Ivory Bone Mask */
            <g>
              <path
                d="M 16 38 C 9 38 4 30 4 21 C 4 13 8 9 10 3 C 11.5 8 13.5 10 16 10 C 18.5 10 20.5 8 22 3 C 24 9 28 13 28 21 C 28 30 23 38 16 38 Z"
                fill="url(#hk-mask-bone-grad)"
                stroke="#94a3b8"
                strokeWidth="1.2"
              />
              <path d="M 11.5 12 C 12.5 7 14.5 5 16 5" fill="none" stroke="#cbd5e1" strokeWidth="1" />
              <path d="M 20.5 12 C 19.5 7 17.5 5 16 5" fill="none" stroke="#cbd5e1" strokeWidth="1" />
              <ellipse cx="11.5" cy="21.5" rx="2.8" ry="4.5" transform="rotate(-8 11.5 21.5)" fill="#090d16" />
              <ellipse cx="20.5" cy="21.5" rx="2.8" ry="4.5" transform="rotate(8 20.5 21.5)" fill="#090d16" />
              <ellipse cx="10" cy="18" rx="1.2" ry="2" fill="#ffffff" opacity="0.6" />
            </g>
          )
        ) : (
          /* Broken / Shattered Mask Socket */
          <g opacity="0.45">
            <path
              d="M 16 38 C 9 38 4 30 4 21 C 4 13 8 9 10 3 C 11.5 8 13.5 10 16 10 C 18.5 10 20.5 8 22 3 C 24 9 28 13 28 21 C 28 30 23 38 16 38 Z"
              fill="#090d16"
              stroke="#1e293b"
              strokeWidth="1.2"
              strokeDasharray="3 2"
            />
            <path d="M 16 12 L 13 22 L 18 28 L 16 36" fill="none" stroke="#334155" strokeWidth="1" />
            <path d="M 8 18 L 13 22" fill="none" stroke="#334155" strokeWidth="0.8" />
            <path d="M 23 17 L 18 28" fill="none" stroke="#334155" strokeWidth="0.8" />
            <ellipse cx="11.5" cy="21.5" rx="2" ry="3.5" transform="rotate(-8 11.5 21.5)" fill="#020617" />
            <ellipse cx="20.5" cy="21.5" rx="2" ry="3.5" transform="rotate(8 20.5 21.5)" fill="#020617" />
          </g>
        )}
      </svg>
    </div>
  );
});

export const GameUI = React.memo(function GameUI({ state }: { state: GameState }) {
  const maxHealth = state.playerMaxHealth || 10;
  const [showDebug, setShowDebug] = useState(false);
  const soulPercent = Math.min(100, Math.max(0, (state.playerSoul / MAX_SOUL) * 100));
  const isSoulFull = state.playerSoul >= MAX_SOUL;

  // Boss Health Lag-bar animation
  const [bossLagHealth, setBossLagHealth] = useState(state.bossHealth);
  const prevBossHealthRef = useRef(state.bossHealth);

  useEffect(() => {
    if (state.bossHealth < prevBossHealthRef.current) {
      const timer = setTimeout(() => {
        setBossLagHealth(state.bossHealth);
      }, 350);
      prevBossHealthRef.current = state.bossHealth;
      return () => clearTimeout(timer);
    } else {
      setBossLagHealth(state.bossHealth);
      prevBossHealthRef.current = state.bossHealth;
    }
  }, [state.bossHealth]);

  const bossInfo = state.bossName
    ? {
        name: state.bossName,
        title: state.bossTitle || state.phaseName,
        theme: state.bossTheme || 'radiance'
      }
    : {
        name: 'A Radiância Primordial',
        title: state.phaseName,
        theme: 'radiance'
      };

  return (
    <div className="absolute inset-0 pointer-events-none p-5 sm:p-7 flex flex-col justify-between select-none">
      {/* Shared SVG gradient defs (1 copy for all masks) */}
      <svg aria-hidden="true" className="w-0 h-0 absolute pointer-events-none overflow-hidden">
        <defs>
          <linearGradient id="hk-lifeblood-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="60%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#0369a1" />
          </linearGradient>
          <linearGradient id="hk-mask-bone-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="55%" stopColor="#f8fafc" />
            <stop offset="90%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>
        </defs>
      </svg>

      {/* Top Left: Hollow Knight HUD (Soul Vessel + Masks Linked Frame) */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          {/* Soul Vessel (Recipiente de Alma) */}
          <div className="relative">
            {/* Vessel Outer Carved Metal Ornate Frame */}
            <div
              className={`relative w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-[#05070d] border-[3px] flex items-center justify-center ring-2 ring-[#0f172a] transition-colors duration-200 ${
                isSoulFull
                  ? 'border-sky-300 shadow-[0_0_16px_rgba(125,211,252,0.5)]'
                  : 'border-[#334155] shadow-[0_4px_12px_rgba(0,0,0,0.8)]'
              }`}
            >
              {/* Inner Well */}
              <div className="relative w-[84%] h-[84%] rounded-full bg-[#090d16] overflow-hidden border border-[#1e293b]">
                {/* Glowing Soul Liquid Fill */}
                <div
                  className="absolute bottom-0 w-full bg-gradient-to-t from-slate-200 via-white to-white transition-[height] duration-150 ease-out"
                  style={{ height: `${soulPercent}%` }}
                >
                  <div className="w-full h-1.5 bg-white" />
                </div>

                {/* Inner Shadow & Glass Reflection Overlay */}
                <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-black/40 via-transparent to-white/20 pointer-events-none" />
              </div>

              {/* Decorative Vessel Rivets / Notches */}
              <div className="absolute -top-1 w-1.5 h-1.5 rounded-full bg-[#94a3b8] border border-[#0f172a]" />
              <div className="absolute -bottom-1 w-1.5 h-1.5 rounded-full bg-[#94a3b8] border border-[#0f172a]" />
              <div className="absolute -left-1 w-1.5 h-1.5 rounded-full bg-[#94a3b8] border border-[#0f172a]" />
              <div className="absolute -right-1 w-1.5 h-1.5 rounded-full bg-[#94a3b8] border border-[#0f172a]" />
            </div>
          </div>

          {/* Masks Row (Máscaras de Vida) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 flex-wrap max-w-[480px]">
              {/* Standard Health Masks */}
              {Array.from({ length: maxHealth }).map((_, i) => (
                <HollowKnightMask
                  key={`mask-${i}`}
                  isFull={i < state.playerHealth}
                  isLifeblood={false}
                />
              ))}

              {/* Lifeblood Cyan Masks */}
              {Array.from({ length: state.playerLifeblood || 0 }).map((_, i) => (
                <HollowKnightMask
                  key={`lifeblood-${i}`}
                  isFull={true}
                  isLifeblood={true}
                />
              ))}
            </div>

            {/* Subtle Ability & Charm Status Bar (opaque/translucent without expensive backdrop-blur) */}
            <div className="flex items-center gap-2 mt-0.5">
              {/* Shade Cloak Status */}
              {state.hasShadeCloak && (
                <div
                  className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-mono transition-colors ${
                    state.shadeCloakCooldown <= 0
                      ? 'bg-purple-950/90 border-purple-400 text-purple-200'
                      : 'bg-slate-950/85 border-slate-800 text-slate-500'
                  }`}
                >
                  <div
                    className={`w-1.5 h-1.5 rounded-full ${
                      state.shadeCloakCooldown <= 0 ? 'bg-purple-400' : 'bg-slate-700'
                    }`}
                  />
                  <span className="tracking-wider uppercase text-[9px] font-serif">
                    {state.shadeCloakCooldown <= 0 ? 'Manto Sombrio' : `${state.shadeCloakCooldown.toFixed(1)}s`}
                  </span>
                </div>
              )}

              {/* Dive Status */}
              {state.hasDive && (
                <div
                  className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[9px] font-serif uppercase tracking-wider ${
                    state.isDescendingDark
                      ? 'bg-indigo-950/90 border-indigo-500/80 text-indigo-200'
                      : 'bg-sky-950/90 border-sky-500/80 text-sky-200'
                  }`}
                >
                  <span>{state.isDescendingDark ? 'Mergulho Sombrio' : 'Mergulho'}</span>
                </div>
              )}

              {/* Equipped Charms Mini HUD */}
              {state.equippedCharms && state.equippedCharms.length > 0 && (
                <div className="flex items-center gap-1 bg-slate-950/90 px-2 py-0.5 rounded-full border border-slate-800/80">
                  {state.equippedCharms.map(id => {
                    const charm = CharmManager.getCharm(id);
                    if (!charm) return null;
                    return (
                      <div key={id} className="w-4 h-4 flex items-center justify-center" title={charm.name}>
                        <CharmIcon charm={charm} size={15} glow={false} />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Top Right: Debug Trigger & Telemetry */}
        <div className="pointer-events-auto flex flex-col items-end">
          <button
            onClick={() => setShowDebug(v => !v)}
            className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-950/90 hover:bg-slate-900 border border-slate-800 rounded-md text-[10px] font-mono text-slate-400 transition-colors shadow-md"
          >
            <Bug className="w-3 h-3 text-amber-400" />
            <span>Telemetria</span>
            {showDebug ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          </button>

          {showDebug && (
            <div className="mt-2 p-3 bg-slate-950/95 border border-slate-800/90 rounded-lg shadow-2xl text-xs font-mono text-slate-300 w-72 space-y-1 z-50">
              <div className="flex justify-between border-b border-slate-800 pb-1 font-semibold text-slate-200">
                <span>Vida do Jogador:</span>
                <span className="text-emerald-400">{state.playerHealth} / {state.playerMaxHealth}</span>
              </div>
              <div className="flex justify-between">
                <span>Invulnerável:</span>
                <span className={state.playerInvulnerable ? 'text-amber-400 font-bold' : 'text-slate-500'}>
                  {state.playerInvulnerable ? `SIM (${state.playerInvulnReason})` : 'NÃO'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>I-Frames Restantes:</span>
                <span className="text-slate-400">{state.playerInvulnTimer.toFixed(2)}s</span>
              </div>
              <div className="flex justify-between border-t border-slate-800/80 pt-1">
                <span>Vida do Chefe:</span>
                <span className="text-yellow-400">{state.bossHealth} / {state.bossMaxHealth}</span>
              </div>
              <div className="flex justify-between">
                <span>Fase Atual:</span>
                <span className="text-sky-300">{state.bossPhase}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Center: Gothic Hollow Knight Ornate Boss Health Bar */}
      {state.bossPhase !== 'DEFEATED' && (
        <div className="w-full flex justify-center mb-2">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="w-[660px] max-w-full px-4 flex flex-col items-center"
          >
            {/* Boss Header Typography */}
            <div className="w-full flex items-center justify-between mb-1.5 px-1 font-serif">
              <span className={`text-xs sm:text-sm font-semibold tracking-[0.25em] uppercase drop-shadow-md ${
                bossInfo.theme === 'aura_eterna'
                  ? 'text-amber-200 drop-shadow-[0_0_12px_rgba(254,240,138,0.9)]'
                  : bossInfo.theme === 'moonlord' 
                  ? 'text-cyan-300 drop-shadow-[0_0_12px_rgba(6,182,212,0.8)]'
                  : bossInfo.theme === 'atomic'
                  ? 'text-cyan-400 drop-shadow-[0_0_12px_rgba(6,182,212,0.9)]'
                  : bossInfo.theme === 'knight'
                  ? 'text-slate-100 drop-shadow-[0_0_10px_rgba(255,255,255,0.7)]'
                  : 'text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.7)]'
              }`}>
                {bossInfo.name}
              </span>

              <span className={`text-[10px] sm:text-[11px] tracking-widest uppercase font-mono ${
                bossInfo.theme === 'aura_eterna' ? 'text-purple-300 drop-shadow-[0_0_8px_rgba(192,132,252,0.8)]' :
                bossInfo.theme === 'moonlord' ? 'text-teal-400' : 'text-amber-200/80'
              }`}>
                {bossInfo.title}
              </span>
            </div>

            {/* Ornate Frame & Health Bar with Damage Trail (Lag Bar) */}
            <div className="relative w-full h-3.5 bg-[#030712] rounded-full p-0.5 border border-[#334155] shadow-[0_4px_20px_rgba(0,0,0,0.9)] ring-1 ring-[#0f172a] overflow-hidden">
              {/* Trailing Lag-Bar (Smooth drain after taking damage) */}
              <div 
                className="absolute top-0.5 bottom-0.5 left-0.5 rounded-full bg-white/40 transition-all duration-700 ease-out"
                style={{ width: `${Math.max(0, Math.min(100, (bossLagHealth / state.bossMaxHealth) * 100))}%` }}
              />

              {/* Foreground Health Bar Fill */}
              <div 
                className={`relative h-full rounded-full transition-[width] duration-150 ease-out ${
                  bossInfo.theme === 'aura_eterna'
                    ? 'bg-gradient-to-r from-purple-700 via-amber-400 to-yellow-200'
                    : bossInfo.theme === 'moonlord'
                    ? 'bg-gradient-to-r from-emerald-600 via-teal-400 to-cyan-200'
                    : bossInfo.theme === 'atomic'
                    ? 'bg-gradient-to-r from-orange-600 via-cyan-400 to-white'
                    : bossInfo.theme === 'knight'
                    ? 'bg-gradient-to-r from-slate-700 via-slate-300 to-white'
                    : 'bg-gradient-to-r from-amber-600 via-yellow-400 to-amber-100'
                }`}
                style={{ width: `${Math.max(0, Math.min(100, (state.bossHealth / state.bossMaxHealth) * 100))}%` }}
              />
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
});
