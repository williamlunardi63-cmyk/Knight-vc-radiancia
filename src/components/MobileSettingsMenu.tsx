import React, { useState, useEffect } from 'react';
import { SettingsManager, SettingsData, MobileUIConfig, DEFAULT_MOBILE_UI } from '../game/settings';
import { AudioManager } from '../audio/AudioManager';
import { motion } from 'motion/react';
import { Smartphone, Check, X, MousePointer2, Gamepad2, Type, LayoutGrid, CircleDot, Zap } from 'lucide-react';

export function MobileSettingsMenu({ onClose }: { onClose: () => void }) {
  const [settings, setSettings] = useState<SettingsData | null>(null);

  useEffect(() => {
    setSettings(SettingsManager.load());
  }, []);

  if (!settings) return null;

  const mobileUI = settings.mobileUI || DEFAULT_MOBILE_UI;
  const isUltraOpt = !!settings.videoGraphics?.ultraOptimization;
  const isMaxOpt = !!settings.videoGraphics?.maxOptimization;

  const handleToggleUltraOpt = () => {
    AudioManager.playSound('apply');
    if (isUltraOpt) {
      SettingsManager.updateVideoGraphics({
        ultraOptimization: false,
        maxOptimization: false,
        disableCanvasShadows: false,
        simplifiedBackground: false,
        renderQuality: 'high',
        resolutionScale: 1.0,
        customWidth: 1600,
        customHeight: 900,
        particlesQuality: 'high',
        imageSmoothing: true
      });
    } else {
      SettingsManager.applyUltraOptimization();
    }
    setSettings(SettingsManager.load());
  };

  const updateMobileUI = (updates: Partial<MobileUIConfig>) => {
    setSettings(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        mobileUI: {
          ...(prev.mobileUI || DEFAULT_MOBILE_UI),
          ...updates
        }
      };
    });
    AudioManager.playSound('select');
  };

  const handleApply = () => {
    AudioManager.playSound('apply');
    SettingsManager.save(settings);
    onClose();
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="absolute inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex flex-col items-center justify-center p-4"
    >
      <div className="w-full max-w-xl bg-slate-900 border border-slate-700 rounded-xl p-8 shadow-2xl shadow-black">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Smartphone className="w-8 h-8 text-amber-500" />
            <h2 className="text-3xl font-serif text-slate-100 uppercase tracking-widest">
              Layout Mobile
            </h2>
          </div>
        </div>

        {/* Quick Ultra Optimization Toggle for Mobile */}
        <div className={`p-4 rounded-xl border mb-6 transition-all flex items-center justify-between gap-3 ${
          isUltraOpt || isMaxOpt
            ? 'bg-cyan-950/70 border-cyan-500/70 shadow-[0_0_15px_rgba(6,182,212,0.2)]' 
            : 'bg-slate-950/60 border-slate-800'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${isUltraOpt || isMaxOpt ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-amber-400'}`}>
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-100 flex items-center gap-2">
                Ultra Otimização (FPS Máximo)
                {(isUltraOpt || isMaxOpt) && (
                  <span className="text-[10px] bg-cyan-400 text-slate-950 px-1.5 py-0.5 rounded font-bold uppercase">
                    Ativo
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-400">
                Desativa partículas, sombras e brilhos para rodar liso no celular
              </div>
            </div>
          </div>
          <button
            id="btn-mobile-max-opt"
            onClick={handleToggleUltraOpt}
            className={`px-3 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all border ${
              isUltraOpt
                ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-300'
            }`}
          >
            {isUltraOpt ? 'Desativar' : 'Ativar Ultra'}
          </button>
        </div>

        <div className="space-y-8">
          {/* D-Pad Type */}
          <div>
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3">Movimento</h3>
            <div className="flex gap-3">
              <button 
                onClick={() => updateMobileUI({ dpadType: 'dpad' })}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg border transition-all ${mobileUI.dpadType === 'dpad' ? 'bg-amber-900/30 border-amber-500 text-amber-400' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
              >
                <LayoutGrid className="w-5 h-5" />
                D-Pad Clássico
              </button>
              <button 
                onClick={() => updateMobileUI({ dpadType: 'joystick' })}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg border transition-all ${mobileUI.dpadType === 'joystick' ? 'bg-amber-900/30 border-amber-500 text-amber-400' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
              >
                <CircleDot className="w-5 h-5" />
                Joystick Virtual
              </button>
            </div>
          </div>

          {/* Icon Theme */}
          <div>
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3">Estilo dos Botões</h3>
            <div className="flex gap-3">
              <button 
                onClick={() => updateMobileUI({ iconTheme: 'text' })}
                className={`flex-1 flex flex-col items-center justify-center gap-1 py-3 rounded-lg border transition-all ${mobileUI.iconTheme === 'text' ? 'bg-blue-900/30 border-blue-500 text-blue-400' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
              >
                <Type className="w-5 h-5" />
                Texto
              </button>
              <button 
                onClick={() => updateMobileUI({ iconTheme: 'icons' })}
                className={`flex-1 flex flex-col items-center justify-center gap-1 py-3 rounded-lg border transition-all ${mobileUI.iconTheme === 'icons' ? 'bg-blue-900/30 border-blue-500 text-blue-400' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
              >
                <Gamepad2 className="w-5 h-5" />
                Ícones
              </button>
              <button 
                onClick={() => updateMobileUI({ iconTheme: 'minimal' })}
                className={`flex-1 flex flex-col items-center justify-center gap-1 py-3 rounded-lg border transition-all ${mobileUI.iconTheme === 'minimal' ? 'bg-blue-900/30 border-blue-500 text-blue-400' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
              >
                <MousePointer2 className="w-5 h-5" />
                Minimalista
              </button>
            </div>
          </div>

          {/* Scale & Repositioning */}
          <div className="border-t border-slate-800 pt-6 space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Tamanho Geral</h3>
              <span className="text-slate-300 font-mono text-sm">{Math.round(mobileUI.scale * 100)}%</span>
            </div>
            <input 
              type="range" 
              min="0.6" max="1.4" step="0.1" 
              value={mobileUI.scale}
              onChange={(e) => updateMobileUI({ scale: parseFloat(e.target.value) })}
              className="w-full accent-amber-500"
            />

            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-bold text-slate-500 uppercase">Tamanho Direcional</span>
                  <span className="text-slate-300 font-mono text-xs">{Math.round((mobileUI.dpadScale ?? 1) * 100)}%</span>
                </div>
                <input 
                  type="range" 
                  min="0.6" max="1.5" step="0.05" 
                  value={mobileUI.dpadScale ?? 1}
                  onChange={(e) => updateMobileUI({ dpadScale: parseFloat(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>
              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-bold text-slate-500 uppercase">Tamanho Botões</span>
                  <span className="text-slate-300 font-mono text-xs">{Math.round((mobileUI.actionScale ?? 1) * 100)}%</span>
                </div>
                <input 
                  type="range" 
                  min="0.6" max="1.5" step="0.05" 
                  value={mobileUI.actionScale ?? 1}
                  onChange={(e) => updateMobileUI({ actionScale: parseFloat(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>
            </div>

            <div className="border-t border-slate-800 pt-4 space-y-4">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Ajuste de Posições (Offsets)</h4>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-3">
                  <span className="text-xs font-bold text-slate-500 uppercase block">Painel Esquerdo (W/A/S/D)</span>
                  <div>
                    <label className="text-[10px] text-slate-500 flex justify-between">Horizontal: <span className="font-mono text-slate-300">{mobileUI.leftX ?? 0}px</span></label>
                    <input 
                      type="range" 
                      min="-120" max="120" step="5" 
                      value={mobileUI.leftX ?? 0}
                      onChange={(e) => updateMobileUI({ leftX: parseInt(e.target.value) })}
                      className="w-full accent-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 flex justify-between">Vertical: <span className="font-mono text-slate-300">{mobileUI.leftY ?? 0}px</span></label>
                    <input 
                      type="range" 
                      min="-120" max="120" step="5" 
                      value={mobileUI.leftY ?? 0}
                      onChange={(e) => updateMobileUI({ leftY: parseInt(e.target.value) })}
                      className="w-full accent-amber-500"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <span className="text-xs font-bold text-slate-500 uppercase block">Painel Direito (Ações)</span>
                  <div>
                    <label className="text-[10px] text-slate-500 flex justify-between">Horizontal: <span className="font-mono text-slate-300">{mobileUI.rightX ?? 0}px</span></label>
                    <input 
                      type="range" 
                      min="-120" max="120" step="5" 
                      value={mobileUI.rightX ?? 0}
                      onChange={(e) => updateMobileUI({ rightX: parseInt(e.target.value) })}
                      className="w-full accent-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 flex justify-between">Vertical: <span className="font-mono text-slate-300">{mobileUI.rightY ?? 0}px</span></label>
                    <input 
                      type="range" 
                      min="-120" max="120" step="5" 
                      value={mobileUI.rightY ?? 0}
                      onChange={(e) => updateMobileUI({ rightY: parseInt(e.target.value) })}
                      className="w-full accent-amber-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={() => updateMobileUI({ leftX: 0, leftY: 0, rightX: 0, rightY: 0, dpadScale: 1, actionScale: 1, scale: 1 })}
              className="w-full text-center text-xs text-amber-500 hover:text-amber-400 font-bold uppercase tracking-wider py-1 hover:underline"
            >
              Resetar Layout Padrão
            </button>
          </div>
        </div>

        <div className="flex justify-end gap-4 mt-10">
          <button 
            onClick={onClose}
            className="flex items-center gap-2 px-6 py-2.5 text-slate-400 hover:text-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
            Cancelar
          </button>
          <button 
            onClick={handleApply}
            className="flex items-center gap-2 px-8 py-2.5 bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold rounded-lg transition-colors"
          >
            <Check className="w-4 h-4" />
            Aplicar
          </button>
        </div>
      </div>
    </motion.div>
  );
}
