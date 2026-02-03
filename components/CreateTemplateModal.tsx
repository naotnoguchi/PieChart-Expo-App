import { 
  Text, 
  View, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView,
  Alert,
  TextInput,
  Modal,
  SafeAreaView
} from "react-native";
import { useState, useEffect } from "react";
import { Ionicons } from "@expo/vector-icons";
import { DragDropTemplateCreator } from './DragDropTemplateCreator';

interface Block {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  color: string;
  icon: string;
}

interface CreateTemplateModalProps {
  visible: boolean;
  onClose: () => void;
  onSave?: (templateName: string, blocks: Block[]) => void;
}

export function CreateTemplateModal({ visible, onClose, onSave }: CreateTemplateModalProps) {
  const [templateName, setTemplateName] = useState("");
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [showAddBlockModal, setShowAddBlockModal] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [useDragDropUI, setUseDragDropUI] = useState(true); // デフォルトはドラッグ&ドロップUI

  // 入力内容の変更を検知
  useEffect(() => {
    const hasContent = templateName.trim() !== "" || blocks.length > 0;
    setHasChanges(hasContent);
  }, [templateName, blocks]);

  // 初期状態にリセット
  const resetForm = () => {
    setTemplateName("");
    setBlocks([]);
    setHasChanges(false);
  };

  // モーダルを閉じる処理（警告付き）
  const handleClose = () => {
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

  const handleSave = () => {
    if (!templateName.trim()) {
      Alert.alert("エラー", "テンプレート名を入力してください");
      return;
    }
    if (blocks.length === 0) {
      Alert.alert("エラー", "少なくとも1つのブロックを追加してください");
      return;
    }
    
    if (onSave) {
      onSave(templateName, blocks);
    }
    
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

  const handleAddBlock = () => {
    setShowAddBlockModal(true);
  };

  const addNewBlock = (block: Omit<Block, 'id'>) => {
    const newBlock: Block = {
      ...block,
      id: Date.now().toString(),
    };
    setBlocks([...blocks, newBlock]);
    setShowAddBlockModal(false);
  };

  const removeBlock = (id: string) => {
    setBlocks(blocks.filter(block => block.id !== id));
  };

  // ドラッグ&ドロップUIを使用する場合
  if (useDragDropUI) {
    return (
      <DragDropTemplateCreator
        visible={visible}
        onClose={onClose}
        onSave={onSave}
      />
    );
  }

  // 従来のUIを使用する場合
  return (
    <Modal 
      visible={visible} 
      animationType="slide" 
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <SafeAreaView style={styles.container}>
        {/* ヘッダー */}
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.headerButton}
            onPress={handleClose}
          >
            <Ionicons name="close" size={24} color="#007AFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>テンプレート作成</Text>
          <TouchableOpacity 
            style={styles.headerButton}
            onPress={handleSave}
          >
            <Text style={styles.saveText}>保存</Text>
          </TouchableOpacity>
        </View>

        {/* UI切り替えボタン */}
        <View style={styles.modeSelector}>
          <TouchableOpacity 
            style={[styles.modeButton, !useDragDropUI && styles.activeModeButton]}
            onPress={() => setUseDragDropUI(false)}
          >
            <Ionicons name="list-outline" size={20} color={!useDragDropUI ? "white" : "#007AFF"} />
            <Text style={[styles.modeButtonText, !useDragDropUI && styles.activeModeButtonText]}>
              リスト形式
            </Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.modeButton, useDragDropUI && styles.activeModeButton]}
            onPress={() => setUseDragDropUI(true)}
          >
            <Ionicons name="pie-chart-outline" size={20} color={useDragDropUI ? "white" : "#007AFF"} />
            <Text style={[styles.modeButtonText, useDragDropUI && styles.activeModeButtonText]}>
              ドラッグ&ドロップ
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content}>
          {/* テンプレート名入力 */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>テンプレート名</Text>
            <TextInput
              style={styles.textInput}
              value={templateName}
              onChangeText={setTemplateName}
              placeholder="例: 平日のスケジュール"
              placeholderTextColor="#999"
            />
          </View>

          {/* ブロック一覧 */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>ブロック ({blocks.length})</Text>
              <TouchableOpacity 
                style={styles.addButton}
                onPress={handleAddBlock}
              >
                <Ionicons name="add" size={20} color="#007AFF" />
                <Text style={styles.addButtonText}>追加</Text>
              </TouchableOpacity>
            </View>

            {blocks.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="time-outline" size={48} color="#E0E0E0" />
                <Text style={styles.emptyText}>ブロックを追加してください</Text>
                <Text style={styles.emptySubtext}>
                  睡眠、仕事、食事などの時間帯を設定できます
                </Text>
              </View>
            ) : (
              <View style={styles.blockList}>
                {blocks.map((block) => (
                  <View key={block.id} style={styles.blockItem}>
                    <View style={styles.blockInfo}>
                      <View style={[styles.colorDot, { backgroundColor: block.color }]} />
                      <View style={styles.blockDetails}>
                        <Text style={styles.blockName}>{block.name}</Text>
                        <Text style={styles.blockTime}>
                          {block.startTime} - {block.endTime}
                        </Text>
                      </View>
                    </View>
                    <TouchableOpacity 
                      style={styles.deleteButton}
                      onPress={() => removeBlock(block.id)}
                    >
                      <Ionicons name="trash-outline" size={20} color="#FF3B30" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>

        {/* ブロック追加モーダル */}
        <AddBlockModal
          visible={showAddBlockModal}
          onClose={() => setShowAddBlockModal(false)}
          onAdd={addNewBlock}
        />
      </SafeAreaView>
    </Modal>
  );
}

// ブロック追加モーダルコンポーネント
function AddBlockModal({ 
  visible, 
  onClose, 
  onAdd 
}: { 
  visible: boolean; 
  onClose: () => void; 
  onAdd: (block: Omit<Block, 'id'>) => void; 
}) {
  const [name, setName] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [selectedColor, setSelectedColor] = useState("#007AFF");

  const colors = [
    "#007AFF", "#34C759", "#FF3B30", "#FF9500", 
    "#AF52DE", "#FF2D92", "#5AC8FA", "#FFCC00"
  ];

  const handleAdd = () => {
    if (!name.trim()) {
      Alert.alert("エラー", "ブロック名を入力してください");
      return;
    }

    onAdd({
      name: name.trim(),
      startTime,
      endTime,
      color: selectedColor,
      icon: "time-outline"
    });

    // リセット
    setName("");
    setStartTime("09:00");
    setEndTime("10:00");
    setSelectedColor("#007AFF");
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onClose}>
            <Text style={styles.cancelText}>キャンセル</Text>
          </TouchableOpacity>
          <Text style={styles.modalTitle}>ブロック追加</Text>
          <TouchableOpacity onPress={handleAdd}>
            <Text style={styles.addText}>追加</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.modalContent}>
          <View style={styles.modalSection}>
            <Text style={styles.modalSectionTitle}>ブロック名</Text>
            <TextInput
              style={styles.modalTextInput}
              value={name}
              onChangeText={setName}
              placeholder="例: 睡眠、仕事、食事"
              placeholderTextColor="#999"
            />
          </View>

          <View style={styles.modalSection}>
            <Text style={styles.modalSectionTitle}>時間設定</Text>
            <View style={styles.timeInputs}>
              <View style={styles.timeInputGroup}>
                <Text style={styles.timeLabel}>開始時刻</Text>
                <TextInput
                  style={styles.timeInput}
                  value={startTime}
                  onChangeText={setStartTime}
                  placeholder="09:00"
                />
              </View>
              <Text style={styles.timeSeparator}>〜</Text>
              <View style={styles.timeInputGroup}>
                <Text style={styles.timeLabel}>終了時刻</Text>
                <TextInput
                  style={styles.timeInput}
                  value={endTime}
                  onChangeText={setEndTime}
                  placeholder="10:00"
                />
              </View>
            </View>
          </View>

          <View style={styles.modalSection}>
            <Text style={styles.modalSectionTitle}>色選択</Text>
            <View style={styles.colorPicker}>
              {colors.map((color) => (
                <TouchableOpacity
                  key={color}
                  style={[
                    styles.colorOption,
                    { backgroundColor: color },
                    selectedColor === color && styles.selectedColor
                  ]}
                  onPress={() => setSelectedColor(color)}
                />
              ))}
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5EA",
  },
  headerButton: {
    minWidth: 60,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
  },
  saveText: {
    fontSize: 16,
    color: "#007AFF",
    fontWeight: "600",
    textAlign: "right",
  },
  content: {
    flex: 1,
  },
  section: {
    backgroundColor: "white",
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 12,
  },
  textInput: {
    borderWidth: 1,
    borderColor: "#E5E5EA",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: "#f8f9fa",
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  addButtonText: {
    color: "#007AFF",
    fontSize: 16,
    fontWeight: "500",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    color: "#666",
    marginTop: 12,
    fontWeight: "500",
  },
  emptySubtext: {
    fontSize: 14,
    color: "#999",
    marginTop: 4,
    textAlign: "center",
  },
  blockList: {
    gap: 12,
  },
  blockItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "#f8f9fa",
    borderRadius: 8,
  },
  blockInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  blockDetails: {
    flex: 1,
  },
  blockName: {
    fontSize: 16,
    fontWeight: "500",
    color: "#333",
  },
  blockTime: {
    fontSize: 14,
    color: "#666",
    marginTop: 2,
  },
  deleteButton: {
    padding: 8,
  },
  // UI切り替えスタイル
  modeSelector: {
    flexDirection: "row",
    backgroundColor: "#f8f9fa",
    borderRadius: 8,
    padding: 4,
    margin: 16,
    gap: 4,
  },
  modeButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 6,
    backgroundColor: "transparent",
  },
  activeModeButton: {
    backgroundColor: "#007AFF",
  },
  modeButtonText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#007AFF",
    marginLeft: 6,
  },
  activeModeButtonText: {
    color: "white",
  },
  // モーダルスタイル
  modalContainer: {
    flex: 1,
    backgroundColor: "#f8f9fa",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5EA",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
  },
  cancelText: {
    fontSize: 16,
    color: "#007AFF",
  },
  addText: {
    fontSize: 16,
    color: "#007AFF",
    fontWeight: "600",
  },
  modalContent: {
    flex: 1,
  },
  modalSection: {
    backgroundColor: "white",
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  modalSectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 12,
  },
  modalTextInput: {
    borderWidth: 1,
    borderColor: "#E5E5EA",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: "#f8f9fa",
  },
  timeInputs: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  timeInputGroup: {
    flex: 1,
  },
  timeLabel: {
    fontSize: 14,
    color: "#666",
    marginBottom: 8,
  },
  timeInput: {
    borderWidth: 1,
    borderColor: "#E5E5EA",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: "#f8f9fa",
    textAlign: "center",
  },
  timeSeparator: {
    fontSize: 16,
    color: "#666",
    marginTop: 20,
  },
  colorPicker: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  colorOption: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: "transparent",
  },
  selectedColor: {
    borderColor: "#333",
  },
});