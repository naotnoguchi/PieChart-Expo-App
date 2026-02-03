import type { Template } from '../../types';

// Lightweight storage helper that tries AsyncStorage if available, otherwise falls back to in-memory.
// This allows the app to run without adding new native dependencies immediately.

const KEY = 'piechartapp.templates.v1';

let memoryStore: Template[] | null = null;

async function getAsyncStorage(): Promise<any | null> {
  try {
    // Dynamic import to avoid bundling issues if the package is missing
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('@react-native-async-storage/async-storage');
    return mod?.default ?? mod;
  } catch (_e) {
    return null;
  }
}

export async function loadTemplates(): Promise<Template[] | null> {
  const AS = await getAsyncStorage();
  if (AS) {
    try {
      const raw = await AS.getItem(KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Template[];
      const ok = Array.isArray(parsed);
      return ok ? parsed : null;
    } catch (e) {
      console.warn('Failed to load templates from AsyncStorage:', e);
      return null;
    }
  }
  // fallback
  return memoryStore;
}

export async function saveTemplates(templates: Template[]): Promise<void> {
  const AS = await getAsyncStorage();
  if (AS) {
    try {
      await AS.setItem(KEY, JSON.stringify(templates));
    } catch (e) {
      console.warn('Failed to save templates to AsyncStorage:', e);
    }
  }
  memoryStore = templates;
}
