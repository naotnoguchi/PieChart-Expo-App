import React, { useMemo, useState, useLayoutEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useApp, useTemplates } from '../context/AppContext';
import { indexToLetters, letterColorForIndex } from '../utils/templateLetters';
import { Template, Block } from '../types';
import { DragDropTemplateCreator } from '../components/DragDropTemplateCreator';
import { SimpleExportSheet } from '../components/simpleShare/SimpleExportSheet';
import { ReflectToCalendarModal } from '../components/ReflectToCalendarModal';
import { PieChart } from '../components/PieChart';


export default function TemplatesScreen() {
  const templates = useTemplates();
  const { addTemplate, updateTemplate, deleteTemplate, moveTemplateUp, moveTemplateDown } = useApp();
  const [creatorVisible, setCreatorVisible] = useState(false);
  const [editing, setEditing] = useState<Template | null>(null);
  const [shareVisible, setShareVisible] = useState(false);
  const [shareTarget, setShareTarget] = useState<Template | null>(null);
  const [actionMenuVisible, setActionMenuVisible] = useState(false);
  const [actionMenuTarget, setActionMenuTarget] = useState<Template | null>(null);
  const [reflectVisible, setReflectVisible] = useState(false);
  const [reflectTarget, setReflectTarget] = useState<Template | null>(null);
  const [reorderMode, setReorderMode] = useState(false);

  const data = useMemo(() => templates, [templates]);

  const navigation = useNavigation<any>();
  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: 'テンプレート',
      headerTitleAlign: 'center',
      headerRight: () => (
        <TouchableOpacity
          style={styles.headerIconBtn}
          onPress={() => setReorderMode(prev => !prev)}
          accessibilityRole="button"
          accessibilityLabel={reorderMode ? '並べ替えを完了' : '並べ替えモードに切り替え'}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name={reorderMode ? 'checkmark' : 'swap-vertical-outline'} size={22} color="#007AFF" />
        </TouchableOpacity>
      ),
      headerRightContainerStyle: { paddingRight: 16 },
      headerLeftContainerStyle: { paddingLeft: 16 },
    });
  }, [navigation, reorderMode]);

  const handleNew = () => {
    setEditing(null);
    setCreatorVisible(true);
  };

  const handleEdit = (tpl: Template) => {
    setEditing(tpl);
    setCreatorVisible(true);
  };

  const handleDelete = (tpl: Template) => {
    Alert.alert('テンプレートを削除', `「${tpl.name}」を削除しますか？`, [
      { text: 'キャンセル', style: 'cancel' },
      { text: '削除', style: 'destructive', onPress: () => deleteTemplate(tpl.id) },
    ]);
  };

  const handleSave = (templateName: string, blocks: Block[]) => {
    const now = new Date().toISOString();
    if (editing) {
      const updated: Template = {
        ...editing,
        name: templateName,
        blocks,
        updatedAt: now,
      };
      updateTemplate(updated);
    } else {
      const created: Template = {
        id: `tpl-${Date.now()}`,
        name: templateName,
        blocks,
        createdAt: now,
        updatedAt: now,
      };
      addTemplate(created);
    }
  };

  return (
    <SafeAreaView style={styles.container}>


      <FlatList
        data={data}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item, index }) => {
          const letter = indexToLetters(index);
          const canUp = index > 0;
          const canDown = index < data.length - 1;
          const pastelColor = letterColorForIndex(index);
          return (
            <View style={styles.card}>
              <View style={styles.cardRow}>
                <View style={[styles.cardLeftCol, { backgroundColor: pastelColor }]}>
                  <Text style={styles.letterText}>{letter}</Text>
                </View>
                <View style={styles.cardRightCol}>
                  <View style={styles.cardRightMainCol}>
                    <Text style={[styles.cardTitle, styles.cardTitleCentered]} numberOfLines={1} ellipsizeMode="tail">{item.name}</Text>
                    <View style={styles.chartPreview}>
                      <PieChart template={item} size={120} variant="pie" showCurrentTime={false} showBlockLabels labelPositionRatio={0.75} />
                    </View>
                  </View>
                </View>
                <View style={styles.cardRightActionCol}>
                  {!reorderMode ? (
                    <TouchableOpacity
                      style={styles.menuBtnCentered}
                      onPress={() => { setActionMenuTarget(item); setActionMenuVisible(true); }}
                      accessibilityRole="button"
                      accessibilityLabel="アクション"
                    >
                      <Ionicons name="ellipsis-horizontal" size={22} color="#333" />
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.reorderStack}>
                      <TouchableOpacity
                        style={[styles.iconBtnStacked, styles.iconCircle, !canUp && styles.iconBtnDisabled]}
                        onPress={() => canUp && moveTemplateUp(item.id)}
                        disabled={!canUp}
                        accessibilityRole="button"
                        accessibilityLabel="上に移動"
                      >
                        <Ionicons name="chevron-up-outline" size={20} color={canUp ? '#333' : '#ccc'} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.iconBtnStacked, styles.iconCircle, !canDown && styles.iconBtnDisabled]}
                        onPress={() => canDown && moveTemplateDown(item.id)}
                        disabled={!canDown}
                        accessibilityRole="button"
                        accessibilityLabel="下に移動"
                      >
                        <Ionicons name="chevron-down-outline" size={20} color={canDown ? '#333' : '#ccc'} />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>テンプレートがありません。右下の「＋」ボタンから追加してください。</Text>}
      />

      {!reorderMode && (
        <TouchableOpacity style={styles.fab} onPress={handleNew} accessibilityRole="button" accessibilityLabel="新規作成">
          <Ionicons name="add" size={28} color="#fff" />
        </TouchableOpacity>
      )}

      <DragDropTemplateCreator
        visible={creatorVisible}
        onClose={() => setCreatorVisible(false)}
        onSave={(name, blocks) => {
          handleSave(name, blocks);
        }}
        initialName={editing?.name}
        initialBlocks={editing?.blocks}
      />

      {shareTarget && (
        <SimpleExportSheet
          visible={shareVisible}
          template={shareTarget}
          onClose={() => { setShareVisible(false); setShareTarget(null); }}
        />
      )}

      <Modal
        visible={actionMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setActionMenuVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setActionMenuVisible(false)} />
          <View style={styles.sheet}>
            <TouchableOpacity
              style={styles.sheetItem}
              onPress={() => {
                const t = actionMenuTarget; setActionMenuVisible(false); if (t) handleEdit(t);
              }}
              accessibilityRole="button"
              accessibilityLabel="編集"
            >
              <Ionicons name="create-outline" size={18} color="#007AFF" />
              <Text style={styles.sheetItemText}>編集</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sheetItem}
              onPress={() => {
                const t = actionMenuTarget; setActionMenuVisible(false); if (t) { setShareTarget(t); setShareVisible(true); }
              }}
              accessibilityRole="button"
              accessibilityLabel="共有"
            >
              <Ionicons name="share-outline" size={18} color="#5856D6" />
              <Text style={styles.sheetItemText}>共有</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sheetItem}
              onPress={() => {
                const t = actionMenuTarget; setActionMenuVisible(false); if (t) handleDelete(t);
              }}
              accessibilityRole="button"
              accessibilityLabel="削除"
            >
              <Ionicons name="trash-outline" size={18} color="#FF3B30" />
              <Text style={[styles.sheetItemText, styles.sheetItemDanger]}>削除</Text>
            </TouchableOpacity>

            <View style={styles.sheetDivider} />

            <TouchableOpacity
              style={styles.sheetItem}
              onPress={() => {
                const t = actionMenuTarget; setActionMenuVisible(false); if (t) { setReflectTarget(t); setReflectVisible(true); }
              }}
              accessibilityRole="button"
              accessibilityLabel="カレンダーに反映"
            >
              <Ionicons name="calendar-outline" size={18} color="#0B62D6" />
              <Text style={styles.sheetItemText}>カレンダーに反映</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sheetItem}
              onPress={() => setActionMenuVisible(false)}
              accessibilityRole="button"
              accessibilityLabel="キャンセル"
            >
              <Text style={styles.sheetItemText}>キャンセル</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <ReflectToCalendarModal
        visible={reflectVisible}
        template={reflectTarget}
        onClose={() => { setReflectVisible(false); setReflectTarget(null); }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  title: { fontSize: 18, fontWeight: '700', color: '#333' },
  addBtn: { flexDirection: 'row', backgroundColor: '#007AFF', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, alignItems: 'center', gap: 6 },
  addText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  headerIconBtn: { paddingHorizontal: 6, paddingVertical: 6 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  listContent: { padding: 16, paddingBottom: 120 },
  card: { backgroundColor: 'white', borderRadius: 12, padding: 0, marginBottom: 12, borderWidth: 1, borderColor: '#e5e5ea', overflow: 'hidden' },
  cardRow: { flexDirection: 'row', alignItems: 'stretch' },
  cardLeftCol: { width: 40, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  cardRightCol: { flex: 3, padding: 12 },
  cardRightRow: { flexDirection: 'row', alignItems: 'stretch' },
  cardRightMainCol: { flex: 1, alignItems: 'center' },
  cardRightActionCol: { width: 40, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', backgroundColor: '#F2F2F7' },
  cardTitleCentered: { textAlign: 'center', marginBottom: 8 },
  menuBtnCentered: { padding: 6 },
  reorderStack: { alignItems: 'center', justifyContent: 'center' },
  iconBtnStacked: { padding: 6, marginVertical: 4 },
  iconCircle: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: '#d1d1d6', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#333' },
  cardTitleFlex: { flex: 1, marginRight: 8 },
  cardActions: { flexDirection: 'row' },
  letterBadge: { backgroundColor: '#EFEFF4', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, marginRight: 8 },
  letterBadgeText: { fontSize: 12, fontWeight: '700', color: '#555' },
  letterBadgeLarge: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#EFEFF4', alignItems: 'center', justifyContent: 'center' },
  letterBadgeLargeText: { fontSize: 18, fontWeight: '700', color: '#555' },
  letterText: { fontSize: 16, fontWeight: '700', color: '#333', textAlign: 'center' },
  iconBtnDisabled: { opacity: 0.5 },
  iconBtn: { padding: 6, marginLeft: 6 },
  chartPreview: { marginTop: 8, alignSelf: 'center' },
  cardMeta: { marginTop: 6, color: '#666', fontSize: 12 },
  empty: { textAlign: 'center', marginTop: 40, color: '#999' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fff', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  sheetItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  sheetItemText: { fontSize: 16, color: '#333', marginLeft: 8 },
  sheetItemDanger: { color: '#FF3B30' },
  sheetDivider: { height: 1, backgroundColor: '#e5e5ea', marginVertical: 4 },
});
