import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { SettingsManager, ControlBindings, DEFAULT_CONTROLS } from '../game/settings';
import { AudioManager } from '../audio/AudioManager';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, CornerDownRight, Zap, Droplets, Swords, Focus, RotateCcw, Save, X, Mouse, Keyboard } from 'lucide-react';

const formatKey = (code: string) => {
  if (code === 'Mouse0') return 'Mouse Clique Esquerdo';
  if (code === 'Mouse1') return 'Mouse Clique Direito';
  if (code === 'Mouse2') return 'Mouse Clique Meio';
  if (code === 'Mouse3') return 'Mouse Botão 4';
  if (code === 'Mouse4') return 'Mouse Botão 5';
  if (code.startsWith('Key')) return code.replace('Key', '');
  if (code.startsWith('Arrow')) return code.replace('Arrow', '');
  if (code === 'Space') return 'Espaço';
  return code;
};

const MOUSE_KEYBOARD_PRESET: ControlBindings = {
  LEFT: 'KeyA',
  RIGHT: 'KeyD',
  UP: 'KeyW',
  DOWN: 'KeyS',
  JUMP: 'Space',
  ATTACK: 'Mouse0',
  DASH: 'Mouse1',
  SPELL: 'KeyE',
  FOCUS: 'Mouse2',
  DESCENDING_DARK: 'KeyQ',
  DREAM_NAIL: 'KeyF',
};

const CATEGORIES = [
  {
    title: 'Movimentação',
    icon: <ArrowUp className="w-5 h-5 text-slate-400" />,
    items: [
      { id: 'UP', label: 'Cima' },
      { id: 'DOWN', label: 'Baixo' },
      { id: 'LEFT', label: 'Esquerda' },
      { id: 'RIGHT', label: 'Direita' },
    ]
  },
  {
    title: 'Combate e Habilidades',
    icon: <Swords className="w-5 h-5 text-slate-400" />,
    items: [
      { id: 'JUMP', label: 'Pulo' },
      { id: 'ATTACK', label: 'Ataque' },
      { id: 'DASH', label: 'Investida' },
      { id: 'SPELL', label: 'Magia (Espírito / Alma)' },
      { id: 'FOCUS', label: 'Foco (Curar)' },
      { id: 'DESCENDING_DARK', label: 'Mergulho / Escuridão' },
      { id: 'DREAM_NAIL', label: 'Ferrão dos Sonhos (Segurar)' },
    ]
  }
];

export function ControlsMenu({ onClose }: { onClose: () => void }) {
  const [bindings, setBindings] = useState<ControlBindings>(DEFAULT_CONTROLS);
  const [capturingId, setCapturingId] = useState<keyof ControlBindings | null>(null);
  const [conflictMsg, setConflictMsg] = useState<{ key: string, oldId: string } | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    setBindings(SettingsManager.load().controls);
  }, []);

  useEffect(() => {
    if (!capturingId || conflictMsg) return;

    const handleKeyOrMouseBind = (newKey: string) => {
      if (newKey === 'Escape') {
        setCapturingId(null);
        return;
      }

      // Check conflicts
      let conflictId: string | undefined;
      for (const [id, key] of Object.entries(bindings)) {
        if (key === newKey && id !== capturingId) {
          conflictId = id;
          break;
        }
      }

      if (conflictId) {
        AudioManager.playSound('error');
        setConflictMsg({ key: newKey, oldId: conflictId });
        return;
      }

      setBindings(prev => ({ ...prev, [capturingId]: newKey }));
      setCapturingId(null);
      AudioManager.playSound('bind');
      
      setShowConfirm(true);
      setTimeout(() => setShowConfirm(false), 2000);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      AudioManager.playSound('select');
      handleKeyOrMouseBind(e.code);
    };

    const handleMouseDown = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      AudioManager.playSound('select');
      handleKeyOrMouseBind(`Mouse${e.button}`);
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };

    const handleAuxClick = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('auxclick', handleAuxClick);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('auxclick', handleAuxClick);
    };
  }, [capturingId, bindings, conflictMsg]);

  const handleConflictResolve = (swap: boolean) => {
    AudioManager.playSound('select');
    if (swap && conflictMsg && capturingId) {
      setBindings(prev => ({
        ...prev,
        [capturingId]: conflictMsg.key,
        [conflictMsg.oldId]: prev[capturingId] // Swap
      }));
    }
    setConflictMsg(null);
    setCapturingId(null);
  };

  const handleApply = () => {
    AudioManager.playSound('apply');
    const existing = SettingsManager.load();
    SettingsManager.save({ 
      ...existing,
      controls: bindings
    });
    onClose();
  };

  const handleRestore = () => {
    AudioManager.playSound('select');
    setBindings(DEFAULT_CONTROLS);
  };

  const handleApplyMousePreset = () => {
    AudioManager.playSound('select');
    setBindings(MOUSE_KEYBOARD_PRESET);
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex items-center justify-center p-4 md:p-12 overflow-hidden"
    >
      <div className="w-full max-w-5xl h-full max-h-[85vh] flex flex-col bg-slate-900/50 border border-slate-700/50 rounded-2xl shadow-2xl overflow-hidden relative">
        {/* Header */}
        <div className="flex items-center justify-between px-8 py-6 border-b border-slate-800 bg-slate-950/50">
          <div>
            <h2 className="text-2xl font-serif text-slate-100 uppercase tracking-widest flex items-center gap-3">
              <Keyboard className="w-6 h-6 text-amber-400" />
              Controles: Teclado & Mouse
            </h2>
            <p className="text-slate-400 text-sm mt-1">Configure suas teclas do teclado ou botões do mouse para cada ação</p>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-full transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-8 space-y-6">
          {/* Mouse & Keyboard banner preset option */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-950/70 border border-slate-800 p-4 rounded-xl">
            <div className="flex items-center gap-3">
              <Mouse className="w-5 h-5 text-amber-400 animate-bounce" />
              <div>
                <span className="text-slate-200 font-medium text-sm">Mapeamento de Mouse Habilitado</span>
                <p className="text-xs text-slate-400">Pressione qualquer tecla ou clique com qualquer botão do mouse (Esquerdo, Direito, Meio) para remapear.</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleApplyMousePreset}
                className="px-3.5 py-1.5 text-xs font-serif tracking-wider uppercase text-amber-300 hover:text-amber-100 border border-amber-800/80 hover:border-amber-600 bg-amber-950/40 rounded-lg transition-all flex items-center gap-1.5"
              >
                <Mouse className="w-3.5 h-3.5 text-amber-400" />
                <span>Preset Teclado + Mouse</span>
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-12">
            {CATEGORIES.map(cat => (
              <div key={cat.title} className="space-y-6">
                <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
                  {cat.icon}
                  <h3 className="text-lg text-slate-300 font-medium tracking-wider uppercase">{cat.title}</h3>
                </div>
                
                <div className="space-y-3">
                  {cat.items.map(item => {
                    const isCapturing = capturingId === item.id;
                    const val = bindings[item.id as keyof ControlBindings];
                    const isMouseKey = val.startsWith('Mouse');
                    
                    return (
                      <div 
                        key={item.id} 
                        className="flex justify-between items-center bg-slate-800/30 hover:bg-slate-800/60 border border-slate-700/30 rounded-xl p-3 transition-colors group"
                      >
                        <span className="text-slate-300 ml-2 tracking-wide flex items-center gap-2">
                          {item.label}
                          {isMouseKey && (
                            <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1.5 py-0.5 rounded uppercase font-mono">Mouse</span>
                          )}
                        </span>
                        
                        <button
                          onClick={() => {
                            AudioManager.playSound('select');
                            setCapturingId(item.id as keyof ControlBindings);
                          }}
                          className={`
                            min-w-[130px] h-10 px-4 rounded-lg font-mono text-sm tracking-wider flex items-center justify-center transition-all
                            ${isCapturing 
                              ? 'bg-amber-500 text-amber-950 shadow-[0_0_15px_rgba(245,158,11,0.4)] animate-pulse' 
                              : isMouseKey
                                ? 'bg-amber-950/40 border border-amber-600/50 text-amber-200 group-hover:border-amber-400 shadow-inner'
                                : 'bg-slate-950 border border-slate-700 text-slate-300 group-hover:border-slate-500 group-hover:bg-slate-900 shadow-inner'
                            }
                          `}
                        >
                          {isCapturing ? 'Tecla/Mouse...' : formatKey(val)}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-8 py-6 border-t border-slate-800 bg-slate-950/50">
          <button 
            onClick={handleRestore}
            className="flex items-center gap-2 text-slate-400 hover:text-slate-200 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="text-sm tracking-wider uppercase">Padrão Teclado</span>
          </button>
          
          <button 
            onClick={handleApply}
            className="flex items-center gap-2 px-8 py-3 bg-slate-100 text-slate-950 hover:bg-white hover:scale-105 rounded-full font-bold uppercase tracking-widest transition-all"
          >
            <Save className="w-4 h-4" />
            Salvar
          </button>
        </div>
      </div>

      {/* Conflict Dialog */}
      <AnimatePresence>
        {conflictMsg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.9, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 10 }}
              className="bg-slate-900 border border-rose-500/50 p-8 rounded-2xl shadow-2xl max-w-md text-center"
            >
              <h4 className="text-rose-500 text-xl tracking-widest mb-6 font-bold uppercase">Conflito de Tecla / Mouse</h4>
              <p className="text-slate-300 mb-8 leading-relaxed">
                A opção <strong className="text-white font-mono bg-slate-800 px-2 py-1 rounded">{formatKey(conflictMsg.key)}</strong> já está definida para <strong className="text-white uppercase">{CATEGORIES.flatMap(c => c.items).find(i => i.id === conflictMsg.oldId)?.label}</strong>.
                <br/><br/>Deseja inverter as opções?
              </p>
              <div className="flex justify-center gap-4">
                <button 
                  onClick={() => handleConflictResolve(false)}
                  className="px-6 py-2 border border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-white transition-all rounded-lg cancel-capture-btn"
                >
                  Cancelar
                </button>
                <button 
                  onClick={() => handleConflictResolve(true)}
                  className="px-6 py-2 bg-rose-500/20 border border-rose-500/50 text-rose-200 hover:bg-rose-500/40 transition-all rounded-lg"
                >
                  Inverter
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
