import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CalendarDays, CheckSquare, Edit2, Loader2, Plus, Search, Trash2, X } from 'lucide-react';
import type { CreateTaskInput, Task, TaskPriority, TaskStatus, UpdateTaskInput } from '../types/database.types';
import { taskService } from '../services/taskService';
import { ConfirmationModal } from '../components/ConfirmationModal';
import { DatePicker } from '../components/DatePicker';
import { TimePicker } from '../components/TimePicker';
import { combineDateAndTime, formatDateTime, toInputDate, toInputTime } from '../utils/dateUtils';
import { useAuth } from '../context/AuthContext';
import { useDynamicToasts } from '../context/ToastContext';
import { subscribeToWebPush } from '../services/pushService';
import { unlockAudioContext } from '../services/soundService';
import { AnimatedModal, EASE_EXPO, SPRING_GENTLE, SPRING_SNAPPY, celebrateTaskComplete } from '../components/MotionPrimitives';

type Filter = TaskStatus | 'all';
const parseFilter = (value: string | null): Filter => (value === 'pending' || value === 'completed' ? value : 'all');

export const TasksPage: React.FC = () => {
  const { user } = useAuth();
  const { showAppreciation } = useDynamicToasts();
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = parseFilter(searchParams.get('status'));
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [formError, setFormError] = useState<string | null>(null);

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
  useEffect(() => { void loadTasks(); }, [loadTasks]);

  const counts = useMemo(() => ({
    all: tasks.length,
    pending: tasks.filter((task) => task.status === 'pending').length,
    completed: tasks.filter((task) => task.status === 'completed').length,
  }), [tasks]);

  const visibleTasks = useMemo(() => tasks.filter((task) => {
    const matchesFilter = filter === 'all' || task.status === filter;
    const query = search.trim().toLocaleLowerCase();
    return matchesFilter && (!query || task.title.toLocaleLowerCase().includes(query) || (task.description || '').toLocaleLowerCase().includes(query));
  }), [tasks, filter, search]);

  const resetForm = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setDate('');
    setTime('');
    setPriority('medium');
    setFormError(null);
  };
  const openCreate = () => { resetForm(); setFormOpen(true); };
  const openEdit = (task: Task) => {
    setEditing(task);
    setTitle(task.title);
    setDescription(task.description || '');
    setDate(toInputDate(task.scheduled_at));
    setTime(toInputTime(task.scheduled_at));
    setPriority(task.priority);
    setFormError(null);
    setFormOpen(true);
  };
  const closeForm = () => { setFormOpen(false); resetForm(); };

  const saveTask = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) { setFormError('Please enter a task title.'); return; }
    const effectiveDate = date || (time ? toInputDate(new Date().toISOString()) : '');
    const scheduled = effectiveDate ? combineDateAndTime(effectiveDate, time) : null;
    unlockAudioContext();
    if (scheduled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      void Notification.requestPermission().then((perm) => {
        if (perm === 'granted' && user?.id) {
          void subscribeToWebPush(user.id);
        }
      });
    }
    try {
      setIsSubmitting(true);
      if (editing) {
        const updates: UpdateTaskInput = {
          title: title.trim(),
          description: description.trim() || null,
          scheduled_at: scheduled,
          priority,
        };
        await taskService.updateTask(editing.id, updates);
      } else {
        const input: CreateTaskInput = {
          title: title.trim(),
          description: description.trim() || null,
          scheduled_at: scheduled,
          priority,
          status: 'pending',
          timezone: 'Asia/Kolkata',
        };
        await taskService.createTask(input);
      }
      closeForm();
      await loadTasks();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'This task could not be saved.');
    } finally {
      setIsSubmitting(false);
    }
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

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      setIsDeleting(true);
      await taskService.deleteTask(deleting.id);
      setDeleting(null);
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This task could not be deleted.');
    } finally {
      setIsDeleting(false);
    }
  };

  const filters = ['all', 'pending', 'completed'] as const;

  return (
    <div className="page-stack tasks-page">
      <header className="dashboard-hero page-hero-tasks">
        <div className="dashboard-hero-body">
          <div className="dashboard-header-meta">
            <span className="hero-eyebrow">✅ Task Manager</span>
            {!loading && (
              <span className="hero-completion-pill">
                <span className="completion-pill-dot" />
                {counts.completed} done · {counts.pending} pending
              </span>
            )}
          </div>
          <h1>Tasks</h1>
          <p>Organize, prioritize, and track everything on your list.</p>
        </div>
        <div className="dashboard-actions">
          <motion.button
            type="button"
            className="hero-btn-primary"
            onClick={openCreate}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.95 }}
            transition={SPRING_SNAPPY}
          >
            <Plus />New task
          </motion.button>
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
            <button className="button-quiet" type="button" onClick={() => void loadTasks()}>Try again</button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="task-toolbar">
        <div className="task-filters" role="tablist" aria-label="Filter tasks">
          {filters.map((item) => {
            const isSelected = filter === item;
            return (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={isSelected ? 'selected' : ''}
                onClick={() => setSearchParams(item === 'all' ? {} : { status: item }, { replace: true })}
              >
                {isSelected && (
                  <motion.span
                    layoutId="task-filter-pill"
                    className="task-filter-pill"
                    transition={SPRING_SNAPPY}
                  />
                )}
                <span className="task-filter-label">
                  {item === 'all' ? 'All' : item === 'pending' ? 'Pending' : 'Completed'}
                  <span className="task-filter-count">{counts[item]}</span>
                </span>
              </button>
            );
          })}
        </div>
        <label className="task-search">
          <Search aria-hidden="true" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tasks…"
            aria-label="Search tasks"
          />
        </label>
      </div>

      <section className="task-cards" aria-label="Task list">
        {loading ? (
          <div className="panel">
            <div className="empty-state">
              <Loader2 className="animate-spin" />
              <strong>Loading tasks</strong>
              <p>Fetching your task list…</p>
            </div>
          </div>
        ) : visibleTasks.length === 0 ? (
          <motion.div
            className="panel"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={SPRING_GENTLE}
          >
            <div className="empty-state">
              <CheckSquare />
              <strong>
                {search
                  ? 'No matching tasks'
                  : filter === 'completed'
                    ? 'No completed tasks yet'
                    : 'No tasks here'}
              </strong>
              <p>
                {search
                  ? 'Try adjusting your search query.'
                  : 'Create a task to get started.'}
              </p>
              {!search && (
                <motion.button
                  type="button"
                  className="button-primary"
                  onClick={openCreate}
                  whileTap={{ scale: 0.95 }}
                >
                  <Plus />Create task
                </motion.button>
              )}
            </div>
          </motion.div>
        ) : (
          <AnimatePresence initial={false}>
            {visibleTasks.map((task) => (
              <motion.article
                key={task.id}
                className={`task-card priority-card-${task.priority} ${task.status === 'completed' ? 'is-complete' : ''}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: EASE_EXPO }}
              >
                <input
                  className="task-check"
                  type="checkbox"
                  checked={task.status === 'completed'}
                  disabled={updatingId === task.id}
                  onChange={(e) => void toggleTask(task, e.currentTarget)}
                  aria-label={`${task.status === 'completed' ? 'Reopen' : 'Complete'} ${task.title}`}
                />
                <div className="task-card-content">
                  <div className="task-card-title">
                    <h2>{task.title}</h2>
                    <span className={`priority-pill priority-${task.priority}`}>
                      <i />
                      {task.priority}
                    </span>
                  </div>
                  {task.description && <p className="task-description">{task.description}</p>}
                  <div className="task-meta">
                    <span>
                      <CalendarDays />
                      {task.scheduled_at ? formatDateTime(task.scheduled_at) : 'No due date'}
                    </span>
                    <span className={`status-pill status-${task.status}`}>{task.status}</span>
                  </div>
                </div>
                <div className="task-card-actions">
                  <motion.button
                    className="icon-button"
                    type="button"
                    onClick={() => openEdit(task)}
                    aria-label={`Edit ${task.title}`}
                    title="Edit task"
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.88 }}
                  >
                    <Edit2 />
                  </motion.button>
                  <motion.button
                    className="icon-button danger-action"
                    type="button"
                    onClick={() => setDeleting(task)}
                    aria-label={`Delete ${task.title}`}
                    title="Delete task"
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.88 }}
                  >
                    <Trash2 />
                  </motion.button>
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        )}
      </section>

      <AnimatedModal
        isOpen={formOpen}
        onClose={closeForm}
        ariaLabelledBy="task-editor-title"
      >
        <div className="editor-header">
          <div>
            <div className="eyebrow">Task</div>
            <h2 id="task-editor-title">{editing ? 'Edit task' : 'New task'}</h2>
          </div>
          <motion.button
            className="icon-button"
            type="button"
            onClick={closeForm}
            aria-label="Close task editor"
            whileTap={{ scale: 0.9 }}
          >
            <X />
          </motion.button>
        </div>
        {formError && <div className="error-panel" role="alert"><AlertCircle /><span>{formError}</span></div>}
        <form className="editor-form" onSubmit={saveTask}>
          <label className="field-label">
            Title
            <input
              className="field-input"
              autoFocus
              required
              maxLength={180}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="What needs to be done?"
            />
          </label>
          <label className="field-label">
            <span>Description <span className="optional-label">(optional)</span></span>
            <textarea
              className="field-textarea"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Add notes or context…"
            />
          </label>
          <div className="editor-two-col">
            <label className="field-label">
              Due date
              <DatePicker value={date} onChange={setDate} />
            </label>
            <label className="field-label">
              Time
              <TimePicker value={time} onChange={setTime} />
            </label>
          </div>
          <label className="field-label">
            Priority
            <select
              className="field-select"
              value={priority}
              onChange={(event) => setPriority(event.target.value as TaskPriority)}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>
          <div className="editor-actions">
            <motion.button className="button-secondary" type="button" onClick={closeForm} whileTap={{ scale: 0.96 }}>
              Cancel
            </motion.button>
            <motion.button className="button-primary" type="submit" disabled={isSubmitting} whileTap={{ scale: 0.96 }}>
              {isSubmitting && <Loader2 className="animate-spin" />}
              {editing ? 'Save changes' : 'Create task'}
            </motion.button>
          </div>
        </form>
      </AnimatedModal>

      <ConfirmationModal
        isOpen={Boolean(deleting)}
        title="Delete task?"
        message={`“${deleting?.title}” will be permanently removed.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        isDangerous
        isLoading={isDeleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
};
