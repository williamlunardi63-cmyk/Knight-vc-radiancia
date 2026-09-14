import React, { useState, useEffect, useRef } from 'react';
import { GameState } from '../game/engine';
import { ShieldAlert, Bug, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { MAX_SOUL } from '../game/constants';
import { motion, AnimatePresence } from 'motion/react';
import { CharmManager } from '../charms/manager';
import { CharmIcon } from './Charms/CharmIcon';

// Custom Hollow Knight-inspired Ivory Bone Mask SVG
const HollowKnightMask: React.FC<{ 
  isFull: boolean; 
  isLifeblood?: boolean; 
  index?: number;
}> = ({ 
  isFull, 
  isLifeblood = false, 
  index = 0 
}) => {
  return (
    <motion.div
      initial={{ scale: 0, opacity: 0, y: -4 }}
      animate={{ 
        scale: 1, 
        opacity: 1, 
        y: 0,
        filter: isFull 
          ? (isLifeblood ? 'drop-shadow(0 0 8px rgba(56, 189, 248, 0.75))' : 'drop-shadow(0 2px 6px rgba(0, 0, 0, 0.6))')
          : 'drop-shadow(0 1px 3px rgba(0, 0, 0, 0.4))'
      }}
      transition={{ 
        type: 'spring', 
        stiffness: 400, 
        damping: 25, 
        delay: index * 0.02 
      }}
      className="relative w-7 h-9 flex items-center justify-center select-none"
    >
      <svg viewBox="0 0 32 40" className="w-full h-full overflow-visible">
        {isFull ? (
          isLifeblood ? (
            /* Lifeblood Cyan Crystal Mask */
            <g>
              <defs>
                <linearGradient id={`lifebloodGrad-${index}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7dd3fc" />
                  <stop offset="60%" stopColor="#0284c7" />
                  <stop offset="100%" stopColor="#0369a1" />
                </linearGradient>
                <filter id={`lifebloodGlow-${index}`} x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="1.5" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>
              {/* Mask Shell */}
              <path
                d="M 16 38 C 9 38 4 30 4 21 C 4 13 8 9 10 3 C 11.5 8 13.5 10 16 10 C 18.5 10 20.5 8 22 3 C 24 9 28 13 28 21 C 28 30 23 38 16 38 Z"
                fill={`url(#lifebloodGrad-${index})`}
                stroke="#38bdf8"
                strokeWidth="1.5"
                filter={`url(#lifebloodGlow-${index})`}
              />
              {/* Horn Ribs */}
              <path d="M 11 12 C 12 6 15 4 16 4" fill="none" stroke="#e0f2fe" strokeWidth="1" opacity="0.8" />
              <path d="M 21 12 C 20 6 17 4 16 4" fill="none" stroke="#e0f2fe" strokeWidth="1" opacity="0.8" />
              {/* Eyes */}
              <ellipse cx="11.5" cy="21" rx="2.5" ry="4" transform="rotate(-8 11.5 21)" fill="#082f49" />
              <ellipse cx="20.5" cy="21" rx="2.5" ry="4" transform="rotate(8 20.5 21)" fill="#082f49" />
              {/* Shimmer Core */}
              <circle cx="11.5" cy="20" r="1.2" fill="#ffffff" />
              <circle cx="20.5" cy="20" r="1.2" fill="#ffffff" />
            </g>
          ) : (
            /* Intact Ivory Bone Mask */
            <g>
              <defs>
                <linearGradient id={`maskBoneGrad-${index}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="55%" stopColor="#f8fafc" />
                  <stop offset="90%" stopColor="#e2e8f0" />
                  <stop offset="100%" stopColor="#cbd5e1" />
                </linearGradient>
              </defs>
              {/* Outer Bone Shell */}
              <path
                d="M 16 38 C 9 38 4 30 4 21 C 4 13 8 9 10 3 C 11.5 8 13.5 10 16 10 C 18.5 10 20.5 8 22 3 C 24 9 28 13 28 21 C 28 30 23 38 16 38 Z"
                fill={`url(#maskBoneGrad-${index})`}
                stroke="#94a3b8"
                strokeWidth="1.2"
              />
              {/* Horn Ridge Accents */}
              <path d="M 11.5 12 C 12.5 7 14.5 5 16 5" fill="none" stroke="#cbd5e1" strokeWidth="1" />
              <path d="M 20.5 12 C 19.5 7 17.5 5 16 5" fill="none" stroke="#cbd5e1" strokeWidth="1" />
              {/* Dark Almond Eye Sockets */}
              <ellipse cx="11.5" cy="21.5" rx="2.8" ry="4.5" transform="rotate(-8 11.5 21.5)" fill="#090d16" />
              <ellipse cx="20.5" cy="21.5" rx="2.8" ry="4.5" transform="rotate(8 20.5 21.5)" fill="#090d16" />
              {/* Subtle Bone Glint */}
              <ellipse cx="10" cy="18" rx="1.2" ry="2" fill="#ffffff" opacity="0.6" />
            </g>
          )
        ) : (
          /* Broken / Shattered Mask Socket */
          <g opacity="0.45">
            {/* Dark Stone Socket Background */}
            <path
              d="M 16 38 C 9 38 4 30 4 21 C 4 13 8 9 10 3 C 11.5 8 13.5 10 16 10 C 18.5 10 20.5 8 22 3 C 24 9 28 13 28 21 C 28 30 23 38 16 38 Z"
              fill="#090d16"
              stroke="#1e293b"
              strokeWidth="1.2"
              strokeDasharray="3 2"
            />
            {/* Crack lines */}
            <path d="M 16 12 L 13 22 L 18 28 L 16 36" fill="none" stroke="#334155" strokeWidth="1" />
            <path d="M 8 18 L 13 22" fill="none" stroke="#334155" strokeWidth="0.8" />
            <path d="M 23 17 L 18 28" fill="none" stroke="#334155" strokeWidth="0.8" />
            {/* Hollow Eyes */}
            <ellipse cx="11.5" cy="21.5" rx="2" ry="3.5" transform="rotate(-8 11.5 21.5)" fill="#020617" />
            <ellipse cx="20.5" cy="21.5" rx="2" ry="3.5" transform="rotate(8 20.5 21.5)" fill="#020617" />
          </g>
        )}
      </svg>
    </motion.div>
  );
}

export function GameUI({ state }: { state: GameState }) {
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

  // Determine Boss Name and Phase Label
  const getBossInfo = () => {
    if (state.bossMaxHealth === 2800) {
      return {
        name: 'Aura Eterna',
        title: state.bossPhase === 'PHASE_1' ? 'Fase I • A Luz Divina' : 'Fase II • O Vórtice Sagrado',
        theme: 'aura_eterna'
      };
    }
    if (state.bossMaxHealth === 3500) {
      return {
        name: 'Senhor da Lua',
        title: state.bossPhase === 'PHASE_1' ? 'Fase I • Os Três Olhos Verdadeiros' : 'Fase II • O Núcleo Cósmico Exposto',
        theme: 'moonlord'
      };
    }
    if (state.bossMaxHealth === 3000) {
      return {
        name: 'Radiação Atômica',
        title: 'Modo Atômico • Nível Extremo',
        theme: 'atomic'
      };
    }
    if (state.bossMaxHealth === 2500) {
      return {
        name: 'Cavaleiro Absoluto',
        title: state.bossPhase === 'PHASE_1' 
          ? 'Fase I • Mestre da Espada' 
          : state.bossPhase === 'PHASE_2' 
          ? 'Fase II • O Despertar do Vazio' 
          : 'Fase III • O Vazio Alado',
        theme: 'knight'
      };
    }
    return {
      name: 'A Radiância Primordial',
      title: state.bossPhase === 'INTRO' ? 'O Despertar' :
             state.bossPhase === 'PHASE_1' ? 'Fase I • Tempestade de Luz' :
             state.bossPhase === 'PHASE_2' ? 'Fase II • Solo de Espinhos' :
             state.bossPhase === 'PHASE_3' ? 'Fase III • Chuva Perpétua' :
             state.bossPhase === 'TRANSITION_3_4' ? 'Queda no Vazio...' :
             state.bossPhase === 'PHASE_4' ? 'Fase IV • O Santuário dos Céus' :
             state.bossPhase === 'PHASE_5' ? 'Fase V • A Grande Ascensão' :
             state.bossPhase === 'PHASE_6' ? 'Fase VI • O Duelo no Ápice' : 'Golpe Final no Vazio',
      theme: 'radiance'
    };
  };

  const bossInfo = getBossInfo();

  return (
    <div className="absolute inset-0 pointer-events-none p-5 sm:p-7 flex flex-col justify-between select-none">
      {/* Top Left: Hollow Knight HUD (Soul Vessel + Masks Linked Frame) */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          {/* Soul Vessel (Recipiente de Alma) */}
          <div className="relative group">
            {/* Soul Full Radiant Pulsing Aura */}
            {isSoulFull && (
              <motion.div
                animate={{ scale: [1, 1.08, 1], opacity: [0.6, 0.95, 0.6] }}
                transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
                className="absolute -inset-2 rounded-full bg-slate-100/30 blur-md pointer-events-none"
              />
            )}

            {/* Vessel Outer Carved Metal Ornate Frame */}
            <div className="relative w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-[#05070d] border-[3px] border-[#334155] shadow-[0_4px_16px_rgba(0,0,0,0.8)] flex items-center justify-center ring-2 ring-[#0f172a]">
              {/* Inner Well */}
              <div className="relative w-[84%] h-[84%] rounded-full bg-[#090d16] overflow-hidden border border-[#1e293b] shadow-inner">
                {/* Glowing Soul Liquid Fill */}
                <motion.div
                  className="absolute bottom-0 w-full bg-gradient-to-t from-slate-200 via-white to-white shadow-[0_0_18px_rgba(255,255,255,0.95)] transition-all duration-300 ease-out"
                  style={{ height: `${soulPercent}%` }}
                >
                  {/* Fluid Wave Top Accent */}
                  <div className="w-full h-2 bg-white/90 blur-[1px]" />
                </motion.div>

                {/* Ambient Soul Wisps */}
                {soulPercent > 25 && (
                  <div className="absolute inset-0 pointer-events-none">
                    <div className="absolute w-1.5 h-1.5 rounded-full bg-white/80 blur-[0.5px] top-1/2 left-1/3 animate-ping" />
                  </div>
                )}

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
                  index={i}
                  isFull={i < state.playerHealth}
                  isLifeblood={false}
                />
              ))}

              {/* Lifeblood Cyan Masks */}
              {Array.from({ length: state.playerLifeblood || 0 }).map((_, i) => (
                <HollowKnightMask
                  key={`lifeblood-${i}`}
                  index={maxHealth + i}
                  isFull={true}
                  isLifeblood={true}
                />
              ))}
            </div>

            {/* Subtle Ability & Charm Status Bar */}
            <div className="flex items-center gap-2 mt-0.5">
              {/* Shade Cloak Status */}
              {state.hasShadeCloak && (
                <div
                  className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-mono backdrop-blur-md transition-all ${
                    state.shadeCloakCooldown <= 0
                      ? 'bg-purple-950/80 border-purple-400 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.4)]'
                      : 'bg-slate-950/60 border-slate-800 text-slate-500'
                  }`}
                >
                  <div
                    className={`w-1.5 h-1.5 rounded-full ${
                      state.shadeCloakCooldown <= 0
                        ? 'bg-purple-400 shadow-[0_0_6px_#c084fc] animate-pulse'
                        : 'bg-slate-700'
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
                  className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[9px] font-serif uppercase tracking-wider backdrop-blur-md transition-all ${
                    state.isDescendingDark
                      ? 'bg-indigo-950/80 border-indigo-500/80 text-indigo-200 shadow-[0_0_8px_rgba(99,102,241,0.4)]'
                      : 'bg-sky-950/80 border-sky-500/80 text-sky-200 shadow-[0_0_8px_rgba(56,189,248,0.4)]'
                  }`}
                >
                  <span>{state.isDescendingDark ? 'Mergulho Sombrio' : 'Mergulho'}</span>
                </div>
              )}

              {/* Equipped Charms Mini HUD */}
              {state.equippedCharms && state.equippedCharms.length > 0 && (
                <div className="flex items-center gap-1 bg-slate-950/70 backdrop-blur-sm px-2 py-0.5 rounded-full border border-slate-800/80">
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
            className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-950/80 hover:bg-slate-900 border border-slate-800 rounded-md text-[10px] font-mono text-slate-400 transition-all backdrop-blur-sm shadow-md"
          >
            <Bug className="w-3 h-3 text-amber-400" />
            <span>Telemetria</span>
            {showDebug ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          </button>

          <AnimatePresence>
            {showDebug && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                className="mt-2 p-3 bg-slate-950/95 border border-slate-800/90 rounded-lg shadow-2xl text-xs font-mono text-slate-300 backdrop-blur-md w-72 space-y-1 z-50"
              >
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
              </motion.div>
            )}
          </AnimatePresence>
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
                className={`relative h-full rounded-full transition-all duration-200 ease-out shadow-inner ${
                  bossInfo.theme === 'aura_eterna'
                    ? 'bg-gradient-to-r from-purple-700 via-amber-400 to-yellow-200 shadow-[0_0_15px_rgba(251,191,36,0.9)]'
                    : bossInfo.theme === 'moonlord'
                    ? 'bg-gradient-to-r from-emerald-600 via-teal-400 to-cyan-200 shadow-[0_0_15px_rgba(45,212,191,0.8)]'
                    : bossInfo.theme === 'atomic'
                    ? 'bg-gradient-to-r from-orange-600 via-cyan-400 to-white shadow-[0_0_15px_rgba(6,182,212,0.9)]'
                    : bossInfo.theme === 'knight'
                    ? 'bg-gradient-to-r from-slate-700 via-slate-300 to-white shadow-[0_0_12px_rgba(255,255,255,0.6)]'
                    : 'bg-gradient-to-r from-amber-600 via-yellow-400 to-amber-100 shadow-[0_0_12px_rgba(234,179,8,0.7)]'
                }`}
                style={{ width: `${Math.max(0, Math.min(100, (state.bossHealth / state.bossMaxHealth) * 100))}%` }}
              />
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
