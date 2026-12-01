import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCircle2, Download, Music, Play, ShieldCheck, Smartphone, Square, Upload, Volume2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDynamicToasts } from '../context/ToastContext';
import {
  clearCustomRingtone,
  DEFAULT_REMINDER_SETTINGS,
  getCustomRingtone,
  getReminderSettings,
  saveCustomRingtone,
  saveReminderSettings,
  type ReminderLead,
  type ReminderSettings,
} from '../services/reminderService';
import { subscribeToWebPush, syncReminderPreferencesToBackend } from '../services/pushService';
import {
  playRingtone,
  RINGTONE_OPTIONS,
  stopRingtone,
  unlockAudioContext,
  type RingtoneId,
} from '../services/soundService';
import { EASE_EXPO, SPRING_SNAPPY, StaggerItem, StaggerList } from '../components/MotionPrimitives';

type PermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  const { showScheduledAlarm } = useDynamicToasts();
  const userId = user?.id;
  const [settings, setSettings] = useState<ReminderSettings>(DEFAULT_REMINDER_SETTINGS);
  const [permission, setPermission] = useState<PermissionState>('unsupported');
  const [message, setMessage] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [customToneName, setCustomToneName] = useState<string | null>(null);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalledPwa, setIsInstalledPwa] = useState(false);
  const [pushStatus, setPushStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (userId) {
      setSettings(getReminderSettings(userId));
      setCustomToneName(getCustomRingtone(userId)?.name ?? null);
    }
    setPermission(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);

    if (typeof window !== 'undefined') {
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true;
      setIsInstalledPwa(standalone);

      const onBeforeInstall = (e: Event) => {
        e.preventDefault();
        setInstallPrompt(e as BeforeInstallPromptEvent);
      };
      const onAppInstalled = () => {
        setInstallPrompt(null);
        setIsInstalledPwa(true);
      };

      window.addEventListener('beforeinstallprompt', onBeforeInstall);
      window.addEventListener('appinstalled', onAppInstalled);
      return () => {
        window.removeEventListener('beforeinstallprompt', onBeforeInstall);
        window.removeEventListener('appinstalled', onAppInstalled);
      };
    }
  }, [userId]);

  const update = (next: ReminderSettings) => {
    setSettings(next);
    if (userId) {
      saveReminderSettings(userId, next);
      void syncReminderPreferencesToBackend(userId, next);
    }
  };

  const toggleReminders = async () => {
    setMessage(null);
    unlockAudioContext();
    if (settings.enabled) {
      update({ ...settings, enabled: false });
      return;
    }
    if (typeof Notification === 'undefined') {
      update({ ...settings, enabled: true });
      setMessage('Browser notifications are not supported here, so in-app ringing pop-ups will be used.');
      return;
    }
    try {
      setRequesting(true);
      const nextPermission =
        Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
      setPermission(nextPermission);
      if (nextPermission === 'granted') {
        update({ ...settings, enabled: true });
        if (userId) {
          const pushRes = await subscribeToWebPush(userId);
          if (pushRes.ok) {
            setPushStatus('Background Web Push active — this device will receive reminders even when closed.');
          } else if (pushRes.reason === 'NO_VAPID_KEY') {
            setPushStatus('Local PWA notifications enabled. Add VITE_VAPID_PUBLIC_KEY to enable closed-app server push.');
          }
        }
      } else {
        update({ ...settings, enabled: true });
        setMessage(
          nextPermission === 'denied'
            ? 'OS notifications are blocked, but in-app ringing pop-ups are still active while MyDay is open.'
            : 'Allow notifications in the browser prompt for background alerts.'
        );
      }
    } catch {
      setMessage('The browser could not request notification permission.');
    } finally {
      setRequesting(false);
    }
  };

  const selectRingtone = (toneId: RingtoneId) => {
    unlockAudioContext();
    if (toneId === 'custom' && (!userId || !getCustomRingtone(userId))) {
      fileInputRef.current?.click();
      return;
    }
    const next = { ...settings, ringtone: toneId };
    update(next);
    if (next.soundEnabled !== false) {
      const custom = userId && toneId === 'custom' ? getCustomRingtone(userId) : null;
      playRingtone(toneId, custom?.dataUrl, 1);
    }
  };

  const handleUploadCustomTone = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !userId) return;
    if (file.size > 1.5 * 1024 * 1024) {
      setMessage('Please choose an audio file under 1.5 MB so it can be stored offline.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      try {
        saveCustomRingtone(userId, file.name, reader.result);
        setCustomToneName(file.name);
        const next: ReminderSettings = { ...settings, ringtone: 'custom', soundEnabled: true };
        update(next);
        playRingtone('custom', reader.result, 1);
        setMessage(null);
      } catch {
        setMessage('Could not store this audio file locally. Try a smaller file.');
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleTestAlarm = () => {
    unlockAudioContext();
    if (isPlayingPreview) {
      stopRingtone();
      setIsPlayingPreview(false);
      return;
    }
    setIsPlayingPreview(true);
    const custom = userId && settings.ringtone === 'custom' ? getCustomRingtone(userId) : null;
    playRingtone(settings.ringtone || 'chime', custom?.dataUrl, 2);
    showScheduledAlarm(
      {
        id: 'preview-alarm',
        user_id: userId || '',
        title: 'Test Scheduled Alarm',
        description: 'Rings continuously for 2 min, then re-rings every 5 min until stopped.',
        status: 'pending',
        priority: 'high',
        scheduled_at: new Date().toISOString(),
        timezone: 'Asia/Kolkata',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        onStop: () => setIsPlayingPreview(false),
        statusNote: 'Preview alarm',
      }
    );
    window.setTimeout(() => setIsPlayingPreview(false), 3400);
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const permissionLabel =
    permission === 'granted'
      ? 'Allowed in this browser'
      : permission === 'denied'
        ? 'Blocked in browser (in-app alarms still work)'
        : permission === 'unsupported'
          ? 'Not supported'
          : 'Not enabled yet';

  return (
    <div className="page-stack">
      <header className="dashboard-hero page-hero-settings">
        <div className="dashboard-hero-body">
          <div className="dashboard-header-meta">
            <span className="hero-eyebrow">⚙️ Preferences &amp; Alarms</span>
            <span className="hero-completion-pill">
              <span className="completion-pill-dot" />
              {settings.enabled ? 'Reminders active' : 'Reminders off'}
            </span>
          </div>
          <h1>Settings</h1>
          <p>Configure scheduled alarms, custom ringtones, and install MyDay as an app.</p>
        </div>
      </header>

      <StaggerList className="settings-grid">
        <StaggerItem>
          <section className="surface-card settings-card" aria-labelledby="reminders-heading">
            <div className="settings-title">
              <motion.span className="settings-icon" whileHover={{ rotate: 12, scale: 1.06 }} transition={SPRING_SNAPPY}>
                <Bell />
              </motion.span>
              <div>
                <h2 id="reminders-heading">Scheduled Alarms &amp; Sound</h2>
                <p>Pop up alerts with your chosen ringing tone on laptop and mobile.</p>
              </div>
            </div>

            <div className="setting-row">
              <div className="setting-copy">
                <strong>Enable scheduled reminders</strong>
                <span>{permissionLabel}</span>
              </div>
              <motion.button
                className="switch"
                type="button"
                role="switch"
                aria-checked={settings.enabled}
                aria-label="Enable task reminders"
                disabled={requesting}
                onClick={() => void toggleReminders()}
                whileTap={{ scale: 0.92 }}
                transition={SPRING_SNAPPY}
              >
                {requesting ? '…' : ''}
              </motion.button>
            </div>

            <div className="setting-row">
              <div className="setting-copy">
                <strong>Ringing sound alert</strong>
                <span>Play your chosen ringtone when a scheduled task arrives</span>
              </div>
              <motion.button
                className="switch"
                type="button"
                role="switch"
                aria-checked={settings.soundEnabled !== false}
                aria-label="Enable ringing sound"
                onClick={() => {
                  unlockAudioContext();
                  update({ ...settings, soundEnabled: settings.soundEnabled === false });
                }}
                whileTap={{ scale: 0.92 }}
                transition={SPRING_SNAPPY}
              />
            </div>

            <label className="setting-row setting-select-row">
              <span className="setting-copy">
                <strong>Lead time</strong>
                <span>How early should MyDay ring before the task?</span>
              </span>
              <select
                className="field-select reminder-select"
                value={settings.minutesBefore}
                disabled={!settings.enabled}
                onChange={(event) => update({ ...settings, minutesBefore: Number(event.target.value) as ReminderLead })}
              >
                <option value={0}>At scheduled time</option>
                <option value={5}>5 minutes before</option>
                <option value={15}>15 minutes before</option>
                <option value={30}>30 minutes before</option>
              </select>
            </label>

            <div className="ringtone-section">
              <div className="ringtone-header">
                <div>
                  <strong><Music size={14} /> Choose ringing tone</strong>
                  <span>Tap a tone to preview and select it</span>
                </div>
                <motion.button
                  type="button"
                  className="button-secondary"
                  onClick={handleTestAlarm}
                  whileTap={{ scale: 0.95 }}
                >
                  {isPlayingPreview ? <Square size={13} /> : <Play size={13} />}
                  {isPlayingPreview ? 'Stop' : 'Test alarm'}
                </motion.button>
              </div>

              <div className="ringtone-grid">
                {RINGTONE_OPTIONS.map((tone) => {
                  const selected = (settings.ringtone || 'chime') === tone.id;
                  return (
                    <motion.button
                      key={tone.id}
                      type="button"
                      className={`ringtone-chip ${selected ? 'selected' : ''}`}
                      onClick={() => selectRingtone(tone.id)}
                      whileTap={{ scale: 0.96 }}
                    >
                      <span className="ringtone-emoji">{tone.emoji}</span>
                      <span className="ringtone-meta">
                        <strong>{tone.label}</strong>
                        <span>
                          {tone.id === 'custom' && customToneName ? customToneName : tone.description}
                        </span>
                      </span>
                    </motion.button>
                  );
                })}
              </div>

              <div className="custom-tone-bar">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={handleUploadCustomTone}
                />
                <button
                  type="button"
                  className="button-quiet"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} />
                  {customToneName ? `Replace custom audio (${customToneName})` : 'Upload custom ringtone (.mp3 / .wav)'}
                </button>
                {customToneName && userId && (
                  <button
                    type="button"
                    className="button-quiet"
                    onClick={() => {
                      clearCustomRingtone(userId);
                      setCustomToneName(null);
                      if (settings.ringtone === 'custom') {
                        update({ ...settings, ringtone: 'chime' });
                      }
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <AnimatePresence>
              {(message || pushStatus) && (
                <motion.p
                  className="settings-message"
                  role="status"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={SPRING_SNAPPY}
                >
                  {message || pushStatus}
                </motion.p>
              )}
            </AnimatePresence>
          </section>
        </StaggerItem>

        <StaggerItem>
          <aside className="settings-aside pwa-install-card">
            <Smartphone />
            <strong>Install MyDay App (PWA)</strong>
            <p>
              Install MyDay on your laptop or phone home screen for offline access and background push notifications even when closed.
            </p>
            {isInstalledPwa ? (
              <span className="account-status" style={{ marginTop: 12 }}>
                <CheckCircle2 /> Installed as App
              </span>
            ) : installPrompt ? (
              <motion.button
                type="button"
                className="button-primary"
                style={{ marginTop: 12, width: '100%' }}
                onClick={() => void handleInstallPwa()}
                whileTap={{ scale: 0.96 }}
              >
                <Download size={15} /> Install MyDay App
              </motion.button>
            ) : (
              <p style={{ marginTop: 10, fontSize: 12 }}>
                <Volume2 size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                On Android/Chrome use the browser menu → <strong>Install app</strong>. On iPhone Safari tap <strong>Share → Add to Home Screen</strong>.
              </p>
            )}
          </aside>
        </StaggerItem>
      </StaggerList>

      <motion.section
        className="surface-card settings-card account-card"
        aria-labelledby="account-heading"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, delay: 0.14, ease: EASE_EXPO }}
      >
        <div className="settings-title">
          <span className="settings-icon settings-icon-emerald"><ShieldCheck /></span>
          <div>
            <h2 id="account-heading">Account</h2>
            <p>Your tasks and notes are private to your authenticated session.</p>
          </div>
        </div>
        <div className="setting-row">
          <div className="setting-copy">
            <strong>Signed in as</strong>
            <span>{user?.email || 'MyDay account'}</span>
          </div>
          <span className="account-status"><CheckCircle2 />Active</span>
        </div>
      </motion.section>
    </div>
  );
};
