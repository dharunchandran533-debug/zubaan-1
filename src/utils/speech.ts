import { LANGUAGES } from '../data/samples';
import { LanguageCode } from '../types';

export function playSoftTone(freq = 520, durationMs = 130) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, durationMs + 60);
  } catch {
    // Ignore audio context restriction errors
  }
}

let externalVoiceStopper: (() => void) | null = null;
let activeTtsAudio: HTMLAudioElement | null = null;
let activeTtsAbort: AbortController | null = null;
const clientTtsCache = new Map<string, string>();

export function registerExternalVoiceStopper(stopper: (() => void) | null) {
  externalVoiceStopper = stopper;
}

export function stopSpeaking() {
  if (activeTtsAbort) {
    activeTtsAbort.abort();
    activeTtsAbort = null;
  }
  if (activeTtsAudio) {
    try {
      activeTtsAudio.pause();
      activeTtsAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeTtsAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

let cachedVoices: SpeechSynthesisVoice[] = [];

function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const list = window.speechSynthesis.getVoices();
  if (list.length > 0) {
    cachedVoices = list;
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  getAvailableVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    cachedVoices = window.speechSynthesis.getVoices();
  });
}

function normalizeLangTag(tag: string): string {
  return tag.replace(/_/g, '-').toLowerCase();
}

function findRegionalBrowserVoice(
  lang: LanguageCode
): SpeechSynthesisVoice | null {
  const targetBcp47 = (LANGUAGES[lang]?.bcp47 || 'en-IN').toLowerCase();
  const prefix = lang.toLowerCase();
  const voices = getAvailableVoices();

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -1;

  for (const v of voices) {
    const vl = normalizeLangTag(v.lang);
    let score = -1;
    if (vl === targetBcp47) score = 100;
    else if (vl.startsWith(`${prefix}-`) || vl === prefix) score = 60;
    else if (lang === 'en' && vl.startsWith('en')) score = 40;

    if (score < 0) continue;
    const name = v.name.toLowerCase();
    if (name.includes('natural') || name.includes('google')) score += 15;
    if (name.includes('india')) score += 5;

    if (score > bestScore) {
      bestScore = score;
      best = v;
    }
  }
  return best;
}

function playWavBase64(
  base64Audio: string,
  onStart?: () => void,
  onFinish?: () => void
) {
  if (typeof Audio === 'undefined') {
    onFinish?.();
    return;
  }
  const audio = new Audio(`data:audio/wav;base64,${base64Audio}`);
  activeTtsAudio = audio;
  audio.onended = () => {
    if (activeTtsAudio === audio) activeTtsAudio = null;
    onFinish?.();
  };
  audio.onerror = () => {
    if (activeTtsAudio === audio) activeTtsAudio = null;
    onFinish?.();
  };
  onStart?.();
  audio.play().catch(() => {
    if (activeTtsAudio === audio) activeTtsAudio = null;
    onFinish?.();
  });
}

export type SpeechParams = Record<
  string,
  string | number | boolean | null | undefined
>;

const clientTamilResolveCache = new Map<string, string>();

function buildSpeechCacheKey(
  lang: LanguageCode,
  text: string,
  speechKey?: string,
  speechParams?: SpeechParams
): string {
  if (speechKey) {
    const paramStr = speechParams ? JSON.stringify(speechParams) : '';
    return `${lang}:key:${speechKey}:${paramStr}`;
  }
  return `${lang}:txt:${text}`;
}

export function speakText(
  text: string,
  lang: LanguageCode,
  options?: {
    rate?: number;
    speechKey?: string;
    speechParams?: SpeechParams;
    onStart?: () => void;
    onEnd?: () => void;
  }
): () => void {
  externalVoiceStopper?.();
  stopSpeaking();

  let finished = false;
  let cancelled = false;
  let safetyTimer: ReturnType<typeof setTimeout> | null = null;

  const finish = () => {
    if (safetyTimer) {
      clearTimeout(safetyTimer);
      safetyTimer = null;
    }
    if (!finished) {
      finished = true;
      options?.onEnd?.();
    }
  };

  // Strict Backend-Only Pure Tamil Path (only for Tamil):
  // The speaker icon MUST ONLY read pre-translated Tamil texts from the backend.
  if (lang === 'ta') {
    const speechKey = options?.speechKey;
    const speechParams = options?.speechParams;
    const cacheKey = buildSpeechCacheKey('ta', text, speechKey, speechParams);
    const cachedBase64 = clientTtsCache.get(cacheKey);
    if (cachedBase64) {
      playSoftTone(540, 70);
      playWavBase64(cachedBase64, options?.onStart, finish);
      return () => {
        cancelled = true;
        stopSpeaking();
        finished = true;
      };
    }

    const controller = new AbortController();
    activeTtsAbort = controller;
    options?.onStart?.();
    playSoftTone(540, 70);

    const speakBackendTamilViaBrowser = (backendTamilText: string) => {
      if (cancelled || !backendTamilText) {
        finish();
        return;
      }
      const tamilVoice = findRegionalBrowserVoice('ta');
      if (
        typeof window === 'undefined' ||
        !('speechSynthesis' in window) ||
        !tamilVoice
      ) {
        finish();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(backendTamilText);
      utterance.lang = tamilVoice.lang || 'ta-IN';
      utterance.voice = tamilVoice;
      utterance.rate = options?.rate ?? 0.92;
      utterance.onend = finish;
      utterance.onerror = finish;
      const estimatedMs = Math.min(22000, Math.max(3000, backendTamilText.length * 75));
      safetyTimer = setTimeout(finish, estimatedMs);
      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        finish();
      }
    };

    fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        lang: 'ta',
        ...(speechKey ? { speechKey } : {}),
        ...(speechParams ? { speechParams } : {}),
      }),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Tamil TTS unavailable');
        return (await res.json()) as {
          audioBase64?: string;
          resolvedText?: string;
        };
      })
      .then((data) => {
        if (cancelled) {
          finish();
          return;
        }
        if (data.resolvedText) {
          clientTamilResolveCache.set(cacheKey, data.resolvedText);
        }
        if (data.audioBase64) {
          if (clientTtsCache.size >= 80) {
            const first = clientTtsCache.keys().next().value;
            if (first) clientTtsCache.delete(first);
          }
          clientTtsCache.set(cacheKey, data.audioBase64);
          playWavBase64(data.audioBase64, undefined, finish);
          return;
        }
        if (data.resolvedText) {
          speakBackendTamilViaBrowser(data.resolvedText);
          return;
        }
        finish();
      })
      .catch(async () => {
        if (cancelled) return;
        // Fallback: still fetch ONLY pre-translated pure Tamil text from backend
        const cachedResolved = clientTamilResolveCache.get(cacheKey);
        if (cachedResolved) {
          speakBackendTamilViaBrowser(cachedResolved);
          return;
        }
        try {
          const resolveRes = await fetch('/api/tamil-speech/resolve', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text,
              ...(speechKey ? { speechKey } : {}),
              ...(speechParams ? { speechParams } : {}),
            }),
            signal: controller.signal,
          });
          if (!resolveRes.ok) {
            finish();
            return;
          }
          const resolvedData = (await resolveRes.json()) as {
            tamilText?: string;
          };
          if (cancelled || !resolvedData.tamilText) {
            finish();
            return;
          }
          if (clientTamilResolveCache.size >= 160) {
            const first = clientTamilResolveCache.keys().next().value;
            if (first) clientTamilResolveCache.delete(first);
          }
          clientTamilResolveCache.set(cacheKey, resolvedData.tamilText);
          speakBackendTamilViaBrowser(resolvedData.tamilText);
        } catch {
          if (!cancelled) finish();
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
      stopSpeaking();
      finished = true;
    };
  }

  // Non-Tamil languages (en, hi, te, bn): preserve existing behavior
  const hasIndicScript = /[\u0900-\u0DFF]/.test(text);
  const effectiveLang: LanguageCode =
    !hasIndicScript && lang !== 'en' ? 'en' : lang;

  const nativeVoice = findRegionalBrowserVoice(effectiveLang);
  const canUseLocalBrowserTts =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    (effectiveLang === 'en' || nativeVoice !== null);

  if (canUseLocalBrowserTts) {
    const utterance = new SpeechSynthesisUtterance(text);
    const targetBcp47 = LANGUAGES[effectiveLang]?.bcp47 || 'en-IN';
    utterance.lang = nativeVoice?.lang || targetBcp47;
    utterance.rate = options?.rate ?? 0.94;
    if (nativeVoice) {
      utterance.voice = nativeVoice;
    }

    utterance.onstart = () => {
      options?.onStart?.();
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    const estimatedMs = Math.min(18000, Math.max(2500, text.length * 65));
    safetyTimer = setTimeout(finish, estimatedMs);

    options?.onStart?.();
    playSoftTone(540, 90);
    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      finish();
    }

    return () => {
      cancelled = true;
      if (safetyTimer) clearTimeout(safetyTimer);
      window.speechSynthesis.cancel();
      finished = true;
    };
  }

  // Browser lacks a regional voice (e.g. Telugu/Bengali not installed locally):
  // synthesize authentic native speech via /api/tts (with local cache).
  const cacheKey = `${effectiveLang}:${text}`;
  const cachedBase64 = clientTtsCache.get(cacheKey);
  if (cachedBase64) {
    playSoftTone(540, 70);
    playWavBase64(cachedBase64, options?.onStart, finish);
    return () => {
      cancelled = true;
      stopSpeaking();
      finished = true;
    };
  }

  const controller = new AbortController();
  activeTtsAbort = controller;
  options?.onStart?.();
  playSoftTone(540, 70);

  fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, lang: effectiveLang }),
    signal: controller.signal,
  })
    .then(async (res) => {
      if (!res.ok) throw new Error('TTS unavailable');
      return (await res.json()) as { audioBase64?: string };
    })
    .then((data) => {
      if (cancelled || !data.audioBase64) {
        finish();
        return;
      }
      if (clientTtsCache.size >= 80) {
        const first = clientTtsCache.keys().next().value;
        if (first) clientTtsCache.delete(first);
      }
      clientTtsCache.set(cacheKey, data.audioBase64);
      playWavBase64(data.audioBase64, undefined, finish);
    })
    .catch(() => {
      if (!cancelled) {
        finish();
      }
    });

  return () => {
    cancelled = true;
    controller.abort();
    stopSpeaking();
    finished = true;
  };
}

export interface RecognitionHandle {
  stop: () => void;
}

export function describeMicError(errorInput: unknown): string {
  const code =
    typeof errorInput === 'string'
      ? errorInput.toLowerCase()
      : errorInput && typeof errorInput === 'object'
      ? String(
          (errorInput as { error?: string; name?: string; message?: string })
            .error ||
            (errorInput as { name?: string }).name ||
            (errorInput as { message?: string }).message ||
            ''
        ).toLowerCase()
      : '';

  if (
    code.includes('not-allowed') ||
    code.includes('notallowederror') ||
    code.includes('service-not-allowed') ||
    code.includes('permission')
  ) {
    return 'Microphone permission denied. Please allow microphone access in your browser site settings (lock icon in the address bar) and try again, or use the typed input below.';
  }
  if (
    code.includes('audio-capture') ||
    code.includes('notfounderror') ||
    code.includes('devicesnotfound')
  ) {
    return 'No working microphone was detected. Connect or enable your microphone in system settings and try again, or type below.';
  }
  if (
    code.includes('notreadableerror') ||
    code.includes('trackstarterror') ||
    code.includes('busy')
  ) {
    return 'Microphone is currently in use or blocked by another application. Close other apps using the mic and try again, or type below.';
  }
  if (code.includes('no-speech')) {
    return 'No speech was detected. Make sure your microphone is not muted, speak clearly closer to the mic, or type below.';
  }
  if (code.includes('network')) {
    return 'Microphone speech recognition failed due to a network issue. Check your internet connection and retry, or type below.';
  }
  if (code.includes('language-not-supported')) {
    return 'Voice recognition is not supported for this language in your browser. Try switching language or type below.';
  }
  if (code.includes('aborted')) {
    return 'Microphone listening stopped unexpectedly. Tap the mic button to try again, or type below.';
  }
  return 'Microphone is not working right now. Check browser mic permissions and hardware connection, or use the typed input below.';
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startSpeechRecognition(
  lang: LanguageCode,
  callbacks: {
    onInterim?: (text: string) => void;
    onFinal: (text: string) => void;
    onError?: (reason: string) => void;
    onEnd?: () => void;
  }
): RecognitionHandle | null {
  if (typeof window === 'undefined') return null;
  if (window.isSecureContext === false) {
    callbacks.onError?.(
      'Microphone requires a secure HTTPS connection. Open this app over HTTPS or use the typed input below.'
    );
    callbacks.onEnd?.();
    return null;
  }

  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!SpeechRec) {
    callbacks.onError?.(
      'Microphone speech recognition is not supported in this browser (try Chrome or Edge). You can use the typed input below instead.'
    );
    callbacks.onEnd?.();
    return null;
  }

  try {
    const recognition = new SpeechRec();
    recognition.lang = LANGUAGES[lang]?.bcp47 || 'en-IN';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 2;

    let finalTranscript = '';
    let heardAnySpeech = false;
    let errorReported = false;
    let stoppedByUser = false;

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0]?.transcript || '';
        if (transcript.trim()) heardAnySpeech = true;
        if (event.results[i].isFinal) {
          finalTranscript += (finalTranscript ? ' ' : '') + transcript.trim();
        } else {
          interim += transcript;
        }
      }
      if (interim) callbacks.onInterim?.(interim.trim());
      if (finalTranscript) callbacks.onFinal(finalTranscript.trim());
    };

    recognition.onerror = (err: { error?: string }) => {
      errorReported = true;
      if (err?.error === 'aborted' && stoppedByUser) {
        return;
      }
      callbacks.onError?.(describeMicError(err));
    };

    recognition.onend = () => {
      if (!stoppedByUser && !errorReported && !heardAnySpeech) {
        callbacks.onError?.(
          'Microphone stopped without picking up any voice. Check that your microphone is connected, unmuted, and allowed in browser settings, or type below.'
        );
      }
      callbacks.onEnd?.();
    };

    recognition.start();
    return {
      stop: () => {
        stoppedByUser = true;
        try {
          recognition.stop();
        } catch {
          // ignore
        }
      },
    };
  } catch (err) {
    callbacks.onError?.(describeMicError(err));
    callbacks.onEnd?.();
    return null;
  }
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: (event: SpeechRecognitionEventLike) => void;
  onerror: (err: { error?: string }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [idx: number]: {
      isFinal: boolean;
      [alt: number]: { transcript: string };
    };
  };
}
