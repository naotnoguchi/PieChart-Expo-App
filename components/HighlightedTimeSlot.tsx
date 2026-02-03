import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Path, Rect as SvgRect, Text as SvgText } from 'react-native-svg';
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
  // optional area to avoid (finger/ghost) in local chart coords
  avoidRect?: { x: number; y: number; w: number; h: number; margin?: number };
  // optional anchor rect for placing labels relative to the drag ghost (chart-local coords)
  anchorRect?: { x: number; y: number; w: number; h: number; gap?: number };
}

export function HighlightedTimeSlot({ 
  timeSlot, 
  blockType, 
  centerX, 
  centerY, 
  innerRadius, 
  outerRadius,
  svgSize,
  avoidRect,
  anchorRect
}: HighlightedTimeSlotProps) {
  const highlightPath = createHighlightPath(
    timeSlot,
    centerX,
    centerY,
    innerRadius,
    outerRadius
  );

  // Compute badge positions at the boundaries of the highlighted 1h arc
  const startAngleDeg = timeSlot.angle - 90; // match PieChart angle basis
  const endAngleDeg = startAngleDeg + 15; // 1 hour width (15deg)
  const midRadius = (innerRadius + outerRadius) / 2;
  const badgeRadius = midRadius + 24; // slightly outside the middle of the donut
  const badgeW = 62;
  const badgeH = 24;

  const polarToXY = (r: number, deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: centerX + r * Math.cos(rad), y: centerY + r * Math.sin(rad) };
  };

  // Helper to adjust a badge center to avoid a given rect (if provided)
  const adjustBadgeCenter = (cx: number, cy: number) => {
    if (!avoidRect) return { x: cx, y: cy };
    const margin = Math.max(0, avoidRect.margin ?? 8);
    const rect = { x: avoidRect.x - margin, y: avoidRect.y - margin, w: avoidRect.w + margin * 2, h: avoidRect.h + margin * 2 };
    let x = cx, y = cy;
    const overlaps = () => {
      const br = { x: x - badgeW / 2, y: y - badgeH / 2, w: badgeW, h: badgeH };
      return !(br.x + br.w < rect.x || rect.x + rect.w < br.x || br.y + br.h < rect.y || rect.y + rect.h < br.y);
    };
    if (!overlaps()) return { x, y };
    // First try: push vertically above the avoid rect
    const neededUp = (rect.y + rect.h) - (y - badgeH / 2) + 6;
    if (neededUp > 0) y = y - neededUp;
    if (!overlaps()) return { x, y };
    // Second: push further radially outward from chart center
    const dx = x - centerX; const dy = y - centerY; const len = Math.max(1, Math.hypot(dx, dy));
    x = x + (dx / len) * 24; y = y + (dy / len) * 24;
    if (!overlaps()) return { x, y };
    // Fallback: shift sideways
    x = x + 24;
    if (!overlaps()) return { x, y };
    // Clamp to svg bounds and return
    x = Math.min(svgSize - badgeW / 2 - 2, Math.max(badgeW / 2 + 2, x));
    y = Math.min(svgSize - badgeH / 2 - 2, Math.max(badgeH / 2 + 2, y));
    return { x, y };
  };

  let startBadge: { x: number; y: number };
  let endBadge: { x: number; y: number };

  const clamp = (cx: number, cy: number) => {
    const x = Math.min(svgSize - badgeW / 2 - 2, Math.max(badgeW / 2 + 2, cx));
    const y = Math.min(svgSize - badgeH / 2 - 2, Math.max(badgeH / 2 + 2, cy));
    return { x, y };
  };

  if (anchorRect) {
    const gap = Math.max(0, anchorRect.gap ?? 8);
    // Position badges at the top-left and top-right of the drag ghost (block type label)
    const yAbove = anchorRect.y - gap - badgeH / 2;
    const leftCx = anchorRect.x - gap - badgeW / 2; // left-outside + above => top-left
    const rightCx = anchorRect.x + anchorRect.w + gap + badgeW / 2; // right-outside + above => top-right
    startBadge = clamp(leftCx, yAbove);
    endBadge = clamp(rightCx, yAbove);
  } else {
    const startInitial = polarToXY(badgeRadius, startAngleDeg);
    const endInitial = polarToXY(badgeRadius, endAngleDeg);
    startBadge = adjustBadgeCenter(startInitial.x, startInitial.y);
    endBadge = adjustBadgeCenter(endInitial.x, endInitial.y);
  }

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

      {/* Start time badge */}
      <SvgRect
        x={startBadge.x - badgeW / 2}
        y={startBadge.y - badgeH / 2}
        width={badgeW}
        height={badgeH}
        rx={6}
        ry={6}
        fill="#ffffff"
        stroke={blockType.color}
        strokeWidth={1.5}
        opacity={0.95}
      />
      <SvgText
        x={startBadge.x}
        y={startBadge.y + 4}
        fontSize={12}
        fill="#333"
        textAnchor="middle"
        alignmentBaseline="middle"
        fontWeight={'600'}
      >
        {timeSlot.startTime}
      </SvgText>

      {/* End time badge */}
      <SvgRect
        x={endBadge.x - badgeW / 2}
        y={endBadge.y - badgeH / 2}
        width={badgeW}
        height={badgeH}
        rx={6}
        ry={6}
        fill="#ffffff"
        stroke={blockType.color}
        strokeWidth={1.5}
        opacity={0.95}
      />
      <SvgText
        x={endBadge.x}
        y={endBadge.y + 4}
        fontSize={12}
        fill="#333"
        textAnchor="middle"
        alignmentBaseline="middle"
        fontWeight={'600'}
      >
        {timeSlot.endTime}
      </SvgText>
    </Svg>
  );
}