// Export history item definition for saving past exports
export type ShareSizePreset = 'twitter_1200x630' | 'story_1080x1920';

export interface ThemeSpec {
  backgroundColor: string;
  textColor: string;
  accentColor?: string;
}

export interface ExportHistoryItem {
  id: string;
  createdAt: number; // epoch ms
  templateId: string;
  output: { width: number; height: number; format: 'png' | 'jpg'; fileUri?: string };
  content: {
    title: string; // snapshot of template name at export time
    bullets: string[]; // up to 3 bullet items
    showProfile: boolean;
    profileImageUri?: string;
    profileName?: string;
  };
  theme: ThemeSpec;
  sizePreset: ShareSizePreset;
  safeMargin: number;
}

const KEY = 'piechartapp.exportHistory.v1';

let memoryStore: ExportHistoryItem[] = [];
let ASLogged = false;

async function getAsyncStorage(): Promise<any | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('@react-native-async-storage/async-storage');
    return mod?.default ?? mod;
  } catch (_e) {
    return null;
  }
}

export async function listHistory(): Promise<ExportHistoryItem[]> {
  const AS = await getAsyncStorage();
  if (__DEV__ && !ASLogged) {
    console.debug('[exportHistory] AsyncStorage available:', !!AS);
    ASLogged = true;
  }
  if (AS) {
    try {
      const raw = await AS.getItem(KEY);
      if (!raw) return memoryStore;
      const parsed = JSON.parse(raw) as ExportHistoryItem[];
      if (Array.isArray(parsed)) {
        memoryStore = parsed;
      }
    } catch (e) {
      console.warn('[exportHistory] load failed:', e);
    }
  }
  return memoryStore;
}

export async function addHistory(item: ExportHistoryItem): Promise<void> {
  const AS = await getAsyncStorage();
  memoryStore = [item, ...memoryStore];
  if (AS) {
    try {
      await AS.setItem(KEY, JSON.stringify(memoryStore));
    } catch (e) {
      console.warn('[exportHistory] save failed:', e);
    }
  }
}

export async function clearHistory(): Promise<void> {
  const AS = await getAsyncStorage();
  memoryStore = [];
  if (AS) {
    try { await AS.removeItem(KEY); } catch {}
  }
}
