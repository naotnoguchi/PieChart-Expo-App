import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import type { Template } from '../../types';
import { PieChart } from '../PieChart';

export type ShareSizePreset = 'twitter_1200x630' | 'story_1080x1920';

export interface ThemeSpec {
  backgroundColor: string;
  textColor: string;
  accentColor?: string;
}

export interface SharedImageRendererProps {
  width: number;
  height: number;
  template: Template;
  bullets: string[]; // up to 3 items
  theme: ThemeSpec;
  showProfile: boolean;
  profileImageUri?: string;
  profileName?: string;
  sizePreset: ShareSizePreset;
}

const clampBullets = (items: string[], maxItems: number, maxLen: number) => {
  const arr = (items || []).slice(0, maxItems).map((s) => (s ?? '').trim()).filter(Boolean);
  return arr.map((s) => (s.length > maxLen ? s.slice(0, maxLen).trim() + '…' : s));
};

// Compute a PieChart size such that its svg canvas fits within a square container
// when showTimeLabels/showHourTicks/showCurrentTime are all false.
// For PieChart defaults: basePadding=4, strokeWidth=60 when size>=160, else strokeWidth≈0.45*size.
// svgSize ≈ size + 2*max(0, stroke/2 - basePadding).
function fitPieSizeForNoLabels(containerSize: number): number {
  const target = Math.max(0, Math.floor(containerSize));
  if (target <= 0) return 40;
  // Case 1: ensure we stay in >=160 region so stroke=60 and extra=26 (2*extra=52)
  if (target - 52 >= 160) {
    return target - 52;
  }
  // Case 2: small size, stroke = 0.45*s => svg = 1.45*s - 8 <= target
  const s = Math.floor((target + 8) / 1.45);
  return Math.max(40, Math.min(159, s));
}

// Compute size when time labels and hour ticks are enabled (matches PieChart geometry)
function fitPieSizeForWithLabels(containerSize: number): number {
  const target = Math.max(0, Math.floor(containerSize));
  if (target <= 0) return 40;
  const labelOffset = 12;
  const textWidth = 15;
  const basePadding = 20;
  const tickLen = Math.min(5, Math.max(2, labelOffset - 3));
  // Iterate because strokeWidth depends on size
  let size = Math.max(40, target);
  for (let i = 0; i < 5; i++) {
    const stroke = size >= 160 ? 60 : Math.max(6, Math.round(size * 0.45));
    const labelPad = stroke / 2 + labelOffset + textWidth;
    const extra = Math.max(0, -basePadding + stroke / 2 + tickLen);
    const svg = size + 2 * labelPad + 2 * extra;
    if (svg <= target) break;
    // shrink proportionally to the overflow
    const overshoot = svg - target;
    size = Math.max(40, size - overshoot);
  }
  return size;
}

// Compute PieChart.size for a desired outer diameter when time labels/ticks are shown.
// Uses PieChart geometry: D_out = size - 2*basePadding + strokeWidth(size),
// where basePadding=20 and strokeWidth= (size>=160 ? 60 : round(max(6, 0.45*size))).
function sizeForDesiredOuterWithLabels(desiredOuter: number): number {
  const target = Math.max(0, Math.floor(desiredOuter));
  if (target <= 0) return 40;
  // Initial guess assuming size>=160 region => D_out ≈ size + 20
  let s = Math.max(40, Math.round(target - 20));
  for (let i = 0; i < 8; i++) {
    const stroke = s >= 160 ? 60 : Math.max(6, Math.round(s * 0.45));
    const computed = s - 40 + stroke;
    const delta = computed - target; // positive if too big
    if (Math.abs(delta) <= 1) break;
    s = Math.max(40, s - Math.round(delta));
  }
  return Math.round(s);
}

// Compute the actual SVG canvas size (width/height) for a given PieChart.size
// when showTimeLabels=true and showHourTicks=true (current 1600×1200 preset).
function svgSizeForWithLabels(size: number, timeScale: number = 1, tickScale: number = 1): number {
  const s = Math.max(0, Math.floor(size));
  if (s <= 0) return 0;
  const BASE_LABEL_OFFSET = 12;
  const BASE_TEXT_WIDTH = 15;
  const basePadding = 20;
  const labelOffset = BASE_LABEL_OFFSET * (Number.isFinite(timeScale) && timeScale > 0 ? timeScale : 1);
  const textWidth = BASE_TEXT_WIDTH * (Number.isFinite(timeScale) && timeScale > 0 ? timeScale : 1);
  const tickLenBase = Math.min(5, Math.max(2, BASE_LABEL_OFFSET - 3));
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

export const SharedImageRenderer: React.FC<SharedImageRendererProps> = ({
  width,
  height,
  template,
  bullets,
  theme,
  showProfile,
  profileImageUri,
  profileName,
  sizePreset,
}) => {
  const safeMargin = Math.round(Math.min(width, height) * 0.05); // 5%
  const shortSide = Math.min(width, height);
  const profileSize = Math.round(shortSide * 0.14); // 14%
  const titleMaxFont = Math.round(shortSide * 0.075);
  const bodyFont = Math.max(18, Math.round(shortSide * 0.032));
  const titleAreaH = Math.round(titleMaxFont * 1.3);

  const clampedBullets = useMemo(() => clampBullets(bullets, 3, 100), [bullets]);

  if (sizePreset === 'twitter_1200x630') {
    // Layout rules:
    // - Title centered at top
    // - Left: pie chart
    // - Right: bullets/description
    // - Bottom-right: profile image + name (optional), name to the right bottom-aligned
    const gapX = Math.max(8, Math.round(safeMargin * 0.6));
    const titleFont = Math.max(18, Math.round(titleMaxFont * 0.88));
    const titleAreaLocal = Math.round(titleFont * 1.22);
    const contentTop = safeMargin + titleAreaLocal + Math.round(titleFont * 0.10);
    const leftW = Math.round((width - 2 * safeMargin - gapX) * 0.76);
    const colH = Math.max(0, height - contentTop - safeMargin);
    const chartColH = Math.max(0, height - 2 * safeMargin);

    const chartContainerSize = Math.max(0, Math.min(leftW, chartColH));
    const desiredOuter = Math.round(shortSide * (2/3));
    const pieSizeBase = sizeForDesiredOuterWithLabels(desiredOuter);
    const timeScale = 4;
    const tickScale = 4;
    // Fit pie size so that enlarged labels/ticks do not exceed the container
    let pieSizeFit = pieSizeBase;
    for (let i = 0; i < 5; i++) {
      const svg = svgSizeForWithLabels(pieSizeFit, timeScale, tickScale);
      if (svg <= chartContainerSize) break;
      const overshoot = svg - chartContainerSize;
      pieSizeFit = Math.max(40, pieSizeFit - overshoot);
    }
    const chartSvgFit = svgSizeForWithLabels(pieSizeFit, timeScale, tickScale);
    const visSvg = Math.min(chartSvgFit, chartContainerSize);

    // Absolute-positioning config (origin = (safeMargin, contentTop))
    // Set enabled=true and tweak chartX/chartY/bulletsTopOffset in px for simple adjustments.
    const abs = { enabled: false, chartX: 0, chartY: 0, bulletsTopOffset: 0 } as const;

    let chartLeftFinal = 0;
    let chartTopFinal = contentTop;

    if (abs.enabled) {
      // Clamp to keep chart fully visible inside the left column square
      const maxX = Math.max(0, leftW - visSvg);
      const maxY = Math.max(0, colH - visSvg);
      const x = Math.min(Math.max(0, Math.floor(abs.chartX)), maxX);
      const y = Math.min(Math.max(0, Math.floor(abs.chartY)), maxY);
      chartLeftFinal = x;
      chartTopFinal = contentTop + y;
    } else {
      // Equalize gaps (safe default) then apply the existing small offsets
      const eqGap = Math.max(0, Math.floor((colH - visSvg) / 2));
      const chartLeft = eqGap;
      const chartTopEq = contentTop + eqGap;
      const chartTopAdjusted = Math.max(safeMargin, chartTopEq - 50);
      const chartOffsetX = -50; // previous request: shift left by 50
      const chartOffsetY = 10;  // previous request: shift down by 10
      chartLeftFinal = chartLeft + chartOffsetX;
      chartTopFinal = chartTopAdjusted + chartOffsetY;
    }

    // Bullets aligned to chart’s actual right edge (visSvg) to avoid overlap
    const bulletsLeft = safeMargin + chartLeftFinal + visSvg + gapX;
    // Double bullets width by moving its left edge leftwards by its current width, clamped to safeMargin
    const bulletsWidthCur = Math.max(0, width - safeMargin - bulletsLeft);
    const bulletsLeft2x = Math.max(safeMargin, bulletsLeft - bulletsWidthCur);
    const bulletsTopPx = abs.enabled ? (contentTop + Math.max(0, Math.floor(abs.bulletsTopOffset))) : (contentTop + 150);

    // Widen bullets box 200px to the right safely within the frame
    const extendRightPx = 200;
    const extraRight = Math.min(extendRightPx, safeMargin);
    const newRight = safeMargin - extraRight; // decrease right margin to expand to the right first
    const extraNeededLeft = extendRightPx - extraRight; // remaining amount to gain by moving left edge left
    const bulletsLeftCurrent = bulletsLeft2x + 300;
    const bulletsLeftExpanded = Math.max(bulletsLeft, bulletsLeftCurrent - extraNeededLeft);
    const bulletsLeftShifted = Math.max(safeMargin, bulletsLeftExpanded - 100);

    // Typography: bullets same size as block labels (11 * labelScale)
    const blockLabelScale = 4;
    const bulletFont = Math.round(11 * blockLabelScale);
    const profileNameFont = Math.max(12, Math.round(bodyFont * 0.85));

    const bulletsBottomReserve = showProfile ? profileSize : 0;

    return (
      <View style={[styles.root, { width, height, backgroundColor: theme.backgroundColor }]}>        
        {/* Title (top centered) */}
        <View style={{ position: 'absolute', left: safeMargin, right: safeMargin, top: safeMargin, alignItems: 'center', zIndex: 10 }}>
          <Text style={{ color: theme.textColor, fontSize: titleFont, fontWeight: '800', textAlign: 'center' }} numberOfLines={2}>
            {template.name}
          </Text>
        </View>

        {/* Left: Chart */}
        <View style={{ position: 'absolute', left: safeMargin + chartLeftFinal, top: chartTopFinal, width: leftW, height: colH, alignItems: 'flex-start', justifyContent: 'flex-start' }}>
          <View style={{ width: chartContainerSize, height: chartContainerSize, alignItems: 'flex-start', justifyContent: 'flex-start' }}>
            <PieChart template={template} size={pieSizeFit} showCurrentTime={false} showTimeLabels={true} showHourTicks={true} showBlockLabels={true} variant="pie" labelScale={blockLabelScale} timeLabelScale={timeScale} tickScale={tickScale} timeLabelRadialNudgePx={30} showOutlines={true} />
          </View>
        </View>

        {/* Right: Bullets */}
        <View style={{ position: 'absolute', left: bulletsLeftShifted, right: safeMargin, top: bulletsTopPx, bottom: safeMargin + bulletsBottomReserve, paddingRight: 0 }}>
          {clampedBullets.map((b, idx) => (
            <View key={idx} style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: Math.round(bulletFont * 0.5) }}>
              <Text style={{ color: theme.textColor, fontSize: bulletFont, lineHeight: Math.ceil(bulletFont * 1.6), paddingBottom: Math.max(2, Math.round(bulletFont * 0.1)), marginRight: 10 }}>•</Text>
              <Text style={{ color: theme.textColor, fontSize: bulletFont, lineHeight: Math.ceil(bulletFont * 1.6), paddingBottom: Math.max(2, Math.round(bulletFont * 0.1)), includeFontPadding: true, flexShrink: 1, flex: 1 }} numberOfLines={2}>
                {b}
              </Text>
            </View>
          ))}
        </View>

        {/* Bottom-right: Profile (optional) */}
        {showProfile && (
          <View style={{ position: 'absolute', right: safeMargin, bottom: safeMargin, flexDirection: 'row', alignItems: 'flex-end' }}>
            {profileImageUri ? (
              <Image source={{ uri: profileImageUri }} style={{ width: profileSize, height: profileSize, borderRadius: profileSize / 2, borderWidth: 2, borderColor: theme.accentColor || theme.textColor, backgroundColor: '#ddd' }} />
            ) : (
              <View style={{ width: profileSize, height: profileSize, borderRadius: profileSize / 2, backgroundColor: '#ccc', borderWidth: 2, borderColor: theme.accentColor || theme.textColor }} />
            )}
            {profileName ? (
              <Text style={{ marginLeft: 8, color: theme.textColor, fontSize: profileNameFont, fontWeight: '600' }} numberOfLines={1}>
                {profileName}
              </Text>
            ) : null}
          </View>
        )}
      </View>
    );
  }

  // story preset (1200×1600) - vertical stack
  const chartSize = Math.round(Math.min(width, Math.max(Math.round(height * 0.52), shortSide - 2 * safeMargin)));
  const desiredOuterStory = Math.round(shortSide * (2/3));
  const pieSizeStory = sizeForDesiredOuterWithLabels(desiredOuterStory);
  const gapY = Math.max(8, Math.round(safeMargin * 0.6));
  const contentTop = safeMargin + titleAreaH + Math.round(titleMaxFont * 0.15);
  const bulletsTop = contentTop + chartSize + gapY;
  const bulletsBottomReserve = showProfile ? profileSize : 0;
  const storyTitleFont = Math.max(18, Math.round(titleMaxFont * 0.9));
  const blockLabelScaleStory = 4;
  const bulletFontStory = Math.round(11 * blockLabelScaleStory);
  return (
    <View style={[styles.root, { width, height, backgroundColor: theme.backgroundColor }]}>      
      {/* Title (top centered) */}
      <View style={{ position: 'absolute', left: safeMargin, right: safeMargin, top: safeMargin, alignItems: 'center' }}>
        <Text style={{ color: theme.textColor, fontSize: storyTitleFont, fontWeight: '800', textAlign: 'center' }} numberOfLines={2}>
          {template.name}
        </Text>
      </View>

      {/* Chart below title, centered */}
      <View style={{ position: 'absolute', top: contentTop, left: (width - chartSize) / 2, width: chartSize, height: chartSize, alignItems: 'center', justifyContent: 'center' }}>
        <PieChart template={template} size={pieSizeStory} showCurrentTime={false} showTimeLabels={true} showHourTicks={true} showBlockLabels={true} variant="pie" labelScale={blockLabelScaleStory} timeLabelScale={4} tickScale={4} timeLabelRadialNudgePx={4} showOutlines={true} />
      </View>

      {/* Bullets below chart; reserve bottom for profile */}
      <View style={{ position: 'absolute', left: safeMargin, right: safeMargin, top: bulletsTop, bottom: safeMargin + bulletsBottomReserve, paddingRight: 0, justifyContent: 'center' }}>
        {clampedBullets.map((b, idx) => (
          <View key={idx} style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: Math.round(bulletFontStory * 0.5) }}>
            <Text style={{ color: theme.textColor, fontSize: bulletFontStory, lineHeight: Math.ceil(bulletFontStory * 1.6), paddingBottom: Math.max(2, Math.round(bulletFontStory * 0.1)), marginRight: 10 }}>•</Text>
            <Text style={{ color: theme.textColor, fontSize: bulletFontStory, lineHeight: Math.ceil(bulletFontStory * 1.6), paddingBottom: Math.max(2, Math.round(bulletFontStory * 0.1)), includeFontPadding: true, flexShrink: 1 }} numberOfLines={2}>
              {b}
            </Text>
          </View>
        ))}
      </View>

      {/* Bottom-right: Profile (optional) */}
      {showProfile && (
        <View style={{ position: 'absolute', right: safeMargin, bottom: safeMargin, flexDirection: 'row', alignItems: 'flex-end' }}>
          {profileImageUri ? (
            <Image source={{ uri: profileImageUri }} style={{ width: profileSize, height: profileSize, borderRadius: profileSize / 2, borderWidth: 2, borderColor: theme.accentColor || theme.textColor, backgroundColor: '#ddd' }} />
          ) : (
            <View style={{ width: profileSize, height: profileSize, borderRadius: profileSize / 2, backgroundColor: '#ccc', borderWidth: 2, borderColor: theme.accentColor || theme.textColor }} />
          )}
          {profileName ? (
            <Text style={{ marginLeft: 8, color: theme.textColor, fontSize: bodyFont, fontWeight: '600' }} numberOfLines={1}>
              {profileName}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    overflow: 'hidden',
  },
});

export default SharedImageRenderer;
