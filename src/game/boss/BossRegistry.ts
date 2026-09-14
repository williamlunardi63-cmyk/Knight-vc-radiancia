import type { BossAI } from './BossAI';
import type { AbsoluteKnightAI } from './AbsoluteKnightAI';
import type { MoonLordAI } from './MoonLordAI';
import type { AuraEternaAI } from './AuraEternaAI';
import type { RadiantSeraphAI } from './RadiantSeraphAI';

export interface BossMetadata {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  difficulty: 'Normal' | 'Difícil' | 'Absoluto' | 'Pesadelo';
  iconColor: string;
  themeColor: string;
  phaseCount: number;
  hasAdaptiveAI: boolean;
  hasParry: boolean;
}

export const BOSS_REGISTRY: BossMetadata[] = [
  {
    id: 'radiant_seraph',
    name: 'The Radiant Seraph',
    subtitle: 'O Serafim Radiante • O Guardião / O Ascendente / O Vórtice Celestial',
    description: 'Arcanjo celestial de 4, 6 e 8 asas divinas armado com a Alabarda Solar. IA Adaptativa que analisa a distância do Cavaleiro (orbes teleguiados de longe, raios velozes de perto e Raio Interruptor contra cura). Apresenta Raios com Chão Incandescente (scorch patches), Sobrecarga de Raio interrompível por golpes pesados, Orbes Estelares em campos geométricos e o Vórtice Solar gravitacional com núcleo vulnerável exposto!',
    difficulty: 'Pesadelo',
    iconColor: '#fef08a',
    themeColor: 'from-amber-400/35 via-yellow-600/25 to-slate-950',
    phaseCount: 3,
    hasAdaptiveAI: true,
    hasParry: true
  },
  {
    id: 'aura_eterna',
    name: 'Aura Eterna',
    subtitle: 'A Luz que Nunca Morre',
    description: 'Ser divino antigo nascido da luz e do vazio com 6 asas celestiais e auréola radiante. Lança rajadas de luz, lanças que bloqueiam caminhos, teletransporte múltiplo, golpe alado com rastro de fogo, chuva de luz, espectros cósmicos, vórtice gravitacional e o titânico Raio Final.',
    difficulty: 'Pesadelo',
    iconColor: '#fef08a',
    themeColor: 'from-amber-400/30 via-purple-900/40 to-slate-950',
    phaseCount: 2,
    hasAdaptiveAI: false,
    hasParry: false
  },
  {
    id: 'radiance',
    name: 'Radiancia',
    subtitle: 'Deusa Celestial da Luz',
    description: 'A Deusa original do Sol, controladora da infecção. Usa raios, espadas de luz e orbes teleguiados em uma arena celestial flutuante.',
    difficulty: 'Absoluto',
    iconColor: '#facc15',
    themeColor: 'from-amber-500/30 via-yellow-600/20 to-slate-950',
    phaseCount: 5,
    hasAdaptiveAI: false,
    hasParry: false
  },
  {
    id: 'absolute_knight',
    name: 'O Cavaleiro',
    subtitle: 'Receptáculo do Vazio',
    description: 'O guerreiro terrestre equipado com um Ferrão lendário. IA adaptativa com sistema de parry, ataques telegrafados com aviso visual rápido e esquivas precisas.',
    difficulty: 'Pesadelo',
    iconColor: '#94a3b8',
    themeColor: 'from-slate-500/30 via-slate-600/20 to-slate-950',
    phaseCount: 3,
    hasAdaptiveAI: true,
    hasParry: true
  },
  {
    id: 'moon_lord',
    name: 'Moon Lord',
    subtitle: 'Senhor Cósmico de Terraria',
    description: 'O terrível titã supremo de Terraria. Dispara o devastador Phantasmal Deathray varrendo a arena, Phantasmal Spheres teleguiadas, Phantasmal Bolts duplos, o Moon Bite com Moon Leech Clots regenerativos e liberta os True Eyes of Cthulhu expondo seu Coração Celestial!',
    difficulty: 'Pesadelo',
    iconColor: '#00f5d4',
    themeColor: 'from-emerald-600/30 via-teal-900/40 to-slate-950',
    phaseCount: 2,
    hasAdaptiveAI: false,
    hasParry: false
  }
];

export class BossManager {
  private static activeBossId: string = 'radiance';

  static getActiveBossId(): string {
    return this.activeBossId;
  }

  static setActiveBoss(id: string) {
    this.activeBossId = id;
  }

  static getBossMetadata(id: string): BossMetadata {
    return BOSS_REGISTRY.find(b => b.id === id) || BOSS_REGISTRY[0];
  }
}
