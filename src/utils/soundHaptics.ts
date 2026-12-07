/**
 * SETU P0 Behavioral UX Sound & Haptics Buzz Engine
 * - Uses synthesized Web Audio API chimes (zero external audio asset failures)
 * - Uses navigator.vibrate() on mobile devices
 * - Enforces eventId idempotency so the same notification/booking never double-fires
 * - Supports persistent mute toggle & keeps daily_digest / promotions 100% silent
 */
import { Platform } from 'react-native';

export type SetuSoundEventType =
  | 'urgent_lead'
  | 'new_business'
  | 'chat_quote'
  | 'account_success'
  | 'payout_credited'
  | 'daily_digest'
  | 'promotions';

const MUTE_KEY = 'setu_sound_muted';
const processedEventIds = new Set<string>();
let sharedAudioCtx: AudioContext | null = null;
let chatScreenActive = false;

export function setSoundChatActive(active: boolean): void {
  chatScreenActive = Boolean(active);
}

export function isSoundMuted(): boolean {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(MUTE_KEY) === 'true';
    }
  } catch {}
  return false;
}

export function setSoundMuted(muted: boolean): void {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(MUTE_KEY, muted ? 'true' : 'false');
    }
  } catch {}
}

function getAudioCtx(): AudioContext | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    if (!sharedAudioCtx) sharedAudioCtx = new AC();
    if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  peakGain = 0.14
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function triggerSetuBuzz(
  eventType: SetuSoundEventType,
  options?: { eventId?: string; bypassMute?: boolean }
): boolean {
  // Always silent for low-priority digest / promotions
  if (eventType === 'daily_digest' || eventType === 'promotions') {
    return false;
  }
  // Mute chat pop when customer/partner is actively viewing the chat thread
  if (eventType === 'chat_quote' && chatScreenActive) {
    return false;
  }
  // Idempotency anti-spam check
  if (options?.eventId) {
    if (processedEventIds.has(options.eventId)) return false;
    processedEventIds.add(options.eventId);
    if (processedEventIds.size > 400) {
      const first = processedEventIds.values().next().value;
      if (first) processedEventIds.delete(first);
    }
  }
  if (!options?.bypassMute && isSoundMuted()) {
    return false;
  }

  // Haptics pattern
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      const patternMap: Record<Exclude<SetuSoundEventType, 'daily_digest' | 'promotions'>, number[]> = {
        urgent_lead: [0, 300, 150, 300, 150, 400],
        new_business: [0, 200, 100, 200],
        chat_quote: [0, 80],
        account_success: [0, 100, 60, 120],
        payout_credited: [0, 120, 80, 180],
      };
      navigator.vibrate(patternMap[eventType]);
    } catch {}
  }

  // Synthesized Web Audio chime
  const ctx = getAudioCtx();
  if (!ctx) return true;
  try {
    if (eventType === 'urgent_lead') {
      // 2.5s double brass bell chime (E5 + B5 harmonic)
      playTone(ctx, 659.25, 0.0, 0.9, 'triangle', 0.16);
      playTone(ctx, 987.77, 0.04, 0.9, 'sine', 0.12);
      playTone(ctx, 659.25, 0.72, 0.9, 'triangle', 0.16);
      playTone(ctx, 987.77, 0.76, 1.0, 'sine', 0.12);
      playTone(ctx, 1318.5, 1.48, 0.95, 'sine', 0.11);
    } else if (eventType === 'new_business') {
      // 1.2s warm business chime
      playTone(ctx, 587.33, 0.0, 0.45, 'triangle', 0.14);
      playTone(ctx, 880.0, 0.16, 0.9, 'sine', 0.15);
    } else if (eventType === 'chat_quote') {
      // Soft 0.4s glass pop
      playTone(ctx, 740.0, 0.0, 0.16, 'sine', 0.09);
      playTone(ctx, 987.77, 0.08, 0.25, 'sine', 0.08);
    } else if (eventType === 'account_success') {
      // Ascending 0.8s triad chord (C5 - E5 - G5)
      playTone(ctx, 523.25, 0.0, 0.35, 'triangle', 0.11);
      playTone(ctx, 659.25, 0.12, 0.4, 'triangle', 0.12);
      playTone(ctx, 783.99, 0.24, 0.55, 'sine', 0.14);
    } else if (eventType === 'payout_credited') {
      // Crisp 1.0s UPI cash-register double bell
      playTone(ctx, 1046.5, 0.0, 0.32, 'sine', 0.13);
      playTone(ctx, 1567.98, 0.14, 0.8, 'triangle', 0.14);
    }
  } catch {}
  return true;
}
