import React from 'react';
import { motion } from 'motion/react';
import { X, Info, Flame, Bug, Zap } from 'lucide-react';
import { AudioManager } from '../audio/AudioManager';

interface UpdateItem {
  version: string;
  date: string;
  time: string;
  summary: string;
  type: 'feature' | 'bugfix' | 'balance';
}

// We will only show up to 5 of these in the UI.
const UPDATES: UpdateItem[] = [
  {
    version: '1.2.6',
    date: '16/09/2026',
    time: '12:00',
    summary: 'A prévia falsa de replay foi substituída! Agora os jogadores podem enviar um link de vídeo (YouTube/Twitch) no placar para que todos possam assistir à gameplay real.',
    type: 'feature',
  },
  {
    version: '1.2.5',
    date: '15/09/2026',
    time: '20:30',
    summary: 'Botão de Login no Menu Inicial adicionado, Configurações de Controle e Amuletos agora são salvas por conta. Balanço: Dano do Ferrão aumentado em 5%.',
    type: 'feature',
  },
  {
    version: '1.2.4',
    date: '14/09/2026',
    time: '18:15',
    summary: 'Correção de bugs onde o menu de configurações sobrepunha outros elementos. Otimização de performance em dispositivos móveis.',
    type: 'bugfix',
  },
  {
    version: '1.2.3',
    date: '10/09/2026',
    time: '14:00',
    summary: 'Adicionado sistema de contas locais "Arcade" para salvar os recordes do Panteão.',
    type: 'feature',
  },
  {
    version: '1.2.2',
    date: '08/09/2026',
    time: '09:45',
    summary: 'Balanceamento: Vida do Boss Radiance reduzida em 10% na primeira fase.',
    type: 'balance',
  },
  {
    version: '1.2.1',
    date: '05/09/2026',
    time: '21:10',
    summary: 'Corrigido um bug de colisão no ataque descendente (Descending Dark).',
    type: 'bugfix',
  },
  {
    version: '1.2.0',
    date: '01/09/2026',
    time: '12:00',
    summary: 'Lançamento inicial do Panteão com Suporte a Controles (Gamepad) e Leaderboards locais.',
    type: 'feature',
  },
];

export function UpdatesModal({ onClose }: { onClose: () => void }) {
  // Only show the 5 most recent updates
  const recentUpdates = UPDATES.slice(0, 5);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div 
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
        onClick={() => {
          AudioManager.playSound('cancel');
          onClose();
        }}
      />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        style={{ maxHeight: '85vh' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-800 bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-500/20 rounded-lg">
              <Info className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <h2 className="text-xl font-serif text-slate-100">Novidades e Atualizações</h2>
              <p className="text-sm text-slate-400 font-sans">Acompanhe as últimas mudanças no jogo</p>
            </div>
          </div>
          <button 
            onClick={() => {
              AudioManager.playSound('cancel');
              onClose();
            }}
            className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-xl transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-4">
          {recentUpdates.map((update, idx) => (
            <div key={idx} className="p-4 rounded-xl border border-slate-800 bg-slate-800/30 hover:bg-slate-800/50 transition-colors">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold px-2 py-1 bg-slate-700 rounded text-slate-300">
                    v{update.version}
                  </span>
                  {update.type === 'feature' && <span className="text-xs flex items-center gap-1 text-emerald-400"><Zap className="w-3 h-3" /> Novo</span>}
                  {update.type === 'bugfix' && <span className="text-xs flex items-center gap-1 text-red-400"><Bug className="w-3 h-3" /> Correção</span>}
                  {update.type === 'balance' && <span className="text-xs flex items-center gap-1 text-amber-400"><Flame className="w-3 h-3" /> Balanço</span>}
                </div>
                <div className="text-xs text-slate-500 font-sans">
                  {update.date} às {update.time}
                </div>
              </div>
              <p className="text-sm text-slate-300 font-sans leading-relaxed">
                {update.summary}
              </p>
            </div>
          ))}
        </div>
        
        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/80 text-center">
          <p className="text-xs text-slate-500 font-sans">
            Mostrando as {recentUpdates.length} atualizações mais recentes.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
