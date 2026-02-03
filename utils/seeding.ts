import type { Template, ScheduleAssignment } from '../types';
import { sampleTemplates } from '../data/sampleData';
import { saveTemplates } from './storage/templatesStorage';
import { saveScheduleAssignments } from './storage/scheduleAssignmentsStorage';
import type { AppMeta } from './storage/metaStorage';
import { saveMeta } from './storage/metaStorage';

// Local date formatter (YYYY-MM-DD) to avoid UTC shifts
function formatDateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function startOfWeekMonday(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0 Sun - 6 Sat
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  d.setDate(d.getDate() + diff);
  return d;
}

export async function applySeedIfNeeded(
  meta: AppMeta,
  savedTemplates: Template[] | null,
  savedAssignments: ScheduleAssignment[] | null,
): Promise<{ templates: Template[]; assignments: ScheduleAssignment[]; meta: AppMeta }> {
  if (meta.seeded) {
    return {
      templates: Array.isArray(savedTemplates) ? savedTemplates : (sampleTemplates as Template[]),
      assignments: Array.isArray(savedAssignments) ? savedAssignments : [],
      meta,
    };
  }

  // Ensure templates exist; on first run use bundled samples
  const templates: Template[] = Array.isArray(savedTemplates) && savedTemplates.length > 0
    ? savedTemplates
    : sampleTemplates.map(t => ({ ...t }));

  // Pick template IDs for weekday/weekend from samples
  const weekdayTplId = templates.find(t => t.id === 'template-1')?.id ?? templates[0]?.id;
  const weekendTplId = templates.find(t => t.id === 'template-2')?.id ?? templates[1]?.id ?? weekdayTplId;

  const firstLaunch = new Date(meta.firstLaunchAt);
  const start = startOfWeekMonday(firstLaunch);

  const baseAssignments: ScheduleAssignment[] = Array.isArray(savedAssignments) ? [...savedAssignments] : [];

  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const ds = formatDateLocal(d);
    const exists = baseAssignments.find(a => a.date === ds);
    if (exists) continue; // respect existing
    const day = d.getDay();
    const isWeekend = day === 0 || day === 6; // Sun or Sat
    const templateId = isWeekend ? weekendTplId : weekdayTplId;
    if (!templateId) continue;
    baseAssignments.push({
      id: `assign-${ds}`,
      templateId,
      date: ds,
      assignedAt: new Date().toISOString(),
    });
  }

  // Persist seed
  await saveTemplates(templates);
  await saveScheduleAssignments(baseAssignments);
  const nextMeta: AppMeta = { ...meta, seeded: true };
  await saveMeta(nextMeta);

  if (__DEV__) {
    console.debug('[seeding] applied. templates=', templates.length, 'assignments=', baseAssignments.length);
  }

  return { templates, assignments: baseAssignments, meta: nextMeta };
}
