import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  X, 
  Clock, 
  Calendar, 
  Sparkles, 
  User, 
  Medal, 
  Flame, 
  RotateCcw,
  ShieldCheck,
  Search,
  Play,
  Monitor,
  Key,
  Edit3,
  Trash2
} from 'lucide-react';
import { PantheonLeaderboard, PantheonRecord } from '../../game/pantheon/PantheonLeaderboard';
import { AccountManager } from '../../game/pantheon/AccountManager';
import { PantheonReplayModal } from './PantheonReplayModal';
import { AudioManager } from '../../audio/AudioManager';
import { downloadVideoFromCloud } from '../../utils/cloudVideoStorage';

interface PantheonLeaderboardModalProps {
  onClose: () => void;
  highlightRecordId?: string | null;
}

export function PantheonLeaderboardModal({ onClose, highlightRecordId }: PantheonLeaderboardModalProps) {
  const [records, setRecords] = useState<PantheonRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState<'standard' | 'cursor'>('standard');
  const [selectedReplayRecord, setSelectedReplayRecord] = useState<PantheonRecord | null>(null);
  const [videoUrlForReplay, setVideoUrlForReplay] = useState<string | null>(null);
  const [loadingVideoId, setLoadingVideoId] = useState<string | null>(null);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => AccountManager.isKnightzinhoAuthenticated());

  const [adminClickCount, setAdminClickCount] = useState(0);

  const refreshRecords = async () => {
    setIsLoading(true);
    const data = await PantheonLeaderboard.getRecords();
    setRecords(data);
    setIsLoading(false);
    
    const user = AccountManager.getCurrentUser();
    if (user?.username) {
      const userIdx = data.findIndex(r => r.name.toLowerCase() === user.username.toLowerCase());
      if (userIdx !== -1 && userIdx < 5) {
        (window as any).Achievements?.onTopFiveLeaderboard();
      }
    }

    if (highlightRecordId) {
      const target = data.find(r => r.id === highlightRecordId);
      if (target) {
        setActiveCategory(target.hasCursorMaster ? 'cursor' : 'standard');
      }
    }
  };

  useEffect(() => {
    let mounted = true;
    PantheonLeaderboard.getRecords().then(data => {
      if (mounted) {
        setRecords(data);
        setIsLoading(false);

        const user = AccountManager.getCurrentUser();
        if (user?.username) {
          const userIdx = data.findIndex(r => r.name.toLowerCase() === user.username.toLowerCase());
          if (userIdx !== -1 && userIdx < 5) {
            (window as any).Achievements?.onTopFiveLeaderboard();
          }
        }

        if (highlightRecordId) {
          const target = data.find(r => r.id === highlightRecordId);
          if (target) {
            setActiveCategory(target.hasCursorMaster ? 'cursor' : 'standard');
          }
        }
      }
    });
    return () => { mounted = false; };
  }, [highlightRecordId]);

  const handleSecretAdminTrigger = () => {
    setAdminClickCount(prev => {
      const next = prev + 1;
      if (next === 5) {
        handleAdminLogin();
        return 0; // reset
      }
      return next;
    });
  };

  const handleAdminLogin = () => {
    AudioManager.playSound('select');
    const pwd = window.prompt('Digite a senha de Administrador para Knightzinho:');
    if (pwd !== null) {
      const success = AccountManager.verifyKnightzinho(pwd);
      if (success) {
        setIsAdminAuthenticated(true);
        AudioManager.playSound('apply');
        alert('Modo Administrador (Knightzinho) ativado com sucesso! Agora você pode editar, renomear e remover recordes da tabela.');
      } else {
        AudioManager.playSound('error');
        alert('Senha incorreta! Apenas Knightzinho com a senha correta (WILLIam 2011) pode gerenciar a tabela.');
      }
    }
  };

  const handleEditRecord = async (record: PantheonRecord) => {
    AudioManager.playSound('select');
    const newName = window.prompt('Editar nome do guerreiro:', record.name);
    if (newName === null) return;
    const newTime = window.prompt('Editar tempo formatado (ex: 03:45.12):', record.timeFormatted);
    if (newTime === null) return;

    const updated = await PantheonLeaderboard.updateRecord(record.id, {
      name: newName.trim() || record.name,
      timeFormatted: newTime.trim() || record.timeFormatted
    });
    setRecords(updated);
    AudioManager.playSound('apply');
  };

  const handleDeleteRecord = async (recordId: string) => {
    AudioManager.playSound('select');
    if (window.confirm('Tem certeza que deseja remover este recorde da tabela do Panteão?')) {
      try {
        setLoadingVideoId(recordId); // Reuse loading state for delete feedback
        const updated = await PantheonLeaderboard.deleteRecord(recordId);
        setRecords(updated);
        AudioManager.playSound('apply');
        console.log('Record deleted successfully');
      } catch (err) {
        console.error('Delete failed:', err);
        alert('Falha ao excluir o registro. Verifique sua conexão.');
      } finally {
        setLoadingVideoId(null);
      }
    }
  };

  // Filter by category first (Standard vs Cursor Master)
  const categoryFiltered = records.filter(r => {
    const hasCursor = !!r.hasCursorMaster;
    if (activeCategory === 'cursor') return hasCursor;
    return !hasCursor;
  });

  const filteredRecords = categoryFiltered.filter(r => 
    r.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.equippedCharms.some(c => c.name.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const standardCount = records.filter(r => !r.hasCursorMaster).length;
  const cursorCount = records.filter(r => r.hasCursorMaster).length;
  const currentUser = AccountManager.getCurrentUser();
  const userRank = currentUser
    ? categoryFiltered.findIndex(r => r.name.toLowerCase() === currentUser.username.toLowerCase()) + 1
    : 0;

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6 bg-black/85 backdrop-blur-md font-serif select-none"
      >
        <div 
          id="pantheon-leaderboard-modal"
          className="w-full max-w-5xl bg-slate-900/95 border border-amber-500/50 rounded-3xl shadow-[0_0_60px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col max-h-[92vh]"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 md:px-8 py-5 border-b border-slate-800 bg-gradient-to-r from-slate-950 via-amber-950/20 to-slate-950">
            <div className="flex items-center gap-3.5">
              <div 
                className="p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-amber-400 cursor-default"
                onClick={handleSecretAdminTrigger}
              >
                <Trophy className="w-7 h-7" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl md:text-2xl font-bold tracking-widest text-slate-100 uppercase">
                    Placar do Panteão do Vazio
                  </h2>
                  <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2.5 py-0.5 rounded-full uppercase font-sans font-bold flex items-center gap-1">
                    <Flame className="w-3 h-3 text-amber-400" />
                    Hall dos Campeões
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-sans tracking-wide">
                  Registros oficiais de guerreiros que derrotaram todos os 4 chefes em sequência
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                id="btn-refresh-leaderboard"
                onClick={() => { AudioManager.playSound('select'); refreshRecords(); }}
                className="p-2 text-slate-400 hover:text-amber-300 rounded-xl hover:bg-slate-800/80 transition-colors"
                title="Atualizar Placar Oficial"
              >
                <RotateCcw className={`w-5 h-5 ${isLoading ? 'animate-spin text-amber-400' : ''}`} />
              </button>
              <button
                id="btn-close-leaderboard"
                onClick={() => { AudioManager.playSound('select'); onClose(); }}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800/80 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          {/* Category Tabs Bar */}
          <div className="flex border-b border-slate-800 bg-slate-950/80 px-6 pt-3 gap-3">
            <button
              onClick={() => { AudioManager.playSound('select'); setActiveCategory('standard'); }}
              className={`pb-3 px-4 text-xs md:text-sm font-bold font-serif tracking-wider uppercase border-b-2 transition-all flex items-center gap-2 ${
                activeCategory === 'standard'
                  ? 'border-amber-400 text-amber-300 bg-amber-500/10 rounded-t-xl'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>Speedrun Padrão ({standardCount})</span>
            </button>

            <button
              onClick={() => { AudioManager.playSound('select'); setActiveCategory('cursor'); }}
              className={`pb-3 px-4 text-xs md:text-sm font-bold font-serif tracking-wider uppercase border-b-2 transition-all flex items-center gap-2 ${
                activeCategory === 'cursor'
                  ? 'border-yellow-400 text-yellow-300 bg-yellow-500/10 rounded-t-xl'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-4 h-4 text-yellow-400" />
              <span>Speedrun de Cursor / Mestre do Cursor ({cursorCount})</span>
            </button>
          </div>

          {/* Quick Stats Summary Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 px-6 md:px-8 py-3 bg-slate-950/40 border-b border-slate-800/60">
            <div className="bg-slate-900/60 border border-slate-800 p-2.5 rounded-xl flex items-center gap-3">
              <Trophy className="w-5 h-5 text-amber-400 flex-shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] uppercase font-sans text-slate-500 font-bold">Recorde Líder</div>
                <div className="text-sm font-mono font-bold text-amber-300 truncate">{categoryFiltered[0]?.timeFormatted || 'Sem recordes'}</div>
              </div>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 p-2.5 rounded-xl flex items-center gap-3">
              <Medal className="w-5 h-5 text-cyan-400 flex-shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] uppercase font-sans text-slate-500 font-bold">Campeão Nº 1</div>
                <div className="text-sm font-serif font-bold text-slate-200 truncate">{categoryFiltered[0]?.name || 'Nenhum'}</div>
              </div>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 p-2.5 rounded-xl flex items-center gap-3">
              <Flame className="w-5 h-5 text-rose-400 flex-shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] uppercase font-sans text-slate-500 font-bold">Total de Corridas</div>
                <div className="text-sm font-mono font-bold text-slate-200">{categoryFiltered.length}</div>
              </div>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 p-2.5 rounded-xl flex items-center gap-3">
              <User className="w-5 h-5 text-yellow-400 flex-shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] uppercase font-sans text-slate-500 font-bold">Sua Posição</div>
                <div className="text-sm font-mono font-bold text-yellow-300 truncate">
                  {userRank > 0 ? `#${userRank} (${currentUser?.username})` : (currentUser ? 'Não pontuou' : 'Visitante')}
                </div>
              </div>
            </div>
          </div>

          {/* Search & Actions Bar */}
          <div className="px-6 md:px-8 py-3.5 bg-slate-950/60 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por nome ou amuleto..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700/70 rounded-xl pl-9 pr-4 py-1.5 text-xs text-slate-200 placeholder-slate-500 font-sans focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400 font-sans">
                Categoria: <strong className="text-amber-300">{activeCategory === 'standard' ? 'Sem Cursor' : 'Com Mestre do Cursor'}</strong>
              </span>

              {isAdminAuthenticated && (
                <span className="text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-3 py-1.5 rounded-xl font-sans font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Admin Knightzinho Ativo</span>
                </span>
              )}

              {records.length > 0 && isAdminAuthenticated && (
                <button
                  onClick={async () => {
                    AudioManager.playSound('select');
                    if (window.confirm('Deseja limpar todos os recordes do placar?')) {
                      await PantheonLeaderboard.clearRecords();
                      setRecords([]);
                    }
                  }}
                  className="px-3 py-1.5 bg-slate-800/60 hover:bg-red-950/60 border border-slate-700 hover:border-red-800/60 text-slate-400 hover:text-red-300 rounded-lg text-xs font-sans flex items-center gap-1.5 transition-colors"
                  title="Limpar Placar"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Limpar</span>
                </button>
              )}
            </div>
          </div>

          {/* Table Content */}
          <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-3">
            {isLoading ? (
              <div className="text-center py-16 px-4 text-slate-400 space-y-3 max-w-md mx-auto">
                <div className="w-16 h-16 rounded-3xl flex items-center justify-center mx-auto">
                  <div className="w-8 h-8 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin"></div>
                </div>
                <h3 className="text-lg font-serif font-bold text-slate-200 uppercase tracking-wider">
                  Carregando Placar...
                </h3>
              </div>
            ) : filteredRecords.length === 0 ? (
              <div className="text-center py-16 px-4 text-slate-400 space-y-3 max-w-md mx-auto">
                <div className="w-16 h-16 rounded-3xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto shadow-inner">
                  <Trophy className="w-8 h-8 opacity-70" />
                </div>
                <h3 className="text-lg font-serif font-bold text-slate-200 uppercase tracking-wider">
                  Nenhum Registro Nesta Categoria
                </h3>
                <p className="text-xs text-slate-400 font-sans leading-relaxed">
                  {activeCategory === 'standard'
                    ? 'Ainda não há recordes na categoria de Speedrun Padrão (sem utilizar o amuleto Mestre do Cursor).'
                    : 'Ainda não há recordes na categoria Speedrun de Cursor (utilizando o amuleto Mestre do Cursor).'}
                </p>
              </div>
            ) : (
              filteredRecords.map((record, index) => {
                const isTop1 = index === 0;
                const isTop2 = index === 1;
                const isTop3 = index === 2;
                const isHighlighted = highlightRecordId === record.id;

                return (
                  <motion.div
                    key={record.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.04 }}
                    className={`border rounded-2xl p-4 md:p-5 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      isHighlighted
                        ? 'bg-amber-950/40 border-amber-400 ring-2 ring-amber-400 shadow-[0_0_30px_rgba(251,191,36,0.3)]'
                        : isTop1
                        ? 'bg-gradient-to-r from-amber-950/40 via-slate-900 to-slate-900 border-amber-500/60 shadow-lg'
                        : isTop2
                        ? 'bg-gradient-to-r from-slate-800/40 via-slate-900 to-slate-900 border-slate-500/60'
                        : isTop3
                        ? 'bg-gradient-to-r from-amber-900/20 via-slate-900 to-slate-900 border-amber-700/40'
                        : 'bg-slate-950/40 border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    {/* Left Column: Rank + Name + Date */}
                    <div className="flex items-start md:items-center gap-4 min-w-[220px]">
                      {/* Rank Badge */}
                      <div className="flex-shrink-0">
                        {isTop1 ? (
                          <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400 flex items-center justify-center text-amber-300 font-bold text-lg shadow-[0_0_15px_rgba(251,191,36,0.4)]">
                            🥇
                          </div>
                        ) : isTop2 ? (
                          <div className="w-10 h-10 rounded-2xl bg-slate-300/20 border border-slate-300 flex items-center justify-center text-slate-200 font-bold text-lg">
                            🥈
                          </div>
                        ) : isTop3 ? (
                          <div className="w-10 h-10 rounded-2xl bg-amber-700/20 border border-amber-600 flex items-center justify-center text-amber-400 font-bold text-lg">
                            🥉
                          </div>
                        ) : (
                          <div className="w-10 h-10 rounded-2xl bg-slate-800/60 border border-slate-700 flex items-center justify-center text-slate-400 font-mono font-bold text-sm">
                            #{index + 1}
                          </div>
                        )}
                      </div>

                      {/* Name & Date */}
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-base md:text-lg text-slate-100 tracking-wide font-serif">
                            {record.name}
                          </span>
                          {isHighlighted && (
                            <span className="text-[10px] bg-amber-400 text-slate-950 font-bold px-2 py-0.5 rounded-full uppercase font-sans">
                              Seu Recorde!
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-400 font-sans mt-0.5">
                          <Calendar className="w-3 h-3 text-slate-500" />
                          <span>{record.date}</span>
                        </div>
                      </div>
                    </div>

                    {/* Middle Column: Charms Build */}
                    <div className="flex-1 md:px-4 py-2 md:py-0 border-y md:border-y-0 md:border-x border-slate-800/80">
                      <div className="text-[10px] uppercase font-sans tracking-widest text-slate-400 font-bold mb-1.5 flex items-center gap-1.5">
                        <Sparkles className="w-3 h-3 text-amber-400" />
                        <span>Build ({record.equippedCharms.length} amuletos • {record.notchesUsed} encaixes)</span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {record.equippedCharms && record.equippedCharms.length > 0 ? (
                          record.equippedCharms.map((charm, cIdx) => (
                            <span
                              key={cIdx}
                              className="text-[11px] font-sans px-2.5 py-1 rounded-lg border flex items-center gap-1.5 bg-slate-900/90 shadow-sm"
                              style={{
                                borderColor: `${charm.color}50`,
                                color: charm.color || '#facc15'
                              }}
                            >
                              <span 
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: charm.color || '#facc15' }}
                              />
                              <span className="font-medium">{charm.name}</span>
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-slate-500 italic font-sans">Sem amuletos</span>
                        )}
                      </div>
                    </div>

                    {/* Right Column: Time & Replay Button */}
                    <div className="flex items-center justify-between md:justify-end gap-4 min-w-[200px]">
                      <div className="text-left md:text-right">
                        <div className="text-[10px] uppercase font-sans tracking-wider text-slate-500 font-bold">
                          Tempo Total
                        </div>
                        <div className="font-mono text-xl md:text-2xl font-black text-amber-300 tabular-nums drop-shadow-[0_0_10px_rgba(251,191,36,0.3)]">
                          {record.timeFormatted}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          disabled={loadingVideoId === record.id}
                          onClick={async () => {
                            if (loadingVideoId === record.id) return;
                            AudioManager.playSound('select');
                            
                            // Try to download the WebM recording from the cloud (or local cache)
                            setLoadingVideoId(record.id);
                            try {
                              const url = await downloadVideoFromCloud(record.id);
                              if (!url && (!record.replayFrames || record.replayFrames.length === 0)) {
                                alert('Este registro não possui vídeo ou replay disponível.');
                                return;
                              }
                              setVideoUrlForReplay(url || null);
                              setSelectedReplayRecord(record);
                            } finally {
                              setLoadingVideoId(null);
                            }
                          }}
                          className={`px-3.5 py-2.5 rounded-xl font-bold font-serif text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-[0_0_15px_rgba(245,158,11,0.25)] ${
                            loadingVideoId === record.id
                              ? 'bg-slate-700 text-slate-400 cursor-wait opacity-80'
                              : record.hasCloudVideo
                                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 hover:scale-105'
                                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
                          }`}
                          title={record.hasCloudVideo ? "Assistir Replay da Gameplay (VÍDEO)" : "Ver Replay (Simulação de Frames)"}
                        >
                          {loadingVideoId === record.id ? (
                            <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                          ) : record.hasCloudVideo ? (
                            <Play className="w-3.5 h-3.5 fill-current" />
                          ) : (
                            <Monitor className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {loadingVideoId === record.id ? 'Baixando...' : (record.hasCloudVideo ? 'Vídeo Replay' : 'Replay')}
                          </span>
                        </button>

                        {isAdminAuthenticated && (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleEditRecord(record)}
                              className="p-2.5 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-xl transition-all"
                              title="Editar Nome / Tempo"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              disabled={loadingVideoId === record.id}
                              onClick={() => handleDeleteRecord(record.id)}
                              className={`p-2.5 rounded-xl transition-all ${
                                loadingVideoId === record.id 
                                  ? 'bg-slate-700 text-slate-500' 
                                  : 'bg-slate-800 hover:bg-red-950 text-slate-400 hover:text-red-300'
                              }`}
                              title="Remover Recorde"
                            >
                              {loadingVideoId === record.id ? (
                                <RotateCcw className="w-4 h-4 animate-spin" />
                              ) : (
                                <Trash2 className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-6 md:px-8 py-4 border-t border-slate-800 bg-slate-950/70">
            <div className="flex items-center gap-2 text-xs text-slate-400 font-sans">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Regra Panteão: Código e trapaças desativados automaticamente.</span>
            </div>
            <button
              onClick={() => { AudioManager.playSound('select'); onClose(); }}
              className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-full font-bold uppercase tracking-widest text-xs transition-colors"
            >
              Fechar Placar
            </button>
          </div>
        </div>
      </motion.div>

      {/* Replay Modal */}
      <AnimatePresence>
        {selectedReplayRecord && (
          <PantheonReplayModal
            record={selectedReplayRecord}
            videoUrl={videoUrlForReplay}
            onClose={() => {
              setSelectedReplayRecord(null);
              setVideoUrlForReplay(null);
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}
