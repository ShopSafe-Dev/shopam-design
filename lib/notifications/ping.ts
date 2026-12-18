'use client';

/**
 * Short "ding" played when something new arrives (notification or chat message).
 * Made with the Web Audio API, so there is no sound file to host.
 *
 * Browsers only allow sound after the person has tapped or clicked the page once, so the
 * audio is unlocked on the first pointer or key press. Only one open tab plays the ping
 * (localStorage lock), so three open tabs do not ding three times.
 *
 * Settings (this browser only, Settings > Notifications):
 *   ss_ping_sound    'off' turns every ping off
 *   ss_ping_orders   'off' turns off pings for order / account notifications
 *   ss_ping_messages 'off' turns off pings for chat messages
 */
export type PingKind = 'orders' | 'messages';

const KEY_ALL = 'ss_ping_sound';
const KEY_KIND: Record<PingKind, string> = { orders: 'ss_ping_orders', messages: 'ss_ping_messages' };
const LOCK = 'ss_ping_lock';
const MIN_GAP_MS = 1500;

let ctx: AudioContext | null = null;
let unlockBound = false;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage blocked: setting lasts for this page only */
  }
}

export function pingEnabled(kind?: PingKind): boolean {
  if (read(KEY_ALL) === 'off') return false;
  if (kind && read(KEY_KIND[kind]) === 'off') return false;
  return true;
}

export function setPingEnabled(on: boolean, kind?: PingKind): void {
  write(kind ? KEY_KIND[kind] : KEY_ALL, on ? null : 'off');
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  return ctx;
}

/** Call once on app start. Resumes the audio engine on the first tap, click or key press. */
export function bindPingUnlock(): void {
  if (unlockBound || typeof window === 'undefined') return;
  unlockBound = true;
  const unlock = () => {
    const c = getCtx();
    if (c && c.state === 'suspended') void c.resume().catch(() => {});
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}

/** True for one tab only within MIN_GAP_MS, so several open tabs ping once. */
function takeLock(): boolean {
  const now = Date.now();
  const last = Number(read(LOCK) || 0);
  if (now - last < MIN_GAP_MS) return false;
  write(LOCK, String(now));
  return true;
}

function tone(c: AudioContext, freq: number, start: number, length: number, volume: number) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(c.destination);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

/** Play the ping (two quick rising notes) and buzz phones that support it. */
export function playPing(kind?: PingKind): void {
  if (!pingEnabled(kind) || !takeLock()) return;
  const c = getCtx();
  if (c && c.state === 'running') {
    const t = c.currentTime + 0.01;
    tone(c, 880, t, 0.18, 0.18);
    tone(c, 1318.5, t + 0.11, 0.28, 0.16);
  }
  try {
    navigator.vibrate?.(60);
  } catch {
    /* not supported */
  }
}
