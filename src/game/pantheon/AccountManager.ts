import { PantheonRecord } from './PantheonLeaderboard';

export interface UserAccount {
  username: string;
  passwordHash: string; // simple hashed or plaintext for local arcade profile
  createdAt: string;
  settings?: any;
  charms?: any;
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

  setCurrentUser(username: string | null) {
    try {
      if (!username) {
        localStorage.removeItem(CURRENT_USER_KEY);
      } else {
        localStorage.setItem(CURRENT_USER_KEY, JSON.stringify({ username }));
      }
    } catch (e) {}
  },

  loginOrRegister(username: string, password: string): { success: boolean; message: string; isNew: boolean } {
    const cleanName = username.trim();
    if (!cleanName || cleanName.length < 2) {
      return { success: false, message: 'O nome de usuário deve ter pelo menos 2 caracteres.', isNew: false };
    }
    if (!password || password.length < 3) {
      return { success: false, message: 'A senha deve ter pelo menos 3 caracteres.', isNew: false };
    }

    const accounts = this.getAccounts();
    const existing = accounts.find(a => a.username.toLowerCase() === cleanName.toLowerCase());

    if (existing) {
      if (existing.passwordHash === password) {
        this.setCurrentUser(cleanName);
        return { success: true, message: `Bem-vindo de volta, ${cleanName}!`, isNew: false };
      } else {
        return { success: false, message: 'Senha incorreta para este usuário.', isNew: false };
      }
    } else {
      // Register new account
      const newAcc: UserAccount = {
        username: cleanName,
        passwordHash: password,
        createdAt: new Date().toISOString()
      };
      accounts.push(newAcc);
      try {
        localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
      } catch (e) {}
      this.setCurrentUser(cleanName);
      return { success: true, message: `Conta criada com sucesso para ${cleanName}!`, isNew: true };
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
