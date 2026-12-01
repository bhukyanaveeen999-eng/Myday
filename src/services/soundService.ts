export type RingtoneId = 'chime' | 'aurora' | 'bell' | 'zen' | 'urgent' | 'custom';

export interface RingtoneOption {
  id: RingtoneId;
  label: string;
  description: string;
  emoji: string;
}

export const RINGTONE_OPTIONS: RingtoneOption[] = [
  { id: 'chime', label: 'Crystal Chime', description: 'Soft harmonic bell arpeggio', emoji: '🔔' },
  { id: 'aurora', label: 'Aurora Pulse', description: 'Warm rising synth chord', emoji: '✨' },
  { id: 'bell', label: 'Classic Bell', description: 'Crisp dual-tone alert', emoji: '⏰' },
  { id: 'zen', label: 'Zen Gong', description: 'Calm meditative resonance', emoji: '🎵' },
  { id: 'urgent', label: 'Radar Ping', description: 'Energetic double-pulse alarm', emoji: '🚨' },
  { id: 'custom', label: 'Custom Audio', description: 'Use your own MP3 / WAV / OGG file', emoji: '🎧' },
];

let sharedAudioCtx: AudioContext | null = null;
let activeAudioElement: HTMLAudioElement | null = null;
let activeIntervalId: number | null = null;
let activeStopTimerId: number | null = null;
let activeTimeoutIds: number[] = [];

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function unlockAudioContext(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
}

export function stopRingtone(): void {
  if (activeIntervalId !== null) {
    window.clearInterval(activeIntervalId);
    activeIntervalId = null;
  }
  if (activeStopTimerId !== null) {
    window.clearTimeout(activeStopTimerId);
    activeStopTimerId = null;
  }
  activeTimeoutIds.forEach((id) => window.clearTimeout(id));
  activeTimeoutIds = [];
  if (activeAudioElement) {
    activeAudioElement.loop = false;
    activeAudioElement.pause();
    activeAudioElement.currentTime = 0;
    activeAudioElement = null;
  }
}

function playToneNote(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakGain = 0.24
): void {
  const start = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function playSynthesizedPattern(toneId: Exclude<RingtoneId, 'custom'>): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  switch (toneId) {
    case 'chime':
      playToneNote(ctx, 523.25, 0.0, 0.45, 'sine', 0.22);
      playToneNote(ctx, 659.25, 0.14, 0.45, 'sine', 0.22);
      playToneNote(ctx, 783.99, 0.28, 0.55, 'sine', 0.24);
      playToneNote(ctx, 1046.5, 0.44, 0.75, 'triangle', 0.18);
      break;
    case 'aurora':
      playToneNote(ctx, 392.0, 0.0, 0.85, 'triangle', 0.18);
      playToneNote(ctx, 493.88, 0.12, 0.85, 'sine', 0.18);
      playToneNote(ctx, 587.33, 0.24, 0.9, 'sine', 0.2);
      playToneNote(ctx, 783.99, 0.36, 0.95, 'sine', 0.16);
      break;
    case 'bell':
      playToneNote(ctx, 880, 0.0, 0.28, 'sine', 0.26);
      playToneNote(ctx, 880, 0.34, 0.28, 'sine', 0.26);
      playToneNote(ctx, 1174.66, 0.68, 0.55, 'sine', 0.24);
      break;
    case 'zen':
      playToneNote(ctx, 261.63, 0.0, 1.35, 'sine', 0.26);
      playToneNote(ctx, 523.25, 0.05, 1.1, 'sine', 0.12);
      break;
    case 'urgent':
      playToneNote(ctx, 987.77, 0.0, 0.16, 'square', 0.14);
      playToneNote(ctx, 1318.51, 0.18, 0.18, 'square', 0.14);
      playToneNote(ctx, 987.77, 0.46, 0.16, 'square', 0.14);
      playToneNote(ctx, 1318.51, 0.64, 0.22, 'square', 0.16);
      break;
  }
}

export function playRingtone(
  toneId: RingtoneId = 'chime',
  customDataUrl?: string | null,
  repeatCount = 2
): void {
  stopRingtone();

  if (toneId === 'custom' && customDataUrl) {
    try {
      const audio = new Audio(customDataUrl);
      audio.volume = 0.9;
      activeAudioElement = audio;
      void audio.play().catch(() => {
        playSynthesizedPattern('chime');
      });
      return;
    } catch {
      playSynthesizedPattern('chime');
      return;
    }
  }

  const synthId: Exclude<RingtoneId, 'custom'> = toneId === 'custom' ? 'chime' : toneId;
  playSynthesizedPattern(synthId);

  for (let i = 1; i < repeatCount; i++) {
    const id = window.setTimeout(() => {
      playSynthesizedPattern(synthId);
    }, i * 1650);
    activeTimeoutIds.push(id);
  }
}

/**
 * Rings continuously for up to `maxDurationMs` (default 2 minutes) until `stopRingtone()` is called.
 * Calls `onAutoTimeout()` if the full duration elapses without user action.
 */
export function startContinuousAlarm(
  toneId: RingtoneId = 'chime',
  customDataUrl?: string | null,
  maxDurationMs = 2 * 60 * 1000,
  onAutoTimeout?: () => void
): void {
  stopRingtone();

  if (toneId === 'custom' && customDataUrl) {
    try {
      const audio = new Audio(customDataUrl);
      audio.volume = 0.92;
      audio.loop = true;
      activeAudioElement = audio;
      void audio.play().catch(() => {
        const synthId: Exclude<RingtoneId, 'custom'> = 'chime';
        playSynthesizedPattern(synthId);
        activeIntervalId = window.setInterval(() => playSynthesizedPattern(synthId), 1800);
      });
    } catch {
      playSynthesizedPattern('chime');
      activeIntervalId = window.setInterval(() => playSynthesizedPattern('chime'), 1800);
    }
  } else {
    const synthId: Exclude<RingtoneId, 'custom'> = toneId === 'custom' ? 'chime' : toneId;
    playSynthesizedPattern(synthId);
    activeIntervalId = window.setInterval(() => {
      playSynthesizedPattern(synthId);
    }, 1800);
  }

  activeStopTimerId = window.setTimeout(() => {
    stopRingtone();
    onAutoTimeout?.();
  }, maxDurationMs);
}
