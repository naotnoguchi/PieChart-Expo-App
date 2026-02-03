import type { ScheduleAssignment } from '../../types';

// AsyncStorage-backed storage with in-memory fallback for schedule assignments
const KEY = 'piechartapp.scheduleAssignments.v1';

let memoryStore: ScheduleAssignment[] | null = null;

async function getAsyncStorage(): Promise<any | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('@react-native-async-storage/async-storage');
    return mod?.default ?? mod;
  } catch (_e) {
    return null;
  }
}

export async function loadScheduleAssignments(): Promise<ScheduleAssignment[] | null> {
  const AS = await getAsyncStorage();
  if (AS) {
    try {
      const raw = await AS.getItem(KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as ScheduleAssignment[];
      const ok = Array.isArray(parsed);
      return ok ? parsed : null;
    } catch (e) {
      console.warn('Failed to load schedule assignments from AsyncStorage:', e);
      return null;
    }
  }
  return memoryStore;
}

export async function saveScheduleAssignments(assignments: ScheduleAssignment[]): Promise<void> {
  const AS = await getAsyncStorage();
  if (AS) {
    try {
      await AS.setItem(KEY, JSON.stringify(assignments));
    } catch (e) {
      console.warn('Failed to save schedule assignments to AsyncStorage:', e);
    }
  }
  memoryStore = assignments;
}
