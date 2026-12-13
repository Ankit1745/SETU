import { Platform } from 'react-native';
import { ApiService } from '../services/api';
import { showAppToast } from './appAlert';

let activeHtmlAudio: HTMLAudioElement | null = null;
let activeAudioSource: AudioBufferSourceNode | null = null;
let sharedAudioCtx: AudioContext | null = null;
let activePlaySeq = 0;
let globalVoiceMuted = false;
let globalVoiceSpeed = 1.0; // 0.85 | 1.0 | 1.25

export function setSetuVoiceMuted(muted: boolean): void {
  globalVoiceMuted = Boolean(muted);
  if (globalVoiceMuted) stopSetuVoicePlayback();
}

export function isSetuVoiceMuted(): boolean {
  return globalVoiceMuted;
}

export function setSetuVoiceSpeed(speed: number): void {
  globalVoiceSpeed = Math.max(0.75, Math.min(1.5, Number(speed) || 1.0));
}

export function getSetuVoiceSpeed(): number {
  return globalVoiceSpeed;
}

export function stopSetuVoicePlayback(): void {
  activePlaySeq += 1;
  if (activeAudioSource) {
    try {
      activeAudioSource.onended = null;
      activeAudioSource.stop();
      activeAudioSource.disconnect();
    } catch {
      // ignore stop error
    }
    activeAudioSource = null;
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.onended = null;
      activeHtmlAudio.onerror = null;
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
      activeHtmlAudio.src = '';
    } catch {
      // ignore audio stop error
    }
    activeHtmlAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export async function playExclusiveAudioUri(
  dataUri: string,
  opts?: { pitchRate?: number; onEnd?: () => void }
): Promise<boolean> {
  if (globalVoiceMuted || !dataUri || typeof Audio === 'undefined') {
    opts?.onEnd?.();
    return false;
  }
  stopSetuVoicePlayback();
  const seq = activePlaySeq;
  try {
    const audio: any = new Audio(dataUri);
    activeHtmlAudio = audio;
    if (opts?.pitchRate && opts.pitchRate !== 1) {
      audio.preservesPitch = false;
      audio.mozPreservesPitch = false;
      audio.webkitPreservesPitch = false;
      audio.playbackRate = opts.pitchRate;
    }
    audio.onended = () => {
      if (activeHtmlAudio === audio) activeHtmlAudio = null;
      if (seq === activePlaySeq) opts?.onEnd?.();
    };
    audio.onerror = () => {
      if (activeHtmlAudio === audio) activeHtmlAudio = null;
      if (seq === activePlaySeq) opts?.onEnd?.();
    };
    if (seq !== activePlaySeq) {
      if (activeHtmlAudio === audio) activeHtmlAudio = null;
      return false;
    }
    await audio.play();
    if (seq !== activePlaySeq) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {}
      if (activeHtmlAudio === audio) activeHtmlAudio = null;
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function dataUriToArrayBuffer(dataUri: string): ArrayBuffer | null {
  try {
    const b64 = dataUri.split(',')[1];
    if (!b64) return null;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  } catch {
    return null;
  }
}

async function playWithMascotPitchShift(
  dataUri: string,
  seq: number,
  onEnd?: () => void
): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  // 1. Prefer Web Audio API AudioBufferSourceNode (true chipmunk pitch+speed shift across ALL mobile browsers!)
  const AudioCtxClass = (window as any).AudioContext || (window as any).webkitAudioContext;
  if (AudioCtxClass) {
    try {
      if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
        sharedAudioCtx = new AudioCtxClass();
      }
      if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
        await sharedAudioCtx.resume().catch(() => {});
      }
      const arrBuf = dataUriToArrayBuffer(dataUri);
      if (arrBuf && sharedAudioCtx) {
        const decoded = await sharedAudioCtx.decodeAudioData(arrBuf);
        if (seq !== activePlaySeq) return true;
        const src = sharedAudioCtx.createBufferSource();
        src.buffer = decoded;
        src.playbackRate.value = dataUri.startsWith('data:audio/mpeg') ? globalVoiceSpeed : 1.18 * globalVoiceSpeed;
        src.connect(sharedAudioCtx.destination);
        activeAudioSource = src;
        src.onended = () => {
          if (activeAudioSource === src) activeAudioSource = null;
          if (seq === activePlaySeq) onEnd?.();
        };
        src.start(0);
        return true;
      }
    } catch {
      // Fall through to HTMLAudioElement
    }
  }

  // 2. Fallback: HTMLAudioElement with preservesPitch = false
  if (typeof Audio !== 'undefined') {
    if (seq !== activePlaySeq) return false;
    const audio: any = new Audio(dataUri);
    activeHtmlAudio = audio;
    audio.preservesPitch = false;
    audio.mozPreservesPitch = false;
    audio.webkitPreservesPitch = false;
    audio.playbackRate = dataUri.startsWith('data:audio/mpeg') ? globalVoiceSpeed : 1.18 * globalVoiceSpeed;
    audio.onended = () => {
      if (activeHtmlAudio === audio) activeHtmlAudio = null;
      if (seq === activePlaySeq) onEnd?.();
    };
    audio.onerror = () => {
      if (activeHtmlAudio === audio) activeHtmlAudio = null;
      if (seq === activePlaySeq) onEnd?.();
    };
    await audio.play();
    if (seq !== activePlaySeq) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {}
      if (activeHtmlAudio === audio) activeHtmlAudio = null;
      return true;
    }
    return true;
  }

  return false;
}

function speakWithTunedMascotWebSpeech(params: {
  text: string;
  language: string;
  seq: number;
  onStart?: () => void;
  onEnd?: () => void;
}) {
  const { text, language, seq, onStart, onEnd } = params;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return false;
  }
  const chunks = text
    .split(/(?<=[।.!?])\s+|\n+/)
    .map((c) => c.trim())
    .filter(Boolean);
  const finalChunks = chunks.length > 0 ? chunks : [text.slice(0, 220)];

  const voices = window.speechSynthesis.getVoices?.() || [];
  const preferredVoice =
    voices.find((v) => /hi[-_]?in/i.test(v.lang) && /google|natural|madhur|swara|hemant/i.test(v.name)) ||
    voices.find((v) => /hi[-_]?in/i.test(v.lang)) ||
    voices.find((v) => /en[-_]?in/i.test(v.lang)) ||
    null;

  let idx = 0;
  try {
    window.speechSynthesis.cancel();
  } catch {}
  onStart?.();

  const playNext = () => {
    if (seq !== activePlaySeq || idx >= finalChunks.length) {
      if (seq === activePlaySeq) onEnd?.();
      return;
    }
    const utt = new SpeechSynthesisUtterance(finalChunks[idx]);
    utt.lang = language === 'en' ? 'en-IN' : 'hi-IN';
    if (preferredVoice) utt.voice = preferredVoice;
    // Natural friendly mascot cadence (clear warm pitch, never tinny chipmunk)
    utt.pitch = 1.04;
    utt.rate = 1.04 * globalVoiceSpeed;
    utt.onend = () => {
      idx += 1;
      playNext();
    };
    utt.onerror = () => {
      if (seq === activePlaySeq) onEnd?.();
    };
    if (seq !== activePlaySeq) return;
    window.speechSynthesis.speak(utt);
  };

  playNext();
  return true;
}

export async function speakSetuVoice(params: {
  text: string;
  language?: string;
  onStart?: () => void;
  onEnd?: () => void;
}): Promise<void> {
  const { text, language = 'hi', onStart, onEnd } = params;
  if (globalVoiceMuted) {
    onEnd?.();
    return;
  }
  const cleanText = String(text || '')
    .replace(/\bSETU\b/gi, 'सेतु')
    .replace(/[*#_`~•→➔]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleanText) return;

  stopSetuVoicePlayback();
  const mySeq = activePlaySeq;

  // Keep TTS clip crisp & complete for full AI narrations (max 1200 chars)
  const spokenText = cleanText.length > 1200 ? cleanText.slice(0, 1200) : cleanText;

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    onStart?.();
    try {
      const ttsRes = await ApiService.synthesizeSetuVoice(spokenText, language);
      if (mySeq !== activePlaySeq) return;

      if (ttsRes?.success && ttsRes.audioDataUri) {
        const played = await playWithMascotPitchShift(ttsRes.audioDataUri, mySeq, onEnd);
        if (played) return;
      }
    } catch {
      // Fall back cleanly to tuned mascot Web Speech
    }
  }

  if (mySeq !== activePlaySeq) return;
  const started = speakWithTunedMascotWebSpeech({
    text: spokenText,
    language,
    seq: mySeq,
    onStart: Platform.OS === 'web' ? undefined : onStart,
    onEnd,
  });
  if (!started) {
    onEnd?.();
    showAppToast(
      language === 'en' ? 'Audio Info' : 'ऑडियो सूचना',
      language === 'en'
        ? 'Voice playback requires audio support on this browser.'
        : 'आवाज़ सुनने की सुविधा इस डिवाइस पर उपलब्ध नहीं है।',
      'info'
    );
  }
}
