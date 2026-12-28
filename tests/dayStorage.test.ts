import { describe, it, expect, beforeEach } from 'vitest';

const memoryStore = new Map<string, string>();
(globalThis as any).localStorage = {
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
  deleteTaskItem,
  exportBackupJson,
  formatTime12h,
  importBackupJson,
  loadDayData,
  updateTaskItem,
  updateWakeTime
} from '../src/services/dayStorage';

describe('dayStorage', () => {
  beforeEach(() => {
    memoryStore.clear();
  });

  it('adds tasks and keeps them sorted by time', () => {
    let data = loadDayData();
    data = addTaskItem(data, 'Evening walk', '18:30');
    data = addTaskItem(data, 'Drink water', '07:15');
    data = addTaskItem(data, 'Read book', '');

    expect(data.tasks.map(t => t.title)).toEqual([
      'Drink water',
      'Evening walk',
      'Read book'
    ]);

    const reloaded = loadDayData();
    expect(reloaded.tasks).toHaveLength(3);
    expect(formatTime12h('07:15')).toBe('7:15 AM');
    expect(formatTime12h('18:30')).toBe('6:30 PM');
  });

  it('edits, ticks off, deletes tasks and updates wake time', () => {
    let data = loadDayData();
    data = updateWakeTime(data, '06:45');
    data = addTaskItem(data, 'Stretch', '07:00');
    const id = data.tasks[0].id;

    data = updateTaskItem(data, id, { title: 'Morning stretch', done: true });
    expect(loadDayData().tasks[0].title).toBe('Morning stretch');
    expect(loadDayData().tasks[0].done).toBe(true);
    expect(loadDayData().wakeTime).toBe('06:45');

    data = deleteTaskItem(data, id);
    expect(loadDayData().tasks).toHaveLength(0);
  });

  it('exports and imports backup JSON cleanly and rejects invalid JSON', () => {
    let data = loadDayData();
    data = updateWakeTime(data, '07:00');
    data = addTaskItem(data, 'Study', '09:00');

    const json = exportBackupJson(data);
    clearDayData();
    expect(loadDayData().tasks).toHaveLength(0);

    const bad = importBackupJson('{broken');
    expect(bad.ok).toBe(false);

    const restored = importBackupJson(json);
    expect(restored.ok).toBe(true);
    expect(loadDayData().tasks).toHaveLength(1);
    expect(loadDayData().tasks[0].title).toBe('Study');
  });
});
