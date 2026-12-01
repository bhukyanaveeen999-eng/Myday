import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, BellRing, Check, Clock3, Volume2, VolumeX, X } from 'lucide-react';
import type { Task } from '../types/database.types';
import { SPRING_SNAPPY } from '../components/MotionPrimitives';
import { stopRingtone, unlockAudioContext } from '../services/soundService';
import { startTabBlink, stopTabBlink } from '../utils/tabAlert';
import { formatDateTime } from '../utils/dateUtils';

type ToastKind = 'appreciation' | 'reminder' | 'alarm';

interface DynamicToast {
  id: string;
  kind: ToastKind;
  emoji: string;
  title: string;
  message: string;
  ctaLabel?: string;
  ctaTo?: string;
  durationMs: number;
  onAction?: () => void;
  actionLabel?: string;
  onDismiss?: () => void;
}

interface ActiveAlarmModal {
  task: Task;
  statusNote?: string;
  onComplete?: () => void;
  onStop?: () => void;
  onSnooze?: () => void;
  onUnmute?: () => void;
}

interface ToastContextValue {
  showAppreciation: (taskTitle?: string) => void;
  showPendingReminder: (pendingTasks: Task[]) => void;
  showScheduledAlarm: (
    task: Task,
    options?: {
      onComplete?: () => void;
      onStop?: () => void;
      onSnooze?: () => void;
      onUnmute?: () => void;
      statusNote?: string;
    }
  ) => void;
  dismissToastById: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const APPRECIATION_PRESETS = [
  { emoji: '🎉', title: 'Awesome job!', line: 'One less thing on your plate.' },
  { emoji: '🚀', title: 'Momentum unlocked!', line: 'You are flying through your list.' },
  { emoji: '🏆', title: 'Task crushed!', line: 'Keep that winning streak alive.' },
  { emoji: '✨', title: 'Well done!', line: 'Small wins build big results.' },
  { emoji: '💪', title: 'Unstoppable!', line: 'Great focus and follow-through.' },
];

const REMINDER_EMOJIS = ['⏰', '📌', '⚡', '🔔', '📝'];

const ToastCard: React.FC<{ toast: DynamicToast; onDismiss: (id: string) => void }> = ({ toast, onDismiss }) => {
  const [hovered, setHovered] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (hovered || toast.durationMs <= 0) return;
    timerRef.current = window.setTimeout(() => onDismiss(toast.id), toast.durationMs);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [hovered, toast.id, toast.durationMs, onDismiss]);

  return (
    <motion.div
      layout
      className={`floating-toast ${toast.kind}`}
      role="status"
      aria-live="polite"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      initial={{ opacity: 0, y: 24, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 36, scale: 0.94 }}
      transition={SPRING_SNAPPY}
    >
      <motion.span
        className="floating-toast-emoji"
        aria-hidden="true"
        animate={{ rotate: [0, -10, 10, -4, 0], scale: [1, 1.14, 1] }}
        transition={{ duration: 0.65, ease: 'easeOut' }}
      >
        {toast.emoji}
      </motion.span>
      <div className="floating-toast-body">
        <strong>{toast.title}</strong>
        <p>{toast.message}</p>
        <div className="floating-toast-actions">
          {toast.onAction && toast.actionLabel && (
            <button
              type="button"
              className="floating-toast-cta floating-toast-cta-success"
              onClick={() => {
                stopRingtone();
                toast.onAction?.();
                onDismiss(toast.id);
              }}
            >
              <Check size={12} /> {toast.actionLabel}
            </button>
          )}
          {toast.ctaLabel && toast.ctaTo && (
            <Link
              className="floating-toast-cta"
              to={toast.ctaTo}
              onClick={() => {
                stopRingtone();
                onDismiss(toast.id);
              }}
            >
              {toast.ctaLabel} <ArrowRight size={12} />
            </Link>
          )}
          {toast.kind === 'alarm' && (
            <button
              type="button"
              className="floating-toast-mute"
              onClick={() => {
                stopRingtone();
                toast.onDismiss?.();
                onDismiss(toast.id);
              }}
            >
              <VolumeX size={12} /> Stop
            </button>
          )}
        </div>
      </div>
      <button
        type="button"
        className="floating-toast-close"
        onClick={() => {
          if (toast.kind === 'alarm') stopRingtone();
          toast.onDismiss?.();
          onDismiss(toast.id);
        }}
        aria-label="Dismiss message"
      >
        <X size={14} />
      </button>
      {!hovered && toast.durationMs > 0 && (
        <motion.span
          className="floating-toast-timer"
          initial={{ scaleX: 1 }}
          animate={{ scaleX: 0 }}
          transition={{ duration: toast.durationMs / 1000, ease: 'linear' }}
        />
      )}
    </motion.div>
  );
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<DynamicToast[]>([]);
  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarmModal | null>(null);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
    setActiveAlarm((prev) => {
      if (prev && `alarm-${prev.task.id}` === id) {
        stopTabBlink();
        return null;
      }
      return prev;
    });
  }, []);

  useEffect(() => {
    if (activeAlarm) {
      startTabBlink(activeAlarm.task.title);
      window.postMessage(
        {
          source: 'myday-app',
          type: 'MYDAY_EXT_ALARM_START',
          payload: {
            taskId: activeAlarm.task.id,
            title: activeAlarm.task.title,
            description: activeAlarm.task.description || '',
            timeText: activeAlarm.task.scheduled_at
              ? formatDateTime(activeAlarm.task.scheduled_at)
              : 'Scheduled now',
            statusNote: activeAlarm.statusNote || '',
          },
        },
        '*'
      );
    } else {
      stopTabBlink();
      window.postMessage({ source: 'myday-app', type: 'MYDAY_EXT_ALARM_STOP' }, '*');
    }
    return () => stopTabBlink();
  }, [activeAlarm]);

  useEffect(() => {
    const onExtMessage = (event: MessageEvent) => {
      if (event.source !== window) return;
      const data = event.data as { source?: string; type?: string; action?: string } | undefined;
      if (!data || data.source !== 'myday-extension' || data.type !== 'MYDAY_EXT_ACTION') return;
      if (!activeAlarm) return;

      stopRingtone();
      if (data.action === 'complete') {
        activeAlarm.onComplete?.();
      } else if (data.action === 'snooze') {
        activeAlarm.onSnooze?.();
      } else if (data.action === 'stop') {
        activeAlarm.onStop?.();
      }
      setActiveAlarm(null);
    };

    window.addEventListener('message', onExtMessage);
    return () => window.removeEventListener('message', onExtMessage);
  }, [activeAlarm]);

  const pushToast = useCallback((toast: Omit<DynamicToast, 'id'> & { id?: string }) => {
    const id = toast.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => {
      const filtered = prev.filter((item) => item.id !== id);
      return [...filtered.slice(-2), { ...toast, id }];
    });
  }, []);

  const showAppreciation = useCallback(
    (taskTitle?: string) => {
      const preset = APPRECIATION_PRESETS[Math.floor(Math.random() * APPRECIATION_PRESETS.length)];
      pushToast({
        kind: 'appreciation',
        emoji: preset.emoji,
        title: preset.title,
        message: taskTitle ? `Completed “${taskTitle}” — ${preset.line}` : preset.line,
        durationMs: 5000,
      });
    },
    [pushToast]
  );

  const showPendingReminder = useCallback(
    (pendingTasks: Task[]) => {
      if (!pendingTasks.length) return;
      const emoji = REMINDER_EMOJIS[Math.floor(Math.random() * REMINDER_EMOJIS.length)];
      const count = pendingTasks.length;
      const topTask = pendingTasks[0]?.title;
      pushToast({
        kind: 'reminder',
        emoji,
        title: `${count} ${count === 1 ? 'task' : 'tasks'} still waiting`,
        message: topTask
          ? `Friendly 10-min nudge: “${topTask}” is still pending. Ready to tackle it? 💪`
          : `Friendly 10-min nudge: You have ${count} incomplete tasks. Let's make progress!`,
        ctaLabel: 'Open tasks',
        ctaTo: '/tasks?status=pending',
        durationMs: 8000,
      });
    },
    [pushToast]
  );

  const showScheduledAlarm = useCallback(
    (
      task: Task,
      options?: {
        onComplete?: () => void;
        onStop?: () => void;
        onSnooze?: () => void;
        onUnmute?: () => void;
        statusNote?: string;
      }
    ) => {
      setActiveAlarm({
        task,
        statusNote: options?.statusNote,
        onComplete: options?.onComplete,
        onStop: options?.onStop,
        onSnooze: options?.onSnooze,
        onUnmute: options?.onUnmute,
      });
    },
    []
  );

  return (
    <ToastContext.Provider
      value={{
        showAppreciation,
        showPendingReminder,
        showScheduledAlarm,
        dismissToastById: dismiss,
      }}
    >
      {children}

      {/* Blinking Center Alarm Pop-up Modal */}
      <AnimatePresence>
        {activeAlarm && (
          <motion.div
            className="alarm-popup-scrim"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="alarm-popup-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <motion.div
              className="alarm-popup-card"
              initial={{ opacity: 0, scale: 0.88, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              transition={SPRING_SNAPPY}
            >
              <div className="alarm-popup-blink-badge">
                <BellRing size={14} className="alarm-bell-shake" />
                <span>WORK NEEDED NOW!</span>
              </div>

              <div className="alarm-popup-ring-icon" aria-hidden="true">
                ⏰
              </div>

              <h2 id="alarm-popup-title" className="alarm-popup-title">
                {activeAlarm.task.title}
              </h2>

              {activeAlarm.task.description && (
                <p className="alarm-popup-desc">{activeAlarm.task.description}</p>
              )}

              <div className="alarm-popup-meta">
                <Clock3 size={14} />
                <span>
                  {activeAlarm.task.scheduled_at
                    ? formatDateTime(activeAlarm.task.scheduled_at)
                    : 'Scheduled now'}
                </span>
              </div>

              {activeAlarm.statusNote && (
                <p className="alarm-popup-status">{activeAlarm.statusNote}</p>
              )}

              <div className="alarm-popup-actions">
                {activeAlarm.onComplete && (
                  <button
                    type="button"
                    className="alarm-btn alarm-btn-complete"
                    onClick={() => {
                      stopRingtone();
                      activeAlarm.onComplete?.();
                      setActiveAlarm(null);
                    }}
                  >
                    <Check size={16} /> Mark Done &amp; Stop
                  </button>
                )}

                {activeAlarm.onSnooze && (
                  <button
                    type="button"
                    className="alarm-btn alarm-btn-snooze"
                    onClick={() => {
                      stopRingtone();
                      activeAlarm.onSnooze?.();
                      setActiveAlarm(null);
                    }}
                  >
                    💤 Snooze 5 min
                  </button>
                )}

                <button
                  type="button"
                  className="alarm-btn alarm-btn-stop"
                  onClick={() => {
                    stopRingtone();
                    activeAlarm.onStop?.();
                    setActiveAlarm(null);
                  }}
                >
                  <VolumeX size={15} /> Stop Alarm
                </button>
              </div>

              {activeAlarm.onUnmute && (
                <button
                  type="button"
                  className="alarm-unmute-link"
                  onClick={() => {
                    unlockAudioContext();
                    activeAlarm.onUnmute?.();
                  }}
                >
                  <Volume2 size={14} /> Tap here if sound is muted by browser
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="floating-toast-stack" aria-label="Notifications">
        <AnimatePresence initial={false}>
          {toasts.map((toast) => (
            <ToastCard key={toast.id} toast={toast} onDismiss={dismiss} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};

export function useDynamicToasts(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useDynamicToasts must be used inside ToastProvider');
  }
  return ctx;
}
