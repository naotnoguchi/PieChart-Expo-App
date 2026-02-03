import { Text, View, StyleSheet, TouchableOpacity, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCurrentTemplate, useCurrentBlock, useIsLoading } from "../context/AppContext";
import { getCurrentTimeString } from "../data/sampleData";
import { PieChart } from "../components/PieChart";

export default function Index() {
  const currentTemplate = useCurrentTemplate();
  const currentBlock = useCurrentBlock();
  const isLoading = useIsLoading();

  const handleCreateTemplate = () => {
    router.push("/create-template");
  };

  return (
    <View style={styles.container}>
      {/* ヘッダー */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>今日のスケジュール</Text>
        <TouchableOpacity 
          style={styles.createButton}
          onPress={handleCreateTemplate}
        >
          <Ionicons name="add" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      {/* 円グラフ表示エリア */}
      <View style={styles.chartContainer}>
        {isLoading ? (
          <View style={styles.chartPlaceholder}>
            <Ionicons name="hourglass" size={120} color="#E0E0E0" />
            <Text style={styles.chartText}>読み込み中...</Text>
          </View>
        ) : (
          <PieChart 
            template={currentTemplate} 
            size={280} 
            showCurrentTime={true} 
          />
        )}
      </View>

      {/* 現在の時刻・ブロック情報 */}
      <View style={styles.currentInfo}>
        <Text style={styles.currentTime}>
          {getCurrentTimeString()}
        </Text>
        <View style={styles.blockInfo}>
          {currentBlock ? (
            <>
              <View style={styles.blockIndicator}>
                <View style={[styles.blockColorDot, { backgroundColor: currentBlock.color }]} />
                <Ionicons name={currentBlock.icon as any} size={20} color={currentBlock.color} />
              </View>
              <Text style={styles.currentBlockName}>現在のブロック: {currentBlock.name}</Text>
              <Text style={styles.currentBlockTime}>
                {currentBlock.startTime} - {currentBlock.endTime}
              </Text>
            </>
          ) : (
            <Text style={styles.currentBlock}>
              {currentTemplate ? "現在のブロック: 未設定" : "テンプレートが設定されていません"}
            </Text>
          )}
        </View>
      </View>

      {/* アクションボタン */}
      <View style={styles.actionButtons}>
        <TouchableOpacity 
          style={[styles.actionButton, styles.startButton]}
          onPress={() => Alert.alert("開始", "ブロック開始機能（実装予定）")}
        >
          <Ionicons name="play" size={20} color="white" />
          <Text style={styles.actionButtonText}>開始</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.actionButton, styles.stopButton]}
          onPress={() => Alert.alert("終了", "ブロック終了機能（実装予定）")}
        >
          <Ionicons name="stop" size={20} color="white" />
          <Text style={styles.actionButtonText}>終了</Text>
        </TouchableOpacity>
      </View>
    </View>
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
    paddingTop: 60,
    paddingBottom: 20,
    backgroundColor: "white",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
  },
  createButton: {
    padding: 8,
  },
  chartContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  chartPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
  },
  chartText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#666",
    marginTop: 16,
  },
  chartSubtext: {
    fontSize: 14,
    color: "#999",
    marginTop: 8,
  },
  currentInfo: {
    backgroundColor: "white",
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 20,
    borderRadius: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  currentTime: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#007AFF",
    marginBottom: 8,
  },
  currentBlock: {
    fontSize: 16,
    color: "#666",
  },
  blockInfo: {
    alignItems: "center",
    gap: 8,
  },
  blockIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  blockColorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  currentBlockName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  currentBlockTime: {
    fontSize: 14,
    color: "#666",
  },
  actionButtons: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  startButton: {
    backgroundColor: "#34C759",
  },
  stopButton: {
    backgroundColor: "#FF3B30",
  },
  actionButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
});
