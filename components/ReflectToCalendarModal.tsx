import React, { useMemo, useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Template } from '../types';
import { useApp } from '../context/AppContext';

interface Props {
  visible: boolean;
  template: Template | null;
  onClose: () => void;
}

// Helpers
const pad2 = (n: number) => n.toString().padStart(2, '0');
const toYmd = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

function addMonths(base: Date, delta: number) {
  const d = new Date(base);
  d.setDate(1);
  d.setMonth(d.getMonth() + delta);
  return d;
}

function startOfMonth(d: Date) {
  const r = new Date(d);
  r.setDate(1);
  r.setHours(0,0,0,0);
  return r;
}
function endOfMonth(d: Date) {
  const r = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  r.setHours(23,59,59,999);
  return r;
}

function enumerateDates(from: Date, to: Date): Date[] {
  const dates: Date[] = [];
  const cur = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  while (cur <= to) {
    dates.push(new Date(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

const weekdayLabels = ['日','月','火','水','木','金','土'];

export const ReflectToCalendarModal: React.FC<Props> = ({ visible, template, onClose }) => {
  const { upsertScheduleAssignment } = useApp();

  // calendar navigation month anchor
  const [monthAnchor, setMonthAnchor] = useState<Date>(startOfMonth(new Date()));

  // bulk condition state
  const [rangeStart, setRangeStart] = useState<Date>(startOfMonth(new Date()));
  const [rangeEnd, setRangeEnd] = useState<Date>(endOfMonth(new Date()));
  const [weekdayFlags, setWeekdayFlags] = useState<boolean[]>([true,true,true,true,true,true,true]);

  // selected dates
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const monthMatrix = useMemo(() => {
    // build a 6x7 grid for the monthAnchor
    const first = startOfMonth(monthAnchor);
    const firstWeekday = first.getDay();
    const startGrid = new Date(first);
    startGrid.setDate(first.getDate() - firstWeekday);
    const matrix: { date: Date; inMonth: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(startGrid);
      d.setDate(startGrid.getDate() + i);
      matrix.push({ date: d, inMonth: d.getMonth() === monthAnchor.getMonth() });
    }
    return matrix;
  }, [monthAnchor]);

  const toggleDay = (d: Date) => {
    const key = toYmd(d);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const applyConditions = () => {
    if (!rangeStart || !rangeEnd) return;
    const from = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), rangeStart.getDate());
    const to = new Date(rangeEnd.getFullYear(), rangeEnd.getMonth(), rangeEnd.getDate());
    if (to < from) {
      Alert.alert('範囲エラー', '終了日は開始日以降にしてください');
      return;
    }
    const dates = enumerateDates(from, to);
    setSelected((prev) => {
      const next = new Set(prev);
      for (const d of dates) {
        if (weekdayFlags[d.getDay()]) next.add(toYmd(d));
      }
      return next;
    });
    // Update visible month to rangeStart for convenience
    setMonthAnchor(startOfMonth(from));
  };

  const clearSelection = () => setSelected(new Set());

  const confirmApply = () => {
    if (!template) return;
    if (selected.size === 0) {
      Alert.alert('日付未選択', '反映する日付を選択してください');
      return;
    }
    // Apply selected dates
    const now = new Date();
    selected.forEach((ymd) => {
      upsertScheduleAssignment(ymd, template.id);
    });
    Alert.alert('反映しました', `テンプレート「${template.name}」を${selected.size}日分に反映しました`);
    onClose();
    // keep selection for next open? reset for safety
    setSelected(new Set());
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>カレンダーに反映</Text>
            <TouchableOpacity onPress={onClose} accessibilityLabel="閉じる">
              <Ionicons name="close" size={22} color="#333" />
            </TouchableOpacity>
          </View>
          {template && (
            <Text style={styles.subTitle}>テンプレート: {template.name}</Text>
          )}

          {/* Conditions */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>条件で一括選択</Text>
            <View style={styles.rangeRow}>
              <DateField label="開始" value={rangeStart} onChange={setRangeStart} />
              <View style={{ width: 12 }} />
              <DateField label="終了" value={rangeEnd} onChange={setRangeEnd} />
            </View>
            <View style={styles.weekRow}>
              {weekdayLabels.map((w, i) => (
                <TouchableOpacity key={w} style={[styles.weekBadge, weekdayFlags[i] ? styles.weekBadgeOn : styles.weekBadgeOff]} onPress={() => {
                  const next = [...weekdayFlags];
                  next[i] = !next[i];
                  setWeekdayFlags(next);
                }}>
                  <Text style={[styles.weekText, weekdayFlags[i] ? styles.weekTextOn : styles.weekTextOff]}>{w}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.rowGap}>
              <TouchableOpacity style={[styles.btn, styles.btnPrimary]} onPress={applyConditions}>
                <Text style={styles.btnPrimaryText}>条件で一括選択</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btn, styles.btnGhost]} onPress={clearSelection}>
                <Text style={styles.btnGhostText}>選択をクリア</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Calendar */}
          <View style={styles.section}>
            <View style={styles.calHeader}>
              <TouchableOpacity onPress={() => setMonthAnchor(addMonths(monthAnchor, -1))}>
                <Ionicons name="chevron-back" size={20} color="#333" />
              </TouchableOpacity>
              <Text style={styles.calTitle}>{monthAnchor.getFullYear()}年{monthAnchor.getMonth()+1}月</Text>
              <TouchableOpacity onPress={() => setMonthAnchor(addMonths(monthAnchor, 1))}>
                <Ionicons name="chevron-forward" size={20} color="#333" />
              </TouchableOpacity>
            </View>
            <View style={styles.weekHeaderRow}>
              {weekdayLabels.map((w) => (
                <Text key={w} style={styles.weekHeader}>{w}</Text>
              ))}
            </View>
            <ScrollView style={{ maxHeight: 260 }}>
              <View style={styles.grid}>
                {monthMatrix.map(({ date, inMonth }) => {
                  const key = toYmd(date);
                  const isSelected = selected.has(key);
                  return (
                    <TouchableOpacity
                      key={key}
                      style={[styles.cell, !inMonth && styles.cellDim, isSelected && styles.cellSelected]}
                      onPress={() => toggleDay(date)}
                    >
                      <Text style={[styles.cellText, !inMonth && styles.cellTextDim, isSelected && styles.cellTextSelected]}>
                        {date.getDate()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>

          {/* Footer actions */}
          <View style={styles.footer}>
            <TouchableOpacity style={[styles.btn, styles.btnGhost]} onPress={onClose}>
              <Text style={styles.btnGhostText}>キャンセル</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.btn, styles.btnPrimary]} onPress={confirmApply}>
              <Text style={styles.btnPrimaryText}>反映する（{selected.size}日）</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const DateField: React.FC<{ label: string; value: Date; onChange: (d: Date) => void }> = ({ label, value, onChange }) => {
  // Simple prev/next day adjusters for minimal UI without native pickers
  return (
    <View style={styles.dateField}>
      <Text style={styles.dateLabel}>{label}</Text>
      <View style={styles.dateControl}>
        <TouchableOpacity onPress={() => onChange(new Date(value.getFullYear(), value.getMonth(), value.getDate() - 1))}>
          <Ionicons name="remove-circle-outline" size={20} color="#333" />
        </TouchableOpacity>
        <Text style={styles.dateValue}>{toYmd(value)}</Text>
        <TouchableOpacity onPress={() => onChange(new Date(value.getFullYear(), value.getMonth(), value.getDate() + 1))}>
          <Ionicons name="add-circle-outline" size={20} color="#333" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16, maxHeight: '92%' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 16, fontWeight: '700', color: '#333' },
  subTitle: { marginTop: 6, color: '#666', fontSize: 12 },
  section: { marginTop: 12 },
  sectionTitle: { fontSize: 14, fontWeight: '600', marginBottom: 8, color: '#333' },
  rangeRow: { flexDirection: 'row', alignItems: 'center' },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  weekBadge: { flex: 1, marginHorizontal: 2, paddingVertical: 6, borderRadius: 8, alignItems: 'center' },
  weekBadgeOn: { backgroundColor: '#E8F0FE' },
  weekBadgeOff: { backgroundColor: '#F2F2F7' },
  weekText: { fontSize: 12 },
  weekTextOn: { color: '#1967D2', fontWeight: '700' },
  weekTextOff: { color: '#666' },
  rowGap: { flexDirection: 'row', gap: 8, marginTop: 8 },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  btnPrimary: { backgroundColor: '#007AFF' },
  btnPrimaryText: { color: '#fff', fontWeight: '700' },
  btnGhost: { backgroundColor: '#EFEFF4' },
  btnGhostText: { color: '#333', fontWeight: '600' },
  calHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  calTitle: { fontSize: 14, fontWeight: '700', color: '#333' },
  weekHeaderRow: { flexDirection: 'row', marginTop: 6 },
  weekHeader: { flex: 1, textAlign: 'center', color: '#666', fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  cell: { width: `${100/7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 8, marginVertical: 2 },
  cellSelected: { backgroundColor: '#CCE4FF' },
  cellDim: { opacity: 0.5 },
  cellText: { color: '#333' },
  cellTextDim: { color: '#999' },
  cellTextSelected: { color: '#0B62D6', fontWeight: '700' },
  footer: { flexDirection: 'row', gap: 8, marginTop: 12 },
  dateField: { flex: 1 },
  dateLabel: { color: '#666', fontSize: 12, marginBottom: 4 },
  dateControl: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F6F7F9', paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8 },
  dateValue: { fontSize: 12, color: '#333', fontWeight: '600' },
});
