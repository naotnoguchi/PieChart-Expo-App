import React, { useRef, useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert, SafeAreaView, Modal, ScrollView, PanResponder, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Block, BlockType } from '../types';
import { PieChart } from './PieChart';
import { HighlightedTimeSlot } from './HighlightedTimeSlot';
import Svg, { Line as SvgLine, Circle as SvgCircle, Rect as SvgRect, Text as SvgText } from 'react-native-svg';
import { TimeSlot, createBlockFromTimeSlot, calculateTimeSlotFromPosition, timeToMinutes, minutesToTime, calculateDuration } from '../utils/timeSlotCalculator';
import { useBlockTypes } from '../context/BlockTypesContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface DragDropTemplateCreatorProps {
  visible: boolean;
  onClose: () => void;
  onSave: (templateName: string, blocks: Block[]) => void;
  initialName?: string;
  initialBlocks?: Block[];
}

export function DragDropTemplateCreator({ 
  visible, 
  onClose, 
  onSave,
  initialName,
  initialBlocks,
}: DragDropTemplateCreatorProps) {
  const [templateName, setTemplateName] = useState('');
  const [blocks, setBlocks] = useState<Block[]>([]);
  // カスタムブロックタイプ関連の状態
  const [customTypes, setCustomTypes] = useState<BlockType[]>([]);
  const [showAddTypeModal, setShowAddTypeModal] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeColor, setNewTypeColor] = useState<string | null>(null);

  // 初期値（編集時）を反映
  useEffect(() => {
    if (visible) {
      setTemplateName(initialName ?? '');
      setBlocks(initialBlocks ?? []);
      setSelectedBlockId(null);
      setIsHandleDragging(false);
      setActiveHandle(null);
      setIsBlockDragging(false);
      dragMoveRef.current = null;
      // カスタムタイプ関連の初期化（テンプレートごとにリセット）
      setCustomTypes([]);
      setShowAddTypeModal(false);
      setNewTypeName('');
      setNewTypeColor(null);
      // テンプレート名編集モーダルも初期化
      setShowNameEditModal(false);
      setTempName('');
    }
  }, [visible, initialName, initialBlocks]);

  // フォームをリセット
  const resetForm = () => {
    setTemplateName('');
    setBlocks([]);
    setDraggedBlock(null);
    setIsDragging(false);
    setHighlightedTimeSlot(null);
    setPendingDrag(null);
    setSelectedBlockId(null);
    setActiveHandle(null);
    setIsHandleDragging(false);
    setIsBlockDragging(false);
    dragMoveRef.current = null;
    // カスタムタイプ関連のリセット
    setCustomTypes([]);
    setShowAddTypeModal(false);
    setNewTypeName('');
    setNewTypeColor(null);
    // テンプレート名編集のリセット
    setShowNameEditModal(false);
    setTempName('');
  };

  // モーダルを閉じる処理
  const handleClose = () => {
    const hasChanges = templateName.trim() !== '' || blocks.length > 0;
    
    if (hasChanges) {
      Alert.alert(
        "入力内容が失われます",
        "入力した内容が保存されずに失われますが、よろしいですか？",
        [
          {
            text: "キャンセル",
            style: "cancel"
          },
          {
            text: "閉じる",
            style: "destructive",
            onPress: () => {
              resetForm();
              onClose();
            }
          }
        ]
      );
    } else {
      resetForm();
      onClose();
    }
  };

  // テンプレートを保存
  const handleSave = () => {
    if (!templateName.trim()) {
      Alert.alert("エラー", "テンプレート名を入力してください");
      return;
    }
    if (blocks.length === 0) {
      Alert.alert("エラー", "少なくとも1つのブロックを追加してください");
      return;
    }
    
    onSave(templateName.trim(), blocks);
    
    Alert.alert(
      "保存完了", 
      `テンプレート「${templateName}」を保存しました`,
      [{ 
        text: "OK", 
        onPress: () => {
          resetForm();
          onClose();
        }
      }]
    );
  };

  // ブロックをドロップした時の処理
  const handleDrop = (timeSlot: TimeSlot, blockType: BlockType) => {
    // 時間が重複するブロックがないかチェック
    const newBlock = createBlockFromTimeSlot(timeSlot, blockType);
    const hasOverlap = blocks.some(existingBlock => {
      return isTimeOverlap(existingBlock.startTime, existingBlock.endTime, newBlock.startTime, newBlock.endTime);
    });

    if (hasOverlap) {
      Alert.alert(
        "時間が重複しています",
        "既存のブロックと時間が重複しています。重複するブロックを削除してから追加しますか？",
        [
          {
            text: "キャンセル",
            style: "cancel"
          },
          {
            text: "削除して追加",
            onPress: () => {
              // 重複するブロックを削除
              const filteredBlocks = blocks.filter(existingBlock => {
                return !isTimeOverlap(existingBlock.startTime, existingBlock.endTime, newBlock.startTime, newBlock.endTime);
              });
              setBlocks([...filteredBlocks, newBlock]);
            }
          }
        ]
      );
    } else {
      setBlocks(prev => [...prev, newBlock]);
    }
  };

  // ブロックを削除
  const handleDeleteBlock = (blockId: string) => {
    Alert.alert(
      "ブロックを削除",
      "このブロックを削除しますか？",
      [
        {
          text: "キャンセル",
          style: "cancel"
        },
        {
          text: "削除",
          style: "destructive",
          onPress: () => {
            setBlocks(prev => prev.filter(block => block.id !== blockId));
            // 編集状態をクリア
            if (selectedBlockId === blockId) {
              setSelectedBlockId(null);
              setIsHandleDragging(false);
              setActiveHandle(null);
            }
          }
        }
      ]
    );
  };

  // 時間重複チェック関数
  const isTimeOverlap = (start1: string, end1: string, start2: string, end2: string): boolean => {
    const parseTime = (time: string) => {
      const [hours, minutes] = time.split(':').map(Number);
      return hours * 60 + minutes;
    };

    const start1Min = parseTime(start1);
    const end1Min = parseTime(end1);
    const start2Min = parseTime(start2);
    const end2Min = parseTime(end2);

    // 日またぎの処理
    const adjustedEnd1 = end1Min <= start1Min ? end1Min + 24 * 60 : end1Min;
    const adjustedEnd2 = end2Min <= start2Min ? end2Min + 24 * 60 : end2Min;

    return start1Min < adjustedEnd2 && start2Min < adjustedEnd1;
  };

  // ==== ドラッグ制御・チャート測定用の状態 ====
  const [isDragging, setIsDragging] = useState(false);
  const [draggedBlock, setDraggedBlock] = useState<BlockType | null>(null);
  const [dragPos, setDragPos] = useState({ x: 0, y: 0 }); // 画面(page)座標
  const [ghostW, setGhostW] = useState(120);
  const [ghostH, setGhostH] = useState(40);
  const DRAG_GHOST_GAP = 24;
  const [highlightedTimeSlot, setHighlightedTimeSlot] = useState<TimeSlot | null>(null);
  const [pendingDrag, setPendingDrag] = useState<{ bt: BlockType; startX: number; startY: number } | null>(null);
  // 編集モード関連
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [activeHandle, setActiveHandle] = useState<'start' | 'end' | null>(null);
  const [isHandleDragging, setIsHandleDragging] = useState(false);
  // ブロック本体ドラッグ用
  const [isBlockDragging, setIsBlockDragging] = useState(false);
  const dragMoveRef = useRef<{ anchor0: number; prevAnchor: number; start0: number; end0: number; totalDelta: number } | null>(null);

  const chartAreaRef = useRef<View>(null); // セクション全体（幅測定用）
  const chartWrapperRef = useRef<View>(null); // 実際のSVGラッパ（座標測定用）
  const [chartWindowPos, setChartWindowPos] = useState({ x: 0, y: 0 }); // 画面上の左上座標（wrapper基準）
  const [chartWidth, setChartWidth] = useState(0);
  const [wrapperMeasured, setWrapperMeasured] = useState(false);
  // 削除ボタンのヒットテスト用に、ラッパー座標系での矩形を保持
  const deleteBtnRectRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  useEffect(() => {
    if (!selectedBlockId) deleteBtnRectRef.current = null;
  }, [selectedBlockId]);

  const onChartLayout = (e?: any) => {
    // chartAreaの幅を取得してPieサイズを算出する（onLayout優先、fallbackにmeasureInWindow）
    const w = e?.nativeEvent?.layout?.width;
    if (typeof w === 'number' && !Number.isNaN(w)) {
      setChartWidth(w);
      return;
    }
    chartAreaRef.current?.measureInWindow((_x, _y, width, _height) => {
      setChartWidth(width);
    });
  };

  const onChartWrapperLayout = () => {
    // 実際に描画されるSVGラッパの座標を取得（ドラッグ座標変換用）
    // measure() の pageX/pageY は PanResponder の pageX/pageY と同一座標系（root view基準）
    chartWrapperRef.current?.measure((_x, _y, _w, _h, pageX, pageY) => {
      setChartWindowPos({ x: pageX, y: pageY });
      setWrapperMeasured(true);
    });
  };

  // Geometry synchronized with PieChart.tsx to avoid clipping/off-center in preview
  // Preview settings: showCurrentTime=false, showTimeLabels=true, showHourTicks=true
  const BASE_LABEL_OFFSET = 12;
  const BASE_TEXT_WIDTH_STEPS = [15, 14, 13, 12, 10, 8, 4, 0, -2, -4] as const;
  const SAFETY_LEVEL: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 = 9;
  const basePadding = 20; // labels on

  // Solve pieSize and strokeWidth self‑consistently (match PieChart geometry)
  const computeGeom = (containerW: number) => {
    const timeLabelScale = 1;
    const tickScale = 1;
    const padScale = timeLabelScale; // PieChart defaults
    const ringWidthPx = 24;
    // Initial guess
    let size = Math.max(140, Math.floor(containerW));
    let stroke = size >= 160 ? 60 : Math.max(6, Math.round(size * 0.45));
    for (let i = 0; i < 6; i++) {
      stroke = size >= 160 ? 60 : Math.max(6, Math.round(size * 0.45));
      const labelOffset = BASE_LABEL_OFFSET * padScale;
      const baseTextWidth = BASE_TEXT_WIDTH_STEPS[SAFETY_LEVEL] * padScale;
      const tickLenBase = Math.min(5, Math.max(2, labelOffset - 3));
      const tickLen = tickLenBase * tickScale;
      // New ring inset based on gaps (used for label radial position only in preview)
      const GAP_DONUT_RING = 4;
      const GAP_TICK_RING_INNER = 1;
      const ringInsetPrev = SAFETY_LEVEL >= 9 ? -1 : (SAFETY_LEVEL >= 6 ? 0 : (SAFETY_LEVEL >= 4 ? 2 : 3));
      const ringInsetNew = Math.max(GAP_DONUT_RING, Math.round(tickLen) + GAP_TICK_RING_INNER);
      // Label gap and extra radial gap (old baseline)
      const minLabelTickGap = SAFETY_LEVEL >= 4 ? 0 : 1;
      const LABEL_TICK_GAP = Math.max(minLabelTickGap, Math.round(1.2 * timeLabelScale));
      const labelFontPx = 12 * timeLabelScale;
      const EXTRA_RADIAL_GAP_COEFF_STEPS = [0.4, 0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0, 0, 0] as const;
      const extraGapCoeff = EXTRA_RADIAL_GAP_COEFF_STEPS[SAFETY_LEVEL];
      const EXTRA_RADIAL_GAP = Math.round(extraGapCoeff * labelFontPx);
      // Old vs New effective label offset
      const oldEffectiveLabelOffset = Math.max(labelOffset, tickLen) + LABEL_TICK_GAP + EXTRA_RADIAL_GAP;
      const newEffectiveLabelOffset = ringInsetNew + ringWidthPx / 2;
      // Old vs New extra (outer protrusion). In preview (no ring), ticks govern extraOuter.
      const oldExtraByRing = Math.max(0, -basePadding + stroke / 2 + ringInsetPrev + ringWidthPx / 2);
      const oldExtraByTicks = Math.max(0, -basePadding + stroke / 2 + tickLen);
      const oldExtra = Math.max(oldExtraByRing, oldExtraByTicks);
      const newExtraByRing = Math.max(0, -basePadding + stroke / 2 + ringInsetNew + ringWidthPx / 2);
      const newExtraByTicks = Math.max(0, -basePadding + stroke / 2 + tickLen);
      const newExtra = Math.max(newExtraByRing, newExtraByTicks);
      const deltaEff = newEffectiveLabelOffset - oldEffectiveLabelOffset;
      const deltaExtra = newExtra - oldExtra;
      const adjustedTextWidth = baseTextWidth - (deltaEff + deltaExtra);
      const labelPadIter = stroke / 2 + newEffectiveLabelOffset + adjustedTextWidth;
      // In preview, extraOuter uses ticks only (no ring)
      const extraIter = Math.max(0, -basePadding + stroke / 2 + tickLen);
      // Update size to fit container
      size = Math.max(140, Math.max(0, containerW - 2 * labelPadIter - 2 * extraIter));
    }
    // Final geometry with last stroke/size
    const labelOffsetF = BASE_LABEL_OFFSET * padScale;
    const baseTextWidthF = BASE_TEXT_WIDTH_STEPS[SAFETY_LEVEL] * padScale;
    const tickLenBaseF = Math.min(5, Math.max(2, labelOffsetF - 3));
    const tickLenF = tickLenBaseF * tickScale;
    const ringInsetPrevF = SAFETY_LEVEL >= 9 ? -1 : (SAFETY_LEVEL >= 6 ? 0 : (SAFETY_LEVEL >= 4 ? 2 : 3));
    const ringInsetNewF = Math.max(4, Math.round(tickLenF) + 1);
    const minLabelTickGapF = SAFETY_LEVEL >= 4 ? 0 : 1;
    const LABEL_TICK_GAP_F = Math.max(minLabelTickGapF, Math.round(1.2 * timeLabelScale));
    const labelFontPxF = 12 * timeLabelScale;
    const EXTRA_RADIAL_GAP_COEFF_STEPS_F = [0.4, 0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0, 0, 0] as const;
    const extraGapCoeffF = EXTRA_RADIAL_GAP_COEFF_STEPS_F[SAFETY_LEVEL];
    const EXTRA_RADIAL_GAP_F = Math.round(extraGapCoeffF * labelFontPxF);
    const oldEffectiveLabelOffsetF = Math.max(labelOffsetF, tickLenF) + LABEL_TICK_GAP_F + EXTRA_RADIAL_GAP_F;
    const newEffectiveLabelOffsetF = ringInsetNewF + ringWidthPx / 2;
    const oldExtraByRingF = Math.max(0, -basePadding + stroke / 2 + ringInsetPrevF + ringWidthPx / 2);
    const oldExtraByTicksF = Math.max(0, -basePadding + stroke / 2 + tickLenF);
    const oldExtraF = Math.max(oldExtraByRingF, oldExtraByTicksF);
    const newExtraByRingF = Math.max(0, -basePadding + stroke / 2 + ringInsetNewF + ringWidthPx / 2);
    const newExtraByTicksF = Math.max(0, -basePadding + stroke / 2 + tickLenF);
    const newExtraF = Math.max(newExtraByRingF, newExtraByTicksF);
    const deltaEffF = newEffectiveLabelOffsetF - oldEffectiveLabelOffsetF;
    const deltaExtraF = newExtraF - oldExtraF;
    const adjustedTextWidthF = baseTextWidthF - (deltaEffF + deltaExtraF);
    const labelPad = stroke / 2 + newEffectiveLabelOffsetF + adjustedTextWidthF;
    const extraOuter = Math.max(0, -basePadding + stroke / 2 + tickLenF); // ticks only
    const svgSz = size + 2 * labelPad + 2 * extraOuter;
    const innerOffset = size >= 160 ? 15 : Math.max(2, Math.round(size * 0.10));
    const baseR = Math.max(1, size / 2 - basePadding);
    const r = baseR;
    const innerR = r - stroke / 2 - innerOffset;
    const outerR = r + stroke / 2;
    return { size, stroke, innerOffset, labelPad, extra: extraOuter, svgSz, baseR, r, innerR, outerR };
  };

  const geom = computeGeom(chartWidth);
  const pieSize = geom.size;
  const strokeWidth = geom.stroke;
  const innerRadiusOffset = geom.innerOffset;
  const labelPadding = geom.labelPad;
  const extraOuter = geom.extra;
  const svgSize = geom.svgSz;
  const baseRadius = geom.baseR;
  const radius = geom.r;
  const centerX = svgSize / 2;
  const centerY = svgSize / 2;
  const innerRadius = geom.innerR;
  const outerRadius = geom.outerR;
  // For pie interaction, treat inner radius as 0 (full wedge)
  const innerRadiusEff = 0;

  // ==== 角度・時間ヘルパー ====
  const minutesFromAngle = (angleDeg: number) => {
    // PieChart基準: startAngle = minutes/1440*360 - 90
    // 逆変換: minutes = ((angle + 90) % 360) / 360 * 1440
    const norm = ((angleDeg + 90) % 360 + 360) % 360;
    return (norm / 360) * 24 * 60;
  };

  const angleFromMinutes = (mins: number) => {
    return (mins / (24 * 60)) * 360 - 90;
  };

  const snapMinutes = (mins: number, step = 5) => {
    const mod = (mins % (24 * 60) + 24 * 60) % (24 * 60);
    const snapped = Math.round(mod / step) * step;
    return snapped % (24 * 60);
  };

  const durationBetween = (startMin: number, endMin: number) => {
    // end may be next day
    let d = endMin - startMin;
    if (d < 0) d += 24 * 60;
    return d;
  };

  const formatDuration = (mins: number) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0 && m > 0) return `${h}時間${m}分`;
    if (h > 0) return `${h}時間`;
    return `${m}分`;
  };

  // 各ブロック（種類）ごとの合計時間（分）を集計
  const totalsByType = useMemo(() => {
    const map = new Map<string, { name: string; color: string; minutes: number }>();
    for (const b of blocks) {
      const key = `${b.name}|${b.color}`; // 名前+色でグルーピング
      const dur = calculateDuration(b.startTime, b.endTime);
      if (!map.has(key)) map.set(key, { name: b.name, color: b.color, minutes: 0 });
      const rec = map.get(key)!;
      rec.minutes += dur;
    }
    // 表示は降順（長い順）
    return Array.from(map.values()).sort((a, b) => b.minutes - a.minutes);
  }, [blocks]);

  // カラーパレット（固定）
  const COLOR_PALETTE: string[] = [
    '#FF3B30', '#FF9500', '#FFCC00', '#34C759', '#007AFF', '#5856D6', '#AF52DE', '#FF2D92',
    '#5AC8FA', '#FFD60A', '#BF5AF2', '#64D2FF', '#30D158', '#FF9F0A', '#A2845E', '#8E8E93',
    '#7D7AFF', '#6B8E23', '#2E8B57', '#20B2AA', '#FF7F50', '#DC143C', '#00CED1', '#1E90FF'
  ];
  
  // グローバル＋ローカル（重複色は除外）
  const { blockTypes, addType } = useBlockTypes();
  const insets = useSafeAreaInsets();
  const availableBlockTypes = useMemo(() => {
    const merged: BlockType[] = [...blockTypes];
    for (const ct of customTypes) {
      if (!merged.some(t => t.color.toLowerCase() === ct.color.toLowerCase())) {
        merged.push(ct);
      }
    }
    return merged;
  }, [blockTypes, customTypes]);

  // 既に使用中の色（プリセット/カスタムのタイプ単位）
  const usedColors = useMemo(() => {
    const set = new Set<string>();
    for (const t of availableBlockTypes) set.add(t.color.toLowerCase());
    // 既存ブロックで使われている色も抑止（編集時の一貫性確保）
    for (const b of blocks) set.add(b.color.toLowerCase());
    return set;
  }, [availableBlockTypes, blocks]);

  // Safe area aware bottom chips sizing
  const CHIPS_BASE_HEIGHT = 64; // previous container height
  const CHIPS_BASE_PAD = 8;     // previous implicit bottom padding used
  const chipsPad = Math.max(CHIPS_BASE_PAD, Math.max(0, insets.bottom));
  const chipsHeight = CHIPS_BASE_HEIGHT + Math.max(0, chipsPad - CHIPS_BASE_PAD);

  // 選択可能な色（未使用のみ）
  const selectableColors = useMemo(() => {
    return COLOR_PALETTE.filter(c => !usedColors.has(c.toLowerCase()));
  }, [usedColors]);

  // ドラッグ保留開始（chipsのonPressInから呼ぶ）
  const startPendingDrag = (bt: BlockType, pageX: number, pageY: number) => {
    setPendingDrag({ bt, startX: pageX, startY: pageY });
    setHighlightedTimeSlot(null);
  };

  const endDrag = () => {
    setIsDragging(false);
    setDraggedBlock(null);
    setHighlightedTimeSlot(null);
  };

  // カスタムブロックタイプ追加モーダルのハンドラ
  const handleSaveAddType = async () => {
    const name = newTypeName.trim();
    if (!name) {
      Alert.alert('エラー', 'ブロックタイプ名を入力してください');
      return;
    }
    if (!newTypeColor) {
      Alert.alert('エラー', '色を選択してください');
      return;
    }
    // 重複色の最終チェック（UI側でも念のため）
    if (usedColors.has(newTypeColor.toLowerCase())) {
      Alert.alert('エラー', 'この色は既に使用されています');
      return;
    }
    const newType: BlockType = {
      id: `custom-${Date.now()}`,
      name,
      color: newTypeColor,
      icon: 'pricetag-outline',
      isDefault: false,
    };
    try {
      await addType(newType);
      setShowAddTypeModal(false);
      setNewTypeName('');
      setNewTypeColor(null);
      // customTypes は使用しない（グローバルへ即時反映）
    } catch (e: any) {
      Alert.alert('エラー', e?.message ?? 'ブロックタイプの追加に失敗しました');
    }
  };

  const handleCancelAddType = () => {
    setShowAddTypeModal(false);
    setNewTypeName('');
    setNewTypeColor(null);
  };

  const chipPanResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_evt, gestureState) => {
      if (isDragging) return true;
      if (!pendingDrag) return false;
      const { dx, dy } = gestureState;
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);
      // 垂直方向の意図が明確なときだけドラッグを開始（水平スクロールはScrollViewに譲る）
      return absDy > 6 && absDy > absDx * 1.2;
    },
    onPanResponderGrant: (evt) => {
      // Re-measure wrapper to avoid stale origins after layout changes
      chartWrapperRef.current?.measure((_x, _y, _w, _h, pageX, pageY) => {
        setChartWindowPos({ x: pageX, y: pageY });
        setWrapperMeasured(true);
      });
      if (pendingDrag && !isDragging) {
        setDraggedBlock(pendingDrag.bt);
        setIsDragging(true);
        setPendingDrag(null);
        setDragPos({ x: evt.nativeEvent.pageX, y: evt.nativeEvent.pageY });
      }
    },
    onPanResponderMove: (evt) => {
      if (!isDragging || !wrapperMeasured) return;
      const pageX = evt.nativeEvent.pageX;
      const pageY = evt.nativeEvent.pageY;
      setDragPos({ x: pageX, y: pageY });

      // チャートのローカル座標（chartWrapper の左上を基準に変換）
      const localX = pageX - chartWindowPos.x;
      const localY = pageY - chartWindowPos.y;

      // ドーナツ領域内か？
      const dx = localX - centerX;
      const dy = localY - centerY;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist >= innerRadiusEff && dist <= outerRadius) {
        const slot = calculateTimeSlotFromPosition(localX, localY, centerX, centerY);
        setHighlightedTimeSlot(slot);
      } else {
        setHighlightedTimeSlot(null);
      }
    },
    onPanResponderRelease: () => {
      if (isDragging && draggedBlock && highlightedTimeSlot) {
        handleDrop(highlightedTimeSlot, draggedBlock);
      }
      endDrag();
    },
    onPanResponderTerminate: () => {
      endDrag();
    },
  });

  // ==== セグメント計算 ====
  const segments = blocks.map(b => {
    const startMin = timeToMinutes(b.startTime);
    const dur = calculateDuration(b.startTime, b.endTime);
    const startAngle = (startMin / (24 * 60)) * 360 - 90;
    const endAngle = startAngle + (dur / (24 * 60)) * 360;
    return { block: b, startAngle, endAngle, duration: dur };
  });

  const normDeg = (deg: number) => ((deg + 360) % 360);
  const toNorm = (deg: number) => ((deg + 90) % 360 + 360) % 360; // Pie->0 at 12:00
  const angleContains = (angleNorm: number, startAngle: number, endAngle: number) => {
    const startNorm = toNorm(startAngle);
    const durDeg = normDeg(endAngle - startAngle);
    const endNorm = (startNorm + durDeg) % 360;
    if (durDeg === 0) return false;
    if (startNorm <= endNorm) return angleNorm >= startNorm && angleNorm <= endNorm;
    return angleNorm >= startNorm || angleNorm <= endNorm;
  };

  const hitTestBlock = (lx: number, ly: number): Block | null => {
    const dx = lx - centerX; const dy = ly - centerY;
    const dist = Math.sqrt(dx*dx + dy*dy);
    if (!(dist >= innerRadiusEff && dist <= outerRadius)) return null;
    const ang = Math.atan2(dy, dx) * 180 / Math.PI; // Pie angle basis
    const angleNorm = ((ang + 90) % 360 + 360) % 360;
    for (let i=0; i<segments.length; i++) {
      const s = segments[i];
      if (angleContains(angleNorm, s.startAngle, s.endAngle)) return s.block;
    }
    return null;
  };

  const midRadius = (innerRadiusEff + outerRadius) / 2;
  const handleRad = outerRadius * 0.75;
  const handlePixRadius = 12;

  const polarToXY = (r: number, deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: centerX + r * Math.cos(rad), y: centerY + r * Math.sin(rad) };
  };

  const getSelectedSegment = () => {
    if (!selectedBlockId) return null;
    return segments.find(s => s.block.id === selectedBlockId) || null;
  };

  // 5分刻みの時間調整ユーティリティ（0-1439 に正規化）
  const adjustByMinutes = (baseMin: number, delta: number) => {
    const day = 24 * 60;
    const v = baseMin + delta;
    return ((v % day) + day) % day;
  };

  // 選択中ブロックの開始を±分だけ調整（最小5分継続を維持）
  const nudgeSelectedStart = (delta: number) => {
    if (!selectedBlockId) return;
    setBlocks(prev => prev.map(b => {
      if (b.id !== selectedBlockId) return b;
      const s = timeToMinutes(b.startTime);
      const e = timeToMinutes(b.endTime);
      const sNew = adjustByMinutes(s, delta);
      if (durationBetween(sNew, e) < 5) return b;
      return { ...b, startTime: minutesToTime(sNew) };
    }));
  };

  // 選択中ブロックの終了を±分だけ調整（最小5分継続を維持）
  const nudgeSelectedEnd = (delta: number) => {
    if (!selectedBlockId) return;
    setBlocks(prev => prev.map(b => {
      if (b.id !== selectedBlockId) return b;
      const s = timeToMinutes(b.startTime);
      const e = timeToMinutes(b.endTime);
      const eNew = adjustByMinutes(e, delta);
      if (durationBetween(s, eNew) < 5) return b;
      return { ...b, endTime: minutesToTime(eNew) };
    }));
  };

  const isNearHandle = (lx: number, ly: number) => {
    const seg = getSelectedSegment();
    if (!seg) return { near: null as ('start'|'end'|null) };
    const startPt = polarToXY(handleRad, seg.startAngle);
    const endPt = polarToXY(handleRad, seg.endAngle);
    const ds = Math.hypot(lx - startPt.x, ly - startPt.y);
    const de = Math.hypot(lx - endPt.x, ly - endPt.y);
    if (ds <= handlePixRadius * 1.4 && ds <= de) return { near: 'start' as const };
    if (de <= handlePixRadius * 1.4 && de < ds) return { near: 'end' as const };
    return { near: null as ('start'|'end'|null) };
  };

  // 削除ボタン領域ヒット確認
  const isInDeleteButton = (lx: number, ly: number) => {
    const r = deleteBtnRectRef.current;
    if (!r) return false;
    return lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h;
  };

  // 編集用PanResponder（ハンドルドラッグ/タップ選択/本体ドラッグ）
  const editPanResponder = PanResponder.create({
    onStartShouldSetPanResponder: (evt) => {
      if (isDragging) return false;
      const lx = evt.nativeEvent.locationX;
      const ly = evt.nativeEvent.locationY;
      if (isInDeleteButton(lx, ly)) return false; // 削除ボタンへのタップは子に委譲
      return true;
    },
    onMoveShouldSetPanResponder: (evt) => {
      if (isDragging) return false;
      const lx = evt.nativeEvent.locationX;
      const ly = evt.nativeEvent.locationY;
      if (isInDeleteButton(lx, ly)) return false;
      return true;
    },
    onPanResponderGrant: (evt) => {
      if (isDragging) return;
      const lx = evt.nativeEvent.locationX;
      const ly = evt.nativeEvent.locationY;
      if (isInDeleteButton(lx, ly)) return; // ボタン上なら何もしない
      // まずハンドル付近か
      const near = isNearHandle(lx, ly).near;
      if (near) {
        setActiveHandle(near);
        setIsHandleDragging(true);
        return;
      }
      // ハンドル以外：選択中ブロック本体上なら、本体ドラッグを開始
      if (selectedBlockId) {
        const hit = hitTestBlock(lx, ly);
        if (hit && hit.id === selectedBlockId) {
          const ang = Math.atan2(ly - centerY, lx - centerX) * 180 / Math.PI; // Pie angle
          const anchor = snapMinutes(minutesFromAngle(ang));
          const sel = hit; // selected block
          const s0 = timeToMinutes(sel.startTime);
          let e0 = timeToMinutes(sel.endTime);
          if (e0 <= s0) e0 += 24 * 60; // 跨ぎ対応
          dragMoveRef.current = { anchor0: anchor, prevAnchor: anchor, start0: s0, end0: e0, totalDelta: 0 };
          setIsBlockDragging(true);
          setActiveHandle(null);
          setIsHandleDragging(false);
          return;
        }
      }
    },
    onPanResponderMove: (evt) => {
      if (isDragging) return;
      const lx = evt.nativeEvent.locationX;
      const ly = evt.nativeEvent.locationY;
      // 本体ドラッグ中
      if (isBlockDragging && selectedBlockId && dragMoveRef.current) {
        const ang = Math.atan2(ly - centerY, lx - centerX) * 180 / Math.PI; // Pie angle
        const anchor = snapMinutes(minutesFromAngle(ang));
        let delta = anchor - dragMoveRef.current.prevAnchor;
        if (delta > 720) delta -= 1440;
        if (delta < -720) delta += 1440;
        if (delta !== 0) {
          dragMoveRef.current.totalDelta += delta;
          dragMoveRef.current.prevAnchor = anchor;
          const sNew = ((dragMoveRef.current.start0 + dragMoveRef.current.totalDelta) % (24 * 60) + (24 * 60)) % (24 * 60);
          const eNew = ((dragMoveRef.current.end0 + dragMoveRef.current.totalDelta) % (24 * 60) + (24 * 60)) % (24 * 60);
          setBlocks(prev => prev.map(b => {
            if (b.id !== selectedBlockId) return b;
            return { ...b, startTime: minutesToTime(sNew), endTime: minutesToTime(eNew) };
          }));
        }
        return;
      }
      // ハンドルドラッグ中
      if (!isHandleDragging || !selectedBlockId) return;
      const ang = Math.atan2(ly - centerY, lx - centerX) * 180 / Math.PI; // Pie angle
      const mins = snapMinutes(minutesFromAngle(ang));
      setBlocks(prev => prev.map(b => {
        if (b.id !== selectedBlockId) return b;
        const otherMin = activeHandle === 'start' ? timeToMinutes(b.endTime) : timeToMinutes(b.startTime);
        const newMin = mins;
        // 最小5分
        const dur = activeHandle === 'start' ? durationBetween(newMin, otherMin) : durationBetween(timeToMinutes(b.startTime), newMin);
        if (dur < 5) return b; // 更新しない
        if (activeHandle === 'start') {
          return { ...b, startTime: minutesToTime(newMin) };
        } else {
          return { ...b, endTime: minutesToTime(newMin) };
        }
      }));
    },
    onPanResponderRelease: (evt) => {
      if (isDragging) return;
      if (isBlockDragging) {
        // ブロック本体ドラッグ終了。移動がなければ「タップ」として扱い、選択解除を許可。
        const noMove = !dragMoveRef.current || dragMoveRef.current.totalDelta === 0;
        setIsBlockDragging(false);
        if (noMove && selectedBlockId) {
          const lx = evt.nativeEvent.locationX;
          const ly = evt.nativeEvent.locationY;
          if (!isInDeleteButton(lx, ly)) {
            const hit = hitTestBlock(lx, ly);
            if (hit && hit.id === selectedBlockId) {
              // 選択中ブロックをタップ: 編集モード解除
              dragMoveRef.current = null;
              setSelectedBlockId(null);
              return;
            }
          }
        }
        // 移動があった場合はここで終了（選択状態は維持）
        if (!noMove) {
          dragMoveRef.current = null;
          return;
        }
        // noMove だがタップが選択ブロック以外/外側だった場合はこの後の通常タップ処理へフォールスルー
        dragMoveRef.current = null;
      }
      if (isHandleDragging) {
        setIsHandleDragging(false);
        setActiveHandle(null);
        return;
      }
      // タップとみなしてヒットテスト（選択トグル対応）
      const lx = evt.nativeEvent.locationX;
      const ly = evt.nativeEvent.locationY;
      if (isInDeleteButton(lx, ly)) return; // ボタン上はここで終わり
      const hit = hitTestBlock(lx, ly);
      if (hit) {
        if (selectedBlockId && hit.id === selectedBlockId) {
          // 既に選択中のブロックをタップ: 編集モード解除
          setSelectedBlockId(null);
        } else {
          setSelectedBlockId(hit.id);
        }
      } else {
        setSelectedBlockId(null);
      }
    },
    onPanResponderTerminate: () => {
      if (isBlockDragging) {
        setIsBlockDragging(false);
        dragMoveRef.current = null;
      }
      setIsHandleDragging(false);
      setActiveHandle(null);
    },
  });

  // プレビュー用テンプレート名
  const previewName = templateName || 'プレビュー';

  // テンプレート名編集モーダルの状態
  const [showNameEditModal, setShowNameEditModal] = useState(false);
  const [tempName, setTempName] = useState('');
  const [showTotalsModal, setShowTotalsModal] = useState(false);
  // 編集情報パネルの予約高（チャートの位置ズレ防止用）
  const [editInfoReservedHeight, setEditInfoReservedHeight] = useState(52);
  const openNameEdit = () => {
    setTempName(templateName);
    setShowNameEditModal(true);
  };
  const cancelNameEdit = () => {
    setShowNameEditModal(false);
    setTempName('');
  };
  const saveNameEdit = () => {
    const n = tempName.trim();
    if (!n) {
      Alert.alert('エラー', 'テンプレート名を入力してください');
      return;
    }
    setTemplateName(n);
    setShowNameEditModal(false);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
      <SafeAreaView style={styles.container} {...chipPanResponder.panHandlers}>
        {/* ヘッダー */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleClose} style={styles.headerSideLeft}>
            <Text style={styles.cancelText}>キャンセル</Text>
          </TouchableOpacity>
          <View style={styles.headerTitleContainer} pointerEvents="none">
            <Text style={styles.headerTitle}>テンプレート作成</Text>
          </View>
          <TouchableOpacity onPress={handleSave} style={styles.headerSideRight}>
            <Text style={styles.saveText}>保存</Text>
          </TouchableOpacity>
        </View>

        {/* テンプレート名（ヘッダー直下に固定表示） */}
        <View style={styles.nameSection}>
          <TextInput
            style={styles.nameInput}
            placeholder="テンプレート名を入力"
            placeholderTextColor="#999"
            value={templateName}
            onChangeText={setTemplateName}
          />
        </View>

        {/* 円グラフ（フル幅） */}
        <View style={styles.contentArea}>
          
          <View
            ref={chartAreaRef}
            onLayout={onChartLayout}
            style={styles.chartSection}
          >
          {/* 合計時間表示ボタン（チャート内右下に配置） */}
          <TouchableOpacity style={styles.totalsChartBtn} onPress={() => setShowTotalsModal(true)} accessibilityLabel="合計時間を表示">
            <Ionicons name="time-outline" size={18} color="#333" />
          </TouchableOpacity>
          <View ref={chartWrapperRef} onLayout={onChartWrapperLayout} style={{ width: svgSize, height: svgSize }} {...editPanResponder.panHandlers}>
            <PieChart
              template={{ id: 'preview', name: previewName, blocks, createdAt: '', updatedAt: '' }}
              size={pieSize}
              showCurrentTime={false}
              showTimeLabels={true}
              showHourTicks={true}
              safetyMarginLevel={9}
              variant="pie"
              labelPositionRatio={0.75}
              labelScale={1.15}
              emptyFillColor="#F2F2F7"
            />

            {/* ハイライトオーバーレイ（チップドラッグ中）*/}
            {highlightedTimeSlot && draggedBlock && (
              <HighlightedTimeSlot
                timeSlot={highlightedTimeSlot}
                blockType={draggedBlock}
                centerX={centerX}
                centerY={centerY}
                innerRadius={innerRadiusEff}
                outerRadius={outerRadius}
                svgSize={svgSize}
                avoidRect={{
                  x: dragPos.x - ghostW / 2 - chartWindowPos.x,
                  y: dragPos.y - ghostH - DRAG_GHOST_GAP - chartWindowPos.y - 36,
                  w: ghostW,
                  h: ghostH + 36 + 6,
                  margin: 8,
                }}
                anchorRect={{
                  x: dragPos.x - ghostW / 2 - chartWindowPos.x,
                  y: dragPos.y - ghostH - DRAG_GHOST_GAP - chartWindowPos.y,
                  w: ghostW,
                  h: ghostH,
                  gap: 8,
                }}
              />
            )}

            {/* 編集モードオーバーレイ（開始/終了ハンドル） */}
            {selectedBlockId && (() => {
              const seg = getSelectedSegment();
              if (!seg) return null;
              const color = seg.block.color;
              const startInner = polarToXY(innerRadiusEff, seg.startAngle);
              const startOuter = polarToXY(outerRadius, seg.startAngle);
              const endInner = polarToXY(innerRadiusEff, seg.endAngle);
              const endOuter = polarToXY(outerRadius, seg.endAngle);
              const startMid = polarToXY(handleRad, seg.startAngle);
              const endMid = polarToXY(handleRad, seg.endAngle);
              const startBadge = { x: startMid.x, y: startMid.y - (handlePixRadius + 6 + 12) };
              const endBadge = { x: endMid.x, y: endMid.y - (handlePixRadius + 6 + 12) };
              const badgeW = 62;
              const badgeH = 24;
              const startIsActive = activeHandle === 'start' && isHandleDragging;
              const endIsActive = activeHandle === 'end' && isHandleDragging;
              // 削除ボタンの位置計算（ブロック中央角の少し外側）
              const midAngle = (seg.startAngle + seg.endAngle) / 2;
              const btnRadius = outerRadius + 26;
              const btnCenter = polarToXY(btnRadius, midAngle);
              const btnSize = 36;
              const btnLeft = btnCenter.x - btnSize / 2;
              const btnTop = btnCenter.y - btnSize / 2;
              // パンレスポンダ用のヒット領域を更新（ローカル座標系）
              deleteBtnRectRef.current = { x: btnLeft, y: btnTop, w: btnSize, h: btnSize };
              return (
                <>
                  <Svg style={StyleSheet.absoluteFill as any} width={svgSize} height={svgSize} pointerEvents="none">
                    {/* boundary lines */}
                    <SvgLine x1={startInner.x} y1={startInner.y} x2={startOuter.x} y2={startOuter.y} stroke={color} strokeWidth={3} strokeDasharray="6 4" />
                    <SvgLine x1={endInner.x} y1={endInner.y} x2={endOuter.x} y2={endOuter.y} stroke={color} strokeWidth={3} strokeDasharray="6 4" />
                    {/* handles */}
                    <SvgCircle cx={startMid.x} cy={startMid.y} r={handlePixRadius} fill="#fff" stroke={color} strokeWidth={startIsActive ? 4 : 3} />
                    <SvgCircle cx={endMid.x} cy={endMid.y} r={handlePixRadius} fill="#fff" stroke={color} strokeWidth={endIsActive ? 4 : 3} />

                    {/* time badges near handles */}
                    <SvgRect x={startBadge.x - badgeW / 2} y={startBadge.y - badgeH / 2} width={badgeW} height={badgeH} rx={6} ry={6} fill="#ffffff" stroke={color} strokeWidth={startIsActive ? 2.2 : 1.5} opacity={0.95} />
                    <SvgText x={startBadge.x} y={startBadge.y + 4} fontSize={12} fill="#333" textAnchor="middle" alignmentBaseline="middle" fontWeight={startIsActive ? '700' : '600'}>{seg.block.startTime}</SvgText>

                    <SvgRect x={endBadge.x - badgeW / 2} y={endBadge.y - badgeH / 2} width={badgeW} height={badgeH} rx={6} ry={6} fill="#ffffff" stroke={color} strokeWidth={endIsActive ? 2.2 : 1.5} opacity={0.95} />
                    <SvgText x={endBadge.x} y={endBadge.y + 4} fontSize={12} fill="#333" textAnchor="middle" alignmentBaseline="middle" fontWeight={endIsActive ? '700' : '600'}>{seg.block.endTime}</SvgText>
                  </Svg>

                  {/* 削除ボタン（編集モード時） */}
                  <Pressable
                    accessibilityLabel="ブロックを削除"
                    style={[styles.deleteBtn, { left: btnLeft, top: btnTop, borderColor: color }]}
                    onPress={() => handleDeleteBlock(seg.block.id)}
                  >
                    <Ionicons name="trash-outline" size={18} color="#FF3B30" />
                  </Pressable>
                </>
              );
            })()}
          </View>
        </View>
      </View>

        {/* 編集情報パネル（選択時）: 常に領域を確保してレイアウトのズレを防止 */}
        <View style={[styles.editInfoPanelWrapper, { height: editInfoReservedHeight }]} />

        {/* 編集情報パネル（選択時・オーバーレイ）: 画面下部チップ直上に吸着 */}
        {selectedBlockId && (() => {
          const seg = getSelectedSegment();
          if (!seg) return null;
          return (
            <View pointerEvents="box-none" style={[styles.editInfoPanelOverlay, { bottom: chipsHeight }]}>
              <View
                style={[styles.editInfoPanel, styles.editInfoPanelNoMargin]}
                onLayout={(e) => {
                  const h = Math.ceil(e.nativeEvent.layout.height);
                  if (Number.isFinite(h) && Math.abs(h - editInfoReservedHeight) > 1) {
                    setEditInfoReservedHeight(h);
                  }
                }}
              >
                {/* Row 1: Start and End side-by-side (each as a vertical column) */}
                <View style={styles.editInfoTopRow}>
                  <View style={styles.timeCol}>
                    <Text style={[styles.editInfoLabel, { marginBottom: 4 }]}>開始</Text>
                    <View style={styles.timeAdjustGroup}>
                      <Pressable accessibilityLabel="開始時刻を5分戻す" style={styles.adjustBtn} onPress={() => nudgeSelectedStart(-5)}>
                        <Text style={styles.adjustBtnText}>−</Text>
                      </Pressable>
                      <Text style={[styles.editInfoValue, (activeHandle === 'start' && isHandleDragging) ? styles.editInfoActive : null]}>{seg.block.startTime}</Text>
                      <Pressable accessibilityLabel="開始時刻を5分進める" style={styles.adjustBtn} onPress={() => nudgeSelectedStart(5)}>
                        <Text style={styles.adjustBtnText}>＋</Text>
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.timeCol}>
                    <Text style={[styles.editInfoLabel, { marginBottom: 4 }]}>終了</Text>
                    <View style={styles.timeAdjustGroup}>
                      <Pressable accessibilityLabel="終了時刻を5分戻す" style={styles.adjustBtn} onPress={() => nudgeSelectedEnd(-5)}>
                        <Text style={styles.adjustBtnText}>−</Text>
                      </Pressable>
                      <Text style={[styles.editInfoValue, (activeHandle === 'end' && isHandleDragging) ? styles.editInfoActive : null]}>{seg.block.endTime}</Text>
                      <Pressable accessibilityLabel="終了時刻を5分進める" style={styles.adjustBtn} onPress={() => nudgeSelectedEnd(5)}>
                        <Text style={styles.adjustBtnText}>＋</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>

              </View>
            </View>
          );
        })()}

        {/* 下部固定チップ用スペーサー（絶対配置のチップ分の高さを確保） */}
        <View style={{ height: chipsHeight, width: '100%' }} />

        {/* 下部: 横スクロールのプリセットチップ（画面下部に固定） */}
        <View style={[styles.chipsSection, { paddingBottom: chipsPad, height: chipsHeight }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
            style={styles.chipsScroll}
            scrollEnabled={!isDragging}
          >
            {availableBlockTypes.map(bt => (
              <Pressable
                key={bt.id}
                style={[styles.chip, { borderColor: bt.color }]}
                onPressIn={(e) => {
                  const { pageX, pageY } = e.nativeEvent;
                  startPendingDrag(bt, pageX, pageY);
                }}
                onPressOut={() => {
                  if (!isDragging) setPendingDrag(null);
                }}
              >
                <View style={[styles.dot, { backgroundColor: bt.color }]} />
                <Text style={styles.chipText}>{bt.name}</Text>
              </Pressable>
            ))}
            {/* 追加チップ */}
            <Pressable
              accessibilityLabel="ブロックタイプを追加"
              style={[styles.chip, styles.addChip]}
              onPress={() => setShowAddTypeModal(true)}
            >
              <Ionicons name="add" size={18} color="#007AFF" style={{ marginRight: 6 }} />
              <Text style={[styles.chipText, { color: '#007AFF' }]}>タイプ追加</Text>
            </Pressable>
          </ScrollView>
        </View>

        {/* ドラッグ中だけ表示する全画面オーバーレイ（イベント捕捉＆ゴースト表示） */}
        {isDragging && (
          <View style={styles.dragOverlay} {...chipPanResponder.panHandlers}>
            {draggedBlock && (
              <View
                pointerEvents="none"
                style={[
                  styles.ghost,
                  {
                    left: dragPos.x - ghostW / 2,
                    top: dragPos.y - ghostH - DRAG_GHOST_GAP,
                    borderColor: draggedBlock.color,
                  },
                ]}
                onLayout={(e) => {
                  const { width, height } = e.nativeEvent.layout;
                  if (Number.isFinite(width) && width > 0 && Math.abs(width - ghostW) > 1) setGhostW(Math.ceil(width));
                  if (Number.isFinite(height) && height > 0 && Math.abs(height - ghostH) > 1) setGhostH(Math.ceil(height));
                }}
              >
                <View style={[styles.dot, { backgroundColor: draggedBlock.color }]} />
                <Text style={styles.chipText}>{draggedBlock.name}</Text>
              </View>
            )}
          </View>
        )}
        {/* テンプレート名編集モーダル */}
        <Modal
          visible={showNameEditModal}
          animationType="fade"
          transparent
          onRequestClose={cancelNameEdit}
        >
          <View style={styles.addTypeModalBackdrop}>
            <View style={styles.addTypeModalContent}>
              <Text style={styles.addTypeTitle}>テンプレート名を編集</Text>
              <TextInput
                style={styles.addTypeInput}
                placeholder="テンプレート名を入力"
                placeholderTextColor="#999"
                value={tempName}
                onChangeText={setTempName}
              />
              <View style={styles.addTypeActions}>
                <TouchableOpacity style={[styles.modalBtn, styles.cancelBtn]} onPress={cancelNameEdit}>
                  <Text style={styles.cancelBtnText}>キャンセル</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalBtn, styles.saveBtn, (!tempName.trim()) && styles.saveBtnDisabled]}
                  onPress={saveNameEdit}
                  disabled={!tempName.trim()}
                >
                  <Text style={styles.saveBtnText}>保存</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* 合計時間モーダル */}
        <Modal
          visible={showTotalsModal}
          animationType="fade"
          transparent
          onRequestClose={() => setShowTotalsModal(false)}
        >
          <View style={styles.addTypeModalBackdrop}>
            <View style={styles.addTypeModalContent}>
              <Text style={styles.addTypeTitle}>合計時間</Text>
              {totalsByType.length === 0 ? (
                <Text style={styles.emptyText}>ブロックがありません</Text>
              ) : (
                <ScrollView
                  style={styles.totalsScroll}
                  contentContainerStyle={[styles.totalsContent, { paddingBottom: insets.bottom + 8 }]}
                  showsVerticalScrollIndicator
                >
                  {totalsByType.map((t) => (
                    <View key={`${t.name}|${t.color}`} style={styles.totalsRow}>
                      <View style={styles.totalsLeft}>
                        <View style={[styles.totalsDot, { backgroundColor: t.color }]} />
                        <Text style={styles.totalsName}>{t.name}</Text>
                      </View>
                      <Text style={styles.totalsValue}>{formatDuration(t.minutes)}</Text>
                    </View>
                  ))}
                </ScrollView>
              )}
              <View style={styles.addTypeActions}>
                <TouchableOpacity style={[styles.modalBtn, styles.cancelBtn]} onPress={() => setShowTotalsModal(false)}>
                  <Text style={styles.cancelBtnText}>閉じる</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* ブロックタイプ追加モーダル */}
        <Modal
          visible={showAddTypeModal}
          animationType="fade"
          transparent
          onRequestClose={handleCancelAddType}
        >
          <View style={styles.addTypeModalBackdrop}>
            <View style={styles.addTypeModalContent}>
              <Text style={styles.addTypeTitle}>ブロックタイプを追加</Text>
              <TextInput
                style={styles.addTypeInput}
                placeholder="タイプ名"
                placeholderTextColor="#999"
                value={newTypeName}
                onChangeText={setNewTypeName}
              />
              <Text style={styles.addTypeSubTitle}>色を選択</Text>
              {selectableColors.length === 0 ? (
                <Text style={styles.paletteEmptyText}>使用可能な色がありません</Text>
              ) : (
                <View style={styles.colorGrid}>
                  {selectableColors.map((c) => (
                    <Pressable
                      key={c}
                      style={[styles.colorItem, { backgroundColor: c }, newTypeColor === c ? styles.colorItemSelected : null]}
                      onPress={() => setNewTypeColor(c)}
                      accessibilityLabel={`色 ${c}`}
                    />
                  ))}
                </View>
              )}
              <View style={styles.addTypeActions}>
                <TouchableOpacity style={[styles.modalBtn, styles.cancelBtn]} onPress={handleCancelAddType}>
                  <Text style={styles.cancelBtnText}>キャンセル</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalBtn, styles.saveBtn, (!newTypeName.trim() || !newTypeColor) && styles.saveBtnDisabled]}
                  onPress={handleSaveAddType}
                  disabled={!newTypeName.trim() || !newTypeColor}
                >
                  <Text style={styles.saveBtnText}>追加</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  contentArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  header: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5ea',
  },
  cancelText: {
    fontSize: 17,
    color: '#007AFF',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  saveText: {
    fontSize: 17,
    color: '#007AFF',
    fontWeight: '600',
    textAlign: 'right',
  },
  headerTitleContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSide: {
    width: 80,
  },
  headerSideLeft: {
    width: 80,
    alignItems: 'flex-start',
  },
  headerSideRight: {
    width: 80,
    alignItems: 'flex-end',
  },
  nameSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5ea',
  },
  nameInput: {
    fontSize: 16,
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e5ea',
  },
  // テンプレート名バー（円グラフ上部の余白に中央配置）
  nameBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'transparent',
    position: 'absolute',
    top: 20,
    left: 0,
    right: 0,
    zIndex: 1,
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameText: {
    fontSize: 18,
    color: '#333',
    fontWeight: '600',
    marginRight: 4,
    flex: 1,
    textAlign: 'center',
  },
  nameTextPlaceholder: {
    color: '#999',
    fontWeight: '500',
  },
  nameEditBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  totalsBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    marginLeft: 4,
  },
  totalsChartBtn: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    borderWidth: 1,
    borderColor: '#e5e5ea',
    zIndex: 2,
  },
  chartSection: {
    backgroundColor: 'transparent',
    marginHorizontal: 0,
    marginTop: 0,
    paddingVertical: 0,
    borderRadius: 0,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  chipsSection: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 64,
    justifyContent: 'center',
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#e5e5ea',
    zIndex: 10,
  },
  chipsScroll: {
    height: '100%',
  },
  chipsRow: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 0,
    height: 40,
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    marginRight: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  chipText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  editInfoPanel: {
    marginHorizontal: 12,
    marginTop: 8,
    backgroundColor: 'white',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e5ea',
    paddingHorizontal: 12,
    paddingVertical: 10,
    position: 'relative',
  },
  // 常に確保する編集情報パネルの外側ラッパー（非表示時も高さを維持）
  editInfoPanelWrapper: {
    marginHorizontal: 12,
    marginTop: 8,
    justifyContent: 'flex-end',
  },
  editInfoPanelOverlay: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 9,
  },
  // 内側のパネルからは外側余白を除去して二重余白を回避
  editInfoPanelNoMargin: {
    marginHorizontal: 0,
    marginTop: 0,
  },
  // 2段構成: 上段（開始/終了を左右に並べる）
  editInfoTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 0,
    marginBottom: 8,
  },
  // 上段の各カラム（縦並び: ラベル → 調整グループ）
  timeCol: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  editInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  editInfoLabel: {
    fontSize: 12,
    color: '#666',
    marginHorizontal: 6,
  },
  editInfoValue: {
    fontSize: 16,
    color: '#333',
    fontWeight: '700',
    marginHorizontal: 6,
  },
  editInfoActive: {
    color: '#007AFF',
  },
  timeAdjustGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e5ea',
    paddingHorizontal: 6,
    paddingVertical: 4,
    backgroundColor: '#fff',
  },
  adjustBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f2f3f5',
    borderWidth: 1,
    borderColor: '#e5e5ea',
    marginHorizontal: 4,
  },
  adjustBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#007AFF',
    lineHeight: 18,
  },
  blocksList: {
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#e5e5ea',
    padding: 12,
    maxHeight: 160,
  },
  blocksListTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    color: '#333',
  },
  emptyText: {
    fontSize: 13,
    color: '#999',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  blocksContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  blockItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e5e5ea',
    marginRight: 8,
    marginBottom: 8,
  },
  blockColor: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  blockItemName: {
    fontSize: 12,
    fontWeight: '500',
    marginRight: 8,
    color: '#333',
  },
  blockItemTime: {
    fontSize: 10,
    color: '#666',
    marginRight: 8,
  },
  deleteHint: {
    fontSize: 9,
    color: '#999',
    fontStyle: 'italic',
  },
  dragOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
  },
  ghost: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
  },
  deleteBtn: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 3,
    elevation: 2,
  },
  totalsSection: {
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#e5e5ea',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  totalsTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    color: '#333',
  },
  totalsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  totalsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  totalsDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  totalsName: {
    fontSize: 14,
    color: '#333',
  },
  totalsValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#333',
  },
  totalsScroll: {
    maxHeight: 220,
  },
  totalsContent: {
    paddingBottom: 24,
  },
  // 追加: タイプ追加チップ
  addChip: {
    borderColor: '#007AFF',
    backgroundColor: '#f0f7ff',
  },
  // 追加: カスタムタイプ追加モーダル
  addTypeModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  addTypeModalContent: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e5e5ea',
  },
  addTypeTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
    marginBottom: 12,
    textAlign: 'center',
  },
  addTypeSubTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginTop: 12,
    marginBottom: 8,
  },
  addTypeInput: {
    borderWidth: 1,
    borderColor: '#e5e5ea',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    backgroundColor: '#f8f9fa',
  },
  paletteEmptyText: {
    fontSize: 13,
    color: '#999',
    textAlign: 'center',
    marginVertical: 8,
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorItem: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorItemSelected: {
    borderColor: '#333',
  },
  addTypeActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 16,
  },
  modalBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  cancelBtn: {
    backgroundColor: '#f2f2f7',
  },
  cancelBtnText: {
    color: '#333',
    fontWeight: '600',
  },
  saveBtn: {
    backgroundColor: '#007AFF',
  },
  saveBtnDisabled: {
    backgroundColor: '#b3d7ff',
  },
  saveBtnText: {
    color: '#fff',
    fontWeight: '700',
  },
});