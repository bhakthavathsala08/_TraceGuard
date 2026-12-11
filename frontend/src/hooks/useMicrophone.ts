import { useCallback, useEffect, useRef, useState } from 'react';

export type PermissionStatusState = 'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable';

export function useMicrophone() {
  const [permission, setPermission] = useState<PermissionStatusState>('idle');
  const [error, setError] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [waveformBars, setWaveformBars] = useState<number[]>(() => new Array(28).fill(8));
  const [supportsPauseResume, setSupportsPauseResume] = useState(true);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setWaveformBars(new Array(28).fill(8));
  }, []);

  const startMeter = useCallback((stream: MediaStream) => {
    stopMeter();
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(data);
        const bars: number[] = [];
        for (let i = 0; i < 28; i += 1) {
          const val = data[i % data.length] ?? 0;
          bars.push(Math.max(8, Math.min(100, Math.round((val / 255) * 100))));
        }
        setWaveformBars(bars);
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Waveform visualization optional if Web Audio blocked
    }
  }, [stopMeter]);

  const requestMicrophone = useCallback(async (): Promise<MediaStream | null> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setPermission('unavailable');
      setError('Microphone API (getUserMedia) is not supported in this browser.');
      return null;
    }
    if (streamRef.current) {
      setPermission('granted');
      return streamRef.current;
    }
    setPermission('requesting');
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setPermission('granted');
      startMeter(stream);
      return stream;
    } catch (err) {
      setPermission('denied');
      setError(
        err instanceof Error
          ? `Microphone access declined or unavailable (${err.message}). You can still upload an audio file or type your answer.`
          : 'Microphone access denied.'
      );
      return null;
    }
  }, [startMeter]);

  const startRecording = useCallback(async (): Promise<boolean> => {
    const stream = await requestMicrophone();
    if (!stream) return false;
    if (typeof MediaRecorder === 'undefined') {
      setError('MediaRecorder is not supported in this browser.');
      return false;
    }

    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setAudioBlob(null);
    chunksRef.current = [];

    const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

    setSupportsPauseResume(typeof recorder.pause === 'function' && typeof recorder.resume === 'function');

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunksRef.current.push(ev.data);
      }
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
      setAudioBlob(blob);
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);
      setIsRecording(false);
      setIsPaused(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };

    recorderRef.current = recorder;
    recorder.start(250);
    setRecordingSeconds(0);
    setIsRecording(true);
    setIsPaused(false);
    startMeter(stream);

    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);

    return true;
  }, [audioUrl, requestMicrophone, startMeter]);

  const stopRecording = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setIsRecording(false);
    setIsPaused(false);
  }, []);

  const pauseRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state === 'recording' && typeof recorderRef.current.pause === 'function') {
      recorderRef.current.pause();
      setIsPaused(true);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  }, []);

  const resumeRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state === 'paused' && typeof recorderRef.current.resume === 'function') {
      recorderRef.current.resume();
      setIsPaused(false);
      if (!timerRef.current) {
        timerRef.current = window.setInterval(() => {
          setRecordingSeconds((s) => s + 1);
        }, 1000);
      }
    }
  }, []);

  const deleteRecording = useCallback(() => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setAudioBlob(null);
    setRecordingSeconds(0);
    chunksRef.current = [];
  }, [audioUrl]);

  const releaseMicrophone = useCallback(() => {
    stopRecording();
    stopMeter();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setPermission('idle');
  }, [stopMeter, stopRecording]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      stopMeter();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [stopMeter]);

  return {
    permission,
    error,
    isRecording,
    isPaused,
    recordingSeconds,
    audioBlob,
    audioUrl,
    waveformBars,
    supportsPauseResume,
    requestMicrophone,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    deleteRecording,
    releaseMicrophone,
  };
}
