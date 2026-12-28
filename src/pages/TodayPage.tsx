import React, { useEffect, useRef, useState } from 'react';
import {
  AlarmClock,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  FastForward,
  Plus,
  RotateCcw,
  Trash2,
  X
} from 'lucide-react';
import {
  addTaskItem,
  DayData,
  DayTask,
  deleteTaskItem,
  formatRepeatLabel,
  formatTime12h,
  getLateMinutes,
  getRecentMorningChecks,
  isTaskDoneOnDate,
  isTaskScheduledForDate,
  isTaskSkippedOnDate,
  MorningCheckStatus,
  RepeatSchedule,
  restoreTaskItem,
  setMorningCheck,
  toggleTaskDoneForDate,
  toggleTaskSkipForDate,
  updateTaskItem
} from '../services/dayStorage';
import { addDaysLocalKey, parseLocalDateKey } from '../utils/dateUtils';

interface TodayPageProps {
  dayData: DayData;
  todayKey: string;
  now: Date;
  onUpdateData: (next: DayData) => void;
}

const REPEAT_OPTIONS: { value: RepeatSchedule; label: string }[] = [
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'weekends', label: 'Weekends' },
  { value: 'once', label: 'Once' }
];

function formatLateDuration(minutes: number): string {
  if (minutes < 60) return `Late by ${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `Late by ${h}h` : `Late by ${h}h ${m}m`;
}

function formatShortDate(dateKey: string): string {
  return parseLocalDateKey(dateKey).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
}

export const TodayPage: React.FC<TodayPageProps> = ({
  dayData,
  todayKey,
  now,
  onUpdateData
}) => {
  const [viewDay, setViewDay] = useState<'today' | 'tomorrow'>('today');
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('');
  const [newRepeat, setNewRepeat] = useState<RepeatSchedule>('daily');

  const [editingTask, setEditingTask] = useState<DayTask | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editRepeat, setEditRepeat] = useState<RepeatSchedule>('daily');

  const [showOtherDays, setShowOtherDays] = useState(false);
  const [toast, setToast] = useState<{ text: string; undoTask?: DayTask } | null>(null);

  const addTitleRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const clearToastTimer = () => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  };

  const showToast = (text: string, undoTask?: DayTask) => {
    clearToastTimer();
    setToast({ text, undoTask });
    const duration = undoTask ? 6000 : 3000;
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, duration);
  };

  useEffect(() => {
    return () => clearToastTimer();
  }, []);

  useEffect(() => {
    if (!editingTask) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditingTask(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingTask]);

  const tomorrowKey = addDaysLocalKey(1, todayKey);
  const scheduledToday = dayData.tasks.filter(t => isTaskScheduledForDate(t, todayKey));
  const scheduledTomorrow = dayData.tasks.filter(t => isTaskScheduledForDate(t, tomorrowKey));
  const otherDayTasks = dayData.tasks.filter(t => !isTaskScheduledForDate(t, todayKey));

  const pendingToday = scheduledToday.filter(
    t => !isTaskDoneOnDate(t, todayKey) && !isTaskSkippedOnDate(t, todayKey)
  );
  const finishedToday = scheduledToday.filter(t => isTaskDoneOnDate(t, todayKey));
  const skippedToday = scheduledToday.filter(t => isTaskSkippedOnDate(t, todayKey));

  const nextTask = pendingToday[0] ?? null;
  const remainingTasks = pendingToday.slice(1);
  const nextLateMins = nextTask ? getLateMinutes(nextTask, now) : 0;

  const activeCountToday = scheduledToday.length - skippedToday.length;
  const progressPct =
    activeCountToday > 0 ? Math.round((finishedToday.length / activeCountToday) * 100) : 0;

  const recentChecks = getRecentMorningChecks(dayData, 7, now);
  const todayCheck = dayData.morningChecks[todayKey] ?? null;
  const onTimeCount = recentChecks.filter(c => c.status === 'yes').length;

  const openAddForm = () => {
    setEditingTask(null);
    setNewTitle('');
    setNewTime('');
    setNewRepeat('daily');
    setIsAdding(true);
    setTimeout(() => addTitleRef.current?.focus(), 40);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const next = addTaskItem(dayData, newTitle, newTime, newRepeat);
    onUpdateData(next);
    setNewTitle('');
    setNewTime('');
    setNewRepeat('daily');
    setIsAdding(false);
    showToast('Task saved.');
  };

  const handleToggleDone = (task: DayTask) => {
    onUpdateData(toggleTaskDoneForDate(dayData, task.id, todayKey));
  };

  const openEditScreen = (task: DayTask) => {
    setIsAdding(false);
    setEditingTask(task);
    setEditTitle(task.title);
    setEditTime(task.time);
    setEditRepeat(task.repeat);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !editTitle.trim()) return;
    const next = updateTaskItem(dayData, editingTask.id, {
      title: editTitle,
      time: editTime,
      repeat: editRepeat
    });
    onUpdateData(next);
    setEditingTask(null);
    showToast('Task updated.');
  };

  const handleToggleSkipFromEdit = () => {
    if (!editingTask) return;
    const wasSkipped = isTaskSkippedOnDate(editingTask, todayKey);
    const next = toggleTaskSkipForDate(dayData, editingTask.id, todayKey);
    onUpdateData(next);
    setEditingTask(null);
    showToast(wasSkipped ? 'Returned to today.' : 'Skipped for today.');
  };

  const handleDeleteFromEdit = () => {
    if (!editingTask) return;
    const deleted = editingTask;
    const next = deleteTaskItem(dayData, deleted.id);
    onUpdateData(next);
    setEditingTask(null);
    showToast(`Deleted "${deleted.title}".`, deleted);
  };

  const handleUndoDelete = () => {
    if (!toast?.undoTask) return;
    const restored = restoreTaskItem(dayData, toast.undoTask);
    onUpdateData(restored);
    clearToastTimer();
    setToast(null);
    showToast('Task restored.');
  };

  const handleMorningCheck = (choice: MorningCheckStatus) => {
    const nextStatus = todayCheck === choice ? null : choice;
    onUpdateData(setMorningCheck(dayData, todayKey, nextStatus));
  };

  const renderTaskRow = (
    task: DayTask,
    options: { done?: boolean; skipped?: boolean; interactiveCircle?: boolean } = {}
  ) => {
    const { done = false, skipped = false, interactiveCircle = true } = options;
    const lateMins = done || skipped || !interactiveCircle ? 0 : getLateMinutes(task, now);
    return (
      <div
        key={task.id}
        role="button"
        tabIndex={0}
        onClick={() => openEditScreen(task)}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openEditScreen(task);
          }
        }}
        aria-label={`Edit ${task.title}`}
        className={`rounded-2xl border px-3 py-3 flex items-center gap-3 cursor-pointer transition-colors ${
          skipped
            ? 'bg-[#0b1730] border-[#1f3461] opacity-75 hover:opacity-100'
            : 'bg-[#0f1d3a] hover:bg-[#132447] active:bg-[#16284d] border-[#253d70]'
        }`}
      >
        {interactiveCircle ? (
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              handleToggleDone(task);
            }}
            aria-label={done ? `Mark ${task.title} not done` : `Tick off ${task.title}`}
            className="w-10 h-10 -m-1.5 flex items-center justify-center shrink-0 rounded-xl focus:outline-none"
          >
            <span
              className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-colors ${
                done
                  ? 'bg-orange-500 border-orange-500 text-[#081226]'
                  : 'bg-[#081226] border-[#3d5c9e] text-transparent hover:border-orange-400'
              }`}
            >
              <Check className="w-4 h-4 stroke-[3]" />
            </span>
          </button>
        ) : (
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-full bg-orange-400/70 shrink-0 ml-1"
          />
        )}

        <div className="flex-1 min-w-0">
          <p
            className={`text-base font-medium break-words ${
              done || skipped ? 'line-through text-slate-400' : 'text-white'
            }`}
          >
            {task.title}
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs">
            <span className={lateMins > 0 ? 'text-orange-300 font-semibold' : 'text-slate-300'}>
              {formatTime12h(task.time)}
            </span>
            {lateMins > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 font-semibold">
                Late
              </span>
            )}
            {skipped && (
              <span className="px-1.5 py-0.5 rounded bg-[#16284d] text-slate-300 font-medium">
                Skipped
              </span>
            )}
            <span className="text-slate-400">{formatRepeatLabel(task.repeat)}</span>
          </div>
        </div>
      </div>
    );
  };

  const editingIsSkipped = editingTask ? isTaskSkippedOnDate(editingTask, todayKey) : false;

  return (
    <div className="space-y-4">
      {/* Compact Day Switcher + Progress Summary */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Day view"
            className="inline-grid grid-cols-2 p-1 rounded-xl bg-[#0f1d3a] border border-[#253d70]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewDay === 'today'}
              onClick={() => setViewDay('today')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                viewDay === 'today'
                  ? 'bg-[#16284d] text-orange-400'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewDay === 'tomorrow'}
              onClick={() => setViewDay('tomorrow')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                viewDay === 'tomorrow'
                  ? 'bg-[#16284d] text-orange-400'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Tomorrow
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-300">
            <AlarmClock className="w-3.5 h-3.5 text-orange-400 shrink-0" />
            <span>Wake {formatTime12h(dayData.wakeTime)}</span>
            {viewDay === 'today' && activeCountToday > 0 && (
              <>
                <span className="text-slate-500">·</span>
                <span className="font-semibold text-white">
                  {finishedToday.length}/{activeCountToday}
                </span>
              </>
            )}
          </div>
        </div>

        {viewDay === 'today' && activeCountToday > 0 && (
          <div
            aria-label={`Today progress: ${finishedToday.length} of ${activeCountToday} done`}
            className="h-1.5 w-full rounded-full bg-[#0f1d3a] overflow-hidden"
          >
            <div
              className="h-full bg-orange-500 transition-all duration-300 rounded-full"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </section>

      {viewDay === 'today' ? (
        <>
          {/* 1. NEXT CARD */}
          {nextTask ? (
            <section
              aria-label="Next task"
              className={`rounded-2xl border p-5 space-y-4 ${
                nextLateMins > 0
                  ? 'bg-[#142347] border-orange-400/70'
                  : 'bg-[#0f1d3a] border-[#253d70]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-orange-400">
                  Next
                </span>
                {nextLateMins > 0 ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-orange-500/20 border border-orange-400/50 text-orange-300 text-xs font-bold">
                    {formatLateDuration(nextLateMins)}
                  </span>
                ) : (
                  <span className="text-xs text-slate-300">
                    {pendingToday.length} left today
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => openEditScreen(nextTask)}
                className="w-full text-left space-y-1.5 focus:outline-none group"
              >
                <h1 className="text-2xl font-extrabold text-white leading-snug break-words group-hover:text-orange-200 transition-colors">
                  {nextTask.title}
                </h1>
                <div className="flex items-center gap-2 text-sm text-slate-300">
                  <Clock className="w-4 h-4 text-orange-400 shrink-0" />
                  <span>{formatTime12h(nextTask.time)}</span>
                  <span className="text-slate-500">·</span>
                  <span>{formatRepeatLabel(nextTask.repeat)}</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleToggleDone(nextTask)}
                className="w-full min-h-[52px] px-5 py-3.5 rounded-xl bg-orange-500 hover:bg-orange-400 active:bg-orange-600 text-[#081226] font-bold text-base flex items-center justify-center gap-2 transition-colors shadow-lg shadow-orange-500/20"
              >
                <Check className="w-5 h-5 stroke-[3]" />
                <span>Done</span>
              </button>
            </section>
          ) : (
            <section className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-5 text-center space-y-1">
              <h1 className="text-xl font-extrabold text-white">
                {scheduledToday.length === 0 ? 'Your day is clear' : 'All done for today'}
              </h1>
              <p className="text-sm text-slate-300">
                {scheduledToday.length === 0
                  ? 'Tap "+ Add" below to plan your first task.'
                  : `${finishedToday.length} finished${
                      skippedToday.length > 0 ? ` · ${skippedToday.length} skipped` : ''
                    }.`}
              </p>
            </section>
          )}

          {/* 2. REMAINING TASKS */}
          {remainingTasks.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300 px-1">
                Remaining ({remainingTasks.length})
              </h2>
              <div className="space-y-2">
                {remainingTasks.map(task => renderTaskRow(task))}
              </div>
            </section>
          )}

          {/* 3. FINISHED & SKIPPED TASKS */}
          {(finishedToday.length > 0 || skippedToday.length > 0) && (
            <section className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 px-1">
                Finished ({finishedToday.length})
                {skippedToday.length > 0 ? ` · Skipped (${skippedToday.length})` : ''}
              </h2>
              <div className="space-y-2">
                {finishedToday.map(task => renderTaskRow(task, { done: true }))}
                {skippedToday.map(task => renderTaskRow(task, { skipped: true }))}
              </div>
            </section>
          )}
        </>
      ) : (
        /* TOMORROW PREVIEW (Night check) */
        <section aria-label="Tomorrow preview" className="space-y-3">
          <div className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-4 space-y-1">
            <h1 className="text-lg font-extrabold text-white">
              Tomorrow · {formatShortDate(tomorrowKey)}
            </h1>
            <p className="text-xs text-slate-300">
              {scheduledTomorrow.length === 0
                ? 'No tasks scheduled for tomorrow yet.'
                : `${scheduledTomorrow.length} task${
                    scheduledTomorrow.length === 1 ? '' : 's'
                  } planned. Set your phone alarm for ${formatTime12h(dayData.wakeTime)} tonight.`}
            </p>
          </div>

          {scheduledTomorrow.length > 0 && (
            <div className="space-y-2">
              {scheduledTomorrow.map(task =>
                renderTaskRow(task, { interactiveCircle: false })
              )}
            </div>
          )}
        </section>
      )}

      {/* 4. + ADD BUTTON OR ADD FORM */}
      {!isAdding ? (
        <button
          type="button"
          onClick={openAddForm}
          className={`w-full min-h-[50px] px-5 py-3 rounded-xl font-bold text-base flex items-center justify-center gap-2 transition-colors ${
            viewDay === 'today' && nextTask
              ? 'bg-[#0f1d3a] hover:bg-[#16284d] border-2 border-orange-400/75 text-orange-300'
              : 'bg-orange-500 hover:bg-orange-400 active:bg-orange-600 text-[#081226] shadow-lg shadow-orange-500/20'
          }`}
        >
          <Plus className="w-5 h-5" />
          <span>Add</span>
        </button>
      ) : (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-2xl bg-[#0f1d3a] border border-orange-400/60 p-4 space-y-3.5"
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

          <input
            ref={addTitleRef}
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

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-300">Repeat</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Repeat schedule">
              {REPEAT_OPTIONS.map(opt => {
                const active = newRepeat === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setNewRepeat(opt.value)}
                    className={`min-h-[40px] px-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-[#16284d] border-orange-400 text-orange-300'
                        : 'bg-[#081226] border-[#253d70] text-slate-300 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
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

      {/* 5. MORNING CHECK ("I left on time" + 7-day view) */}
      {viewDay === 'today' && (
        <section className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">I left on time</h2>
              <p className="text-xs text-slate-300">
                {onTimeCount} of 7 days on time
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={todayCheck === 'yes'}
                onClick={() => handleMorningCheck('yes')}
                className={`min-h-[40px] px-4 rounded-xl text-sm font-bold border transition-colors ${
                  todayCheck === 'yes'
                    ? 'bg-emerald-500 border-emerald-400 text-[#081226]'
                    : 'bg-[#081226] border-[#253d70] text-slate-200 hover:border-emerald-400'
                }`}
              >
                Yes
              </button>
              <button
                type="button"
                aria-pressed={todayCheck === 'no'}
                onClick={() => handleMorningCheck('no')}
                className={`min-h-[40px] px-4 rounded-xl text-sm font-bold border transition-colors ${
                  todayCheck === 'no'
                    ? 'bg-red-500/90 border-red-400 text-white'
                    : 'bg-[#081226] border-[#253d70] text-slate-200 hover:border-red-400'
                }`}
              >
                No
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 pt-1" aria-label="Last 7 days morning check">
            {recentChecks.map(day => (
              <div
                key={day.dateKey}
                className={`rounded-xl py-2 px-1 flex flex-col items-center gap-1 border ${
                  day.isToday
                    ? 'bg-[#16284d] border-orange-400/60'
                    : 'bg-[#081226] border-[#1f3461]'
                }`}
              >
                <span className="text-[11px] font-medium text-slate-300">{day.dayShort}</span>
                <span
                  aria-label={`${day.dayShort} ${day.dayNum}: ${
                    day.status === 'yes' ? 'Yes' : day.status === 'no' ? 'No' : 'Not set'
                  }`}
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    day.status === 'yes'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                      : day.status === 'no'
                      ? 'bg-red-500/20 text-red-300 border border-red-400/50'
                      : 'bg-[#0f1d3a] text-slate-500 border border-[#253d70]'
                  }`}
                >
                  {day.status === 'yes' ? '✓' : day.status === 'no' ? '✕' : '·'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. OTHER DAYS */}
      {viewDay === 'today' && otherDayTasks.length > 0 && (
        <section className="rounded-2xl bg-[#0f1d3a]/70 border border-[#1f3461] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowOtherDays(prev => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between text-left text-xs font-semibold text-slate-300 hover:text-white"
          >
            <span>Other days ({otherDayTasks.length})</span>
            {showOtherDays ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {showOtherDays && (
            <div className="px-3 pb-3 space-y-2">
              {otherDayTasks.map(task => renderTaskRow(task, { interactiveCircle: false }))}
            </div>
          )}
        </section>
      )}

      {/* FIXED FLOATING TOAST (Zero layout jump) */}
      {toast && (
        <div className="fixed bottom-20 sm:bottom-6 inset-x-0 z-40 pointer-events-none flex justify-center px-4">
          <div
            role="status"
            className="pointer-events-auto w-full max-w-md px-4 py-3 rounded-xl bg-[#16284d] border border-orange-400/60 text-sm font-medium text-white flex items-center justify-between gap-3 shadow-2xl"
          >
            <span className="truncate">{toast.text}</span>
            {toast.undoTask && (
              <button
                type="button"
                onClick={handleUndoDelete}
                className="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-[#081226] font-bold text-xs inline-flex items-center gap-1.5 shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Undo</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* EDIT SCREEN OVERLAY (Backdrop + Escape close) */}
      {editingTask && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit task"
          onClick={() => setEditingTask(null)}
          className="fixed inset-0 z-50 bg-[#040a17]/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-5 space-y-4 shadow-2xl"
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-[#35528c] mx-auto -mt-1 mb-1" />

            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Edit task</h2>
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                aria-label="Close edit screen"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-[#16284d]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1" htmlFor="edit-task-title">
                  Task name
                </label>
                <input
                  id="edit-task-title"
                  type="text"
                  required
                  aria-label="Edit task name"
                  value={editTitle}
                  onChange={e => setEditTitle(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#081226] border border-[#253d70] text-white focus:outline-none focus:border-orange-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1" htmlFor="edit-task-time">
                  Time (optional)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="edit-task-time"
                    type="time"
                    aria-label="Edit task time"
                    value={editTime}
                    onChange={e => setEditTime(e.target.value)}
                    className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#081226] border border-[#253d70] text-white focus:outline-none focus:border-orange-400"
                  />
                  {editTime && (
                    <button
                      type="button"
                      onClick={() => setEditTime('')}
                      className="min-h-[44px] px-3 rounded-xl bg-[#081226] border border-[#253d70] text-xs text-slate-300 hover:text-white"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-slate-300">Repeat</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Edit repeat schedule">
                  {REPEAT_OPTIONS.map(opt => {
                    const active = editRepeat === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setEditRepeat(opt.value)}
                        className={`min-h-[40px] px-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                          active
                            ? 'bg-[#16284d] border-orange-400 text-orange-300'
                            : 'bg-[#081226] border-[#253d70] text-slate-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="submit"
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-orange-500 hover:bg-orange-400 text-[#081226] font-bold text-base transition-colors"
              >
                Save changes
              </button>

              {viewDay === 'today' && (
                <button
                  type="button"
                  onClick={handleToggleSkipFromEdit}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#16284d] hover:bg-[#1d3566] border border-[#253d70] text-slate-100 font-semibold text-sm inline-flex items-center justify-center gap-2"
                >
                  <FastForward className="w-4 h-4 text-orange-400" />
                  <span>{editingIsSkipped ? 'Unskip today' : 'Skip today'}</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#081226] border border-[#253d70] text-slate-200 font-medium text-sm"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteFromEdit}
                  className="min-h-[44px] px-4 rounded-xl bg-red-950/60 hover:bg-red-950 border border-red-500/40 text-red-200 font-semibold text-sm inline-flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
