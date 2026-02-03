import React, { useMemo, useRef, useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, Alert } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import type { Template } from '../../types';
import { SharedImageRenderer, ShareSizePreset, ThemeSpec } from './SharedImageRenderer';
import { captureSharedView, sizeToPixels, ExportFormat } from './ExportController';

interface ExportShareSheetProps {
  visible: boolean;
  template: Template;
  onClose: () => void;
}

const BULLET_MAX = 100;

const defaultTheme: ThemeSpec = {
  backgroundColor: '#FFFFFF',
  textColor: '#000000',
  accentColor: '#2EC4B6',
};

// 背景色のカラーパレット（必要に応じて拡張可能）
const BG_PALETTE: string[] = [
  '#FFFFFF', // white (default)
  '#F2F2F7', // system gray6-like
  '#E5E5EA', // system gray4-like
  '#FAFAF0', // warm white
  '#FFF5E6', // soft orange tint
  '#E6F7FF', // soft blue tint
  '#E8FFF2', // soft green tint
  '#FFE6F3', // soft pink tint
  '#101418', // dark (previous default)
];


export const ExportShareSheet: React.FC<ExportShareSheetProps> = ({ visible, template, onClose }) => {
  const [sizePreset, setSizePreset] = useState<ShareSizePreset>('twitter_1200x630');
  const [theme, setTheme] = useState<ThemeSpec>(defaultTheme);
  const [profileUri, setProfileUri] = useState<string>('');
  const [profileName, setProfileName] = useState<string>('');
  const [showProfile, setShowProfile] = useState<boolean>(true);
  const [bullets, setBullets] = useState<string[]>(['', '', '']);
  const [format, setFormat] = useState<ExportFormat>('png');
  const [quality, setQuality] = useState<number>(0.92);
  const [previewBoxSize, setPreviewBoxSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  const offscreenRef = useRef<View>(null);

  const { width: outW, height: outH } = useMemo(() => sizeToPixels(sizePreset), [sizePreset]);

  const previewScale = useMemo(() => {
    // Use container width only to avoid feedback loops in height-driven layouts on iOS.
    const pad = 24; // approximate padding in previewBox
    const availW = (previewBoxSize.width > 0 ? previewBoxSize.width : 408) - pad; // 408 is typical sheet width
    const s = Math.min(1, availW / outW);
    return Number.isFinite(s) && s > 0 ? s : 0.25;
  }, [outW, previewBoxSize.width]);

  const cleanBullets = useMemo(() => bullets.map(b => (b || '').slice(0, BULLET_MAX).trim()).filter(Boolean).slice(0, 3), [bullets]);

  const onExport = async () => {
    try {
      let didShare = false;
      let didSave = false;
      const res = await captureSharedView(offscreenRef, template, {
        sizePreset,
        theme,
        bullets: cleanBullets,
        showProfile,
        profileImageUri: profileUri || undefined,
        profileName: profileName || undefined,
        format,
        jpgQuality: quality,
      });

      if (res.uri) {
        // Share first; if unavailable, fallback to saving to library
        try {
          const Sharing: any = require('expo-sharing');
          if (Sharing && typeof Sharing.isAvailableAsync === 'function') {
            const available = await Sharing.isAvailableAsync();
            if (available) {
              await Sharing.shareAsync(res.uri);
              didShare = true;
            }
          }
        } catch { /* ignore */ }
        if (!didShare) {
          try {
            const MediaLibrary: any = require('expo-media-library');
            if (MediaLibrary && typeof MediaLibrary.requestPermissionsAsync === 'function') {
              const perm = await MediaLibrary.requestPermissionsAsync();
              const granted = perm?.status ? perm.status === 'granted' : !!perm?.granted;
              if (granted) {
                await MediaLibrary.saveToLibraryAsync(res.uri);
                didSave = true;
              }
            }
          } catch { /* ignore */ }
        }
      }

      onClose();
    } catch (e: any) {
      Alert.alert('エラー', e?.message || 'エクスポートに失敗しました');
    }
  };

  const setBullet = (idx: number, text: string) => {
    setBullets(prev => {
      const next = [...prev];
      next[idx] = text;
      return next;
    });
  };

  const toggleTextColor = () => {
    setTheme(prev => ({ ...prev, textColor: prev.textColor === '#000000' ? '#FFFFFF' : '#000000' }));
  };

  const toggleProfile = () => setShowProfile(v => !v);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>画像を保存/共有</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}><Text style={styles.closeText}>閉じる</Text></TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.controlsRow}>
              <Text style={styles.label}>サイズ</Text>
              <View style={styles.row}>
                <TouchableOpacity onPress={() => setSizePreset('twitter_1200x630')} style={[styles.segmentBtn, sizePreset==='twitter_1200x630' && styles.segmentBtnActive]}> 
                  <Text style={[styles.segmentText, sizePreset==='twitter_1200x630' && styles.segmentTextActive]}>1600×1200</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setSizePreset('story_1080x1920')} style={[styles.segmentBtn, sizePreset==='story_1080x1920' && styles.segmentBtnActive]}>
                  <Text style={[styles.segmentText, sizePreset==='story_1080x1920' && styles.segmentTextActive]}>1200×1600</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.controlsRow}>
              <Text style={styles.label}>背景色</Text>
              <View style={[styles.row, { flexWrap: 'wrap' }]}>
                {BG_PALETTE.map((c) => {
                  const selected = (theme.backgroundColor || '').toUpperCase() === c.toUpperCase();
                  return (
                    <TouchableOpacity
                      key={c}
                      onPress={() => setTheme(prev => ({ ...prev, backgroundColor: c }))}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 6,
                        marginRight: 8,
                        marginBottom: 8,
                        backgroundColor: c,
                        borderWidth: selected ? 2 : 1,
                        borderColor: selected ? '#007AFF' : '#c7c7cc',
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`背景色 ${c}`}
                    />
                  );
                })}
              </View>
              <TextInput value={theme.backgroundColor} onChangeText={(t)=>setTheme(prev=>({ ...prev, backgroundColor: t }))} style={styles.input} placeholder="#FFFFFF" />
              <Text style={[styles.label, { marginTop: 8 }]}>文字色</Text>
              <View style={styles.row}>
                <TouchableOpacity onPress={toggleTextColor} style={styles.segmentBtn}><Text style={styles.segmentText}>黒/白 切替</Text></TouchableOpacity>
              </View>
            </View>

            <View style={styles.controlsRow}>
              <Text style={styles.label}>プロフィール画像</Text>
              <View style={styles.row}>
                <TouchableOpacity onPress={async ()=>{ try {
                  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
                  const granted = perm?.status ? perm.status === 'granted' : !!perm?.granted;
                  if (!granted) { Alert.alert('権限が必要です', 'フォトライブラリへのアクセスを許可してください。'); return; }
                  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.9 });
                  if (res?.canceled) return;
                  const asset = res.assets && res.assets[0];
                  const uri = asset?.uri;
                  if (uri) {
                    try {
                      const dir = FileSystem.documentDirectory + 'profiles/';
                      const dirInfo = await FileSystem.getInfoAsync(dir);
                      if (!dirInfo.exists) { await FileSystem.makeDirectoryAsync(dir, { intermediates: true }); }
                      const extMatch = uri.match(/\.[a-zA-Z0-9]+$/);
                      const ext = extMatch ? extMatch[0] : '.jpg';
                      const dest = `${dir}profile-${Date.now()}${ext}`;
                      await FileSystem.copyAsync({ from: uri, to: dest });
                      setProfileUri(dest);
                    } catch (e) { Alert.alert('保存に失敗しました', '画像のコピーに失敗しました'); }
                  }
                } catch (e) { /* ignore */ } }} style={styles.segmentBtn}>
                  <Text style={styles.segmentText}>アルバムから選ぶ</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={async ()=>{ try {
                  const perm = await ImagePicker.requestCameraPermissionsAsync();
                  const granted = perm?.status ? perm.status === 'granted' : !!perm?.granted;
                  if (!granted) { Alert.alert('権限が必要です', 'カメラへのアクセスを許可してください。'); return; }
                  const res = await ImagePicker.launchCameraAsync({ quality: 0.9 });
                  if (res?.canceled) return;
                  const asset = res.assets && res.assets[0];
                  const uri = asset?.uri;
                  if (uri) {
                    try {
                      const dir = FileSystem.documentDirectory + 'profiles/';
                      const dirInfo = await FileSystem.getInfoAsync(dir);
                      if (!dirInfo.exists) { await FileSystem.makeDirectoryAsync(dir, { intermediates: true }); }
                      const extMatch = uri.match(/\.[a-zA-Z0-9]+$/);
                      const ext = extMatch ? extMatch[0] : '.jpg';
                      const dest = `${dir}profile-${Date.now()}${ext}`;
                      await FileSystem.copyAsync({ from: uri, to: dest });
                      setProfileUri(dest);
                    } catch (e) { Alert.alert('保存に失敗しました', '画像のコピーに失敗しました'); }
                  }
                } catch (e) { /* ignore */ } }} style={styles.segmentBtn}>
                  <Text style={styles.segmentText}>カメラで撮る</Text>
                </TouchableOpacity>
                {profileUri ? (
                  <TouchableOpacity onPress={()=>setProfileUri('')} style={styles.segmentBtn}>
                    <Text style={styles.segmentText}>画像をクリア</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              <View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ width: 48, height: 48, borderRadius: 24, overflow: 'hidden', backgroundColor: '#ddd', borderWidth: 1, borderColor: '#c7c7cc', marginRight: 12 }}>
                  {profileUri ? (
                    <Image source={{ uri: profileUri }} style={{ width: '100%', height: '100%' }} />
                  ) : null}
                </View>
                <TouchableOpacity onPress={toggleProfile} style={[styles.segmentBtn, showProfile && styles.segmentBtnActive]}>
                  <Text style={[styles.segmentText, showProfile && styles.segmentTextActive]}>{showProfile ? 'プロフィール表示: ON' : 'プロフィール表示: OFF'}</Text>
                </TouchableOpacity>
              </View>
              <TextInput value={profileName} onChangeText={setProfileName} style={styles.input} placeholder="プロフィール名（任意）" />
            </View>

            <View style={styles.controlsRow}>
              <Text style={styles.label}>説明（箇条書き 最大3つ・各{BULLET_MAX}文字）</Text>
              {[0,1,2].map(i => (
                <TextInput key={i} value={bullets[i]} maxLength={BULLET_MAX} onChangeText={(t)=>setBullet(i,t)} style={styles.input} placeholder={`項目 ${i+1}`} />
              ))}
            </View>

            <View style={styles.controlsRow}>
              <Text style={styles.label}>形式</Text>
              <View style={styles.row}>
                <TouchableOpacity onPress={()=>setFormat('png')} style={[styles.segmentBtn, format==='png' && styles.segmentBtnActive]}>
                  <Text style={[styles.segmentText, format==='png' && styles.segmentTextActive]}>PNG</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={()=>setFormat('jpg')} style={[styles.segmentBtn, format==='jpg' && styles.segmentBtnActive]}>
                  <Text style={[styles.segmentText, format==='jpg' && styles.segmentTextActive]}>JPEG</Text>
                </TouchableOpacity>
              </View>
            </View>


            {/* Visible scaled preview (render full-size, visually scaled) */}
            <View style={styles.previewBox} onLayout={(e)=>{
              const { width, height } = e.nativeEvent.layout;
              if (previewBoxSize.width !== width || previewBoxSize.height !== height) {
                setPreviewBoxSize({ width, height });
              }
            }}>
              <View
                style={{
                  width: Math.round(outW * previewScale),
                  height: Math.round(outH * previewScale),
                  overflow: 'hidden',
                  alignItems: 'flex-start',
                  justifyContent: 'flex-start',
                }}
              >
                <View
                  style={{
                    width: outW,
                    height: outH,
                    transform: [{ scale: previewScale }],
                    marginLeft: -((outW * (1 - previewScale)) / 2),
                    marginTop: -((outH * (1 - previewScale)) / 2),
                  }}
                  pointerEvents="none"
                >
                  <SharedImageRenderer
                    width={outW}
                    height={outH}
                    template={template}
                    bullets={cleanBullets}
                    theme={theme}
                    showProfile={showProfile}
                    profileImageUri={profileUri || undefined}
                    profileName={profileName || undefined}
                    sizePreset={sizePreset}
                  />
                </View>
              </View>
            </View>

            {/* Offscreen full-size for capture */}
            <View style={{ position: 'absolute', left: -9999, top: -9999 }}>
              <View ref={offscreenRef} collapsable={false}>
                <SharedImageRenderer
                  width={outW}
                  height={outH}
                  template={template}
                  bullets={cleanBullets}
                  theme={theme}
                  showProfile={showProfile}
                  profileImageUri={profileUri || undefined}
                  profileName={profileName || undefined}
                  sizePreset={sizePreset}
                />
              </View>
            </View>

          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity onPress={onExport} style={styles.primaryBtn}>
              <Text style={styles.primaryText}>保存/共有</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '92%', backgroundColor: '#fff', borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e5e5ea' },
  title: { fontSize: 16, fontWeight: '700', color: '#333' },
  closeBtn: { padding: 8 },
  closeText: { color: '#007AFF', fontWeight: '600' },
  content: { padding: 16, paddingBottom: 16 },
  controlsRow: { marginBottom: 16 },
  label: { fontSize: 13, color: '#333', marginBottom: 6, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 8 },
  segmentBtn: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: '#c7c7cc', marginRight: 8 },
  segmentBtnActive: { backgroundColor: '#007AFF', borderColor: '#007AFF' },
  segmentText: { color: '#333', fontWeight: '600' },
  segmentTextActive: { color: '#fff' },
  input: { borderWidth: 1, borderColor: '#c7c7cc', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 10, fontSize: 14, backgroundColor: '#fff', marginBottom: 8 },
  previewBox: { alignItems: 'center', justifyContent: 'center' },
  footer: { padding: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#e5e5ea', backgroundColor: '#fff' },
  primaryBtn: { backgroundColor: '#007AFF', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});

export default ExportShareSheet;
