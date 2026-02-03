import { BlockType, Block } from '../types';

// 時間帯の定義
export interface TimeSlot {
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
  angle: number;     // 角度
}

/**
 * タッチ位置から時間帯を計算する
 */
export function calculateTimeSlotFromPosition(
  x: number, 
  y: number, 
  chartCenterX: number, 
  chartCenterY: number
): TimeSlot {
  // タッチ位置から中心への角度を計算
  const deltaX = x - chartCenterX;
  const deltaY = y - chartCenterY;
  let angle = Math.atan2(deltaY, deltaX) * 180 / Math.PI;
  
  // 12時を上（-90度）に配置するための調整
  angle = (angle + 90 + 360) % 360;
  
  // 角度を24時間に変換
  const timeInMinutes = (angle / 360) * (24 * 60);
  const startHour = Math.floor(timeInMinutes / 60);
  const startMinute = Math.floor(timeInMinutes % 60);
  
  // デフォルトで1時間のブロックを作成（後で調整可能）
  const endTimeInMinutes = (timeInMinutes + 60) % (24 * 60);
  const endHour = Math.floor(endTimeInMinutes / 60);
  const endMinuteValue = Math.floor(endTimeInMinutes % 60);
  
  return {
    startTime: `${startHour.toString().padStart(2, '0')}:${startMinute.toString().padStart(2, '0')}`,
    endTime: `${endHour.toString().padStart(2, '0')}:${endMinuteValue.toString().padStart(2, '0')}`,
    angle
  };
}

/**
 * 時間帯からブロックを作成する
 */
export function createBlockFromTimeSlot(
  timeSlot: TimeSlot, 
  blockType: BlockType
): Block {
  return {
    id: Date.now().toString(),
    name: blockType.name,
    startTime: timeSlot.startTime,
    endTime: timeSlot.endTime,
    color: blockType.color,
    icon: blockType.icon
  };
}

/**
 * ハイライト用のSVGパスを作成する
 */
export function createHighlightPath(
  timeSlot: TimeSlot,
  centerX: number,
  centerY: number,
  innerRadius: number,
  outerRadius: number
): string {
  const startAngle = timeSlot.angle - 90; // PieChartに合わせて-90度調整
  const endAngle = startAngle + 15; // 15度（1時間）の幅
  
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
}

/**
 * 時刻文字列を分に変換する（既存のsampleDataから移植）
 */
export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * 分を時刻文字列に変換する
 */
export function minutesToTime(minutes: number): string {
  const hours = Math.floor(minutes / 60) % 24;
  const mins = minutes % 60;
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
}

/**
 * 2つの時刻間の継続時間を計算する（跨ぎ考慮）
 */
export function calculateDuration(startTime: string, endTime: string): number {
  const startMinutes = timeToMinutes(startTime);
  let endMinutes = timeToMinutes(endTime);
  
  // 日をまたぐ場合（例：23:00-07:00）
  if (endMinutes <= startMinutes) {
    endMinutes += 24 * 60; // 24時間を追加
  }
  
  return endMinutes - startMinutes;
}

/**
 * 現在時刻の文字列を取得する
 */
export function getCurrentTimeString(): string {
  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}