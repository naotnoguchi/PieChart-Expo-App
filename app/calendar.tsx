import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Modal, ScrollView, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { PieChart } from '../components/PieChart';
import { letterForTemplateId, letterColorForTemplateId } from '../utils/templateLetters';
import { Template } from '../types';
import { calculateDuration } from '../utils/timeSlotCalculator';
import { useApp, useScheduleAssignments, useTemplates } from '../context/AppContext';
import eventBus from '../utils/eventBus';
import { useIsFocused, useNavigation } from '@react-navigation/native';

type Mode = 'week' | 'month';

const WEEKDAY_LABELS = ['日', '月', '火', '水', '木', '金', '土']; // Sunday start

function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Header display format to match Home screen: YYYY年M月D日（曜）
function formatDateJpWithWeekday(date: Date): string {
  const y = date.getFullYear();
  const m = date.getMonth() + 1; // no zero pad to match Home
  const d = date.getDate(); // no zero pad to match Home
  const weekday = WEEKDAY_LABELS[date.getDay()];
  return `${y}年${m}月${d}日（${weekday}）`;
}

// Year-month display format: YYYY年M月
function formatYearMonthJp(date: Date): string {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  return `${y}年${m}月`;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return d;
}


function startOfWeek(date: Date, weekStartsOn: 0 | 1 = 1): Date {
  const d = new Date(date);
  const day = d.getDay(); // 0 (Sun) - 6 (Sat)
  const diff = weekStartsOn === 1
    ? (day === 0 ? -6 : 1 - day)
    : -day;
  return addDays(new Date(d.getFullYear(), d.getMonth(), d.getDate()), diff);
}

function getWeekDates(date: Date, weekStartsOn: 0 | 1 = 1): Date[] {
  const start = startOfWeek(date, weekStartsOn);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

function getMonthMatrix(date: Date, weekStartsOn: 0 | 1 = 1): { date: Date; inMonth: boolean }[] {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const start = startOfWeek(firstOfMonth, weekStartsOn);
  const cells: { date: Date; inMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i);
    cells.push({ date: d, inMonth: d.getMonth() === month });
  }
  return cells;
}

export default function CalendarScreen() {
  const templates = useTemplates();
  const assignments = useScheduleAssignments();
  const { upsertScheduleAssignment, removeScheduleAssignment } = useApp();

  const [mode, setMode] = useState<Mode>('week');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [pickerVisible, setPickerVisible] = useState(false);
  const [monthPickerVisible, setMonthPickerVisible] = useState(false);
  const [monthCursor, setMonthCursor] = useState<Date>(new Date());
  const [showTotalsModal, setShowTotalsModal] = useState(false);
  const monthPickerCells = useMemo(() => getMonthMatrix(monthCursor, 0), [monthCursor]);
  const selectedDateStr = useMemo(() => formatDate(selectedDate), [selectedDate]);

  const today = new Date();
  const todayStr = formatDate(today);

  const weekDates = useMemo(() => getWeekDates(selectedDate, 0), [selectedDate]);
  const monthCells = useMemo(() => getMonthMatrix(selectedDate, 0), [selectedDate]);

  // Week carousel state and refs
  const weekScrollRef = useRef<ScrollView>(null);
  const weekDidInitRef = useRef(false);
  const [weekRowWidth, setWeekRowWidth] = useState(0);
  const WEEK_SIDE_PEEK = 16;
  const WEEK_ITEM_HORIZONTAL_MARGIN = 3;
  const WEEK_ITEM_WIDTH = Math.max(0, weekRowWidth - (WEEK_SIDE_PEEK * 2) - (WEEK_ITEM_HORIZONTAL_MARGIN * 2));
  const WEEK_ITEM_TOTAL_WIDTH = WEEK_ITEM_WIDTH + WEEK_ITEM_HORIZONTAL_MARGIN * 2;

  // Dynamic mini chart size for week day cards to avoid overflow on small screens
  const DAY_GAP = 6; // Keep in sync with styles.weekRow gap
  const dayCellOuterWidth = WEEK_ITEM_WIDTH > 0 ? (WEEK_ITEM_WIDTH - DAY_GAP * 6) / 7 : 0; // 6 gaps between 7 items
  // Subtract horizontal paddings (8 * 2) and a small safety for borders
  const dayCellInnerWidth = Math.max(0, dayCellOuterWidth - 16 - 4);
  const MINI_CHART_SIZE_WEEK = Math.max(18, Math.min(32, Math.floor(dayCellInnerWidth)));

  const WeekStrip: React.FC<{ baseDate: Date }> = ({ baseDate }) => {
    const days = useMemo(() => getWeekDates(baseDate, 0), [baseDate]);
    return (
      <View style={[styles.weekRow, { width: WEEK_ITEM_WIDTH, marginHorizontal: WEEK_ITEM_HORIZONTAL_MARGIN }] }>
        {days.map((d) => {
          const ds = formatDate(d);
          const tpl = assignmentForDate(d);
          const isToday = ds === todayStr;
          const isSelected = ds === selectedDateStr;
          return (
            <TouchableOpacity key={`w-${ds}`} style={[styles.dayCell, isSelected && styles.dayCellSelected, isToday && styles.dayCellToday]} onPress={() => setSelectedDate(d)}>
              <Text style={styles.dayNumber}>{d.getDate()}</Text>
              <View style={styles.miniChartHolderWeek}>
                {tpl ? (
                  <View style={[styles.miniLetterBadge, { backgroundColor: firstBlockColor(tpl) || '#C7C7CC', borderWidth: 0 }]}>
                    <Text style={styles.miniLetterText}>{letterForTemplateId(templates, tpl.id)}</Text>
                  </View>
                ) : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  const recenterWeek = useCallback((animated = false) => {
    if (WEEK_ITEM_TOTAL_WIDTH > 0) {
      weekScrollRef.current?.scrollTo({ x: WEEK_ITEM_TOTAL_WIDTH, animated });
    }
  }, [WEEK_ITEM_TOTAL_WIDTH]);

  useEffect(() => {
    recenterWeek(false);
  }, [selectedDate, recenterWeek]);

  const onWeekMomentumEnd = (e: any) => {
    // Ignore the first momentum end fired during initial mount/centering
    if (!weekDidInitRef.current) {
      weekDidInitRef.current = true;
      recenterWeek(false);
      return;
    }
    const x = e.nativeEvent?.contentOffset?.x ?? 0;
    const index = WEEK_ITEM_TOTAL_WIDTH > 0 ? Math.round(x / WEEK_ITEM_TOTAL_WIDTH) : 1;
    if (index === 0) {
      setSelectedDate(d => addDays(d, -7));
    } else if (index === 2) {
      setSelectedDate(d => addDays(d, 7));
    } else {
      recenterWeek(true);
    }
  };

  // Month carousel state and refs
  const monthScrollRef = useRef<ScrollView>(null);
  const monthDidInitRef = useRef(false);
  const [monthRowWidth, setMonthRowWidth] = useState(0);
  const MONTH_SIDE_PEEK = 16;
  const MONTH_ITEM_HORIZONTAL_MARGIN = 3;
  const MONTH_ITEM_WIDTH = Math.max(0, monthRowWidth - (MONTH_SIDE_PEEK * 2) - (MONTH_ITEM_HORIZONTAL_MARGIN * 2));
  const MONTH_ITEM_TOTAL_WIDTH = MONTH_ITEM_WIDTH + MONTH_ITEM_HORIZONTAL_MARGIN * 2;

  const MonthGrid: React.FC<{ baseDate: Date }> = ({ baseDate }) => {
    const cells = useMemo(() => getMonthMatrix(baseDate, 0), [baseDate]);
    return (
      <View style={[styles.monthGrid, { width: MONTH_ITEM_WIDTH, marginHorizontal: MONTH_ITEM_HORIZONTAL_MARGIN }] }>
        {cells.map(({ date: d, inMonth }) => {
          const ds = formatDate(d);
          const tpl = assignmentForDate(d);
          const isToday = ds === todayStr;
          const isSelected = ds === selectedDateStr;
          return (
            <TouchableOpacity
              key={`m-${ds}`}
              style={[styles.monthCell, !inMonth && styles.outMonthCell, isSelected && styles.dayCellSelected, isToday && styles.dayCellToday]}
              onPress={() => setSelectedDate(d)}
            >
              <Text style={[styles.monthDayNumber, !inMonth && styles.outMonthText]}>{d.getDate()}</Text>
              <View style={styles.miniChartHolderMonth}>
                {tpl ? (
                  <View style={[styles.miniLetterBadge, { backgroundColor: firstBlockColor(tpl) || '#C7C7CC', borderWidth: 0 }]}>
                    <Text style={styles.miniLetterText}>{letterForTemplateId(templates, tpl.id)}</Text>
                  </View>
                ) : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  const recenterMonth = useCallback((animated = false) => {
    if (MONTH_ITEM_TOTAL_WIDTH > 0) {
      monthScrollRef.current?.scrollTo({ x: MONTH_ITEM_TOTAL_WIDTH, animated });
    }
  }, [MONTH_ITEM_TOTAL_WIDTH]);

  useEffect(() => {
    recenterMonth(false);
  }, [selectedDate, recenterMonth]);

  const onMonthMomentumEnd = (e: any) => {
    // Ignore the first momentum end fired during initial mount/centering
    if (!monthDidInitRef.current) {
      monthDidInitRef.current = true;
      recenterMonth(false);
      return;
    }
    const x = e.nativeEvent?.contentOffset?.x ?? 0;
    const index = MONTH_ITEM_TOTAL_WIDTH > 0 ? Math.round(x / MONTH_ITEM_TOTAL_WIDTH) : 1;
    if (index === 0) {
      setSelectedDate(d => addMonths(d, -1));
    } else if (index === 2) {
      setSelectedDate(d => addMonths(d, 1));
    } else {
      recenterMonth(true);
    }
  };

  // Month picker pager (modal)
  const monthPickerScrollRef = useRef<ScrollView>(null);
  const monthPickerDidInitRef = useRef(false);
  const [mpRowWidth, setMpRowWidth] = useState(0);
  const MP_SIDE_PEEK = 12;
  const MP_ITEM_HORIZONTAL_MARGIN = 3;
  const MP_ITEM_WIDTH = Math.max(0, mpRowWidth - (MP_SIDE_PEEK * 2) - (MP_ITEM_HORIZONTAL_MARGIN * 2));
  const MP_ITEM_TOTAL_WIDTH = MP_ITEM_WIDTH + MP_ITEM_HORIZONTAL_MARGIN * 2;

  const MonthPickerGrid: React.FC<{ baseDate: Date }> = ({ baseDate }) => {
    const cells = useMemo(() => getMonthMatrix(baseDate, 0), [baseDate]);
    return (
      <View style={[styles.monthGrid, { width: MP_ITEM_WIDTH, marginHorizontal: MP_ITEM_HORIZONTAL_MARGIN }] }>
        {cells.map(({ date: d, inMonth }) => {
          const ds = formatDate(d);
          const tpl = assignmentForDate(d);
          const isToday = ds === todayStr;
          const isSelected = ds === selectedDateStr;
          return (
            <TouchableOpacity
              key={`mpg-${ds}`}
              style={[styles.monthCell, !inMonth && styles.outMonthCell, isSelected && styles.dayCellSelected, isToday && styles.dayCellToday]}
              onPress={() => { setSelectedDate(d); setMonthPickerVisible(false); }}
            >
              <Text style={[styles.monthDayNumber, !inMonth && styles.outMonthText]}>{d.getDate()}</Text>
              <View style={styles.miniChartHolderMonth}>
                {tpl ? (
                  <View style={[styles.miniLetterBadge, { backgroundColor: firstBlockColor(tpl) || '#C7C7CC', borderWidth: 0 }]}>
                    <Text style={styles.miniLetterText}>{letterForTemplateId(templates, tpl.id)}</Text>
                  </View>
                ) : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  const recenterMonthPicker = useCallback((animated = false) => {
    if (MP_ITEM_TOTAL_WIDTH > 0) {
      monthPickerScrollRef.current?.scrollTo({ x: MP_ITEM_TOTAL_WIDTH, animated });
    }
  }, [MP_ITEM_TOTAL_WIDTH]);

  useEffect(() => {
    // Recenter when monthCursor changes
    recenterMonthPicker(false);
  }, [monthCursor, recenterMonthPicker]);

  const onMonthPickerMomentumEnd = (e: any) => {
    if (!monthPickerDidInitRef.current) {
      monthPickerDidInitRef.current = true;
      recenterMonthPicker(false);
      return;
    }
    const x = e.nativeEvent?.contentOffset?.x ?? 0;
    const index = MP_ITEM_TOTAL_WIDTH > 0 ? Math.round(x / MP_ITEM_TOTAL_WIDTH) : 1;
    if (index === 0) {
      setMonthCursor(d => addMonths(d, -1));
    } else if (index === 2) {
      setMonthCursor(d => addMonths(d, 1));
    } else {
      recenterMonthPicker(true);
    }
  };

  const isFocused = useIsFocused();
  useEffect(() => {
    const goToday = () => {
      if (isFocused) setSelectedDate(new Date());
    };
    eventBus.on('calendar:goToday', goToday);
    return () => eventBus.off('calendar:goToday', goToday);
  }, [isFocused]);

  const assignmentForDate = (d: Date) => {
    const ds = formatDate(d);
    const a = assignments.find(x => x.date === ds);
    if (!a) return undefined;
    return templates.find(t => t.id === a.templateId);
  };

  const firstBlockColor = (tpl?: Template): string | undefined => {
    if (!tpl) return undefined;
    // Prefer the alphabet-assigned color based on template index; fallback to first block color
    return letterColorForTemplateId(templates, tpl.id) ?? tpl.blocks?.[0]?.color;
  };

  const assigned = useMemo(() => {
    return assignments.find(a => a.date === selectedDateStr);
  }, [assignments, selectedDateStr]);

  const assignedTemplate = useMemo(() => {
    if (!assigned) return undefined;
    return templates.find(t => t.id === assigned.templateId);
  }, [assigned, templates]);

  const blockTotals = useMemo(() => {
    if (!assignedTemplate) return [] as { name: string; minutes: number; color?: string }[];
    const totals = new Map<string, { minutes: number; color?: string }>();
    for (const b of assignedTemplate.blocks) {
      const dur = calculateDuration(b.startTime, b.endTime);
      const prev = totals.get(b.name);
      if (prev) {
        totals.set(b.name, { minutes: prev.minutes + dur, color: prev.color || b.color });
      } else {
        totals.set(b.name, { minutes: dur, color: b.color });
      }
    }
    return Array.from(totals.entries()).map(([name, v]) => ({ name, minutes: v.minutes, color: v.color }));
  }, [assignedTemplate]);

  const formatMinutes = (m: number) => {
    const h = Math.floor(m / 60);
    const mm = m % 60;
    if (h && mm) return `${h}時間${mm}分`;
    if (h) return `${h}時間`;
    return `${mm}分`;
  };

  const handleApply = (tpl: Template) => {
    upsertScheduleAssignment(selectedDateStr, tpl.id);
    Alert.alert('適用しました', `「${tpl.name}」を ${selectedDateStr} に適用しました。`);
  };

  const handleClear = () => {
    if (!assigned) return;
    Alert.alert('割当を解除', `${selectedDateStr} の割当を解除しますか？`, [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '解除', style: 'destructive', onPress: () => {
          removeScheduleAssignment(selectedDateStr);
        }
      }
    ]);
  };


  // Carousel for assignment cards (prev, current, next)
  const navigation = useNavigation<any>();

  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: '',
      headerTitleAlign: 'left',
      headerLeft: () => (
        <TouchableOpacity
          style={styles.headerYmBtn}
          onPress={() => { setMonthCursor(new Date(selectedDate)); setMonthPickerVisible(true); }}
          accessibilityLabel="年月を選択"
        >
          <Text style={styles.headerYmText}>{formatYearMonthJp(selectedDate)}</Text>
          <Ionicons name="chevron-down" size={16} color="#007AFF" style={{ marginLeft: 6 }} />
        </TouchableOpacity>
      ),
      headerRight: () => (
        <TouchableOpacity
          style={styles.todayBtn}
          onPress={() => setSelectedDate(new Date())}
          accessibilityLabel="今日へ"
        >
          <Text style={styles.todayText}>今日</Text>
        </TouchableOpacity>
      ),
      headerLeftContainerStyle: { paddingLeft: 16 },
      headerRightContainerStyle: { paddingRight: 16 },
    });
  }, [navigation, selectedDate]);

  useEffect(() => {
    const handler = () => setSelectedDate(new Date());
    eventBus.on('calendar:goToday', handler);
    return () => {
      eventBus.off('calendar:goToday', handler);
    };
  }, []);

  const scrollRef = useRef<ScrollView>(null);
  const SCREEN_WIDTH = Dimensions.get('window').width;
  const SIDE_PEEK = 24;
  const ITEM_HORIZONTAL_MARGIN = 8;
  const ITEM_WIDTH = SCREEN_WIDTH - (SIDE_PEEK * 2) - (ITEM_HORIZONTAL_MARGIN * 2);
  const ITEM_TOTAL_WIDTH = ITEM_WIDTH + ITEM_HORIZONTAL_MARGIN * 2;

  const AssignmentCard: React.FC<{ date: Date }> = ({ date }) => {
    const ds = formatDate(date);
    const a = assignments.find(x => x.date === ds);
    const tpl = a ? templates.find(t => t.id === a.templateId) : undefined;

    const totals = useMemo(() => {
      if (!tpl) return [] as { name: string; minutes: number; color?: string }[];
      const totalsMap = new Map<string, { minutes: number; color?: string }>();
      for (const b of tpl.blocks) {
        const dur = calculateDuration(b.startTime, b.endTime);
        const prev = totalsMap.get(b.name);
        if (prev) {
          totalsMap.set(b.name, { minutes: prev.minutes + dur, color: prev.color || b.color });
        } else {
          totalsMap.set(b.name, { minutes: dur, color: b.color });
        }
      }
      return Array.from(totalsMap.entries()).map(([name, v]) => ({ name, minutes: v.minutes, color: v.color }));
    }, [tpl]);

    const onChangePress = () => {
      setSelectedDate(new Date(date));
      setPickerVisible(true);
    };
    const onAssignPress = () => {
      setSelectedDate(new Date(date));
      setPickerVisible(true);
    };

    return (
      <View style={[styles.assignmentCard, { width: ITEM_WIDTH, margin: 0, marginHorizontal: 8, marginVertical: 8, position: 'relative' }]}>
        <View style={styles.assignmentHeader}>
          <Text style={[tpl ? styles.assignmentText : styles.assignmentTextMuted, styles.assignmentTextFlex]} numberOfLines={1} ellipsizeMode="tail">
            {tpl ? tpl.name : '未割り当て'}
          </Text>
          <TouchableOpacity style={styles.changeBtn} onPress={tpl ? onChangePress : onAssignPress}>
            <Text style={styles.changeText}>{tpl ? '変更' : '割り当て'}</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.assignmentBody}>
          <View style={styles.assignmentRight}>
            <PieChart template={tpl} size={180} showCurrentTime={false} showTimeLabels={false} showHourTicks={false} variant="pie" labelPositionRatio={0.75} />
          </View>
        </View>
        {/* 合計時間表示ボタン（カード内右下に配置） */}
        {tpl && (
          <TouchableOpacity
            style={styles.totalsCardBtn}
            onPress={() => setShowTotalsModal(true)}
            accessibilityLabel="合計時間を表示"
          >
            <Ionicons name="time-outline" size={18} color="#333" />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const recenter = useCallback((animated = false) => {
    scrollRef.current?.scrollTo({ x: ITEM_TOTAL_WIDTH, animated });
  }, [ITEM_TOTAL_WIDTH]);

  useEffect(() => {
    // When selectedDate changes, recenter carousel to the middle item
    recenter(false);
  }, [selectedDate, recenter]);

  const onMomentumEnd = (e: any) => {
    const x = e.nativeEvent?.contentOffset?.x ?? 0;
    const index = Math.round(x / ITEM_TOTAL_WIDTH);
    if (index === 0) {
      setSelectedDate(d => addDays(d, -1));
    } else if (index === 2) {
      setSelectedDate(d => addDays(d, 1));
    } else {
      // Snap back to center if needed
      recenter(true);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {mode === 'week' ? (
        <View style={styles.weekContainer}>
          <View style={styles.weekHeaderOuter}>
            <View style={styles.weekHeaderSpacer} />
            <View style={[styles.weekHeaderRow, { flex: 1, paddingHorizontal: WEEK_SIDE_PEEK + WEEK_ITEM_HORIZONTAL_MARGIN, gap: 6 }] }>
              {WEEKDAY_LABELS.map((label) => (
                <Text key={label} style={[styles.weekHeaderCell, label === '日' && styles.weekHeaderSun, label === '土' && styles.weekHeaderSat]}>{label}</Text>
              ))}
            </View>
            <View style={styles.weekHeaderSpacer} />
          </View>
          <View style={styles.weekNavRow}>
            <TouchableOpacity style={styles.weekChevronBtn} onPress={() => setSelectedDate(d => addDays(d, -7))} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityLabel="前の週">
              <Ionicons name="chevron-back" size={20} color="#007AFF" />
            </TouchableOpacity>
            <View style={{ flex: 1 }} onLayout={(e) => setWeekRowWidth(e.nativeEvent.layout.width)}>
              {WEEK_ITEM_TOTAL_WIDTH > 0 ? (
                <ScrollView
                  ref={weekScrollRef}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  snapToInterval={WEEK_ITEM_TOTAL_WIDTH}
                  decelerationRate="fast"
                  contentContainerStyle={{ paddingHorizontal: WEEK_SIDE_PEEK }}
                  contentOffset={{ x: WEEK_ITEM_TOTAL_WIDTH, y: 0 }}
                  onMomentumScrollEnd={onWeekMomentumEnd}
                  disableIntervalMomentum
                >
                  <WeekStrip baseDate={addDays(selectedDate, -7)} />
                  <WeekStrip baseDate={selectedDate} />
                  <WeekStrip baseDate={addDays(selectedDate, 7)} />
                </ScrollView>
              ) : (
                <View style={[styles.weekRow, { flex: 1 }]}>
                  {weekDates.map((d) => {
                    const ds = formatDate(d);
                    const tpl = assignmentForDate(d);
                    const isToday = ds === todayStr;
                    const isSelected = ds === selectedDateStr;
                    return (
                      <TouchableOpacity key={ds} style={[styles.dayCell, isSelected && styles.dayCellSelected, isToday && styles.dayCellToday]} onPress={() => setSelectedDate(d)}>
                        <Text style={styles.dayNumber}>{d.getDate()}</Text>
                        <View style={styles.miniChartHolderWeek}>
                          {tpl ? (
                            <View style={[styles.miniLetterBadge, { backgroundColor: firstBlockColor(tpl) || '#C7C7CC', borderWidth: 0 }]}>
                              <Text style={styles.miniLetterText}>{letterForTemplateId(templates, tpl.id)}</Text>
                            </View>
                          ) : null}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
            <TouchableOpacity style={styles.weekChevronBtn} onPress={() => setSelectedDate(d => addDays(d, 7))} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityLabel="次の週">
              <Ionicons name="chevron-forward" size={20} color="#007AFF" />
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={styles.monthContainer}>
          <View style={styles.weekHeaderRow}>
            {WEEKDAY_LABELS.map((label) => (
              <Text key={label} style={[styles.weekHeaderCell, label === '日' && styles.weekHeaderSun, label === '土' && styles.weekHeaderSat]}>{label}</Text>
            ))}
          </View>
          <View onLayout={(e) => setMonthRowWidth(e.nativeEvent.layout.width)}>
            {MONTH_ITEM_TOTAL_WIDTH > 0 ? (
              <ScrollView
                ref={monthScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                snapToInterval={MONTH_ITEM_TOTAL_WIDTH}
                decelerationRate="fast"
                contentContainerStyle={{ paddingHorizontal: MONTH_SIDE_PEEK }}
                contentOffset={{ x: MONTH_ITEM_TOTAL_WIDTH, y: 0 }}
                onMomentumScrollEnd={onMonthMomentumEnd}
                disableIntervalMomentum
              >
                <MonthGrid baseDate={addMonths(selectedDate, -1)} />
                <MonthGrid baseDate={selectedDate} />
                <MonthGrid baseDate={addMonths(selectedDate, 1)} />
              </ScrollView>
            ) : (
              <View style={styles.monthGrid}>
                {monthCells.map(({ date: d, inMonth }) => {
                  const ds = formatDate(d);
                  const tpl = assignmentForDate(d);
                  const isToday = ds === todayStr;
                  const isSelected = ds === selectedDateStr;
                  return (
                    <TouchableOpacity
                      key={ds}
                      style={[styles.monthCell, !inMonth && styles.outMonthCell, isSelected && styles.dayCellSelected, isToday && styles.dayCellToday]}
                      onPress={() => setSelectedDate(d)}
                    >
                      <Text style={[styles.monthDayNumber, !inMonth && styles.outMonthText]}>{d.getDate()}</Text>
                      <View style={styles.miniChartHolderMonth}>
                        {tpl ? (
                          <View style={[styles.miniLetterBadge, { backgroundColor: firstBlockColor(tpl) || '#C7C7CC', borderWidth: 0 }]}>
                            <Text style={styles.miniLetterText}>{letterForTemplateId(templates, tpl.id)}</Text>
                          </View>
                        ) : null}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      )}

      <View style={{ marginTop: 8, position: 'relative' }}>
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={ITEM_TOTAL_WIDTH}
          decelerationRate="fast"
          contentContainerStyle={{ paddingHorizontal: SIDE_PEEK }}
          contentOffset={{ x: ITEM_TOTAL_WIDTH, y: 0 }}
          onMomentumScrollEnd={onMomentumEnd}
          disableIntervalMomentum
        >
          <AssignmentCard date={addDays(selectedDate, -1)} />
          <AssignmentCard date={selectedDate} />
          <AssignmentCard date={addDays(selectedDate, 1)} />
        </ScrollView>
      </View>

      <Modal
        visible={monthPickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setMonthPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setMonthCursor(d => addMonths(d, -1))} accessibilityLabel="前の月">
                <Ionicons name="chevron-back" size={20} color="#007AFF" />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>{`${monthCursor.getFullYear()}年${monthCursor.getMonth() + 1}月`}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <TouchableOpacity onPress={() => setMonthCursor(d => addMonths(d, 1))} accessibilityLabel="次の月">
                  <Ionicons name="chevron-forward" size={20} color="#007AFF" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setMonthPickerVisible(false)} accessibilityLabel="閉じる">
                  <Ionicons name="close" size={22} color="#333" />
                </TouchableOpacity>
              </View>
            </View>
            <View style={{ padding: 12 }}>
              <View style={styles.weekHeaderRow}>
                {WEEKDAY_LABELS.map((label) => (
                  <Text key={`mh-${label}`} style={[styles.weekHeaderCell, label === '日' && styles.weekHeaderSun, label === '土' && styles.weekHeaderSat]}>{label}</Text>
                ))}
              </View>

              <View onLayout={(e) => setMpRowWidth(e.nativeEvent.layout.width)}>
                {MP_ITEM_TOTAL_WIDTH > 0 ? (
                  <ScrollView
                    ref={monthPickerScrollRef}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    snapToInterval={MP_ITEM_TOTAL_WIDTH}
                    decelerationRate="fast"
                    contentContainerStyle={{ paddingHorizontal: MP_SIDE_PEEK }}
                    contentOffset={{ x: MP_ITEM_TOTAL_WIDTH, y: 0 }}
                    onMomentumScrollEnd={onMonthPickerMomentumEnd}
                    disableIntervalMomentum
                    pagingEnabled
                  >
                    <MonthPickerGrid baseDate={addMonths(monthCursor, -1)} />
                    <MonthPickerGrid baseDate={monthCursor} />
                    <MonthPickerGrid baseDate={addMonths(monthCursor, 1)} />
                  </ScrollView>
                ) : (
                  <View style={styles.monthGrid}>
                    {monthPickerCells.map(({ date: d, inMonth }) => {
                      const ds = formatDate(d);
                      const tpl = assignmentForDate(d);
                      const isToday = ds === todayStr;
                      const isSelected = ds === selectedDateStr;
                      return (
                        <TouchableOpacity
                          key={`mp-${ds}`}
                          style={[styles.monthCell, !inMonth && styles.outMonthCell, isSelected && styles.dayCellSelected, isToday && styles.dayCellToday]}
                          onPress={() => { setSelectedDate(d); setMonthPickerVisible(false); }}
                        >
                          <Text style={[styles.monthDayNumber, !inMonth && styles.outMonthText]}>{d.getDate()}</Text>
                          <View style={styles.miniChartHolderMonth}>
                            {tpl ? (
                              <View style={[styles.miniLetterBadge, { backgroundColor: firstBlockColor(tpl) || '#C7C7CC', borderWidth: 0 }]}>
                                <Text style={styles.miniLetterText}>{letterForTemplateId(templates, tpl.id)}</Text>
                              </View>
                            ) : null}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={pickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>テンプレートを選択</Text>
              <TouchableOpacity onPress={() => setPickerVisible(false)} accessibilityLabel="閉じる">
                <Ionicons name="close" size={22} color="#333" />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.modalList}>
              <TouchableOpacity key="none" style={styles.modalItem} onPress={() => { removeScheduleAssignment(selectedDateStr); setPickerVisible(false); }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>割り当てなし</Text>
                  <Text style={styles.cardMeta}>この日の割り当てを解除します</Text>
                </View>
                {!assignedTemplate && (
                  <Ionicons name="checkmark-circle" size={20} color="#34C759" />
                )}
              </TouchableOpacity>
              {templates.length ? (
                templates.map((item) => {
                  const isApplied = assignedTemplate?.id === item.id;
                  return (
                    <TouchableOpacity key={item.id} style={styles.modalItem} onPress={() => { handleApply(item); setPickerVisible(false); }}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>{item.name}</Text>
                        <Text style={styles.cardMeta}>ブロック数: {item.blocks.length}</Text>
                      </View>
                      {isApplied && (
                        <Ionicons name="checkmark-circle" size={20} color="#34C759" />
                      )}
                    </TouchableOpacity>
                  );
                })
              ) : (
                <Text style={styles.empty}>テンプレートがありません。テンプレートタブで作成してください。</Text>
              )}
            </ScrollView>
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
        <View style={styles.totalsModalBackdrop}>
          <View style={styles.totalsModalContent}>
            <Text style={styles.totalsModalTitle}>合計時間</Text>
            {blockTotals.length === 0 ? (
              <Text style={styles.empty}>ブロックがありません</Text>
            ) : (
              <ScrollView style={styles.totalsModalScroll} showsVerticalScrollIndicator>
                {blockTotals.map((bt) => (
                  <View key={bt.name} style={styles.totalsModalRow}>
                    <View style={styles.totalsModalLeft}>
                      <View style={[styles.totalsModalDot, { backgroundColor: bt.color || '#ccc' }]} />
                      <Text style={styles.totalsModalName}>{bt.name}</Text>
                    </View>
                    <Text style={styles.totalsModalValue}>{formatMinutes(bt.minutes)}</Text>
                  </View>
                ))}
              </ScrollView>
            )}
            <View style={styles.totalsModalActions}>
              <TouchableOpacity style={[styles.totalsModalBtn, styles.totalsModalCancelBtn]} onPress={() => setShowTotalsModal(false)}>
                <Text style={styles.totalsModalCancelBtnText}>閉じる</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 16, backgroundColor: 'transparent',
    minHeight: 56,
  },
  title: { fontSize: 18, fontWeight: '700', color: '#333' },
  dateNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', position: 'relative', flex: 1 },
  navBtn: { padding: 8 },
  dateText: { fontSize: 16, color: '#333', minWidth: 110, textAlign: 'center' },
  todayBtn: { marginLeft: 8, backgroundColor: '#EFEFF4', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  todayText: { color: '#007AFF', fontSize: 12, fontWeight: '600' },
  headerIconBtn: { marginLeft: 8, backgroundColor: '#EFEFF4', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  headerYmBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFEFF4', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  headerYmText: { fontSize: 16, color: '#333', fontWeight: '700' },

  // Header helpers
  headerCenterDate: { position: 'absolute', left: 0, right: 0, textAlign: 'center' },
  headerActions: { position: 'absolute', right: 0, flexDirection: 'row', alignItems: 'center' },

  // Toggle (Week/Month)
  toggleRow: { paddingHorizontal: 16, paddingTop: 12 },
  segment: {
    flexDirection: 'row', backgroundColor: '#EFF1F4', borderRadius: 10, padding: 2, alignSelf: 'flex-start'
  },
  segmentBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  segmentBtnActive: { backgroundColor: '#fff' },
  segmentText: { color: '#555', fontSize: 12, fontWeight: '600' },
  segmentTextActive: { color: '#007AFF' },

  // Week view
  weekContainer: { marginHorizontal: 6, marginTop: 8 },
  // Outer row to align weekday labels with chevrons and week cards
  weekHeaderOuter: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 0 },
  weekHeaderSpacer: { width: 24 },
  weekHeaderRow: { flexDirection: 'row', paddingHorizontal: 0 },
  weekHeaderCell: { flex: 1, textAlign: 'center', color: '#999', fontSize: 12, paddingVertical: 4 },
  weekHeaderSun: { color: '#FF3B30' },
  weekHeaderSat: { color: '#007AFF' },
  weekRow: { flexDirection: 'row', gap: 6, paddingHorizontal: 0 },
  weekNavRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 0 },
  weekChevronBtn: { paddingHorizontal: 2, paddingVertical: 8 },
  dayCell: {
    flex: 1,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#e5e5ea',
    borderRadius: 10,
    padding: 8,
    alignItems: 'center',
  },
  dayCellSelected: { borderColor: '#007AFF', borderWidth: 2 },
  dayCellToday: { backgroundColor: '#E6F0FF' },
  dayNumber: { fontSize: 10, fontWeight: '700', color: '#333', marginBottom: 6 },
  miniChartHolderWeek: { height: 36, alignItems: 'center', justifyContent: 'center' },
  miniChartRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  miniLetterBadge: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff', borderWidth: 1, borderColor: '#C7C7CC', alignItems: 'center', justifyContent: 'center' },
  miniLetterText: { fontSize: 11, fontWeight: '700', color: '#333' },
  assignmentPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F2F8FF', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, maxWidth: '100%' },
  colorDot: { width: 10, height: 10, borderRadius: 5, marginRight: 6 },
  assignmentPillText: { fontSize: 12, color: '#333', maxWidth: '100%' },
  unassignedText: { fontSize: 12, color: '#bbb' },

  // Month view
  monthContainer: { marginHorizontal: 8, marginTop: 8 },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  monthCell: {
    width: `${100 / 7}%`,
    padding: 6,
    borderWidth: 1,
    borderColor: '#ececec',
    minHeight: 64,
    backgroundColor: 'white',
  },
  outMonthCell: { backgroundColor: '#fafafa' },
  outMonthText: { color: '#bbb' },
  monthDayNumber: { fontSize: 12, color: '#333', marginBottom: 2 },
  miniChartHolderMonth: { height: 28, alignItems: 'center', justifyContent: 'center' },
  monthAssignmentRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  colorDotSmall: { width: 8, height: 8, borderRadius: 4 },
  monthAssignmentText: { fontSize: 10, color: '#333', flexShrink: 1 },

  // Assignment card and template list
  assignmentCard: { flexDirection: 'column', alignItems: 'stretch', backgroundColor: 'white', margin: 16, marginBottom: 8, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#e5e5ea' },
  assignmentDate: { fontSize: 14, color: '#666', marginBottom: 4 },
  assignmentText: { fontSize: 16, color: '#333', fontWeight: '600' },
  assignmentTextMuted: { fontSize: 16, color: '#999' },
  assignmentTextFlex: { flex: 1, marginRight: 8 },
  clearBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: '#ffdedb', backgroundColor: '#fff0ee' },
  clearText: { marginLeft: 6, color: '#FF3B30', fontWeight: '600' },

  assignmentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  assignmentBody: { flexDirection: 'column', alignItems: 'center', alignSelf: 'stretch' },
  changeBtn: { paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#EFEFF4', borderRadius: 8 },
  changeText: { color: '#007AFF', fontSize: 12, fontWeight: '700' },

  totalsScroll: { alignSelf: 'stretch', maxHeight: 240 },
  totalsWrap: { marginTop: 8, alignSelf: 'stretch' },
  totalRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  totalColorDot: { width: 10, height: 10, borderRadius: 5, marginRight: 6 },
  totalText: { fontSize: 12, color: '#555' },

  // New assignment card layout
  assignmentLeft: { alignSelf: 'stretch', marginTop: 12 },
  assignmentRight: { alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },

  // Modal styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: 'white', borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: '70%' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: '#eee' },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#333' },
  modalList: { padding: 12 },
  modalItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  
  sectionTitle: { marginHorizontal: 16, marginTop: 8, marginBottom: 4, color: '#666', fontSize: 12, fontWeight: '700' },
  listContent: { paddingHorizontal: 16, paddingBottom: 16 },
  empty: { color: '#999', textAlign: 'center', padding: 16 },
  card: { backgroundColor: 'white', borderRadius: 12, padding: 16, marginTop: 12, borderWidth: 1, borderColor: '#e5e5ea' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#333' },
  cardMeta: { marginTop: 6, color: '#666', fontSize: 12 },
  applyBtn: { marginTop: 12, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#007AFF', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  applyText: { color: '#fff', fontSize: 14, fontWeight: '600', marginLeft: 6 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#eaf8ee', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  badgeText: { color: '#34C759', fontSize: 12, fontWeight: '700', marginLeft: 4 },
  
  // Card-fixed totals button
  totalsCardBtn: {
    position: 'absolute',
    bottom: 12,
    right: 12,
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
    zIndex: 1,
  },
  
  // Totals modal styles (matching template creation screen)
  totalsModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  totalsModalContent: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e5e5ea',
  },
  totalsModalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
    marginBottom: 12,
    textAlign: 'center',
  },
  totalsModalScroll: {
    maxHeight: 220,
  },
  totalsModalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  totalsModalLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  totalsModalDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  totalsModalName: {
    fontSize: 14,
    color: '#333',
  },
  totalsModalValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#333',
  },
  totalsModalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 16,
  },
  totalsModalBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  totalsModalCancelBtn: {
    backgroundColor: '#f2f2f7',
  },
  totalsModalCancelBtnText: {
    color: '#333',
    fontWeight: '600',
  },
});
