import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { BlockType } from '../types';
import { TimeSlot, createHighlightPath } from '../utils/timeSlotCalculator';

interface HighlightedTimeSlotProps {
  timeSlot: TimeSlot;
  blockType: BlockType;
  centerX: number;
  centerY: number;
  innerRadius: number;
  outerRadius: number;
  svgSize: number;
}

export function HighlightedTimeSlot({ 
  timeSlot, 
  blockType, 
  centerX, 
  centerY, 
  innerRadius, 
  outerRadius,
  svgSize
}: HighlightedTimeSlotProps) {
  const highlightPath = createHighlightPath(
    timeSlot,
    centerX,
    centerY,
    innerRadius,
    outerRadius
  );

  return (
    <Svg 
      style={[StyleSheet.absoluteFill, { width: svgSize, height: svgSize }]}
      pointerEvents="none"
    >
      <Path
        d={highlightPath}
        fill={blockType.color}
        opacity={0.3}
        stroke={blockType.color}
        strokeWidth="2"
        strokeDasharray="5,5"
      />
    </Svg>
  );
}