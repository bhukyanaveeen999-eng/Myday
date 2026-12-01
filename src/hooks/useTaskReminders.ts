import { useEffect, useRef } from 'react';
import { taskService } from '../services/taskService';
import {
  claimDueReminderTasks,
  getCustomRingtone,
  getReminderSettings,
  sendTaskReminders,
} from '../services/reminderService';
import { startContinuousAlarm, stopRingtone } from '../services/soundService';
import { useDynamicToasts } from '../context/ToastContext';
import type { Task } from '../types/database.types';

const RING_DURATION_MS = 2 * 60 * 1000; // Ring continuously for 2 minutes
const AUTO_SNOOZE_MS = 5 * 60 * 1000; // Re-ring after 5 minutes if no action

function dismissedKey(userId: string): string {
  return `myday:alarm-dismissed:${userId}`;
}

function hasExplicitSettings(userId: string): boolean {
  try {
    return localStorage.getItem(`myday:reminder-settings:${userId}`) !== null;
  } catch {
    return false;
  }
}

function loadDismissedTokens(userId: string): Set<string> {
  try {
    const raw = localStorage.getItem(dismissedKey(userId));
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function saveDismissedToken(userId: string, token: string): void {
  try {
    const tokens = Array.from(loadDismissedTokens(userId));
    if (!tokens.includes(token)) {
      tokens.push(token);
      localStorage.setItem(dismissedKey(userId), JSON.stringify(tokens.slice(-250)));
    }
  } catch {
    // ignore storage errors
  }
}

export function useTaskReminders(userId?: string): void {
  const { showScheduledAlarm, showAppreciation, dismissToastById } = useDynamicToasts();
  const reRingTimersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const reRingTimers = reRingTimersRef.current;

    const clearTaskSnooze = (taskId: string) => {
      const existing = reRingTimers.get(taskId);
      if (existing !== undefined) {
        window.clearTimeout(existing);
        reRingTimers.delete(taskId);
      }
    };

    const stopAlarmForTask = (task: Task) => {
      clearTaskSnooze(task.id);
      stopRingtone();
      saveDismissedToken(userId, `${task.id}:${task.scheduled_at}`);
    };

    const getEffectiveSettings = () => {
      const saved = getReminderSettings(userId);
      // If user hasn't explicitly configured Settings yet, enable in-app alarms & sound automatically
      if (!hasExplicitSettings(userId)) {
        return { ...saved, enabled: true, soundEnabled: true };
      }
      return saved;
    };

    const triggerAlarmCycle = (task: Task, isRepeat = false) => {
      if (!active) return;
      const settings = getEffectiveSettings();
      if (!settings.enabled) return;

      const token = `${task.id}:${task.scheduled_at}`;
      if (loadDismissedTokens(userId).has(token)) return;

      clearTaskSnooze(task.id);

      const scheduleNextReRing = (fromManualSnooze = false) => {
        if (!active || loadDismissedTokens(userId).has(token)) return;
        if (!fromManualSnooze) {
          showScheduledAlarm(task, {
            statusNote: 'No action taken · Rings again in 5 min',
            onStop: () => stopAlarmForTask(task),
            onSnooze: () => scheduleNextReRing(true),
            onComplete: async () => {
              try {
                stopAlarmForTask(task);
                await taskService.toggleTaskStatus(task.id, task.status);
                showAppreciation(task.title);
              } catch {
                // Task page handles sync errors
              }
            },
          });
        }

        const timerId = window.setTimeout(async () => {
          reRingTimers.delete(task.id);
          if (!active || loadDismissedTokens(userId).has(token)) return;
          try {
            const latestPending = await taskService.getTasks('pending');
            const stillPending = latestPending.find((t) => t.id === task.id);
            if (!stillPending) return;
            triggerAlarmCycle(stillPending, true);
          } catch {
            triggerAlarmCycle(task, true);
          }
        }, AUTO_SNOOZE_MS);

        reRingTimers.set(task.id, timerId);
      };

      const startSound = () => {
        if (settings.soundEnabled !== false) {
          const custom = settings.ringtone === 'custom' ? getCustomRingtone(userId) : null;
          startContinuousAlarm(
            settings.ringtone || 'chime',
            custom?.dataUrl,
            RING_DURATION_MS,
            () => scheduleNextReRing(false)
          );
        }
      };

      startSound();

      if (isRepeat && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          if ('serviceWorker' in navigator) {
            void navigator.serviceWorker.ready.then((reg) =>
              reg.showNotification(`⏰ Reminder (Still Pending): ${task.title}`, {
                body: task.description || 'Ringing again — tap to open or mark done.',
                icon: '/myday.svg',
                badge: '/myday.svg',
                tag: `myday-${task.id}`,
                renotify: true,
                requireInteraction: true,
                data: { url: '/tasks?status=pending', taskId: task.id },
              } as NotificationOptions & { renotify?: boolean })
            );
          }
        } catch {
          // ignore
        }
      }

      showScheduledAlarm(task, {
        statusNote: isRepeat
          ? 'Ringing again (2 min) · Tap Stop to turn off'
          : 'Ringing for 2 min · Auto-repeats every 5 min until stopped',
        onStop: () => stopAlarmForTask(task),
        onSnooze: () => {
          stopRingtone();
          scheduleNextReRing(true);
        },
        onUnmute: () => startSound(),
        onComplete: async () => {
          try {
            stopAlarmForTask(task);
            await taskService.toggleTaskStatus(task.id, task.status);
            showAppreciation(task.title);
          } catch {
            // Task page handles sync errors
          }
        },
      });
    };

    const check = async () => {
      const settings = getEffectiveSettings();
      if (!settings.enabled) return;

      try {
        const tasks = await taskService.getTasks('pending');
        if (!active) return;

        const hasOsPermission =
          typeof Notification !== 'undefined' && Notification.permission === 'granted';

        const dueNow = hasOsPermission
          ? sendTaskReminders(userId, tasks, settings)
          : claimDueReminderTasks(userId, tasks, settings.minutesBefore);

        dueNow.forEach((task) => {
          triggerAlarmCycle(task, false);
        });
      } catch {
        /* Dashboard and task screens surface sync errors separately. */
      }
    };

    const onSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; taskId?: string } | undefined;
      if (!data?.taskId) return;
      if (data.type === 'MYDAY_ALARM_DISMISS' || data.type === 'MYDAY_ALARM_DONE') {
        clearTaskSnooze(data.taskId);
        stopRingtone();
        dismissToastById(`alarm-${data.taskId}`);
      }
    };

    void check();
    const interval = window.setInterval(() => void check(), 15_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void check();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
      reRingTimers.forEach((id) => window.clearTimeout(id));
      reRingTimers.clear();
    };
  }, [userId, showScheduledAlarm, showAppreciation, dismissToastById]);
}
