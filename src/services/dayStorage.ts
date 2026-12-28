import {
  addDaysLocalKey,
  getLocalDateKey,
  getLocalTimeHHMM,
  parseLocalDateKey,
  timeToMinutes
} from '../utils/dateUtils';

export type RepeatSchedule = 'once' | 'daily' | 'weekdays' | 'weekends';

export type MorningCheckStatus = 'yes' | 'no';

export interface DayTask {
  id: string;
  title: string;
  time: string; // HH:MM (24h) or ""
  repeat: RepeatSchedule;
  lastDoneDate: string | null; // YYYY-MM-DD in local time, or null
  skippedDate: string | null; // YYYY-MM-DD in local time, or null
  createdAt: string;
}

export interface DayData {
  version: 3;
  wakeTime: string;
  lastBackupDate: string | null;
  tasks: DayTask[];
  morningChecks: Record<string, MorningCheckStatus>;
}

export interface RecentMorningCheck {
  dateKey: string;
  dayShort: string;
  dayNum: string;
  status: MorningCheckStatus | null;
  isToday: boolean;
}

export const DAY_STORAGE_KEY = 'wakesharp_day_v1';

const VALID_REPEATS: RepeatSchedule[] = ['once', 'daily', 'weekdays', 'weekends'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function createDefaultData(): DayData {
  return {
    version: 3,
    wakeTime: '07:00',
    lastBackupDate: null,
    tasks: [],
    morningChecks: {}
  };
}

export function isValidHHMM(val: unknown): val is string {
  return typeof val === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(val);
}

export function isValidDateKey(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

function normalizeRepeat(val: unknown, fallback: RepeatSchedule = 'daily'): RepeatSchedule {
  return typeof val === 'string' && VALID_REPEATS.includes(val as RepeatSchedule)
    ? (val as RepeatSchedule)
    : fallback;
}

function normalizeMorningChecks(raw: unknown): Record<string, MorningCheckStatus> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, MorningCheckStatus> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (isValidDateKey(key) && (val === 'yes' || val === 'no')) {
      result[key] = val;
    }
  }
  return result;
}

function migrateTask(item: Record<string, unknown>, index: number, todayKey: string): DayTask | null {
  if (typeof item.title !== 'string') return null;
  const cleanTitle = item.title.trim();
  if (!cleanTitle) return null;

  let lastDoneDate: string | null = null;
  if (isValidDateKey(item.lastDoneDate)) {
    lastDoneDate = item.lastDoneDate;
  } else if (item.lastDoneDate === null) {
    lastDoneDate = null;
  } else if (item.done === true) {
    // Legacy v1 migration: preserve today's tick; it resets automatically tomorrow.
    lastDoneDate = todayKey;
  }

  const skippedDate = isValidDateKey(item.skippedDate) ? item.skippedDate : null;

  return {
    id:
      typeof item.id === 'string' && item.id.trim()
        ? item.id
        : `t_${Date.now()}_${index}`,
    title: cleanTitle,
    time: isValidHHMM(item.time) ? item.time : '',
    repeat: normalizeRepeat(item.repeat, 'daily'),
    lastDoneDate,
    skippedDate,
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString()
  };
}

export function sortTasksByTime(tasks: DayTask[]): DayTask[] {
  return [...tasks].sort((a, b) => {
    const aHas = isValidHHMM(a.time);
    const bHas = isValidHHMM(b.time);
    if (aHas && bHas) {
      if (a.time !== b.time) return a.time.localeCompare(b.time);
    } else if (aHas !== bHas) {
      return aHas ? -1 : 1;
    }
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export function formatTime12h(hhmm: string): string {
  if (!isValidHHMM(hhmm)) return 'Anytime';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

export function formatRepeatLabel(repeat: RepeatSchedule): string {
  switch (repeat) {
    case 'daily':
      return 'Every day';
    case 'weekdays':
      return 'Weekdays';
    case 'weekends':
      return 'Weekends';
    case 'once':
      return 'Once';
  }
}

export function isTaskDoneOnDate(task: DayTask, dateKey: string = getLocalDateKey()): boolean {
  return task.lastDoneDate === dateKey;
}

export function isTaskSkippedOnDate(task: DayTask, dateKey: string = getLocalDateKey()): boolean {
  return task.skippedDate === dateKey;
}

export function isTaskScheduledForDate(task: DayTask, dateKey: string = getLocalDateKey()): boolean {
  const day = parseLocalDateKey(dateKey).getDay(); // 0=Sun .. 6=Sat
  switch (task.repeat) {
    case 'daily':
      return true;
    case 'weekdays':
      return day >= 1 && day <= 5;
    case 'weekends':
      return day === 0 || day === 6;
    case 'once':
      return !task.lastDoneDate || task.lastDoneDate >= dateKey;
  }
}

export function getLateMinutes(task: DayTask, now: Date = new Date()): number {
  if (!isValidHHMM(task.time)) return 0;
  const dateKey = getLocalDateKey(now);
  if (
    !isTaskScheduledForDate(task, dateKey) ||
    isTaskDoneOnDate(task, dateKey) ||
    isTaskSkippedOnDate(task, dateKey)
  ) {
    return 0;
  }
  const nowMins = timeToMinutes(getLocalTimeHHMM(now));
  const taskMins = timeToMinutes(task.time);
  return nowMins > taskMins ? nowMins - taskMins : 0;
}

export function isTaskLate(task: DayTask, now: Date = new Date()): boolean {
  return getLateMinutes(task, now) > 0;
}

export function loadDayData(todayKey: string = getLocalDateKey()): DayData {
  try {
    const raw = localStorage.getItem(DAY_STORAGE_KEY);
    if (!raw) return createDefaultData();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return createDefaultData();
    }

    const wakeTime = isValidHHMM(parsed.wakeTime) ? parsed.wakeTime : '07:00';
    const lastBackupDate = isValidDateKey(parsed.lastBackupDate) ? parsed.lastBackupDate : null;
    const rawTasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
    const tasks: DayTask[] = [];
    let needsMigrationSave = parsed.version !== 3;

    rawTasks.forEach((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return;
      const record = item as Record<string, unknown>;
      if (!('repeat' in record) || !('skippedDate' in record) || 'done' in record) {
        needsMigrationSave = true;
      }
      const migrated = migrateTask(record, index, todayKey);
      if (migrated) tasks.push(migrated);
    });

    const morningChecks = normalizeMorningChecks(parsed.morningChecks);
    const normalized: DayData = {
      version: 3,
      wakeTime,
      lastBackupDate,
      tasks: sortTasksByTime(tasks),
      morningChecks
    };

    if (needsMigrationSave) {
      saveDayData(normalized);
    }

    return normalized;
  } catch {
    return createDefaultData();
  }
}

export function saveDayData(data: DayData): DayData {
  const normalized: DayData = {
    version: 3,
    wakeTime: isValidHHMM(data.wakeTime) ? data.wakeTime : '07:00',
    lastBackupDate: isValidDateKey(data.lastBackupDate) ? data.lastBackupDate : null,
    tasks: sortTasksByTime(data.tasks),
    morningChecks: normalizeMorningChecks(data.morningChecks)
  };
  try {
    localStorage.setItem(DAY_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota errors
  }
  return normalized;
}

export function addTaskItem(
  data: DayData,
  title: string,
  time: string,
  repeat: RepeatSchedule = 'daily'
): DayData {
  const cleanTitle = title.trim();
  if (!cleanTitle) return data;
  const nextTask: DayTask = {
    id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: cleanTitle,
    time: isValidHHMM(time) ? time : '',
    repeat: normalizeRepeat(repeat, 'daily'),
    lastDoneDate: null,
    skippedDate: null,
    createdAt: new Date().toISOString()
  };
  return saveDayData({
    ...data,
    tasks: [...data.tasks, nextTask]
  });
}

export function restoreTaskItem(data: DayData, task: DayTask): DayData {
  if (data.tasks.some(t => t.id === task.id)) {
    return data;
  }
  return saveDayData({
    ...data,
    tasks: [...data.tasks, task]
  });
}

export function updateTaskItem(
  data: DayData,
  id: string,
  patch: {
    title?: string;
    time?: string;
    repeat?: RepeatSchedule;
    lastDoneDate?: string | null;
    skippedDate?: string | null;
  }
): DayData {
  const tasks = data.tasks.map(t => {
    if (t.id !== id) return t;
    const nextTitle = typeof patch.title === 'string' ? patch.title.trim() || t.title : t.title;
    const nextTime = patch.time !== undefined ? (isValidHHMM(patch.time) ? patch.time : '') : t.time;
    const nextRepeat = patch.repeat !== undefined ? normalizeRepeat(patch.repeat, t.repeat) : t.repeat;
    const nextLastDone =
      patch.lastDoneDate !== undefined
        ? isValidDateKey(patch.lastDoneDate)
          ? patch.lastDoneDate
          : null
        : t.lastDoneDate;
    const nextSkipped =
      patch.skippedDate !== undefined
        ? isValidDateKey(patch.skippedDate)
          ? patch.skippedDate
          : null
        : t.skippedDate;

    return {
      ...t,
      title: nextTitle,
      time: nextTime,
      repeat: nextRepeat,
      lastDoneDate: nextLastDone,
      skippedDate: nextSkipped
    };
  });
  return saveDayData({ ...data, tasks });
}

export function toggleTaskDoneForDate(
  data: DayData,
  id: string,
  dateKey: string = getLocalDateKey()
): DayData {
  const target = data.tasks.find(t => t.id === id);
  if (!target) return data;
  const nextLastDone = isTaskDoneOnDate(target, dateKey) ? null : dateKey;
  const nextSkipped = target.skippedDate === dateKey ? null : target.skippedDate;
  return updateTaskItem(data, id, {
    lastDoneDate: nextLastDone,
    skippedDate: nextSkipped
  });
}

export function toggleTaskSkipForDate(
  data: DayData,
  id: string,
  dateKey: string = getLocalDateKey()
): DayData {
  const target = data.tasks.find(t => t.id === id);
  if (!target) return data;
  const nextSkipped = isTaskSkippedOnDate(target, dateKey) ? null : dateKey;
  const nextLastDone = target.lastDoneDate === dateKey ? null : target.lastDoneDate;
  return updateTaskItem(data, id, {
    skippedDate: nextSkipped,
    lastDoneDate: nextLastDone
  });
}

export function deleteTaskItem(data: DayData, id: string): DayData {
  return saveDayData({
    ...data,
    tasks: data.tasks.filter(t => t.id !== id)
  });
}

export function updateWakeTime(data: DayData, wakeTime: string): DayData {
  if (!isValidHHMM(wakeTime)) return data;
  return saveDayData({ ...data, wakeTime });
}

export function markBackupExported(data: DayData, now: Date = new Date()): DayData {
  return saveDayData({ ...data, lastBackupDate: getLocalDateKey(now) });
}

export function formatLastBackupLabel(
  lastBackupDate: string | null,
  todayKey: string = getLocalDateKey()
): string {
  if (!isValidDateKey(lastBackupDate)) return 'Never backed up';
  if (lastBackupDate === todayKey) return 'Last backup: Today';
  const yesterdayKey = addDaysLocalKey(-1, todayKey);
  if (lastBackupDate === yesterdayKey) return 'Last backup: Yesterday';

  const diffMs =
    parseLocalDateKey(todayKey).getTime() - parseLocalDateKey(lastBackupDate).getTime();
  const diffDays = Math.round(diffMs / 86_400_000);
  if (diffDays <= 0) return 'Last backup: Today';
  return `Last backup: ${diffDays} days ago`;
}

export function setMorningCheck(
  data: DayData,
  dateKey: string,
  status: MorningCheckStatus | null
): DayData {
  if (!isValidDateKey(dateKey)) return data;
  const nextChecks = { ...data.morningChecks };
  if (status === null) {
    delete nextChecks[dateKey];
  } else {
    nextChecks[dateKey] = status;
  }
  return saveDayData({ ...data, morningChecks: nextChecks });
}

export function getRecentMorningChecks(
  data: DayData,
  days: number = 7,
  referenceDate: Date = new Date()
): RecentMorningCheck[] {
  const todayKey = getLocalDateKey(referenceDate);
  const items: RecentMorningCheck[] = [];
  for (let offset = -(days - 1); offset <= 0; offset++) {
    const dateKey = addDaysLocalKey(offset, todayKey);
    const parsed = parseLocalDateKey(dateKey);
    items.push({
      dateKey,
      dayShort: SHORT_DAYS[parsed.getDay()],
      dayNum: String(parsed.getDate()),
      status: data.morningChecks[dateKey] ?? null,
      isToday: dateKey === todayKey
    });
  }
  return items;
}

export function getBackupFilename(now: Date = new Date()): string {
  return `wakesharp-backup-${getLocalDateKey(now)}.json`;
}

export function exportBackupJson(data: DayData, now: Date = new Date()): string {
  return JSON.stringify(
    {
      app: 'WakeSharp',
      version: 3,
      exportedLocalDate: getLocalDateKey(now),
      exportedAt: now.toISOString(),
      wakeTime: data.wakeTime,
      tasks: data.tasks,
      morningChecks: data.morningChecks
    },
    null,
    2
  );
}

export function parseBackupJson(
  rawText: string,
  todayKey: string = getLocalDateKey()
): {
  ok: boolean;
  data?: DayData;
  message: string;
} {
  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, message: 'Backup must be a valid JSON object.' };
    }
    if (!Array.isArray(parsed.tasks)) {
      return { ok: false, message: 'Backup file is missing the tasks list.' };
    }
    const wakeTime = isValidHHMM(parsed.wakeTime) ? parsed.wakeTime : '07:00';
    const tasks: DayTask[] = [];

    parsed.tasks.forEach((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return;
      const migrated = migrateTask(item as Record<string, unknown>, index, todayKey);
      if (migrated) tasks.push(migrated);
    });

    const data: DayData = {
      version: 3,
      wakeTime,
      lastBackupDate: isValidDateKey(parsed.exportedLocalDate)
        ? parsed.exportedLocalDate
        : todayKey,
      tasks: sortTasksByTime(tasks),
      morningChecks: normalizeMorningChecks(parsed.morningChecks)
    };

    return {
      ok: true,
      data,
      message: `Found ${data.tasks.length} task${data.tasks.length === 1 ? '' : 's'} in backup.`
    };
  } catch {
    return { ok: false, message: 'Could not read that file. Make sure it is valid JSON.' };
  }
}

export function commitImportedData(data: DayData): DayData {
  return saveDayData(data);
}

export function clearDayData(): DayData {
  try {
    localStorage.removeItem(DAY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return createDefaultData();
}
