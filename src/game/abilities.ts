export interface PlayerAbilities {
  dash: boolean;
  shadeCloak: boolean;
  doubleJump: boolean;
  desolateDive: boolean;
  descendingDark: boolean;
  dreamNail: boolean;
}

export interface NativeAbility {
  id: string;
  key: keyof PlayerAbilities;
  name: string;
  description: string;
  element: 'void' | 'soul';
  unlocked: boolean;
}

export const DEFAULT_ABILITIES: PlayerAbilities = {
  dash: true,
  shadeCloak: true,
  doubleJump: true,
  desolateDive: true,
  descendingDark: true,
  dreamNail: true,
};

export const AbilityManager = {
  storageKey: 'vazio_e_luz_abilities',

  load(): PlayerAbilities {
    // All powers are innate/native to the Knight
    return {
      dash: true,
      shadeCloak: true,
      doubleJump: true,
      desolateDive: true,
      descendingDark: true,
      dreamNail: true,
    };
  },

  save(abilities: PlayerAbilities) {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify({ abilities }));
    } catch (e) {
      console.error('Error saving abilities to storage', e);
    }
  },

  hasAbility(name: string): boolean {
    const abs = this.load();
    const clean = name.toUpperCase().replace(/\s+/g, '_');
    switch (clean) {
      case 'DASH':
        return !!abs.dash;
      case 'SHADE_CLOAK':
      case 'SHADECLOAK':
        return !!abs.shadeCloak;
      case 'DOUBLE_JUMP':
      case 'DOUBLEJUMP':
      case 'MONARCH_WINGS':
        return !!abs.doubleJump;
      case 'DESOLATE_DIVE':
      case 'DESOLATEDIVE':
        return !!abs.desolateDive;
      case 'DESCENDING_DARK':
      case 'DESCENDINGDARK':
        return !!abs.descendingDark;
      case 'DREAM_NAIL':
      case 'DREAMNAIL':
      case 'FERRAO_DOS_SONHOS':
        return !!abs.dreamNail;
      default:
        return false;
    }
  },

  unlockAbility(name: string) {
    const abs = this.load();
    const clean = name.toUpperCase().replace(/\s+/g, '_');
    if (clean === 'SHADE_CLOAK' || clean === 'SHADECLOAK') abs.shadeCloak = true;
    else if (clean === 'DESCENDING_DARK' || clean === 'DESCENDINGDARK') abs.descendingDark = true;
    else if (clean === 'DESOLATE_DIVE' || clean === 'DESOLATEDIVE') abs.desolateDive = true;
    else if (clean === 'DOUBLE_JUMP' || clean === 'DOUBLEJUMP') abs.doubleJump = true;
    else if (clean === 'DASH') abs.dash = true;
    else if (clean === 'DREAM_NAIL' || clean === 'DREAMNAIL') abs.dreamNail = true;
    this.save(abs);
  },

  lockAbility(name: string) {
    const abs = this.load();
    const clean = name.toUpperCase().replace(/\s+/g, '_');
    if (clean === 'SHADE_CLOAK' || clean === 'SHADECLOAK') abs.shadeCloak = false;
    else if (clean === 'DESCENDING_DARK' || clean === 'DESCENDINGDARK') abs.descendingDark = false;
    else if (clean === 'DESOLATE_DIVE' || clean === 'DESOLATEDIVE') abs.desolateDive = false;
    else if (clean === 'DOUBLE_JUMP' || clean === 'DOUBLEJUMP') abs.doubleJump = false;
    else if (clean === 'DASH') abs.dash = false;
    else if (clean === 'DREAM_NAIL' || clean === 'DREAMNAIL') abs.dreamNail = false;
    this.save(abs);
  },

  setAbility(name: keyof PlayerAbilities, value: boolean) {
    const abs = this.load();
    abs[name] = value;
    this.save(abs);
  },

  getAllAbilities(): NativeAbility[] {
    const abs = this.load();
    return [
      {
        id: 'DREAM_NAIL',
        key: 'dreamNail',
        name: 'Ferrão dos Sonhos (Dream Nail)',
        description: 'Lâmina mística capaz de cortar o véu entre o mundo real e a mente dos seres vivos e deuses. Colhe 33 de Alma pura instantaneamente e revela os pensamentos mais profundos.',
        element: 'soul',
        unlocked: !!abs.dreamNail
      },
      {
        id: 'SHADE_CLOAK',
        key: 'shadeCloak',
        name: 'Manto do Vazio (Shade Cloak)',
        description: 'Evolução ancestral do Dash. O impulso funde o corpo ao Vazio, atravessando inimigos, raios de luz e projéteis com imunidade total.',
        element: 'void',
        unlocked: !!abs.shadeCloak
      },
      {
        id: 'DESCENDING_DARK',
        key: 'descendingDark',
        name: 'Escuridão Descendente (Descending Dark)',
        description: 'Mergulho vertical potencializado pelo Vazio. Esmaga o solo com ondas de trevas e colunas ascendentes, concedendo frames estendidos de invulnerabilidade.',
        element: 'void',
        unlocked: !!abs.descendingDark
      },
      {
        id: 'DESOLATE_DIVE',
        key: 'desolateDive',
        name: 'Mergulho Desolador (Desolate Dive)',
        description: 'Mergulho de alma que colide violentamente no chão e quebra plataformas frágeis.',
        element: 'soul',
        unlocked: !!abs.desolateDive
      }
    ];
  }
};
