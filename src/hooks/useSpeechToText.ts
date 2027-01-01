import { useCallback, useEffect, useRef, useState } from 'react';

export interface SpeechLanguageOption {
  code: string;
  label: string;
}

export const SPEECH_LANGUAGES: SpeechLanguageOption[] = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'vi-VN', label: 'Tiếng Việt (Vietnamese)' },
];

const SPEECH_LANG_KEY = 'notex-speech-lang';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
  readonly message?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function getInitialLanguage(): string {
  try {
    const saved = localStorage.getItem(SPEECH_LANG_KEY);
    if (saved && SPEECH_LANGUAGES.some((l) => l.code === saved)) return saved;
  } catch {
    // ignore
  }
  return 'en-US';
}

interface UseSpeechToTextOptions {
  onFinalTranscript: (text: string) => void;
  onError?: (message: string) => void;
}

export function useSpeechToText({ onFinalTranscript, onError }: UseSpeechToTextOptions) {
  const isSupported = getSpeechRecognitionCtor() !== null;

  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [language, setLanguageState] = useState<string>(getInitialLanguage);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldListenRef = useRef(false);
  const fatalErrorRef = useRef(false);
  const onFinalRef = useRef(onFinalTranscript);
  const onErrorRef = useRef(onError);
  const langRef = useRef(language);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    langRef.current = language;
  }, [language]);

  const stop = useCallback(() => {
    shouldListenRef.current = false;
    fatalErrorRef.current = false;
    setInterimText('');
    setIsListening(false);
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // ignore already-stopped errors
      }
    }
  }, []);

  const startInternal = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      onErrorRef.current?.('Voice dictation is not supported in this browser. Try Chrome, Edge, or Safari.');
      return;
    }

    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = langRef.current || navigator.language || 'en-US';

    rec.onresult = (event) => {
      let interim = '';
      let finalChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const transcript = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalChunk += transcript;
        } else {
          interim += transcript;
        }
      }

      if (finalChunk.trim()) {
        onFinalRef.current(finalChunk.trim());
      }
      setInterimText(interim.trim());
    };

    rec.onerror = (event) => {
      const code = event.error;
      if (code === 'aborted' || code === 'no-speech') {
        return;
      }
      fatalErrorRef.current = true;
      shouldListenRef.current = false;
      setIsListening(false);
      setInterimText('');

      if (code === 'not-allowed' || code === 'service-not-allowed') {
        onErrorRef.current?.('Microphone permission denied. Allow mic access in browser settings.');
      } else if (code === 'audio-capture') {
        onErrorRef.current?.('No microphone found. Check your audio input device.');
      } else if (code === 'network') {
        onErrorRef.current?.('Speech service network error. Check your internet connection.');
      } else {
        onErrorRef.current?.(`Voice dictation error: ${code}`);
      }
    };

    rec.onend = () => {
      setInterimText('');
      if (shouldListenRef.current && !fatalErrorRef.current) {
        // Browsers may silently end continuous sessions after pauses; keep listening cleanly
        try {
          rec.start();
        } catch {
          shouldListenRef.current = false;
          setIsListening(false);
          recognitionRef.current = null;
        }
      } else {
        setIsListening(false);
        recognitionRef.current = null;
      }
    };

    recognitionRef.current = rec;
    shouldListenRef.current = true;
    fatalErrorRef.current = false;

    try {
      rec.start();
      setIsListening(true);
    } catch {
      shouldListenRef.current = false;
      setIsListening(false);
      recognitionRef.current = null;
      onErrorRef.current?.('Could not start microphone dictation.');
    }
  }, []);

  const toggle = useCallback(() => {
    if (shouldListenRef.current) {
      stop();
    } else {
      startInternal();
    }
  }, [startInternal, stop]);

  const setLanguage = useCallback(
    (code: string) => {
      setLanguageState(code);
      langRef.current = code;
      try {
        localStorage.setItem(SPEECH_LANG_KEY, code);
      } catch {
        // ignore
      }
      if (shouldListenRef.current) {
        stop();
        // Brief tick so the browser releases the previous recognition session cleanly
        setTimeout(() => startInternal(), 120);
      }
    },
    [startInternal, stop],
  );

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    isSupported,
    isListening,
    interimText,
    language,
    setLanguage,
    toggle,
    stop,
  };
}
