// Supabase Edge Function: send-task-reminders
// Invoke via pg_cron every minute to send Web Push notifications to closed/backgrounded PWAs.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY') ?? '';
const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY') ?? '';
const vapidSubject = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@myday.app';

Deno.serve(async () => {
  if (!supabaseUrl || !serviceRoleKey || !vapidPublicKey || !vapidPrivateKey) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Missing Supabase or VAPID environment secrets.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  const now = Date.now();
  const windowEnd = new Date(now + 32 * 60 * 1000).toISOString();
  const windowStart = new Date(now - 3 * 60 * 60 * 1000).toISOString();

  const { data: tasks, error: tasksErr } = await supabase
    .from('tasks')
    .select('id, user_id, title, description, scheduled_at')
    .eq('status', 'pending')
    .gte('scheduled_at', windowStart)
    .lte('scheduled_at', windowEnd);

  if (tasksErr) {
    return new Response(JSON.stringify({ ok: false, error: tasksErr.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let sentCount = 0;

  for (const task of tasks ?? []) {
    const { data: pref } = await supabase
      .from('user_reminder_preferences')
      .select('enabled, minutes_before')
      .eq('user_id', task.user_id)
      .maybeSingle();

    if (!pref?.enabled) continue;

    const scheduledMs = Date.parse(task.scheduled_at);
    const remindAtMs = scheduledMs - (pref.minutes_before ?? 5) * 60 * 1000;
    const elapsedMs = now - remindAtMs;
    const fiveMinMs = 5 * 60 * 1000;
    // Trigger on initial due time and repeat every 5 minutes while task remains pending
    if (elapsedMs < 0 || (elapsedMs % fiveMinMs) > 65_000) continue;

    const { data: subs } = await supabase
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', task.user_id);

    const payload = JSON.stringify({
      title: `⏰ ${task.title}`,
      body: task.description || 'Your scheduled task is due now.',
      url: '/tasks?status=pending',
      taskId: task.id,
    });

    for (const sub of subs ?? []) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload
        );
        sentCount++;
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await supabase.from('push_subscriptions').delete().eq('id', sub.id);
        }
      }
    }
  }

  return new Response(JSON.stringify({ ok: true, sent: sentCount }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
