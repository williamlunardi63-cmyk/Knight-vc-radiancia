import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CharmData, CharmCategory, ComputedCharmModifiers } from '../../charms/types';
import { CHARM_DATABASE } from '../../charms/database';
import { CharmManager } from '../../charms/manager';
import { CharmEffectSystem } from '../../charms/CharmEffectSystem';
import { CharmIcon } from './CharmIcon';
import { AudioManager } from '../../audio/AudioManager';
import { Sparkles, Shield, Swords, Wand2, Compass, Coins, Wind, RotateCcw, X, Info, Zap } from 'lucide-react';

interface CharmMenuProps {
  onClose: () => void;
  inGame?: boolean;
}

const CATEGORIES: { id: CharmCategory | 'all'; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'all', label: 'Todos', icon: Sparkles },
  { id: 'combat', label: 'Combate', icon: Swords },
  { id: 'magic', label: 'Magia', icon: Wand2 },
  { id: 'defense', label: 'Defesa', icon: Shield },
  { id: 'movement', label: 'Movimento', icon: Wind },
  { id: 'resources', label: 'Recursos', icon: Coins },
  { id: 'special', label: 'Especiais', icon: Zap },
];

export function CharmMenu({ onClose, inGame = false }: CharmMenuProps) {
  const [buildState, setBuildState] = useState(CharmManager.getState());
  const [modifiers, setModifiers] = useState<ComputedCharmModifiers>(CharmManager.getModifiers());
  const [selectedCategory, setSelectedCategory] = useState<CharmCategory | 'all'>('all');
  const [hoveredCharm, setHoveredCharm] = useState<CharmData | null>(null);
  const [selectedCharm, setSelectedCharm] = useState<CharmData | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isAllEquipped = useMemo(() => {
    const allIds = CHARM_DATABASE.map(c => c.id);
    return allIds.length > 0 && allIds.every(id => buildState.equipped.includes(id));
  }, [buildState.equipped]);

  useEffect(() => {
    // Play ethereal charm menu ambience if not in active battle
    if (!inGame) {
      AudioManager.playCharmMenuMusic();
    }
    const unsubscribe = CharmManager.subscribe((state, mods) => {
      setBuildState({ ...state });
      setModifiers({ ...mods });
    });
    return () => {
      unsubscribe();
      if (!inGame) {
        AudioManager.playMenuMusic();
      }
    };
  }, [inGame]);

  const usedNotches = useMemo(() => {
    return buildState.equipped.reduce((sum, id) => {
      const c = CharmManager.getCharm(id);
      return sum + (c ? c.cost : 0);
    }, 0);
  }, [buildState.equipped]);

  const activeSynergies = useMemo(() => {
    return CharmEffectSystem.getActiveSynergies(buildState.equipped);
  }, [buildState.equipped]);

  const filteredCharms = useMemo(() => {
    if (selectedCategory === 'all') return CHARM_DATABASE;
    return CHARM_DATABASE.filter(c => c.categories.includes(selectedCategory));
  }, [selectedCategory]);

  const activeFocusCharm = hoveredCharm || selectedCharm || (buildState.equipped.length > 0 ? CharmManager.getCharm(buildState.equipped[0]) : CHARM_DATABASE[0]);

  const handleCharmClick = (charm: CharmData) => {
    setSelectedCharm(charm);
    if (buildState.equipped.includes(charm.id)) {
      CharmManager.unequip(charm.id);
      AudioManager.playCharmUnequip();
      setErrorMessage(null);
    } else {
      let res = CharmManager.equip(charm.id);
      // In Hollow Knight, if player has at least 1 free notch or has overcharm active, allow overcharming!
      if (!res.success && (CharmManager.getFreeNotches() > 0 || buildState.overcharmEnabled)) {
        res = CharmManager.equip(charm.id, true);
      }
      if (res.success) {
        AudioManager.playCharmEquip();
        setErrorMessage(null);
      } else {
        AudioManager.playCharmError();
        setErrorMessage(`${res.message} (Selecione '15 Slots' ou 'Sobrecharme' acima para equipar mais!)`);
        setTimeout(() => setErrorMessage(null), 4000);
      }
    }
  };

  const handleApplyPreset = (index: number) => {
    CharmManager.applyPreset(index);
    AudioManager.playCharmPreset();
  };

  const handleClear = () => {
    CharmManager.clearAll();
    AudioManager.playCharmUnequip();
  };

  // Preview notch calculation for hovering
  const previewCost = hoveredCharm && !buildState.equipped.includes(hoveredCharm.id) ? hoveredCharm.cost : 0;
  const willOverfill = usedNotches + previewCost > buildState.maxNotches;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.25 }}
      className="absolute inset-0 bg-slate-950/95 backdrop-blur-md z-50 flex flex-col p-4 md:p-8 overflow-hidden font-sans select-none border border-slate-800 shadow-2xl rounded-lg"
    >
      {/* Background celestial particles and ambient glows */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-sky-950/30 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-950/25 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex justify-between items-center pb-4 border-b border-slate-800/80 relative z-10">
        <div>
          <h2 className="text-3xl md:text-4xl font-serif text-slate-100 tracking-[0.2em] uppercase flex items-center gap-3">
            <span>Amuletos Ancestrais</span>
          </h2>
          <p className="text-sm text-slate-400 font-serif italic mt-0.5">
            Canalize essências e personalize os atributos do seu Cavaleiro
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={handleClear}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-serif tracking-wider uppercase text-slate-400 hover:text-slate-200 border border-slate-800 hover:border-slate-700 bg-slate-900/60 rounded-full transition-all"
            title="Desequipar todos os amuletos"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Limpar</span>
          </button>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-full transition-all"
            title="Fechar (Esc / Tab)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Error / Feedback notification */}
      {errorMessage && (
        <div className="my-2 p-2.5 bg-amber-950/80 border border-amber-600/80 rounded-xl text-amber-200 text-xs font-serif flex items-center justify-between gap-2 animate-fadeIn shadow-lg">
          <span>{errorMessage}</span>
          <button onClick={() => setErrorMessage(null)} className="text-amber-400 hover:text-amber-200">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Notches Rack & Capacity Management */}
      <div className="my-3 p-3.5 bg-slate-900/90 border border-slate-800/90 rounded-xl relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-serif tracking-widest uppercase text-slate-300 font-bold">
              Slots:
            </span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-bold font-mono ${
              usedNotches > buildState.maxNotches
                ? 'bg-purple-950/80 text-purple-300 border border-purple-600 animate-pulse'
                : usedNotches === buildState.maxNotches
                ? 'bg-amber-950/70 text-amber-300 border border-amber-700'
                : 'bg-sky-950/70 text-sky-300 border border-sky-800'
            }`}>
              {usedNotches} / {buildState.maxNotches >= 50 ? '∞' : buildState.maxNotches}
              {buildState.maxNotches < 50 && (
                <span className="text-[10px] ml-1 opacity-80">
                  ({Math.max(0, buildState.maxNotches - usedNotches)} livres)
                </span>
              )}
              {usedNotches > buildState.maxNotches && ' • SOBRECHARME'}
            </span>
          </div>

          {/* Sockets Visual Display */}
          <div className="flex items-center gap-1.5 flex-wrap max-w-full">
            {Array.from({ length: Math.min(24, Math.max(buildState.maxNotches >= 50 ? usedNotches + 2 : buildState.maxNotches, usedNotches)) }).map((_, i) => {
              const isUsed = i < usedNotches;
              const isPreview = !isUsed && i < usedNotches + previewCost;
              const isOver = i >= buildState.maxNotches;

              return (
                <div
                  key={i}
                  className={`relative w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                    isOver && isUsed
                      ? 'border-purple-400 bg-purple-950/70 shadow-[0_0_8px_rgba(168,85,247,0.7)] animate-pulse'
                      : isUsed
                      ? 'border-sky-400 bg-sky-500/25 shadow-[0_0_8px_rgba(56,189,248,0.5)]'
                      : isPreview
                      ? willOverfill
                        ? 'border-rose-400 bg-rose-500/30 animate-pulse shadow-[0_0_8px_rgba(244,63,94,0.6)]'
                        : 'border-cyan-300 bg-cyan-400/40 animate-pulse shadow-[0_0_8px_rgba(103,232,249,0.8)]'
                      : 'border-slate-700/80 bg-slate-950/80 hover:border-slate-500'
                  }`}
                  title={isUsed ? `Slot ${i + 1} (Ocupado)` : isOver ? `Slot Extra Sobrecharme` : `Slot ${i + 1} (Livre)`}
                >
                  {isOver && isUsed && (
                    <div className="w-2.5 h-2.5 rounded-full bg-purple-300 shadow-[0_0_6px_#c084fc]" />
                  )}
                  {!isOver && isUsed && (
                    <div className="w-2.5 h-2.5 rounded-full bg-sky-300 shadow-[0_0_6px_#38bdf8]" />
                  )}
                  {isPreview && (
                    <div className={`w-2 h-2 rounded-full ${willOverfill ? 'bg-rose-300' : 'bg-cyan-200'}`} />
                  )}
                  {!isUsed && !isPreview && (
                    <span className="text-[9px] text-slate-600 font-mono select-none">{i + 1}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Slot Options & Presets */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Capacity options */}
          <div className="flex items-center gap-1 bg-slate-950/80 p-1 rounded-lg border border-slate-800">
            <span className="text-[10px] uppercase font-serif text-slate-400 px-1.5">Capacidade:</span>
            {[
              { label: '11', val: 11 },
              { label: '15', val: 15 },
              { label: 'Livre ∞', val: 99 }
            ].map(opt => (
              <button
                key={opt.val}
                onClick={() => {
                  CharmManager.setMaxNotches(opt.val);
                  AudioManager.playCharmEquip();
                }}
                className={`px-2 py-0.5 text-xs font-mono rounded transition-all ${
                  buildState.maxNotches === opt.val
                    ? 'bg-sky-600 text-white font-bold shadow-[0_0_8px_rgba(2,132,199,0.5)]'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
                title={`Definir capacidade para ${opt.label} slots`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Overcharm Mode Toggle */}
          <button
            onClick={() => {
              const next = !buildState.overcharmEnabled;
              CharmManager.setOvercharm(next);
              if (next) AudioManager.playCharmPreset();
              else AudioManager.playCharmUnequip();
            }}
            className={`px-2.5 py-1 text-xs font-serif rounded-lg border transition-all flex items-center gap-1.5 ${
              buildState.overcharmEnabled
                ? 'bg-purple-950/70 border-purple-500 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.4)]'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
            }`}
            title="Sobrecharme: Permite equipar qualquer amuleto ignorando limites de slots"
          >
            <span className={`w-2 h-2 rounded-full ${buildState.overcharmEnabled ? 'bg-purple-400 animate-ping' : 'bg-slate-600'}`} />
            <span>Sobrecharme {buildState.overcharmEnabled ? 'ON' : 'OFF'}</span>
          </button>

          {/* Quick Presets */}
          <div className="flex items-center gap-1">
            <span className="text-[10px] text-slate-500 uppercase tracking-wider font-serif mr-0.5">Presets:</span>
            {buildState.presets.map((preset, idx) => (
              <button
                key={preset.name}
                onClick={() => handleApplyPreset(idx)}
                className="px-2 py-0.5 text-xs font-serif bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 rounded transition-all"
                title={preset.name}
              >
                P{idx + 1}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content Layout (Grid + Detail & Synergy Panel) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 min-h-0 relative z-10 overflow-hidden">
        {/* Left Side: Category Filters + Charm Grid (7 Cols) */}
        <div className="lg:col-span-7 flex flex-col min-h-0 bg-slate-900/50 border border-slate-800/70 rounded-xl p-4 overflow-hidden">
          {/* Category Tabs */}
          <div className="flex gap-1.5 pb-3 overflow-x-auto border-b border-slate-800 scrollbar-none">
            {CATEGORIES.map(cat => {
              const Icon = cat.icon;
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    AudioManager.playCharmHover();
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-serif tracking-wider uppercase whitespace-nowrap transition-all ${
                    isSelected
                      ? 'bg-slate-800 text-sky-300 border border-sky-500/40 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* Charms Grid */}
          <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 gap-3 p-3 overflow-y-auto max-h-full scrollbar-thin scrollbar-thumb-slate-700">
            {filteredCharms.map(charm => {
              const isEquipped = buildState.equipped.includes(charm.id);
              const check = CharmManager.canEquip(charm.id);
              const isSelected = activeFocusCharm?.id === charm.id;

              return (
                <button
                  key={charm.id}
                  onClick={() => handleCharmClick(charm)}
                  onMouseEnter={() => {
                    setHoveredCharm(charm);
                    AudioManager.playCharmHover();
                  }}
                  onMouseLeave={() => setHoveredCharm(null)}
                  className={`group relative aspect-square rounded-2xl flex flex-col items-center justify-center transition-all duration-300 border overflow-hidden ${
                    isEquipped
                      ? 'bg-gradient-to-b from-sky-900/60 to-slate-900 border-sky-400/80 shadow-[0_0_20px_rgba(56,189,248,0.25)] scale-[1.02] ring-1 ring-sky-400/50'
                      : !check.allowed
                      ? 'bg-slate-950/80 border-slate-800/50 opacity-50 grayscale-[50%] hover:grayscale-0 hover:opacity-90'
                      : 'bg-gradient-to-b from-slate-800/80 to-slate-900 border-slate-700/80 hover:border-slate-500 hover:from-slate-700/80 hover:to-slate-800 hover:shadow-lg'
                  } ${isSelected && !isEquipped ? 'ring-2 ring-slate-400' : ''}`}
                >
                  {/* Subtle Top-Light Highlight */}
                  <div className="absolute top-0 inset-x-0 h-1/2 bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />

                  {/* Badge: Cost Indicator (Notches) */}
                  <div className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full border text-[9px] font-bold tracking-widest z-10 flex items-center gap-0.5 shadow-sm ${
                    isEquipped ? 'bg-sky-500/20 border-sky-400 text-sky-200' : 'bg-black/60 border-slate-600 text-slate-300'
                  }`}>
                    {charm.cost}
                    <div className={`w-1.5 h-1.5 rounded-full ${isEquipped ? 'bg-sky-400' : 'bg-slate-400'}`} />
                  </div>

                  {/* Equipped Indicator Mark */}
                  {isEquipped && (
                    <div className="absolute top-2 left-2 w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8] animate-pulse" />
                  )}

                  <div className="mt-2 relative z-10">
                    <CharmIcon charm={charm} size={38} glow={isEquipped} />
                  </div>

                  <div className="w-full text-center truncate text-[9px] font-serif tracking-wide text-slate-300 mt-1 px-1.5 pb-1 relative z-10">
                    {charm.name}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Side: Charm Details & Synergies Panel (5 Cols) */}
        <div className="lg:col-span-5 flex flex-col gap-4 min-h-0 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700">
          {/* Active Focus Charm Details */}
          {activeFocusCharm && (
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 relative overflow-hidden flex flex-col">
              {/* Colored ambient corner glow matching charm palette */}
              <div
                className="absolute top-0 right-0 w-32 h-32 rounded-full blur-2xl pointer-events-none opacity-20"
                style={{ backgroundColor: activeFocusCharm.palette.primary }}
              />

              <div className="flex items-start gap-4 mb-4">
                <div className="p-3 bg-slate-950 rounded-2xl border border-slate-800 shadow-lg flex-shrink-0">
                  <CharmIcon charm={activeFocusCharm} size={52} glow />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-serif text-slate-100 tracking-wide">
                      {activeFocusCharm.name}
                    </h3>
                    <div className="flex items-center gap-1 bg-slate-950 px-2.5 py-1 rounded-full border border-slate-800">
                      <span className="text-xs text-slate-400 font-serif mr-1">Custo:</span>
                      {Array.from({ length: activeFocusCharm.cost }).map((_, i) => (
                        <div key={i} className="w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_4px_#38bdf8]" />
                      ))}
                      {activeFocusCharm.cost === 0 && (
                        <span className="text-xs text-purple-400 font-serif">0 (Vazio)</span>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2 mt-2 flex-wrap">
                    {activeFocusCharm.categories.map(cat => (
                      <span
                        key={cat}
                        className="px-2 py-0.5 text-[10px] font-serif uppercase tracking-wider rounded bg-slate-800 text-slate-400 border border-slate-700/60"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Poetic Lore */}
              <p className="text-sm font-serif italic text-slate-400 mb-4 bg-slate-950/40 p-3 rounded-lg border border-slate-800/60 leading-relaxed">
                "{activeFocusCharm.description}"
              </p>

              {/* Exact Effect */}
              <div className="mb-4">
                <div className="text-xs font-serif tracking-wider uppercase text-slate-300 flex items-center gap-1.5 mb-1.5">
                  <Info className="w-3.5 h-3.5 text-sky-400" />
                  <span>Efeito Mecânico:</span>
                </div>
                <p className="text-xs text-slate-300 bg-slate-950/70 p-2.5 rounded border border-slate-800 leading-relaxed">
                  {activeFocusCharm.detailedEffect}
                </p>
              </div>

              {/* Equip / Unequip Action Button */}
              <button
                onClick={() => handleCharmClick(activeFocusCharm)}
                className={`w-full py-2.5 rounded-lg text-sm font-serif tracking-wider uppercase transition-all duration-200 ${
                  buildState.equipped.includes(activeFocusCharm.id)
                    ? 'bg-rose-950/60 text-rose-300 hover:bg-rose-900/80 border border-rose-800/70 hover:text-white'
                    : 'bg-sky-600 hover:bg-sky-500 text-white font-semibold shadow-[0_0_15px_rgba(56,189,248,0.3)]'
                }`}
              >
                {buildState.equipped.includes(activeFocusCharm.id)
                  ? 'Desequipar Amuleto'
                  : 'Equipar no Cavaleiro'}
              </button>
            </div>
          )}

          {/* Active Synergies & Modifiers Summary Card */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 flex-1 flex flex-col">
            <h4 className="text-xs font-serif tracking-widest uppercase text-slate-400 pb-2 border-b border-slate-800 flex items-center justify-between">
              <span>Sinergias &amp; Atributos Ativos</span>
              <span className="text-[10px] text-sky-400">{buildState.equipped.length} Amuletos</span>
            </h4>

            {/* Active Synergies List */}
            {activeSynergies.length > 0 && (
              <div className="mt-3 space-y-2">
                <div className="text-[11px] font-serif text-amber-400 flex items-center gap-1">
                  <Zap className="w-3 h-3" />
                  <span>Sinergias Despertadas:</span>
                </div>
                {activeSynergies.map((syn, i) => (
                  <div key={i} className="p-2 bg-amber-950/30 border border-amber-800/40 rounded text-xs">
                    <div className="font-serif font-bold text-amber-300">{syn.name}</div>
                    <div className="text-slate-400 text-[11px] mt-0.5">{syn.description}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Current Build Modifiers Breakdown */}
            <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] font-serif text-slate-300">
              <div className="p-2 bg-slate-950/50 rounded border border-slate-800/60">
                <span className="text-slate-500 block">Dano do Ferrão:</span>
                <span className="font-bold text-sky-300">
                  {Math.round(modifiers.nailDamageMultiplier * 100)}%
                </span>
              </div>

              <div className="p-2 bg-slate-950/50 rounded border border-slate-800/60">
                <span className="text-slate-500 block">Alcance do Ferrão:</span>
                <span className="font-bold text-sky-300">
                  +{Math.round((modifiers.nailRangeMultiplier - 1) * 100)}%
                </span>
              </div>

              <div className="p-2 bg-slate-950/50 rounded border border-slate-800/60">
                <span className="text-slate-500 block">Dano de Magia:</span>
                <span className="font-bold text-purple-300">
                  {Math.round(modifiers.spellDamageMultiplier * 100)}%
                </span>
              </div>

              <div className="p-2 bg-slate-950/50 rounded border border-slate-800/60">
                <span className="text-slate-500 block">Custo de Soul:</span>
                <span className="font-bold text-cyan-300">
                  {33 - modifiers.spellCostDiscount} Soul
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
