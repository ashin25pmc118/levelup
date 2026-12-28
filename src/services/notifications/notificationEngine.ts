import { AppSettings, HydrationState, Reminder, TimetableEvent, UserProfile } from '../../types';
import {
  getLocalDateKey,
  getLocalTimeHHMM,
  parseLocalDateKey,
  timeToMinutes
} from '../../utils/dateUtils';
import { evaluateHydrationReminder } from '../health/hydrationReminders';

export interface NotificationDispatchEvent {
  key: string;
  title: string;
  body: string;
  tag: string;
}

export type ReminderLifecycleStatus = 'pending' | 'done' | 'missed';

export const NOTIFICATION_GRACE_MINUTES = 15;
export const SENT_NOTIF_STORAGE_KEY = 'levelup_sent_notifications_v1';

export function loadSentNotificationKeys(todayKey: string = getLocalDateKey()): Set<string> {
  try {
    if (typeof localStorage === 'undefined') return new Set();
    const raw = localStorage.getItem(SENT_NOTIF_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as { date?: string; keys?: unknown };
    if (parsed.date !== todayKey || !Array.isArray(parsed.keys)) {
      return new Set();
    }
    return new Set(parsed.keys.filter((k): k is string => typeof k === 'string'));
  } catch {
    return new Set();
  }
}

export function saveSentNotificationKeys(
  keys: Set<string>,
  todayKey: string = getLocalDateKey()
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const todayKeys = Array.from(keys).filter(k => k.includes(todayKey));
    localStorage.setItem(
      SENT_NOTIF_STORAGE_KEY,
      JSON.stringify({ date: todayKey, keys: todayKeys })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function isReminderDueOnDate(rem: Reminder, dateKey: string = getLocalDateKey()): boolean {
  if (rem.recurringType === 'daily') {
    return !rem.dueDate || dateKey >= rem.dueDate;
  }
  if (rem.recurringType === 'weekly') {
    if (rem.dueDate && dateKey < rem.dueDate) return false;
    const anchor = rem.dueDate || dateKey;
    return parseLocalDateKey(dateKey).getDay() === parseLocalDateKey(anchor).getDay();
  }
  return rem.dueDate === dateKey;
}

export function isReminderDoneForDate(
  rem: Reminder,
  dateKey: string = getLocalDateKey()
): boolean {
  if (rem.recurringType === 'none') {
    return Boolean(rem.isCompleted) || Boolean(rem.lastCompletedDate);
  }
  return rem.lastCompletedDate === dateKey;
}

export function isReminderExpired(rem: Reminder, now: Date = new Date()): boolean {
  if (rem.recurringType !== 'none') return false;
  const todayKey = getLocalDateKey(now);
  if (rem.dueDate < todayKey) return true;
  if (rem.dueDate > todayKey) return false;
  const nowMin = timeToMinutes(getLocalTimeHHMM(now));
  const dueMin = timeToMinutes(rem.dueTime);
  return nowMin > dueMin;
}

export function getReminderStatus(
  rem: Reminder,
  now: Date = new Date()
): ReminderLifecycleStatus {
  const todayKey = getLocalDateKey(now);
  if (isReminderDoneForDate(rem, todayKey)) return 'done';
  if (isReminderExpired(rem, now)) return 'missed';
  return 'pending';
}

export async function dispatchSystemNotification(
  title: string,
  body: string,
  tag: string = 'levelup-general'
): Promise<boolean> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return false;
  }
  try {
    if (typeof navigator !== 'undefined' && navigator.serviceWorker) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && reg.showNotification) {
        await reg.showNotification(title, {
          body,
          tag,
          icon: '/icon-192.png',
          badge: '/icon-192.png'
        } as NotificationOptions);
        return true;
      }
    }
    new Notification(title, { body, tag, icon: '/icon-192.png' });
    return true;
  } catch {
    return false;
  }
}

export function evaluateDueNotifications(params: {
  now?: Date;
  settings: AppSettings;
  profile: UserProfile;
  hydration: HydrationState;
  reminders: Reminder[];
  todayEvents: TimetableEvent[];
  sentKeys: Set<string>;
}): NotificationDispatchEvent[] {
  if (!params.settings.notificationsEnabled) return [];
  const now = params.now ?? new Date();
  const todayKey = getLocalDateKey(now);
  const nowHHMM = getLocalTimeHHMM(now);
  const nowMin = timeToMinutes(nowHHMM);
  const out: NotificationDispatchEvent[] = [];

  // 1. Due Reminders (supports daily, weekly, one-time + 15m catch-up grace window)
  for (const rem of params.reminders) {
    if (isReminderDoneForDate(rem, todayKey)) continue;
    if (!isReminderDueOnDate(rem, todayKey)) continue;
    const dueMin = timeToMinutes(rem.dueTime);
    const diff = nowMin - dueMin;
    if (diff >= 0 && diff <= NOTIFICATION_GRACE_MINUTES) {
      const key = `rem_${rem.id}_${todayKey}_${rem.dueTime}`;
      if (!params.sentKeys.has(key)) {
        out.push({
          key,
          title: `Reminder: ${rem.title}`,
          body: rem.notes || `Scheduled for ${rem.dueTime}`,
          tag: `levelup-rem-${rem.id}`
        });
      }
    }
  }

  // 2. Upcoming / Starting Timetable Events (respects custom reminderMinutes; -1 disables)
  for (const ev of params.todayEvents) {
    if (ev.isCompleted || ev.isSkipped) continue;
    const leadMin = ev.reminderMinutes ?? 10;
    if (leadMin < 0) continue;
    const startMin = timeToMinutes(ev.startTime);
    const endMin = timeToMinutes(ev.endTime);
    const fireMin = startMin - leadMin;
    const diff = nowMin - fireMin;
    if (diff >= 0 && diff <= NOTIFICATION_GRACE_MINUTES && nowMin <= endMin) {
      const key = `ev_${ev.id}_${todayKey}_${ev.startTime}`;
      if (!params.sentKeys.has(key)) {
        const minsLeft = Math.max(0, startMin - nowMin);
        out.push({
          key,
          title:
            minsLeft === 0
              ? `Starting now: ${ev.title}`
              : `Up next in ${minsLeft} min: ${ev.title}`,
          body: `${ev.startTime} – ${ev.endTime}`,
          tag: `levelup-ev-${ev.id}`
        });
      }
    }
  }

  // 3. Smart Hydration Check (bucketed per interval so it never spams)
  const hydStatus = evaluateHydrationReminder(
    params.hydration,
    params.profile,
    params.settings,
    params.todayEvents,
    now
  );
  if (hydStatus.shouldNudge) {
    const interval = params.settings.hydrationReminderIntervalMinutes || 90;
    const bucket = Math.floor(nowMin / interval);
    const key = `hyd_${todayKey}_${bucket}`;
    if (!params.sentKeys.has(key)) {
      out.push({
        key,
        title: 'Water check',
        body: `${params.hydration.currentMl} / ${params.hydration.targetMl} ml · ${hydStatus.nextHint}`,
        tag: 'levelup-hydration'
      });
    }
  }

  return out;
}
