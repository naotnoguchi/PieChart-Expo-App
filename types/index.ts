// 基本的なブロック型定義
export interface Block {
  id: string;
  name: string;
  startTime: string; // "HH:mm" format
  endTime: string;   // "HH:mm" format
  color: string;     // hex color code
  icon: string;      // Ionicons name
}

// テンプレート型定義
export interface Template {
  id: string;
  name: string;
  blocks: Block[];
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

// ブロックタイプ（カテゴリ）定義
export interface BlockType {
  id: string;
  name: string;
  color: string;
  icon: string;
  isDefault: boolean; // デフォルトで提供されるタイプかどうか
}

// 実績記録用のログエントリ
export interface LogEntry {
  id: string;
  blockId: string;
  templateId: string;
  startTime: string; // ISO string
  endTime?: string;  // ISO string (進行中の場合はundefined)
  date: string;      // YYYY-MM-DD format
  actualDuration: number; // minutes
}

// スケジュール適用情報
export interface ScheduleAssignment {
  id: string;
  templateId: string;
  date: string;      // YYYY-MM-DD format
  assignedAt: string; // ISO string
}

// アプリの状態管理用の型
export interface AppState {
  templates: Template[];
  currentTemplate?: Template;
  logEntries: LogEntry[];
  scheduleAssignments: ScheduleAssignment[];
  isLoading: boolean;
}

// アクション型定義（状態管理用）
export type AppAction = 
  | { type: 'ADD_TEMPLATE'; payload: Template }
  | { type: 'UPDATE_TEMPLATE'; payload: Template }
  | { type: 'DELETE_TEMPLATE'; payload: string }
  | { type: 'MOVE_TEMPLATE'; payload: { fromIndex: number; toIndex: number } }
  | { type: 'SET_CURRENT_TEMPLATE'; payload: Template | undefined }
  | { type: 'ADD_LOG_ENTRY'; payload: LogEntry }
  | { type: 'UPDATE_LOG_ENTRY'; payload: LogEntry }
  | { type: 'ADD_SCHEDULE_ASSIGNMENT'; payload: ScheduleAssignment }
  | { type: 'UPSERT_SCHEDULE_ASSIGNMENT'; payload: ScheduleAssignment }
  | { type: 'REMOVE_SCHEDULE_ASSIGNMENT'; payload: { date: string } }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'LOAD_DATA'; payload: Partial<AppState> };

// ユーティリティ型
export interface TimeRange {
  start: string; // "HH:mm"
  end: string;   // "HH:mm"
}

// 円グラフ用のデータ型
export interface ChartSegment {
  blockId: string;
  name: string;
  color: string;
  startAngle: number; // degrees
  endAngle: number;   // degrees
  duration: number;   // minutes
}

// 統計情報用の型
export interface Statistics {
  date: string;
  plannedDuration: { [blockName: string]: number }; // minutes
  actualDuration: { [blockName: string]: number };  // minutes
  efficiency: number; // percentage
}

// デフォルトのブロックタイプ
export const DEFAULT_BLOCK_TYPES: BlockType[] = [
  { id: 'sleep', name: '睡眠', color: '#5856D6', icon: 'bed-outline', isDefault: true },
  { id: 'work', name: '仕事', color: '#007AFF', icon: 'briefcase-outline', isDefault: true },
  { id: 'meal', name: '食事', color: '#FF9500', icon: 'restaurant-outline', isDefault: true },
  { id: 'exercise', name: '運動', color: '#34C759', icon: 'fitness-outline', isDefault: true },
  { id: 'study', name: '勉強', color: '#FF3B30', icon: 'book-outline', isDefault: true },
  { id: 'leisure', name: '娯楽', color: '#AF52DE', icon: 'game-controller-outline', isDefault: true },
  { id: 'commute', name: '通勤', color: '#8E8E93', icon: 'car-outline', isDefault: true },
  { id: 'housework', name: '家事', color: '#FF2D92', icon: 'home-outline', isDefault: true },
];

// 時間関連のユーティリティ関数用の型
export interface TimeUtils {
  timeToMinutes: (time: string) => number;
  minutesToTime: (minutes: number) => string;
  calculateDuration: (startTime: string, endTime: string) => number;
  getCurrentTimeString: () => string;
  formatDate: (date: Date) => string;
}