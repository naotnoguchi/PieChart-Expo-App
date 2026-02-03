import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Path, Text as SvgText, Line } from 'react-native-svg';
import { Template, Block, ChartSegment } from '../types';
import { timeToMinutes, calculateDuration, getCurrentTimeString, minutesToTime } from '../data/sampleData';

interface PieChartProps {
  template?: Template;
  size?: number;
  showCurrentTime?: boolean;
  animateKey?: number; // 親の再レンダリング毎に変わるキーでアニメ再生をトリガー
  showTimeLabels?: boolean; // 0,6,12,18などの時刻ラベル表示
  showHourTicks?: boolean;  // 外周の1時間ごとの目盛り表示
  showBlockLabels?: boolean; // ブロック名のテキスト表示
  ringScale?: number;       // 任意: ストローク幅を size * ringScale にする（例: 0.45）
  variant?: 'donut' | 'pie'; // 共有画像では 'pie' を使用して中央まで塗りつぶす
  labelScale?: number;      // ブロックラベルの拡大率（既定=1）
  timeLabelScale?: number;  // 時刻ラベルの縮尺（余白/フォントをスケール）
  tickScale?: number;       // 1時間目盛り長さの縮尺
  showOutlines?: boolean;   // 新規: ブロック外枠/外周枠線の表示（共有画像のみON）
  labelPositionRatio?: number; // ブロックラベルの半径位置（0=内側, 1=外側）。既定=0.5
  timeLabelPaddingScale?: number; // 時刻ラベル用の余白スケール（フォントサイズとは別に調整）。既定=1
  timeLabelRadialNudgePx?: number; // 新規: 時刻ラベルのみを外側へ微調整するピクセル量（他要素のサイズは不変）
  safetyMarginLevel?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9; // 段階的な安全マージン縮小（0=従来, 1..9=実験的にさらに縮小）
  emptyFillColor?: string;  // pieバリアント時の未設定領域のベース塗り（テンプレート作成画面用）
}

export const PieChart: React.FC<PieChartProps> = ({ 
  template, 
  size = 280, 
  showCurrentTime = true,
  animateKey,
  showTimeLabels = false,
  showHourTicks = false,
  showBlockLabels = true,
  ringScale,
  variant = 'donut',
  labelScale = 1,
  timeLabelScale = 1,
  tickScale = 1,
  showOutlines = false,
  labelPositionRatio = 0.5,
  timeLabelPaddingScale,
  timeLabelRadialNudgePx = 0,
  safetyMarginLevel = 0,
  emptyFillColor,
}) => {
  // サイズに応じて幾何をスケール
  const RING_COLOR = '#5DADE2'; // 穏やかな色（リング＆強調色）
  
  // 基本のストローク幅（サイズに応じて）
  const strokeWidth = (typeof ringScale === 'number' && ringScale > 0)
    ? Math.max(6, Math.round(size * ringScale))
    : (size >= 160 ? 60 : Math.max(6, Math.round(size * 0.45)));
  // 内側へのオフセットもサイズに応じて
  const innerRadiusOffset = size >= 160 ? 15 : Math.max(2, Math.round(size * 0.10));

  // 時刻ラベル用の必要余白を計算（スケール対応）
  const BASE_LABEL_OFFSET = 12; // ラベルと円グラフ外周の距離（基準）
  // 段階的な安全マージン（テキスト幅見積もりのみ）: 0→15px, 1→14px, 2→13px, 3→12px ... 7→0px
  const BASE_TEXT_WIDTH_STEPS = [15, 14, 13, 12, 10, 8, 4, 0, -2, -4] as const;
  const levelIdx = Math.max(0, Math.min(9, safetyMarginLevel ?? 0));
  const BASE_TEXT_WIDTH = BASE_TEXT_WIDTH_STEPS[levelIdx];
  // 余白用スケール（未指定時は timeLabelScale を用いる）
  const padScale = (typeof timeLabelPaddingScale === 'number' && timeLabelPaddingScale > 0)
    ? timeLabelPaddingScale
    : (typeof timeLabelScale === 'number' ? timeLabelScale : 1);
  const labelOffset = BASE_LABEL_OFFSET * padScale;
  const textWidth = BASE_TEXT_WIDTH * padScale;
  // ring inset is derived from geometry below to ensure gaps to donut and ticks
  
  // 円グラフの基本サイズとSVGサイズを計算（内容がはみ出さないように追加余白も考慮）
  const basePadding = showTimeLabels ? 20 : 4;
  const baseRadius = Math.max(1, size / 2 - basePadding);
  const baseOuter = baseRadius + strokeWidth / 2;
  
  // 追加の外側要素（進捗リングや目盛り）がある場合の最大半径（元の太さ=24pxに固定）
  const ringWidthPx = 24;
  // 目盛り長とギャップを元にリングを外側へ配置（ドーナツと目盛りに隙間を作る）
  const tickLenBase = Math.min(5, Math.max(2, labelOffset - 3));
  const tickLenScaled = tickLenBase * (typeof tickScale === 'number' ? tickScale : 1);
  const GAP_DONUT_RING = 4; // ドーナツ外周とリング内周の最小隙間
  const GAP_TICK_RING_INNER = 1; // 目盛り先端とリング内周の最小隙間
  const ringInsetPrev = levelIdx >= 9 ? -1 : (levelIdx >= 6 ? 0 : (levelIdx >= 4 ? 2 : 3));
  const ringInsetNew = Math.max(GAP_DONUT_RING, Math.round(tickLenScaled) + GAP_TICK_RING_INNER);
  const ringInset = ringInsetNew; // 以降は新しい inset を採用
  const ringRadius = baseOuter + ringInset + ringWidthPx / 2;
  const ringOuter = ringRadius;
  // 旧ロジックの有効オフセット（差分補正用）
  const minLabelTickGap = levelIdx >= 4 ? 0 : 1;
  const LABEL_TICK_GAP = Math.max(minLabelTickGap, Math.round(1.2 * (typeof timeLabelScale === 'number' ? timeLabelScale : 1)));
  const labelFontPx = 12 * (typeof timeLabelScale === 'number' ? timeLabelScale : 1);
  const EXTRA_RADIAL_GAP_COEFF_STEPS = [0.4, 0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0, 0, 0] as const;
  const extraGapCoeff = EXTRA_RADIAL_GAP_COEFF_STEPS[levelIdx];
  const EXTRA_RADIAL_GAP = Math.round(extraGapCoeff * labelFontPx);
  const oldEffectiveLabelOffset = showTimeLabels
    ? (showHourTicks
        ? Math.max(labelOffset, tickLenScaled) + LABEL_TICK_GAP + EXTRA_RADIAL_GAP
        : labelOffset + EXTRA_RADIAL_GAP)
    : 0;
  const newEffectiveLabelOffset = ringInset + ringWidthPx / 2; // ラベルはリングの中心線上
  const effectiveLabelOffset = newEffectiveLabelOffset; // 以降の配置計算は新オフセットを使用
  // extra の差分（旧 vs 新）
  const oldExtraByRing = Math.max(0, -basePadding + strokeWidth / 2 + ringInsetPrev + ringWidthPx / 2);
  const oldExtraByTicks = Math.max(0, -basePadding + strokeWidth / 2 + (showHourTicks ? tickLenScaled : 0));
  const oldExtra = Math.max(oldExtraByRing, oldExtraByTicks);
  const newExtraByRing = Math.max(0, -basePadding + strokeWidth / 2 + ringInset + ringWidthPx / 2);
  const newExtraByTicks = Math.max(0, -basePadding + strokeWidth / 2 + (showHourTicks ? tickLenScaled : 0));
  const newExtra = Math.max(newExtraByRing, newExtraByTicks);
  const deltaEff = newEffectiveLabelOffset - oldEffectiveLabelOffset;
  const deltaExtra = newExtra - oldExtra;
  const adjustedTextWidth = textWidth - (deltaEff + deltaExtra);
  const labelPadding = showTimeLabels ? (strokeWidth / 2 + newEffectiveLabelOffset + adjustedTextWidth) : 0; // ラベル非表示時は余白なし
  const tickOuter = baseOuter + (showHourTicks ? tickLenScaled : 0);
  
  const maxOuter = Math.max(
    baseOuter,
    showCurrentTime ? ringOuter : baseOuter,
    showHourTicks ? tickOuter : baseOuter,
  );
  
  const extraOuter = Math.max(0, maxOuter - size / 2);
  const svgSize = size + (labelPadding * 2) + (extraOuter * 2); // はみ出し分の余白も付与
  const centerX = svgSize / 2;
  const centerY = svgSize / 2;
  const radius = baseRadius;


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

  // ドーナツ型SVGパスを生成
  const createDonutArcPath = (
    centerX: number,
    centerY: number,
    innerRadius: number,
    outerRadius: number,
    startAngle: number,
    endAngle: number
  ): string => {
    const startAngleRad = (startAngle * Math.PI) / 180;
    const endAngleRad = (endAngle * Math.PI) / 180;
    
    // 外側の弧の開始点と終了点
    const outerX1 = centerX + outerRadius * Math.cos(startAngleRad);
    const outerY1 = centerY + outerRadius * Math.sin(startAngleRad);
    const outerX2 = centerX + outerRadius * Math.cos(endAngleRad);
    const outerY2 = centerY + outerRadius * Math.sin(endAngleRad);
    
    // 内側の弧の開始点と終了点
    const innerX1 = centerX + innerRadius * Math.cos(startAngleRad);
    const innerY1 = centerY + innerRadius * Math.sin(startAngleRad);
    const innerX2 = centerX + innerRadius * Math.cos(endAngleRad);
    const innerY2 = centerY + innerRadius * Math.sin(endAngleRad);
    
    const largeArcFlag = endAngle - startAngle > 180 ? 1 : 0;
    
    // ドーナツ形状のパスを作成
    return [
      `M ${outerX1} ${outerY1}`,
      `A ${outerRadius} ${outerRadius} 0 ${largeArcFlag} 1 ${outerX2} ${outerY2}`,
      `L ${innerX2} ${innerY2}`,
      `A ${innerRadius} ${innerRadius} 0 ${largeArcFlag} 0 ${innerX1} ${innerY1}`,
      'Z'
    ].join(' ');
  };

  // 中心まで塗りつぶす扇形パスを生成（フル円グラフ用）
  const createPieSectorPath = (
    cx: number,
    cy: number,
    outerRadius: number,
    startAngle: number,
    endAngle: number
  ): string => {
    const startRad = (startAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;
    const x1 = cx + outerRadius * Math.cos(startRad);
    const y1 = cy + outerRadius * Math.sin(startRad);
    const x2 = cx + outerRadius * Math.cos(endRad);
    const y2 = cy + outerRadius * Math.sin(endRad);
    const largeArcFlag = endAngle - startAngle > 180 ? 1 : 0;
    const sweepFlag = 1;
    return [
      `M ${cx} ${cy}`,
      `L ${x1} ${y1}`,
      `A ${outerRadius} ${outerRadius} 0 ${largeArcFlag} ${sweepFlag} ${x2} ${y2}`,
      'Z',
    ].join(' ');
  };

  // 現在時刻の針の位置を計算
  const getCurrentTimeAngle = (): number => {
    const currentTime = getCurrentTimeString();
    const currentMinutes = timeToMinutes(currentTime);
    return (currentMinutes / (24 * 60)) * 360 - 90; // 12時を上に配置
  };

  // 現在時刻に向けて外周バーを伸ばすアニメーション用の状態
  const [animProgress, setAnimProgress] = useState(0); // 0 -> 1
  const animReqRef = useRef<number | null>(null);

  useEffect(() => {
    if (!showCurrentTime) return;
    // 毎回リセットして2秒で再生
    setAnimProgress(0);
    if (animReqRef.current) {
      cancelAnimationFrame(animReqRef.current);
      animReqRef.current = null;
    }
    const durationMs = 2000;
    const start = Date.now();
    const step = () => {
      const elapsed = Date.now() - start;
      const p = Math.min(1, elapsed / durationMs);
      setAnimProgress(p);
      if (p < 1) {
        animReqRef.current = requestAnimationFrame(step);
      }
    };
    animReqRef.current = requestAnimationFrame(step);
    return () => {
      if (animReqRef.current) cancelAnimationFrame(animReqRef.current);
      animReqRef.current = null;
    };
  }, [template, size, showCurrentTime, animateKey]);

  // 外周に沿う現在時刻までのバー（アニメーション）
  const renderAnimatedCurrentTimeArc = () => {
    if (!showCurrentTime) return null;
    const currentTime = getCurrentTimeString();
    const currentMinutes = timeToMinutes(currentTime);
    const targetFraction = currentMinutes / (24 * 60); // 0..1
    if (targetFraction <= 0) return null;

    // リングはドーナツ外周の少し外側に配置してセグメントと被らない
    const ringWidth = ringWidthPx;
    const inset = ringInset; // 外周からの外側オフセット（安全マージン段階で調整）
    const base = radius + strokeWidth / 2; // ドーナツ外周中心
    const ringRadius = base + inset + ringWidth / 2;

    const circumference = 2 * Math.PI * ringRadius;

    const arcFraction = Math.max(0, Math.min(1, targetFraction * animProgress));
    const dashLen = Math.max(0.0001, circumference * arcFraction);
    const gapLen = Math.max(0, circumference - dashLen);

    return (
      <Circle
        cx={centerX}
        cy={centerY}
        r={ringRadius}
        fill="none"
        stroke={RING_COLOR}
        strokeWidth={ringWidth}
        strokeLinecap="round"
        strokeDasharray={[dashLen, gapLen]}
        // SVGは3時方向から開始するため、-90度回転して12時を起点にする
        transform={`rotate(-90 ${centerX} ${centerY})`}
      />
    );
  };

  // 外周リングのベース（常時表示）
  const renderProgressRingBase = () => {
    if (!showCurrentTime) return null;
    const ringWidth = ringWidthPx;
    const inset = ringInset;
    const base = radius + strokeWidth / 2;
    const ringRadius = base + inset + ringWidth / 2;
    return (
      <Circle
        cx={centerX}
        cy={centerY}
        r={ringRadius}
        fill="none"
        stroke="#E5E5EA"
        strokeWidth={ringWidth}
        transform={`rotate(-90 ${centerX} ${centerY})`}
      />
    );
  };

  // 先端マーカー（現在時刻位置を強調）
  const renderProgressMarker = () => {
    if (!showCurrentTime) return null;
    const currentTime = getCurrentTimeString();
    const currentMinutes = timeToMinutes(currentTime);
    const targetFraction = currentMinutes / (24 * 60);
    if (targetFraction <= 0) return null;

    const ringWidth = ringWidthPx;
    const inset = ringInset;
    const base = radius + strokeWidth / 2;
    const ringRadius = base + inset + ringWidth / 2;

    const fraction = Math.max(0, Math.min(1, targetFraction * animProgress));
    const angle = fraction * 360 - 90; // 12時起点
    const rad = (angle * Math.PI) / 180;
    const x = centerX + ringRadius * Math.cos(rad);
    const y = centerY + ringRadius * Math.sin(rad);

    const markerR = Math.max(5, ringWidth * 0.45);

    return (
      <>
        <Circle cx={x} cy={y} r={markerR + 2} fill="white" opacity={0.9} />
        <Circle cx={x} cy={y} r={markerR} fill={RING_COLOR} />
      </>
    );
  };

  // 過去領域の網掛けを描画（扇形・アニメーション）
  const renderPastOverlay = () => {
    if (!showCurrentTime) return null;

    const currentAngle = getCurrentTimeAngle();
    
    // 0時（-90度）から現在時刻までの扇形を作成
    const startAngle = -90; // 0時（12時を上に配置するため-90度）
    const endAngle = currentAngle;

    if (endAngle <= startAngle) return null; // 現在時刻が0時の場合は何も描画しない

    // アニメーション進捗に応じて終了角度を補間
    const animatedEndAngle = startAngle + (endAngle - startAngle) * animProgress;
    if (animatedEndAngle <= startAngle) return null;
    
    const startAngleRad = (startAngle * Math.PI) / 180;
    const endAngleRad = (animatedEndAngle * Math.PI) / 180;
    
    // 外側半径は色付き円グラフと同じ
    const outerRadius = radius + strokeWidth / 2;
    
    // 外側の弧の開始点と終了点
    const outerX1 = centerX + outerRadius * Math.cos(startAngleRad);
    const outerY1 = centerY + outerRadius * Math.sin(startAngleRad);
    const outerX2 = centerX + outerRadius * Math.cos(endAngleRad);
    const outerY2 = centerY + outerRadius * Math.sin(endAngleRad);
    
    const largeArcFlag = animatedEndAngle - startAngle > 180 ? 1 : 0;
    
    // 扇形のパスを作成（中心から外側半径まで）
    const pathData = [
      `M ${centerX} ${centerY}`, // 中心点から開始
      `L ${outerX1} ${outerY1}`, // 開始角度の外側点へ
      `A ${outerRadius} ${outerRadius} 0 ${largeArcFlag} 1 ${outerX2} ${outerY2}`, // 弧を描画
      'Z' // 中心点に戻る
    ].join(' ');
    
    return (
      <Path
        d={pathData}
        fill="rgba(128, 128, 128, 0.5)"
      />
    );
  };

  // 時刻ラベルを生成（外周に適切に配置）
  const createTimeLabels = () => {
    const labels = [] as React.ReactElement[];
    const hours = [6, 12, 18, 24]; // 統一: 6,12,18,24 を表示
    for (const hour of hours) {
      const h = hour % 24; // 24は0時と同じ位置に配置
      const angle = (h / 24) * 360 - 90;
      const angleRad = (angle * Math.PI) / 180;
      const labelRadius = radius + strokeWidth / 2 + effectiveLabelOffset + (typeof timeLabelRadialNudgePx === 'number' ? timeLabelRadialNudgePx : 0); // ラベルのみ少し外側へ
      const x = centerX + labelRadius * Math.cos(angleRad);
      const y = centerY + labelRadius * Math.sin(angleRad);
      labels.push(
        <SvgText
          key={hour}
          x={x}
          y={y}
          fontSize={12 * (typeof timeLabelScale === 'number' ? timeLabelScale : 1)}
          fill="#666"
          textAnchor="middle"
          alignmentBaseline="middle"
          fontWeight="500"
        >
          {hour}
        </SvgText>
      );
    }
    return labels;
  };

  // 1時間ごとの目盛り（外周の短い目盛り・太め、全て同一スタイル）
  const createHourTicks = () => {
    const ticks = [] as React.ReactElement[];
    const base = radius + strokeWidth / 2;
    // 短く・太く。ラベル半径より十分内側に止める
    const r1 = base + 1; // ドーナツ外周のすぐ外側から
    const tickLenBase = Math.min(5, Math.max(2, labelOffset - 3));
    const tickLen = tickLenBase * (typeof tickScale === 'number' ? tickScale : 1);
    const tickStroke = Math.max(2, Math.round(2 * (typeof tickScale === 'number' ? tickScale : 1)));
    const r2 = base + tickLen; // スケール適用後の目盛り長さ
    for (let hour = 0; hour < 24; hour++) {
      const angle = (hour / 24) * 360 - 90;
      const angleRad = (angle * Math.PI) / 180;
      const x1 = centerX + r1 * Math.cos(angleRad);
      const y1 = centerY + r1 * Math.sin(angleRad);
      const x2 = centerX + r2 * Math.cos(angleRad);
      const y2 = centerY + r2 * Math.sin(angleRad);
      ticks.push(
        <Line
          key={`tick-${hour}`}
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke="#2C2C2E"
          strokeWidth={tickStroke}
          opacity={0.3}
          strokeLinecap="round"
        />
      );
    }
    return ticks;
  };

  // ブロックラベルを生成
  const createBlockLabels = (segments: ChartSegment[]) => {
    return segments.map((segment) => {
      // ブロックが小さすぎる場合はラベルを表示しない
      if (segment.duration < 60) return null; // 1時間未満のブロックはラベル非表示
      
      const midAngle = (segment.startAngle + segment.endAngle) / 2;
      const midAngleRad = (midAngle * Math.PI) / 180;
      // ラベルの半径位置（0=内側,1=外側）。variant によって解釈を切替:
      // - donut: 内側ドーナツ端→外側ドーナツ端 を 0..1
      // - pie:   円の中心→外周 を 0..1（中央寄せが効く）
      const innerRadius = radius - strokeWidth / 2 - innerRadiusOffset;
      const outerRadius = radius + strokeWidth / 2;
      const ratio = Math.max(0, Math.min(1, labelPositionRatio));
      const labelRadius = (variant === 'pie')
        ? (outerRadius * ratio)
        : (innerRadius + (outerRadius - innerRadius) * ratio);
      const x = centerX + labelRadius * Math.cos(midAngleRad);
      const y = centerY + labelRadius * Math.sin(midAngleRad);
      
      return (
        <SvgText
          key={segment.blockId}
          x={x}
          y={y}
          fontSize={11 * labelScale}
          fill="white"
          textAnchor="middle"
          alignmentBaseline="middle"
          fontWeight="600"
          stroke="rgba(0,0,0,0.3)"
          strokeWidth="0.5"
        >
          {segment.name}
        </SvgText>
      );
    }).filter(Boolean);
  };

  // 現在時刻ブロックの強調判定（現在角度がどのセグメントに含まれるか）
  const findCurrentSegment = (segments: ChartSegment[]) => {
    const angle = getCurrentTimeAngle();
    // 各セグメントに対して角度を正規化して包含判定
    for (const seg of segments) {
      let start = seg.startAngle;
      let end = seg.endAngle;
      let a = angle;
      // 角度を連続空間で比較できるよう調整
      if (a < start) a += 360;
      if (end < start) end += 360;
      if (a >= start && a <= end) {
        return seg;
      }
    }
    return null;
  };

  // アニメーション終了後に現在時刻のブロックを強調表示
  const renderCurrentSegmentHighlight = (segments: ChartSegment[]) => {
    if (animProgress < 1) return null; // アニメ完了時のみ
    const seg = findCurrentSegment(segments);
    if (!seg) return null;

    const innerR = radius - strokeWidth / 2 - innerRadiusOffset;
    const outerR = radius + strokeWidth / 2;
    const d = createDonutArcPath(centerX, centerY, innerR, outerR, seg.startAngle, seg.endAngle);

    // 太めの白ストロークで輪郭強調（塗りは透過）
    return (
      <Path
        d={d}
        fill="none"
        stroke={RING_COLOR}
        strokeWidth={6}
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity={0.95}
      />
    );
  };

  // 現在時刻の針表示は廃止（要件変更のため未使用）
  const renderCurrentTimeHand = () => null;

  // 中央のカウントアップ時計（00:00 → 現在時刻、2秒）
  const renderCenterClock = () => {
    if (!showCurrentTime) return null;
    const nowStr = getCurrentTimeString();
    const targetMinutes = timeToMinutes(nowStr);
    const displayMinutes = Math.round(targetMinutes * animProgress);
    const displayStr = `${Math.floor(displayMinutes / 60)}:${String(displayMinutes % 60).padStart(2, '0')}`;
    return (
      <View pointerEvents="none" style={styles.centerOverlay}>
        <Text style={styles.centerClock}>{displayStr}</Text>
      </View>
    );
  };

  // 中央テキストを現在時刻の矢印と被らないように配置
  const renderCenterText = (templateName: string) => {
    if (!showCurrentTime) {
      // 現在時刻表示がない場合は中央に配置
      return (
        <View style={styles.centerText}>
          <Text style={styles.centerSubtitle}>{templateName}</Text>
        </View>
      );
    }

    const currentAngle = getCurrentTimeAngle();
    // 角度を0-360度の範囲に正規化
    const normalizedAngle = ((currentAngle + 90) % 360 + 360) % 360;
    
    // 矢印が上向き（270度±90度、つまり180-360度）の時は下にずらす
    // 矢印が下向き（90度±90度、つまり0-180度）の時は上にずらす
    const isArrowPointingUp = normalizedAngle >= 180;
    const offsetY = isArrowPointingUp ? 15 : -15; // 上向きの時は下に、下向きの時は上に

    return (
      <View style={[styles.centerText, { transform: [{ translateY: offsetY }] }]}>
        <Text style={styles.centerSubtitle}>{templateName}</Text>
      </View>
    );
  };

  if (!template || !template.blocks.length) {
    return (
      <View style={[styles.container, { width: svgSize, height: svgSize }]}>
        <Svg width={svgSize} height={svgSize}>
          {variant === 'pie' && emptyFillColor ? (
            <Circle
              cx={centerX}
              cy={centerY}
              r={radius + strokeWidth / 2}
              fill={emptyFillColor}
            />
          ) : (
            <Circle
              cx={centerX}
              cy={centerY}
              r={radius - innerRadiusOffset / 2}
              fill="none"
              stroke="#E5E5EA"
              strokeWidth={strokeWidth + innerRadiusOffset}
            />
          )}

          {/* 外周の枠線（空データ時: 共有画像プレビュー/生成時のみ） */}
          {showOutlines && (
            <Circle
              cx={centerX}
              cy={centerY}
              r={radius + strokeWidth / 2}
              fill="none"
              stroke="#000"
              strokeWidth={Math.max(1, Math.round(size * 0.01))}
              opacity={0.4}
            />
          )}
          
          {/* 過去領域の網掛け */}
          {renderPastOverlay()}

          {/* 進捗リング（ベースとアニメーション） */}
          {renderProgressRingBase()}
          {renderAnimatedCurrentTimeArc()}
          {renderProgressMarker()}
          
          {/* 1時間ごとの目盛り */}
          {showHourTicks && createHourTicks()}
          
          {/* 時刻ラベル */}
          {showTimeLabels && createTimeLabels()}
        </Svg>

        {renderCenterClock()}
      </View>
    );
  }

  const segments = createChartSegments(template.blocks);

  return (
    <View style={[styles.container, { width: svgSize, height: svgSize }]}>
      <Svg width={svgSize} height={svgSize}>
        {/* 背景の円 */}
        {variant === 'pie' ? (
          emptyFillColor ? (
            <Circle
              cx={centerX}
              cy={centerY}
              r={radius + strokeWidth / 2}
              fill={emptyFillColor}
            />
          ) : null
        ) : (
          <Circle
            cx={centerX}
            cy={centerY}
            r={radius - innerRadiusOffset / 2}
            fill="none"
            stroke="#F2F2F7"
            strokeWidth={strokeWidth + innerRadiusOffset}
          />
        )}
        
        {/* ブロックセグメント（塗り） */}
        {segments.map((segment) => (
          <Path
            key={segment.blockId}
            d={variant === 'pie'
              ? createPieSectorPath(
                  centerX,
                  centerY,
                  radius + strokeWidth / 2,
                  segment.startAngle,
                  segment.endAngle
                )
              : createDonutArcPath(
                  centerX,
                  centerY,
                  radius - strokeWidth / 2 - innerRadiusOffset, // 内側半径を小さく
                  radius + strokeWidth / 2, // 外側半径
                  segment.startAngle,
                  segment.endAngle
                )
            }
            fill={segment.color}
            opacity={0.8}
          />
        ))}

        {/* ブロックセグメントの外枠（共有画像のみ） */}
        {showOutlines && segments.map((segment) => (
          <Path
            key={`stroke-${segment.blockId}`}
            d={variant === 'pie'
              ? createPieSectorPath(
                  centerX,
                  centerY,
                  radius + strokeWidth / 2,
                  segment.startAngle,
                  segment.endAngle
                )
              : createDonutArcPath(
                  centerX,
                  centerY,
                  radius - strokeWidth / 2 - innerRadiusOffset,
                  radius + strokeWidth / 2,
                  segment.startAngle,
                  segment.endAngle
                )
            }
            fill="none"
            stroke="#000"
            strokeWidth={Math.max(1, Math.round(size * 0.01))}
            strokeLinejoin="round"
            strokeLinecap="round"
            opacity={0.35}
          />
        ))}

        {/* 外周の枠線（共有画像のみ） */}
        {showOutlines && (
          <Circle
            cx={centerX}
            cy={centerY}
            r={radius + strokeWidth / 2}
            fill="none"
            stroke="#000"
            strokeWidth={Math.max(1, Math.round(size * 0.01))}
            opacity={0.4}
          />
        )}

        {/* 過去領域の網掛け */}
        {variant !== 'pie' && renderPastOverlay()}

        {/* 現在時刻ブロックの強調（アニメ後） */}
        {variant !== 'pie' && renderCurrentSegmentHighlight(segments)}

        {/* 進捗リング（ベースとアニメーション） */}
        {variant !== 'pie' && renderProgressRingBase()}
        {variant !== 'pie' && renderAnimatedCurrentTimeArc()}
        {variant !== 'pie' && renderProgressMarker()}

        {/* ブロックラベル */}
        {showBlockLabels && createBlockLabels(segments)}

        {/* 1時間ごとの目盛り */}
        {showHourTicks && createHourTicks()}

        {/* 時刻ラベル */}
        {showTimeLabels && createTimeLabels()}
      </Svg>

      {renderCenterClock()}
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
  centerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  centerClock: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111',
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