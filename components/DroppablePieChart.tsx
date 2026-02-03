import React, { useRef, useState } from 'react';
import { View, StyleSheet, PanResponder } from 'react-native';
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
  // 内側ラッパの測定（ドラッグ座標をローカル化）
  const wrapperRef = useRef<View>(null);
  const [wrapperOrigin, setWrapperOrigin] = useState({ x: 0, y: 0 });
  const [wrapperMeasured, setWrapperMeasured] = useState(false);
  
  // 円グラフのサイズ設定（PieChartコンポーネントと同じ値を使用）
  const chartSize = 280;
  const strokeWidth = 60;
  const innerRadiusOffset = 15;
  const labelOffset = 12;
  const textWidth = 15;
  const labelPadding = strokeWidth / 2 + labelOffset + textWidth;
  const radius = chartSize / 2 - 20;
  const svgSize = chartSize + (labelPadding * 2);
  const centerX = svgSize / 2;
  const centerY = svgSize / 2;
  
  // 内側と外側の半径を計算
  const innerRadius = radius - strokeWidth / 2 - innerRadiusOffset;
  const outerRadius = radius + strokeWidth / 2;

  const onWrapperLayout = () => {
    // measure provides pageX/pageY in the same coordinate space as event.nativeEvent.pageX/pageY
    wrapperRef.current?.measure((_x, _y, _w, _h, pageX, pageY) => {
      setWrapperOrigin({ x: pageX, y: pageY });
      setWrapperMeasured(true);
    });
  };

  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => !!draggedBlockType,
    onMoveShouldSetPanResponder: () => !!draggedBlockType,
    
    onPanResponderGrant: () => {
      // Re-measure wrapper to avoid stale origin after layout changes
      wrapperRef.current?.measure((_x, _y, _w, _h, pageX, pageY) => {
        setWrapperOrigin({ x: pageX, y: pageY });
        setWrapperMeasured(true);
      });
    },
    onPanResponderMove: (event) => {
      if (!draggedBlockType || !wrapperMeasured) return;
      
      const pageX = event.nativeEvent.pageX;
      const pageY = event.nativeEvent.pageY;
      const localX = pageX - wrapperOrigin.x;
      const localY = pageY - wrapperOrigin.y;
      
      // タッチ位置が円グラフの範囲内かチェック
      const distanceFromCenter = Math.sqrt(
        Math.pow(localX - centerX, 2) + Math.pow(localY - centerY, 2)
      );
      
      // 円グラフの範囲内でのみハイライト表示
      if (distanceFromCenter >= innerRadius && distanceFromCenter <= outerRadius) {
        const timeSlot = calculateTimeSlotFromPosition(localX, localY, centerX, centerY);
        setHighlightedTimeSlot(timeSlot);
      } else {
        setHighlightedTimeSlot(null);
      }
    },
    
    onPanResponderRelease: (event) => {
      if (!draggedBlockType || !highlightedTimeSlot || !wrapperMeasured) {
        setHighlightedTimeSlot(null);
        return;
      }
      
      const pageX = event.nativeEvent.pageX;
      const pageY = event.nativeEvent.pageY;
      const localX = pageX - wrapperOrigin.x;
      const localY = pageY - wrapperOrigin.y;
      
      // 最終的なドロップ位置が円グラフ内かチェック
      const distanceFromCenter = Math.sqrt(
        Math.pow(localX - centerX, 2) + Math.pow(localY - centerY, 2)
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
    <View style={styles.chartContainer}>
      <View ref={wrapperRef} onLayout={onWrapperLayout} style={{ width: svgSize, height: svgSize }} {...panResponder.panHandlers}>
        <PieChart 
          template={previewTemplate}
          size={chartSize}
          showCurrentTime={false}
          showTimeLabels={true}
          showHourTicks={true}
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