import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Template } from '../types';
import { useApp, useScheduleAssignments, useTemplates } from '../context/AppContext';

function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export default function CalendarScreen() {
  const templates = useTemplates();
  const assignments = useScheduleAssignments();
  const { upsertScheduleAssignment, removeScheduleAssignment } = useApp();

  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const selectedDateStr = useMemo(() => formatDate(selectedDate), [selectedDate]);

  const todayStr = formatDate(new Date());

  const assigned = useMemo(() => {
    return assignments.find(a => a.date === selectedDateStr);
  }, [assignments, selectedDateStr]);

  const assignedTemplate = useMemo(() => {
    if (!assigned) return undefined;
    return templates.find(t => t.id === assigned.templateId);
  }, [assigned, templates]);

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

  const Header = () => (
    <View style={styles.header}>
      <Text style={styles.title}>カレンダー</Text>
      <View style={styles.dateNav}>
        <TouchableOpacity style={styles.navBtn} onPress={() => setSelectedDate(d => addDays(d, -1))}>
          <Ionicons name="chevron-back" size={18} color="#007AFF" />
        </TouchableOpacity>
        <Text style={styles.dateText}>{selectedDateStr}</Text>
        <TouchableOpacity style={styles.navBtn} onPress={() => setSelectedDate(d => addDays(d, 1))}>
          <Ionicons name="chevron-forward" size={18} color="#007AFF" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.todayBtn} onPress={() => setSelectedDate(new Date())}>
          <Text style={styles.todayText}>今日</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header />

      <View style={styles.assignmentCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.assignmentDate}>{selectedDateStr}{selectedDateStr === todayStr ? '（今日）' : ''}</Text>
          {assignedTemplate ? (
            <Text style={styles.assignmentText}>割当テンプレート: {assignedTemplate.name}</Text>
          ) : (
            <Text style={styles.assignmentTextMuted}>未割り当て</Text>
          )}
        </View>
        {assigned && (
          <TouchableOpacity style={styles.clearBtn} onPress={handleClear}>
            <Ionicons name="trash-outline" size={18} color="#FF3B30" />
            <Text style={styles.clearText}>解除</Text>
          </TouchableOpacity>
        )}
      </View>

      <Text style={styles.sectionTitle}>テンプレートを適用</Text>

      <FlatList
        data={templates}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const isApplied = assignedTemplate?.id === item.id;
          return (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                {isApplied && (
                  <View style={styles.badge}>
                    <Ionicons name="checkmark-circle" size={16} color="#34C759" />
                    <Text style={styles.badgeText}>適用中</Text>
                  </View>
                )}
              </View>
              <Text style={styles.cardMeta}>ブロック数: {item.blocks.length}</Text>
              <TouchableOpacity style={styles.applyBtn} onPress={() => handleApply(item)}>
                <Ionicons name="calendar" size={16} color="#fff" />
                <Text style={styles.applyText}>この日に適用</Text>
              </TouchableOpacity>
            </View>
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>テンプレートがありません。テンプレートタブで作成してください。</Text>}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#e5e5ea',
  },
  title: { fontSize: 18, fontWeight: '700', color: '#333' },
  dateNav: { flexDirection: 'row', alignItems: 'center' },
  navBtn: { padding: 8 },
  dateText: { fontSize: 14, color: '#333', minWidth: 110, textAlign: 'center' },
  todayBtn: { marginLeft: 8, backgroundColor: '#EFEFF4', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  todayText: { color: '#007AFF', fontSize: 12, fontWeight: '600' },

  assignmentCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', margin: 16, marginBottom: 8, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#e5e5ea' },
  assignmentDate: { fontSize: 14, color: '#666', marginBottom: 4 },
  assignmentText: { fontSize: 16, color: '#333', fontWeight: '600' },
  assignmentTextMuted: { fontSize: 16, color: '#999' },
  clearBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: '#ffdedb', backgroundColor: '#fff0ee' },
  clearText: { marginLeft: 6, color: '#FF3B30', fontWeight: '600' },

  sectionTitle: { marginHorizontal: 16, marginTop: 8, marginBottom: 4, color: '#666', fontSize: 12, fontWeight: '700' },
  listContent: { paddingHorizontal: 16, paddingBottom: 16 },
  card: { backgroundColor: 'white', borderRadius: 12, padding: 16, marginTop: 12, borderWidth: 1, borderColor: '#e5e5ea' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#333' },
  cardMeta: { marginTop: 6, color: '#666', fontSize: 12 },
  applyBtn: { marginTop: 12, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#007AFF', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  applyText: { color: '#fff', fontSize: 14, fontWeight: '600', marginLeft: 6 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#eaf8ee', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  badgeText: { color: '#34C759', fontSize: 12, fontWeight: '700', marginLeft: 4 },
});
