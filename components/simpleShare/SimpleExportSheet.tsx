import React, { useMemo, useRef, useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import type { Template } from '../../types';
import { SimpleChartRenderer, SIMPLE_SIZE } from './SimpleChartRenderer';
import { captureSimpleView, trySaveAndShare } from './SimpleExportController';

interface SimpleExportSheetProps {
  visible: boolean;
  template: Template;
  onClose: () => void;
}

export const SimpleExportSheet: React.FC<SimpleExportSheetProps> = ({ visible, template, onClose }) => {
  const [previewBoxWidth, setPreviewBoxWidth] = useState(0);
  const offscreenRef = useRef<View>(null);

  const previewScale = useMemo(() => {
    const pad = 24; // approximate padding within preview container
    const avail = (previewBoxWidth > 0 ? previewBoxWidth : 400) - pad;
    const s = Math.min(1, avail / SIMPLE_SIZE);
    return Number.isFinite(s) && s > 0 ? s : 0.25;
  }, [previewBoxWidth]);

  const onExport = async () => {
    try {
      const res = await captureSimpleView(offscreenRef, SIMPLE_SIZE, SIMPLE_SIZE);
      if (res.uri) {
        await trySaveAndShare(res.uri);
      }
      onClose();
    } catch (e: any) {
      Alert.alert('エラー', e?.message || 'エクスポートに失敗しました');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>画像を保存/共有</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}><Text style={styles.closeText}>閉じる</Text></TouchableOpacity>
          </View>

          <View style={styles.content}>
            {/* Visible scaled preview */}
            <View style={styles.previewBox} onLayout={(e)=>{
              const w = e.nativeEvent.layout.width;
              if (w !== previewBoxWidth) setPreviewBoxWidth(w);
            }}>
              <View style={{ width: Math.round(SIMPLE_SIZE * previewScale), height: Math.round(SIMPLE_SIZE * previewScale), overflow: 'hidden' }}>
                <View style={{ width: SIMPLE_SIZE, height: SIMPLE_SIZE, transform: [{ scale: previewScale }], marginLeft: -((SIMPLE_SIZE * (1 - previewScale)) / 2), marginTop: -((SIMPLE_SIZE * (1 - previewScale)) / 2) }} pointerEvents="none">
                  <SimpleChartRenderer template={template} />
                </View>
              </View>
            </View>

            {/* Offscreen for capture */}
            <View style={{ position: 'absolute', left: -9999, top: -9999 }}>
              <View ref={offscreenRef} collapsable={false}>
                <SimpleChartRenderer template={template} />
              </View>
            </View>
          </View>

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
  content: { padding: 0, paddingBottom: 0 },
  previewBox: { alignItems: 'center', justifyContent: 'center' },
  footer: { padding: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#e5e5ea', backgroundColor: '#fff' },
  primaryBtn: { backgroundColor: '#007AFF', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});

export default SimpleExportSheet;
