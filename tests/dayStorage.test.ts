import { describe, it, expect, beforeEach } from 'vitest';

const memoryStore = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => (memoryStore.has(k) ? memoryStore.get(k)! : null),
  setItem: (k: string, v: string) => memoryStore.set(k, String(v)),
  removeItem: (k: string) => memoryStore.delete(k),
  clear: () => memoryStore.clear(),
  key: (i: number) => Array.from(memoryStore.keys())[i] ?? null,
  get length() {
    return memoryStore.size;
  }
};

import {
  addTaskItem,
  clearDayData,
  commitImportedData,
  DAY_STORAGE_KEY,
  deleteTaskItem,
  exportBackupJson,
  formatLastBackupLabel,
  formatTime12h,
  getBackupFilename,
  getLateMinutes,
  getRecentMorningChecks,
  isTaskDoneOnDate,
  isTaskLate,
  isTaskScheduledForDate,
  isTaskSkippedOnDate,
  loadDayData,
  markBackupExported,
  parseBackupJson,
  restoreTaskItem,
  setMorningCheck,
  toggleTaskDoneForDate,
  toggleTaskSkipForDate,
  updateTaskItem,
  updateWakeTime
} from '../src/services/dayStorage';

describe('dayStorage', () => {
  beforeEach(() => {
    memoryStore.clear();
  });

  it('adds tasks and keeps timed items sorted before Anytime', () => {
    let data = loadDayData('2026-12-28');
    data = addTaskItem(data, 'Evening walk', '18:30', 'daily');
    data = addTaskItem(data, 'Drink water', '07:15', 'daily');
    data = addTaskItem(data, 'Read book', '', 'once');

    expect(data.tasks.map(t => t.title)).toEqual([
      'Drink water',
      'Evening walk',
      'Read book'
    ]);

    const reloaded = loadDayData('2026-12-28');
    expect(reloaded.tasks).toHaveLength(3);
    expect(formatTime12h('07:15')).toBe('7:15 AM');
    expect(formatTime12h('18:30')).toBe('6:30 PM');
    expect(formatTime12h('')).toBe('Anytime');
  });

  it('resets daily ticks automatically on the next local date', () => {
    let data = loadDayData('2026-12-28');
    data = addTaskItem(data, 'Stretch', '07:00', 'daily');
    const id = data.tasks[0].id;

    data = toggleTaskDoneForDate(data, id, '2026-12-28');
    expect(isTaskDoneOnDate(data.tasks[0], '2026-12-28')).toBe(true);
    expect(isTaskDoneOnDate(data.tasks[0], '2026-12-29')).toBe(false);

    data = toggleTaskDoneForDate(data, id, '2026-12-28');
    expect(isTaskDoneOnDate(data.tasks[0], '2026-12-28')).toBe(false);
  });

  it('skips a recurring task for today only and resets tomorrow', () => {
    let data = loadDayData('2026-12-28');
    data = addTaskItem(data, 'Workout', '07:00', 'daily');
    const id = data.tasks[0].id;

    data = toggleTaskSkipForDate(data, id, '2026-12-28');
    expect(isTaskSkippedOnDate(data.tasks[0], '2026-12-28')).toBe(true);
    expect(isTaskSkippedOnDate(data.tasks[0], '2026-12-29')).toBe(false);
    expect(isTaskLate(data.tasks[0], new Date(2026, 11, 28, 9, 0, 0))).toBe(false);

    // Ticking done clears skip for that date
    data = toggleTaskDoneForDate(data, id, '2026-12-28');
    expect(isTaskSkippedOnDate(data.tasks[0], '2026-12-28')).toBe(false);
    expect(isTaskDoneOnDate(data.tasks[0], '2026-12-28')).toBe(true);
  });

  it('filters tasks by repeat schedule (daily, weekdays, weekends, once)', () => {
    let data = loadDayData('2026-12-28'); // Monday
    data = addTaskItem(data, 'Leave for work', '08:30', 'weekdays');
    data = addTaskItem(data, 'Laundry', '10:00', 'weekends');
    data = addTaskItem(data, 'Brush teeth', '07:10', 'daily');
    data = addTaskItem(data, 'Call bank', '11:00', 'once');

    const monTasks = data.tasks.filter(t => isTaskScheduledForDate(t, '2026-12-28')).map(t => t.title);
    expect(monTasks).toEqual(['Brush teeth', 'Leave for work', 'Call bank']);

    const satTasks = data.tasks.filter(t => isTaskScheduledForDate(t, '2026-12-26')).map(t => t.title);
    expect(satTasks).toEqual(['Brush teeth', 'Laundry', 'Call bank']);

    const bankId = data.tasks.find(t => t.title === 'Call bank')!.id;
    data = toggleTaskDoneForDate(data, bankId, '2026-12-28');
    const bankTask = data.tasks.find(t => t.id === bankId)!;
    expect(isTaskScheduledForDate(bankTask, '2026-12-28')).toBe(true);
    expect(isTaskScheduledForDate(bankTask, '2026-12-29')).toBe(false);
  });

  it('detects late tasks accurately', () => {
    let data = loadDayData('2026-12-28');
    data = addTaskItem(data, 'Leave for work', '08:30', 'daily');
    const task = data.tasks[0];

    const early = new Date(2026, 11, 28, 8, 15, 0);
    const late = new Date(2026, 11, 28, 9, 5, 0);
    expect(isTaskLate(task, early)).toBe(false);
    expect(isTaskLate(task, late)).toBe(true);
    expect(getLateMinutes(task, late)).toBe(35);

    data = toggleTaskDoneForDate(data, task.id, '2026-12-28');
    expect(isTaskLate(data.tasks[0], late)).toBe(false);
  });

  it('migrates legacy v1 tasks without losing them', () => {
    memoryStore.set(
      DAY_STORAGE_KEY,
      JSON.stringify({
        wakeTime: '06:30',
        tasks: [
          { id: 'old1', title: 'Drink water', time: '07:00', done: true, createdAt: '2026-12-27T07:00:00.000Z' },
          { id: 'old2', title: 'Pack bag', time: '', done: false, createdAt: '2026-12-27T08:00:00.000Z' }
        ]
      })
    );

    const migrated = loadDayData('2026-12-28');
    expect(migrated.version).toBe(3);
    expect(migrated.wakeTime).toBe('06:30');
    expect(migrated.tasks).toHaveLength(2);
    expect(migrated.tasks[0].repeat).toBe('daily');
    expect(migrated.tasks[0].skippedDate).toBeNull();
    expect(isTaskDoneOnDate(migrated.tasks[0], '2026-12-28')).toBe(true);
    expect(isTaskDoneOnDate(migrated.tasks[0], '2026-12-29')).toBe(false);
    expect(isTaskDoneOnDate(migrated.tasks[1], '2026-12-28')).toBe(false);
  });

  it('edits, deletes, and restores tasks for Undo', () => {
    let data = loadDayData('2026-12-28');
    data = updateWakeTime(data, '06:45');
    data = addTaskItem(data, 'Stretch', '07:00', 'daily');
    const original = data.tasks[0];

    data = updateTaskItem(data, original.id, { title: 'Morning stretch', repeat: 'weekdays' });
    expect(loadDayData('2026-12-28').tasks[0].title).toBe('Morning stretch');
    expect(loadDayData('2026-12-28').tasks[0].repeat).toBe('weekdays');

    const snapshot = data.tasks[0];
    data = deleteTaskItem(data, snapshot.id);
    expect(loadDayData('2026-12-28').tasks).toHaveLength(0);

    data = restoreTaskItem(data, snapshot);
    expect(loadDayData('2026-12-28').tasks).toHaveLength(1);
    expect(loadDayData('2026-12-28').tasks[0].id).toBe(snapshot.id);
  });

  it('records and summarizes 7-day morning checks', () => {
    let data = loadDayData('2026-12-28');
    data = setMorningCheck(data, '2026-12-26', 'no');
    data = setMorningCheck(data, '2026-12-27', 'yes');
    data = setMorningCheck(data, '2026-12-28', 'yes');

    const recent = getRecentMorningChecks(data, 7, new Date(2026, 11, 28, 9, 0, 0));
    expect(recent).toHaveLength(7);
    expect(recent[6].dateKey).toBe('2026-12-28');
    expect(recent[6].isToday).toBe(true);
    expect(recent[6].status).toBe('yes');
    expect(recent[5].status).toBe('yes');
    expect(recent[4].status).toBe('no');
  });

  it('tracks last backup date, formats local filename, and parses before committing', () => {
    const earlyMorningLocal = new Date(2026, 11, 28, 0, 30, 0);
    expect(getBackupFilename(earlyMorningLocal)).toBe('wakesharp-backup-2026-12-28.json');

    let data = loadDayData('2026-12-28');
    expect(formatLastBackupLabel(data.lastBackupDate, '2026-12-28')).toBe('Never backed up');

    data = updateWakeTime(data, '06:50');
    data = addTaskItem(data, 'Study', '09:00', 'weekdays');
    data = setMorningCheck(data, '2026-12-28', 'yes');
    data = markBackupExported(data, earlyMorningLocal);

    expect(formatLastBackupLabel(data.lastBackupDate, '2026-12-28')).toBe('Last backup: Today');
    expect(formatLastBackupLabel(data.lastBackupDate, '2026-12-29')).toBe('Last backup: Yesterday');
    expect(formatLastBackupLabel(data.lastBackupDate, '2027-01-01')).toBe('Last backup: 4 days ago');

    const json = exportBackupJson(data, earlyMorningLocal);
    clearDayData();
    expect(loadDayData('2026-12-28').tasks).toHaveLength(0);

    const bad = parseBackupJson('{broken');
    expect(bad.ok).toBe(false);

    const parsed = parseBackupJson(json, '2026-12-28');
    expect(parsed.ok).toBe(true);
    expect(loadDayData('2026-12-28').tasks).toHaveLength(0);

    commitImportedData(parsed.data!);
    const reloaded = loadDayData('2026-12-28');
    expect(reloaded.tasks).toHaveLength(1);
    expect(reloaded.tasks[0].title).toBe('Study');
    expect(reloaded.morningChecks['2026-12-28']).toBe('yes');
  });
});
