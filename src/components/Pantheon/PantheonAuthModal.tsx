import React, { useState } from 'react';
import { motion } from 'motion/react';
import { AccountManager } from '../../game/pantheon/AccountManager';
import { ShieldCheck, User, Lock, AlertTriangle, Play, Flame, X } from 'lucide-react';
import { AudioManager } from '../../audio/AudioManager';

interface PantheonAuthModalProps {
  onStartWithAccount?: (username: string) => void;
  onStartAsGuest?: () => void;
  onClose: () => void;
  isJustLogin?: boolean;
}

export function PantheonAuthModal({ onStartWithAccount, onStartAsGuest, onClose, isJustLogin }: PantheonAuthModalProps) {
  const [username, setUsername] = useState(() => AccountManager.getCurrentUser()?.username || '');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [mode, setMode] = useState<'login' | 'guest_warning'>('login');

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    AudioManager.playSound('select');
    setErrorMsg('');
    setSuccessMsg('');

    const res = AccountManager.loginOrRegister(username, password);
    if (!res.success) {
      setErrorMsg(res.message);
      AudioManager.playSound('error');
    } else {
      setSuccessMsg(res.message);
      AudioManager.playSound('apply');
      setTimeout(() => {
        if (isJustLogin) {
          onClose();
        } else if (onStartWithAccount) {
          onStartWithAccount(username.trim());
        }
      }, 600);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-4 select-none"
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.9, y: 20 }}
        className="bg-slate-900 border-2 border-amber-500/50 rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-[0_0_50px_rgba(245,158,11,0.25)] relative overflow-hidden"
      >
        <button
          onClick={() => { AudioManager.playSound('select'); onClose(); }}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white bg-slate-800/60 hover:bg-slate-800 rounded-xl transition-all"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center justify-center mb-4">
          <div className="p-3 bg-amber-950/85 rounded-2xl border border-amber-500/50 text-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.3)]">
            <Flame className="w-8 h-8 animate-pulse" />
          </div>
        </div>

        <h2 className="text-2xl font-serif text-center text-amber-300 uppercase tracking-widest mb-1">
          {isJustLogin ? 'Identificação' : 'Panteão do Vazio'}
        </h2>
        <p className="text-xs text-center text-slate-400 font-sans mb-6">
          {isJustLogin 
            ? 'Entre ou crie uma conta para salvar recordes e configurações.'
            : 'Identifique-se para salvar seu recorde e competir no placar oficial.'}
        </p>

        {mode === 'login' ? (
          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-serif text-amber-400/80 uppercase tracking-wider mb-1.5">
                Nome de Usuário / Guerreiro
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <User className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  placeholder="Ex: O Cavaleiro Silencioso"
                  required
                  maxLength={24}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-950/80 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-500 text-sm font-sans"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-serif text-amber-400/80 uppercase tracking-wider mb-1.5">
                Senha (para proteger seu recorde)
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={3}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-950/80 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-500 text-sm font-sans"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/50 text-red-300 text-xs text-center font-sans">
                {errorMsg}
              </div>
            )}

            {successMsg && (
              <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/50 text-emerald-300 text-xs text-center font-sans">
                {successMsg}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-serif font-black text-xs uppercase tracking-widest rounded-xl shadow-[0_0_20px_rgba(245,158,11,0.4)] transition-all flex items-center justify-center gap-2 mt-2"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{isJustLogin ? 'Entrar na Conta' : 'Entrar com Conta & Iniciar'}</span>
            </button>

            {!isJustLogin && (
              <div className="pt-2 border-t border-slate-800 text-center">
                <button
                  type="button"
                  onClick={() => { AudioManager.playSound('select'); setMode('guest_warning'); }}
                  className="text-xs text-slate-400 hover:text-amber-300 underline underline-offset-4 transition-all font-sans"
                >
                  Jogar sem conta (Convidado)
                </button>
              </div>
            )}
          </form>
        ) : (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/40 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-300 font-sans leading-relaxed">
                <span className="font-bold text-amber-300 block mb-1">Atenção: Modo Convidado</span>
                Se você jogar sem uma conta, sua pontuação e recorde <span className="text-red-400 font-bold">NÃO poderão ser salvos</span> no Placar de Líderes do Panteão!
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-2">
              <button
                onClick={() => {
                  AudioManager.playSound('select');
                  onStartAsGuest();
                }}
                className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-slate-100 font-serif font-bold text-xs uppercase tracking-wider rounded-xl border border-slate-700 transition-all flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                <span>Entendi, Jogar Sem Conta</span>
              </button>

              <button
                onClick={() => {
                  AudioManager.playSound('select');
                  setMode('login');
                }}
                className="w-full py-2.5 text-xs text-amber-400 hover:text-amber-300 font-serif transition-all"
              >
                &larr; Voltar para Criar/Entrar na Conta
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
