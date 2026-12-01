import test from 'node:test';
import assert from 'node:assert/strict';
import { getDueReminderTasks, getReminderSettings, saveReminderSettings, DEFAULT_REMINDER_SETTINGS } from '../src/services/reminderService.ts';

const makeTask = (id, status, scheduledAt) => ({ id, title: id, description: null, status, scheduled_at: scheduledAt });

test('reminder window includes tasks scheduled for the chosen lead time', () => {
  const now = Date.parse('2026-11-18T10:00:00.000Z');
  const task = makeTask('soon', 'pending', '2026-11-18T10:15:00.000Z');
  assert.deepEqual(getDueReminderTasks([task], 15, now).map(({ id }) => id), ['soon']);
});

test('reminder window ignores old, future, completed, and invalid schedules', () => {
  const now = Date.parse('2026-11-18T10:00:00.000Z');
  const tasks = [
    makeTask('old', 'pending', '2026-11-18T09:50:00.000Z'),
    makeTask('future', 'pending', '2026-11-18T10:20:00.000Z'),
    makeTask('done', 'completed', '2026-11-18T10:01:00.000Z'),
    makeTask('invalid', 'pending', 'not-a-date'),
    makeTask('none', 'pending', null),
  ];
  assert.deepEqual(getDueReminderTasks(tasks, 0, now), []);
});

test('reminder settings are saved per user and invalid values fall back safely', () => {
  const values = new Map();
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
  };
  saveReminderSettings('user-a', { enabled: true, minutesBefore: 30 });
  assert.deepEqual(getReminderSettings('user-a'), { enabled: true, minutesBefore: 30 });
  assert.deepEqual(getReminderSettings('user-b'), DEFAULT_REMINDER_SETTINGS);
  values.set('myday:reminder-settings:user-c', JSON.stringify({ enabled: true, minutesBefore: 2 }));
  assert.deepEqual(getReminderSettings('user-c'), { enabled: true, minutesBefore: 5 });
});
