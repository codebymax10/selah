import AsyncStorage from '@react-native-async-storage/async-storage';
import { scopedStorageKey } from '@/lib/localDataScope';

// The "opened the app today" day log (YYYY-MM-DD keys). Since Nov 2026 it only
// feeds the streak for days before the reading streak began (lib/streak.ts);
// lib/useStreak.ts writes it, the notification scheduler reads it here.
export const OPENED_DAYS_KEY = 'selah_active_days_v1';

export async function readOpenedDays(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(scopedStorageKey(OPENED_DAYS_KEY));
    const log = raw ? JSON.parse(raw) : [];
    return Array.isArray(log) ? log : [];
  } catch {
    return [];
  }
}
