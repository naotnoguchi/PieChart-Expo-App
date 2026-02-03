import { Alert } from 'react-native';

export type SimpleExportFormat = 'png';

export interface SimpleExportResult {
  uri?: string;
  width: number;
  height: number;
  format: SimpleExportFormat;
}

export async function captureSimpleView(ref: any, width: number, height: number): Promise<SimpleExportResult> {
  let uri: string | undefined;
  const format: SimpleExportFormat = 'png';
  try {
    // dynamic require to avoid hard dependency
    const viewShot = require('react-native-view-shot');
    if (viewShot && typeof viewShot.captureRef === 'function') {
      uri = await viewShot.captureRef(ref, {
        format,
        quality: 1,
        result: 'tmpfile',
        width,
        height,
      });
    } else {
      Alert.alert('キャプチャ機能が利用できません', 'react-native-view-shot が見つかりませんでした。プレビューのみ表示します。');
    }
  } catch (e) {
    Alert.alert('キャプチャに失敗', '画像のキャプチャに失敗しました。');
  }
  return { uri, width, height, format };
}

export async function trySaveAndShare(uri?: string) {
  if (!uri) return;
  // Share first. If sharing is unavailable, fallback to saving to library.
  try {
    const Sharing: any = require('expo-sharing');
    let shared = false;
    if (Sharing && typeof Sharing.isAvailableAsync === 'function') {
      const available = await Sharing.isAvailableAsync();
      if (available) {
        await Sharing.shareAsync(uri);
        shared = true;
      }
    }
    if (!shared) {
      try {
        const MediaLibrary: any = require('expo-media-library');
        if (MediaLibrary && typeof MediaLibrary.requestPermissionsAsync === 'function') {
          const perm = await MediaLibrary.requestPermissionsAsync();
          const granted = perm?.status ? perm.status === 'granted' : !!perm?.granted;
          if (granted) {
            await MediaLibrary.saveToLibraryAsync(uri);
          }
        }
      } catch {
        // ignore fallback errors
      }
    }
  } catch {
    // ignore
  }
}
