import { Template, Block, LogEntry, ScheduleAssignment } from '../types';

// サンプルブロックデータ
const sampleBlocks: Block[] = [
  {
    id: 'block-1',
    name: '睡眠',
    startTime: '23:00',
    endTime: '07:00',
    color: '#5856D6',
    icon: 'bed-outline'
  },
  {
    id: 'block-2',
    name: '朝の準備',
    startTime: '07:00',
    endTime: '08:00',
    color: '#FF9500',
    icon: 'sunny-outline'
  },
  {
    id: 'block-3',
    name: '通勤',
    startTime: '08:00',
    endTime: '09:00',
    color: '#8E8E93',
    icon: 'car-outline'
  },
  {
    id: 'block-4',
    name: '仕事',
    startTime: '09:00',
    endTime: '12:00',
    color: '#007AFF',
    icon: 'briefcase-outline'
  },
  {
    id: 'block-5',
    name: '昼食',
    startTime: '12:00',
    endTime: '13:00',
    color: '#FF9500',
    icon: 'restaurant-outline'
  },
  {
    id: 'block-6',
    name: '仕事',
    startTime: '13:00',
    endTime: '18:00',
    color: '#007AFF',
    icon: 'briefcase-outline'
  },
  {
    id: 'block-7',
    name: '帰宅',
    startTime: '18:00',
    endTime: '19:00',
    color: '#8E8E93',
    icon: 'car-outline'
  },
  {
    id: 'block-8',
    name: '夕食',
    startTime: '19:00',
    endTime: '20:00',
    color: '#FF9500',
    icon: 'restaurant-outline'
  },
  {
    id: 'block-9',
    name: '自由時間',
    startTime: '20:00',
    endTime: '22:00',
    color: '#AF52DE',
    icon: 'game-controller-outline'
  },
  {
    id: 'block-10',
    name: '就寝準備',
    startTime: '22:00',
    endTime: '23:00',
    color: '#34C759',
    icon: 'moon-outline'
  }
];

// 週末用のサンプルブロック
const weekendBlocks: Block[] = [
  {
    id: 'weekend-1',
    name: '睡眠',
    startTime: '00:00',
    endTime: '09:00',
    color: '#5856D6',
    icon: 'bed-outline'
  },
  {
    id: 'weekend-2',
    name: '朝食',
    startTime: '09:00',
    endTime: '10:00',
    color: '#FF9500',
    icon: 'restaurant-outline'
  },
  {
    id: 'weekend-3',
    name: '運動',
    startTime: '10:00',
    endTime: '12:00',
    color: '#34C759',
    icon: 'fitness-outline'
  },
  {
    id: 'weekend-4',
    name: '昼食',
    startTime: '12:00',
    endTime: '13:00',
    color: '#FF9500',
    icon: 'restaurant-outline'
  },
  {
    id: 'weekend-5',
    name: '趣味・勉強',
    startTime: '13:00',
    endTime: '17:00',
    color: '#FF3B30',
    icon: 'book-outline'
  },
  {
    id: 'weekend-6',
    name: '家事',
    startTime: '17:00',
    endTime: '18:00',
    color: '#FF2D92',
    icon: 'home-outline'
  },
  {
    id: 'weekend-7',
    name: '夕食',
    startTime: '18:00',
    endTime: '19:00',
    color: '#FF9500',
    icon: 'restaurant-outline'
  },
  {
    id: 'weekend-8',
    name: 'リラックス',
    startTime: '19:00',
    endTime: '23:00',
    color: '#AF52DE',
    icon: 'game-controller-outline'
  },
  {
    id: 'weekend-9',
    name: '就寝準備',
    startTime: '23:00',
    endTime: '00:00',
    color: '#34C759',
    icon: 'moon-outline'
  }
];

// サンプルテンプレート
export const sampleTemplates: Template[] = [
  {
    id: 'template-1',
    name: '平日のスケジュール',
    blocks: sampleBlocks,
    createdAt: new Date('2024-01-01T00:00:00Z').toISOString(),
    updatedAt: new Date('2024-01-01T00:00:00Z').toISOString()
  },
  {
    id: 'template-2',
    name: '週末のスケジュール',
    blocks: weekendBlocks,
    createdAt: new Date('2024-01-02T00:00:00Z').toISOString(),
    updatedAt: new Date('2024-01-02T00:00:00Z').toISOString()
  }
];

// 今日の日付を取得する関数
const getTodayString = (): string => {
  const today = new Date();
  return today.toISOString().split('T')[0]; // YYYY-MM-DD format
};

// サンプルスケジュール適用データ
export const sampleScheduleAssignments: ScheduleAssignment[] = [
  {
    id: 'assignment-1',
    templateId: 'template-1',
    date: getTodayString(),
    assignedAt: new Date().toISOString()
  }
];

// サンプルログエントリ（実績データ）
export const sampleLogEntries: LogEntry[] = [
  {
    id: 'log-1',
    blockId: 'block-1',
    templateId: 'template-1',
    startTime: new Date('2024-01-01T23:00:00Z').toISOString(),
    endTime: new Date('2024-01-02T07:00:00Z').toISOString(),
    date: '2024-01-01',
    actualDuration: 480 // 8 hours
  },
  {
    id: 'log-2',
    blockId: 'block-2',
    templateId: 'template-1',
    startTime: new Date('2024-01-02T07:00:00Z').toISOString(),
    endTime: new Date('2024-01-02T08:00:00Z').toISOString(),
    date: '2024-01-02',
    actualDuration: 60 // 1 hour
  }
];

// 現在のテンプレートを取得する関数
export const getCurrentTemplate = (): Template | undefined => {
  const today = getTodayString();
  const assignment = sampleScheduleAssignments.find(a => a.date === today);
  if (assignment) {
    return sampleTemplates.find(t => t.id === assignment.templateId);
  }
  return undefined;
};

// 現在時刻に基づいて現在のブロックを取得する関数
export const getCurrentBlock = (template?: Template): Block | undefined => {
  if (!template) return undefined;
  
  const now = new Date();
  const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
  
  return template.blocks.find(block => {
    const startMinutes = timeToMinutes(block.startTime);
    const endMinutes = timeToMinutes(block.endTime);
    const currentMinutes = timeToMinutes(currentTime);
    
    // 日をまたぐ場合の処理
    if (startMinutes > endMinutes) {
      return currentMinutes >= startMinutes || currentMinutes < endMinutes;
    } else {
      return currentMinutes >= startMinutes && currentMinutes < endMinutes;
    }
  });
};

// 時間を分に変換するユーティリティ関数
export const timeToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

// 分を時間に変換するユーティリティ関数
export const minutesToTime = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
};

// 期間を計算するユーティリティ関数
export const calculateDuration = (startTime: string, endTime: string): number => {
  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);
  
  // 日をまたぐ場合
  if (startMinutes > endMinutes) {
    return (24 * 60) - startMinutes + endMinutes;
  } else {
    return endMinutes - startMinutes;
  }
};

// 現在時刻を文字列で取得
export const getCurrentTimeString = (): string => {
  const now = new Date();
  const hours = now.getHours().toString(); // no zero-pad for hour
  const minutes = now.getMinutes().toString().padStart(2, '0'); // keep minute zero-padded
  return `${hours}:${minutes}`;
};

// 日付をフォーマット
export const formatDate = (date: Date): string => {
  return date.toISOString().split('T')[0];
};