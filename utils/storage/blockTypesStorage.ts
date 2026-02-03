import type { BlockType } from '../../types';
import { DEFAULT_BLOCK_TYPES } from '../../types';

const KEY = 'piechartapp.blocktypes.v1';

let memoryStore: BlockType[] | null = null;

async function getAsyncStorage(): Promise<any | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('@react-native-async-storage/async-storage');
    return mod?.default ?? mod;
  } catch {
    return null;
  }
}

export async function loadBlockTypes(): Promise<BlockType[] | null> {
  const AS = await getAsyncStorage();
  if (AS) {
    try {
      const raw = await AS.getItem(KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as BlockType[];
      return Array.isArray(parsed) ? parsed : null;
    } catch (e) {
      console.warn('Failed to load block types from AsyncStorage:', e);
      return null;
    }
  }
  return memoryStore;
}

export async function saveBlockTypes(types: BlockType[]): Promise<void> {
  const AS = await getAsyncStorage();
  if (AS) {
    try {
      await AS.setItem(KEY, JSON.stringify(types));
    } catch (e) {
      console.warn('Failed to save block types to AsyncStorage:', e);
    }
  }
  memoryStore = types;
}

export async function ensureSeeded(): Promise<BlockType[]> {
  const existing = await loadBlockTypes();
  if (existing && Array.isArray(existing) && existing.length > 0) return existing;
  // Seed with defaults
  await saveBlockTypes(DEFAULT_BLOCK_TYPES);
  return DEFAULT_BLOCK_TYPES;
}
