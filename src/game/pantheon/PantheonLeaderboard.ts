import { CharmManager } from '../../charms/manager';
import { AccountManager } from './AccountManager';
import { db } from '../../lib/firebase';
import { collection, getDocs, doc, setDoc, deleteDoc, updateDoc } from 'firebase/firestore';

export interface LeaderboardCharmInfo {
  id: string;
  name: string;
  cost: number;
  color: string;
}

export interface ReplayFrame {
  timeMs: number;
  knightX: number;
  knightY: number;
  bossHpPercent: number;
  bossId: string;
  actionState: string;
}

export interface PantheonRecord {
  id: string;
  name: string;
  date: string; // Ex: "12/09/2026 10:52"
  timeMs: number;
  timeFormatted: string; // Ex: "04:22.45"
  equippedCharms: LeaderboardCharmInfo[];
  notchesUsed: number;
  maxNotches: number;
  hasCursorMaster: boolean;
  replayFrames: ReplayFrame[];
  rank?: number;
}

const COLLECTION_NAME = 'pantheon_records';
const STORAGE_KEY = 'vazio_e_luz_pantheon_leaderboard_v2';

export class PantheonLeaderboard {
  static async getRecords(): Promise<PantheonRecord[]> {
    try {
      const querySnapshot = await getDocs(collection(db, COLLECTION_NAME));
      let records: PantheonRecord[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        let replayFrames = [];
        if (data.replayFrames && typeof data.replayFrames === 'string') {
          try {
            replayFrames = JSON.parse(data.replayFrames);
          } catch(e) {}
        }
        records.push({
          id: doc.id,
          name: data.name,
          date: data.date,
          timeMs: data.timeMs,
          timeFormatted: data.timeFormatted,
          equippedCharms: data.equippedCharms || [],
          notchesUsed: data.notchesUsed || 0,
          maxNotches: data.maxNotches || 0,
          hasCursorMaster: !!data.hasCursorMaster,
          replayFrames: replayFrames
        });
      });
      
      records.sort((a, b) => a.timeMs - b.timeMs);
      records.forEach((r, idx) => { r.rank = idx + 1; });
      return records;
    } catch (e) {
      console.error('Failed to load Pantheon leaderboard from Firebase', e);
      // Fallback to local storage if Firebase fails
      return this.getLocalRecords();
    }
  }

  static getLocalRecords(): PantheonRecord[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as PantheonRecord[];
        if (Array.isArray(parsed)) {
          const realRecords = parsed.filter(r => !r.id.startsWith('rec_default_'));
          return realRecords.sort((a, b) => a.timeMs - b.timeMs);
        }
      }
    } catch (e) {}
    return [];
  }

  static async addRecord(name: string, timeMs: number, timeFormatted: string, replayFrames: ReplayFrame[] = []): Promise<PantheonRecord> {
    const rawCharms = CharmManager.getEquippedCharms();
    const hasCursorMaster = rawCharms.some(c => c.id === 'cursor_master');

    const charmInfo: LeaderboardCharmInfo[] = rawCharms.map(c => ({
      id: c.id,
      name: c.name,
      cost: c.cost,
      color: c.palette?.primary || '#facc15'
    }));

    const now = new Date();
    const dateFormatted = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const cleanName = name.trim() || 'Guerreiro do Vazio';
    
    // Create new record object
    const newRecord: PantheonRecord = {
      id: 'pantheon_rec_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      name: cleanName,
      date: dateFormatted,
      timeMs,
      timeFormatted,
      equippedCharms: charmInfo,
      notchesUsed: CharmManager.getUsedNotches(),
      maxNotches: CharmManager.getMaxNotches(),
      hasCursorMaster,
      replayFrames: replayFrames.length > 0 ? replayFrames : generateFallbackReplay(timeMs)
    };

    try {
      // Logic for submitting or updating best record in Firebase
      const allRecords = await this.getRecords();
      const existingRecord = allRecords.find(r => r.name.toLowerCase() === cleanName.toLowerCase() && !!r.hasCursorMaster === !!hasCursorMaster);

      if (existingRecord) {
        if (timeMs < existingRecord.timeMs) {
          // Replace existing record if new time is better
          const recordRef = doc(db, COLLECTION_NAME, existingRecord.id);
          await setDoc(recordRef, {
            name: cleanName,
            date: dateFormatted,
            timeMs,
            timeFormatted,
            equippedCharms: charmInfo,
            notchesUsed: CharmManager.getUsedNotches(),
            maxNotches: CharmManager.getMaxNotches(),
            hasCursorMaster,
            replayFrames: JSON.stringify(newRecord.replayFrames),
            createdAt: new Date().toISOString()
          });
          newRecord.id = existingRecord.id;
        } else {
          // Keep existing, no upload required
          return existingRecord;
        }
      } else {
        // Create new
        const recordRef = doc(db, COLLECTION_NAME, newRecord.id);
        await setDoc(recordRef, {
          name: cleanName,
          date: dateFormatted,
          timeMs,
          timeFormatted,
          equippedCharms: charmInfo,
          notchesUsed: CharmManager.getUsedNotches(),
          maxNotches: CharmManager.getMaxNotches(),
          hasCursorMaster,
          replayFrames: JSON.stringify(newRecord.replayFrames),
          createdAt: new Date().toISOString()
        });
      }
      
      // Update local cache as well
      let localRecs = this.getLocalRecords();
      localRecs = AccountManager.submitOrUpdateRecord(cleanName, newRecord, localRecs);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localRecs));
    } catch (e) {
      console.error('Failed to save record to Firebase leaderboard', e);
      // Fallback local save
      let localRecs = this.getLocalRecords();
      localRecs = AccountManager.submitOrUpdateRecord(cleanName, newRecord, localRecs);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localRecs));
    }

    return newRecord;
  }

  static async clearRecords() {
    // Note: clearing all records is hard without admin SDK, usually delete one by one.
    // Assuming Knightzinho can do this from UI
    try {
      const records = await this.getRecords();
      for (const rec of records) {
        await deleteDoc(doc(db, COLLECTION_NAME, rec.id));
      }
    } catch (e) {
      console.error(e);
    }
  }

  static async deleteRecord(id: string): Promise<PantheonRecord[]> {
    try {
      await deleteDoc(doc(db, COLLECTION_NAME, id));
      return await this.getRecords();
    } catch (e) {
      console.error('Failed to delete record', e);
      return [];
    }
  }

  static async updateRecord(id: string, updates: Partial<PantheonRecord>): Promise<PantheonRecord[]> {
    try {
      const ref = doc(db, COLLECTION_NAME, id);
      const updateData: any = { ...updates };
      if (updateData.replayFrames) {
        updateData.replayFrames = JSON.stringify(updateData.replayFrames);
      }
      await updateDoc(ref, updateData);
      return await this.getRecords();
    } catch (e) {
      console.error('Failed to update record', e);
      return [];
    }
  }
}

function generateFallbackReplay(totalTimeMs: number): ReplayFrame[] {
  const frames: ReplayFrame[] = [];
  const steps = 30;
  const bosses = ['absolute_knight', 'moon_lord', 'aura_eterna', 'radiance'];
  for (let i = 0; i <= steps; i++) {
    const progress = i / steps;
    const bossIdx = Math.min(Math.floor(progress * bosses.length), bosses.length - 1);
    frames.push({
      timeMs: Math.round(progress * totalTimeMs),
      knightX: 100 + Math.sin(progress * Math.PI * 4) * 200,
      knightY: 300 + Math.cos(progress * Math.PI * 6) * 50,
      bossHpPercent: Math.max(0, 100 - progress * 100),
      bossId: bosses[bossIdx],
      actionState: i % 2 === 0 ? 'slash' : 'dash'
    });
  }
  return frames;
}
