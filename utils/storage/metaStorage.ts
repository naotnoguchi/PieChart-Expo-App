export interface AppMeta {
  seeded: boolean;
  firstLaunchAt: string; // ISO string
  lastLaunchAt?: string; // ISO string
}

const KEY = 'piechartapp.meta.v1';

let memoryStore: AppMeta | null = null;

async function getAsyncStorage(): Promise<any | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('@react-native-async-storage/async-storage');
    return mod?.default ?? mod;
  } catch (_e) {
    return null;
  }
}

export async function loadMeta(): Promise<AppMeta | null> {
  const AS = await getAsyncStorage();
  if (AS) {
    try {
      const raw = await AS.getItem(KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AppMeta;
      const ok = parsed && typeof parsed === 'object' && typeof parsed.seeded === 'boolean' && typeof parsed.firstLaunchAt === 'string';
      return ok ? parsed : null;
    } catch (e) {
      console.warn('Failed to load meta from AsyncStorage:', e);
      return null;
    }
  }
  return memoryStore;
}

export async function saveMeta(meta: AppMeta): Promise<void> {
  const AS = await getAsyncStorage();
  if (AS) {
    try {
      await AS.setItem(KEY, JSON.stringify(meta));
    } catch (e) {
      console.warn('Failed to save meta to AsyncStorage:', e);
    }
  }
  memoryStore = meta;
}

export async function getOrCreateMeta(): Promise<AppMeta> {
  const existing = await loadMeta();
  const nowIso = new Date().toISOString();
  if (existing) {
    const next: AppMeta = { ...existing, lastLaunchAt: nowIso };
    await saveMeta(next);
    return next;
  }
  const meta: AppMeta = {
    seeded: false,
    firstLaunchAt: nowIso,
    lastLaunchAt: nowIso,
  };
  await saveMeta(meta);
  return meta;
}
