import React, { useRef, useState } from 'react';
import { AlarmClock, Check, Download, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import {
  addTaskItem,
  DayData,
  DayTask,
  deleteTaskItem,
  exportBackupJson,
  formatTime12h,
  importBackupJson,
  loadDayData,
  updateTaskItem,
  updateWakeTime
} from '../services/dayStorage';

export const MyDayPage: React.FC = () => {
  const [dayData, setDayData] = useState<DayData>(() => loadDayData());
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('08:00');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editTime, setEditTime] = useState('');

  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const openAddForm = () => {
    setEditingId(null);
    setIsAdding(true);
    setStatusMessage(null);
    setTimeout(() => titleInputRef.current?.focus(), 40);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const updated = addTaskItem(dayData, newTitle, newTime);
    setDayData(updated);
    setNewTitle('');
    setIsAdding(false);
    setStatusMessage({ type: 'ok', text: 'Task saved.' });
  };

  const handleToggleDone = (task: DayTask) => {
    setDayData(updateTaskItem(dayData, task.id, { done: !task.done }));
  };

  const startEdit = (task: DayTask) => {
    setIsAdding(false);
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditTime(task.time);
    setStatusMessage(null);
  };

  const saveEdit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    setDayData(updateTaskItem(dayData, id, { title: editTitle, time: editTime }));
    setEditingId(null);
    setStatusMessage({ type: 'ok', text: 'Task updated.' });
  };

  const handleDelete = (id: string) => {
    setDayData(deleteTaskItem(dayData, id));
    if (editingId === id) setEditingId(null);
  };

  const handleWakeChange = (val: string) => {
    const next = updateWakeTime(dayData, val);
    setDayData(next);
    setStatusMessage({ type: 'ok', text: `Wake time set to ${formatTime12h(next.wakeTime)}.` });
  };

  const handleExport = () => {
    const json = exportBackupJson(dayData);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wakesharp-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage({ type: 'ok', text: 'Backup downloaded.' });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = evt => {
      const content = typeof evt.target?.result === 'string' ? evt.target.result : '';
      const result = importBackupJson(content);
      if (result.ok && result.data) {
        setDayData(result.data);
        setStatusMessage({ type: 'ok', text: result.message });
      } else {
        setStatusMessage({ type: 'err', text: result.message });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const doneCount = dayData.tasks.filter(t => t.done).length;

  return (
    <div className="space-y-5">
      {/* Header & Wake Time */}
      <section className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-white">My Day</h1>
          <p className="text-xs text-slate-300 mt-0.5">
            {dayData.tasks.length === 0
              ? 'No tasks yet'
              : `${doneCount} of ${dayData.tasks.length} done`}
          </p>
        </div>

        <label className="flex items-center gap-2 rounded-xl bg-[#16284d] border border-[#253d70] px-3 py-2 cursor-pointer">
          <AlarmClock className="w-4 h-4 text-orange-400 shrink-0" />
          <span className="text-xs text-slate-200 font-medium">Wake</span>
          <input
            type="time"
            aria-label="Wake time"
            value={dayData.wakeTime}
            onChange={e => handleWakeChange(e.target.value)}
            className="bg-transparent text-white text-sm font-semibold focus:outline-none"
          />
        </label>
      </section>

      {statusMessage && (
        <div
          role="status"
          className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${
            statusMessage.type === 'ok'
              ? 'bg-[#16284d] border-[#253d70] text-slate-100'
              : 'bg-red-950/60 border-red-500/40 text-red-200'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* One Main Orange Button (Add task OR Save task form) */}
      {!isAdding ? (
        <button
          type="button"
          onClick={openAddForm}
          className="w-full min-h-[52px] px-5 py-3.5 rounded-xl bg-orange-500 hover:bg-orange-400 active:bg-orange-600 text-[#081226] font-bold text-base flex items-center justify-center gap-2 transition-colors shadow-lg shadow-orange-500/20"
        >
          <Plus className="w-5 h-5" />
          <span>Add task</span>
        </button>
      ) : (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">New task</h2>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              aria-label="Close add form"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#16284d]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2.5">
            <input
              ref={titleInputRef}
              type="text"
              required
              placeholder="What do you need to do?"
              aria-label="Task name"
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#081226] border border-[#253d70] text-white placeholder:text-slate-400 focus:outline-none focus:border-orange-400"
            />
            <div className="flex items-center gap-3">
              <label className="text-xs font-medium text-slate-300 shrink-0" htmlFor="new-task-time">
                Time (optional)
              </label>
              <input
                id="new-task-time"
                type="time"
                value={newTime}
                onChange={e => setNewTime(e.target.value)}
                className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#081226] border border-[#253d70] text-white focus:outline-none focus:border-orange-400"
              />
              {newTime && (
                <button
                  type="button"
                  onClick={() => setNewTime('')}
                  className="text-xs text-slate-300 hover:text-white px-2 py-2"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-orange-500 hover:bg-orange-400 text-[#081226] font-bold text-base transition-colors"
          >
            Save task
          </button>
        </form>
      )}

      {/* Tasks Sorted by Time */}
      <section className="space-y-2.5">
        {dayData.tasks.length === 0 ? (
          <div className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-6 text-center space-y-1">
            <p className="text-base font-semibold text-white">Your day is clear</p>
            <p className="text-sm text-slate-300">
              Tap &ldquo;Add task&rdquo; above to plan your first item.
            </p>
          </div>
        ) : (
          dayData.tasks.map(task => {
            const isEditing = editingId === task.id;
            if (isEditing) {
              return (
                <form
                  key={task.id}
                  onSubmit={e => saveEdit(e, task.id)}
                  className="rounded-2xl bg-[#0f1d3a] border border-orange-400/60 p-4 space-y-3"
                >
                  <input
                    type="text"
                    required
                    aria-label="Edit task name"
                    value={editTitle}
                    onChange={e => setEditTitle(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#081226] border border-[#253d70] text-white focus:outline-none focus:border-orange-400"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      aria-label="Edit task time"
                      value={editTime}
                      onChange={e => setEditTime(e.target.value)}
                      className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#081226] border border-[#253d70] text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="min-h-[44px] px-4 rounded-xl bg-[#16284d] border border-orange-400 text-orange-300 font-semibold text-sm"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="min-h-[44px] px-3 rounded-xl bg-[#081226] border border-[#253d70] text-slate-300 text-sm"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              );
            }

            return (
              <div
                key={task.id}
                className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-3.5 flex items-center gap-3"
              >
                <button
                  type="button"
                  onClick={() => handleToggleDone(task)}
                  aria-label={task.done ? `Mark ${task.title} not done` : `Tick off ${task.title}`}
                  className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                    task.done
                      ? 'bg-orange-500 border-orange-500 text-[#081226]'
                      : 'bg-[#081226] border-[#35528c] text-transparent hover:border-orange-400'
                  }`}
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                </button>

                <div className="flex-1 min-w-0">
                  <p
                    className={`text-base font-medium break-words ${
                      task.done ? 'line-through text-slate-400' : 'text-white'
                    }`}
                  >
                    {task.title}
                  </p>
                  <p className="text-xs text-slate-300 mt-0.5">{formatTime12h(task.time)}</p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(task)}
                    aria-label={`Edit ${task.title}`}
                    className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-[#16284d]"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(task.id)}
                    aria-label={`Delete ${task.title}`}
                    className="p-2 rounded-lg text-slate-300 hover:text-red-300 hover:bg-[#16284d]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Export & Import Backup */}
      <section className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-4 space-y-3">
        <div>
          <h2 className="text-sm font-bold text-white">Backup</h2>
          <p className="text-xs text-slate-300">
            Save a copy of your tasks and wake time, or restore from a file.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-[#16284d] hover:bg-[#1d3566] border border-[#253d70] text-white text-sm font-medium flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4 text-orange-400" />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-[#16284d] hover:bg-[#1d3566] border border-[#253d70] text-white text-sm font-medium flex items-center justify-center gap-2"
          >
            <Upload className="w-4 h-4 text-orange-400" />
            <span>Import</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </section>
    </div>
  );
};
