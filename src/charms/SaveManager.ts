import { CharmBuildState } from './types';
import { CHARM_DATABASE } from './database';
import { AccountManager } from '../game/pantheon/AccountManager';

const STORAGE_KEY = 'knight_charms_save_v1';
const MAX_NOTCHES = 11;

const DEFAULT_PRESETS = [
  {
    name: 'Build Mestre das Lâminas',
    charms: ['unbreakable_strength', 'mark_of_pride', 'quick_slash', 'steady_body', 'grubsong'],
  },
  {
    name: 'Build Feiticeiro do Vazio',
    charms: ['shaman_stone', 'spell_twister', 'soul_eater', 'steady_body', 'grubsong'],
  },
  {
    name: 'Build Fortaleza Imortal',
    charms: ['unbreakable_heart', 'quick_focus', 'deep_focus', 'grubsong', 'steady_body'],
  },
  {
    name: 'Build Invocador das Sombras',
    charms: ['grimmchild', 'weaversong', 'glowing_womb', 'dreamshield', 'grubsong'],
  }
];

export const SaveManager = {
  getDefaultState(): CharmBuildState {
    // 10 notches used out of 11 (leaving 1 free notch ready for customization)
    return {
      unlocked: CHARM_DATABASE.map(c => c.id),
      equipped: ['unbreakable_strength', 'mark_of_pride', 'quick_slash', 'steady_body'],
      maxNotches: MAX_NOTCHES,
      overcharmEnabled: false,
      presets: DEFAULT_PRESETS,
    };
  },

  load(): CharmBuildState {
    try {
      const account = AccountManager.getCurrentAccount();
      let data = account?.charms ? JSON.stringify(account.charms) : localStorage.getItem(STORAGE_KEY);
      if (!data) return this.getDefaultState();
      const parsed = JSON.parse(data) as Partial<CharmBuildState>;
      
      const allIds = CHARM_DATABASE.map(c => c.id);
      const unlocked = parsed.unlocked && parsed.unlocked.length > 0 
        ? Array.from(new Set([...parsed.unlocked, ...allIds])) 
        : allIds;

      const validEquipped = Array.isArray(parsed.equipped) 
        ? parsed.equipped.filter(id => allIds.includes(id))
        : ['unbreakable_strength', 'mark_of_pride', 'quick_slash', 'steady_body'];

      return {
        unlocked,
        equipped: validEquipped,
        maxNotches: typeof parsed.maxNotches === 'number' ? parsed.maxNotches : MAX_NOTCHES,
        overcharmEnabled: !!parsed.overcharmEnabled,
        presets: parsed.presets && parsed.presets.length > 0 ? parsed.presets : DEFAULT_PRESETS,
      };
    } catch (e) {
      console.warn('Failed to load charms from localStorage', e);
      return this.getDefaultState();
    }
  },

  save(state: CharmBuildState) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      AccountManager.updateUserCharms(state);
    } catch (e) {
      console.warn('Failed to save charms to localStorage', e);
    }
  }
};
