import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert, SafeAreaView, Modal } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { DEFAULT_BLOCK_TYPES, Block, BlockType } from '../types';
import { PresetBlockPanel } from './PresetBlockPanel';
import { DroppablePieChart } from './DroppablePieChart';
import { TimeSlot, createBlockFromTimeSlot } from '../utils/timeSlotCalculator';

interface DragDropTemplateCreatorProps {
  visible: boolean;
  onClose: () => void;
  onSave: (templateName: string, blocks: Block[]) => void;
}

export function DragDropTemplateCreator({ 
  visible, 
  onClose, 
  onSave 
}: DragDropTemplateCreatorProps) {
  const [templateName, setTemplateName] = useState('');
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [draggedBlockType, setDraggedBlockType] = useState<BlockType | null>(null);

  // フォームをリセット
  const resetForm = () => {
    setTemplateName('');
    setBlocks([]);
    setDraggedBlockType(null);
  };

  // モーダルを閉じる処理
  const handleClose = () => {
    const hasChanges = templateName.trim() !== '' || blocks.length > 0;
    
    if (hasChanges) {
      Alert.alert(
        "入力内容が失われます",
        "入力した内容が保存されずに失われますが、よろしいですか？",
        [
          {
            text: "キャンセル",
            style: "cancel"
          },
          {
            text: "閉じる",
            style: "destructive",
            onPress: () => {
              resetForm();
              onClose();
            }
          }
        ]
      );
    } else {
      resetForm();
      onClose();
    }
  };

  // テンプレートを保存
  const handleSave = () => {
    if (!templateName.trim()) {
      Alert.alert("エラー", "テンプレート名を入力してください");
      return;
    }
    if (blocks.length === 0) {
      Alert.alert("エラー", "少なくとも1つのブロックを追加してください");
      return;
    }
    
    onSave(templateName.trim(), blocks);
    
    Alert.alert(
      "保存完了", 
      `テンプレート「${templateName}」を保存しました`,
      [{ 
        text: "OK", 
        onPress: () => {
          resetForm();
          onClose();
        }
      }]
    );
  };

  // ブロックをドロップした時の処理
  const handleDrop = (timeSlot: TimeSlot, blockType: BlockType) => {
    // 時間が重複するブロックがないかチェック
    const newBlock = createBlockFromTimeSlot(timeSlot, blockType);
    const hasOverlap = blocks.some(existingBlock => {
      return isTimeOverlap(existingBlock.startTime, existingBlock.endTime, newBlock.startTime, newBlock.endTime);
    });

    if (hasOverlap) {
      Alert.alert(
        "時間が重複しています",
        "既存のブロックと時間が重複しています。重複するブロックを削除してから追加しますか？",
        [
          {
            text: "キャンセル",
            style: "cancel"
          },
          {
            text: "削除して追加",
            onPress: () => {
              // 重複するブロックを削除
              const filteredBlocks = blocks.filter(existingBlock => {
                return !isTimeOverlap(existingBlock.startTime, existingBlock.endTime, newBlock.startTime, newBlock.endTime);
              });
              setBlocks([...filteredBlocks, newBlock]);
            }
          }
        ]
      );
    } else {
      setBlocks(prev => [...prev, newBlock]);
    }
  };

  // ブロックを削除
  const handleDeleteBlock = (blockId: string) => {
    Alert.alert(
      "ブロックを削除",
      "このブロックを削除しますか？",
      [
        {
          text: "キャンセル",
          style: "cancel"
        },
        {
          text: "削除",
          style: "destructive",
          onPress: () => {
            setBlocks(prev => prev.filter(block => block.id !== blockId));
          }
        }
      ]
    );
  };

  // 時間重複チェック関数
  const isTimeOverlap = (start1: string, end1: string, start2: string, end2: string): boolean => {
    const parseTime = (time: string) => {
      const [hours, minutes] = time.split(':').map(Number);
      return hours * 60 + minutes;
    };

    const start1Min = parseTime(start1);
    const end1Min = parseTime(end1);
    const start2Min = parseTime(start2);
    const end2Min = parseTime(end2);

    // 日またぎの処理
    const adjustedEnd1 = end1Min <= start1Min ? end1Min + 24 * 60 : end1Min;
    const adjustedEnd2 = end2Min <= start2Min ? end2Min + 24 * 60 : end2Min;

    return start1Min < adjustedEnd2 && start2Min < adjustedEnd1;
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
      <SafeAreaView style={styles.container}>
        <GestureHandlerRootView style={styles.gestureContainer}>
          {/* ヘッダー */}
          <View style={styles.header}>
            <TouchableOpacity onPress={handleClose}>
              <Text style={styles.cancelText}>キャンセル</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>テンプレート作成</Text>
            <TouchableOpacity onPress={handleSave}>
              <Text style={styles.saveText}>保存</Text>
            </TouchableOpacity>
          </View>

          {/* テンプレート名入力 */}
          <View style={styles.nameSection}>
            <TextInput
              style={styles.nameInput}
              value={templateName}
              onChangeText={setTemplateName}
              placeholder="テンプレート名を入力"
              placeholderTextColor="#999"
            />
          </View>

          {/* メインコンテンツ */}
          <View style={styles.content}>
            {/* 左側: プリセットブロック一覧 */}
            <PresetBlockPanel
              blockTypes={DEFAULT_BLOCK_TYPES}
              onDragStart={setDraggedBlockType}
            />
            
            {/* 右側: ドロップ可能な円グラフ */}
            <DroppablePieChart
              blocks={blocks}
              onDrop={handleDrop}
              draggedBlockType={draggedBlockType}
              templateName={templateName || 'プレビュー'}
            />
          </View>

          {/* 追加されたブロック一覧 */}
          <View style={styles.blocksList}>
            <Text style={styles.blocksListTitle}>追加されたブロック ({blocks.length})</Text>
            {blocks.length === 0 ? (
              <Text style={styles.emptyText}>ブロックをドラッグして円グラフにドロップしてください</Text>
            ) : (
              <View style={styles.blocksContainer}>
                {blocks.map((block) => (
                  <TouchableOpacity 
                    key={block.id}
                    style={styles.blockItem}
                    onPress={() => handleDeleteBlock(block.id)}
                  >
                    <View style={[styles.blockColor, { backgroundColor: block.color }]} />
                    <Text style={styles.blockItemName}>{block.name}</Text>
                    <Text style={styles.blockItemTime}>{block.startTime} - {block.endTime}</Text>
                    <Text style={styles.deleteHint}>タップで削除</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </GestureHandlerRootView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  gestureContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5ea',
  },
  cancelText: {
    fontSize: 17,
    color: '#007AFF',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  saveText: {
    fontSize: 17,
    color: '#007AFF',
    fontWeight: '600',
  },
  nameSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5ea',
  },
  nameInput: {
    fontSize: 16,
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e5ea',
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    padding: 20,
  },
  blocksList: {
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#e5e5ea',
    padding: 20,
    maxHeight: 150,
  },
  blocksListTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    color: '#333',
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  blocksContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  blockItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e5e5ea',
  },
  blockColor: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  blockItemName: {
    fontSize: 12,
    fontWeight: '500',
    marginRight: 8,
    color: '#333',
  },
  blockItemTime: {
    fontSize: 10,
    color: '#666',
    marginRight: 8,
  },
  deleteHint: {
    fontSize: 9,
    color: '#999',
    fontStyle: 'italic',
  },
});