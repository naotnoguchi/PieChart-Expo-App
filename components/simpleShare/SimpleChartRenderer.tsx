import React, { useMemo } from 'react';
import { View } from 'react-native';
import type { Template } from '../../types';
import { PieChart } from '../PieChart';

// Fixed simple export size (square)
export const SIMPLE_SIZE = 1200;

// Geometry helpers to fit PieChart with time labels and hour ticks within container
function svgSizeForWithLabels(size: number, timeScale: number = 1, tickScale: number = 1, paddingScale?: number): number {
  const s = Math.max(0, Math.floor(size));
  if (s <= 0) return 0;
  const BASE_LABEL_OFFSET = 12;
  const BASE_TEXT_WIDTH = 15;
  const basePadding = 20;
  const padScale = (Number.isFinite(paddingScale) && (paddingScale as number) > 0) ? (paddingScale as number) : (Number.isFinite(timeScale) && timeScale > 0 ? timeScale : 1);
  const labelOffset = BASE_LABEL_OFFSET * padScale;
  const textWidth = BASE_TEXT_WIDTH * padScale;
  const tickLenBase = Math.min(5, Math.max(2, labelOffset - 3));
  const tickLen = tickLenBase * (Number.isFinite(tickScale) && tickScale > 0 ? tickScale : 1);
  const stroke = s >= 160 ? 60 : Math.max(6, Math.round(s * 0.45));
  const LABEL_TICK_GAP = Math.max(1, Math.round(1.2 * (Number.isFinite(timeScale) && timeScale > 0 ? timeScale : 1)));
  const labelFontPx = 12 * (Number.isFinite(timeScale) && timeScale > 0 ? timeScale : 1);
  const EXTRA_RADIAL_GAP = Math.round(0.4 * labelFontPx);
  const effectiveLabelOffset = Math.max(labelOffset, tickLen) + LABEL_TICK_GAP + EXTRA_RADIAL_GAP;
  const labelPad = stroke / 2 + effectiveLabelOffset + textWidth;
  const extra = Math.max(0, -basePadding + stroke / 2 + tickLen);
  const svg = s + 2 * labelPad + 2 * extra;
  return Math.round(svg);
}

function fitPieSizeForWithLabels(containerSize: number, timeScale: number = 1, tickScale: number = 1, paddingScale?: number): number {
  const target = Math.max(0, Math.floor(containerSize));
  if (target <= 0) return 40;
  let size = Math.max(40, target); // optimistic start
  for (let i = 0; i < 6; i++) {
    const svg = svgSizeForWithLabels(size, timeScale, tickScale, paddingScale);
    if (svg <= target) break;
    const overshoot = svg - target;
    size = Math.max(40, size - overshoot);
  }
  // Safety clamp: ensure not exceeding
  while (svgSizeForWithLabels(size, timeScale, tickScale, paddingScale) > target && size > 40) {
    size -= 1;
  }
  return Math.round(size);
}

interface SimpleChartRendererProps {
  template: Template;
}

export const SimpleChartRenderer: React.FC<SimpleChartRendererProps> = ({ template }) => {
  const timeLabelScale = 5;
  const tickScale = 5;
  const labelScale = 5;
  const timeLabelPaddingScale = 3.2; // shrink per-side padding by ~50px while keeping 5x font size

  const chartSize = useMemo(() => fitPieSizeForWithLabels(SIMPLE_SIZE, timeLabelScale, tickScale, timeLabelPaddingScale), [timeLabelScale, tickScale, timeLabelPaddingScale]);

  return (
    <View style={{ width: SIMPLE_SIZE, height: SIMPLE_SIZE, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
      <PieChart
        template={template}
        size={chartSize}
        showCurrentTime={false}
        showTimeLabels={true}
        showHourTicks={true}
        showBlockLabels={true}
        variant="pie"
        labelScale={labelScale}
        timeLabelScale={timeLabelScale}
        tickScale={tickScale}
        timeLabelPaddingScale={timeLabelPaddingScale}
        labelPositionRatio={0.75}
        timeLabelRadialNudgePx={30}
        showOutlines={true}
      />
    </View>
  );
};
