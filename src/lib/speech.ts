export interface SpeechRecognitionOutcome {
  transcript: string;
  confidence: number;
  isMock: boolean;
}

export interface SpeechRecognitionErrorOutcome {
  code: 'no-speech' | 'not-allowed' | 'unsupported' | 'network' | 'aborted' | 'unknown';
  message: string;
}

interface BrowserSpeechRecognitionEvent {
  results: {
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: {
        transcript: string;
        confidence: number;
      };
    };
    length: number;
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

let activeRecognition: BrowserSpeechRecognition | null = null;

export function stopListening(): void {
  if (activeRecognition) {
    try {
      activeRecognition.abort();
    } catch {
      // ignore
    }
    activeRecognition = null;
  }
}

/**
 * Starts a single-utterance Web Speech API recognition session tuned for hi-IN (Hindi & Hinglish).
 * Returns a cancel function.
 */
export function startListening(callbacks: {
  lang?: string;
  onInterim?: (text: string) => void;
  onResult: (outcome: SpeechRecognitionOutcome) => void;
  onError: (err: SpeechRecognitionErrorOutcome) => void;
  onEnd?: () => void;
}): () => void {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    callbacks.onError({
      code: 'unsupported',
      message: 'Browser speech recognition uplabdh nahin hai. Mock Voice ya Tap controls use karein.',
    });
    callbacks.onEnd?.();
    return () => {};
  }

  stopListening();

  const recognition = new Ctor();
  activeRecognition = recognition;
  recognition.lang = callbacks.lang ?? 'hi-IN';
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let settled = false;

  recognition.onresult = (event) => {
    const lastIdx = event.results.length - 1;
    const result = event.results[lastIdx];
    if (!result || !result[0]) return;
    const transcript = result[0].transcript ?? '';
    const confidence = typeof result[0].confidence === 'number' ? result[0].confidence : 0.85;

    if (result.isFinal) {
      settled = true;
      callbacks.onResult({ transcript, confidence, isMock: false });
    } else {
      callbacks.onInterim?.(transcript);
    }
  };

  recognition.onerror = (event) => {
    if (settled) return;
    settled = true;
    const code = event.error;
    if (code === 'no-speech' || code === 'audio-capture') {
      callbacks.onError({
        code: 'no-speech',
        message: 'Mujhe theek se sunai nahin diya. Dobara boliye.',
      });
    } else if (code === 'not-allowed' || code === 'service-not-allowed') {
      callbacks.onError({
        code: 'not-allowed',
        message: 'Microphone permission nahin mili. Mock Voice ya Tap buttons use karein.',
      });
    } else if (code === 'network') {
      callbacks.onError({
        code: 'network',
        message: 'Network kamzor hai. Dobara boliye ya Tap buttons chunein.',
      });
    } else if (code === 'aborted') {
      callbacks.onError({
        code: 'aborted',
        message: 'Sunna band kiya gaya.',
      });
    } else {
      callbacks.onError({
        code: 'unknown',
        message: 'Mujhe theek se sunai nahin diya. Dobara boliye.',
      });
    }
  };

  recognition.onend = () => {
    if (activeRecognition === recognition) {
      activeRecognition = null;
    }
    if (!settled) {
      settled = true;
      callbacks.onError({
        code: 'no-speech',
        message: 'Mujhe theek se sunai nahin diya. Dobara boliye.',
      });
    }
    callbacks.onEnd?.();
  };

  try {
    recognition.start();
  } catch {
    settled = true;
    callbacks.onError({
      code: 'unknown',
      message: 'Mic shuru nahin ho paya. Mock Voice ya Tap buttons use karein.',
    });
    callbacks.onEnd?.();
  }

  return () => {
    settled = true;
    stopListening();
  };
}

export function stopSpeaking(): void {
  if (activeFetchController) {
    try {
      activeFetchController.abort();
    } catch {
      // ignore
    }
    activeFetchController = null;
  }
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudio = null;
  }
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export interface SpeakOptions {
  voicePersona?: 'swara' | 'madhur' | 'browser';
  /** Natural Devanagari Hindi version when available — sounds dramatically more human on Hindi neural voices */
  hindiText?: string;
  rate?: string;
  onStart?: () => void;
  onEnd?: () => void;
}

const PERSONA_TO_NEURAL_VOICE: Record<'swara' | 'madhur', string> = {
  swara: 'hi-IN-SwaraNeural',
  madhur: 'hi-IN-MadhurNeural',
};

const clientAudioUrlCache = new Map<string, string>();
let activeAudio: HTMLAudioElement | null = null;
let activeFetchController: AbortController | null = null;
let speechGenerationId = 0;
let neuralEndpointDisabled = false;

/** Rank browser voices so Natural/Online/Google Hindi voices always beat old SAPI voices */
function pickBestBrowserVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  const scoreVoice = (v: SpeechSynthesisVoice): number => {
    const lang = v.lang.toLowerCase();
    const name = v.name.toLowerCase();
    let score = 0;

    if (lang === 'hi-in') score += 100;
    else if (lang.startsWith('hi')) score += 85;
    else if (lang === 'en-in') score += 60;
    else if (lang.startsWith('en')) score += 10;

    // Strongly prefer neural / natural / cloud voices over old local SAPI5 voices
    if (name.includes('natural') || name.includes('neural')) score += 80;
    if (name.includes('swara') || name.includes('madhur') || name.includes('neerja')) score += 40;
    if (name.includes('google')) score += 60;
    if (name.includes('online')) score += 30;
    if (!v.localService) score += 25;

    return score;
  };

  return [...voices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] ?? null;
}

function speakWithBrowserFallback(
  text: string,
  hindiText: string | undefined,
  onStart?: () => void,
  onEnd?: () => void
): void {
  if (!isSpeechSynthesisSupported()) {
    onEnd?.();
    return;
  }

  const runSpeak = () => {
    try {
      window.speechSynthesis.cancel();
      const voices = window.speechSynthesis.getVoices();
      const bestVoice = pickBestBrowserVoice(voices);
      const isHindiVoice = bestVoice?.lang.toLowerCase().startsWith('hi') ?? false;

      // Feed Devanagari only if a Hindi voice exists; otherwise use Hinglish so English voices can read it
      const spokenText = isHindiVoice && hindiText ? hindiText : text;
      const utterance = new SpeechSynthesisUtterance(spokenText);

      if (bestVoice) {
        utterance.voice = bestVoice;
        utterance.lang = bestVoice.lang;
      } else {
        utterance.lang = 'en-IN';
      }
      utterance.rate = 0.94;
      utterance.pitch = 1.02;

      utterance.onstart = () => onStart?.();
      utterance.onend = () => onEnd?.();
      utterance.onerror = () => onEnd?.();

      window.speechSynthesis.speak(utterance);
    } catch {
      onEnd?.();
    }
  };

  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) {
    runSpeak();
  } else {
    // Wait briefly for browser voices list to hydrate
    let fired = false;
    const trigger = () => {
      if (fired) return;
      fired = true;
      runSpeak();
    };
    window.speechSynthesis.onvoiceschanged = trigger;
    window.setTimeout(trigger, 250);
  }
}

/**
 * Speaks Hindi/Hinglish text using warm human-sounding neural TTS (/api/tts with hi-IN-SwaraNeural
 * or hi-IN-MadhurNeural, zero secret keys) with instant caching and automatic fallback to
 * ranked browser Web Speech API when offline or statically hosted.
 */
export function speakText(
  text: string,
  enabled: boolean,
  optionsOrOnStart?: SpeakOptions | (() => void),
  legacyOnEnd?: () => void
): void {
  const opts: SpeakOptions =
    typeof optionsOrOnStart === 'function'
      ? { onStart: optionsOrOnStart, onEnd: legacyOnEnd }
      : optionsOrOnStart ?? {};

  if (!enabled || !text.trim()) {
    opts.onEnd?.();
    return;
  }

  stopSpeaking();
  const genId = ++speechGenerationId;
  const persona = opts.voicePersona ?? 'swara';

  // Use browser fallback directly if requested, unavailable, or inside jsdom tests
  const canUseNeural =
    persona !== 'browser' &&
    !neuralEndpointDisabled &&
    typeof window !== 'undefined' &&
    typeof fetch === 'function' &&
    typeof Audio !== 'undefined' &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function';

  if (!canUseNeural) {
    speakWithBrowserFallback(text, opts.hindiText, opts.onStart, opts.onEnd);
    return;
  }

  const neuralVoice = PERSONA_TO_NEURAL_VOICE[persona] ?? 'hi-IN-SwaraNeural';
  const spokenPayload = (opts.hindiText ?? text).trim();
  const rate = opts.rate ?? '-4%';
  const cacheKey = `${neuralVoice}|${rate}|${spokenPayload}`;

  const playUrl = (url: string) => {
    if (genId !== speechGenerationId) return;
    const audio = new Audio(url);
    activeAudio = audio;
    audio.onplay = () => {
      if (genId === speechGenerationId) opts.onStart?.();
    };
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
      if (genId === speechGenerationId) opts.onEnd?.();
    };
    audio.onerror = () => {
      if (activeAudio === audio) activeAudio = null;
      if (genId === speechGenerationId) {
        speakWithBrowserFallback(text, opts.hindiText, opts.onStart, opts.onEnd);
      }
    };
    audio.play().catch((err: unknown) => {
      if (activeAudio === audio) activeAudio = null;
      if (genId !== speechGenerationId) return;
      // If autoplay was blocked before first user gesture, stay quiet without falling back to robotic SAPI
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        opts.onEnd?.();
        return;
      }
      speakWithBrowserFallback(text, opts.hindiText, opts.onStart, opts.onEnd);
    });
  };

  const cachedUrl = clientAudioUrlCache.get(cacheKey);
  if (cachedUrl) {
    playUrl(cachedUrl);
    return;
  }

  const controller = new AbortController();
  activeFetchController = controller;

  fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: spokenPayload, voice: neuralVoice, rate }),
    signal: controller.signal,
  })
    .then(async (res) => {
      if (!res.ok) {
        if (res.status === 404) {
          // Running on a static host without /api/tts — remember so future calls don't wait
          neuralEndpointDisabled = true;
        }
        throw new Error(`TTS HTTP ${res.status}`);
      }
      const blob = await res.blob();
      if (blob.size === 0) throw new Error('Empty audio');
      const objectUrl = URL.createObjectURL(blob);
      clientAudioUrlCache.set(cacheKey, objectUrl);
      playUrl(objectUrl);
    })
    .catch((err: unknown) => {
      if (genId !== speechGenerationId) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      speakWithBrowserFallback(text, opts.hindiText, opts.onStart, opts.onEnd);
    });
}
