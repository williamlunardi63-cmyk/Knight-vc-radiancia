import { AudioManager } from '../../audio/AudioManager';
import { AccountManager } from '../pantheon/AccountManager';

export interface Achievement {
  id: string;
  title: string;
  description: string;
  hint: string;
  icon: string;
  rarity: 'bronze' | 'silver' | 'gold' | 'platinum';
  unlocked: boolean;
  unlockedAt?: number;
}

export type AchievementListener = (achievement: Achievement) => void;

class AchievementManagerImpl {
  private readonly STORAGE_KEY = 'hk_achievements';
  private readonly STATE_KEY = 'hk_achievements_state';
  private achievements: Map<string, Achievement> = new Map();
  private listeners: AchievementListener[] = [];
  
  // Persistent tracking across sessions
  private persistentState = {
    codesUsed: [] as string[],
    pureDefeats: [] as string[], // Bosses beaten with 0 charms and no cheats
  };

  // Runtime tracking for current fight / session
  private sessionState = {
    firstSession: false,
    spellsUsed: new Set<string>(),
    tookDamageThisFight: false,
    parriesThisFight: 0,
    tookDamageThisPantheon: false,
    inPantheon: false,
    usedNailAgainstBoss: false,
    usedSpellAgainstBoss: false,
    offensiveSpellsCast: false,
    hasPetDamage: false,
  };

  constructor() {
    this.registerAchievements();
    this.load();
    
    if (typeof window !== 'undefined') {
      window.addEventListener('account-changed', () => this.load());
    }
  }

  private registerAchievements() {
    const list: Achievement[] = [
      {
        id: 'welcome',
        title: 'Bem-vindo a Hallownest',
        description: 'Entrou no jogo e deu seus primeiros passos no reino de Hallownest.',
        hint: 'Inicie sua jornada a partir do menu principal.',
        icon: 'Trophy',
        rarity: 'bronze',
        unlocked: false
      },
      {
        id: 'first_heal',
        title: 'Foco',
        description: 'Curou-se usando Alma pela primeira vez.',
        hint: 'Canalize sua Alma para recuperar uma máscara de vida durante uma batalha.',
        icon: 'Sparkles',
        rarity: 'bronze',
        unlocked: false
      },
      {
        id: 'all_spells',
        title: 'Mestre das Magias',
        description: 'Conjurou todas as 4 magias de Hallownest (Foco/Cura, Espírito Vingativo, Mergulho Desolador e Uivo do Abismo).',
        hint: 'Utilize todas as artes mágicas: a magia de cura e os três feitiços de ataque.',
        icon: 'Flame',
        rarity: 'silver',
        unlocked: false
      },
      {
        id: 'first_death',
        title: 'Abraço do Vazio',
        description: 'Morreu em combate pela primeira vez.',
        hint: 'Perca todas as suas máscaras e sucumba à escuridão.',
        icon: 'Skull',
        rarity: 'bronze',
        unlocked: false
      },
      {
        id: 'parry_master',
        title: 'Lâmina Chocante',
        description: 'Fez 5 parrys perfeitos em uma única luta.',
        hint: 'Colida seu ferrão contra os golpes do adversário 5 vezes na mesma batalha.',
        icon: 'Zap',
        rarity: 'silver',
        unlocked: false
      },
      {
        id: 'defeat_knight',
        title: 'Sombras Puras',
        description: 'Derrotou o Cavaleiro Absoluto.',
        hint: 'Derrube o guerreiro das trevas com maestria no combate de ferrão.',
        icon: 'Swords',
        rarity: 'gold',
        unlocked: false
      },
      {
        id: 'defeat_radiance',
        title: 'O Fim do Sonho',
        description: 'Derrotou a Radiância Absoluta.',
        hint: 'Alcance as alturas e extinga a deusa da luz cegante.',
        icon: 'Sun',
        rarity: 'gold',
        unlocked: false
      },
      {
        id: 'defeat_aura',
        title: 'Luz Eterna',
        description: 'Derrotou a Aura Eterna.',
        hint: 'Supere a entidade luminosa e suas projeções celestiais.',
        icon: 'ShieldCheck',
        rarity: 'gold',
        unlocked: false
      },
      {
        id: 'defeat_moon',
        title: 'Eclipse',
        description: 'Derrotou o Lorde da Lua.',
        hint: 'Aniquile a monstruosidade estelar dos confins do cosmos.',
        icon: 'Moon',
        rarity: 'gold',
        unlocked: false
      },
      {
        id: 'hitless_any',
        title: 'Intocável',
        description: 'Derrotou qualquer chefe sem levar nenhum dano.',
        hint: 'Finalize uma batalha inteira sem perder uma única máscara de vida.',
        icon: 'Crown',
        rarity: 'platinum',
        unlocked: false
      },
      {
        id: 'pantheon_clear',
        title: 'Ascensão',
        description: 'Venceu a prova de todos os chefes no modo Panteão.',
        hint: 'Supere a sequência ininterrupta de todos os chefes no Panteão.',
        icon: 'Mountain',
        rarity: 'gold',
        unlocked: false
      },
      {
        id: 'top_5_leaderboard',
        title: 'Lenda no Top 5',
        description: 'Alcançou o Top 5 no placar de líderes do Panteão.',
        hint: 'Complete o Panteão velozmente e registre seu nome entre os 5 melhores guerreiros.',
        icon: 'Trophy',
        rarity: 'gold',
        unlocked: false
      },
      {
        id: 'use_secret_code',
        title: 'Descobrindo Coisas Interessantes',
        description: 'Digitou e ativou um código secreto no jogo.',
        hint: 'Existe um código secreto escondido nas teclas ou números durante a luta...',
        icon: 'Key',
        rarity: 'bronze',
        unlocked: false
      },
      {
        id: 'use_all_codes',
        title: 'Cheater ou ADM?',
        description: 'Utilizou todos os códigos e comandos secretos conhecidos do jogo.',
        hint: 'Descubra e ative todos os códigos secretos do jogo (o do cursor e o da deusa).',
        icon: 'Terminal',
        rarity: 'silver',
        unlocked: false
      },
      {
        id: 'meet_atomic_radiance',
        title: 'Conheça Ela!!!',
        description: 'Testemunhou e encarou a fúria da Radiância Atômica.',
        hint: 'Desperte o terror radioativo através da sequência proibida.',
        icon: 'Eye',
        rarity: 'bronze',
        unlocked: false
      },
      {
        id: 'defeat_atomic_radiance',
        title: 'Fissão Nuclear',
        description: 'Derrotou a Radiância Atômica e sobreviveu ao holocausto de luz.',
        hint: 'Derrube a versão instável e radioativa da deusa.',
        icon: 'Zap',
        rarity: 'platinum',
        unlocked: false
      },
      {
        id: 'witness_glitch',
        title: 'Glitch: Como Isso Aconteceu?',
        description: 'Presenciou uma falha dimensional ou queda nas profundezas infinitas.',
        hint: 'Tente quebrar as regras de colisão, forçar os limites da física ou cair no abismo infinito.',
        icon: 'Bug',
        rarity: 'bronze',
        unlocked: false
      },
      {
        id: 'pet_master_pantheon',
        title: 'Exército de Mascotes',
        description: 'Derrotou a Radiância sem desferir golpes de ferrão e sem usar nenhuma magia de ataque, apenas usando seus mascotes!',
        hint: 'Derrote Ela sem usar o ferrão ou magias: deixe que apenas seus pets e companheiros façam o trabalho.',
        icon: 'Users',
        rarity: 'silver',
        unlocked: false
      },
      {
        id: 'pantheon_hitless',
        title: 'Panteão Imaculado',
        description: 'Derrotou todo o Panteão sem levar um único dano durante toda a maratona.',
        hint: 'Complete a prova suprema do Panteão sem ser atingido sequer uma vez.',
        icon: 'ShieldAlert',
        rarity: 'gold',
        unlocked: false
      },
      {
        id: 'pure_conqueror',
        title: 'Conquistador Puro',
        description: 'Derrotou todos os 5 chefes do jogo (Cavaleiro Absoluto, Radiância Absoluta, Aura Eterna, Lorde da Lua e Radiância Atômica) sem nenhum amuleto equipado e sem códigos de trapaça.',
        hint: 'Derrote cada um dos chefes — incluindo Ela — na pura raça: sem amuletos e sem poderes adulterados.',
        icon: 'Flame',
        rarity: 'gold',
        unlocked: false
      },
      {
        id: 'platinum_all',
        title: 'O Coração de Hallownest',
        description: 'Desbloqueou todas as outras 19 conquistas secretas. Domínio absoluto de Hallownest!',
        hint: 'Descubra e complete todos os outros segredos e conquistas do jogo.',
        icon: 'Crown',
        rarity: 'platinum',
        unlocked: false
      },
    ];
    
    list.forEach(a => this.achievements.set(a.id, a));
  }

  private load() {
    try {
      // Reset all achievements state before loading current account's state
      for (const a of this.achievements.values()) {
        a.unlocked = false;
        a.unlockedAt = undefined;
      }
      this.persistentState = { codesUsed: [], pureDefeats: [] };

      const account = AccountManager.getCurrentAccount();
      const data = account?.achievements ? JSON.stringify(account.achievements) : localStorage.getItem(this.STORAGE_KEY);
      
      if (data) {
        const parsed = JSON.parse(data);
        for (const [id, state] of Object.entries(parsed)) {
          if (this.achievements.has(id)) {
            const a = this.achievements.get(id)!;
            a.unlocked = (state as any).unlocked;
            a.unlockedAt = (state as any).unlockedAt;
          } else if (id === 'persistentState') {
            // Backward compatibility or legacy format
          }
        }
      } else {
        this.sessionState.firstSession = true;
      }

      const stateData = account?.persistentState ? JSON.stringify(account.persistentState) : localStorage.getItem(this.STATE_KEY);
      if (stateData) {
        const parsedState = JSON.parse(stateData);
        if (Array.isArray(parsedState.codesUsed)) this.persistentState.codesUsed = parsedState.codesUsed;
        if (Array.isArray(parsedState.pureDefeats)) this.persistentState.pureDefeats = parsedState.pureDefeats;
      }
    } catch (e) {
      console.warn("Failed to load achievements", e);
    }
  }

  private save() {
    try {
      const toSave: Record<string, any> = {};
      for (const [id, a] of this.achievements.entries()) {
        if (a.unlocked) {
          toSave[id] = { unlocked: true, unlockedAt: a.unlockedAt };
        }
      }
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(toSave));
      localStorage.setItem(this.STATE_KEY, JSON.stringify(this.persistentState));
      
      AccountManager.updateUserAchievements(toSave, this.persistentState);
    } catch (e) {
      console.warn("Failed to save achievements", e);
    }
  }

  public getAchievements(): Achievement[] {
    return Array.from(this.achievements.values());
  }

  public getUnlockedCount(): number {
    return this.getAchievements().filter(a => a.unlocked).length;
  }

  public subscribe(listener: AchievementListener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  public unlock(id: string) {
    const ach = this.achievements.get(id);
    if (!ach || ach.unlocked) return;

    ach.unlocked = true;
    ach.unlockedAt = Date.now();
    this.save();
    
    try {
      // @ts-ignore
      AudioManager.playSound('achievement');
    } catch(e) {}
    
    this.listeners.forEach(l => l({ ...ach }));

    // Check if all non-platinum achievements are unlocked
    if (id !== 'platinum_all') {
      this.checkPlatinum();
    }
  }

  private checkPlatinum() {
    const allOthers = Array.from(this.achievements.values()).filter(a => a.id !== 'platinum_all');
    const allUnlocked = allOthers.every(a => a.unlocked);
    if (allUnlocked) {
      this.unlock('platinum_all');
    }
  }

  // --- Tracking Hooks ---
  
  public onMenuEntered() {
    if (this.sessionState.firstSession || !this.achievements.get('welcome')?.unlocked) {
      this.unlock('welcome');
      this.sessionState.firstSession = false;
    }
  }

  public onHeal() {
    this.unlock('first_heal');
    this.sessionState.spellsUsed.add('heal');
    this.checkAllSpells();
  }

  public onSpellUsed(spellType: string) { // 'fireball', 'dive', 'scream'
    if (spellType !== 'heal') {
      this.sessionState.offensiveSpellsCast = true;
      this.sessionState.usedSpellAgainstBoss = true;
    }
    this.sessionState.spellsUsed.add(spellType);
    this.checkAllSpells();
  }

  private checkAllSpells() {
    const required = ['heal', 'fireball', 'dive', 'scream'];
    if (required.every(s => this.sessionState.spellsUsed.has(s))) {
      this.unlock('all_spells');
    }
  }

  public onFightStart(isPantheon: boolean = false) {
    this.sessionState.tookDamageThisFight = false;
    this.sessionState.parriesThisFight = 0;
    this.sessionState.inPantheon = isPantheon;
    this.sessionState.usedNailAgainstBoss = false;
    this.sessionState.usedSpellAgainstBoss = false;
    this.sessionState.offensiveSpellsCast = false;
    this.sessionState.hasPetDamage = false;
  }

  public onNailUsed() {
    this.sessionState.usedNailAgainstBoss = true;
  }

  public onNailHitBoss() {
    this.sessionState.usedNailAgainstBoss = true;
  }

  public onSpellHitBoss() {
    this.sessionState.usedSpellAgainstBoss = true;
    this.sessionState.offensiveSpellsCast = true;
  }

  public onPetHitBoss() {
    this.sessionState.hasPetDamage = true;
  }

  public onPantheonRunStarted() {
    this.sessionState.tookDamageThisPantheon = false;
    this.sessionState.inPantheon = true;
  }

  public onPlayerTookDamage() {
    this.sessionState.tookDamageThisFight = true;
    if (this.sessionState.inPantheon) {
      this.sessionState.tookDamageThisPantheon = true;
    }
  }

  public onParry() {
    this.sessionState.parriesThisFight++;
    if (this.sessionState.parriesThisFight >= 5) {
      this.unlock('parry_master');
    }
  }

  public onPlayerDeath() {
    this.unlock('first_death');
  }

  public onSecretCodeUsed(codeName: string) {
    this.unlock('use_secret_code');
    if (!this.persistentState.codesUsed.includes(codeName)) {
      this.persistentState.codesUsed.push(codeName);
      this.save();
    }
    // Check if both 44552 and QQRR2 have been discovered/used
    if (this.persistentState.codesUsed.includes('44552') && this.persistentState.codesUsed.includes('QQRR2')) {
      this.unlock('use_all_codes');
    }
  }

  public onAtomicRadianceSeen() {
    this.unlock('meet_atomic_radiance');
  }

  public onWitnessGlitch() {
    this.unlock('witness_glitch');
  }

  public onTopFiveLeaderboard() {
    this.unlock('top_5_leaderboard');
  }

  public onBossDefeated(bossId: string, options?: { isAtomic?: boolean; charmCount?: number; hasCheats?: boolean; hasPetsEquipped?: boolean }) {
    if (bossId === 'absolute_knight') this.unlock('defeat_knight');
    else if (bossId === 'radiance') {
      if (options?.isAtomic) {
        this.unlock('defeat_atomic_radiance');
      }
      this.unlock('defeat_radiance');
    }
    else if (bossId === 'aura_eterna') this.unlock('defeat_aura');
    else if (bossId === 'moon_lord') this.unlock('defeat_moon');
    
    if (!this.sessionState.tookDamageThisFight) {
      this.unlock('hitless_any');
    }

    // Pet Only Radiance Kill: defeat Radiance without using nail and without using attack spells, only using pets
    const killedWithPetsOnly = !this.sessionState.usedNailAgainstBoss && 
                               !this.sessionState.usedSpellAgainstBoss && 
                               !this.sessionState.offensiveSpellsCast && 
                               (!!options?.hasPetsEquipped || this.sessionState.hasPetDamage);

    if (bossId === 'radiance' && killedWithPetsOnly) {
      this.unlock('pet_master_pantheon');
    }

    // Pure Conqueror tracking: Defeat all 5 bosses (including atomic radiance) with 0 charms and no cursor/cheats
    const targetKey = (bossId === 'radiance' && options?.isAtomic) ? 'atomic_radiance' : bossId;
    const isPure = (options?.charmCount ?? 0) === 0 && !options?.hasCheats;
    if (isPure) {
      if (!this.persistentState.pureDefeats.includes(targetKey)) {
        this.persistentState.pureDefeats.push(targetKey);
        this.save();
      }
      const requiredPure = ['absolute_knight', 'radiance', 'aura_eterna', 'moon_lord', 'atomic_radiance'];
      if (requiredPure.every(b => this.persistentState.pureDefeats.includes(b))) {
        this.unlock('pure_conqueror');
      }
    }
  }

  public onPantheonCleared(hasPets: boolean = false) {
    this.unlock('pantheon_clear');
    
    if (hasPets) {
      this.unlock('pet_master_pantheon');
    }

    if (!this.sessionState.tookDamageThisPantheon) {
      this.unlock('pantheon_hitless');
    }
  }
}

export const Achievements = new AchievementManagerImpl();
