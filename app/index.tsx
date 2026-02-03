import { Text, View, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useState, useCallback } from "react";
import { useCurrentTemplate, useCurrentBlock, useIsLoading } from "../context/AppContext";
import { PieChart } from "../components/PieChart";
import { CreateTemplateModal } from "../components/CreateTemplateModal";
import { fitPieSizeForHome } from "../utils/chartGeometry";

export default function Index() {
  const currentTemplate = useCurrentTemplate();
  const currentBlock = useCurrentBlock();
  const isLoading = useIsLoading();
  const [showCreateTemplateModal, setShowCreateTemplateModal] = useState(false);


  const handleCloseModal = () => {
    setShowCreateTemplateModal(false);
  };

  const handleSaveTemplate = (templateName: string, blocks: any[]) => {
    // TODO: 実際のテンプレート保存処理を実装
    console.log('Template saved:', templateName, blocks);
  };

  // チャートコンテナの実幅を onLayout で取得してフィットさせる
  const [containerWidth, setContainerWidth] = useState<number | null>(null);
  const onChartLayout = useCallback((e: any) => {
    const w = e.nativeEvent.layout.width;
    const usable = Math.max(0, Math.floor(w));
    setContainerWidth(usable);
  }, []);
  // スケールは1（ラベル/目盛りのサイズ・位置は不変）
  const timeLabelScale = 1;
  const tickScale = 1;
  // 段階的な安全マージン縮小レベル（0=従来, 1..3=縮小）
  const safetyMarginLevel: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 = 9;
  const chartSize =
    containerWidth != null
      ? fitPieSizeForHome(containerWidth, { timeLabelScale, tickScale, timeLabelPaddingScale: timeLabelScale, safetyMarginLevel })
      : undefined;

  // 今日の日付を取得
  const getTodayDate = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth() + 1;
    const day = today.getDate();
    const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
    const weekday = weekdays[today.getDay()];
    return `${year}年${month}月${day}日（${weekday}）`;
  };

  // HH:MM を H:MM（時間はゼロ埋めしない、分はゼロ埋め）に整形
  const formatHM = (time: string): string => {
    const [h = '0', m = '00'] = (time || '').split(':');
    const hour = String(parseInt(h, 10));
    const minute = String(m).padStart(2, '0');
    return `${hour}:${minute}`;
  };

  return (
    <View style={styles.container}>
      {/* 日付表示 */}
      <View style={styles.dateHeader}>
        <Text style={styles.dateText}>{getTodayDate()}</Text>
        {currentTemplate && (
          <Text style={styles.templateText} numberOfLines={1} ellipsizeMode="tail">{currentTemplate.name}</Text>
        )}
      </View>

      {/* 円グラフ表示エリア */}
      <View style={styles.chartContainer} onLayout={onChartLayout}>
        {isLoading ? (
          <View style={styles.chartPlaceholder}>
            <Ionicons name="hourglass" size={120} color="#E0E0E0" />
            <Text style={styles.chartText}>読み込み中...</Text>
          </View>
        ) : (
          chartSize != null ? (
            <PieChart 
              template={currentTemplate} 
              size={chartSize} 
              showCurrentTime={true} 
              showTimeLabels={true}
              showHourTicks={true}
              animateKey={Date.now()}
              safetyMarginLevel={safetyMarginLevel}
            />
          ) : (
            <View style={styles.chartPlaceholder}>
              <Ionicons name="hourglass" size={120} color="#E0E0E0" />
              <Text style={styles.chartText}>レイアウト計測中...</Text>
            </View>
          )
        )}
      </View>

      {/* 現在の時刻・ブロック情報 */}
      <View style={styles.currentInfo}>
        <View style={styles.blockInfo}>
          {currentBlock ? (
            <>
              <View style={styles.blockIndicator}>
                <View style={[styles.blockColorDot, { backgroundColor: currentBlock.color }]} />
                <Ionicons name={currentBlock.icon as any} size={20} color={currentBlock.color} />
              </View>
              <Text style={styles.currentBlockName}>現在のブロック: {currentBlock.name}</Text>
              <Text style={styles.currentBlockTime}>
                {formatHM(currentBlock.startTime)} - {formatHM(currentBlock.endTime)}
              </Text>
            </>
          ) : (
            <Text style={styles.currentBlock}>
              {currentTemplate ? "現在のブロック: 未設定" : "テンプレートが設定されていません"}
            </Text>
          )}
        </View>
      </View>


      {/* テンプレート作成モーダル */}
      <CreateTemplateModal
        visible={showCreateTemplateModal}
        onClose={handleCloseModal}
        onSave={handleSaveTemplate}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
  },
  dateHeader: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    alignItems: "center",
  },
  dateText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
  },
  templateText: {
    fontSize: 16,
    fontWeight: "500",
    color: "#007AFF",
    marginTop: 8,
  },
  chartContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 0,
    width: "100%",
    alignSelf: "stretch",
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
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  currentInfoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    marginBottom: 16,
  },
  currentTime: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#007AFF",
  },
  createTemplateButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F2F2F7",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 4,
  },
  createTemplateText: {
    fontSize: 14,
    color: "#007AFF",
    fontWeight: "500",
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
