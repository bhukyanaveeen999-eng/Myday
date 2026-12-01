import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, ArrowLeft, ArrowRight, CalendarDays, Clock3, Loader2, Plus } from 'lucide-react';
import { taskService } from '../services/taskService';
import type { Task } from '../types/database.types';
import { formatTimeOnly, toInputDate } from '../utils/dateUtils';
import { useDynamicToasts } from '../context/ToastContext';
import { EASE_EXPO, SPRING_GENTLE, SPRING_SNAPPY, celebrateTaskComplete } from '../components/MotionPrimitives';

const keyFor = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const safeDate = (value: string | null) => {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) return date;
  }
  return new Date();
};

export const CalendarPage: React.FC = () => {
  const { showAppreciation } = useDynamicToasts();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedDate = safeDate(searchParams.get('date'));
  const selectedKey = keyFor(selectedDate);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    try {
      setError(null);
      setTasks(await taskService.getTasks('all'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your calendar could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void loadTasks(); }, [loadTasks]);

  const monthStart = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
  const monthLabel = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(monthStart);
  const gridStart = new Date(monthStart.getFullYear(), monthStart.getMonth(), 1 - monthStart.getDay());
  const calendarDays = Array.from({ length: 42 }, (_, index) => new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index));
  const dayTasks = useMemo(
    () => tasks
      .filter((task) => task.scheduled_at && toInputDate(task.scheduled_at) === selectedKey)
      .sort((a, b) => (a.scheduled_at || '').localeCompare(b.scheduled_at || '')),
    [tasks, selectedKey]
  );
  const taskCount = (key: string) => tasks.filter((task) => task.status === 'pending' && task.scheduled_at && toInputDate(task.scheduled_at) === key).length;
  const todayKey = keyFor(new Date());
  const selectDay = (date: Date) => setSearchParams({ date: keyFor(date) }, { replace: true });
  const moveMonth = (amount: number) => {
    const target = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + amount, 1);
    target.setDate(Math.min(selectedDate.getDate(), new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()));
    selectDay(target);
  };
  const toggleTask = async (task: Task, targetEl?: HTMLElement | null) => {
    try {
      setUpdatingId(task.id);
      if (task.status !== 'completed') {
        celebrateTaskComplete(targetEl);
        showAppreciation(task.title);
      }
      await taskService.toggleTaskStatus(task.id, task.status);
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This task could not be updated.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="page-stack">
      <header className="dashboard-hero page-hero-calendar">
        <div className="dashboard-hero-body">
          <div className="dashboard-header-meta">
            <span className="hero-eyebrow">📅 Schedule &amp; Agenda</span>
            {!loading && (
              <span className="hero-completion-pill">
                <span className="completion-pill-dot" />
                {dayTasks.length} {dayTasks.length === 1 ? 'task' : 'tasks'} on selected day
              </span>
            )}
          </div>
          <h1>Calendar</h1>
          <p>View scheduled tasks by date and manage your daily agenda.</p>
        </div>
        <div className="dashboard-actions">
          <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.95 }} transition={SPRING_SNAPPY}>
            <Link className="hero-btn-primary" to="/tasks"><Plus />New task</Link>
          </motion.div>
        </div>
      </header>

      <AnimatePresence>
        {error && (
          <motion.div
            className="error-panel"
            role="alert"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={SPRING_SNAPPY}
          >
            <AlertCircle />
            <span>{error}</span>
            <button type="button" className="button-quiet" onClick={() => void loadTasks()}>Try again</button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="calendar-layout">
        <motion.section
          className="surface-card calendar-card"
          aria-label={`${monthLabel} calendar`}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, ease: EASE_EXPO }}
        >
          <div className="calendar-toolbar">
            <div>
              <div className="eyebrow">Monthly view</div>
              <AnimatePresence mode="wait">
                <motion.h2
                  key={monthLabel}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                >
                  {monthLabel}
                </motion.h2>
              </AnimatePresence>
            </div>
            <div className="calendar-nav">
              <motion.button
                className="icon-button"
                type="button"
                onClick={() => moveMonth(-1)}
                aria-label="Previous month"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.88 }}
              >
                <ArrowLeft />
              </motion.button>
              <motion.button
                className="button-secondary"
                type="button"
                onClick={() => selectDay(new Date())}
                whileTap={{ scale: 0.95 }}
              >
                Today
              </motion.button>
              <motion.button
                className="icon-button"
                type="button"
                onClick={() => moveMonth(1)}
                aria-label="Next month"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.88 }}
              >
                <ArrowRight />
              </motion.button>
            </div>
          </div>

          <div className="calendar-grid" role="grid" aria-label="Choose a day">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div className="calendar-weekday" role="columnheader" key={day}>{day}</div>
            ))}
            {calendarDays.map((date) => {
              const key = keyFor(date);
              const outside = date.getMonth() !== selectedDate.getMonth();
              const isSelected = key === selectedKey;
              const count = taskCount(key);
              return (
                <motion.button
                  key={key}
                  type="button"
                  role="gridcell"
                  aria-selected={isSelected}
                  aria-label={`${new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date)}${count ? `, ${count} tasks` : ''}`}
                  onClick={() => selectDay(date)}
                  whileTap={{ scale: 0.92 }}
                  className={`calendar-cell ${outside ? 'outside' : ''} ${isSelected ? 'selected' : ''} ${key === todayKey ? 'today' : ''}`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="calendar-selected-ring"
                      className="calendar-selected-ring"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <span className="calendar-number">{date.getDate()}</span>
                  {count > 0 && (
                    <span className="calendar-dots" aria-hidden="true">
                      {Array.from({ length: Math.min(count, 3) }, (_, index) => (
                        <motion.i
                          key={index}
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ ...SPRING_SNAPPY, delay: index * 0.04 }}
                        />
                      ))}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        </motion.section>

        <motion.section
          className="panel selected-day-panel"
          aria-labelledby="selected-day-heading"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.08, ease: EASE_EXPO }}
        >
          <div className="panel-header">
            <div>
              <div className="eyebrow">Day agenda</div>
              <AnimatePresence mode="wait">
                <motion.h2
                  key={selectedKey}
                  id="selected-day-heading"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                >
                  {new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(selectedDate)}
                </motion.h2>
              </AnimatePresence>
              <p>{loading ? 'Loading schedule…' : `${dayTasks.length} scheduled ${dayTasks.length === 1 ? 'task' : 'tasks'}`}</p>
            </div>
          </div>

          {loading ? (
            <div className="empty-state">
              <Loader2 className="animate-spin" />
              <strong>Loading day</strong>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              {dayTasks.length === 0 ? (
                <motion.div
                  key={`empty-${selectedKey}`}
                  className="empty-state"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={SPRING_GENTLE}
                >
                  <CalendarDays />
                  <strong>No tasks scheduled</strong>
                  <p>Nothing on the calendar for this day.</p>
                  <motion.div whileTap={{ scale: 0.95 }}>
                    <Link className="button-secondary" to="/tasks"><Plus />Schedule task</Link>
                  </motion.div>
                </motion.div>
              ) : (
                <motion.div
                  key={`list-${selectedKey}`}
                  className="selected-day-list"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16 }}
                >
                  {dayTasks.map((task, idx) => (
                    <motion.article
                      className={`selected-day-task priority-stripe-${task.priority}`}
                      key={task.id}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.24, delay: idx * 0.04, ease: EASE_EXPO }}
                    >
                      <input
                        className="task-check"
                        type="checkbox"
                        checked={task.status === 'completed'}
                        disabled={updatingId === task.id}
                        onChange={(e) => void toggleTask(task, e.currentTarget)}
                        aria-label={`${task.status === 'completed' ? 'Reopen' : 'Complete'} ${task.title}`}
                      />
                      <div className="task-copy">
                        <strong className={task.status === 'completed' ? 'is-complete' : ''}>{task.title}</strong>
                        <span>
                          <Clock3 />
                          {formatTimeOnly(task.scheduled_at)}
                          <i className={`priority-dot ${task.priority}`} />
                        </span>
                      </div>
                    </motion.article>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </motion.section>
      </div>
    </div>
  );
};
