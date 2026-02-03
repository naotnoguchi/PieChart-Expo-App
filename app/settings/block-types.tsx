import React, { useMemo, useState, useLayoutEffect } from 'react';
import { Alert, FlatList, Modal, Pressable, SafeAreaView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useBlockTypes } from '../../context/BlockTypesContext';
import type { BlockType, Template } from '../../types';
import { useApp } from '../../context/AppContext';

const COLOR_PALETTE: string[] = [
  '#FF3B30', '#FF9500', '#FFCC00', '#34C759', '#007AFF', '#5856D6', '#AF52DE', '#FF2D92',
  '#5AC8FA', '#FFD60A', '#BF5AF2', '#64D2FF', '#30D158', '#FF9F0A', '#A2845E', '#8E8E93',
  '#7D7AFF', '#6B8E23', '#2E8B57', '#20B2AA', '#FF7F50', '#DC143C', '#00CED1', '#1E90FF'
];

export default function BlockTypesManager() {
  const navigation = useNavigation<any>();
  const { blockTypes, addType, updateType, deleteType } = useBlockTypes();
  const { state, updateTemplate } = useApp();

  // Add/Edit modal state
  const [editing, setEditing] = useState<BlockType | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  const usedColors = useMemo(() => new Set(blockTypes.map(t => t.color.toLowerCase())), [blockTypes]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'ブロックタイプ管理',
      headerTitleAlign: 'center',
      headerRight: () => (
        <TouchableOpacity
          onPress={() => {
            setEditing(null);
            setName('');
            setColor(null);
            setVisible(true);
          }}
          style={{ paddingHorizontal: 6, paddingVertical: 6 }}
          accessibilityLabel="タイプを追加"
        >
          <Ionicons name="add" size={24} color="#007AFF" />
        </TouchableOpacity>
      ),
    });
  }, [navigation]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setColor(null);
    setVisible(true);
  };

  const openEdit = (t: BlockType) => {
    setEditing(t);
    setName(t.name);
    setColor(t.color);
    setVisible(true);
  };

  const closeModal = () => {
    setVisible(false);
    setEditing(null);
    setName('');
    setColor(null);
  };

  const selectableColors = useMemo(() => {
    if (editing) {
      // allow current color
      return COLOR_PALETTE.filter(c => c.toLowerCase() === editing.color.toLowerCase() || !usedColors.has(c.toLowerCase()));
    }
    return COLOR_PALETTE.filter(c => !usedColors.has(c.toLowerCase()));
  }, [usedColors, editing]);

  const onSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert('エラー', '名前を入力してください');
      return;
    }
    if (!color) {
      Alert.alert('エラー', '色を選択してください');
      return;
    }
    try {
      if (editing) {
        const prevColor = editing.color;
        await updateType(editing.id, { name: trimmed, color });
        // プロパゲート: テンプレート内の色を更新（変更した場合）
        if (prevColor.toLowerCase() !== color.toLowerCase()) {
          state.templates.forEach((tpl) => {
            const changed = tpl.blocks.some(b => b.color.toLowerCase() === prevColor.toLowerCase());
            if (!changed) return;
            const updatedBlocks = tpl.blocks.map(b => (b.color.toLowerCase() === prevColor.toLowerCase() ? { ...b, color, name: trimmed } : b));
            const updated: Template = { ...tpl, blocks: updatedBlocks, updatedAt: new Date().toISOString() };
            updateTemplate(updated);
          });
        } else {
          // 名前のみ変更のときもブロック名同期
          state.templates.forEach((tpl) => {
            const changed = tpl.blocks.some(b => b.color.toLowerCase() === color.toLowerCase());
            if (!changed) return;
            const updatedBlocks = tpl.blocks.map(b => (b.color.toLowerCase() === color.toLowerCase() ? { ...b, name: trimmed } : b));
            const updated: Template = { ...tpl, blocks: updatedBlocks, updatedAt: new Date().toISOString() };
            updateTemplate(updated);
          });
        }
      } else {
        await addType({ name: trimmed, color, icon: 'pricetag-outline' });
      }
      closeModal();
    } catch (e: any) {
      Alert.alert('エラー', e?.message ?? '保存に失敗しました');
    }
  };

  const onDelete = (t: BlockType) => {
    // 使用状況チェック（色で一致）
    let usageCount = 0;
    let affectedTemplates = 0;
    state.templates.forEach((tpl) => {
      const matched = tpl.blocks.filter(b => b.color.toLowerCase() === t.color.toLowerCase());
      if (matched.length > 0) {
        usageCount += matched.length;
        affectedTemplates += 1;
      }
    });

    const message = usageCount > 0
      ? `このタイプはテンプレートで ${affectedTemplates} 件、合計 ${usageCount} ブロックに使用されています。削除するとこれらのブロックはテンプレートから削除されます。よろしいですか？`
      : 'このタイプを削除しますか？';

    Alert.alert('タイプを削除', message, [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '削除', style: 'destructive', onPress: async () => {
          const deleted = await deleteType(t.id);
          if (deleted) {
            if (usageCount > 0) {
              state.templates.forEach((tpl) => {
                const filteredBlocks = tpl.blocks.filter(b => b.color.toLowerCase() !== deleted.color.toLowerCase());
                if (filteredBlocks.length !== tpl.blocks.length) {
                  const updated: Template = { ...tpl, blocks: filteredBlocks, updatedAt: new Date().toISOString() };
                  updateTemplate(updated);
                }
              });
            }
          }
        }
      }
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>

      <FlatList
        data={blockTypes}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.itemRow}>
            <View style={styles.itemLeft}>
              <View style={[styles.colorDot, { backgroundColor: item.color }]} />
              <Text style={styles.itemName}>{item.name}</Text>
              {item.isDefault && (
                <Text style={styles.defaultBadge}>プリセット</Text>
              )}
            </View>
            <View style={styles.itemActions}>
              <TouchableOpacity onPress={() => openEdit(item)} style={styles.iconBtn}>
                <Ionicons name="pencil" size={18} color="#333" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => onDelete(item)} style={styles.iconBtn}>
                <Ionicons name="trash-outline" size={18} color="#FF3B30" />
              </TouchableOpacity>
            </View>
          </View>
        )}
      />

      <Modal visible={visible} transparent animationType="fade" onRequestClose={closeModal}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBody}>
            <Text style={styles.modalTitle}>{editing ? 'タイプを編集' : 'タイプを追加'}</Text>
            <TextInput
              style={styles.input}
              placeholder="タイプ名"
              placeholderTextColor="#999"
              value={name}
              onChangeText={setName}
            />
            <Text style={styles.sectionTitle}>色を選択</Text>
            {selectableColors.length === 0 ? (
              <Text style={styles.paletteEmpty}>使用可能な色がありません</Text>
            ) : (
              <View style={styles.palette}>
                {selectableColors.map(c => (
                  <Pressable key={c} onPress={() => setColor(c)} style={[styles.colorItem, { backgroundColor: c }, color === c && styles.colorSelected]} />
                ))}
              </View>
            )}
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={closeModal} style={[styles.btn, styles.btnSecondary]}>
                <Text style={styles.btnSecondaryText}>キャンセル</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onSave} disabled={!name.trim() || !color} style={[styles.btn, styles.btnPrimary, (!name.trim() || !color) && styles.btnDisabled]}>
                <Text style={styles.btnPrimaryText}>{editing ? '保存' : '追加'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e5ea'
  },
  backText: { color: '#007AFF', fontSize: 16 },
  title: { fontSize: 18, fontWeight: '600', color: '#333' },
  listContent: { padding: 12 },
  itemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', borderRadius: 10, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#e5e5ea' },
  itemLeft: { flexDirection: 'row', alignItems: 'center' },
  colorDot: { width: 14, height: 14, borderRadius: 7, marginRight: 10 },
  itemName: { fontSize: 16, color: '#333', fontWeight: '600' },
  defaultBadge: { marginLeft: 8, fontSize: 12, color: '#666', backgroundColor: '#f2f2f7', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  itemActions: { flexDirection: 'row' },
  iconBtn: { padding: 8 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modalBody: { width: '100%', maxWidth: 420, backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e5e5ea' },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#333', marginBottom: 10, textAlign: 'center' },
  input: { borderWidth: 1, borderColor: '#e5e5ea', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, backgroundColor: '#f8f9fa' },
  sectionTitle: { marginTop: 12, marginBottom: 8, fontSize: 14, fontWeight: '600', color: '#333' },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  paletteEmpty: { fontSize: 13, color: '#999', textAlign: 'center', marginVertical: 8 },
  colorItem: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
  colorSelected: { borderColor: '#333' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 16 },
  btn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8 },
  btnSecondary: { backgroundColor: '#f2f2f7' },
  btnSecondaryText: { color: '#333', fontWeight: '600' },
  btnPrimary: { backgroundColor: '#007AFF' },
  btnDisabled: { backgroundColor: '#b3d7ff' },
  btnPrimaryText: { color: '#fff', fontWeight: '700' },
});
