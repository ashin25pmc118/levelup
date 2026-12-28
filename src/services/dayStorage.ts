export interface DayTask {
  id: string;
  title: string;
  time: string; // HH:MM (24h) or ""
  done: boolean;
  createdAt: string;
}

export interface DayData {
  wakeTime: string;
  tasks: DayTask[];
}

export const DAY_STORAGE_KEY = 'wakesharp_day_v1';

const DEFAULT_DATA: DayData = {
  wakeTime: '07:00',
  tasks: []
};

function isValidHHMM(val: unknown): val is string {
  return typeof val === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(val);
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

export function loadDayData(): DayData {
  try {
    const raw = localStorage.getItem(DAY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DATA, tasks: [] };
    const parsed = JSON.parse(raw) as Partial<DayData>;
    const wakeTime = isValidHHMM(parsed.wakeTime) ? parsed.wakeTime : '07:00';
    const tasks = Array.isArray(parsed.tasks)
      ? parsed.tasks
          .filter(
            (t): t is DayTask =>
              Boolean(t) &&
              typeof t.id === 'string' &&
              typeof t.title === 'string' &&
              t.title.trim().length > 0
          )
          .map(t => ({
            id: t.id,
            title: t.title.trim(),
            time: isValidHHMM(t.time) ? t.time : '',
            done: Boolean(t.done),
            createdAt: typeof t.createdAt === 'string' ? t.createdAt : new Date().toISOString()
          }))
      : [];
    return { wakeTime, tasks: sortTasksByTime(tasks) };
  } catch {
    return { ...DEFAULT_DATA, tasks: [] };
  }
}

export function saveDayData(data: DayData): DayData {
  const normalized: DayData = {
    wakeTime: isValidHHMM(data.wakeTime) ? data.wakeTime : '07:00',
    tasks: sortTasksByTime(data.tasks)
  };
  try {
    localStorage.setItem(DAY_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota errors
  }
  return normalized;
}

export function addTaskItem(data: DayData, title: string, time: string): DayData {
  const cleanTitle = title.trim();
  if (!cleanTitle) return data;
  const nextTask: DayTask = {
    id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: cleanTitle,
    time: isValidHHMM(time) ? time : '',
    done: false,
    createdAt: new Date().toISOString()
  };
  return saveDayData({
    ...data,
    tasks: [...data.tasks, nextTask]
  });
}

export function updateTaskItem(
  data: DayData,
  id: string,
  patch: { title?: string; time?: string; done?: boolean }
): DayData {
  const tasks = data.tasks.map(t => {
    if (t.id !== id) return t;
    const nextTitle = typeof patch.title === 'string' ? patch.title.trim() || t.title : t.title;
    const nextTime = patch.time !== undefined ? (isValidHHMM(patch.time) ? patch.time : '') : t.time;
    const nextDone = patch.done !== undefined ? patch.done : t.done;
    return { ...t, title: nextTitle, time: nextTime, done: nextDone };
  });
  return saveDayData({ ...data, tasks });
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

export function exportBackupJson(data: DayData): string {
  return JSON.stringify(
    {
      app: 'WakeSharp',
      version: 1,
      exportedAt: new Date().toISOString(),
      wakeTime: data.wakeTime,
      tasks: data.tasks
    },
    null,
    2
  );
}

export function importBackupJson(rawText: string): {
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
    const tasks: DayTask[] = parsed.tasks
      .filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as Record<string, unknown>).title === 'string' &&
          String((item as Record<string, unknown>).title).trim().length > 0
      )
      .map((item, index) => ({
        id:
          typeof item.id === 'string' && item.id.trim()
            ? item.id
            : `imp_${Date.now()}_${index}`,
        title: String(item.title).trim(),
        time: isValidHHMM(item.time) ? item.time : '',
        done: Boolean(item.done),
        createdAt:
          typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString()
      }));

    const saved = saveDayData({ wakeTime, tasks });
    return {
      ok: true,
      data: saved,
      message: `Restored ${saved.tasks.length} task${saved.tasks.length === 1 ? '' : 's'}.`
    };
  } catch {
    return { ok: false, message: 'Could not read that file. Make sure it is valid JSON.' };
  }
}

export function clearDayData(): DayData {
  try {
    localStorage.removeItem(DAY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return { wakeTime: '07:00', tasks: [] };
}
