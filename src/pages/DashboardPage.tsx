import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { ArrowRight, CalendarDays, Check, CheckCircle2, Circle, Clock3, FileText, ListTodo, Loader2, Plus, Sparkles } from 'lucide-react';
import { taskService } from '../services/taskService';
import type { Task, TaskPriority } from '../types/database.types';
import { formatDateTime } from '../utils/dateUtils';
import { useAuth } from '../context/AuthContext';
import { useDynamicToasts } from '../context/ToastContext';
import {
  AnimatedNumber,
  EASE_EXPO,
  SPRING_GENTLE,
  SPRING_SNAPPY,
  StaggerItem,
  StaggerList,
  celebrateTaskComplete,
} from '../components/MotionPrimitives';

const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const taskDay = (task: Task) => (task.scheduled_at ? dayKey(new Date(task.scheduled_at)) : '');

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { showAppreciation } = useDynamicToasts();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [creating, setCreating] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    try {
      setError(null);
      setTasks(await taskService.getTasks('all'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your tasks could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  const pending = useMemo(() => tasks.filter((task) => task.status === 'pending'), [tasks]);
  const completed = tasks.filter((task) => task.status === 'completed').length;
  const completion = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  const today = dayKey(new Date());
  const todayTasks = pending.filter((task) => taskDay(task) === today);
  const upcoming = pending.slice(0, 6);
  const rawName = String(user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'there').split(/[ ._-]/)[0];
  const cleanedName = rawName.replace(/\d+$/, '') || rawName;
  const firstName = cleanedName.charAt(0).toUpperCase() + cleanedName.slice(1);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const greetingEmoji = hour < 12 ? '☀️' : hour < 18 ? '🌤️' : '🌙';
  const statsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (loading || !statsRef.current) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cards = statsRef.current.querySelectorAll('.stat-card');
    if (!cards.length) return;
    gsap.fromTo(
      cards,
      { y: 14, opacity: 0.7 },
      { y: 0, opacity: 1, duration: 0.42, stagger: 0.07, ease: 'power3.out', clearProps: 'transform' }
    );
  }, [loading]);

  const week = useMemo(() => {
    const now = new Date();
    const mondayOffset = (now.getDay() + 6) % 7;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset);
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index);
      return { date, key: dayKey(date), label: new Intl.DateTimeFormat('en', { weekday: 'short' }).format(date) };
    });
  }, []);

  const handleQuickAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    try {
      setCreating(true);
      setError(null);
      await taskService.createTask({
        title: title.trim(),
        description: null,
        scheduled_at: null,
        priority,
        status: 'pending',
        timezone: 'Asia/Kolkata',
      });
      setTitle('');
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This task could not be added.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (task: Task, targetEl?: HTMLElement | null) => {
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
      <motion.header
        className="dashboard-hero"
        aria-labelledby="welcome-title"
        initial={{ opacity: 0, y: 12, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.42, ease: EASE_EXPO }}
      >
        <div className="dashboard-hero-orb dashboard-hero-orb-1" aria-hidden="true" />
        <div className="dashboard-hero-orb dashboard-hero-orb-2" aria-hidden="true" />

        <div className="dashboard-hero-body">
          <div className="dashboard-header-meta">
            <div className="hero-eyebrow">
              <span>{greetingEmoji}</span>
              <span>{new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</span>
            </div>
            <AnimatePresence>
              {!loading && (
                <motion.span
                  className="hero-completion-pill"
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={SPRING_SNAPPY}
                >
                  <motion.span
                    className="completion-pill-dot"
                    animate={{ scale: [1, 1.4, 1], opacity: [1, 0.65, 1] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  />
                  <Sparkles size={12} />
                  <AnimatedNumber value={completion} suffix="% complete" />
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          <h1 id="welcome-title">{greeting}, {firstName}</h1>
          <p>Here is what needs your attention today.</p>
        </div>

        <div className="dashboard-actions">
          <motion.div whileHover={{ y: -1.5 }} whileTap={{ scale: 0.96 }} transition={SPRING_SNAPPY}>
            <Link className="hero-btn-secondary" to="/calendar"><CalendarDays />Calendar</Link>
          </motion.div>
          <motion.div whileHover={{ y: -1.5 }} whileTap={{ scale: 0.96 }} transition={SPRING_SNAPPY}>
            <Link className="hero-btn-primary" to="/tasks"><Plus />New task</Link>
          </motion.div>
        </div>
      </motion.header>

      <AnimatePresence>
        {error && (
          <motion.div
            className="error-panel"
            role="alert"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={SPRING_SNAPPY}
          >
            <Circle />
            <span>{error}</span>
            <button className="button-quiet" onClick={() => void loadTasks()} type="button">Try again</button>
          </motion.div>
        )}
      </AnimatePresence>

      <StaggerList ref={statsRef} className="stats-grid" aria-label="Task overview">
        <StaggerItem>
          <motion.div whileHover={{ y: -3, scale: 1.01 }} whileTap={{ scale: 0.97 }} transition={SPRING_SNAPPY}>
            <Link className="stat-card stat-card-indigo" to="/tasks?status=pending">
              <div>
                <p>Pending tasks</p>
                <strong>{loading ? '—' : <AnimatedNumber value={pending.length} />}</strong>
              </div>
              <span className="stat-icon blue"><ListTodo /></span>
            </Link>
          </motion.div>
        </StaggerItem>
        <StaggerItem>
          <motion.div whileHover={{ y: -3, scale: 1.01 }} whileTap={{ scale: 0.97 }} transition={SPRING_SNAPPY}>
            <Link className="stat-card stat-card-amber" to={`/calendar?date=${today}`}>
              <div>
                <p>Due today</p>
                <strong>{loading ? '—' : <AnimatedNumber value={todayTasks.length} />}</strong>
              </div>
              <span className="stat-icon amber"><Clock3 /></span>
            </Link>
          </motion.div>
        </StaggerItem>
        <StaggerItem>
          <motion.div whileHover={{ y: -3, scale: 1.01 }} whileTap={{ scale: 0.97 }} transition={SPRING_SNAPPY}>
            <Link className="stat-card stat-card-emerald" to="/tasks?status=completed">
              <div>
                <p>Completed</p>
                <strong>{loading ? '—' : <AnimatedNumber value={completed} />}</strong>
              </div>
              <span className="stat-icon green"><CheckCircle2 /></span>
            </Link>
          </motion.div>
        </StaggerItem>
      </StaggerList>

      <motion.form
        className="quick-add"
        onSubmit={handleQuickAdd}
        aria-label="Quick add a task"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.12, ease: EASE_EXPO }}
      >
        <Plus aria-hidden="true" />
        <input
          aria-label="New task title"
          placeholder="Quick add a task…"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <select
          aria-label="Task priority"
          className="quick-add-priority"
          value={priority}
          onChange={(event) => setPriority(event.target.value as TaskPriority)}
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
        <motion.button
          className="button-primary"
          type="submit"
          disabled={creating || !title.trim()}
          whileTap={{ scale: 0.94 }}
          transition={SPRING_SNAPPY}
        >
          {creating ? <Loader2 className="animate-spin" /> : 'Add'}
        </motion.button>
      </motion.form>

      <div className="dashboard-grid">
        <motion.section
          className="panel"
          aria-labelledby="agenda-title"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.16, ease: EASE_EXPO }}
        >
          <div className="panel-header">
            <div>
              <h2 id="agenda-title">Upcoming &amp; Pending</h2>
              <p>Next tasks in your queue</p>
            </div>
            <Link className="text-link" to="/tasks">View all <ArrowRight /></Link>
          </div>
          {loading ? (
            <div className="task-list" aria-label="Loading tasks">
              {[1, 2, 3].map((item) => (
                <div className="task-row" key={item}>
                  <span className="skeleton" style={{ width: 17, height: 17, borderRadius: 4 }} />
                  <span className="skeleton" style={{ width: '62%', height: 13, borderRadius: 6 }} />
                </div>
              ))}
            </div>
          ) : upcoming.length ? (
            <div className="task-list">
              <AnimatePresence initial={false}>
                {upcoming.map((task) => (
                  <motion.div
                    className={`task-row priority-stripe-${task.priority}`}
                    key={task.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 16 }}
                    transition={{ duration: 0.16, ease: EASE_EXPO }}
                  >
                    <input
                      className="task-check"
                      type="checkbox"
                      checked={task.status === 'completed'}
                      disabled={updatingId === task.id}
                      onChange={(e) => void handleToggle(task, e.currentTarget)}
                      aria-label={`Complete ${task.title}`}
                    />
                    <div className="task-copy">
                      <strong className={task.status === 'completed' ? 'is-complete' : ''}>{task.title}</strong>
                      <span>
                        <Clock3 />
                        {task.scheduled_at ? formatDateTime(task.scheduled_at) : 'Unscheduled'}
                        <i className={`priority-dot ${task.priority}`} title={`${task.priority} priority`} />
                      </span>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <motion.div
              className="empty-state"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={SPRING_GENTLE}
            >
              <Check />
              <strong>All caught up</strong>
              <p>No pending tasks right now. Add one above when something comes up.</p>
            </motion.div>
          )}
        </motion.section>

        <motion.section
          className="panel week-panel"
          aria-labelledby="week-title"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.22, ease: EASE_EXPO }}
        >
          <div className="week-heading">
            <div>
              <h2 id="week-title">This week</h2>
              <p>Tap a day to view its schedule</p>
            </div>
            <Link className="text-link" to="/calendar" aria-label="Open full calendar">
              <ArrowRight />
            </Link>
          </div>
          <div className="week-days">
            {week.map(({ date, key, label }, idx) => {
              const count = tasks.filter((task) => taskDay(task) === key && task.status === 'pending').length;
              return (
                <motion.div
                  key={key}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, delay: 0.24 + idx * 0.03, ease: EASE_EXPO }}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.93 }}
                >
                  <Link
                    to={`/calendar?date=${key}`}
                    className={`week-day ${key === today ? 'today' : ''}`}
                    aria-label={`${new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(date)}, ${count} tasks`}
                  >
                    <span>{label}</span>
                    <strong>{date.getDate()}</strong>
                    {count > 0 && <i />}
                  </Link>
                </motion.div>
              );
            })}
          </div>
          <div className="week-summary">
            <span>{loading ? ' ' : `${completed} of ${tasks.length} done`}</span>
            <div className="progress-track" aria-label={`${completion}% complete`}>
              <motion.span
                initial={{ width: 0 }}
                animate={{ width: `${completion}%` }}
                transition={{ duration: 0.7, ease: EASE_EXPO }}
              />
            </div>
            <strong>{loading ? '—' : <AnimatedNumber value={completion} suffix="%" />}</strong>
          </div>
          <div className="week-quick-links">
            <Link className="text-link" to="/notes">
              <FileText /> Open Notes <ArrowRight />
            </Link>
          </div>
        </motion.section>
      </div>
    </div>
  );
};
