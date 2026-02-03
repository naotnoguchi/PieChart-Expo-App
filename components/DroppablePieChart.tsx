import React, { useState } from 'react';
import { View, StyleSheet, PanResponder, Dimensions } from 'react-native';
import { PieChart } from './PieChart';
import { HighlightedTimeSlot } from './HighlightedTimeSlot';
import { Block, BlockType, Template } from '../types';
import { TimeSlot, calculateTimeSlotFromPosition } from '../utils/timeSlotCalculator';

interface DroppablePieChartProps {
  blocks: Block[];
  onDrop: (timeSlot: TimeSlot, blockType: BlockType) => void;
  draggedBlockType: BlockType | null;
  templateName?: string;
}

export function DroppablePieChart({ 
  blocks, 
  onDrop, 
  draggedBlockType,
  templateName = 'プレビュー'
}: DroppablePieChartProps) {
  const [highlightedTimeSlot, setHighlightedTimeSlot] = useState<TimeSlot | null>(null);
  
  // 円グラフのサイズ設定（PieChartコンポーネントと同じ値を使用）
  const chartSize = 280;
  const strokeWidth = 60;
  const innerRadiusOffset = 15;
  const labelOffset = 10;
  const textWidth = 15;
  const labelPadding = strokeWidth / 2 + labelOffset + textWidth;
  const radius = chartSize / 2 - 20;
  const svgSize = chartSize + (labelPadding * 2);
  const centerX = svgSize / 2;
  const centerY = svgSize / 2;
  
  // 内側と外側の半径を計算
  const innerRadius = radius - strokeWidth / 2 - innerRadiusOffset;
  const outerRadius = radius + strokeWidth / 2;

  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => !!draggedBlockType,
    onMoveShouldSetPanResponder: () => !!draggedBlockType,
    
    onPanResponderMove: (event) => {
      if (!draggedBlockType) return;
      
      const { locationX, locationY } = event.nativeEvent;
      
      // タッチ位置が円グラフの範囲内かチェック
      const distanceFromCenter = Math.sqrt(
        Math.pow(locationX - centerX, 2) + Math.pow(locationY - centerY, 2)
      );
      
      // 円グラフの範囲内でのみハイライト表示
      if (distanceFromCenter >= innerRadius && distanceFromCenter <= outerRadius) {
        const timeSlot = calculateTimeSlotFromPosition(locationX, locationY, centerX, centerY);
        setHighlightedTimeSlot(timeSlot);
      } else {
        setHighlightedTimeSlot(null);
      }
    },
    
    onPanResponderRelease: (event) => {
      if (!draggedBlockType || !highlightedTimeSlot) {
        setHighlightedTimeSlot(null);
        return;
      }
      
      const { locationX, locationY } = event.nativeEvent;
      
      // 最終的なドロップ位置が円グラフ内かチェック
      const distanceFromCenter = Math.sqrt(
        Math.pow(locationX - centerX, 2) + Math.pow(locationY - centerY, 2)
      );
      
      if (distanceFromCenter >= innerRadius && distanceFromCenter <= outerRadius) {
        onDrop(highlightedTimeSlot, draggedBlockType);
      }
      
      setHighlightedTimeSlot(null);
    },

    onPanResponderTerminate: () => {
      setHighlightedTimeSlot(null);
    },
  });

  // テンプレートオブジェクトを作成
  const previewTemplate: Template = {
    id: 'preview',
    name: templateName,
    blocks: blocks,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  return (
    <View style={styles.chartContainer} {...panResponder.panHandlers}>
      <PieChart 
        template={previewTemplate}
        size={chartSize}
        showCurrentTime={false}
      />
      
      {/* ドラッグ中のハイライト表示 */}
      {highlightedTimeSlot && draggedBlockType && (
        <HighlightedTimeSlot 
          timeSlot={highlightedTimeSlot}
          blockType={draggedBlockType}
          centerX={centerX}
          centerY={centerY}
          innerRadius={innerRadius}
          outerRadius={outerRadius}
          svgSize={svgSize}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chartContainer: {
    flex: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
    minHeight: 400,
  },
});