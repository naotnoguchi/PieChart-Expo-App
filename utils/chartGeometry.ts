// Centralized geometry helpers for PieChart sizing
// These mirror the geometry used in components/PieChart.tsx to avoid drift across screens.

// Fit when showTimeLabels=false, showHourTicks=false, showCurrentTime=false
// For PieChart defaults: basePadding=4, strokeWidth=60 when size>=160, else strokeWidth≈0.45*size.
// svgSize ≈ size + 2*max(0, stroke/2 - basePadding).
export function fitPieSizeForNoLabels(containerSize: number): number {
  const target = Math.max(0, Math.floor(containerSize));
  if (target <= 0) return 40;
  // Ensure size >= 160 case where stroke=60 and extra=30-4=26 (2*extra=52)
  if (target - 52 >= 160) {
    return target - 52;
  }
  // For small sizes, stroke ≈ 0.45*s, extra ≈ stroke/2 - 4 ≈ 0.225*s - 4
  // svg ≈ s + 2*extra ≈ 1.45*s - 8 <= target
  const s = Math.floor((target + 8) / 1.45);
  return Math.max(40, Math.min(159, s));
}

// Fit when showTimeLabels=true and showHourTicks=true, showCurrentTime=false (matches PieChart geometry)
export function fitPieSizeForWithLabels(containerSize: number): number {
  const target = Math.max(0, Math.floor(containerSize));
  if (target <= 0) return 40;
  const labelOffset = 12;
  const textWidth = 15;
  const basePadding = 20;
  const tickLen = Math.min(5, Math.max(2, labelOffset - 3));
  const LABEL_TICK_GAP = Math.max(1, Math.round(1.2 * 1));
  const labelFontPx = 12 * 1;
  const EXTRA_RADIAL_GAP = Math.round(0.4 * labelFontPx);
  let size = Math.max(40, target);
  for (let i = 0; i < 6; i++) {
    const stroke = size >= 160 ? 60 : Math.max(6, Math.round(size * 0.45));
    const effectiveLabelOffset = Math.max(labelOffset, tickLen) + LABEL_TICK_GAP + EXTRA_RADIAL_GAP;
    const labelPad = stroke / 2 + effectiveLabelOffset + textWidth;
    const extra = Math.max(0, -basePadding + stroke / 2 + tickLen);
    const svg = size + 2 * labelPad + 2 * extra;
    if (svg <= target) break;
    const overshoot = svg - target;
    size = Math.max(40, size - overshoot);
  }
  return size;
}

// Fit when showTimeLabels=false, showHourTicks=false, showCurrentTime=true (progress ring considered)
export function fitPieSizeForCurrentTime(containerSize: number): number {
  const target = Math.max(0, Math.floor(containerSize));
  if (target <= 0) return 40;
  let size = Math.max(40, target);
  for (let i = 0; i < 6; i++) {
    const stroke = size >= 160 ? 60 : Math.max(6, Math.round(size * 0.45));
    const basePadding = 4; // labels off
    const inset = 3;
    const ringWidth = Math.max(8, Math.round(size * 0.09));
    const extraOuter = Math.max(0, -basePadding + stroke / 2 + inset + ringWidth / 2);
    const svg = size + 2 * extraOuter; // no labelPadding
    if (svg <= target) break;
    const overshoot = svg - target;
    size = Math.max(40, size - overshoot);
  }
  return size;
}

// Fit for Home screen: showTimeLabels=true, showHourTicks=true, showCurrentTime=true
// Optional scaling to slightly compact labels/ticks footprint
export function fitPieSizeForHome(
  containerSize: number,
  opts?: { timeLabelScale?: number; tickScale?: number; timeLabelPaddingScale?: number; safetyMarginLevel?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 }
): number {
  const target = Math.max(0, Math.floor(containerSize));
  if (target <= 0) return 40;
  const basePadding = 20;
  const timeLabelScale = typeof opts?.timeLabelScale === 'number' ? opts!.timeLabelScale : 1;
  const tickScale = typeof opts?.tickScale === 'number' ? opts!.tickScale : 1;
  // In PieChart, padding scale defaults to timeLabelScale if unspecified
  const padScale = typeof opts?.timeLabelPaddingScale === 'number' ? opts!.timeLabelPaddingScale : timeLabelScale;
  // staged text width (safety margin only)
  const steps = [15, 14, 13, 12, 10, 8, 4, 0, -2, -4] as const;
  const levelIdx = Math.max(0, Math.min(9, (opts?.safetyMarginLevel ?? 0) as number));
  const baseTextWidth = steps[levelIdx];
  // staged ring inset: reduce when level is high
  const ringInset = levelIdx >= 9 ? -1 : (levelIdx >= 6 ? 0 : (levelIdx >= 4 ? 2 : 3));
  // Ring width fixed to 24px to match original thickness and renderer
  const ringWidthPx = 24;
  let size = Math.max(40, target);
  for (let i = 0; i < 6; i++) {
    const stroke = size >= 160 ? 60 : Math.max(6, Math.round(size * 0.45));
    // Match PieChart: ring width follows safety level staging
    const ringWidth = ringWidthPx;
    const labelOffset = 12 * padScale;
    const baseTextW = baseTextWidth * padScale;
    const tickLenBase = Math.min(5, Math.max(2, labelOffset - 3));
    const tickLen = tickLenBase * tickScale;

    // New ring inset based on geometry (ensure gaps to donut and ticks)
    const GAP_DONUT_RING = 4;
    const GAP_TICK_RING_INNER = 1;
    const ringInsetPrev = ringInset; // previous staged inset (for old baseline)
    const ringInsetNew = Math.max(GAP_DONUT_RING, Math.round(tickLen) + GAP_TICK_RING_INNER);

    // Label gap and extra radial gap
    const minLabelTickGap = levelIdx >= 4 ? 0 : 1;
    const LABEL_TICK_GAP = Math.max(minLabelTickGap, Math.round(1.2 * timeLabelScale));
    const labelFontPx = 12 * timeLabelScale;
    const EXTRA_RADIAL_GAP_COEFF_STEPS = [0.4, 0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0, 0, 0] as const;
    const extraGapCoeff = EXTRA_RADIAL_GAP_COEFF_STEPS[levelIdx];
    const EXTRA_RADIAL_GAP = Math.round(extraGapCoeff * labelFontPx);

    // Old vs new effective label offset (radial distance from donut outer center to label center)
    const oldEffectiveLabelOffset = Math.max(labelOffset, tickLen) + LABEL_TICK_GAP + EXTRA_RADIAL_GAP;
    const newEffectiveLabelOffset = ringInsetNew + ringWidth / 2; // labels on ring centerline

    // Old vs new extra (outer protrusion)
    const oldExtraByRing = Math.max(0, -basePadding + stroke / 2 + ringInsetPrev + ringWidth / 2);
    const oldExtraByTicks = Math.max(0, -basePadding + stroke / 2 + tickLen);
    const oldExtra = Math.max(oldExtraByRing, oldExtraByTicks);
    const newExtraByRing = Math.max(0, -basePadding + stroke / 2 + ringInsetNew + ringWidth / 2);
    const newExtraByTicks = Math.max(0, -basePadding + stroke / 2 + tickLen);
    const newExtra = Math.max(newExtraByRing, newExtraByTicks);

    // Compensate text width estimate to keep svgSize invariant
    const deltaEff = newEffectiveLabelOffset - oldEffectiveLabelOffset;
    const deltaExtra = newExtra - oldExtra;
    const adjustedTextWidth = baseTextW - (deltaEff + deltaExtra);

    const labelPad = stroke / 2 + newEffectiveLabelOffset + adjustedTextWidth;
    const extra = newExtra;
    const svg = size + 2 * labelPad + 2 * extra;
    if (svg <= target) break;
    const overshoot = svg - target;
    size = Math.max(40, size - overshoot);
  }
  return size;
}
