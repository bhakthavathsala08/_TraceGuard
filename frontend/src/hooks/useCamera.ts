import { useCallback, useEffect, useRef, useState } from 'react';
import type { PermissionStatusState } from './useMicrophone';

export function useCamera() {
  const [permission, setPermission] = useState<PermissionStatusState>('idle');
  const [cameraActive, setCameraActive] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [error, setError] = useState('');
  const [isRecordingVideo, setIsRecordingVideo] = useState(false);
  const [videoSeconds, setVideoSeconds] = useState(0);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const attachStreamToElement = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (el && streamRef.current) {
      el.srcObject = streamRef.current;
    }
  }, []);

  const startCamera = useCallback(async (includeAudio = true): Promise<boolean> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setPermission('unavailable');
      setError('Camera API (getUserMedia) is unavailable in this browser. You can complete the viva using voice or text.');
      return false;
    }
    setPermission('requesting');
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: includeAudio,
      });
      streamRef.current = stream;
      setPermission('granted');
      setCameraActive(true);
      setMicMuted(false);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      return true;
    } catch (err) {
      setPermission('denied');
      setCameraActive(false);
      setError(
        err instanceof Error
          ? `Camera permission was not granted (${err.message}). Your assessment continues unaffected via voice or text.`
          : 'Camera permission declined. Continue with voice or text.'
      );
      return false;
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setIsRecordingVideo(false);
  }, []);

  const toggleMicTrack = useCallback(() => {
    if (!streamRef.current) return;
    const audioTracks = streamRef.current.getAudioTracks();
    const nextMuted = !micMuted;
    audioTracks.forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
  }, [micMuted]);

  const startVideoRecording = useCallback(() => {
    if (!streamRef.current || typeof MediaRecorder === 'undefined') {
      setError('Start the camera first before recording video.');
      return false;
    }
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
      setVideoUrl(null);
    }
    setVideoBlob(null);
    chunksRef.current = [];

    const mimeCandidates = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
    const rec = mimeType ? new MediaRecorder(streamRef.current, { mimeType }) : new MediaRecorder(streamRef.current);

    rec.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
    };
    rec.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'video/webm' });
      setVideoBlob(blob);
      setVideoUrl(URL.createObjectURL(blob));
      setIsRecordingVideo(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };

    recorderRef.current = rec;
    rec.start(250);
    setVideoSeconds(0);
    setIsRecordingVideo(true);
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setVideoSeconds((s) => s + 1);
    }, 1000);
    return true;
  }, [videoUrl]);

  const stopVideoRecording = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setIsRecordingVideo(false);
  }, []);

  const clearVideoRecording = useCallback(() => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(null);
    setVideoBlob(null);
    setVideoSeconds(0);
    chunksRef.current = [];
  }, [videoUrl]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  return {
    permission,
    cameraActive,
    micMuted,
    error,
    isRecordingVideo,
    videoSeconds,
    videoBlob,
    videoUrl,
    attachStreamToElement,
    startCamera,
    stopCamera,
    toggleMicTrack,
    startVideoRecording,
    stopVideoRecording,
    clearVideoRecording,
  };
}
