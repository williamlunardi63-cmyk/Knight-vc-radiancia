import { PantheonRecord } from './PantheonLeaderboard';
import { db } from '../../lib/firebase';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

export interface UserAccount {
  username: string;
  passwordHash: string; // simple hashed or plaintext for local arcade profile
  createdAt: string;
  settings?: any;
  charms?: any;
  achievements?: any;
  persistentState?: any;
}

const ACCOUNTS_STORAGE_KEY = 'vazio_e_luz_user_accounts_v1';
const CURRENT_USER_KEY = 'vazio_e_luz_current_user_v1';

export const AccountManager = {
  getAccounts(): UserAccount[] {
    try {
      const data = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
      let accounts: UserAccount[] = [];
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) accounts = parsed;
      }
      // Ensure Knightzinho is always pre-seeded
      const hasKnightzinho = accounts.some(a => a.username.toLowerCase() === 'knightzinho');
      if (!hasKnightzinho) {
        accounts.push({
          username: 'Knightzinho',
          passwordHash: 'WILLIam 2011',
          createdAt: new Date().toISOString()
        });
        localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
      }
      return accounts;
    } catch (e) {
      console.warn('Failed to load accounts', e);
    }
    return [{
      username: 'Knightzinho',
      passwordHash: 'WILLIam 2011',
      createdAt: new Date().toISOString()
    }];
  },

  isKnightzinhoAuthenticated(): boolean {
    const current = this.getCurrentUser();
    if (!current) return false;
    return current.username.toLowerCase() === 'knightzinho';
  },

  verifyKnightzinho(password: string): boolean {
    if (password === 'WILLIam 2011') {
      this.setCurrentUser('Knightzinho');
      return true;
    }
    const accounts = this.getAccounts();
    const acc = accounts.find(a => a.username.toLowerCase() === 'knightzinho');
    if (acc && acc.passwordHash === password) {
      this.setCurrentUser('Knightzinho');
      return true;
    }
    return false;
  },

  getCurrentUser(): { username: string } | null {
    try {
      const data = localStorage.getItem(CURRENT_USER_KEY);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {}
    return null;
  },

  getCurrentAccount(): UserAccount | null {
    const user = this.getCurrentUser();
    if (!user) return null;
    const accounts = this.getAccounts();
    return accounts.find(a => a.username.toLowerCase() === user.username.toLowerCase()) || null;
  },

  updateUserSettings(settings: any) {
    const user = this.getCurrentUser();
    if (!user) return;
    const accounts = this.getAccounts();
    const idx = accounts.findIndex(a => a.username.toLowerCase() === user.username.toLowerCase());
    if (idx >= 0) {
      accounts[idx].settings = settings;
      localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
      this.syncToFirestore(accounts[idx]);
    }
  },

  updateUserCharms(charms: any) {
    const user = this.getCurrentUser();
    if (!user) return;
    const accounts = this.getAccounts();
    const idx = accounts.findIndex(a => a.username.toLowerCase() === user.username.toLowerCase());
    if (idx >= 0) {
      accounts[idx].charms = charms;
      localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
      this.syncToFirestore(accounts[idx]);
    }
  },

  updateUserAchievements(achievements: any, persistentState: any) {
    const user = this.getCurrentUser();
    if (!user) return;
    const accounts = this.getAccounts();
    const idx = accounts.findIndex(a => a.username.toLowerCase() === user.username.toLowerCase());
    if (idx >= 0) {
      accounts[idx].achievements = achievements;
      accounts[idx].persistentState = persistentState;
      localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
      this.syncToFirestore(accounts[idx]);
    }
  },

  async syncToFirestore(account: UserAccount) {
    try {
      const userRef = doc(db, 'users', account.username.toLowerCase());
      await setDoc(userRef, {
        username: account.username,
        passwordHash: account.passwordHash,
        createdAt: account.createdAt,
        settings: account.settings || null,
        charms: account.charms || null,
        achievements: account.achievements || null,
        persistentState: account.persistentState || null,
        updatedAt: new Date().toISOString()
      }, { merge: true });
    } catch (e) {
      console.warn('Failed to sync to Firestore', e);
    }
  },

  async loadFromFirestore(username: string): Promise<UserAccount | null> {
    try {
      const userRef = doc(db, 'users', username.toLowerCase());
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        return snap.data() as UserAccount;
      }
    } catch (e) {
      console.warn('Failed to load from Firestore', e);
    }
    return null;
  },

  setCurrentUser(username: string | null) {
    try {
      if (!username) {
        localStorage.removeItem(CURRENT_USER_KEY);
      } else {
        localStorage.setItem(CURRENT_USER_KEY, JSON.stringify({ username }));
        // Apply account's saved preferences to local storage so game systems load them immediately
        const accounts = this.getAccounts();
        const acc = accounts.find(a => a.username.toLowerCase() === username.toLowerCase());
        if (acc) {
          if (acc.settings) {
            localStorage.setItem('vazio_e_luz_settings', JSON.stringify(acc.settings));
          }
          if (acc.achievements) {
            localStorage.setItem('hk_achievements', JSON.stringify(acc.achievements));
          }
          if (acc.persistentState) {
            localStorage.setItem('hk_achievements_state', JSON.stringify(acc.persistentState));
          }
          if (acc.charms) {
            localStorage.setItem('vazio_e_luz_charms_v1', JSON.stringify(acc.charms));
          }
        }
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('account-changed'));
      }
    } catch (e) {}
  },

  loginOrRegister(username: string, password: string): { success: boolean; message: string; isNew: boolean; promise?: Promise<any> } {
    const cleanName = username.trim();
    if (!cleanName || cleanName.length < 2) {
      return { success: false, message: 'O nome de usuário deve ter pelo menos 2 caracteres.', isNew: false };
    }
    if (!password || password.length < 3) {
      return { success: false, message: 'A senha deve ter pelo menos 3 caracteres.', isNew: false };
    }

    const accounts = this.getAccounts();
    const existing = accounts.find(a => a.username.toLowerCase() === cleanName.toLowerCase());

    const syncWithFirestore = async (acc: UserAccount) => {
      const remote = await this.loadFromFirestore(acc.username);
      if (remote) {
        if (remote.passwordHash === acc.passwordHash) {
          // Merge remote data into local
          acc.settings = remote.settings || acc.settings;
          acc.charms = remote.charms || acc.charms;
          acc.achievements = remote.achievements || acc.achievements;
          acc.persistentState = remote.persistentState || acc.persistentState;
          
          const idx = accounts.findIndex(a => a.username.toLowerCase() === acc.username.toLowerCase());
          if (idx >= 0) {
            accounts[idx] = acc;
          } else {
            accounts.push(acc);
          }
          localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
          
          if (acc.settings) {
            localStorage.setItem('vazio_e_luz_settings', JSON.stringify(acc.settings));
          }
          if (acc.achievements) {
            localStorage.setItem('hk_achievements', JSON.stringify(acc.achievements));
          }
          if (acc.persistentState) {
            localStorage.setItem('hk_achievements_state', JSON.stringify(acc.persistentState));
          }
          if (acc.charms) {
            localStorage.setItem('vazio_e_luz_charms_v1', JSON.stringify(acc.charms));
          }

          // Trigger settings reload
          window.dispatchEvent(new CustomEvent('account-changed'));
          return true;
        } else {
          return false; // Password mismatch on remote
        }
      } else {
        // No remote data, push local to remote
        await this.syncToFirestore(acc);
        return true;
      }
    };

    if (existing) {
      if (existing.passwordHash === password) {
        this.setCurrentUser(cleanName);
        const promise = syncWithFirestore(existing);
        return { success: true, message: `Bem-vindo de volta, ${cleanName}!`, isNew: false, promise };
      } else {
        return { success: false, message: 'Senha incorreta para este usuário.', isNew: false };
      }
    } else {
      // Register new account - pick up current local state
      let initialSettings = null;
      let initialCharms = null;
      let initialAchievements = null;
      let initialPersistentState = null;

      try {
        const localSettings = localStorage.getItem('vazio_e_luz_settings');
        if (localSettings) initialSettings = JSON.parse(localSettings);

        const localCharms = localStorage.getItem('hk_charms_state'); // Check if this is the key
        if (localCharms) initialCharms = JSON.parse(localCharms);

        const localAch = localStorage.getItem('hk_achievements');
        if (localAch) initialAchievements = JSON.parse(localAch);

        const localState = localStorage.getItem('hk_achievements_state');
        if (localState) initialPersistentState = JSON.parse(localState);
      } catch (e) {}

      const newAcc: UserAccount = {
        username: cleanName,
        passwordHash: password,
        createdAt: new Date().toISOString(),
        settings: initialSettings,
        charms: initialCharms,
        achievements: initialAchievements,
        persistentState: initialPersistentState
      };
      accounts.push(newAcc);
      try {
        localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
      } catch (e) {}
      this.setCurrentUser(cleanName);
      const promise = syncWithFirestore(newAcc);
      return { success: true, message: `Conta criada com sucesso para ${cleanName}!`, isNew: true, promise };
    }
  },

  /**
   * Submits or updates a Pantheon record according to user rules:
   * If the user has a previous record, replace it ONLY if the new time is better (lower timeMs).
   * Otherwise keep the best record.
   */
  submitOrUpdateRecord(username: string, newRecord: PantheonRecord, allRecords: PantheonRecord[]): PantheonRecord[] {
    const userExistingIdx = allRecords.findIndex(r => r.name.toLowerCase() === username.toLowerCase() && !!r.hasCursorMaster === !!newRecord.hasCursorMaster);

    if (userExistingIdx >= 0) {
      const existing = allRecords[userExistingIdx];
      if (newRecord.timeMs < existing.timeMs) {
        // New record is faster! Replace it
        allRecords[userExistingIdx] = {
          ...newRecord,
          name: username,
          rank: existing.rank
        };
      } else {
        // Existing record is better or equal, keep existing
        // but we can update charms if desired
      }
    } else {
      allRecords.push({
        ...newRecord,
        name: username
      });
    }

    // Sort by timeMs ascending
    allRecords.sort((a, b) => a.timeMs - b.timeMs);
    // Re-assign ranks
    allRecords.forEach((r, idx) => {
      r.rank = idx + 1;
    });

    return allRecords;
  }
};
