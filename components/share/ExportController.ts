import type { ShareSizePreset, ThemeSpec } from './SharedImageRenderer';
import type { Template } from '../../types';
import { addHistory, ExportHistoryItem } from '../../utils/storage/exportHistoryStorage';
import { Alert } from 'react-native';

export function sizeToPixels(preset: ShareSizePreset): { width: number; height: number } {
  switch (preset) {
    case 'twitter_1200x630':
      return { width: 1600, height: 1200 };
    case 'story_1080x1920':
      return { width: 1200, height: 1600 };
    default:
      return { width: 1600, height: 1200 };
  }
}

export type ExportFormat = 'png' | 'jpg';

export interface ExportOptions {
  sizePreset: ShareSizePreset;
  theme: ThemeSpec;
  bullets: string[];
  showProfile: boolean;
  profileImageUri?: string;
  profileName?: string;
  format?: ExportFormat;
  jpgQuality?: number; // 0..1
}

export async function captureSharedView(
  viewRef: any,
  template: Template,
  opts: ExportOptions
): Promise<{ uri?: string; width: number; height: number; format: ExportFormat }> {
  const { width, height } = sizeToPixels(opts.sizePreset);
  const format: ExportFormat = opts.format ?? 'png';
  let uri: string | undefined = undefined;

  try {
    // dynamic require to avoid hard dep
    const viewShot = require('react-native-view-shot');
    if (viewShot && typeof viewShot.captureRef === 'function') {
      uri = await viewShot.captureRef(viewRef, {
        format,
        quality: typeof opts.jpgQuality === 'number' ? opts.jpgQuality : 0.92,
        result: 'tmpfile',
        width,
        height,
      });
    } else {
      Alert.alert('キャプチャ機能が利用できません', 'react-native-view-shot が見つかりませんでした。プレビューと履歴のみ保存します。');
    }
  } catch (_e) {
    // fallback: no capture
    Alert.alert('キャプチャに失敗', '画像のキャプチャに失敗しました。プレビューと履歴は保存されます。');
  }

  // Save history entry
  const item: ExportHistoryItem = {
    id: `exp-${Date.now()}`,
    createdAt: Date.now(),
    templateId: template.id,
    output: { width, height, format, fileUri: uri },
    content: {
      title: template.name,
      bullets: (opts.bullets || []).slice(0, 3),
      showProfile: !!opts.showProfile,
      profileImageUri: opts.profileImageUri,
      profileName: opts.profileName,
    },
    theme: opts.theme,
    sizePreset: opts.sizePreset,
    safeMargin: Math.round(Math.min(width, height) * 0.05),
  };
  await addHistory(item);

  return { uri, width, height, format };
}
