import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { SettingsManager } from '../game/settings';
import { GamepadSystem, ConnectedGamepadInfo, GamepadBindings, DEFAULT_GAMEPAD_BINDINGS, NINTENDO_GAMEPAD_BINDINGS } from '../game/gamepadManager';
import { AudioManager } from '../audio/AudioManager';
import { Gamepad2, RotateCcw, X, Check, Save, MonitorSmartphone } from 'lucide-react';

const BUTTON_NAMES: { [key: number]: string } = {
  0: 'Botão A / Cruz / B (Nintendo)',
  1: 'Botão B / Círculo / A (Nintendo)',
  2: 'Botão X / Quadrado / Y (Nintendo)',
  3: 'Botão Y / Triângulo / X (Nintendo)',
  4: 'LB / L1 (Ombro Esq)',
  5: 'RB / R1 (Ombro Dir)',
  6: 'LT / L2 (Gatilho Esq)',
  7: 'RT / R2 (Gatilho Dir)',
  8: 'Back / Select',
  9: 'Start',
  10: 'L3 (Stick Espec)',
  11: 'R3 (Stick Dir)',
  12: 'D-Pad Cima',
  13: 'D-Pad Baixo',
  14: 'D-Pad Esquerda',
  15: 'D-Pad Direita',
};

const BIND_ITEMS: { id: keyof GamepadBindings; label: string }[] = [
  { id: 'JUMP', label: 'Pulo' },
  { id: 'ATTACK', label: 'Ataque' },
  { id: 'DASH', label: 'Investida (Dash)' },
  { id: 'SPELL', label: 'Magia (Espírito Vingativo)' },
  { id: 'FOCUS', label: 'Foco (Curar)' },
  { id: 'DESCENDING_DARK', label: 'Escuridão Descente' },
];

export function GamepadMenu({ onClose }: { onClose: () => void }) {
  const [connectedGamepads, setConnectedGamepads] = useState<ConnectedGamepadInfo[]>([]);
  const [selectedGpId, setSelectedGpId] = useState<string>('');
  const [bindings, setBindings] = useState<GamepadBindings>(DEFAULT_GAMEPAD_BINDINGS);
  const [capturingAction, setCapturingAction] = useState<keyof GamepadBindings | null>(null);
  const [showSavedMsg, setShowSavedMsg] = useState(false);

  useEffect(() => {
    const gps = GamepadSystem.getConnectedGamepads();
    setConnectedGamepads(gps);
    const settings = SettingsManager.load();
    if (settings.gamepadSettings) {
      setBindings(settings.gamepadSettings.bindings);
      setSelectedGpId(settings.gamepadSettings.activeControllerId || (gps[0] ? gps[0].id : ''));
    } else if (gps.length > 0) {
      setSelectedGpId(gps[0].id);
    }
  }, []);

  // Poll for button press when capturing
  useEffect(() => {
    if (!capturingAction) return;

    const interval = setInterval(() => {
      const gp = GamepadSystem.getActiveGamepad();
      if (!gp) return;

      for (let i = 0; i < gp.buttons.length; i++) {
        if (gp.buttons[i].pressed) {
          AudioManager.playSound('bind');
          setBindings(prev => ({ ...prev, [capturingAction]: i }));
          setCapturingAction(null);
          setShowSavedMsg(true);
          setTimeout(() => setShowSavedMsg(false), 2000);
          break;
        }
      }
    }, 100);

    return () => clearInterval(interval);
  }, [capturingAction]);

  const handleSave = () => {
    AudioManager.playSound('apply');
    const settings = SettingsManager.load();
    settings.gamepadSettings = {
      enabled: true,
      activeControllerId: selectedGpId,
      bindings
    };
    SettingsManager.save(settings);
    onClose();
  };

  const handleRestore = () => {
    AudioManager.playSound('select');
    setBindings(DEFAULT_GAMEPAD_BINDINGS);
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex items-center justify-center p-4 md:p-12 overflow-hidden"
    >
      <div className="w-full max-w-4xl h-full max-h-[85vh] flex flex-col bg-slate-900/50 border border-slate-700/50 rounded-2xl shadow-2xl overflow-hidden relative">
        {/* Header */}
        <div className="flex items-center justify-between px-8 py-6 border-b border-slate-800 bg-slate-950/50">
          <div>
            <h2 className="text-2xl font-serif text-slate-100 uppercase tracking-widest flex items-center gap-3">
              <Gamepad2 className="w-7 h-7 text-cyan-400" />
              Configuração e Mapeamento de Controle
            </h2>
            <p className="text-slate-400 text-sm mt-1">Conecte e mapeie seu controle USB/Bluetooth do PC</p>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-full transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-8 space-y-8">
          {/* Connected Device Status */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-6">
            <h3 className="text-lg font-serif text-slate-200 mb-3 flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-cyan-400 animate-pulse" />
              Controles Detectados no PC
            </h3>
            {connectedGamepads.length === 0 ? (
              <p className="text-amber-400/90 text-sm">
                Nenhum controle detectado no momento. Conecte um controle (Xbox, PlayStation, etc.) via USB ou Bluetooth e aperte qualquer botão.
              </p>
            ) : (
              <div className="space-y-3">
                <p className="text-slate-400 text-xs">Selecione o controle que você está usando:</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {connectedGamepads.map(gp => (
                    <div 
                      key={gp.id}
                      onClick={() => {
                        AudioManager.playSound('select');
                        setSelectedGpId(gp.id);
                      }}
                      className={`p-4 rounded-lg border cursor-pointer transition-all flex items-center justify-between ${selectedGpId === gp.id ? 'bg-cyan-950/40 border-cyan-500/80 text-cyan-200 shadow-[0_0_15px_rgba(6,182,212,0.3)]' : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'}`}
                    >
                      <div className="flex items-center gap-3 truncate">
                        <Gamepad2 className="w-5 h-5 flex-shrink-0" />
                        <span className="text-sm font-medium truncate">{gp.name}</span>
                      </div>
                      {selectedGpId === gp.id && <Check className="w-5 h-5 text-cyan-400 flex-shrink-0" />}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Button Mapping */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h3 className="text-lg font-serif text-slate-200">Mapeamento de Botões</h3>
                <p className="text-xs text-slate-400 mt-1">Clique num botão abaixo para remapear ou escolha um layout padrão</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    AudioManager.playSound('select');
                    setBindings(DEFAULT_GAMEPAD_BINDINGS);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold font-serif text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg transition-colors"
                >
                  Layout Xbox / Padrão
                </button>
                <button
                  onClick={() => {
                    AudioManager.playSound('select');
                    setBindings(NINTENDO_GAMEPAD_BINDINGS);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold font-serif text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 rounded-lg transition-colors"
                >
                  Layout Nintendo / GameSir
                </button>
                <button
                  onClick={handleRestore}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-serif text-slate-400 hover:text-white border border-slate-800 hover:border-slate-600 rounded-lg transition-colors ml-auto"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Resetar</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {BIND_ITEMS.map(item => {
                const isCapturing = capturingAction === item.id;
                const btnIdx = bindings[item.id];
                const btnName = BUTTON_NAMES[btnIdx] || `Botão #${btnIdx}`;

                return (
                  <div key={item.id} className="flex items-center justify-between p-4 bg-slate-950/40 border border-slate-800 rounded-xl">
                    <span className="text-sm font-medium text-slate-300">{item.label}</span>
                    <button
                      onClick={() => {
                        AudioManager.playSound('select');
                        setCapturingAction(item.id);
                      }}
                      className={`px-4 py-2 rounded-lg text-xs font-serif transition-all border ${isCapturing ? 'bg-cyan-600 text-slate-950 border-cyan-400 animate-pulse font-bold' : 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'}`}
                    >
                      {isCapturing ? 'Pressione qualquer botão...' : btnName}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-8 py-5 border-t border-slate-800 bg-slate-950/50">
          {showSavedMsg ? (
            <span className="text-xs text-cyan-400 font-serif flex items-center gap-1.5">
              <Check className="w-4 h-4" /> Mapeamento atualizado com sucesso!
            </span>
          ) : <span />}
          <div className="flex gap-4">
            <button
              onClick={onClose}
              className="px-6 py-2.5 text-sm font-serif text-slate-400 hover:text-white transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-2 px-8 py-2.5 text-sm font-serif bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold rounded-xl transition-all shadow-[0_0_20px_rgba(6,182,212,0.4)]"
            >
              <Save className="w-4 h-4" />
              <span>Salvar Alterações</span>
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
