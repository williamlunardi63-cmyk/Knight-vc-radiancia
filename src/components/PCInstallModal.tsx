import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Monitor, 
  Download, 
  FolderDown, 
  X, 
  Sparkles, 
  CheckCircle2, 
  ExternalLink, 
  Gamepad2, 
  Swords, 
  ShieldCheck, 
  Zap,
  Flame,
  FileCode,
  Archive
} from 'lucide-react';
import { 
  downloadPCLauncherBat, 
  downloadPCShortcutUrl, 
  downloadFullPCZip 
} from '../utils/gameDownloader';
import { AudioManager } from '../audio/AudioManager';

interface PCInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  pwaPrompted?: boolean;
}

export function PCInstallModal({ isOpen, onClose, pwaPrompted = false }: PCInstallModalProps) {
  const [downloadSuccessMessage, setDownloadSuccessMessage] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDownloadSuccessMessage('✦ JOGO COMPLETO BAIXADO NO SEU COMPUTADOR (.ZIP E .BAT)! ✦');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const showNotification = (msg: string) => {
    setDownloadSuccessMessage(msg);
    setTimeout(() => setDownloadSuccessMessage(null), 4000);
  };

  const handlePWAInstall = async () => {
    AudioManager.playSound('apply');
    try {
      const pwaPrompt = (window as any).__pwaDeferredPrompt;
      if (pwaPrompt) {
        await pwaPrompt.prompt();
        const choice = await pwaPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          showNotification('Aplicativo instalado com sucesso no seu Windows!');
        }
      } else {
        showNotification('Para instalar no Chrome/Edge: clique no ícone de "Instalar" na barra de endereços (ao lado da estrela de favoritos)!');
      }
    } catch (e) {
      showNotification('Clique no ícone de instalar na barra de endereços do seu navegador.');
    }
  };

  const handleDownloadBat = () => {
    AudioManager.playSound('apply');
    downloadPCLauncherBat();
    showNotification('Inicializador "Jogar_Vazio_e_Luz_PC.bat" baixado! Dê dois cliques para jogar.');
  };

  const handleDownloadShortcut = () => {
    AudioManager.playSound('apply');
    downloadPCShortcutUrl();
    showNotification('Atalho "Vazio_e_Luz_Atalho_Desktop.url" baixado! Arraste para sua Área de Trabalho.');
  };

  const handleDownloadZip = async () => {
    AudioManager.playSound('apply');
    setIsZipping(true);
    try {
      const ok = await downloadFullPCZip();
      if (ok) {
        showNotification('Pacote Completo "Vazio_e_Luz_PC_Jogo_Completo.zip" baixado!');
      }
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md select-none font-serif">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="w-full max-w-3xl bg-slate-900/98 border-2 border-amber-500/60 rounded-3xl shadow-[0_0_60px_rgba(245,158,11,0.35)] overflow-hidden flex flex-col max-h-[92vh]"
        >
          {/* Header */}
          <div className="px-6 py-5 border-b border-slate-800 bg-gradient-to-r from-slate-950 via-amber-950/30 to-slate-950 flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="p-3 bg-amber-500/20 border border-amber-400/50 rounded-2xl text-amber-300 shadow-[0_0_15px_rgba(251,191,36,0.3)]">
                <Monitor className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl md:text-2xl font-bold tracking-widest text-slate-100 uppercase">
                    Instalar Vazio e Luz no PC
                  </h2>
                  <span className="text-[10px] bg-amber-400 text-slate-950 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                    Versão Completa
                  </span>
                </div>
                <p className="text-xs text-slate-300 font-sans tracking-wide mt-0.5">
                  Tenha o jogo no seu computador com todos os 4 chefes, amuletos, músicas e placar!
                </p>
              </div>
            </div>

            <button
              onClick={() => { AudioManager.playSound('select'); onClose(); }}
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors"
              title="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Feedback Toast Banner */}
          {downloadSuccessMessage && (
            <div className="bg-amber-500/20 border-b border-amber-400/40 px-6 py-2.5 text-xs text-amber-200 font-sans font-semibold flex items-center gap-2 animate-pulse">
              <CheckCircle2 className="w-4 h-4 text-amber-300 flex-shrink-0" />
              <span>{downloadSuccessMessage}</span>
            </div>
          )}

          {/* Modal Content */}
          <div className="p-6 overflow-y-auto space-y-4 font-sans">
            {/* Card 1: PWA Native App Install */}
            <div className="p-5 rounded-2xl border-2 border-amber-400/70 bg-gradient-to-r from-amber-950/40 via-slate-900 to-slate-950 shadow-[0_0_25px_rgba(251,191,36,0.15)] flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-serif font-black px-2 py-0.5 bg-amber-400 text-slate-950 rounded uppercase">
                    Método Recomendado
                  </span>
                  <h3 className="text-base font-serif font-bold text-slate-100 uppercase tracking-wide">
                    Instalar Aplicativo Oficial de PC
                  </h3>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Cria o jogo como um aplicativo nativo no <strong>Menu Iniciar</strong>, <strong>Barra de Tarefas</strong> e <strong>Área de Trabalho</strong> do Windows. Abre em tela cheia sem nenhuma barra de navegador!
                </p>
                <div className="text-[11px] text-amber-300/90 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                  <span>Dica: No Chrome ou Edge, você também pode clicar no ícone de computador na barra de endereço (topo direito).</span>
                </div>
              </div>

              <button
                onClick={handlePWAInstall}
                className="px-6 py-3.5 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-serif font-black text-xs uppercase tracking-wider rounded-xl shadow-[0_0_25px_rgba(251,191,36,0.4)] transition-all flex items-center justify-center gap-2 flex-shrink-0"
              >
                <Monitor className="w-4 h-4" />
                <span>Instalar App no PC</span>
              </button>
            </div>

            {/* Card 2: Windows Batch Launcher */}
            <div className="p-5 rounded-2xl border border-slate-700/80 bg-slate-950/60 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-serif font-bold px-2 py-0.5 bg-slate-800 text-slate-300 rounded uppercase">
                    Windows (.bat)
                  </span>
                  <h3 className="text-base font-serif font-bold text-slate-100 uppercase tracking-wide">
                    Inicializador Executável de PC
                  </h3>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Baixa um arquivo <strong>.bat</strong> para o seu PC. Basta dar dois cliques no arquivo no Windows e o jogo abre instantaneamente em modo tela cheia dedicado sem abas!
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                <button
                  onClick={handleDownloadBat}
                  className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-100 font-serif font-bold text-xs uppercase tracking-wider rounded-xl border border-slate-600 transition-all flex items-center gap-2"
                >
                  <FileCode className="w-4 h-4 text-cyan-400" />
                  <span>Baixar .BAT de PC</span>
                </button>

                <button
                  onClick={handleDownloadShortcut}
                  className="px-4 py-3 bg-slate-800/80 hover:bg-slate-700 text-slate-300 font-serif font-bold text-xs uppercase tracking-wider rounded-xl border border-slate-700 transition-all flex items-center gap-2"
                  title="Atalho para Área de Trabalho"
                >
                  <ExternalLink className="w-4 h-4 text-yellow-400" />
                  <span>Atalho Desktop (.url)</span>
                </button>
              </div>
            </div>

            {/* Card 3: Full ZIP Archive */}
            <div className="p-5 rounded-2xl border border-slate-800 bg-slate-950/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-serif font-bold px-2 py-0.5 bg-slate-800 text-slate-400 rounded uppercase">
                    Arquivo ZIP
                  </span>
                  <h3 className="text-base font-serif font-bold text-slate-200 uppercase tracking-wide">
                    Pacote Completo para PC (.zip)
                  </h3>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Contém todos os inicializadores, atalhos, script para criar o ícone automaticamente no Desktop do Windows e instruções em português.
                </p>
              </div>

              <button
                disabled={isZipping}
                onClick={handleDownloadZip}
                className="px-5 py-3 bg-gradient-to-r from-slate-800 to-slate-900 hover:from-slate-700 hover:to-slate-800 text-slate-200 font-serif font-bold text-xs uppercase tracking-wider rounded-xl border border-slate-700 transition-all flex items-center justify-center gap-2 flex-shrink-0 disabled:opacity-50"
              >
                <Archive className={`w-4 h-4 text-amber-400 ${isZipping ? 'animate-spin' : ''}`} />
                <span>{isZipping ? 'Compactando...' : 'Baixar Pacote .ZIP'}</span>
              </button>
            </div>

            {/* Feature Checklist */}
            <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl">
              <div className="text-xs font-serif font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>O que você tem no seu jogo instalado:</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px] text-slate-400">
                <div className="flex items-center gap-1.5 text-slate-300">
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  <span>Todos os 4 Chefes</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-300">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Todos os Amuletos</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-300">
                  <Gamepad2 className="w-3.5 h-3.5 text-purple-400" />
                  <span>Controles e Teclado</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-300">
                  <Zap className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Placar do Panteão</span>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between">
            <span className="text-[11px] text-slate-500 font-sans">
              Atalho rápido no teclado: digite <strong className="text-amber-400 font-mono">aa dd 22</strong> em qualquer tela.
            </span>

            <button
              onClick={() => { AudioManager.playSound('select'); onClose(); }}
              className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-serif text-xs font-bold uppercase rounded-xl transition-colors"
            >
              Concluído
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
