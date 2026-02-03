import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Path, Text as SvgText, Line } from 'react-native-svg';
import { Template, Block, ChartSegment } from '../types';
import { timeToMinutes, calculateDuration, getCurrentTimeString } from '../data/sampleData';

interface PieChartProps {
  template?: Template;
  size?: number;
  showCurrentTime?: boolean;
}

export const PieChart: React.FC<PieChartProps> = ({ 
  template, 
  size = 280, 
  showCurrentTime = true 
}) => {
  const radius = size / 2 - 20;
  const centerX = size / 2;
  const centerY = size / 2;
  const strokeWidth = 40;

  // ブロックデータを円グラフセグメントに変換
  const createChartSegments = (blocks: Block[]): ChartSegment[] => {
    return blocks.map(block => {
      const startMinutes = timeToMinutes(block.startTime);
      const duration = calculateDuration(block.startTime, block.endTime);
      
      // 12時を上に配置するため、-90度回転
      const startAngle = (startMinutes / (24 * 60)) * 360 - 90;
      const endAngle = startAngle + (duration / (24 * 60)) * 360;

      return {
        blockId: block.id,
        name: block.name,
        color: block.color,
        startAngle,
        endAngle,
        duration,
      };
    });
  };

  // SVGパスを生成
  const createArcPath = (
    centerX: number,
    centerY: number,
    radius: number,
    startAngle: number,
    endAngle: number
  ): string => {
    const startAngleRad = (startAngle * Math.PI) / 180;
    const endAngleRad = (endAngle * Math.PI) / 180;

    const x1 = centerX + radius * Math.cos(startAngleRad);
    const y1 = centerY + radius * Math.sin(startAngleRad);
    const x2 = centerX + radius * Math.cos(endAngleRad);
    const y2 = centerY + radius * Math.sin(endAngleRad);

    const largeArcFlag = endAngle - startAngle > 180 ? 1 : 0;

    return `M ${centerX} ${centerY} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;
  };

  // 現在時刻の針の位置を計算
  const getCurrentTimeAngle = (): number => {
    const currentTime = getCurrentTimeString();
    const currentMinutes = timeToMinutes(currentTime);
    return (currentMinutes / (24 * 60)) * 360 - 90; // 12時を上に配置
  };

  // 時刻ラベルを生成
  const createTimeLabels = () => {
    const labels = [];
    for (let hour = 0; hour < 24; hour += 6) {
      const angle = (hour / 24) * 360 - 90;
      const angleRad = (angle * Math.PI) / 180;
      const labelRadius = radius + 35;
      const x = centerX + labelRadius * Math.cos(angleRad);
      const y = centerY + labelRadius * Math.sin(angleRad);
      
      labels.push(
        <SvgText
          key={hour}
          x={x}
          y={y}
          fontSize="14"
          fill="#666"
          textAnchor="middle"
          alignmentBaseline="middle"
        >
          {hour.toString().padStart(2, '0')}:00
        </SvgText>
      );
    }
    return labels;
  };

  // 現在時刻の針を描画
  const renderCurrentTimeHand = () => {
    if (!showCurrentTime) return null;

    const angle = getCurrentTimeAngle();
    const angleRad = (angle * Math.PI) / 180;
    const handLength = radius - strokeWidth / 2;
    const x = centerX + handLength * Math.cos(angleRad);
    const y = centerY + handLength * Math.sin(angleRad);

    return (
      <>
        <Line
          x1={centerX}
          y1={centerY}
          x2={x}
          y2={y}
          stroke="#FF3B30"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <Circle
          cx={centerX}
          cy={centerY}
          r="6"
          fill="#FF3B30"
        />
      </>
    );
  };

  if (!template || !template.blocks.length) {
    return (
      <View style={[styles.container, { width: size, height: size }]}>
        <Svg width={size} height={size}>
          <Circle
            cx={centerX}
            cy={centerY}
            r={radius}
            fill="none"
            stroke="#E5E5EA"
            strokeWidth={strokeWidth}
          />
          {createTimeLabels()}
          {renderCurrentTimeHand()}
        </Svg>
        <View style={styles.centerText}>
          <Text style={styles.centerTitle}>24時間</Text>
          <Text style={styles.centerSubtitle}>テンプレート未設定</Text>
        </View>
      </View>
    );
  }

  const segments = createChartSegments(template.blocks);

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        {/* 背景の円 */}
        <Circle
          cx={centerX}
          cy={centerY}
          r={radius}
          fill="none"
          stroke="#F2F2F7"
          strokeWidth={strokeWidth}
        />
        
        {/* ブロックセグメント */}
        {segments.map((segment, index) => (
          <Path
            key={segment.blockId}
            d={createArcPath(centerX, centerY, radius, segment.startAngle, segment.endAngle)}
            fill={segment.color}
            opacity={0.8}
          />
        ))}

        {/* 時刻ラベル */}
        {createTimeLabels()}

        {/* 現在時刻の針 */}
        {renderCurrentTimeHand()}
      </Svg>

      {/* 中央のテキスト */}
      <View style={styles.centerText}>
        <Text style={styles.centerTitle}>24時間</Text>
        <Text style={styles.centerSubtitle}>{template.name}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerText: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
  },
  centerSubtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 4,
  },
});