import type { Task } from '../types/database.types';
import type { RingtoneId } from './soundService';

export type ReminderLead = 0 | 5 | 15 | 30;
export interface ReminderSettings {
  enabled: boolean;
  minutesBefore: ReminderLead;
  soundEnabled?: boolean;
  ringtone?: RingtoneId;
}

export interface CustomRingtoneData {
  name: string;
  dataUrl: string;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: false,
  minutesBefore: 5,
};

const settingsKey = (userId: string) => `myday:reminder-settings:${userId}`;
const sentKey = (userId: string) => `myday:reminder-sent:${userId}`;
const customToneKey = (userId: string) => `myday:custom-ringtone:${userId}`;
const SUPPORTED_RINGTONES: RingtoneId[] = ['chime', 'aurora', 'bell', 'zen', 'urgent', 'custom'];

export function getReminderSettings(userId: string): ReminderSettings {
  try {
    const value = localStorage.getItem(settingsKey(userId));
    if (!value) return DEFAULT_REMINDER_SETTINGS;
    const parsed = JSON.parse(value) as Partial<ReminderSettings>;
    const supported: ReminderLead[] = [0, 5, 15, 30];
    const result: ReminderSettings = {
      enabled: parsed.enabled === true,
      minutesBefore: supported.includes(parsed.minutesBefore as ReminderLead)
        ? (parsed.minutesBefore as ReminderLead)
        : 5,
    };
    if (typeof parsed.soundEnabled === 'boolean') {
      result.soundEnabled = parsed.soundEnabled;
    }
    if (SUPPORTED_RINGTONES.includes(parsed.ringtone as RingtoneId)) {
      result.ringtone = parsed.ringtone as RingtoneId;
    }
    return result;
  } catch {
    return DEFAULT_REMINDER_SETTINGS;
  }
}

export function saveReminderSettings(userId: string, settings: ReminderSettings): void {
  try {
    localStorage.setItem(settingsKey(userId), JSON.stringify(settings));
  } catch {
    /* Browser storage may be disabled; the current page can still hold the setting. */
  }
}

export function getCustomRingtone(userId: string): CustomRingtoneData | null {
  try {
    const raw = localStorage.getItem(customToneKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CustomRingtoneData>;
    if (typeof parsed.name === 'string' && typeof parsed.dataUrl === 'string') {
      return { name: parsed.name, dataUrl: parsed.dataUrl };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCustomRingtone(userId: string, name: string, dataUrl: string): void {
  localStorage.setItem(customToneKey(userId), JSON.stringify({ name, dataUrl }));
}

export function clearCustomRingtone(userId: string): void {
  try {
    localStorage.removeItem(customToneKey(userId));
  } catch {
    // ignore
  }
}

export function getDueReminderTasks(
  tasks: Task[],
  minutesBefore: ReminderLead,
  now = Date.now(),
  gracePeriodMs = 2 * 60 * 1000
): Task[] {
  const leadMs = minutesBefore * 60 * 1000;
  return tasks.filter((task) => {
    if (task.status !== 'pending' || !task.scheduled_at) return false;
    const scheduledAt = Date.parse(task.scheduled_at);
    if (!Number.isFinite(scheduledAt)) return false;
    const reminderAt = scheduledAt - leadMs;
    return now >= reminderAt && now < reminderAt + gracePeriodMs;
  });
}

export function claimDueReminderTasks(
  userId: string,
  tasks: Task[],
  minutesBefore: ReminderLead,
  now = Date.now()
): Task[] {
  const due = getDueReminderTasks(tasks, minutesBefore, now);
  if (!due.length) return [];

  let sent: string[] = [];
  try {
    sent = JSON.parse(localStorage.getItem(sentKey(userId)) || '[]') as string[];
  } catch {
    sent = [];
  }

  const fresh: Task[] = [];
  for (const task of due) {
    const token = `${task.id}:${task.scheduled_at}:${minutesBefore}`;
    if (sent.includes(token)) continue;
    sent.push(token);
    fresh.push(task);
  }

  if (fresh.length > 0) {
    try {
      localStorage.setItem(sentKey(userId), JSON.stringify(sent.slice(-250)));
    } catch {
      /* Storage full */
    }
  }

  return fresh;
}

export function sendTaskReminders(
  userId: string,
  tasks: Task[],
  settings: ReminderSettings,
  now = Date.now()
): Task[] {
  if (!settings.enabled || typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return [];
  }
  const fresh = claimDueReminderTasks(userId, tasks, settings.minutesBefore, now);
  for (const task of fresh) {
    try {
      if ('serviceWorker' in navigator) {
        void navigator.serviceWorker.ready
          .then((reg) =>
            reg.showNotification(`⏰ ${task.title}`, {
              body: task.description || 'Your scheduled task is due now.',
              icon: '/myday.svg',
              badge: '/myday.svg',
              tag: `myday-${task.id}`,
              requireInteraction: true,
              data: { url: '/tasks?status=pending', taskId: task.id },
            })
          )
          .catch(() => {
            new Notification(`⏰ ${task.title}`, {
              body: task.description || 'Your scheduled task is due now.',
              tag: `myday-${task.id}`,
            });
          });
      } else {
        new Notification(`⏰ ${task.title}`, {
          body: task.description || 'Your scheduled task is due now.',
          tag: `myday-${task.id}`,
        });
      }
    } catch {
      // Ignore notification errors
    }
  }
  return fresh;
}
