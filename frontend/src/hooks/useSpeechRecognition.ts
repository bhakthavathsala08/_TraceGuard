import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionErrorEventLike {
  error: string;
}
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechCtor = new () => SpeechRecognitionLike;

function getSpeechConstructor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function useSpeechRecognition() {
  const isSupported = Boolean(getSpeechConstructor());
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [speechError, setSpeechError] = useState('');

  const recogRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldKeepListeningRef = useRef(false);

  const stop = useCallback(() => {
    shouldKeepListeningRef.current = false;
    setListening(false);
    setInterimTranscript('');
    try {
      recogRef.current?.stop();
    } catch {
      // ignore if already stopped
    }
  }, []);

  const start = useCallback(() => {
    const Ctor = getSpeechConstructor();
    if (!Ctor) {
      setSpeechError('Browser Speech Recognition API is unavailable here. You can upload audio or type/edit your transcript manually.');
      return false;
    }

    setSpeechError('');
    try {
      const recog = new Ctor();
      recog.continuous = true;
      recog.interimResults = true;
      recog.lang = 'en-US';

      recog.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          const text = res[0]?.transcript ?? '';
          if (res.isFinal) {
            finalChunk += text + ' ';
          } else {
            interimChunk += text;
          }
        }
        if (finalChunk.trim()) {
          setTranscript((prev) => (prev ? `${prev.trim()} ${finalChunk.trim()}` : finalChunk.trim()));
        }
        setInterimTranscript(interimChunk.trim());
      };

      recog.onerror = (ev) => {
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setSpeechError('Speech recognition permission denied. You can still type or upload your answer.');
          shouldKeepListeningRef.current = false;
          setListening(false);
        } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
          setSpeechError(`Speech recognition notice: ${ev.error}. Manual transcript editing remains available.`);
        }
      };

      recog.onend = () => {
        if (shouldKeepListeningRef.current) {
          try {
            recog.start();
          } catch {
            shouldKeepListeningRef.current = false;
            setListening(false);
          }
        } else {
          setListening(false);
          setInterimTranscript('');
        }
      };

      recogRef.current = recog;
      shouldKeepListeningRef.current = true;
      recog.start();
      setListening(true);
      return true;
    } catch {
      setSpeechError('Unable to start browser speech recognition. Manual transcript entry is ready.');
      return false;
    }
  }, []);

  const resetTranscript = useCallback(() => {
    setTranscript('');
    setInterimTranscript('');
    setSpeechError('');
  }, []);

  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      try {
        recogRef.current?.abort();
      } catch {
        // ignore
      }
    };
  }, []);

  return {
    isSupported,
    listening,
    transcript,
    interimTranscript,
    speechError,
    setTranscript,
    start,
    stop,
    resetTranscript,
  };
}
