import type { ReminderSettings } from './reminderService';
import { isConfigured, supabase } from './supabase';

export async function syncReminderPreferencesToBackend(
  userId: string,
  settings: ReminderSettings
): Promise<void> {
  if (!isConfigured) return;
  try {
    await (supabase as unknown as { from: (t: string) => { upsert: (v: unknown, opts: unknown) => Promise<unknown> } })
      .from('user_reminder_preferences')
      .upsert(
        {
          user_id: userId,
          enabled: settings.enabled,
          minutes_before: settings.minutesBefore,
          sound_enabled: settings.soundEnabled !== false,
          ringtone: settings.ringtone || 'chime',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
  } catch {
    // Backend table may not be migrated yet; local settings remain active
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function subscribeToWebPush(userId: string): Promise<{ ok: boolean; reason?: string }> {
  const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim();
  if (!vapidKey) {
    return { ok: false, reason: 'NO_VAPID_KEY' };
  }
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { ok: false, reason: 'UNSUPPORTED' };
  }
  try {
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey) as unknown as BufferSource,
      });
    }
    const json = subscription.toJSON();
    if (isConfigured && json.endpoint && json.keys?.p256dh && json.keys?.auth) {
      await (supabase as unknown as { from: (t: string) => { upsert: (v: unknown, opts: unknown) => Promise<unknown> } })
        .from('push_subscriptions')
        .upsert(
          {
            user_id: userId,
            endpoint: json.endpoint,
            p256dh: json.keys.p256dh,
            auth: json.keys.auth,
            user_agent: navigator.userAgent.slice(0, 200),
          },
          { onConflict: 'endpoint' }
        );
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : 'SUBSCRIBE_FAILED' };
  }
}
